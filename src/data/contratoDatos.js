export const CATEGORIAS = [
  'Libros de texto',
  'Calculadoras',
  'Instrumentos de dibujo',
  'Apuntes y guías',
  'Laptops y accesorios',
  'Uniformes y mandiles',
  'Material de laboratorio'
];

export const CURSOS_ASOCIADOS = [
  'Cálculo I',
  'Física II',
  'Dibujo Técnico',
  'Contabilidad General',
  'Química General',
  'Estadística Aplicada',
  'Programación Web',
  'Economía General'
];

export const CURSOS_DESTACADOS = CURSOS_ASOCIADOS;

export const CONDICIONES_PRODUCTO = [
  'Como nuevo',
  'Muy buen estado',
  'Buen estado',
  'Con marcas de uso'
];

export const CONDICIONES_ARTICULO = CONDICIONES_PRODUCTO;

export const PUNTOS_ENCUENTRO = [
  'Biblioteca',
  'Puerta 1',
  'Cafetería del pabellón E',
  'Explanada central',
  'Patio del pabellón H'
];

export const FRANJAS_HORARIAS = [
  '08:00 – 10:00',
  '10:00 – 12:00',
  '14:00 – 16:00',
  '16:00 – 18:00'
];

export const CARRERAS_ULIMA = [
  'Administración',
  'Ingeniería de Sistemas',
  'Ingeniería Industrial',
  'Ing. de Sistemas',
  'Ing. Industrial',
  'Arquitectura',
  'Comunicación',
  'Derecho',
  'Economía',
  'Contabilidad',
  'Psicología',
  'Marketing',
  'Negocios Internacionales'
];

export const CICLOS_ULIMA = [
  'Primero',
  'Segundo',
  'Tercero',
  'Cuarto',
  'Quinto',
  'Sexto',
  'Séptimo',
  'Octavo',
  'Noveno',
  'Décimo'
];

export const ESTADOS_AVISO = {
  BORRADOR: 'Borrador',
  PUBLICADO: 'Publicado',
  PAUSADO: 'Pausado',
  VENDIDO: 'Vendido'
};

export const ESTADOS_OFERTA = {
  ENVIADA: 'Enviada',
  CONTRAOFERTADA: 'Contraofertada',
  ACEPTADA: 'Aceptada',
  RECHAZADA: 'Rechazada',
  VENCIDA: 'Vencida'
};

export const ESTADOS_ACUERDO = {
  ESPERANDO_RESPUESTA: 'Esperando respuesta',
  PROPUESTA_RECIBIDA: 'Propuesta recibida',
  ACORDADO: 'Acordado',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado'
};

export const ESTADOS_REPORTE = {
  NUEVO: 'Nuevo',
  EN_REVISION: 'En revisión',
  RESUELTO: 'Resuelto',
  DESCARTADO: 'Descartado'
};

export const ROLES_USUARIO = {
  VISITANTE: 'visitante',
  USUARIO: 'usuario',
  ADMIN: 'admin'
};

export const PLAZO_DIAS_OFERTA = 7;
export const PLAZO_DIAS_EDICION_CALIFICACION = 7;

export const STORAGE_KEYS = {
  AUTH_USER: 'tablon_ulima_auth_user_v1',
  USUARIOS: 'tablon_ulima_usuarios_v1',
  AVISOS: 'tablon_ulima_avisos_v1',
  FAVORITOS: 'tablon_ulima_favoritos_v1',
  OFERTAS: 'tablon_ulima_ofertas_v2',
  ACUERDOS: 'tablon_ulima_acuerdos_v1',
  CALIFICACIONES: 'tablon_ulima_calificaciones_v2',
  REPORTES: 'tablon_ulima_reportes_v1',
  CORREO_RECORDADO: 'tablon_ulima_correo_recordado_v1'
};

const MESES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre'
];

const dosDigitos = (n) => String(n).padStart(2, '0');

export function formatearFechaDDMMYYYY(fecha = new Date()) {
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  return `${dosDigitos(d.getDate())}/${dosDigitos(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function obtenerFechaActual() {
  return formatearFechaDDMMYYYY(new Date());
}

export function obtenerHoraActual() {
  const d = new Date();
  return `${dosDigitos(d.getHours())}:${dosDigitos(d.getMinutes())}`;
}

export function obtenerFechaHoraActual() {
  return `${obtenerFechaActual()} · ${obtenerHoraActual()}`;
}

export function obtenerAntiguedadActual(fecha = new Date()) {
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  return `en el tablón desde ${MESES_ES[d.getMonth()]} de ${d.getFullYear()}`;
}

export function parsearFechaDDMMYYYY(texto = '') {
  if (!texto || typeof texto !== 'string') return null;
  const soloFecha = texto.split('·')[0].trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(soloFecha);
  if (!match) return null;
  const dia = Number(match[1]);
  const mes = Number(match[2]) - 1;
  const anio = Number(match[3]);
  const fecha = new Date(anio, mes, dia);
  if (
    fecha.getFullYear() !== anio ||
    fecha.getMonth() !== mes ||
    fecha.getDate() !== dia
  ) {
    return null;
  }
  fecha.setHours(0, 0, 0, 0);
  return fecha;
}

export function sumarDiasFecha(fechaTexto, dias = 0) {
  const base = parsearFechaDDMMYYYY(fechaTexto) || new Date();
  const resultado = new Date(base);
  resultado.setDate(resultado.getDate() + Number(dias));
  return formatearFechaDDMMYYYY(resultado);
}

export function calcularDiasDesde(fechaTexto, referencia = new Date()) {
  const origen = parsearFechaDDMMYYYY(fechaTexto);
  if (!origen) return 0;
  const hoy = new Date(referencia);
  hoy.setHours(0, 0, 0, 0);
  const diffMs = hoy.getTime() - origen.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function formatearPrecio(monto) {
  const numero = Number(monto || 0);
  return `S/ ${numero.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function obtenerIniciales(nombres = '', apellidos = '') {
  const n = nombres.trim().charAt(0) || '';
  const a = apellidos.trim().charAt(0) || '';
  return (n + a).toUpperCase() || 'UL';
}
