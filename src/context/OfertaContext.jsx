import { createContext, useContext, useState, useEffect } from 'react';
import { ofertasIniciales } from '../data/ofertasData';
import {
  STORAGE_KEYS,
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

function normalizarListaOfertas(lista = []) {
  return lista.map(evaluarVencimientoOferta);
}

export function OfertaProvider({ children }) {
  const [ofertas, setOfertas] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEYS.OFERTAS);
      if (guardado) {
        const parsed = JSON.parse(guardado);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return normalizarListaOfertas(parsed);
        }
      }
    } catch (err) {
      console.error('Error leyendo ofertas de localStorage:', err);
    }
    return normalizarListaOfertas(ofertasIniciales);
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.OFERTAS, JSON.stringify(ofertas));
    } catch (err) {
      console.error('Error guardando ofertas en localStorage:', err);
    }
  }, [ofertas]);

  const obtenerOfertaPorId = (id) => {
    if (!id) return null;
    return ofertas.find((o) => o.id === id) || null;
  };

  const enviarOferta = ({ aviso, comprador, monto, mensaje }) => {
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

    const nueva = {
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

    setOfertas((prev) => [nueva, ...prev]);
    return {
      ok: true,
      oferta: nueva,
      mensaje: `Éxito. Tu oferta de ${formatearPrecio(montoNum)} se envió. Te avisaremos cuando el vendedor responda.`
    };
  };

  const aceptarOferta = (ofertaId, codigoAcuerdoExterno, montoFinalAcordado) => {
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
      return { ok: false, error: 'No se pudo asociar un código de acuerdo válido.' };
    }

    const otrasRechazadas = ofertas.filter(
      (o) =>
        o.id !== ofertaId &&
        o.avisoId === objetivo.avisoId &&
        (o.estado === 'Enviada' || o.estado === 'Contraofertada')
    ).length;

    const ofertaAceptada = {
      ...objetivo,
      monto: montoCerrado,
      estado: 'Aceptada',
      acuerdoId: codigoAcuerdo,
      mensaje: `aceptada por ${formatearPrecio(montoCerrado)}`
    };

    setOfertas((prev) =>
      prev.map((o) => {
        if (o.id === ofertaId) return ofertaAceptada;
        if (
          o.avisoId === objetivo.avisoId &&
          (o.estado === 'Enviada' || o.estado === 'Contraofertada')
        ) {
          return {
            ...o,
            estado: 'Rechazada',
            mensaje: 'Rechazada automáticamente al aceptarse otra oferta'
          };
        }
        return o;
      })
    );

    return {
      ok: true,
      acuerdoId: codigoAcuerdo,
      oferta: ofertaAceptada,
      otrasOfertasRechazadas: otrasRechazadas,
      mensaje: `Oferta aceptada. Se generó el acuerdo ${codigoAcuerdo}.`
    };
  };

  const rechazarOferta = (ofertaId) => {
    const objetivo = obtenerOfertaPorId(ofertaId);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró la oferta a rechazar.' };
    }

    const ofertaRechazada = { ...objetivo, estado: 'Rechazada' };
    setOfertas((prev) =>
      prev.map((o) => (o.id === ofertaId ? ofertaRechazada : o))
    );

    return {
      ok: true,
      oferta: ofertaRechazada,
      mensaje: 'La negociación fue rechazada y se notificó a la contraparte.'
    };
  };

  const enviarContraoferta = (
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
      (rolAutor === 'vendedor' ? objetivo.vendedorNombre : objetivo.compradorNombre);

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

    const ofertaActualizada =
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

    setOfertas((prev) =>
      prev.map((o) => (o.id === ofertaId ? ofertaActualizada : o))
    );

    return {
      ok: true,
      oferta: ofertaActualizada,
      mensaje:
        rolAutor === 'comprador'
          ? `Éxito. Se envió tu nueva propuesta de ${formatearPrecio(montoNum)} al vendedor.`
          : `Éxito. Se envió tu contraoferta de ${formatearPrecio(montoNum)} al comprador.`
    };
  };

  const retirarOferta = (ofertaId) => {
    const objetivo = obtenerOfertaPorId(ofertaId);
    if (!objetivo || objetivo.estado !== 'Enviada') {
      return {
        ok: false,
        error: 'Solo puedes retirar tu oferta mientras el vendedor no haya respondido.'
      };
    }

    setOfertas((prev) => prev.filter((o) => o.id !== ofertaId));
    return {
      ok: true,
      mensaje: 'Oferta retirada. Puedes enviar una nueva cuando quieras.'
    };
  };

  return (
    <OfertaContext.Provider
      value={{
        ofertas,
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
