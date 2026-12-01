import Estrellas from '../../../components/Estrellas/Estrellas';
import BadgeEstado from '../../../components/BadgeEstado/BadgeEstado';
import { obtenerInicialesDeNombre } from './reputacionUtils';

export default function PanelResumenRecibidas({
  usuarioActual,
  recibidas,
  esConfiable,
  confirmarEliminarId,
  onCancelarEliminar,
  onConfirmarEliminar
}) {
  const reputacionPromedio = usuarioActual?.reputacion ?? 0;
  const totalCalificaciones =
    usuarioActual?.totalCalificaciones ?? recibidas.length;

  return (
    <>
      <div className="rep-my-side-col">
        <div className="card-surface rep-my-side-card">
          <span className="label-upper rep-my-side-label">
            Resumen de «Recibidas»
          </span>

          <div className="rep-my-side-summary">
            <div className="rep-my-side-score-wrap">
              <strong className="rep-my-side-score">
                {reputacionPromedio}
              </strong>
              <div>
                <Estrellas
                  valor={Math.round(reputacionPromedio)}
                  tamano="sm"
                />
                <span className="text-aux rep-score-count">
                  promedio de {totalCalificaciones} calificaciones
                </span>
              </div>
            </div>
            {esConfiable && <BadgeEstado estado="Vendedora confiable" />}
          </div>

          {recibidas.slice(0, 2).map((cal) => {
            const ini = obtenerInicialesDeNombre(cal.emisorNombre);
            return (
              <div key={cal.id} className="rep-mini-review">
                <div className="rep-mini-review-top">
                  <div className="rep-mini-review-author">
                    <div className="rep-mini-avatar">{ini}</div>
                    <div>
                      <strong className="rep-mini-author-name">
                        {cal.emisorNombre}
                      </strong>
                      <span className="text-aux rep-mini-meta">
                        {cal.acuerdoId} · {cal.fecha}
                      </span>
                    </div>
                  </div>
                  <Estrellas valor={cal.puntaje} tamano="sm" />
                </div>
                <p className="rep-mini-comment">{cal.comentario}</p>
              </div>
            );
          })}

          <p className="text-aux rep-side-note">
            Las calificaciones recibidas no se pueden editar ni eliminar.
          </p>
        </div>
      </div>

      {confirmarEliminarId && (
        <div className="modal-backdrop" onClick={onCancelarEliminar}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title rep-modal-title">
              ¿Eliminar esta calificación?
            </h3>
            <p className="text-aux rep-modal-desc">
              Esta acción retirará tu comentario del perfil público de la
              contraparte.
            </p>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-tertiary"
                onClick={onCancelarEliminar}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-destructive"
                onClick={onConfirmarEliminar}
              >
                Eliminar calificación
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
