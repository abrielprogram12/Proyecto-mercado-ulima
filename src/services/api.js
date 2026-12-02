export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3001'
).replace(/\/$/, '');

async function peticionHttp(ruta, opciones = {}) {
  const respuesta = await fetch(`${API_BASE_URL}${ruta}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(opciones.headers || {})
    },
    ...opciones
  });

  let datos;
  try {
    datos = await respuesta.json();
  } catch {
    datos = null;
  }

  if (!respuesta.ok) {
    const error = new Error(
      datos?.message || datos?.error || `Error HTTP ${respuesta.status}`
    );
    error.status = respuesta.status;
    error.datos = datos;
    throw error;
  }

  return datos;
}

function crearRecursoRest(recurso) {
  return {
    findAll: () => peticionHttp(`/${recurso}`),
    findOne: (id) => peticionHttp(`/${recurso}/${encodeURIComponent(id)}`),
    create: (payload) =>
      peticionHttp(`/${recurso}`, {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    update: (id, payload) =>
      peticionHttp(`/${recurso}/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ ...payload, id })
      }),
    remove: (id) =>
      peticionHttp(`/${recurso}/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      })
  };
}

export const usuariosApi = {
  ...crearRecursoRest('usuarios'),
  login: (credenciales) =>
    peticionHttp('/usuarios/login', {
      method: 'POST',
      body: JSON.stringify(credenciales)
    })
};

export const avisosApi = crearRecursoRest('avisos');
export const ofertasApi = crearRecursoRest('ofertas');
export const acuerdosApi = crearRecursoRest('acuerdos');
export const calificacionesApi = crearRecursoRest('calificaciones');
export const reportesApi = crearRecursoRest('reportes');
