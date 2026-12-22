// Respaldo completo de una iglesia: qué se descarga y cómo se arma el archivo (sin Firebase).

/** Todo lo que guarda una iglesia, menos lo personal de cada uno (sus favoritas y notas de canciones) y lo pasajero (en vivo). */
export const COLECCIONES_RESPALDO = [
  'songs', 'events', 'participations', 'people', 'members', 'families', 'fichas', 'notas', 'estadoPersonas', 'clasificacionPersonas',
  'asistencia', 'equipoEstacion', 'turnosEstacion', 'directorio', 'listas', 'envios', 'oracion', 'avisos', 'cuentas', 'registro', 'pagos',
];
/** Estas las ve solo el Dueño (o el Pastor): a un Administrador le faltarán y se le avisa. */
export const NOMBRES = { notas: 'notas pastorales y de salud', registro: 'registro de cambios', pagos: 'pagos' };

/** songs y events van arriba para que "Restaurar" siga leyendo respaldos nuevos y antiguos. */
export function armarRespaldo({ iglesia, datos, faltan = [], fecha = new Date() }) {
  const { songs = [], events = [], ...resto } = datos;
  return { app: 'cancionero', version: 2, church: iglesia, fecha: fecha.toISOString(), faltan, songs, events, datos: resto };
}

export const nombreArchivo = (que, iglesia, ext, fecha = new Date()) => `${que}-${String(iglesia || 'iglesia').toLowerCase().replace(/\s+/g, '-')}-${fecha.toISOString().slice(0, 10)}.${ext}`;

const si = (x) => (x === true ? 'Sí' : x === false ? 'No' : '');
const COLUMNAS = [
  ['Nombre', (p) => p.nombre || p.name], ['Apellidos', (p) => p.apellido], ['Celular', (p, f) => f.telefono], ['Correo', (p, f) => f.email],
  ['Fecha de nacimiento', (p, f) => f.fechaNacimiento], ['Rango de edad', (p) => p.rangoEdad], ['Género', (p, f) => f.genero], ['Estado civil', (p, f) => f.estadoCivil],
  ['Dirección', (p, f) => f.direccion], ['Comuna', (p, f) => f.comuna], ['Región', (p, f) => f.region],
  ['Familia', (p, f, x) => x.familia], ['Rol en la familia', (p) => p.rolFamilia], ['Ministerios', (p) => (p.teams || []).join(', ')],
  ['Miembro', (p, f, x) => si(x.estado.miembro ?? p.miembro)], ['Estado', (p, f, x) => x.estado.estado || p.estado || 'activo'], ['Asistencia habitual', (p, f, x) => x.tipo || p.tipo],
  ['Bautizado', (p, f) => si(f.bautizado)], ['Consentimiento de datos', (p, f) => si(f.consentimiento)], ['Veces que ha asistido', (p, f, x) => x.veces],
];
/** Una celda de Excel. Un texto que parte con = o @ se ejecutaría como fórmula: se le antepone un apóstrofo. */
const celda = (v) => {
  const t = String(v ?? '');
  const seguro = /^[=@\t\r]|^[+-](?![\d\s()-]*$)/.test(t) ? `'${t}` : t;
  return /[;"\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
};

/** Personas en una tabla para Excel (separada por ; como la abre Excel en español). */
export function personasCsv(datos) {
  const por = (n) => new Map((datos[n] || []).map((x) => [x.id, x]));
  const fichas = por('fichas'); const estados = por('estadoPersonas'); const tipos = por('clasificacionPersonas'); const familias = por('families');
  const veces = new Map();
  (datos.asistencia || []).forEach((a) => veces.set(a.personKey, (veces.get(a.personKey) || 0) + 1));
  const filas = [...(datos.people || [])].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es')).map((p) => {
    const extra = { estado: estados.get(p.id) || {}, tipo: tipos.get(p.id)?.tipo, familia: familias.get(p.familiaId)?.name, veces: veces.get(p.id) || 0 };
    return COLUMNAS.map(([, valor]) => celda(valor(p, fichas.get(p.id) || {}, extra))).join(';');
  });
  return `﻿${[COLUMNAS.map(([n]) => n).join(';'), ...filas].join('\r\n')}`;
}
