import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef
} from 'react';
import { calificacionesApi } from '../services/api';
import {
  PLAZO_DIAS_EDICION_CALIFICACION,
  obtenerFechaActual,
  sumarDiasFecha,
  calcularDiasDesde
} from '../data/contratoDatos';
import { useAuth } from './AuthContext';

const CalificacionContext = createContext(null);

function actualizarVigenciaCalificacion(calificacion) {
  if (!calificacion) return calificacion;
  if (!calificacion.editableHasta) return calificacion;
  const sigueVigente = calcularDiasDesde(calificacion.editableHasta) <= 0;
  return {
    ...calificacion,
    dentroDePlazo: sigueVigente
  };
}

export function CalificacionProvider({ children }) {
  const { actualizarUsuarioPorId } = useAuth();
  const [calificaciones, setCalificaciones] = useState([]);
  const [cargandoCalificaciones, setCargandoCalificaciones] = useState(false);
  const [yaCargoCalificaciones, setYaCargoCalificaciones] = useState(false);
  const yaCargoRef = useRef(false);
  const promesaCargaRef = useRef(null);

  const cargarCalificaciones = useCallback(async (forzar = false) => {
    if (yaCargoRef.current && !forzar) {
      return null;
    }
    if (promesaCargaRef.current && !forzar) {
      return promesaCargaRef.current;
    }

    const promesa = (async () => {
      try {
        setCargandoCalificaciones(true);
        const lista = await calificacionesApi.findAll();
        if (Array.isArray(lista)) {
          const procesadas = lista.map(actualizarVigenciaCalificacion);
          yaCargoRef.current = true;
          setYaCargoCalificaciones(true);
          setCalificaciones(procesadas);
          return procesadas;
        }
        return [];
      } catch (err) {
        console.error('Error cargando calificaciones desde el API:', err);
        return [];
      } finally {
        promesaCargaRef.current = null;
        setCargandoCalificaciones(false);
      }
    })();

    promesaCargaRef.current = promesa;
    return promesa;
  }, []);

  const esVendedorConfiable = (acuerdosCerrados = 0, promedio = 0) => {
    return Number(acuerdosCerrados) >= 10 && Number(promedio) >= 4.5;
  };

  const recalcularReputacionReceptor = async (receptorId, listaActualizada) => {
    if (!receptorId) return;
    const delReceptor = listaActualizada.filter(
      (c) => c.receptorId === receptorId
    );
    const total = delReceptor.length;
    const promedio =
      total > 0
        ? Number(
            (
              delReceptor.reduce((acc, c) => acc + Number(c.puntaje || 0), 0) /
              total
            ).toFixed(1)
          )
        : 0;
    await actualizarUsuarioPorId(receptorId, {
      reputacion: promedio,
      totalCalificaciones: total
    });
  };

  const publicarCalificacion = async ({
    acuerdoId,
    avisoId,
    avisoTitulo,
    emisorId,
    emisorNombre,
    emisorCarrera = '',
    receptorId,
    receptorNombre,
    receptorCarrera = '',
    puntaje,
    aspectos = [],
    comentario = ''
  }) => {
    if (!acuerdoId || !emisorId || !receptorId) {
      return {
        ok: false,
        error: 'Faltan los datos del acuerdo o de las partes involucradas.'
      };
    }

    if (!puntaje || Number(puntaje) < 1 || Number(puntaje) > 5) {
      return {
        ok: false,
        error: 'Selecciona un puntaje para publicar tu calificación.'
      };
    }

    const fechaHoy = obtenerFechaActual();
    const editableHasta = sumarDiasFecha(
      fechaHoy,
      PLAZO_DIAS_EDICION_CALIFICACION
    );

    const payload = {
      id: `cal-${Date.now()}`,
      acuerdoId,
      avisoId,
      avisoTitulo: avisoTitulo || 'Acuerdo de entrega',
      emisorId,
      emisorNombre: emisorNombre || '',
      emisorCarrera,
      receptorId,
      receptorNombre: receptorNombre || '',
      receptorCarrera,
      puntaje: Number(puntaje),
      aspectos,
      comentario: comentario.trim(),
      fecha: fechaHoy,
      editableHasta,
      dentroDePlazo: true
    };

    try {
      const creada = await calificacionesApi.create(payload);
      const nuevaLista = [creada, ...calificaciones];
      setCalificaciones(nuevaLista);
      await recalcularReputacionReceptor(receptorId, nuevaLista);

      return {
        ok: true,
        calificacion: creada,
        mensaje: `Éxito. Tu calificación se publicó en el perfil de ${receptorNombre}.`
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo publicar la calificación en el servidor.'
      };
    }
  };

  const editarCalificacion = async (id, { puntaje, aspectos, comentario }) => {
    const objetivo = calificaciones.find((c) => c.id === id);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró la calificación.' };
    }

    if (!objetivo.dentroDePlazo) {
      return {
        ok: false,
        error: 'Plazo vencido. Ya no puedes editar esta calificación.'
      };
    }

    const payload = {
      ...objetivo,
      puntaje: Number(puntaje || objetivo.puntaje),
      aspectos: aspectos || objetivo.aspectos,
      comentario:
        comentario !== undefined ? comentario.trim() : objetivo.comentario
    };

    try {
      const actualizada = await calificacionesApi.update(id, payload);
      const nuevaLista = calificaciones.map((c) =>
        c.id === id ? actualizada : c
      );
      setCalificaciones(nuevaLista);
      await recalcularReputacionReceptor(objetivo.receptorId, nuevaLista);

      return {
        ok: true,
        calificacion: actualizada,
        mensaje: 'Éxito. Tu calificación fue actualizada.'
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo actualizar la calificación en el servidor.'
      };
    }
  };

  const eliminarCalificacion = async (id) => {
    const objetivo = calificaciones.find((c) => c.id === id);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró la calificación.' };
    }

    if (!objetivo.dentroDePlazo) {
      return {
        ok: false,
        error: 'Plazo vencido. Ya no puedes eliminar esta calificación.'
      };
    }

    try {
      await calificacionesApi.remove(id);
      const nuevaLista = calificaciones.filter((c) => c.id !== id);
      setCalificaciones(nuevaLista);
      await recalcularReputacionReceptor(objetivo.receptorId, nuevaLista);

      return {
        ok: true,
        mensaje: 'Calificación eliminada correctamente.'
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo eliminar la calificación en el servidor.'
      };
    }
  };

  return (
    <CalificacionContext.Provider
      value={{
        calificaciones,
        cargandoCalificaciones,
        yaCargoCalificaciones,
        cargarCalificaciones,
        setCalificaciones,
        esVendedorConfiable,
        publicarCalificacion,
        editarCalificacion,
        eliminarCalificacion
      }}
    >
      {children}
    </CalificacionContext.Provider>
  );
}

export function useCalificacion() {
  const context = useContext(CalificacionContext);
  if (!context) {
    throw new Error(
      'useCalificacion debe utilizarse dentro de un <CalificacionProvider>'
    );
  }
  return context;
}
