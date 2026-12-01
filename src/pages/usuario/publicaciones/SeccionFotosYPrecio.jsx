import { useRef } from 'react';
import { Link } from 'react-router-dom';

export default function SeccionFotosYPrecio({
  idAviso,
  esModoEdicion,
  formData,
  errores,
  onChange,
  onSeleccionarArchivos,
  onMarcarPortada,
  onEliminarFoto
}) {
  const inputFotosRef = useRef(null);

  return (
    <div className="pub-side-stack">
      <div className="card-surface pub-card-side">
        <div className="pub-side-header">
          <h2 className="title-section pub-side-title">Fotografías *</h2>
          {esModoEdicion && idAviso && (
            <Link
              to={`/aviso/${idAviso}/fotografias`}
              className="pub-link-ordenar"
            >
              Ordenar en pantalla completa →
            </Link>
          )}
        </div>

        <p className="text-aux pub-side-note">
          Sube entre 1 y 6 fotos desde tu dispositivo (JPG, PNG o WEBP · máx. 5
          MB). La primera será la portada.
        </p>

        <input
          ref={inputFotosRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="pub-input-oculto"
          onChange={onSeleccionarArchivos}
        />

        <div className="pub-slots-grid">
          {Array.from({ length: 6 }).map((_, idx) => {
            const foto = formData.fotos[idx];
            if (foto) {
              return (
                <div
                  key={foto.id}
                  className={`striped-placeholder pub-slot-card ${
                    idx === 0 ? 'pub-slot-card--principal' : ''
                  }`}
                >
                  {foto.url && (
                    <img
                      src={foto.url}
                      alt={foto.etiqueta}
                      className="pub-slot-img"
                    />
                  )}
                  {idx === 0 ? (
                    <span className="pub-slot-badge">PORTADA</span>
                  ) : (
                    <button
                      type="button"
                      className="pub-slot-btn-portada"
                      onClick={() => onMarcarPortada(foto.id)}
                    >
                      Hacer portada
                    </button>
                  )}
                  <span className="pub-slot-label">{foto.etiqueta}</span>
                  <button
                    type="button"
                    onClick={() => onEliminarFoto(foto.id)}
                    className="pub-slot-remove"
                    title="Eliminar fotografía"
                  >
                    ✕
                  </button>
                </div>
              );
            }

            return (
              <button
                key={`empty-${idx}`}
                type="button"
                onClick={() => inputFotosRef.current?.click()}
                className="pub-slot-empty"
              >
                + Agregar foto
              </button>
            );
          })}
        </div>

        {errores.fotos && <span className="field-error">{errores.fotos}</span>}
      </div>

      <div className="card-surface pub-card-side">
        <h2 className="title-section pub-section-title">
          Precio y condiciones
        </h2>

        <div className="form-group">
          <label className="label-upper">Precio de venta (S/) *</label>
          <input
            type="number"
            step="0.50"
            className={`form-input ${errores.precio ? 'input-error' : ''}`}
            value={formData.precio}
            onChange={(e) => onChange('precio', e.target.value)}
            placeholder="0.00"
          />
          {errores.precio && (
            <span className="field-error">{errores.precio}</span>
          )}
        </div>

        <div className="pub-ofertas-box">
          <label className="pub-ofertas-check-label">
            <input
              type="checkbox"
              checked={formData.aceptaOfertas}
              onChange={(e) => onChange('aceptaOfertas', e.target.checked)}
              className="pub-ofertas-checkbox"
            />
            <div>
              <strong className="pub-ofertas-check-title">
                Acepto ofertas de otros estudiantes
              </strong>
              <span className="text-aux">
                Los interesados podrán proponerte un monto menor.
              </span>
            </div>
          </label>
        </div>

        {formData.aceptaOfertas && (
          <div className="form-group pub-minimo-group">
            <label className="label-upper">
              Monto mínimo que aceptarías (S/)
            </label>
            <input
              type="number"
              step="0.50"
              className={`form-input ${
                errores.montoMinimo ? 'input-error' : ''
              }`}
              value={formData.montoMinimo}
              onChange={(e) => onChange('montoMinimo', e.target.value)}
              placeholder="0.00"
            />
            {errores.montoMinimo ? (
              <span className="field-error">{errores.montoMinimo}</span>
            ) : (
              <span className="field-hint">
                Las ofertas por debajo de S/{' '}
                {Number(formData.montoMinimo || 0).toFixed(2)} se rechazarán
                solas.
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
