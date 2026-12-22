// Respaldo de toda la iglesia: qué se guarda en el archivo y qué se puede volver a cargar.
// Aquí solo van las decisiones (sin Firebase, para poder probarlas); leer y escribir está en respaldoNube.js.

export const VERSION_RESPALDO = 2;
/** El plan gratis de Firebase deja escribir 20.000 datos al día: se carga hasta aquí y el resto, otro día. */
export const MAX_ESCRITURAS = 15000;

/**
 * Todo lo que tiene una iglesia, en el orden en que se vuelve a cargar (la asistencia necesita que ya estén
 * los eventos y las personas).
 *  - cargar: false = va en el archivo, pero las reglas solo dejan escribirlo a cada persona (o a nadie).
 *  - soloFaltantes: si ya existe no se reemplaza (las reglas no dejan cambiarlo).
 *  - unoPorUno: las reglas revisan el evento o la persona de cada registro y Firebase limita cuántas
 *    revisiones caben en un envío.
 *  - ignorar: campos que no cuentan para saber si algo cambió.
 */
export const COLECCIONES = [
  { id: 'families', uno: 'familia', varios: 'familias' },
  { id: 'people', uno: 'persona', varios: 'personas', ignorar: ['uid', 'role', 'lastSeen'] },
  { id: 'estadoPersonas', uno: 'estado de persona', varios: 'estados de personas' },
  { id: 'clasificacionPersonas', uno: 'tipo de asistente', varios: 'tipos de asistente' },
  { id: 'fichas', uno: 'ficha con datos de contacto', varios: 'fichas con datos de contacto' },
  { id: 'notas', uno: 'nota pastoral', varios: 'notas pastorales' },
  { id: 'songs', uno: 'canción', varios: 'canciones' },
  { id: 'events', uno: 'evento', varios: 'eventos' },
  { id: 'listas', uno: 'lista de personas', varios: 'listas de personas' },
  { id: 'envios', uno: 'correo enviado', varios: 'correos enviados', soloFaltantes: true },
  { id: 'avisos', uno: 'aviso', varios: 'avisos' },
  { id: 'participations', uno: 'turno para servir', varios: 'turnos para servir', unoPorUno: true },
  { id: 'turnosEstacion', uno: 'turno de asistencia', varios: 'turnos de asistencia', unoPorUno: true, soloFaltantes: true },
  { id: 'asistencia', uno: 'asistencia', varios: 'asistencias', unoPorUno: true, ignorar: ['por'] },
  { id: 'members', uno: 'rol de acceso', varios: 'roles de acceso', cargar: false },
  { id: 'equipoEstacion', uno: 'integrante del equipo de asistencia', varios: 'integrantes del equipo de asistencia', cargar: false },
  { id: 'cuentas', uno: 'cuenta de Google', varios: 'cuentas de Google', cargar: false },
  { id: 'directorio', uno: 'teléfono compartido', varios: 'teléfonos compartidos', cargar: false },
  { id: 'oracion', uno: 'petición de oración', varios: 'peticiones de oración', cargar: false },
  { id: 'registro', uno: 'cambio registrado', varios: 'cambios registrados', cargar: false },
];

/** Lo que a propósito no va en el respaldo. Una prueba revisa que cada dato nuevo esté aquí o arriba. */
export const FUERA_DEL_RESPALDO = {
  favorites: 'Favoritas y notas propias: las reglas solo dejan verlas a cada persona.',
  live: 'Lo que se está mostrando en vivo en este momento.',
  private: 'Ya no se usa y nadie puede leerlo.',
  suggestions: 'Ya no se usa.',
};

const PRIVADOS = ['miembro', 'estado', 'motivoInactivo', 'fechaInactivo'];
const sin = (d, campos) => Object.fromEntries(Object.entries(d).filter(([k]) => !campos.includes(k)));
const idOk = (id) => typeof id === 'string' && id.length > 0 && !id.includes('/');
const esObjeto = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);

export const cuantos = (c, n) => `${n.toLocaleString('es-CL')} ${n === 1 ? c.uno : c.varios}`;

/** Las fechas de Firebase no caben en un archivo de texto: se guardan como { __fecha: milisegundos }. */
export function aTexto(v) {
  if (v && typeof v.toMillis === 'function') return { __fecha: v.toMillis() };
  if (Array.isArray(v)) return v.map(aTexto);
  if (esObjeto(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aTexto(x)]));
  return v;
}
export function deTexto(v, crearFecha) {
  if (Array.isArray(v)) return v.map((x) => deTexto(x, crearFecha));
  if (!esObjeto(v)) return v;
  if (typeof v.__fecha === 'number') return crearFecha(v.__fecha);
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deTexto(x, crearFecha)]));
}

/** datos: { coleccion: { id: documento } }. sinPermiso: colecciones que esta cuenta no puede leer. */
export function armarRespaldo({ iglesia, datos, sinPermiso = [], ahora = new Date() }) {
  return { app: 'cancionero', version: VERSION_RESPALDO, fecha: ahora.toISOString(), iglesia, sinPermiso, datos };
}

