import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { CARRERAS_ULIMA, CICLOS_ULIMA } from '../../../data/contratoDatos';
import { leerArchivoImagen } from '../../../data/imagenesDatos';
import EstadoVacio from '../../../components/EstadoVacio/EstadoVacio';
import Notificacion from '../../../components/Notificacion/Notificacion';
import SeguridadYPuntoCuenta from './SeguridadYPuntoCuenta';
import ResumenPerfilCuenta from './ResumenPerfilCuenta';
import './cuenta.css';

export default function MiCuentaPage() {
  const {
    usuarioActual,
    refrescarUsuarioActual,
    actualizarDatosCuenta,
    cambiarPassword,
    logout
  } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    refrescarUsuarioActual();
  }, [refrescarUsuarioActual]);

  const [datos, setDatos] = useState({
    nombres: usuarioActual?.nombres || '',
    apellidos: usuarioActual?.apellidos || '',
    carrera: usuarioActual?.carrera || CARRERAS_ULIMA[0],
    ciclo: usuarioActual?.ciclo || CICLOS_ULIMA[0],
    telefono: usuarioActual?.telefono || '',
    puntoEncuentroPreferido:
      usuarioActual?.puntoEncuentroPreferido || 'Biblioteca'
  });

  const [notificacion, setNotificacion] = useState(null);

  if (!usuarioActual) {
    return (
      <div className="page-container">
        <EstadoVacio
          icono="👤"
          titulo="Sesión no iniciada"
          descripcion="Inicia sesión con tu correo institucional para gestionar tu cuenta."
          textoBoton="Ir a iniciar sesión"
          rutaBoton="/login"
        />
      </div>
    );
  }

  const handleGuardarDatos = async (e) => {
    e.preventDefault();
    const res = await actualizarDatosCuenta(datos);
    if (res.ok) {
      setNotificacion({
        tipo: 'exito',
        titulo: 'Éxito.',
        mensaje: 'Los datos de tu cuenta se actualizaron correctamente.'
      });
    } else {
      setNotificacion({
        tipo: 'error',
        mensaje: res.error
      });
    }
  };

  const handleSeleccionarPunto = async (punto) => {
    const actualizado = { ...datos, puntoEncuentroPreferido: punto };
    setDatos(actualizado);
    const res = await actualizarDatosCuenta({ puntoEncuentroPreferido: punto });
    if (res.ok) {
      setNotificacion({
        tipo: 'exito',
        titulo: 'Punto preferido actualizado.',
        mensaje: `Se preseleccionará «${punto}» cuando coordines un acuerdo.`
      });
    }
  };

  const handleSubirFotografia = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await leerArchivoImagen(file);
    e.target.value = '';

    if (!res.ok) {
      setNotificacion({
        tipo: 'error',
        titulo: 'No se pudo cargar la fotografía.',
        mensaje: res.error
      });
      return;
    }

    await actualizarDatosCuenta({ fotoPerfil: res.url });
    setNotificacion({
      tipo: 'exito',
      titulo: 'Fotografía actualizada.',
      mensaje: `Tu foto de perfil («${res.nombre}») se guardó correctamente.`
    });
  };

  const handleQuitarFotografia = async () => {
    await actualizarDatosCuenta({ fotoPerfil: null });
    setNotificacion({
      tipo: 'info',
      titulo: 'Fotografía retirada.',
      mensaje: 'Se restauró tu avatar con tus iniciales institucionales.'
    });
  };

  const handleCambiarPassword = async (credenciales) => {
    const res = await cambiarPassword(credenciales);
    if (res.ok) {
      setNotificacion({
        tipo: 'exito',
        titulo: 'Contraseña actualizada.',
        mensaje: res.mensaje
      });
    }
    return res;
  };

  const handleCerrarSesion = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="page-container">
      <div className="cue-encabezado">
        <h1 className="title-screen">Mi cuenta</h1>
        <p className="text-aux cue-subtitulo">
          Actualiza tus datos personales, tu punto de encuentro preferido y tu
          contraseña.
        </p>
      </div>

      {notificacion && (
        <Notificacion
          tipo={notificacion.tipo}
          titulo={notificacion.titulo}
          mensaje={notificacion.mensaje}
          onClose={() => setNotificacion(null)}
        />
      )}

      <div className="cue-columnas">
        <form
          onSubmit={handleGuardarDatos}
          className="card-surface cue-tarjeta"
        >
          <h2 className="title-section cue-titulo-seccion">Datos personales</h2>

          <div className="form-group">
            <label className="label-upper">Nombres</label>
            <input
              type="text"
              className="form-input"
              value={datos.nombres}
              onChange={(e) => setDatos({ ...datos, nombres: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="label-upper">Apellidos</label>
            <input
              type="text"
              className="form-input"
              value={datos.apellidos}
              onChange={(e) =>
                setDatos({ ...datos, apellidos: e.target.value })
              }
              required
            />
          </div>

          <div className="form-group">
            <label className="label-upper">Correo institucional</label>
            <input
              type="email"
              className="form-input"
              value={usuarioActual.correo}
              disabled
            />
            <span className="field-hint">
              El correo institucional no se puede modificar.
            </span>
          </div>

          <div className="form-group">
            <label className="label-upper">Carrera</label>
            <select
              className="form-select"
              value={datos.carrera}
              onChange={(e) => setDatos({ ...datos, carrera: e.target.value })}
            >
              {CARRERAS_ULIMA.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="label-upper">Ciclo actual</label>
            <select
              className="form-select"
              value={datos.ciclo}
              onChange={(e) => setDatos({ ...datos, ciclo: e.target.value })}
            >
              {CICLOS_ULIMA.map((ci) => (
                <option key={ci} value={ci}>
                  {ci}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="label-upper">
              Teléfono de contacto (Opcional)
            </label>
            <input
              type="text"
              className="form-input"
              value={datos.telefono}
              onChange={(e) => setDatos({ ...datos, telefono: e.target.value })}
            />
            <span className="field-hint">
              Solo se muestra a la otra parte cuando hay un acuerdo activo.
            </span>
          </div>

          <div className="cue-acciones">
            <button type="submit" className="btn btn-primary">
              Guardar cambios
            </button>
            <button
              type="button"
              className="btn btn-tertiary"
              onClick={() =>
                setDatos({
                  nombres: usuarioActual.nombres || '',
                  apellidos: usuarioActual.apellidos || '',
                  carrera: usuarioActual.carrera || CARRERAS_ULIMA[0],
                  ciclo: usuarioActual.ciclo || CICLOS_ULIMA[0],
                  telefono: usuarioActual.telefono || '',
                  puntoEncuentroPreferido:
                    usuarioActual.puntoEncuentroPreferido || 'Biblioteca'
                })
              }
            >
              Descartar
            </button>
          </div>
        </form>

        <SeguridadYPuntoCuenta
          puntoEncuentroPreferido={datos.puntoEncuentroPreferido}
          onSeleccionarPunto={handleSeleccionarPunto}
          onCambiarPassword={handleCambiarPassword}
        />

        <ResumenPerfilCuenta
          usuarioActual={usuarioActual}
          datos={datos}
          onSubirFotografia={handleSubirFotografia}
          onQuitarFotografia={handleQuitarFotografia}
          onCerrarSesion={handleCerrarSesion}
        />
      </div>
    </div>
  );
}
