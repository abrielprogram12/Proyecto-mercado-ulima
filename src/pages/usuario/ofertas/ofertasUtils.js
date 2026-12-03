import {
  formatearPrecio,
  obtenerIniciales,
  parsearFechaDDMMYYYY
} from '../../../data/contratoDatos';

export const PESTAÑAS_ESTADO_OFERTA = [
  { clave: 'Todas', etiqueta: 'Todas' },
  { clave: 'Enviada', etiqueta: 'Enviadas' },
  { clave: 'Contraofertada', etiqueta: 'Contraofertadas' },
  { clave: 'Aceptada', etiqueta: 'Aceptadas' },
  { clave: 'Rechazada', etiqueta: 'Rechazadas' },
  { clave: 'Vencida', etiqueta: 'Vencidas' }
];

export function calcularConteosOfertas(lista = []) {
  return {
    Todas: lista.length,
    Enviada: lista.filter((o) => o.estado === 'Enviada').length,
    Contraofertada: lista.filter((o) => o.estado === 'Contraofertada').length,
    Aceptada: lista.filter((o) => o.estado === 'Aceptada').length,
    Rechazada: lista.filter((o) => o.estado === 'Rechazada').length,
    Vencida: lista.filter((o) => o.estado === 'Vencida').length
  };
}

export function filtrarOfertasPorEstado(lista = [], filtroEstado = 'Todas') {
  if (filtroEstado === 'Todas') return lista;
  return lista.filter((o) => o.estado === filtroEstado);
}

function compararOfertas(a, b, orden = 'monto_desc') {
  if (orden === 'monto_asc') {
    return Number(a.monto) - Number(b.monto);
  }
  if (orden === 'recientes') {
    const fechaA = parsearFechaDDMMYYYY(a.fecha)?.getTime() || 0;
    const fechaB = parsearFechaDDMMYYYY(b.fecha)?.getTime() || 0;
    return fechaB - fechaA;
  }
  return Number(b.monto) - Number(a.monto);
}

export function ordenarOfertas(lista = [], orden = 'recientes') {
  return [...lista].sort((a, b) => compararOfertas(a, b, orden));
}

export function agruparOfertasPorAviso(
  recibidasFiltradas = [],
  orden = 'monto_desc'
) {
  const mapa = new Map();
  recibidasFiltradas.forEach((of) => {
    if (!mapa.has(of.avisoId)) {
      mapa.set(of.avisoId, {
        avisoId: of.avisoId,
        avisoTitulo: of.avisoTitulo,
        precioPedido: of.precioPedido,
        montoMinimo: of.montoMinimo,
        ofertas: []
      });
    }
    mapa.get(of.avisoId).ofertas.push(of);
  });

  const grupos = Array.from(mapa.values()).map((grupo) => {
    const ordenadas = ordenarOfertas(grupo.ofertas, orden);
    const activas = ordenadas.filter(
      (o) => o.estado === 'Enviada' || o.estado === 'Contraofertada'
    );
    const mejorMonto =
      activas.length > 0
        ? Math.max(...activas.map((o) => Number(o.monto)))
        : null;
    const montoReferenciaGrupo =
      ordenadas.length > 0
        ? orden === 'monto_asc'
          ? Math.min(...ordenadas.map((o) => Number(o.monto)))
          : Math.max(...ordenadas.map((o) => Number(o.monto)))
        : 0;
    const acuerdoGenerado = ordenadas.find((o) => o.acuerdoId)?.acuerdoId;

    return {
      ...grupo,
      mejorMonto,
      montoReferenciaGrupo,
      acuerdoGenerado,
      ofertas: ordenadas.map((o) => ({
        ...o,
        esMejorOferta:
          mejorMonto !== null &&
          o.estado === 'Enviada' &&
          Number(o.monto) === mejorMonto
      }))
    };
  });

  if (orden === 'monto_asc') {
    grupos.sort((a, b) => a.montoReferenciaGrupo - b.montoReferenciaGrupo);
  } else if (orden === 'monto_desc') {
    grupos.sort((a, b) => b.montoReferenciaGrupo - a.montoReferenciaGrupo);
  }

  return grupos;
}

export function obtenerMovimientosHilo(oferta) {
  if (!oferta) return [];
  if (Array.isArray(oferta.movimientos) && oferta.movimientos.length > 0) {
    return oferta.movimientos;
  }
  return [
    {
      id: 'm-def-1',
      autorNombre: oferta.compradorNombre,
      rolAutor: 'comprador',
      tipo: 'Oferta enviada',
      monto: oferta.monto,
      notaMonto: `sobre ${formatearPrecio(oferta.precioPedido)} pedidos`,
      mensaje: oferta.mensaje,
      fechaHora: oferta.fecha
    }
  ];
}

export function obtenerInicialesComprador(nombreCompleto = '') {
  const partes = (nombreCompleto || '').trim().split(/\s+/);
  return obtenerIniciales(partes[0] || '', partes[1] || '');
}