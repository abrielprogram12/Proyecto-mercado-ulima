import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef
} from 'react';
import { usuariosApi } from '../services/api';
import {
  STORAGE_KEYS,
  ROLES_USUARIO,
  obtenerFechaActual,
  obtenerAntiguedadActual
} from '../data/contratoDatos';

const AuthContext = createContext(null);

export function validarPasswordSegura(password = '') {
  const tieneLongitud = password.length >= 8;
  const tieneMayuscula = /[A-ZÁÉÍÓÚÑ]/.test(password);
  const tieneNumero = /[0-9]/.test(password);
  return {
    esValida: tieneLongitud && tieneMayuscula && tieneNumero,
    tieneLongitud,
    tieneMayuscula,
    tieneNumero,
    puntaje: [tieneLongitud, tieneMayuscula, tieneNumero, password.length >= 12].filter(Boolean).length
  };
}

export function validarCorreoInstitucional(correo = '') {
  const limpio = correo.trim().toLowerCase();
  return limpio.endsWith('@aloe.ulima.edu.pe') || limpio === 'admin@ulima.edu.pe';
}

export function AuthProvider({ children }) {
  const [usuarios, setUsuarios] = useState([]);
  const [cargandoUsuarios, setCargandoUsuarios] = useState(false);
  const [yaCargoUsuarios, setYaCargoUsuarios] = useState(false);
  const yaCargoRef = useRef(false);
  const promesaCargaRef = useRef(null);

  const [usuarioActual, setUsuarioActual] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEYS.AUTH_USER);
      if (guardado) {
        return JSON.parse(guardado);
      }
    } catch (err) {
      console.error('Error leyendo sesión de localStorage:', err);
    }
    return null;
  });

  const [intentosFallidos, setIntentosFallidos] = useState(0);

  const cargarUsuarios = useCallback(async (forzar = false) => {
    if (yaCargoRef.current && !forzar) {
      return null;
    }
    if (promesaCargaRef.current && !forzar) {
      return promesaCargaRef.current;
    }

    const promesa = (async () => {
      try {
        setCargandoUsuarios(true);
        const lista = await usuariosApi.findAll();
        if (Array.isArray(lista)) {
          yaCargoRef.current = true;
          setYaCargoUsuarios(true);
          setUsuarios(lista);
          setUsuarioActual((sesionPrevia) => {
            if (!sesionPrevia) return null;
            const fresco = lista.find((u) => u.id === sesionPrevia.id);
            if (!fresco) return sesionPrevia;
            if (
              fresco.estadoCuenta === 'Bloqueado' ||
              fresco.estadoCuenta === 'Bloqueada'
            ) {
              return null;
            }
            return fresco;
          });
          return lista;
        }
        return [];
      } catch (err) {
        console.error('Error cargando usuarios desde el API:', err);
        return [];
      } finally {
        promesaCargaRef.current = null;
        setCargandoUsuarios(false);
      }
    })();

    promesaCargaRef.current = promesa;
    return promesa;
  }, []);

  const refrescarUsuarioActual = useCallback(async () => {
    if (!usuarioActual?.id) return null;
    try {
      const fresco = await usuariosApi.findOne(usuarioActual.id);
      if (fresco) {
        if (
          fresco.estadoCuenta === 'Bloqueado' ||
          fresco.estadoCuenta === 'Bloqueada'
        ) {
          setUsuarioActual(null);
          return null;
        }
        setUsuarioActual(fresco);
        return fresco;
      }
    } catch (err) {
      console.error('Error refrescando usuario actual:', err);
    }
    return null;
  }, [usuarioActual?.id]);

  useEffect(() => {
    try {
      if (usuarioActual) {
        localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(usuarioActual));
      } else {
        localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
      }
    } catch (err) {
      console.error('Error guardando sesión en localStorage:', err);
    }
  }, [usuarioActual]);

  const rolActual = usuarioActual?.rol || ROLES_USUARIO.VISITANTE;

  const obtenerCorreoRecordado = () => {
    try {
      return localStorage.getItem(STORAGE_KEYS.CORREO_RECORDADO) || '';
    } catch {
      return '';
    }
  };

  const guardarCorreoRecordado = (correo, recordar) => {
    try {
      if (recordar && correo) {
        localStorage.setItem(STORAGE_KEYS.CORREO_RECORDADO, correo.trim());
      } else {
        localStorage.removeItem(STORAGE_KEYS.CORREO_RECORDADO);
      }
    } catch (err) {
      console.error('Error manejando correo recordado:', err);
    }
  };

  const login = async ({ correo, password, recordarme = false }) => {
    const correoLimpio = (correo || '').trim().toLowerCase();
    const existente = usuarios.find(
      (u) => u.correo.toLowerCase() === correoLimpio
    );

    if (
      existente &&
      (existente.estadoCuenta === 'Bloqueado' ||
        existente.estadoCuenta === 'Bloqueada')
    ) {
      return {
        ok: false,
        bloqueado: true,
        error:
          'Cuenta bloqueada. Tu cuenta ha sido suspendida por incumplir las normas del tablón y no puede iniciar sesión.'
      };
    }

    try {
      const usuario = await usuariosApi.login({
        correo: correoLimpio,
        password
      });

      if (
        usuario.estadoCuenta === 'Bloqueado' ||
        usuario.estadoCuenta === 'Bloqueada'
      ) {
        return {
          ok: false,
          bloqueado: true,
          error:
            'Cuenta bloqueada. Tu cuenta ha sido suspendida por incumplir las normas del tablón y no puede iniciar sesión.'
        };
      }

      setIntentosFallidos(0);
      guardarCorreoRecordado(correoLimpio, recordarme);
      setUsuarioActual(usuario);
      return {
        ok: true,
        usuario
      };
    } catch (err) {
      if (!err.status) {
        return {
          ok: false,
          intentosRestantes: 3,
          error:
            'No se pudo conectar con el servidor API. Verifica que el backend esté encendido.'
        };
      }

      const nuevosIntentos = intentosFallidos + 1;
      setIntentosFallidos(nuevosIntentos);
      const restantes = Math.max(0, 3 - (nuevosIntentos % 4));
      return {
        ok: false,
        intentosRestantes: restantes === 0 ? 3 : restantes,
        error: `No pudimos ingresar. El correo o la contraseña no coinciden. Te quedan ${
          restantes === 0 ? 3 : restantes
        } intentos antes del bloqueo temporal.`
      };
    }
  };

  const logout = () => {
    setUsuarioActual(null);
  };

  const registrarUsuario = async ({
    nombres,
    apellidos,
    correo,
    password,
    carrera,
    ciclo,
    aceptaNormas
  }) => {
    const correoLimpio = (correo || '').trim().toLowerCase();

    if (!correoLimpio.endsWith('@aloe.ulima.edu.pe')) {
      return {
        ok: false,
        campo: 'correo',
        error: 'El correo debe terminar en @aloe.ulima.edu.pe.'
      };
    }

    const existe = usuarios.some((u) => u.correo.toLowerCase() === correoLimpio);
    if (existe) {
      return {
        ok: false,
        campo: 'correo',
        error: 'Este correo institucional ya tiene una cuenta registrada.'
      };
    }

    const validacionPass = validarPasswordSegura(password);
    if (!validacionPass.esValida) {
      return {
        ok: false,
        campo: 'password',
        error: 'La contraseña debe tener al menos 8 caracteres, una mayúscula y un número.'
      };
    }

    if (!aceptaNormas) {
      return {
        ok: false,
        campo: 'aceptaNormas',
        error: 'Debes aceptar las normas de convivencia del tablón.'
      };
    }

    const payloadNuevo = {
      id: `u-${Date.now()}`,
      nombres: (nombres || '').trim(),
      apellidos: (apellidos || '').trim(),
      correo: correoLimpio,
      password,
      carrera,
      ciclo,
      telefono: '',
      puntoEncuentroPreferido: 'Biblioteca',
      rol: ROLES_USUARIO.USUARIO,
      estadoCuenta: 'Activa',
      reputacion: 5.0,
      totalCalificaciones: 0,
      acuerdosCerrados: 0,
      avisosPublicadosCount: 0,
      entregasConfirmadasPct: 100,
      tiempoRespuesta: '1 d',
      fechaRegistro: obtenerFechaActual(),
      antiguedadTexto: obtenerAntiguedadActual(),
      reportesAcumulados: 0,
      favoritos: [],
      verificado: true
    };

    try {
      const creado = await usuariosApi.create(payloadNuevo);
      setUsuarios((prev) => [creado, ...prev]);
      guardarCorreoRecordado(correoLimpio, true);

      return {
        ok: true,
        usuario: creado
      };
    } catch {
      return {
        ok: false,
        campo: 'correo',
        error: 'No se pudo registrar la cuenta en el servidor. Inténtalo de nuevo.'
      };
    }
  };

  const actualizarUsuarioPorId = async (id, cambios) => {
    let objetivo =
      usuarios.find((u) => u.id === id) ||
      (usuarioActual?.id === id ? usuarioActual : null);

    if (!objetivo) {
      try {
        objetivo = await usuariosApi.findOne(id);
      } catch {
        objetivo = null;
      }
    }

    if (!objetivo) {
      return { ok: false, error: 'No se encontró el usuario.' };
    }

    const payload = { ...objetivo, ...cambios };
    try {
      const actualizado = await usuariosApi.update(id, payload);
      setUsuarios((prev) =>
        prev.some((u) => u.id === id)
          ? prev.map((u) => (u.id === id ? actualizado : u))
          : prev
      );
      if (usuarioActual?.id === id) {
        setUsuarioActual(actualizado);
      }
      return { ok: true, usuario: actualizado };
    } catch {
      return {
        ok: false,
        error: 'No se pudieron guardar los cambios en el servidor.'
      };
    }
  };

  const actualizarDatosCuenta = async (cambios) => {
    if (!usuarioActual) {
      return { ok: false, error: 'Debes iniciar sesión para editar tu cuenta.' };
    }

    const res = await actualizarUsuarioPorId(usuarioActual.id, cambios);
    if (!res.ok) return res;

    return {
      ok: true,
      usuario: res.usuario,
      mensaje: 'Éxito. Los datos de tu cuenta se actualizaron correctamente.'
    };
  };

  const bloquearCuentaUsuario = async (id, { motivo, detalle = '' }) => {
    return actualizarUsuarioPorId(id, {
      estadoCuenta: 'Bloqueado',
      motivoBloqueo: motivo,
      detalleBloqueo: detalle
    });
  };

  const desbloquearCuentaUsuario = async (id) => {
    return actualizarUsuarioPorId(id, {
      estadoCuenta: 'Activo',
      motivoBloqueo: null,
      detalleBloqueo: null
    });
  };

  const cambiarPassword = async ({ passwordActual, nuevaPassword }) => {
    if (!usuarioActual) {
      return { ok: false, error: 'No hay una sesión activa.' };
    }

    if (usuarioActual.password !== passwordActual) {
      return {
        ok: false,
        campo: 'passwordActual',
        error: 'La contraseña actual no coincide con nuestros registros.'
      };
    }

    const validacion = validarPasswordSegura(nuevaPassword);
    if (!validacion.esValida) {
      return {
        ok: false,
        campo: 'nuevaPassword',
        error: 'La nueva contraseña debe tener mínimo 8 caracteres, una mayúscula y un número.'
      };
    }

    const res = await actualizarUsuarioPorId(usuarioActual.id, {
      password: nuevaPassword
    });
    if (!res.ok) return res;

    return {
      ok: true,
      mensaje: 'Éxito. Tu contraseña se actualizó correctamente.'
    };
  };

  const solicitarEnlaceRecuperacion = async (correo) => {
    const correoLimpio = (correo || '').trim().toLowerCase();
    if (!correoLimpio.endsWith('@aloe.ulima.edu.pe')) {
      return {
        ok: false,
        error: 'El correo debe terminar en @aloe.ulima.edu.pe.'
      };
    }
    return {
      ok: true,
      correo: correoLimpio
    };
  };

  const restablecerPassword = async ({ correo, nuevaPassword }) => {
    const validacion = validarPasswordSegura(nuevaPassword);
    if (!validacion.esValida) {
      return {
        ok: false,
        error: 'Mínimo 8 caracteres, con una mayúscula y un número.'
      };
    }

    const correoLimpio = (correo || '').trim().toLowerCase();
    const lista = yaCargoRef.current
      ? usuarios
      : (await cargarUsuarios(true)) || [];
    const objetivo = lista.find(
      (u) => (u.correo || '').toLowerCase() === correoLimpio
    );

    if (objetivo) {
      const res = await actualizarUsuarioPorId(objetivo.id, {
        password: nuevaPassword
      });
      if (!res.ok) return res;
    }

    return {
      ok: true,
      mensaje: 'Listo. Ya puedes iniciar sesión con tu nueva contraseña.'
    };
  };

  const obtenerUsuarioPorId = (id) => {
    if (!id) return null;
    const encontrado = usuarios.find((u) => u.id === id);
    if (encontrado) return encontrado;
    if (usuarioActual && usuarioActual.id === id) return usuarioActual;
    return null;
  };

  return (
    <AuthContext.Provider
      value={{
        usuarios,
        cargandoUsuarios,
        yaCargoUsuarios,
        cargarUsuarios,
        refrescarUsuarioActual,
        setUsuarios,
        usuarioActual,
        rolActual,
        estaAutenticado: Boolean(usuarioActual),
        intentosFallidos,
        login,
        logout,
        registrarUsuario,
        actualizarUsuarioPorId,
        actualizarDatosCuenta,
        bloquearCuentaUsuario,
        desbloquearCuentaUsuario,
        cambiarPassword,
        solicitarEnlaceRecuperacion,
        restablecerPassword,
        obtenerUsuarioPorId,
        obtenerCorreoRecordado
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe utilizarse dentro de un <AuthProvider>');
  }
  return context;
}
