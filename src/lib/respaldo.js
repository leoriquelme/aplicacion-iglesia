// Respaldo de toda la iglesia: el archivo (cifrado con una clave) y qué se escribe al restaurarlo.
// Aquí no hay nada de Firebase (eso está en respaldoNube.js), para poder probarlo solo.
//
// El archivo tiene datos sensibles (Ley 21.719): religión, contacto, salud y menores. Por eso va siempre
// cifrado (AES-GCM, clave derivada con PBKDF2). Sin la clave nadie lo puede abrir, tampoco nosotros.

export const APP = 'iglesia-respaldo';
export const VERSION = 2;
export const MIN_CLAVE = 8;
export const DIAS_AVISO = 30;
/** Así queda anotado en el registro de cambios; de ahí sale la fecha del último respaldo. */
export const ACCION_RESPALDO = 'Descargó un respaldo';
export const ACCION_RESTAURAR = 'Restauró un respaldo';

const ITERACIONES = 600000;
const MAX_ITERACIONES = 5000000;

/** Lo que se guarda en el archivo. `soloNotas` y `soloDueno`: solo si quien respalda las puede leer. */
export const COLECCIONES = [
  { id: 'families', nombre: 'Familias', restaura: true },
  { id: 'people', nombre: 'Personas', restaura: true },
  { id: 'estadoPersonas', nombre: 'Estado y membresía', restaura: true },
  { id: 'clasificacionPersonas', nombre: 'Asistencia habitual', restaura: true },
  { id: 'fichas', nombre: 'Fichas (contacto y datos)', restaura: true },
  { id: 'notas', nombre: 'Notas pastorales y de salud', restaura: true, soloNotas: true },
  { id: 'songs', nombre: 'Canciones', restaura: true },
  { id: 'events', nombre: 'Servicios y eventos', restaura: true },
  { id: 'listas', nombre: 'Listas de personas', restaura: true },
  { id: 'avisos', nombre: 'Avisos', restaura: true },
  // Estas necesitan que la persona o el evento ya exista: van al final.
  { id: 'asistencia', nombre: 'Asistencia', restaura: true, unoAUno: true },
  { id: 'participations', nombre: 'Quién sirvió', restaura: true, unoAUno: true },
  // Las reglas solo dejan que las escriba la propia persona: quedan guardadas en el archivo como copia.
  { id: 'members', nombre: 'Cuentas y roles' },
  { id: 'cuentas', nombre: 'Correos de las cuentas' },
  { id: 'equipoEstacion', nombre: 'Equipo de asistencia' },
  { id: 'turnosEstacion', nombre: 'Turnos de asistencia' },
  { id: 'oracion', nombre: 'Peticiones de oración' },
  { id: 'directorio', nombre: 'Directorio' },
  { id: 'envios', nombre: 'Correos enviados' },
  { id: 'registro', nombre: 'Registro de cambios', soloDueno: true },
];
export const nombreColeccion = (id) => COLECCIONES.find((c) => c.id === id)?.nombre || id;

// ---------- Archivo cifrado ----------

function aBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const deBase64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

async function pasar(bytes, transformador) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(transformador)).arrayBuffer());
}

async function llave(clave, sal, iteraciones) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteraciones }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Texto del archivo de respaldo, cifrado con la clave. */
export async function cifrar(datos, clave) {
  if (String(clave || '').length < MIN_CLAVE) throw new Error(`La clave debe tener al menos ${MIN_CLAVE} letras o números.`);
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  let bytes = new TextEncoder().encode(JSON.stringify(datos));
  const comprimido = typeof CompressionStream !== 'undefined';
  if (comprimido) bytes = await pasar(bytes, new CompressionStream('gzip'));
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await llave(clave, sal, ITERACIONES), bytes);
  return JSON.stringify({
    app: APP, version: VERSION, iglesia: datos.iglesia?.name || '', fecha: datos.fecha,
    iteraciones: ITERACIONES, comprimido, sal: aBase64(sal), iv: aBase64(iv), datos: aBase64(new Uint8Array(cifrado)),
  });
}

/** Lee el archivo elegido sin abrirlo todavía: { cifrado: true, archivo } o { cifrado: false, datos } (respaldos antiguos). */
export function leerArchivo(texto) {
  let j;
  try { j = JSON.parse(texto); } catch { throw new Error('El archivo no es un respaldo de la app.'); }
  if (j?.app === APP) {
    if (!(j.version <= VERSION)) throw new Error('Este respaldo es de una versión más nueva. Actualiza la app y prueba de nuevo.');
    if (!j.datos || !j.sal || !j.iv || !(j.iteraciones > 0 && j.iteraciones <= MAX_ITERACIONES)) throw new Error('El archivo del respaldo está dañado.');
    return { cifrado: true, archivo: j };
  }
  // Antes el respaldo era solo { songs, events }, sin clave.
  if (Array.isArray(j?.songs)) {
    const mapa = (l) => Object.fromEntries((Array.isArray(l) ? l : []).filter((x) => x?.id).map(({ id, ...resto }) => [id, resto]));
    return { cifrado: false, datos: { fecha: j.fecha || '', iglesia: null, colecciones: { songs: mapa(j.songs), events: mapa(j.events) } } };
  }
  throw new Error('El archivo no es un respaldo de la app.');
}

