import { createContext, useContext, useState, useEffect } from 'react';
import { calificacionesIniciales } from '../data/calificacionesData';
import {
  STORAGE_KEYS,
  PLAZO_DIAS_EDICION_CALIFICACION,
  obtenerFechaActual,
  sumarDiasFecha,
  calcularDiasDesde
} from '../data/contratoDatos';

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
  const [calificaciones, setCalificaciones] = useState(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEYS.CALIFICACIONES);
      if (guardado) {
        const parsed = JSON.parse(guardado);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(actualizarVigenciaCalificacion);
        }
      }
    } catch (err) {
      console.error('Error leyendo calificaciones de localStorage:', err);
    }
    return calificacionesIniciales.map(actualizarVigenciaCalificacion);
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.CALIFICACIONES,
        JSON.stringify(calificaciones)
      );
    } catch (err) {
      console.error('Error guardando calificaciones en localStorage:', err);
    }
  }, [calificaciones]);

  const esVendedorConfiable = (acuerdosCerrados = 0, promedio = 0) => {
    return Number(acuerdosCerrados) >= 10 && Number(promedio) >= 4.5;
  };

  const publicarCalificacion = ({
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

    const nueva = {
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

    setCalificaciones((prev) => [nueva, ...prev]);

    return {
      ok: true,
      calificacion: nueva,
      mensaje: `Éxito. Tu calificación se publicó en el perfil de ${receptorNombre}.`
    };
  };

  const editarCalificacion = (id, { puntaje, aspectos, comentario }) => {
    const objetivo = calificaciones.find((c) => c.id === id);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró la calificación.' };
    }

    const revisada = actualizarVigenciaCalificacion(objetivo);
    if (!revisada.dentroDePlazo) {
      return {
        ok: false,
        error: 'Plazo vencido. Ya no puedes editar esta calificación.'
      };
    }

    const calificacionActualizada = {
      ...revisada,
      puntaje: Number(puntaje || revisada.puntaje),
      aspectos: aspectos || revisada.aspectos,
      comentario:
        comentario !== undefined ? comentario.trim() : revisada.comentario
    };

    setCalificaciones((prev) =>
      prev.map((c) => (c.id === id ? calificacionActualizada : c))
    );

    return {
      ok: true,
      calificacion: calificacionActualizada,
      mensaje: 'Éxito. Tu calificación fue actualizada.'
    };
  };

  const eliminarCalificacion = (id) => {
    const objetivo = calificaciones.find((c) => c.id === id);
    if (!objetivo) {
      return { ok: false, error: 'No se encontró la calificación.' };
    }

    const revisada = actualizarVigenciaCalificacion(objetivo);
    if (!revisada.dentroDePlazo) {
      return {
        ok: false,
        error: 'Plazo vencido. Ya no puedes eliminar esta calificación.'
      };
    }

    setCalificaciones((prev) => prev.filter((c) => c.id !== id));
    return {
      ok: true,
      mensaje: 'Calificación eliminada correctamente.'
    };
  };

  return (
    <CalificacionContext.Provider
      value={{
        calificaciones,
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
