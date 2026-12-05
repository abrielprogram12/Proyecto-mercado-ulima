import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useAviso } from '../../../context/AvisoContext';
import { useAcuerdo } from '../../../context/AcuerdoContext';
import { useCalificacion } from '../../../context/CalificacionContext';
import {
  PLAZO_DIAS_EDICION_CALIFICACION,
  formatearPrecio,
  obtenerFechaActual,
  sumarDiasFecha
} from '../../../data/contratoDatos';
import { obtenerPortadaAviso } from '../../../data/imagenesDatos';
import Estrellas from '../../../components/Estrellas/Estrellas';
import BadgeEstado from '../../../components/BadgeEstado/BadgeEstado';
import EstadoVacio from '../../../components/EstadoVacio/EstadoVacio';
import Notificacion from '../../../components/Notificacion/Notificacion';
import { ASPECTOS_OPCIONES } from './reputacionUtils';
import './reputacion.css';

export default function CalificarContrapartePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { usuarioActual, obtenerUsuarioPorId } = useAuth();
  const { obtenerAvisoPorId } = useAviso();
  const {
    obtenerAcuerdoPorId,
    cargarAcuerdos,
    yaCargoAcuerdos,
    marcarAcuerdoCalificado
  } = useAcuerdo();
  const { calificaciones, cargarCalificaciones, publicarCalificacion } =
    useCalificacion();

  const [puntaje, setPuntaje] = useState(5);
  const [aspectos, setAspectos] = useState([
    'Puntualidad',
    'Producto como se describía'
  ]);
  const [comentario, setComentario] = useState('');
  const [errorPuntaje, setErrorPuntaje] = useState('');
  const [notificacion, setNotificacion] = useState(null);

  useEffect(() => {
    cargarAcuerdos();
    cargarCalificaciones();
  }, [cargarAcuerdos, cargarCalificaciones]);

  const acuerdo = obtenerAcuerdoPorId(id);

  if (!acuerdo && !yaCargoAcuerdos) {
    return (
      <div className="page-container">
        <p className="text-aux">Cargando acuerdo...</p>
      </div>
    );
  }

  if (!acuerdo || !usuarioActual) {
    return (
      <div className="page-container">
        <EstadoVacio
          icono="★"
          titulo="Acuerdo no encontrado"
          descripcion="Solo puedes calificar acuerdos entregados en los que hayas participado."
          textoBoton="Ver mis acuerdos"
          rutaBoton="/acuerdos"
        />
      </div>
    );
  }

  const esVendedor = acuerdo.vendedorId === usuarioActual.id;
  const esComprador = acuerdo.compradorId === usuarioActual.id;

  if (!esVendedor && !esComprador) {
    return (
      <div className="page-container">
        <EstadoVacio
          icono="🔒"
          titulo="Sin permisos sobre este acuerdo"
          descripcion="Tu cuenta no forma parte de este acuerdo de entrega."
          textoBoton="Ver mis acuerdos"
          rutaBoton="/acuerdos"
        />
      </div>
    );
  }

  const contraparteId = esVendedor ? acuerdo.compradorId : acuerdo.vendedorId;
  const contraparteUsuario = obtenerUsuarioPorId(contraparteId);
  const contraparteNombre = esVendedor
    ? acuerdo.compradorNombre
    : acuerdo.vendedorNombre;
  const contraparteCarrera =
    (esVendedor ? acuerdo.compradorCarrera : contraparteUsuario?.carrera) || '';
  const etiquetaRolContraparte = esVendedor ? 'comprador(a)' : 'vendedor(a)';

  const avisoObj = obtenerAvisoPorId(acuerdo.avisoId);
  const portadaUrl = obtenerPortadaAviso(
    avisoObj || {
      id: acuerdo.avisoId,
      titulo: acuerdo.avisoTitulo
    }
  );

  const calificacionExistente = calificaciones.find(
    (c) => c.acuerdoId === acuerdo.id && c.emisorId === usuarioActual.id
  );

  const fechaLimiteEdicion = sumarDiasFecha(
    obtenerFechaActual(),
    PLAZO_DIAS_EDICION_CALIFICACION
  );

  const toggleAspecto = (asp) => {
    setAspectos((prev) =>
      prev.includes(asp) ? prev.filter((x) => x !== asp) : [...prev, asp]
    );
  };

  const handlePublicar = async (e) => {
    e.preventDefault();
    if (!puntaje || puntaje < 1) {
      setErrorPuntaje('Selecciona un puntaje para publicar tu calificación.');
      return;
    }
    setErrorPuntaje('');

    const res = await publicarCalificacion({
      acuerdoId: acuerdo.id,
      avisoId: acuerdo.avisoId,
      avisoTitulo: acuerdo.avisoTitulo,
      emisorId: usuarioActual.id,
      emisorNombre: `${usuarioActual.nombres} ${usuarioActual.apellidos}`,
      emisorCarrera: usuarioActual.carrera,
      receptorId: contraparteId,
      receptorNombre: contraparteNombre,
      receptorCarrera: contraparteCarrera,
      puntaje,
      aspectos,
      comentario
    });

    if (res.ok) {
      await marcarAcuerdoCalificado(acuerdo.id);
      setNotificacion({
        tipo: 'exito',
        mensaje: res.mensaje
      });
      setTimeout(() => navigate('/calificaciones'), 1100);
    } else {
      setNotificacion({
        tipo: 'error',
        mensaje: res.error
      });
    }
  };

  const nombreCorto = (contraparteNombre || '').split(' ')[0];

  return (
    <div className="page-container">
      <div className="breadcrumbs">
        <Link to="/acuerdos">Mis acuerdos</Link>
        <span>›</span>
        <Link to={`/acuerdos/${acuerdo.id}`}>{acuerdo.id}</Link>
        <span>›</span>
        <span>Calificar</span>
      </div>

      {notificacion && (
        <Notificacion
          tipo={notificacion.tipo}
          mensaje={notificacion.mensaje}
          onClose={() => setNotificacion(null)}
        />
      )}

      <div className="rep-rate-grid">
        <form
          onSubmit={handlePublicar}
          className="card-surface rep-rate-form-card"
        >
          <h1 className="title-screen rep-rate-title">
            ¿Cómo te fue con {nombreCorto}?
          </h1>
          <p className="text-aux rep-rate-subtitle">
            Tu calificación es pública y ayuda a que el tablón siga siendo
            confiable.
          </p>

          <div className="card-surface rep-acuerdo-summary">
            <div className="striped-placeholder rep-acuerdo-thumb">
              {portadaUrl && (
                <img
                  src={portadaUrl}
                  alt={acuerdo.avisoTitulo}
                  className="media-img-cover"
                />
              )}
            </div>
            <div>
              <strong className="rep-acuerdo-title">
                {acuerdo.avisoTitulo}
              </strong>
              <span className="text-aux rep-acuerdo-meta">
                Acuerdo {acuerdo.id}
                {acuerdo.fechaEncuentro
                  ? ` · entregado el ${acuerdo.fechaEncuentro}`
                  : ''}
                {acuerdo.puntoEncuentro ? ` · ${acuerdo.puntoEncuentro}` : ''}
              </span>
              <div>
                <strong className="price-text rep-acuerdo-price">
                  {formatearPrecio(acuerdo.montoAcordado)}
                </strong>{' '}
                <span className="text-aux">
                  {etiquetaRolContraparte}: {contraparteNombre}
                </span>
              </div>
            </div>
          </div>

          <div className="form-group">
            <span className="label-upper">Tu puntaje</span>
            <div className="rep-stars-selector-wrap">
              <Estrellas
                valor={puntaje}
                interactivo
                onChange={(val) => {
                  setPuntaje(val);
                  setErrorPuntaje('');
                }}
                mostrarEtiqueta
                tamano="lg"
              />
            </div>
            <span className="field-hint">
              Puntual, respetuoso(a) y cumplió con lo acordado en el campus.
            </span>
            {errorPuntaje && <span className="field-error">{errorPuntaje}</span>}
          </div>

          <div className="form-group">
            <span className="label-upper">¿Qué destacarías? (Opcional)</span>
            <div className="rep-aspectos-chips">
              {ASPECTOS_OPCIONES.map((asp) => (
                <button
                  key={asp}
                  type="button"
                  className={`chip chip-selectable ${
                    aspectos.includes(asp) ? 'active' : ''
                  }`}
                  onClick={() => toggleAspecto(asp)}
                >
                  {asp}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="label-upper">Comentario</label>
            <textarea
              rows={3}
              maxLength={300}
              className="form-textarea"
              placeholder="Comenta brevemente cómo fue la puntualidad, comunicación y estado del artículo..."
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
            />
            <span className="field-hint">
              {comentario.length}/300 caracteres. Evita datos personales.
            </span>
          </div>

          <div className="notificacion-banner notif-advertencia rep-deadline-banner">
            <span>
              <strong>
                Puedes editar tu calificación hasta el {fechaLimiteEdicion}
              </strong>{' '}
              ({PLAZO_DIAS_EDICION_CALIFICACION} días después de publicarla).
              Luego queda fija.
            </span>
          </div>

          <div className="rep-form-actions">
            <Link to="/acuerdos" className="btn btn-tertiary">
              Calificar después
            </Link>
            <button type="submit" className="btn btn-primary">
              Publicar calificación
            </button>
          </div>
        </form>

        <div className="rep-side-col">
          <div className="card-surface rep-side-card">
            <span className="label-upper rep-side-label">
              Escala de calificación
            </span>
            <div className="rep-states-list">
              <div className="rep-state-row">
                <Estrellas valor={5} tamano="sm" />
                <span className="text-aux">5 de 5 — «Excelente»</span>
              </div>
              <div className="rep-state-row">
                <Estrellas valor={4} tamano="sm" />
                <span className="text-aux">4 de 5 — «Muy bueno»</span>
              </div>
              <div className="rep-state-row">
                <Estrellas valor={3} tamano="sm" />
                <span className="text-aux">3 de 5 — «Aceptable»</span>
              </div>
            </div>
          </div>

          {calificacionExistente ? (
            <div className="card-surface rep-side-card">
              <span className="label-upper rep-side-label">
                Calificación ya publicada
              </span>
              <div className="rep-published-header">
                <div className="rep-published-stars">
                  <Estrellas valor={calificacionExistente.puntaje} tamano="sm" />
                  <span className="text-aux">
                    Publicada el {calificacionExistente.fecha}
                  </span>
                </div>
                <BadgeEstado estado="Visible en su perfil" variante="success" />
              </div>
              <p className="rep-published-comment">
                {calificacionExistente.comentario}
              </p>
              {calificacionExistente.editableHasta && (
                <div className="rep-published-actions">
                  <Link to="/calificaciones" className="btn btn-secondary btn-sm">
                    Editar hasta el {calificacionExistente.editableHasta}
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="card-surface rep-side-card">
              <span className="label-upper rep-side-label">
                Reputación verificada en el campus
              </span>
              <p className="rep-published-comment">
                Solo los acuerdos entregados y confirmados por ambas partes con el
                código de entrega habilitan una calificación en el perfil público.
              </p>
              <Link
                to={`/reputacion/${contraparteId}`}
                className="btn btn-secondary btn-sm"
              >
                Ver perfil de {nombreCorto}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
