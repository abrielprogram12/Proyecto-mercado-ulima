import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef
} from 'react';
import { acuerdosApi } from '../services/api';
import {
  ESTADOS_ACUERDO,
  ESTADOS_AVISO,
  FRANJAS_HORARIAS,
  PUNTOS_ENCUENTRO,
  obtenerFechaActual,
  obtenerFechaHoraActual
} from '../data/contratoDatos';
import { useAuth } from './AuthContext';
import { useAviso } from './AvisoContext';

const AcuerdoContext = createContext(null);

const ETAPA_COORDINACION = [
  ESTADOS_ACUERDO.ESPERANDO_RESPUESTA,
  ESTADOS_ACUERDO.PROPUESTA_RECIBIDA
];
const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const FORMATO_FECHA = /^(\d{2})\/(\d{2})\/(\d{4})$/;

const primerNombre = (nombreCompleto = '') => nombreCompleto.split(' ')[0];
const minusculaInicial = (texto = '') =>
  texto.charAt(0).toLowerCase() + texto.slice(1);

function crearEvento(titulo, autor, color) {
  return {
    id: `t-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    titulo,
    detalle: `${obtenerFechaHoraActual()} · ${autor}`,
    color
  };
}

function generarCodigoEntrega() {
  const tramo = () =>
    Array.from(
      { length: 3 },
      () => ALFABETO_CODIGO[Math.floor(Math.random() * ALFABETO_CODIGO.length)]
    ).join('');
  return `${tramo()}-${tramo()}`;
}

function validarEncuentro({ punto, fecha, franja }) {
  const errores = {};
  if (!PUNTOS_ENCUENTRO.includes(punto)) {
    errores.punto = 'Elige un punto de encuentro.';
  }

  const partes = FORMATO_FECHA.exec(fecha || '');
  if (!partes) {
    errores.fecha = 'Elige una fecha.';
  } else {
    const elegida = new Date(
      Number(partes[3]),
      Number(partes[2]) - 1,
      Number(partes[1])
    );
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    if (elegida < hoy) {
      errores.fecha = 'La fecha no puede ser anterior a hoy.';
    }
  }

  if (!FRANJAS_HORARIAS.includes(franja)) {
    errores.franja = 'Elige una franja horaria.';
  }
  return errores;
}

export function AcuerdoProvider({ children }) {
  const { obtenerUsuarioPorId } = useAuth();
  const { obtenerAvisoPorId, cambiarEstadoAviso } = useAviso();

  const [acuerdos, setAcuerdos] = useState([]);
  const [cargandoAcuerdos, setCargandoAcuerdos] = useState(false);
  const [yaCargoAcuerdos, setYaCargoAcuerdos] = useState(false);
  const yaCargoRef = useRef(false);
  const promesaCargaRef = useRef(null);

  const cargarAcuerdos = useCallback(async (forzar = false) => {
    if (yaCargoRef.current && !forzar) {
      return null;
    }
    if (promesaCargaRef.current && !forzar) {
      return promesaCargaRef.current;
    }

    const promesa = (async () => {
      try {
        setCargandoAcuerdos(true);
        const lista = await acuerdosApi.findAll();
        if (Array.isArray(lista)) {
          yaCargoRef.current = true;
          setYaCargoAcuerdos(true);
          setAcuerdos(lista);
          return lista;
        }
        return [];
      } catch (err) {
        console.error('Error cargando acuerdos desde el API:', err);
        return [];
      } finally {
        promesaCargaRef.current = null;
        setCargandoAcuerdos(false);
      }
    })();

    promesaCargaRef.current = promesa;
    return promesa;
  }, []);

  const obtenerAcuerdoPorId = (id) =>
    acuerdos.find((a) => a.id === id) || null;

  const rolEnAcuerdo = (acuerdo, usuarioId) => {
    if (!acuerdo || !usuarioId) return null;
    if (acuerdo.vendedorId === usuarioId) return 'vendedor';
    if (acuerdo.compradorId === usuarioId) return 'comprador';
    return null;
  };

  const obtenerAcuerdosDeUsuario = (usuarioId) =>
    acuerdos.filter((a) => rolEnAcuerdo(a, usuarioId) !== null);

  const proponenteDe = (acuerdo) =>
    acuerdo.propuestaPor ||
    (acuerdo.estado === ESTADOS_ACUERDO.PROPUESTA_RECIBIDA
      ? acuerdo.compradorId
      : acuerdo.vendedorId);

  const estadoParaUsuario = (acuerdo, usuarioId) => {
    if (!ETAPA_COORDINACION.includes(acuerdo.estado)) return acuerdo.estado;
    if (!acuerdo.puntoEncuentro) return ESTADOS_ACUERDO.ESPERANDO_RESPUESTA;
    return proponenteDe(acuerdo) === usuarioId
      ? ESTADOS_ACUERDO.ESPERANDO_RESPUESTA
      : ESTADOS_ACUERDO.PROPUESTA_RECIBIDA;
  };

  const nombreEnAcuerdo = (acuerdo, usuarioId) =>
    usuarioId === acuerdo.vendedorId
      ? acuerdo.vendedorNombre
      : acuerdo.compradorNombre;

  const persistirActualizacion = async (id, payload) => {
    const guardado = await acuerdosApi.update(id, payload);
    setAcuerdos((prev) => prev.map((a) => (a.id === id ? guardado : a)));
    return guardado;
  };

  const buscarParaActuar = (id, usuarioId) => {
    const acuerdo = acuerdos.find((a) => a.id === id);
    if (!acuerdo) return { error: 'No encontramos este acuerdo.' };
    const rol = rolEnAcuerdo(acuerdo, usuarioId);
    if (!rol) return { error: 'Tu cuenta no tiene permisos sobre este acuerdo.' };
    return { acuerdo, rol };
  };

  const crearAcuerdoDesdeOferta = async (
    oferta,
    { otrasOfertasRechazadas } = {}
  ) => {
    if (!oferta) {
      return { ok: false, error: 'No se encontró la oferta aceptada.' };
    }

    const listaActual = yaCargoRef.current
      ? acuerdos
      : (await cargarAcuerdos(true)) || [];

    const existente = listaActual.find(
      (a) =>
        a.ofertaId === oferta.id ||
        (oferta.acuerdoId && a.id === oferta.acuerdoId)
    );
    if (existente) return { ok: true, acuerdo: existente, yaExistia: true };

    const aviso = obtenerAvisoPorId(oferta.avisoId) || oferta.aviso;
    const vendedor =
      obtenerUsuarioPorId(oferta.vendedorId) || oferta.aviso?.vendedor;
    const comprador =
      obtenerUsuarioPorId(oferta.compradorId) || oferta.comprador;
    const numeros = listaActual
      .map((a) => Number(String(a.id).replace(/\D/g, '')))
      .filter(Number.isFinite);
    const id = `A-${Math.max(2000, ...numeros) + 1}`;

    const payload = {
      id,
      ofertaId: oferta.id,
      avisoId: oferta.avisoId,
      avisoTitulo: oferta.avisoTitulo,
      avisoSubtitulo: aviso
        ? `${aviso.categoria} · ${aviso.curso} · ${aviso.condicion}`
        : '',
      precioPedido: oferta.precioPedido,
      montoAcordado: oferta.monto,
      vendedorId: oferta.vendedorId,
      vendedorNombre: oferta.vendedorNombre,
      vendedorTelefono: vendedor?.telefono || '',
      compradorId: oferta.compradorId,
      compradorNombre: oferta.compradorNombre,
      compradorCarrera: oferta.compradorCarrera || comprador?.carrera || '',
      compradorReputacion:
        oferta.compradorReputacion ?? comprador?.reputacion ?? 5,
      compradorTelefono: comprador?.telefono || '',
      estado: ESTADOS_ACUERDO.ESPERANDO_RESPUESTA,
      puntoEncuentro: null,
      fechaEncuentro: null,
      franjaHoraria: null,
      mensajePropuesta: null,
      propuestaPor: null,
      codigoEntrega: null,
      confirmadoVendedor: false,
      confirmadoComprador: false,
      fechaConfirmacionVendedor: null,
      fechaConfirmacionComprador: null,
      pendienteCalificar: false,
      otrasOfertasRechazadas: otrasOfertasRechazadas ?? null,
      fechaGeneracion: obtenerFechaActual(),
      trazabilidad: [
        crearEvento(
          `Oferta aceptada — S/ ${Number(oferta.monto).toFixed(2)}`,
          oferta.vendedorNombre,
          'green'
        )
      ]
    };

    try {
      const creado = await acuerdosApi.create(payload);
      setAcuerdos((prev) => [creado, ...prev]);
      return { ok: true, acuerdo: creado };
    } catch {
      return {
        ok: false,
        error: 'No se pudo generar el acuerdo en el servidor.'
      };
    }
  };

  const proponerEncuentro = async (
    id,
    usuarioId,
    { punto, fecha, franja, mensaje = '' }
  ) => {
    const { acuerdo, rol, error } = buscarParaActuar(id, usuarioId);
    if (error) return { ok: false, error };
    if (!ETAPA_COORDINACION.includes(acuerdo.estado)) {
      return { ok: false, error: 'Este acuerdo ya no está en coordinación.' };
    }

    const errores = validarEncuentro({ punto, fecha, franja });
    const cantidad = Object.keys(errores).length;
    if (cantidad > 0) {
      return {
        ok: false,
        errores,
        error: `Revisa ${
          cantidad === 1 ? '1 campo' : `${cantidad} campos`
        }. Corrige lo marcado en rojo para continuar.`
      };
    }

    const esAlternativa =
      Boolean(acuerdo.puntoEncuentro) && proponenteDe(acuerdo) !== usuarioId;
    const evento = crearEvento(
      `${
        esAlternativa ? 'Alternativa' : 'Propuesta de encuentro'
      }: ${punto} · ${fecha} · ${franja}`,
      nombreEnAcuerdo(acuerdo, usuarioId),
      esAlternativa ? 'orange' : 'blue'
    );

    try {
      await persistirActualizacion(id, {
        ...acuerdo,
        estado: ESTADOS_ACUERDO.PROPUESTA_RECIBIDA,
        puntoEncuentro: punto,
        fechaEncuentro: fecha,
        franjaHoraria: franja,
        mensajePropuesta: mensaje.trim(),
        propuestaPor: usuarioId,
        trazabilidad: [...(acuerdo.trazabilidad || []), evento]
      });

      const otro =
        rol === 'vendedor' ? acuerdo.compradorNombre : acuerdo.vendedorNombre;
      return {
        ok: true,
        mensaje: `Tu propuesta se envió. Te avisaremos cuando ${primerNombre(
          otro
        )} responda.`
      };
    } catch {
      return { ok: false, error: 'No se pudo enviar la propuesta al servidor.' };
    }
  };

  const aceptarPropuesta = async (id, usuarioId) => {
    const { acuerdo, error } = buscarParaActuar(id, usuarioId);
    if (error) return { ok: false, error };
    if (!ETAPA_COORDINACION.includes(acuerdo.estado) || !acuerdo.puntoEncuentro) {
      return { ok: false, error: 'No hay una propuesta pendiente por aceptar.' };
    }
    if (proponenteDe(acuerdo) === usuarioId) {
      return {
        ok: false,
        error:
          'No puedes aceptar tu propia propuesta; espera la respuesta de la otra parte.'
      };
    }

    const evento = crearEvento(
      'Punto y horario acordados',
      nombreEnAcuerdo(acuerdo, usuarioId),
      'green'
    );
    const codigo = generarCodigoEntrega();

    try {
      await persistirActualizacion(id, {
        ...acuerdo,
        estado: ESTADOS_ACUERDO.ACORDADO,
        codigoEntrega: codigo,
        confirmadoVendedor: false,
        confirmadoComprador: false,
        fechaConfirmacionVendedor: null,
        fechaConfirmacionComprador: null,
        trazabilidad: [...(acuerdo.trazabilidad || []), evento]
      });

      return {
        ok: true,
        mensaje:
          'Aceptaste la propuesta. Se generó el código de entrega para ambos.'
      };
    } catch {
      return { ok: false, error: 'No se pudo confirmar el acuerdo en el servidor.' };
    }
  };

  const reabrirCoordinacion = async (id, usuarioId) => {
    const { acuerdo, error } = buscarParaActuar(id, usuarioId);
    if (error) return { ok: false, error };
    if (acuerdo.estado !== ESTADOS_ACUERDO.ACORDADO) {
      return {
        ok: false,
        error: 'Solo se puede modificar un acuerdo que está acordado.'
      };
    }

    const evento = crearEvento(
      'Se reabrió la coordinación del encuentro',
      nombreEnAcuerdo(acuerdo, usuarioId),
      'orange'
    );

    try {
      await persistirActualizacion(id, {
        ...acuerdo,
        estado: ESTADOS_ACUERDO.ESPERANDO_RESPUESTA,
        puntoEncuentro: null,
        fechaEncuentro: null,
        franjaHoraria: null,
        mensajePropuesta: null,
        propuestaPor: null,
        codigoEntrega: null,
        confirmadoVendedor: false,
        confirmadoComprador: false,
        fechaConfirmacionVendedor: null,
        fechaConfirmacionComprador: null,
        trazabilidad: [...(acuerdo.trazabilidad || []), evento]
      });

      return {
        ok: true,
        mensaje:
          'El código de entrega anterior quedó sin efecto. Propongan un nuevo punto y horario.'
      };
    } catch {
      return { ok: false, error: 'No se pudo reabrir la coordinación.' };
    }
  };

  const confirmarEntrega = async (id, usuarioId) => {
    const { acuerdo, rol, error } = buscarParaActuar(id, usuarioId);
    if (error) return { ok: false, error };
    if (acuerdo.estado !== ESTADOS_ACUERDO.ACORDADO) {
      return {
        ok: false,
        error: 'Solo puedes confirmar la entrega de un acuerdo que está acordado.'
      };
    }

    const campo =
      rol === 'vendedor' ? 'confirmadoVendedor' : 'confirmadoComprador';
    const campoFecha =
      rol === 'vendedor'
        ? 'fechaConfirmacionVendedor'
        : 'fechaConfirmacionComprador';
    if (acuerdo[campo]) return { ok: false, error: 'Ya confirmaste esta entrega.' };

    const cerrado =
      rol === 'vendedor'
        ? acuerdo.confirmadoComprador
        : acuerdo.confirmadoVendedor;
    const otro =
      rol === 'vendedor' ? acuerdo.compradorNombre : acuerdo.vendedorNombre;
    const evento = crearEvento(
      cerrado
        ? `Entrega confirmada por ambas partes en ${acuerdo.puntoEncuentro}`
        : `Entrega confirmada por ${nombreEnAcuerdo(acuerdo, usuarioId)}`,
      nombreEnAcuerdo(acuerdo, usuarioId),
      'green'
    );
    const fechaConfirmacion = obtenerFechaHoraActual();

    try {
      await persistirActualizacion(id, {
        ...acuerdo,
        [campo]: true,
        [campoFecha]: fechaConfirmacion,
        estado: cerrado ? ESTADOS_ACUERDO.ENTREGADO : acuerdo.estado,
        pendienteCalificar: cerrado ? true : acuerdo.pendienteCalificar,
        trazabilidad: [...(acuerdo.trazabilidad || []), evento]
      });

      if (cerrado && acuerdo.avisoId) {
        await cambiarEstadoAviso(acuerdo.avisoId, ESTADOS_AVISO.VENDIDO);
      }

      return {
        ok: true,
        cerrado,
        mensaje: cerrado
          ? 'Entrega confirmada por ambos. El aviso pasó a vendido; ya puedes calificar a la contraparte.'
          : `Falta la confirmación de la otra parte. Te avisaremos cuando ${primerNombre(
              otro
            )} confirme la entrega.`
      };
    } catch {
      return { ok: false, error: 'No se pudo registrar la confirmación.' };
    }
  };

  const cancelarAcuerdo = async (
    id,
    usuarioId,
    { motivo, comentario = '' } = {}
  ) => {
    const { acuerdo, rol, error } = buscarParaActuar(id, usuarioId);
    if (error) return { ok: false, error };
    if (
      acuerdo.estado === ESTADOS_ACUERDO.ENTREGADO ||
      acuerdo.estado === ESTADOS_ACUERDO.CANCELADO
    ) {
      return {
        ok: false,
        error: 'Este acuerdo ya está cerrado y no se puede cancelar.'
      };
    }
    if (!motivo) {
      return {
        ok: false,
        error: 'Selecciona un motivo para poder cancelar el acuerdo.'
      };
    }

    const evento = crearEvento(
      `Acuerdo cancelado: ${minusculaInicial(motivo)}`,
      nombreEnAcuerdo(acuerdo, usuarioId),
      'red'
    );

    try {
      await persistirActualizacion(id, {
        ...acuerdo,
        estado: ESTADOS_ACUERDO.CANCELADO,
        motivoCancelacion: motivo,
        comentarioCancelacion: comentario.trim(),
        canceladoPor: usuarioId,
        codigoEntrega: null,
        trazabilidad: [...(acuerdo.trazabilidad || []), evento]
      });

      if (acuerdo.avisoId) {
        await cambiarEstadoAviso(acuerdo.avisoId, ESTADOS_AVISO.PUBLICADO);
      }

      const otro =
        rol === 'vendedor' ? acuerdo.compradorNombre : acuerdo.vendedorNombre;
      return {
        ok: true,
        mensaje: `Acuerdo cancelado. El aviso volvió al catálogo y se notificó a ${otro}.`
      };
    } catch {
      return { ok: false, error: 'No se pudo cancelar el acuerdo en el servidor.' };
    }
  };

  const marcarAcuerdoCalificado = async (id) => {
    const objetivo = obtenerAcuerdoPorId(id);
    if (!objetivo) return { ok: false };
    try {
      await persistirActualizacion(id, {
        ...objetivo,
        pendienteCalificar: false
      });
      return { ok: true };
    } catch {
      return { ok: false };
    }
  };

  return (
    <AcuerdoContext.Provider
      value={{
        acuerdos,
        cargandoAcuerdos,
        yaCargoAcuerdos,
        cargarAcuerdos,
        setAcuerdos,
        obtenerAcuerdoPorId,
        obtenerAcuerdosDeUsuario,
        rolEnAcuerdo,
        estadoParaUsuario,
        crearAcuerdoDesdeOferta,
        proponerEncuentro,
        aceptarPropuesta,
        reabrirCoordinacion,
        confirmarEntrega,
        cancelarAcuerdo,
        marcarAcuerdoCalificado
      }}
    >
      {children}
    </AcuerdoContext.Provider>
  );
}

export function useAcuerdo() {
  const context = useContext(AcuerdoContext);
  if (!context) {
    throw new Error('useAcuerdo debe utilizarse dentro de un <AcuerdoProvider>');
  }
  return context;
}