/** Revisa el archivo y lo deja siempre con la forma actual (también los antiguos, de canciones y eventos). */
export function leerRespaldo(texto, iglesia) {
  let r;
  try { r = JSON.parse(texto); } catch { throw new Error('El archivo no es un respaldo de la app o está dañado.'); }
  if (!esObjeto(r)) throw new Error('El archivo no es un respaldo de la app.');
  if (r.version > VERSION_RESPALDO) throw new Error('Este respaldo se hizo con una versión más nueva de la app. Actualiza la app y vuelve a intentarlo.');
  let datos;
  if (esObjeto(r.datos) && esObjeto(r.iglesia)) {
    if (r.iglesia.id !== iglesia.id) throw new Error(`Este respaldo es de otra iglesia (${r.iglesia.name || 'sin nombre'}).`);
    datos = r.datos;
  } else if (Array.isArray(r.songs)) {
    if (typeof r.church === 'string' && r.church !== iglesia.name) throw new Error(`Este respaldo es de otra iglesia (${r.church}).`);
    const porId = (l) => Object.fromEntries((Array.isArray(l) ? l : []).filter((x) => x?.id).map(({ id, ...x }) => [id, x]));
    datos = { songs: porId(r.songs), events: porId(r.events) };
  } else throw new Error('El archivo no es un respaldo de la app.');

  const limpio = {};
  COLECCIONES.forEach(({ id: col }) => {
    if (!esObjeto(datos[col])) return;
    limpio[col] = Object.fromEntries(Object.entries(datos[col]).filter(([id, d]) => idOk(id) && esObjeto(d)));
  });
  return { fecha: r.fecha || '', logo: r.iglesia?.logo || '', datos: separarPrivados(limpio) };
}

/** Fichas antiguas traían el estado y el tipo en la parte visible; hoy van aparte y las reglas no los aceptan ahí. */
function separarPrivados(datos) {
  if (!datos.people) return datos;
  const r = { ...datos, people: {}, estadoPersonas: { ...datos.estadoPersonas }, clasificacionPersonas: { ...datos.clasificacionPersonas } };
  Object.entries(datos.people).forEach(([k, p]) => {
    const estado = Object.fromEntries(PRIVADOS.filter((x) => p[x] !== undefined).map((x) => [x, p[x]]));
    if (Object.keys(estado).length && !r.estadoPersonas[k]) r.estadoPersonas[k] = estado;
    if (p.tipo !== undefined && !r.clasificacionPersonas[k]) r.clasificacionPersonas[k] = { tipo: p.tipo };
    r.people[k] = sin(p, [...PRIVADOS, 'tipo']);
  });
  return r;
}

const ordenado = (v) => {
  if (Array.isArray(v)) return v.map(ordenado);
  if (esObjeto(v)) return Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenado(v[k])]));
  return v;
};
const igual = (a, b, ignorar = []) => JSON.stringify(ordenado(sin(a, ignorar))) === JSON.stringify(ordenado(sin(b, ignorar)));

/**
 * Compara el respaldo con lo que hay hoy. Devuelve por colección cuántos faltan y cuántos están distintos, y
 * los cambios por hacer. Nunca borra: lo que se agregó después del respaldo se queda.
 * actual: { coleccion: { id: doc } } (sin la clave si esta cuenta no puede leerla); incluye members.
 */
export function compararRespaldo(respaldo, actual, { myUid }) {
  const resumen = [];
  const cambios = [];
  COLECCIONES.filter((c) => c.cargar !== false && respaldo.datos[c.id]).forEach((c) => {
    const hoy = actual[c.id];
    if (!hoy) { resumen.push({ ...c, faltan: 0, distintos: 0, sinPermiso: true }); return; }
    let faltan = 0; let distintos = 0;
    Object.entries(respaldo.datos[c.id]).forEach(([id, d]) => {
      const antes = hoy[id];
      if (antes && (c.soloFaltantes || igual(d, antes, c.ignorar))) return;
      if (antes) distintos++; else faltan++;
      const cambio = { col: c.id, id, falta: !antes, unoPorUno: Boolean(c.unoPorUno), data: d };
      if (c.id === 'people') Object.assign(cambio, persona(id, d, antes, actual.members?.[id]));
      // Las reglas exigen que quede a nombre de quien la escribe.
      if (c.id === 'asistencia' || c.id === 'envios') cambio.data = { ...d, por: myUid };
      cambios.push(cambio);
    });
    resumen.push({ ...c, faltan, distintos });
  });
  return { resumen, cambios };
}

/**
 * La cuenta y el rol mandan los de hoy, nunca los del archivo. Quien ya no pertenece vuelve como persona sin
 * cuenta (con todo su historial). A quien sí pertenece y perdió su ficha, se le crea y después se le liga su
 * cuenta: las reglas no dejan crearla ya ligada.
 */
function persona(id, d, antes, miembro) {
  const base = sin(d, ['uid', 'role']);
  if (antes) {
    const vigente = Object.fromEntries(['uid', 'role', 'lastSeen'].filter((k) => antes[k] !== undefined).map((k) => [k, antes[k]]));
    return { data: { ...sin(base, ['lastSeen']), ...vigente } };
  }
  const data = { ...base, uid: '', role: 'colaborador' };
  return miembro ? { data, despues: { uid: id, role: miembro.role } } : { data };
}

/** Junta cambios en envíos que Firebase acepte: hasta 400 datos y unos 4 MB (las fotos pesan). */
export function enLotes(cambios, { max = 400, peso = 4_000_000 } = {}) {
  const lotes = [];
  let lote = []; let suma = 0;
  cambios.forEach((c) => {
    const p = JSON.stringify(c.data).length;
    if (lote.length && (lote.length >= max || suma + p > peso || c.col !== lote[0].col)) { lotes.push(lote); lote = []; suma = 0; }
    lote.push(c); suma += p;
  });
  if (lote.length) lotes.push(lote);
  return lotes;
}
