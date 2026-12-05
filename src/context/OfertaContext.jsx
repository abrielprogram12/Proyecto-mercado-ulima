import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef
} from 'react';
import { ofertasApi } from '../services/api';
import {
  PLAZO_DIAS_OFERTA,
  formatearPrecio,
  obtenerFechaActual,
  obtenerFechaHoraActual,
  sumarDiasFecha,
  calcularDiasDesde
} from '../data/contratoDatos';

const OfertaContext = createContext(null);

export function evaluarVencimientoOferta(oferta) {
  if (!oferta) return oferta;
  const esActiva =
    oferta.estado === 'Enviada' || oferta.estado === 'Contraofertada';
  if (!esActiva) return oferta;

  const movimientos = Array.isArray(oferta.movimientos) ? oferta.movimientos : [];
  const ultimoMov = movimientos[movimientos.length - 1];
  const fechaReferencia = ultimoMov?.fechaHora || oferta.fecha;
  const fechaVencimiento = sumarDiasFecha(fechaReferencia, PLAZO_DIAS_OFERTA);
  const diasTranscurridos = calcularDiasDesde(fechaReferencia);

  if (diasTranscurridos > PLAZO_DIAS_OFERTA) {
    return {
      ...oferta,
      estado: 'Vencida',
      fechaVencimiento,
      mensaje: `venció por falta de respuesta a los ${PLAZO_DIAS_OFERTA} días`
    };
  }

  return {
    ...oferta,
    fechaVencimiento
  };
}

