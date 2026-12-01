import { useRef } from 'react';
import { obtenerIniciales } from '../../../data/contratoDatos';

export default function ResumenPerfilCuenta({
  usuarioActual,
  datos,
  onSubirFotografia,
  onQuitarFotografia,
  onCerrarSesion
}) {
  const inputFotoRef = useRef(null);
  const iniciales = obtenerIniciales(datos.nombres, datos.apellidos);

  return (
    <div className="cue-pila">
      <div className="card-surface cue-tarjeta-perfil">
        <div className="striped-placeholder cue-avatar-grande">
          {usuarioActual.fotoPerfil ? (
            <img
              src={usuarioActual.fotoPerfil}
              alt={`${datos.nombres} ${datos.apellidos}`}
              className="media-img-cover cue-avatar-img"
            />
          ) : (
            iniciales
          )}
        </div>

        <h3 className="subtitle cue-nombre-perfil">
          {datos.nombres} {datos.apellidos}
        </h3>
        <p className="text-aux cue-resumen-perfil">
          {datos.carrera} · {datos.ciclo} ciclo ·{' '}
          {usuarioActual.reputacion ?? 0} ★
        </p>

        <input
          ref={inputFotoRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="cue-input-oculto"
          onChange={onSubirFotografia}
        />

        <button
          type="button"
          className="btn btn-secondary btn-sm cue-btn-bloque"
          onClick={() => inputFotoRef.current?.click()}
        >
          Cambiar fotografía
        </button>

        {usuarioActual.fotoPerfil && (
          <button
            type="button"
            className="btn btn-tertiary btn-sm cue-btn-quitar-foto"
            onClick={onQuitarFotografia}
          >
            Restaurar iniciales
          </button>
        )}
      </div>

      <div className="card-surface cue-tarjeta-compacta">
        <span className="label-upper cue-label-actividad">
          Actividad en el tablón
        </span>

        <div className="cue-fila-metrica">
          <span className="text-aux">Miembro desde</span>
          <strong>{usuarioActual.fechaRegistro || '—'}</strong>
        </div>

        <div className="cue-fila-metrica">
          <span className="text-aux">Avisos publicados</span>
          <strong>{usuarioActual.avisosPublicadosCount ?? 0}</strong>
        </div>

        <div className="cue-fila-metrica">
          <span className="text-aux">Acuerdos cerrados</span>
          <strong>{usuarioActual.acuerdosCerrados ?? 0}</strong>
        </div>

        <div className="cue-fila-metrica-ultima">
          <span className="text-aux">Reputación</span>
          <strong>
            {usuarioActual.reputacion ?? 0} ★ (
            {usuarioActual.totalCalificaciones ?? 0})
          </strong>
        </div>
      </div>

      <div className="card-surface cue-cerrar-card">
        <div>
          <strong className="cue-cerrar-titulo">Cerrar sesión</strong>
          <span className="text-aux">En este dispositivo</span>
        </div>
        <button
          type="button"
          className="btn btn-destructive btn-sm"
          onClick={onCerrarSesion}
        >
          Salir
        </button>
      </div>
    </div>
  );
}
