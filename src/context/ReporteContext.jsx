import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef
} from 'react';
import { reportesApi } from '../services/api';
import {
  CATEGORIAS,
  PUNTOS_ENCUENTRO,
  obtenerFechaActual,
  obtenerHoraActual,
  sumarDiasFecha,
  calcularDiasDesde,
  parsearFechaDDMMYYYY
} from '../data/contratoDatos';
import { useAviso } from './AvisoContext';
import { useOferta } from './OfertaContext';
import { useAcuerdo } from './AcuerdoContext';

const ReporteContext = createContext(null);

function estaEnPeriodo(fechaTexto, diasLimite) {
  if (!diasLimite) return true;
  if (!parsearFechaDDMMYYYY(fechaTexto)) return true;
  const dias = calcularDiasDesde(fechaTexto);
  return dias <= diasLimite;
}

export function ReporteProvider({ children }) {
  const { avisos, cargarAvisos } = useAviso();
  const { ofertas, cargarOfertas } = useOferta();
  const { acuerdos, cargarAcuerdos } = useAcuerdo();

  const [reportes, setReportes] = useState([]);
  const [cargandoReportes, setCargandoReportes] = useState(false);
  const [yaCargoReportes, setYaCargoReportes] = useState(false);
  const yaCargoRef = useRef(false);
  const promesaCargaRef = useRef(null);

  const cargarReportes = useCallback(async (forzar = false) => {
    if (yaCargoRef.current && !forzar) {
      return null;
    }
    if (promesaCargaRef.current && !forzar) {
      return promesaCargaRef.current;
    }

    const promesa = (async () => {
      try {
        setCargandoReportes(true);
        const lista = await reportesApi.findAll();
        if (Array.isArray(lista)) {
          yaCargoRef.current = true;
          setYaCargoReportes(true);
          setReportes(lista);
          return lista;
        }
        return [];
      } catch (err) {
        console.error('Error cargando reportes desde el API:', err);
        return [];
      } finally {
        promesaCargaRef.current = null;
        setCargandoReportes(false);
      }
    })();

    promesaCargaRef.current = promesa;
    return promesa;
  }, []);

  const cargarDatosMetricas = useCallback(async () => {
    await Promise.all([
      cargarAvisos(),
      cargarOfertas(),
      cargarAcuerdos(),
      cargarReportes()
    ]);
  }, [cargarAvisos, cargarOfertas, cargarAcuerdos, cargarReportes]);

  const obtenerReportePorId = (id) => {
    if (!id) return null;
    return reportes.find((r) => r.id === id) || null;
  };

  const obtenerReportesDeUsuario = (usuarioId) => {
    if (!usuarioId) return [];
    return reportes.filter((r) => r.usuarioReportadoId === usuarioId);
  };

  const crearReporte = async ({
    tipo = 'Aviso',
    elementoId,
    elementoTitulo,
    elementoSubtitulo,
    usuarioReportadoId,
    usuarioReportadoNombre,
    motivo,
    descripcion,
    reportante
  }) => {
    if (!motivo || !descripcion || descripcion.trim().length < 30) {
      return {
        ok: false,
        error:
          'Faltan datos. Selecciona un motivo y describe el problema (mínimo 30 caracteres).'
      };
    }

    const payload = {
      ...(yaCargoRef.current ? { id: `R-${1043 + reportes.length}` } : {}),
      tipo,
      elementoId,
      elementoTitulo,
      elementoSubtitulo,
      usuarioReportadoId,
      usuarioReportadoNombre,
      motivo,
      descripcion: descripcion.trim(),
      reportanteId: reportante?.id || 'visitante',
      reportanteNombre: reportante
        ? `${reportante.nombres.split(' ')[0]} ${reportante.apellidos.split(' ')[0]}`
        : 'Visitante',
      reportanteNombreCompleto: reportante
        ? `${reportante.nombres} ${reportante.apellidos}`
        : 'Visitante no autenticado',
      reportanteCarrera: reportante?.carrera || 'Sin sesión activa',
      reportanteReputacion: reportante?.reputacion ?? null,
      fecha: obtenerFechaActual(),
      hora: obtenerHoraActual(),
      estado: 'Nuevo',
      notaBitacora: ''
    };

    try {
      const creado = await reportesApi.create(payload);
      setReportes((prev) => [creado, ...prev]);
      return {
        ok: true,
        reporte: creado,
        mensaje: `Reporte enviado. Recibimos tu reporte ${creado.id}; te avisaremos cuando se resuelva.`
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo enviar el reporte al servidor.'
      };
    }
  };

  const iniciarRevision = async (reporteId) => {
    const objetivo = obtenerReportePorId(reporteId);
    if (!objetivo || objetivo.estado !== 'Nuevo') return;

    try {
      const actualizado = await reportesApi.update(reporteId, {
        ...objetivo,
        estado: 'En revisión'
      });
      setReportes((prev) =>
        prev.map((r) => (r.id === reporteId ? actualizado : r))
      );
    } catch (err) {
      console.error('Error actualizando revisión del reporte:', err);
    }
  };

  const guardarNotaBitacora = async (reporteId, notaBitacora) => {
    const objetivo = obtenerReportePorId(reporteId);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró el reporte.' };
    }

    try {
      const actualizado = await reportesApi.update(reporteId, {
        ...objetivo,
        notaBitacora
      });
      setReportes((prev) =>
        prev.map((r) => (r.id === reporteId ? actualizado : r))
      );
      return {
        ok: true,
        mensaje: 'Nota guardada en la bitácora del reporte.'
      };
    } catch {
      return { ok: false, error: 'No se pudo guardar la nota en el servidor.' };
    }
  };

  const resolverReporte = async (reporteId, { accion, notaBitacora }) => {
    const objetivo = obtenerReportePorId(reporteId);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró el reporte.' };
    }

    const notaFinal =
      (notaBitacora || '').trim() ||
      (accion === 'retirar_aviso'
        ? 'Se retiró el aviso reportado tras verificar el incumplimiento de las normas.'
        : 'Se bloqueó la cuenta del usuario reportado por reincidencia.');

    try {
      const actualizado = await reportesApi.update(reporteId, {
        ...objetivo,
        estado: 'Resuelto',
        accionTomada: accion,
        notaBitacora: notaFinal,
        fechaResolucion: obtenerFechaActual()
      });

      setReportes((prev) =>
        prev.map((r) => (r.id === reporteId ? actualizado : r))
      );

      return {
        ok: true,
        mensaje:
          accion === 'retirar_aviso'
            ? `Reporte ${reporteId} resuelto. El aviso fue retirado del catálogo y se notificó a las partes.`
            : `Reporte ${reporteId} resuelto. La cuenta fue bloqueada y se registró en la bitácora.`
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo resolver el reporte en el servidor.'
      };
    }
  };

  const descartarReporte = async (reporteId, notaBitacora) => {
    const objetivo = obtenerReportePorId(reporteId);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró el reporte.' };
    }

    const notaFinal =
      (notaBitacora || '').trim() ||
      'Reporte descartado tras revisar las evidencias; no infringe las normas del tablón.';

    try {
      const actualizado = await reportesApi.update(reporteId, {
        ...objetivo,
        estado: 'Descartado',
        accionTomada: 'descartado',
        notaBitacora: notaFinal,
        fechaResolucion: obtenerFechaActual()
      });

      setReportes((prev) =>
        prev.map((r) => (r.id === reporteId ? actualizado : r))
      );

      return {
        ok: true,
        mensaje: `Reporte ${reporteId} marcado como Descartado.`
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo descartar el reporte en el servidor.'
      };
    }
  };

  const obtenerConteosReportes = () => {
    return {
      todos: reportes.length,
      nuevos: reportes.filter((r) => r.estado === 'Nuevo').length,
      enRevision: reportes.filter((r) => r.estado === 'En revisión').length,
      resueltos: reportes.filter((r) => r.estado === 'Resuelto').length,
      descartados: reportes.filter((r) => r.estado === 'Descartado').length
    };
  };

  const obtenerMetricasPorPeriodo = (periodo = '30dias') => {
    const hoy = obtenerFechaActual();
    const diasLimite =
      periodo === '7dias' ? 7 : periodo === '30dias' ? 30 : null;
    const etiqueta =
      periodo === '7dias'
        ? 'Últimos 7 días'
        : periodo === '30dias'
        ? 'Últimos 30 días'
        : 'Todo el periodo';
    const rangoTexto = diasLimite
      ? `${sumarDiasFecha(hoy, -diasLimite)} – ${hoy}`
      : `Histórico hasta el ${hoy}`;

    const avisosPeriodo = diasLimite
      ? avisos.filter((a) => estaEnPeriodo(a.fechaPublicacion, diasLimite))
      : avisos;
    const avisosFuente = avisosPeriodo.length > 0 ? avisosPeriodo : avisos;

    const ofertasPeriodo = diasLimite
      ? ofertas.filter((o) => estaEnPeriodo(o.fecha, diasLimite))
      : ofertas;
    const ofertasFuente = ofertasPeriodo.length > 0 ? ofertasPeriodo : ofertas;

    const acuerdosPeriodo = diasLimite
      ? acuerdos.filter((ac) => estaEnPeriodo(ac.fechaGeneracion, diasLimite))
      : acuerdos;
    const acuerdosFuente =
      acuerdosPeriodo.length > 0 ? acuerdosPeriodo : acuerdos;

    const reportesPeriodo = diasLimite
      ? reportes.filter((r) => estaEnPeriodo(r.fecha, diasLimite))
      : reportes;

    const avisosActivos = avisos.filter((a) => a.estado === 'Publicado').length;
    const avisosVendidos = avisos.filter((a) => a.estado === 'Vendido').length;
    const acuerdosCerrados = acuerdosFuente.filter(
      (ac) => ac.estado === 'Entregado' || ac.estado === 'Acordado'
    ).length;

    const totalOfertas = ofertasFuente.length;
    const cantAceptadas = ofertasFuente.filter(
      (o) => o.estado === 'Aceptada'
    ).length;
    const cantContraoferta = ofertasFuente.filter(
      (o) => o.estado === 'Contraofertada'
    ).length;
    const cantPendientes = ofertasFuente.filter(
      (o) => o.estado === 'Enviada'
    ).length;
    const cantRechazadas = ofertasFuente.filter(
      (o) => o.estado === 'Rechazada' || o.estado === 'Vencida'
    ).length;

    const pct = (n) =>
      totalOfertas > 0 ? Math.round((n / totalOfertas) * 100) : 0;

    const vendidosConFechas = avisos.filter(
      (a) =>
        a.estado === 'Vendido' &&
        parsearFechaDDMMYYYY(a.fechaPublicacion) &&
        parsearFechaDDMMYYYY(a.fechaVenta)
    );
    const promedioDiasVenta =
      vendidosConFechas.length > 0
        ? (
            vendidosConFechas.reduce((acc, a) => {
              const ini = parsearFechaDDMMYYYY(a.fechaPublicacion).getTime();
              const fin = parsearFechaDDMMYYYY(a.fechaVenta).getTime();
              return acc + Math.max(0, (fin - ini) / (1000 * 60 * 60 * 24));
            }, 0) / vendidosConFechas.length
          ).toFixed(1)
        : '2.0';

    const conteos = obtenerConteosReportes();
    const abiertos = conteos.nuevos + conteos.enRevision;

    const conteoPorCategoria = CATEGORIAS.map((nombre) => {
      const cantidad = avisosFuente.filter(
        (a) => a.categoria === nombre && a.estado !== 'Borrador'
      ).length;
      return { nombre, cantidad };
    }).sort((a, b) => b.cantidad - a.cantidad);

    const maxCategoria = Math.max(
      1,
      ...conteoPorCategoria.map((c) => c.cantidad)
    );
    const categorias = conteoPorCategoria.map((c) => ({
      ...c,
      porcentaje: Math.round((c.cantidad / maxCategoria) * 100)
    }));

    const acuerdosConPunto = acuerdosFuente.filter((ac) =>
      Boolean(ac.puntoEncuentro)
    );
    const totalConPunto = Math.max(1, acuerdosConPunto.length);
    const puntosEncuentro = PUNTOS_ENCUENTRO.map((nombre) => {
      const cant = acuerdosConPunto.filter(
        (ac) => ac.puntoEncuentro === nombre
      ).length;
      return {
        nombre,
        acuerdos: cant,
        porcentaje: acuerdosConPunto.length > 0 ? Math.round((cant / totalConPunto) * 100) : 0
      };
    })
      .sort((a, b) => b.acuerdos - a.acuerdos)
      .map((item, idx) => ({ ...item, puesto: idx + 1 }));

    return {
      etiqueta,
      rangoTexto,
      kpis: [
        {
          etiqueta: 'AVISOS ACTIVOS',
          valor: String(avisosActivos),
          tendencia: `${avisosVendidos} vendidos · ${avisos.length} totales`
        },
        {
          etiqueta: 'ACUERDOS ACT./CERRADOS',
          valor: String(acuerdosCerrados),
          tendencia: `de ${acuerdosFuente.length} acuerdos registrados`
        },
        {
          etiqueta: 'OFERTAS ENVIADAS',
          valor: String(totalOfertas),
          tendencia: `${pct(cantAceptadas)} % aceptadas`
        },
        {
          etiqueta: 'TIEMPO HASTA VENTA',
          valor: `${promedioDiasVenta} d`,
          tendencia: 'promedio de cierre'
        },
        {
          etiqueta: 'REPORTES ABIERTOS',
          valor: String(abiertos),
          tendencia: `${conteos.nuevos} nuevos · ${conteos.enRevision} en rev.`,
          alerta: abiertos > 0
        }
      ],
      categorias,
      puntosEncuentro,
      ofertasTotal: totalOfertas,
      ofertasDesglose: [
        {
          estado: 'Aceptadas',
          cantidad: cantAceptadas,
          porcentaje: pct(cantAceptadas),
          color: '#2E6B3E'
        },
        {
          estado: 'En contraoferta',
          cantidad: cantContraoferta,
          porcentaje: pct(cantContraoferta),
          color: '#B8621B'
        },
        {
          estado: 'Pendientes',
          cantidad: cantPendientes,
          porcentaje: pct(cantPendientes),
          color: '#2B5B84'
        },
        {
          estado: 'Rechazadas',
          cantidad: cantRechazadas,
          porcentaje: pct(cantRechazadas),
          color: '#9E9388'
        }
      ],
      moderacion: [
        {
          etiqueta: 'Reportes recibidos',
          valor: String(reportesPeriodo.length || reportes.length)
        },
        {
          etiqueta: 'Resueltos',
          valor: String(conteos.resueltos)
        },
        {
          etiqueta: 'Descartados',
          valor: String(conteos.descartados)
        }
      ]
    };
  };

  return (
    <ReporteContext.Provider
      value={{
        reportes,
        cargandoReportes,
        yaCargoReportes,
        cargarReportes,
        cargarDatosMetricas,
        setReportes,
        crearReporte,
        obtenerReportePorId,
        obtenerReportesDeUsuario,
        iniciarRevision,
        guardarNotaBitacora,
        resolverReporte,
        descartarReporte,
        obtenerConteosReportes,
        obtenerMetricasPorPeriodo
      }}
    >
      {children}
    </ReporteContext.Provider>
  );
}

export function useReporte() {
  const context = useContext(ReporteContext);
  if (!context) {
    throw new Error('useReporte debe utilizarse dentro de un <ReporteProvider>');
  }
  return context;
}
