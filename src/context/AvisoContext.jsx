import { createContext, useContext, useState, useEffect } from 'react';
import { avisosApi } from '../services/api';
import { obtenerFechaActual } from '../data/contratoDatos';
import { useAuth } from './AuthContext';

const AvisoContext = createContext(null);

export function AvisoProvider({ children }) {
  const { obtenerUsuarioPorId, actualizarUsuarioPorId } = useAuth();
  const [avisos, setAvisos] = useState([]);
  const [cargandoAvisos, setCargandoAvisos] = useState(true);

  useEffect(() => {
    let cancelado = false;

    const cargarAvisos = async () => {
      try {
        setCargandoAvisos(true);
        const lista = await avisosApi.findAll();
        if (!cancelado && Array.isArray(lista)) {
          setAvisos(lista);
        }
      } catch (err) {
        console.error('Error cargando avisos desde el API:', err);
      } finally {
        if (!cancelado) setCargandoAvisos(false);
      }
    };

    cargarAvisos();
    return () => {
      cancelado = true;
    };
  }, []);

  const obtenerAvisoPorId = (id) => {
    if (!id) return null;
    return avisos.find((a) => a.id === id) || null;
  };

  const obtenerAvisosPublicados = () => {
    return avisos.filter((a) => a.estado === 'Publicado');
  };

  const obtenerAvisosPorVendedor = (vendedorId) => {
    if (!vendedorId) return [];
    return avisos.filter((a) => a.vendedorId === vendedorId);
  };

  const crearAviso = async (datos, estadoInicial = 'Publicado') => {
    if (!datos?.vendedorId || !datos?.vendedorNombre) {
      return {
        ok: false,
        error: 'Debes iniciar sesión para registrar una publicación.'
      };
    }

    const fechaHoy = obtenerFechaActual();
    const payload = {
      id: `av-${Date.now()}`,
      titulo: (datos.titulo || '').trim(),
      descripcion: (datos.descripcion || '').trim(),
      categoria: datos.categoria || 'Libros de texto',
      curso: datos.curso || 'Cálculo I',
      condicion: datos.condicion || 'Muy buen estado',
      precio: Number(datos.precio || 0),
      aceptaOfertas: Boolean(datos.aceptaOfertas),
      montoMinimo: datos.aceptaOfertas
        ? Number(datos.montoMinimo || datos.precio || 0)
        : Number(datos.precio || 0),
      estado: estadoInicial,
      fechaPublicacion: estadoInicial === 'Borrador' ? 'Sin publicar' : fechaHoy,
      vendedorId: datos.vendedorId,
      vendedorNombre: datos.vendedorNombre,
      fotos: Array.isArray(datos.fotos)
        ? datos.fotos.map((f, idx) => ({ ...f, principal: idx === 0 }))
        : [],
      ofertasCount: 0
    };

    try {
      const creado = await avisosApi.create(payload);
      setAvisos((prev) => [creado, ...prev]);
      return {
        ok: true,
        aviso: creado,
        mensaje:
          estadoInicial === 'Borrador'
            ? 'Borrador guardado. Puedes completarlo y publicarlo cuando quieras.'
            : 'Éxito. Tu aviso se publicó correctamente.'
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo publicar el aviso en el servidor.'
      };
    }
  };

  const editarAviso = async (id, cambios) => {
    const actual = obtenerAvisoPorId(id);
    if (!actual) {
      return { ok: false, error: 'No se encontró el aviso que deseas editar.' };
    }

    const nuevoEstado = cambios.estado || actual.estado;
    const fechaHoy = obtenerFechaActual();
    const fechaPublicacion =
      (actual.estado === 'Borrador' || actual.fechaPublicacion === 'Sin publicar') &&
      nuevoEstado === 'Publicado'
        ? fechaHoy
        : actual.fechaPublicacion;

    const payload = {
      ...actual,
      ...cambios,
      precio: cambios.precio !== undefined ? Number(cambios.precio) : actual.precio,
      montoMinimo:
        cambios.montoMinimo !== undefined
          ? Number(cambios.montoMinimo)
          : actual.montoMinimo,
      fechaPublicacion
    };

    try {
      const actualizado = await avisosApi.update(id, payload);
      setAvisos((prev) =>
        prev.map((a) => (a.id === id ? actualizado : a))
      );

      return {
        ok: true,
        aviso: actualizado,
        mensaje: 'Éxito. Los cambios del aviso se guardaron correctamente.'
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudieron guardar los cambios del aviso en el servidor.'
      };
    }
  };

  const cambiarEstadoAviso = async (id, nuevoEstado) => {
    const actual = obtenerAvisoPorId(id);
    if (!actual) {
      return { ok: false, error: 'No se encontró el aviso solicitado.' };
    }

    const fechaHoy = obtenerFechaActual();
    const payload = {
      ...actual,
      estado: nuevoEstado,
      fechaPublicacion:
        actual.fechaPublicacion === 'Sin publicar' && nuevoEstado === 'Publicado'
          ? fechaHoy
          : actual.fechaPublicacion,
      fechaVenta: nuevoEstado === 'Vendido' ? fechaHoy : actual.fechaVenta
    };

    try {
      const actualizado = await avisosApi.update(id, payload);
      setAvisos((prev) =>
        prev.map((a) => (a.id === id ? actualizado : a))
      );

      const mensajes = {
        Vendido: 'Éxito. El aviso se marcó como vendido y salió del catálogo.',
        Pausado:
          'Aviso pausado temporalmente. No aparecerá en las búsquedas hasta que lo reactives.',
        Publicado: 'Éxito. El aviso se reactivó y volvió al catálogo.'
      };

      return {
        ok: true,
        aviso: actualizado,
        mensaje: mensajes[nuevoEstado] || `El estado cambió a ${nuevoEstado}.`
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudo actualizar el estado del aviso en el servidor.'
      };
    }
  };

  const retirarAvisosDeUsuario = async (vendedorId) => {
    const delVendedor = avisos.filter(
      (a) => a.vendedorId === vendedorId && a.estado !== 'Retirado'
    );
    if (delVendedor.length === 0) return { ok: true };

    try {
      const actualizados = await Promise.all(
        delVendedor.map((a) =>
          avisosApi.update(a.id, { ...a, estado: 'Retirado' })
        )
      );
      const mapa = new Map(actualizados.map((a) => [a.id, a]));
      setAvisos((prev) => prev.map((a) => mapa.get(a.id) || a));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Error retirando avisos del usuario.' };
    }
  };

  const duplicarAvisoComoBorrador = async (id) => {
    const original = obtenerAvisoPorId(id);
    if (!original) {
      return { ok: false, error: 'No se encontró el aviso a duplicar.' };
    }

    const payload = {
      ...original,
      id: `av-${Date.now()}`,
      titulo: `${original.titulo} (Copia)`,
      estado: 'Borrador',
      fechaPublicacion: 'Sin publicar',
      fechaVenta: undefined,
      ofertasCount: 0
    };

    try {
      const creado = await avisosApi.create(payload);
      setAvisos((prev) => [creado, ...prev]);
      return {
        ok: true,
        aviso: creado,
        mensaje: `Éxito. Se creó un nuevo borrador a partir de «${original.titulo}».`
      };
    } catch {
      return { ok: false, error: 'No se pudo duplicar el aviso en el servidor.' };
    }
  };

  const eliminarAviso = async (id) => {
    const original = obtenerAvisoPorId(id);
    if (!original) {
      return { ok: false, error: 'El aviso no existe.' };
    }
    const ofertasActivas = Number(original.ofertasCount || 0);

    try {
      await avisosApi.remove(id);
      setAvisos((prev) => prev.filter((a) => a.id !== id));

      return {
        ok: true,
        ofertasRechazadas: ofertasActivas,
        mensaje:
          ofertasActivas > 0
            ? `Aviso eliminado. Se rechazaron ${ofertasActivas} ofertas activas y se notificó a los compradores.`
            : `Aviso eliminado. «${original.titulo}» fue retirado de tus publicaciones.`
      };
    } catch {
      return { ok: false, error: 'No se pudo eliminar el aviso en el servidor.' };
    }
  };

  const actualizarFotosAviso = async (id, nuevasFotos = []) => {
    const original = obtenerAvisoPorId(id);
    if (!original) {
      return {
        ok: false,
        error: 'No se encontró el aviso para actualizar sus fotografías.'
      };
    }

    const normalizadas = nuevasFotos.slice(0, 6).map((f, idx) => ({
      ...f,
      principal: idx === 0
    }));

    try {
      const actualizado = await avisosApi.update(id, {
        ...original,
        fotos: normalizadas
      });
      setAvisos((prev) =>
        prev.map((a) => (a.id === id ? actualizado : a))
      );

      return {
        ok: true,
        fotos: normalizadas,
        mensaje: `Éxito. Se guardaron ${normalizadas.length} fotografías. La primera será la portada del aviso.`
      };
    } catch {
      return {
        ok: false,
        error: 'No se pudieron guardar las fotografías en el servidor.'
      };
    }
  };

  const obtenerIdsFavoritosUsuario = (usuarioId) => {
    const u = obtenerUsuarioPorId(usuarioId);
    return Array.isArray(u?.favoritos) ? u.favoritos : [];
  };

  const toggleFavorito = async (usuarioId, avisoId) => {
    if (!usuarioId || !avisoId) return false;
    const actuales = obtenerIdsFavoritosUsuario(usuarioId);
    const existe = actuales.includes(avisoId);
    const nuevos = existe
      ? actuales.filter((id) => id !== avisoId)
      : [...actuales, avisoId];

    const res = await actualizarUsuarioPorId(usuarioId, { favoritos: nuevos });
    return res.ok;
  };

  const esFavorito = (usuarioId, avisoId) => {
    if (!usuarioId || !avisoId) return false;
    return obtenerIdsFavoritosUsuario(usuarioId).includes(avisoId);
  };

  return (
    <AvisoContext.Provider
      value={{
        avisos,
        cargandoAvisos,
        setAvisos,
        obtenerIdsFavoritosUsuario,
        obtenerAvisoPorId,
        obtenerAvisosPublicados,
        obtenerAvisosPorVendedor,
        crearAviso,
        editarAviso,
        cambiarEstadoAviso,
        retirarAvisosDeUsuario,
        duplicarAvisoComoBorrador,
        eliminarAviso,
        actualizarFotosAviso,
        toggleFavorito,
        esFavorito
      }}
    >
      {children}
    </AvisoContext.Provider>
  );
}

export function useAviso() {
  const context = useContext(AvisoContext);
  if (!context) {
    throw new Error('useAviso debe utilizarse dentro de un <AvisoProvider>');
  }
  return context;
}
