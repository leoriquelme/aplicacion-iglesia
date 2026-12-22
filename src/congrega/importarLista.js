// Importar personas desde una planilla cualquiera (Excel .xlsx o CSV), no solo de Planning Center.
// Las columnas se reconocen por su título ("Nombres", "Celular", "Fecha de nac."…) y se pueden corregir en la pantalla.
import { abrirZip } from './fotosMasivas.js';
import { clavesNombre } from './importarPco.js';
import { edadEn, rangoPorEdad } from './sugerencias.js';

const limpio = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Datos que se pueden traer: [id, nombre en pantalla, títulos que se reconocen]. */
export const CAMPOS = [
  ['nombre', 'Nombre', ['nombre', 'nombres', 'nombre completo', 'nombre y apellido', 'nombres y apellidos', 'nombre y apellidos', 'primer nombre', 'persona', 'hermano', 'first name', 'name', 'full name']],
  ['apellido', 'Apellidos', ['apellido', 'apellidos', 'apellido paterno', 'primer apellido', 'last name', 'surname']],
  ['apellido2', 'Segundo apellido', ['apellido materno', 'segundo apellido']],
  ['telefono', 'Celular', ['telefono', 'telefonos', 'celular', 'movil', 'fono', 'numero de telefono', 'telefono celular', 'telefono movil', 'whatsapp', 'phone', 'mobile', 'mobile phone number', 'phone number']],
  ['email', 'Correo', ['correo', 'correo electronico', 'email', 'e mail', 'mail', 'home email']],
  ['fechaNacimiento', 'Fecha de nacimiento', ['fecha de nacimiento', 'fecha nacimiento', 'fecha de nac', 'fecha nac', 'f nacimiento', 'nacimiento', 'cumpleanos', 'birthdate', 'birthday', 'date of birth']],
  ['genero', 'Género', ['genero', 'sexo', 'gender', 'sex']],
  ['estadoCivil', 'Estado civil', ['estado civil', 'marital status']],
  ['direccion', 'Dirección', ['direccion', 'domicilio', 'calle', 'address', 'home address street line 1']],
  ['comuna', 'Comuna', ['comuna', 'ciudad', 'localidad', 'city', 'home address city']],
  ['familia', 'Familia', ['familia', 'grupo familiar', 'hogar', 'nombre de la familia', 'household', 'household name']],
  ['miembro', 'Es miembro', ['miembro', 'es miembro', 'membresia', 'miembro oficial']],
  ['tipo', 'Asistencia habitual', ['asistencia', 'asistencia habitual', 'tipo', 'tipo de asistencia', 'membership']],
  ['teams', 'Ministerios', ['ministerio', 'ministerios', 'equipo', 'equipos', 'servicio', 'area']],
  ['fechaLlegada', 'Fecha de llegada', ['fecha de llegada', 'fecha llegada', 'fecha de ingreso', 'fecha ingreso', 'llegada']],
  ['bautizado', 'Bautizado/a', ['bautizado', 'bautizada', 'bautizado a', 'bautismo']],
];

// ---------- Leer el archivo ----------

