import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useReporte } from '../../../context/ReporteContext';
import { useAuth } from '../../../context/AuthContext';
import { useAviso } from '../../../context/AvisoContext';
import { formatearPrecio } from '../../../data/contratoDatos';
import { obtenerPortadaAviso } from '../../../data/imagenesDatos';
import BadgeEstado from '../../../components/BadgeEstado/BadgeEstado';
import Notificacion from '../../../components/Notificacion/Notificacion';
import ModalBloquearCuenta from '../../../components/Modales/ModalBloquearCuenta';
import '../admin.css';

export default function DetalleReportePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    obtenerReportePorId,
    cargarReportes,
    yaCargoReportes,
    obtenerReportesDeUsuario,
    resolverReporte,
    descartarReporte
  } = useReporte();
  const { usuarios, bloquearCuentaUsuario } = useAuth();
  const { avisos, editarAviso, retirarAvisosDeUsuario } = useAviso();

  useEffect(() => {
    cargarReportes();
  }, [cargarReportes]);

  const reporte = obtenerReportePorId(id);

  const [notaBitacora, setNotaBitacora] = useState(
    reporte?.notaBitacora || ''
  );
  const [feedback, setFeedback] = useState(null);
  const [modalBloqueoAbierto, setModalBloqueoAbierto] = useState(false);

  useEffect(() => {
    if (reporte) {
      setNotaBitacora(reporte.notaBitacora || '');
    }
  }, [reporte?.id]);

  if (!reporte && !yaCargoReportes) {
    return (
      <div className="page-container">
        <p className="text-aux">Cargando reporte...</p>
      </div>
    );
  }

  if (!reporte) {
    return (
      <div className="page-container">
        <div className="card-surface adm-report-main-card">
          <h2 className="title-screen">Reporte no encontrado</h2>
          <p className="text-aux">
            No existe un reporte con el código solicitado.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/admin/reportes')}
          >
            Volver a la bandeja
          </button>
        </div>
      </div>
    );
  }

  const usuarioReportado =
    usuarios.find((u) => u.id === reporte.usuarioReportadoId) ||
    (reporte.usuarioReportado
      ? {
          ...reporte.usuarioReportado,
          reportesAcumulados: reporte.usuarioReportadoReportes ?? 1
        }
      : {
          id: reporte.usuarioReportadoId,
          nombres: reporte.usuarioReportadoNombre || 'Usuario reportado',
          apellidos: '',
          correo: '',
          carrera: '',
          reputacion: reporte.usuarioReportadoReputacion ?? 0,
          reportesAcumulados: reporte.usuarioReportadoReportes ?? 1,
          acuerdosCerrados: reporte.usuarioReportadoAcuerdos ?? 0,
          estadoCuenta: 'Con reportes'
        });

  const avisoAsociado =
    reporte.tipo === 'Aviso'
      ? avisos.find((a) => a.id === reporte.elementoId) || reporte.aviso
      : null;

  const portadaUrl = obtenerPortadaAviso(
    avisoAsociado || {
      id: reporte.elementoId,
      titulo: reporte.elementoTitulo
    }
  );

  const otrosReportesUsuario = obtenerReportesDeUsuario(
    reporte.usuarioReportadoId
  ).filter((r) => r.id !== reporte.id);

  const totalReportesUsuario =
    usuarioReportado.reportesAcumulados || otrosReportesUsuario.length + 1;

  const yaCerrado =
    reporte.estado === 'Resuelto' || reporte.estado === 'Descartado';

  const handleRetirarAviso = async () => {
    if (!notaBitacora.trim()) {
      setFeedback({
        tipo: 'error',
        titulo: 'Falta la nota.',
        mensaje: 'Explica la razón de la acción antes de continuar.'
      });
      return;
    }

    if (reporte.elementoId) {
      await editarAviso(reporte.elementoId, { estado: 'Retirado' });
    }

    const res = await resolverReporte(reporte.id, {
      accion: 'retirar_aviso',
      notaBitacora
    });

    if (res.ok) {
      setFeedback({
        tipo: 'exito',
        titulo: 'Aviso retirado.',
        mensaje: res.mensaje
      });
    }
  };

  const handleConfirmarBloqueo = async ({ motivo, detalle }) => {
    const notaCombinada = `${motivo}: ${detalle}`;
    setNotaBitacora(notaCombinada);

    await bloquearCuentaUsuario(usuarioReportado.id, { motivo, detalle });
    await retirarAvisosDeUsuario(usuarioReportado.id);

    const res = await resolverReporte(reporte.id, {
      accion: 'bloquear_cuenta',
      notaBitacora: notaCombinada
    });

    setModalBloqueoAbierto(false);
    if (res.ok) {
      setFeedback({
        tipo: 'exito',
        titulo: 'Cuenta bloqueada.',
        mensaje: res.mensaje
      });
    }
  };

  const handleDescartar = async () => {
    if (!notaBitacora.trim()) {
      setFeedback({
        tipo: 'error',
        titulo: 'Falta la nota.',
        mensaje: 'Explica la razón de la acción antes de continuar.'
      });
      return;
    }

    const res = await descartarReporte(reporte.id, notaBitacora);
    if (res.ok) {
      setFeedback({
        tipo: 'info',
        titulo: 'Reporte descartado.',
        mensaje: res.mensaje
      });
    }
  };

  const nombreCortoReportado = (reporte.usuarioReportadoNombre || '')
    .split(' ')
    .slice(0, 2)
    .join(' ');

  return (
    <div className="page-container">
      <nav className="breadcrumbs">
        <Link to="/admin/reportes">Bandeja de reportes</Link>
        <span>›</span>
        <span>{reporte.id}</span>
      </nav>

      <div className="adm-detail-layout">
        <div className="card-surface adm-report-main-card">
          <div className="adm-report-header-bar">
            <div className="adm-report-header-left">
              <h1 className="title-screen">Reporte {reporte.id}</h1>
              <BadgeEstado estado={reporte.estado} />
            </div>
            <span className="text-aux">
              Recibido el {reporte.fecha} · {reporte.hora}
            </span>
          </div>

          <div className="adm-reported-item-card">
            <span className="label-upper">
              ELEMENTO REPORTADO · {reporte.tipo.toUpperCase()}
            </span>

            <div className="adm-reported-item-row">
              <div className="adm-reported-item-left">
                <div className="striped-placeholder adm-reported-thumb">
                  {portadaUrl && (
                    <img
                      src={portadaUrl}
                      alt={reporte.elementoTitulo}
                      className="media-img-cover"
                    />
                  )}
                </div>
                <div>
                  <div className="adm-reported-item-title">
                    {reporte.elementoTitulo}
                  </div>
                  <div className="text-aux">
                    {reporte.elementoCategoria || reporte.elementoSubtitulo}
                  </div>
                  <div className="adm-reported-price-row">
                    {reporte.elementoPrecio !== undefined && (
                      <span className="adm-reported-price">
                        {formatearPrecio(reporte.elementoPrecio)}
                      </span>
                    )}
                    <span className="text-aux">
                      Vendedor: <strong>{reporte.usuarioReportadoNombre}</strong> ·{' '}
                      {usuarioReportado.reputacion} ★ · {totalReportesUsuario}{' '}
                      reportes
                    </span>
                  </div>
                </div>
              </div>

              {reporte.tipo === 'Aviso' && avisoAsociado ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigate(`/aviso/${avisoAsociado.id}`)}
                >
                  Ver aviso completo
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigate('/admin/usuarios')}
                >
                  Ver en padrón
                </button>
              )}
            </div>
          </div>

          <div>
            <span className="label-upper">MOTIVO DEL REPORTE</span>
            <div className="adm-motivo-badge-wrap">
              <BadgeEstado estado={reporte.motivo} variante="error" />
            </div>

            <div className="adm-evidence-quote">
              “{reporte.descripcion}”
            </div>

            <div className="text-aux">
              Reportado por:{' '}
              <strong>
                {reporte.reportanteNombreCompleto || reporte.reportanteNombre}
              </strong>
              {reporte.reportanteCarrera ? ` · ${reporte.reportanteCarrera}` : ''}
              {reporte.reportanteReputacion
                ? ` · ${reporte.reportanteReputacion} ★`
                : ''}
            </div>
          </div>

          <div className="adm-section-block">
            <span className="label-upper">
              HISTORIAL DE REPORTES DEL USUARIO
            </span>

            <div className="adm-timeline-list">
              {avisoAsociado && (
                <div className="adm-timeline-item">
                  <span className="adm-timeline-dot adm-timeline-dot--green" />
                  <span>
                    {avisoAsociado.fechaPublicacion} — {nombreCortoReportado}{' '}
                    publicó el aviso.
                  </span>
                </div>
              )}

              {otrosReportesUsuario.map((otro) => (
                <div key={otro.id} className="adm-timeline-item">
                  <span className="adm-timeline-dot adm-timeline-dot--orange" />
                  <span>
                    {otro.fecha} · {otro.hora} — Recibió el reporte {otro.id} (
                    {otro.motivo.toLowerCase()} · {otro.estado.toLowerCase()}).
                  </span>
                </div>
              ))}

              <div className="adm-timeline-item">
                <span className="adm-timeline-dot adm-timeline-dot--red" />
                <span>
                  {reporte.fecha} · {reporte.hora} — Recibió este reporte{' '}
                  {reporte.id}.
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="adm-right-col">
          <div className="card-surface adm-resolve-card">
            <h2 className="adm-resolve-title">Resolver reporte</h2>
            <p className="text-aux adm-resolve-subtitle">
              Toda acción queda registrada en la bitácora de moderación.
            </p>

            <div className="form-group">
              <label className="label-upper">NOTA PARA LA BITÁCORA</label>
              <textarea
                rows={4}
                className="form-textarea"
                placeholder="Describe el sustento de la acción de moderación..."
                value={notaBitacora}
                onChange={(e) => setNotaBitacora(e.target.value)}
              />
              <span className="field-hint">
                Obligatoria al retirar un aviso o bloquear una cuenta.
              </span>
            </div>

            <div className="adm-resolve-actions">
              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={yaCerrado}
                onClick={handleRetirarAviso}
              >
                Retirar el aviso del catálogo
              </button>

              <button
                type="button"
                className="btn btn-destructive btn-block"
                disabled={
                  usuarioReportado.estadoCuenta === 'Bloqueado' ||
                  usuarioReportado.estadoCuenta === 'Bloqueada'
                }
                onClick={() => setModalBloqueoAbierto(true)}
              >
                {usuarioReportado.estadoCuenta === 'Bloqueado' ||
                usuarioReportado.estadoCuenta === 'Bloqueada'
                  ? 'Cuenta ya bloqueada'
                  : `Bloquear la cuenta de ${nombreCortoReportado}`}
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-block"
                disabled={yaCerrado}
                onClick={handleDescartar}
              >
                Descartar el reporte
              </button>
            </div>

            {yaCerrado && (
              <div className="adm-closed-summary">
                <strong>Reporte cerrado ({reporte.estado}):</strong>
                <p className="text-aux">
                  {reporte.notaBitacora ||
                    'Resuelto por el administrador del tablón.'}
                </p>
              </div>
            )}
          </div>

          {feedback && (
            <div className="card-surface adm-resolve-card">
              <span className="label-upper">NOTIFICACIÓN DE MODERACIÓN</span>
              <Notificacion
                tipo={feedback.tipo}
                titulo={feedback.titulo}
                mensaje={feedback.mensaje}
                onClose={() => setFeedback(null)}
              />
            </div>
          )}
        </div>
      </div>

      <ModalBloquearCuenta
        abierto={modalBloqueoAbierto}
        onClose={() => setModalBloqueoAbierto(false)}
        usuario={usuarioReportado}
        onConfirmar={handleConfirmarBloqueo}
      />
    </div>
  );
}
