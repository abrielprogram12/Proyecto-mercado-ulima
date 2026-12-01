import {
  CATEGORIAS,
  CURSOS_DESTACADOS,
  CONDICIONES_ARTICULO
} from '../../../data/contratoDatos';

export default function SeccionDatosArticulo({
  formData,
  errores,
  onChange
}) {
  return (
    <div className="card-surface pub-card-datos">
      <h2 className="title-section pub-section-title">Datos del artículo</h2>

      <div className="form-group">
        <label className="label-upper">Título del aviso *</label>
        <input
          type="text"
          className={`form-input ${errores.titulo ? 'input-error' : ''}`}
          value={formData.titulo}
          onChange={(e) => onChange('titulo', e.target.value)}
          placeholder="Ej. Cálculo de una variable — Stewart, 8.ª ed."
        />
        {errores.titulo ? (
          <span className="field-error">{errores.titulo}</span>
        ) : (
          <span className="field-hint">
            Incluye autor y edición si es un libro ({formData.titulo.length}
            /80 caracteres).
          </span>
        )}
      </div>

      <div className="pub-two-cols">
        <div className="form-group">
          <label className="label-upper">Categoría *</label>
          <select
            className={`form-select ${errores.categoria ? 'input-error' : ''}`}
            value={formData.categoria}
            onChange={(e) => onChange('categoria', e.target.value)}
          >
            <option value="">Selecciona una categoría</option>
            {CATEGORIAS.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          {errores.categoria && (
            <span className="field-error">{errores.categoria}</span>
          )}
        </div>

        <div className="form-group">
          <label className="label-upper">Curso asociado (Opcional)</label>
          <select
            className="form-select"
            value={formData.curso}
            onChange={(e) => onChange('curso', e.target.value)}
          >
            {CURSOS_DESTACADOS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-group">
        <label className="label-upper">Estado del artículo *</label>
        <div className="pub-condicion-chips">
          {CONDICIONES_ARTICULO.map((cond) => (
            <button
              key={cond}
              type="button"
              className={`chip chip-selectable ${
                formData.condicion === cond ? 'active' : ''
              }`}
              onClick={() => onChange('condicion', cond)}
            >
              {cond}
            </button>
          ))}
        </div>
        {errores.condicion && (
          <span className="field-error">{errores.condicion}</span>
        )}
      </div>

      <div className="form-group">
        <label className="label-upper">Descripción *</label>
        <textarea
          rows={4}
          className={`form-textarea ${
            errores.descripcion ? 'input-error' : ''
          }`}
          value={formData.descripcion}
          onChange={(e) => onChange('descripcion', e.target.value)}
          placeholder="Describe el estado real del artículo, si tiene anotaciones o accesorios incluidos..."
        />
        <div className="pub-desc-meta">
          {errores.descripcion ? (
            <span className="field-error">{errores.descripcion}</span>
          ) : (
            <span className="field-hint">
              Mínimo 40 caracteres. Sé honesto sobre el estado real del
              artículo.
            </span>
          )}
          <span className="field-hint">{formData.descripcion.length}/600</span>
        </div>
      </div>
    </div>
  );
}
