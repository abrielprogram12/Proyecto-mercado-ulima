import { useState } from 'react';
import { validarPasswordSegura } from '../../../context/AuthContext';
import { PUNTOS_ENCUENTRO } from '../../../data/contratoDatos';

export default function SeguridadYPuntoCuenta({
  puntoEncuentroPreferido,
  onSeleccionarPunto,
  onCambiarPassword
}) {
  const [passwords, setPasswords] = useState({
    passwordActual: '',
    nuevaPassword: '',
    confirmarPassword: ''
  });
  const [mostrarActual, setMostrarActual] = useState(false);
  const [mostrarNueva, setMostrarNueva] = useState(false);
  const [mostrarConfirmar, setMostrarConfirmar] = useState(false);
  const [errorPass, setErrorPass] = useState('');

  const handleSubmitPassword = async (e) => {
    e.preventDefault();
    setErrorPass('');

    if (!passwords.passwordActual) {
      setErrorPass('Ingresa tu contraseña actual.');
      return;
    }

    const val = validarPasswordSegura(passwords.nuevaPassword);
    if (!val.esValida) {
      setErrorPass('Mínimo 8 caracteres, una mayúscula y un número.');
      return;
    }

    if (passwords.nuevaPassword !== passwords.confirmarPassword) {
      setErrorPass('La confirmación de la nueva contraseña no coincide.');
      return;
    }

    const res = await onCambiarPassword({
      passwordActual: passwords.passwordActual,
      nuevaPassword: passwords.nuevaPassword
    });

    if (!res.ok) {
      setErrorPass(res.error);
      return;
    }

    setPasswords({
      passwordActual: '',
      nuevaPassword: '',
      confirmarPassword: ''
    });
  };

  return (
    <div className="cue-pila">
      <form
        onSubmit={handleSubmitPassword}
        className="card-surface cue-tarjeta"
      >
        <h2 className="title-section cue-titulo-seccion">Cambiar contraseña</h2>

        <div className="form-group">
          <label className="label-upper">Contraseña actual</label>
          <div className="vis-pass-grupo">
            <input
              type={mostrarActual ? 'text' : 'password'}
              value={passwords.passwordActual}
              onChange={(e) =>
                setPasswords({
                  ...passwords,
                  passwordActual: e.target.value
                })
              }
              placeholder="••••••••••"
              className="vis-pass-input"
            />
            <button
              type="button"
              onClick={() => setMostrarActual((p) => !p)}
              className="vis-pass-toggle"
            >
              {mostrarActual ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
        </div>

        <div className="form-group">
          <label className="label-upper">Nueva contraseña</label>
          <div className="vis-pass-grupo">
            <input
              type={mostrarNueva ? 'text' : 'password'}
              value={passwords.nuevaPassword}
              onChange={(e) =>
                setPasswords({
                  ...passwords,
                  nuevaPassword: e.target.value
                })
              }
              className="vis-pass-input"
            />
            <button
              type="button"
              onClick={() => setMostrarNueva((p) => !p)}
              className="vis-pass-toggle"
            >
              {mostrarNueva ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
          <span className="field-hint">
            Mínimo 8 caracteres, una mayúscula y un número.
          </span>
        </div>

        <div className="form-group">
          <label className="label-upper">Confirmar nueva contraseña</label>
          <div className="vis-pass-grupo">
            <input
              type={mostrarConfirmar ? 'text' : 'password'}
              value={passwords.confirmarPassword}
              onChange={(e) =>
                setPasswords({
                  ...passwords,
                  confirmarPassword: e.target.value
                })
              }
              className="vis-pass-input"
            />
            <button
              type="button"
              onClick={() => setMostrarConfirmar((p) => !p)}
              className="vis-pass-toggle"
            >
              {mostrarConfirmar ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
          {errorPass && <span className="field-error">{errorPass}</span>}
        </div>

        <button type="submit" className="btn btn-secondary cue-btn-bloque">
          Actualizar contraseña
        </button>
      </form>

      <div className="card-surface cue-tarjeta-compacta">
        <h2 className="title-section cue-titulo-punto">
          Punto de encuentro preferido
        </h2>
        <p className="text-aux cue-nota-punto">
          Se preseleccionará cuando coordines la entrega de un acuerdo.
        </p>

        <div className="cue-chips">
          {PUNTOS_ENCUENTRO.map((punto) => {
            const activo = puntoEncuentroPreferido === punto;
            return (
              <button
                key={punto}
                type="button"
                className={`chip chip-selectable ${activo ? 'active' : ''}`}
                onClick={() => onSeleccionarPunto(punto)}
              >
                {punto}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