export function OfertaProvider({ children }) {
  const [ofertas, setOfertas] = useState([]);
  const [cargandoOfertas, setCargandoOfertas] = useState(false);
  const [yaCargoOfertas, setYaCargoOfertas] = useState(false);
  const yaCargoRef = useRef(false);
  const promesaCargaRef = useRef(null);

  const cargarOfertas = useCallback(async (forzar = false) => {
    if (yaCargoRef.current && !forzar) {
      return null;
    }
    if (promesaCargaRef.current && !forzar) {
      return promesaCargaRef.current;
    }

    const promesa = (async () => {
      try {
        setCargandoOfertas(true);
        const lista = await ofertasApi.findAll();
        if (Array.isArray(lista)) {
          const evaluadas = lista.map((item) => {
            if (item.estado === 'Vencida') return item;
            const tieneFechaVencimientoExplicita = Boolean(
              item.fechaVencimiento
            );
            if (!tieneFechaVencimientoExplicita) {
              return {
                ...item,
                fechaVencimiento: sumarDiasFecha(item.fecha, PLAZO_DIAS_OFERTA)
              };
            }
            return evaluarVencimientoOferta(item);
          });
          yaCargoRef.current = true;
          setYaCargoOfertas(true);
          setOfertas(evaluadas);
          return evaluadas;
        }
        return [];
      } catch (err) {
        console.error('Error cargando ofertas desde el API:', err);
        return [];
      } finally {
        promesaCargaRef.current = null;
        setCargandoOfertas(false);
      }
    })();

    promesaCargaRef.current = promesa;
    return promesa;
  }, []);

  const obtenerOfertaPorId = (id) => {
    if (!id) return null;
    return ofertas.find((o) => o.id === id) || null;
  };

  const enviarOferta = async ({ aviso, comprador, monto, mensaje }) => {
    if (!aviso || !comprador?.id) {
      return { ok: false, error: 'Debes iniciar sesión para enviar una oferta.' };
    }

    if (aviso.vendedorId === comprador.id) {
      return {
        ok: false,
        error: 'No puedes enviar una oferta sobre tu propia publicación.'
      };
    }

    const activaExistente = ofertas.find(
      (o) =>
        o.avisoId === aviso.id &&
        o.compradorId === comprador.id &&
        (o.estado === 'Enviada' || o.estado === 'Contraofertada')
    );

    if (activaExistente) {
      return {
        ok: false,
        error: `Ya tienes una oferta activa de ${formatearPrecio(activaExistente.monto)} en este aviso.`
      };
    }

    const montoNum = Number(monto || 0);
    if (aviso.aceptaOfertas && montoNum < Number(aviso.montoMinimo || 0)) {
      return {
        ok: false,
        error: `El vendedor no acepta ofertas por debajo de ${formatearPrecio(aviso.montoMinimo)}.`
      };
    }

    const fechaHoy = obtenerFechaActual();
    const fechaHoraActual = obtenerFechaHoraActual();
    const fechaVencimiento = sumarDiasFecha(fechaHoy, PLAZO_DIAS_OFERTA);

    const payload = {
      id: `of-${Date.now()}`,
      avisoId: aviso.id,
      avisoTitulo: aviso.titulo,
      precioPedido: aviso.precio,
      montoMinimo: aviso.montoMinimo,
      vendedorId: aviso.vendedorId,
      vendedorNombre: aviso.vendedorNombre,
      compradorId: comprador.id,
      compradorNombre: `${comprador.nombres} ${comprador.apellidos}`,
      compradorCarrera: comprador.carrera || '',
      compradorReputacion: comprador.reputacion ?? 5.0,
      monto: montoNum,
      mensaje: mensaje || 'Oferta enviada al vendedor',
      estado: 'Enviada',
      fecha: fechaHoy,
      fechaVencimiento,
      movimientos: [
        {
          id: `m-${Date.now()}`,
          autorId: comprador.id,
          autorNombre: `${comprador.nombres.split(' ')[0]} ${comprador.apellidos.split(' ')[0]}`,
          rolAutor: 'comprador',
          tipo: 'Oferta enviada',
          monto: montoNum,
          notaMonto: `sobre ${formatearPrecio(aviso.precio)} pedidos`,
          mensaje: mensaje || '',
          fechaHora: fechaHoraActual
        }
      ]
    };

    try {
      const creada = await ofertasApi.create(payload);
      const conVencimiento = { ...creada, fechaVencimiento };
      setOfertas((prev) => [conVencimiento, ...prev]);
      return {
        ok: true,
        oferta: conVencimiento,
        mensaje: `Éxito. Tu oferta de ${formatearPrecio(montoNum)} se envió. Te avisaremos cuando el vendedor responda.`
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo registrar la oferta en el servidor.'
      };
    }
  };

  const aceptarOferta = async (
    ofertaId,
    codigoAcuerdoExterno,
    montoFinalAcordado
  ) => {
    const objetivo = obtenerOfertaPorId(ofertaId);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró la oferta.' };
    }

    const montoCerrado =
      montoFinalAcordado !== undefined
        ? Number(montoFinalAcordado)
        : Number(objetivo.monto);

    const codigoAcuerdo = codigoAcuerdoExterno || objetivo.acuerdoId || null;
    if (!codigoAcuerdo) {
      return {
        ok: false,
        error: 'No se pudo asociar un código de acuerdo válido.'
      };
    }

    const competidoras = ofertas.filter(
      (o) =>
        o.id !== ofertaId &&
        o.avisoId === objetivo.avisoId &&
        (o.estado === 'Enviada' || o.estado === 'Contraofertada')
    );

    const ofertaAceptadaPayload = {
      ...objetivo,
      monto: montoCerrado,
      estado: 'Aceptada',
      acuerdoId: codigoAcuerdo,
      mensaje: `aceptada por ${formatearPrecio(montoCerrado)}`
    };

    try {
      const [aceptadaGuardada, ...competidorasGuardadas] = await Promise.all([
        ofertasApi.update(ofertaId, ofertaAceptadaPayload),
        ...competidoras.map((comp) =>
          ofertasApi.update(comp.id, {
            ...comp,
            estado: 'Rechazada',
            mensaje: 'Rechazada automáticamente al aceptarse otra oferta'
          })
        )
      ]);

      const mapaActualizadas = new Map([
        [aceptadaGuardada.id, aceptadaGuardada],
        ...competidorasGuardadas.map((c) => [c.id, c])
      ]);

      setOfertas((prev) => prev.map((o) => mapaActualizadas.get(o.id) || o));

      return {
        ok: true,
        acuerdoId: codigoAcuerdo,
        oferta: aceptadaGuardada,
        otrasOfertasRechazadas: competidoras.length,
        mensaje: `Oferta aceptada. Se generó el acuerdo ${codigoAcuerdo}.`
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo actualizar la oferta aceptada en el servidor.'
      };
    }
  };

  const rechazarOferta = async (ofertaId) => {
    const objetivo = obtenerOfertaPorId(ofertaId);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró la oferta a rechazar.' };
    }

    try {
      const actualizada = await ofertasApi.update(ofertaId, {
        ...objetivo,
        estado: 'Rechazada'
      });
      setOfertas((prev) =>
        prev.map((o) => (o.id === ofertaId ? actualizada : o))
      );

      return {
        ok: true,
        oferta: actualizada,
        mensaje: 'La negociación fue rechazada y se notificó a la contraparte.'
      };
    } catch {
      return { ok: false, error: 'No se pudo rechazar la oferta en el servidor.' };
    }
  };

  const enviarContraoferta = async (
    ofertaId,
    { monto, mensaje, autorNombre, rolAutor = 'vendedor' }
  ) => {
    const objetivo = obtenerOfertaPorId(ofertaId);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró la negociación.' };
    }

    const montoNum = Number(monto || 0);
    const fechaHoy = obtenerFechaActual();
    const fechaHoraActual = obtenerFechaHoraActual();
    const fechaVencimiento = sumarDiasFecha(fechaHoy, PLAZO_DIAS_OFERTA);

    const nombreAutorFinal =
      autorNombre ||
      (rolAutor === 'vendedor'
        ? objetivo.vendedorNombre
        : objetivo.compradorNombre);

    const nuevoMov = {
      id: `m-${Date.now()}`,
      autorId: rolAutor === 'vendedor' ? objetivo.vendedorId : objetivo.compradorId,
      autorNombre: nombreAutorFinal,
      rolAutor,
      tipo: 'Contraoferta',
      monto: montoNum,
      notaMonto:
        rolAutor === 'vendedor'
          ? `propuesta del vendedor sobre ${formatearPrecio(objetivo.precioPedido)}`
          : 'nueva propuesta del comprador',
      mensaje: mensaje || '',
      fechaHora: fechaHoraActual
    };

    const payload =
      rolAutor === 'comprador'
        ? {
            ...objetivo,
            estado: 'Contraofertada',
            monto: montoNum,
            fechaVencimiento,
            mensaje: `nueva propuesta de ${formatearPrecio(montoNum)} enviada`,
            movimientos: [...(objetivo.movimientos || []), nuevoMov]
          }
        : {
            ...objetivo,
            estado: 'Contraofertada',
            montoContraoferta: montoNum,
            fechaVencimiento,
            mensaje: `contraoferta de ${formatearPrecio(montoNum)} pendiente`,
            movimientos: [...(objetivo.movimientos || []), nuevoMov]
          };

    try {
      const actualizada = await ofertasApi.update(ofertaId, payload);
      setOfertas((prev) =>
        prev.map((o) => (o.id === ofertaId ? actualizada : o))
      );

      return {
        ok: true,
        oferta: actualizada,
        mensaje:
          rolAutor === 'comprador'
            ? `Éxito. Se envió tu nueva propuesta de ${formatearPrecio(montoNum)} al vendedor.`
            : `Éxito. Se envió tu contraoferta de ${formatearPrecio(montoNum)} al comprador.`
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo enviar la contraoferta al servidor.'
      };
    }
  };

  const retirarOferta = async (ofertaId) => {
    const objetivo = obtenerOfertaPorId(ofertaId);
    if (!objetivo || objetivo.estado !== 'Enviada') {
      return {
        ok: false,
        error:
          'Solo puedes retirar tu oferta mientras el vendedor no haya respondido.'
      };
    }

    try {
      await ofertasApi.remove(ofertaId);
      setOfertas((prev) => prev.filter((o) => o.id !== ofertaId));
      return {
        ok: true,
        mensaje: 'Oferta retirada. Puedes enviar una nueva cuando quieras.'
      };
    } catch {
      return { ok: false, error: 'No se pudo retirar la oferta en el servidor.' };
    }
  };

  return (
    <OfertaContext.Provider
      value={{
        ofertas,
        cargandoOfertas,
        yaCargoOfertas,
        cargarOfertas,
        setOfertas,
        obtenerOfertaPorId,
        enviarOferta,
        aceptarOferta,
        rechazarOferta,
        enviarContraoferta,
        retirarOferta
      }}
    >
      {children}
    </OfertaContext.Provider>
  );
}

export function useOferta() {
  const context = useContext(OfertaContext);
  if (!context) {
    throw new Error('useOferta debe utilizarse dentro de un <OfertaProvider>');
  }
  return context;
}