export async function descifrar(archivo, clave) {
  let bytes;
  try {
    const k = await llave(String(clave || ''), deBase64(archivo.sal), archivo.iteraciones);
    bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deBase64(archivo.iv) }, k, deBase64(archivo.datos)));
  } catch {
    throw new Error('La clave no es correcta (o el archivo está dañado).');
  }
  if (archivo.comprimido) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Este navegador es muy antiguo para abrir el respaldo. Prueba en otro teléfono o en un computador.');
    bytes = await pasar(bytes, new DecompressionStream('gzip'));
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

// ---------- Qué se restaura ----------

/** Texto igual para dos fichas iguales, aunque los campos vengan en otro orden. */
export function estable(x) {
  if (Array.isArray(x)) return `[${x.map(estable).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${estable(x[k])}`).join(',')}}`;
  return JSON.stringify(x) ?? 'null';
}

const ESTADO = ['miembro', 'estado', 'motivoInactivo', 'fechaInactivo'];
const sin = (d, campos) => Object.fromEntries(Object.entries(d).filter(([k]) => !campos.includes(k)));
const solo = (d, campos) => Object.fromEntries(Object.entries(d).filter(([k, v]) => campos.includes(k) && v != null));

/**
 * Fichas antiguas traen el estado y el tipo dentro de la ficha visible, y las reglas ya no lo aceptan:
 * se pasan a su lugar (sin tapar lo que ya esté ahí).
 */
function separarEstado(col) {
  const estado = { ...(col.estadoPersonas || {}) };
  const clasificacion = { ...(col.clasificacionPersonas || {}) };
  const people = {};
  Object.entries(col.people || {}).forEach(([k, p]) => {
    const e = solo(p, ESTADO);
    if (Object.keys(e).length && !estado[k]) estado[k] = e;
    if (p.tipo && !clasificacion[k]) clasificacion[k] = { tipo: p.tipo };
    people[k] = sin(p, [...ESTADO, 'tipo']);
  });
  return { ...col, people, estadoPersonas: estado, clasificacionPersonas: clasificacion };
}

/**
 * Qué hay que escribir para restaurar.
 * respaldo / actual: { coleccion: { id: datos } }. modo: 'faltan' (solo lo que ya no está) o 'todo' (además vuelve atrás lo que cambió).
 * Nunca borra: lo creado después del respaldo se queda.
 * Devuelve [{ id, nombre, unoAUno, nuevos, cambiados, docs: [[id, datos]], ligar: [[id, { uid, role }]] }] en el orden en que se escribe.
 */
export function planRestaurar(respaldo, actual, { modo = 'faltan', myUid = '', verNotas = false } = {}) {
  const col = separarEstado(respaldo || {});
  const existe = (c, id) => Boolean(actual[c]?.[id] || col[c]?.[id]);
  return COLECCIONES.filter((c) => c.restaura && (!c.soloNotas || verNotas)).map((c) => {
    const docs = []; const ligar = []; let nuevos = 0; let cambiados = 0;
    Object.entries(col[c.id] || {}).forEach(([id, original]) => {
      let d = original;
      const hoy = actual[c.id]?.[id];
      if (hoy && modo !== 'todo') return;
      if (c.id === 'people') {
        // Con cuenta: el rol, la cuenta y la última vez no se tocan. Si ya salió de la iglesia, vuelve como ficha
        // sin cuenta (si entra de nuevo con el código, retoma esta misma ficha).
        if (hoy) d = { ...sin(d, ['uid', 'role', 'lastSeen']), ...solo(hoy, ['uid', 'role', 'lastSeen']) };
        else {
          d = { ...d, uid: '', role: 'colaborador' };
          // Sigue en la iglesia y solo se borró su ficha: las reglas la crean sin cuenta y después se liga, con su rol de hoy.
          const m = actual.members?.[id];
          if (m) ligar.push([id, { uid: id, role: m.role || 'colaborador' }]);
        }
      }
      if (c.id === 'asistencia') {
        if (!existe('people', d.personKey) || !existe('events', d.eventId)) return;
        d = { ...d, por: myUid }; // las reglas piden que quede a nombre de quien la escribe
      }
      if (c.id === 'participations' && !existe('events', d.eventId)) return;
      if (hoy) {
        const comparar = (x) => estable(c.id === 'asistencia' ? sin(x, ['por']) : c.id === 'people' ? sin(x, [...ESTADO, 'tipo']) : x);
        if (comparar(hoy) === comparar(d)) return;
        cambiados += 1;
      } else nuevos += 1;
      docs.push([id, d]);
    });
    return { id: c.id, nombre: c.nombre, unoAUno: Boolean(c.unoAUno), nuevos, cambiados, docs, ligar };
  }).filter((g) => g.docs.length);
}

/** Días desde el último respaldo si ya toca hacer otro (Infinity = nunca se ha hecho); null si está al día. */
export function tocaRespaldar(ultimo, ahora = Date.now()) {
  if (!ultimo) return Infinity;
  const dias = Math.floor((ahora - ultimo) / 86400000);
  return dias >= DIAS_AVISO ? dias : null;
}
