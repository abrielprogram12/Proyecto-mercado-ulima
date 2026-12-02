import { obtenerIniciales } from '../../../data/contratoDatos';

export const ASPECTOS_OPCIONES = [
  'Puntualidad',
  'Buena comunicación',
  'Producto como se describía',
  'Flexibilidad con el horario'
];

export function calcularDistribucionEstrellas(recibidas = []) {
  const total = recibidas.length;
  return [5, 4, 3, 2, 1].map((estrellas) => {
    const count = recibidas.filter(
      (c) => Math.round(Number(c.puntaje)) === estrellas
    ).length;
    const porcentaje = total > 0 ? Math.round((count / total) * 100) : 0;
    return {
      estrellas,
      count,
      porcentaje
    };
  });
}

export function construirFiltrosPuntaje(recibidas = []) {
  const cant5 = recibidas.filter((c) => Number(c.puntaje) === 5).length;
  const cant4 = recibidas.filter((c) => Number(c.puntaje) === 4).length;
  const cant3Menos = recibidas.filter((c) => Number(c.puntaje) <= 3).length;

  return [
    { clave: 'Todos', etiqueta: `Todos · ${recibidas.length}` },
    { clave: '5', etiqueta: `5 ★ · ${cant5}` },
    { clave: '4', etiqueta: `4 ★ · ${cant4}` },
    { clave: '3_menos', etiqueta: `3 ★ o menos · ${cant3Menos}` }
  ];
}

export function filtrarCalificacionesPorPuntaje(
  recibidas = [],
  filtroPuntaje = 'Todos'
) {
  if (filtroPuntaje === '5') {
    return recibidas.filter((c) => Number(c.puntaje) === 5);
  }
  if (filtroPuntaje === '4') {
    return recibidas.filter((c) => Number(c.puntaje) === 4);
  }
  if (filtroPuntaje === '3_menos') {
    return recibidas.filter((c) => Number(c.puntaje) <= 3);
  }
  return recibidas;
}

export function obtenerInicialesDeNombre(nombreCompleto = '') {
  const partes = (nombreCompleto || '').trim().split(/\s+/);
  return obtenerIniciales(partes[0] || '', partes[1] || '');
}