/** Texto de un CSV. Excel en Chile guarda con ";" y muchas veces con las tildes en formato de Windows. */
export function textoDe(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

export function filasCsv(texto) {
  const t = String(texto).replace(/^\uFEFF/, '');
  // El separador es el que más se repite en la primera línea.
  const primera = t.split(/\r?\n/).find((l) => l.trim()) || '';
  const sep = [';', ',', '\t'].map((s) => [s, primera.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const filas = []; let fila = []; let campo = ''; let comillas = false;
  const cerrarFila = () => { fila.push(campo.trim()); filas.push(fila); fila = []; campo = ''; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c !== '"') campo += c;
      else if (t[i + 1] === '"') { campo += '"'; i++; } else comillas = false;
    } else if (c === '"' && !campo.trim()) { comillas = true; campo = ''; }
    else if (c === sep) { fila.push(campo.trim()); campo = ''; }
    else if (c === '\n') cerrarFila();
    else if (c !== '\r') campo += c;
  }
  if (campo || fila.length) cerrarFila();
  return filas.filter((f) => f.some(Boolean));
}

const entidades = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const atributo = (tag, n) => new RegExp(`(?:^|\\s)${n}="([^"]*)"`).exec(tag)?.[1];
/** Texto dentro de <t>…</t> (sin las guías fonéticas <rPh>). */
const textoXml = (x) => entidades([...x.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => m[1]).join(''));
const columna = (ref) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** Primera hoja de un .xlsx como filas de texto. Las fechas llegan como número (días desde 1900) y se arreglan en fechaISO. */
export async function filasXlsx(archivo) {
  const partes = await abrirZip(archivo, (r) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/i.test(r));
  const utf = new TextDecoder('utf-8');
  const xml = new Map(partes.map((p) => [p.ruta, utf.decode(p.bytes)]));
  const libro = xml.get('xl/workbook.xml') || '';
  const idHoja = atributo(/<(?:\w+:)?sheet\s[^>]*>/.exec(libro)?.[0] || '', 'r:id');
  const rel = [...(xml.get('xl/_rels/workbook.xml.rels') || '').matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)].map((m) => m[0]).find((r) => idHoja && atributo(r, 'Id') === idHoja);
  const destino = rel ? atributo(rel, 'Target').replace(/^\/?(xl\/)?/, 'xl/') : '';
  const hoja = xml.get(destino) || [...xml].find(([r]) => r.startsWith('xl/worksheets/'))?.[1];
  if (!hoja) throw new Error('No se pudo leer la planilla. Guárdala de nuevo como Excel (.xlsx) o CSV.');
  const de1904 = /date1904="(1|true)"/.test(libro);
  const textos = [...(xml.get('xl/sharedStrings.xml') || '').matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => textoXml(m[1]));
  const filas = [];
  for (const [, contenido] of hoja.matchAll(/<(?:\w+:)?row(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
    const fila = [];
    let sigue = 0;
    for (const m of contenido.matchAll(/<(?:\w+:)?c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const ref = atributo(m[1] || '', 'r');
      const i = ref ? columna(ref) : sigue;
      sigue = i + 1;
      const tipo = atributo(m[1] || '', 't');
      const v = entidades(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(m[2] || '')?.[1] || '');
      let valor = v;
      if (tipo === 's') valor = textos[Number(v)] ?? '';
      else if (tipo === 'inlineStr') valor = textoXml(m[2] || '');
      else if (tipo === 'b') valor = v === '1' ? 'Sí' : 'No';
      else if (tipo === 'e') valor = '';
      else if (/^\d+(\.\d+)?E\+?\d+$/i.test(v)) valor = String(Number(v)); // celulares guardados como 9,12E+8
      else if (de1904 && /^\d{4,5}(\.\d+)?$/.test(v)) valor = String(Number(v) + 1462);
      fila[i] = valor.trim();
    }
    filas.push(Array.from(fila, (x) => x || ''));
  }
  return filas.filter((f) => f.some(Boolean));
}

/** Lee un archivo elegido por la persona → filas de texto. */
export async function leerPlanilla(archivo) {
  const buf = await archivo.arrayBuffer();
  const b = new Uint8Array(buf);
  if (b[0] === 0x50 && b[1] === 0x4b) return filasXlsx({ arrayBuffer: async () => buf });
  if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error('Ese es un Excel antiguo (.xls). Ábrelo y elige Guardar como → Libro de Excel (.xlsx).');
  return filasCsv(textoDe(b));
}

// ---------- Columnas ----------

const campoDe = (titulo) => CAMPOS.find(([, , nombres]) => nombres.includes(limpio(titulo)))?.[0] || '';

/** Busca la fila de títulos (puede haber un encabezado antes) y qué dato trae cada columna. */
export function reconocer(filas) {
  let mejor = { i: 0, n: 0 };
  filas.slice(0, 10).forEach((f, i) => { const n = new Set(f.map(campoDe).filter(Boolean)).size; if (n > mejor.n) mejor = { i, n }; });
  const datos = filas.slice(mejor.i + 1);
  const ancho = Math.max(0, ...filas.slice(mejor.i).map((f) => f.length));
  const titulos = Array.from({ length: ancho }, (_, i) => filas[mejor.i]?.[i] || '');
  const usados = new Set();
  const columnas = titulos.map((t) => { const c = campoDe(t); if (!c || usados.has(c)) return ''; usados.add(c); return c; });
  return { titulos, columnas, datos };
}

// ---------- Valores ----------

/** "14/03/1980", "14-3-80", "1980-03-14" o el número de Excel → "AAAA-MM-DD" ('' si no es una fecha). Siempre día/mes. */
export function fechaISO(x, hoy = new Date()) {
  const s = String(x || '').trim().replace(/[ T]\d{1,2}:\d{2}.*$/, '');
  let y; let m; let d;
  let r = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (r) [y, m, d] = r.slice(1).map(Number);
  else if ((r = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/.exec(s))) {
    [d, m, y] = r.slice(1).map(Number);
    if (r[3].length === 2) y += y + 2000 > hoy.getFullYear() ? 1900 : 2000;
  } else if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    const f = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 864e5);
    [y, m, d] = [f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate()];
  } else return '';
  const f = new Date(Date.UTC(y, m - 1, d));
  if (f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d || y < 1900 || y > hoy.getFullYear()) return '';
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const siNo = (x) => { const s = limpio(x); return ['si', 's', 'x', '1', 'true', 'verdadero', 'yes', 'miembro', 'bautizado', 'bautizada'].includes(s) ? true : ['no', 'n', '0', 'false', 'falso', 'no miembro'].includes(s) ? false : null; };
const GENERO = { f: 'Femenino', femenino: 'Femenino', mujer: 'Femenino', female: 'Femenino', m: 'Masculino', masculino: 'Masculino', hombre: 'Masculino', male: 'Masculino', h: 'Masculino' };
const civil = (x) => { const s = limpio(x); return /^(solter|single)/.test(s) ? 'Soltero/a' : /^(casad|married)/.test(s) ? 'Casado/a' : /^(viud|widow)/.test(s) ? 'Viudo/a' : /^(separad|divorciad|divorced)/.test(s) ? 'Separado/a / Divorciado/a' : /^convivi/.test(s) ? 'Conviviente civil' : ''; };
const TIPO = { activo: 'Activo', activa: 'Activo', regular: 'Regular', ocasional: 'Ocasional', visita: 'Visita' };

/** "Juan Pérez Soto" → nombre y apellidos. Con cuatro o más palabras, los dos últimos son los apellidos. */
export function separarNombre(completo) {
  const s = String(completo || '').trim().replace(/\s+/g, ' ');
  if (s.includes(',')) { const [a, ...n] = s.split(','); return { nombre: n.join(' ').trim(), apellido: a.trim() }; }
  const p = s.split(' ');
  const n = p.length >= 4 ? p.length - 2 : 1;
  return { nombre: p.slice(0, n).join(' '), apellido: p.slice(n).join(' ') };
}

/**
 * Filas de la planilla → personas { fila, persona (visible), ficha (privada), familia, avisos }.
 * Los datos que no se entienden no se inventan: quedan vacíos y con un aviso.
 */
export function armarPersonas(datos, columnas, hoy = new Date()) {
  const col = (c) => columnas.indexOf(c);
  const conApellido = col('apellido') >= 0 || col('apellido2') >= 0;
  const hoyISO = hoy.toISOString().slice(0, 10);
  return datos.map((f, i) => {
    const v = (c) => (col(c) >= 0 ? String(f[col(c)] || '').trim() : '');
    const avisos = [];
    const entender = (c, valor, que) => { if (v(c) && (valor === '' || valor == null)) avisos.push(`${que}: no se entendió “${v(c)}”`); return valor; };
    const n = conApellido ? { nombre: v('nombre'), apellido: [v('apellido'), v('apellido2')].filter(Boolean).join(' ') } : separarNombre(v('nombre'));
    const persona = { name: `${n.nombre} ${n.apellido}`.trim().slice(0, 60), nombre: n.nombre.slice(0, 60), apellido: n.apellido.slice(0, 60) };
    const nac = entender('fechaNacimiento', fechaISO(v('fechaNacimiento'), hoy), 'Fecha de nacimiento');
    if (nac) {
      persona.birthday = nac.slice(5);
      persona.rangoEdad = rangoPorEdad(edadEn(nac, hoyISO));
      persona.esNino = ['Bebé', 'Niño'].includes(persona.rangoEdad);
    }
    const miembro = entender('miembro', siNo(v('miembro')), 'Es miembro');
    if (miembro != null) persona.miembro = miembro;
    const tipo = entender('tipo', TIPO[limpio(v('tipo'))] || '', 'Asistencia habitual');
    if (tipo) persona.tipo = tipo;
    const teams = v('teams').split(/[;,/]/).map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 12);
    if (teams.length) persona.teams = teams;
    const bautizado = entender('bautizado', siNo(v('bautizado')), 'Bautizado/a');
    const correo = v('email').toLowerCase();
    const ficha = {
      telefono: v('telefono').slice(0, 60),
      email: entender('email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) ? correo.slice(0, 120) : '', 'Correo'),
      fechaNacimiento: nac,
      genero: entender('genero', GENERO[limpio(v('genero'))] || '', 'Género'),
      estadoCivil: entender('estadoCivil', civil(v('estadoCivil')), 'Estado civil'),
      direccion: v('direccion').slice(0, 120), comuna: v('comuna').slice(0, 120),
      fechaLlegada: entender('fechaLlegada', fechaISO(v('fechaLlegada'), hoy), 'Fecha de llegada'),
      ...(bautizado != null ? { bautizado } : {}),
    };
    Object.keys(ficha).forEach((k) => { if (ficha[k] === '') delete ficha[k]; });
    return { fila: i, persona, ficha, familia: v('familia').replace(/^familia\s+(?=\S)/i, '').slice(0, 60), avisos };
  });
}

// ---------- Repetidas ----------

const digitos = (s) => String(s || '').split(/[,;/]/).map((x) => x.replace(/\D/g, '').slice(-8)).filter((x) => x.length === 8);

/** ¿Son dos personas distintas aunque se llamen parecido? (otro segundo apellido u otra fecha de nacimiento) */
function seContradicen(a, fa, b, fb) {
  if (fa.fechaNacimiento && fb.fechaNacimiento && fa.fechaNacimiento !== fb.fechaNacimiento) return true;
  const [x, y] = [a, b].map((p) => limpio(p.apellido).split(' ').filter(Boolean));
  return x.length > 1 && y.length > 1 && x[1] !== y[1];
}
const mismoContacto = (a, b) => (a.email && a.email === String(b.email || '').trim().toLowerCase()) || digitos(a.telefono).some((t) => digitos(b.telefono).includes(t));

/**
 * Decide qué pasa con cada fila: 'nueva' · 'existe' (key: se completan sus datos vacíos) · 'repetida' (ya está más arriba
 * en la planilla) · 'dudosa' (calza con varias personas) · 'sinNombre'.
 * Se compara el nombre y el primer apellido. El celular o el correo solo desempatan: en una familia se comparten.
 */
export function clasificar(filas, people, fichas = new Map()) {
  const indice = new Map();
  const sumar = (x) => clavesNombre(x.p).forEach((k) => { if (!indice.has(k)) indice.set(k, []); indice.get(k).push(x); });
  people.forEach((p) => sumar({ key: p.key, p, f: fichas.get(p.key) || {} }));
  return filas.map((x) => {
    if (!limpio(x.persona.name)) return { ...x, que: 'sinNombre' };
    let c = [...new Set([...clavesNombre(x.persona)].flatMap((k) => indice.get(k) || []))].filter((o) => !seContradicen(x.persona, x.ficha, o.p, o.f));
    if (c.length > 1) { const iguales = c.filter((o) => mismoContacto(x.ficha, o.f)); if (iguales.length === 1) c = iguales; }
    if (c.length > 1) return { ...x, que: 'dudosa' };
    if (c.length === 1) return c[0].key ? { ...x, que: 'existe', key: c[0].key } : { ...x, que: 'repetida' };
    sumar({ key: '', p: x.persona, f: x.ficha });
    return { ...x, que: 'nueva' };
  });
}

const vacio = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
/** Solo lo que a la persona le falta: nunca se cambia un dato que ya tenía. */
export const completar = (tiene = {}, trae = {}) => Object.fromEntries(Object.entries(trae).filter(([k, v]) => !vacio(v) && vacio(tiene[k])));

/** Planilla de ejemplo (con ";" y marca de tildes, para que Excel en español la abra bien). */
export const PLANTILLA = '\uFEFF' + [
  ['Nombres', 'Apellidos', 'Celular', 'Correo', 'Fecha de nacimiento', 'Género', 'Estado civil', 'Dirección', 'Comuna', 'Familia', 'Miembro', 'Asistencia habitual', 'Ministerios'],
  ['Ana María', 'Pérez Soto', '9 1111 2222', 'ana@ejemplo.cl', '14/03/1980', 'Femenino', 'Casada', 'Los Aromos 123', 'Maipú', 'Rojas Pérez', 'Sí', 'Regular', 'Adoración'],
  ['Tomás', 'Rojas Pérez', '', '', '27/05/2016', 'Masculino', '', 'Los Aromos 123', 'Maipú', 'Rojas Pérez', 'No', 'Regular', ''],
].map((f) => f.join(';')).join('\r\n') + '\r\n';
