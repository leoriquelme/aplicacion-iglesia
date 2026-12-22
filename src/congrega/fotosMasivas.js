// Importar fotos de varias personas a la vez (carpeta, varias fotos o un .zip).
// Cada foto se empareja con una persona por el NOMBRE DEL ARCHIVO, p. ej. "Juan Pérez.jpg".
// Las tildes, mayúsculas, guiones y guiones bajos no importan. También sirve el número de
// Planning Center ("12345678.jpg" o "Danilo_Reyes__12345678.jpg", como los exporta PCO).

const EXT_IMAGEN = /\.(jpe?g|png|webp|gif|heic|heif|bmp)$/i;

export const esImagen = (nombre) => EXT_IMAGEN.test(nombre || '');

/** Archivos que no son fotos de verdad (los que agrega el Mac o Windows a las carpetas y zips). */
export function ignorar(ruta) {
  const partes = String(ruta || '').split('/');
  const base = partes[partes.length - 1];
  return !base || base.startsWith('.') || partes.includes('__MACOSX') || /^thumbs\.db$/i.test(base);
}

/** Texto comparable: sin tildes, en minúsculas, solo letras y números separados por un espacio. */
export function normalizar(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

/** "fotos/Juan_Pérez-Soto (1).JPG" → "juan perez soto". Se quitan carpeta, extensión y números entre paréntesis. */
export function nombreDeArchivo(ruta) {
  const base = String(ruta || '').split(/[/\\]/).pop();
  const sinExt = base.replace(/\.[^.]+$/, '');
  return normalizar(sinExt.replace(/\(\d+\)/g, ' '));
}

const palabras = (s) => normalizar(s).split(' ').filter(Boolean);

/** Formas de nombrar a una persona: nombre completo, nombre de cuenta y apodo + apellido. */
function nombresDe(p) {
  const completo = [p.nombre, p.apellido].filter(Boolean).join(' ');
  return [...new Set([completo, p.name, p.apodo && p.apellido ? `${p.apodo} ${p.apellido}` : ''].map(normalizar).filter(Boolean))];
}

const contiene = (grande, chica) => chica.length > 0 && chica.every((w) => grande.includes(w));

/**
 * Busca a la persona de una foto.
 * 1) El número de Planning Center (pco-<número>).
 * 2) El nombre completo exacto.
 * 3) Todas las palabras del archivo están en el nombre de la persona ("Juan Pérez" → "Juan Carlos Pérez Soto").
 * 4) Todas las palabras del nombre están en el archivo ("Juan Pérez 2024" → "Juan Pérez").
 * Si en un paso hay más de una persona posible, no se adivina: se devuelven como candidatas.
 * Devuelve { key, candidatos: [keys] }.
 */
export function buscarPersona(ruta, people) {
  // Formato de Planning Center: "Danilo_Reyes__199584533.jpg" → primero el número, si no, el nombre.
  const base = String(ruta || '').split(/[/\\]/).pop().replace(/\.[^.]+$/, '');
  const pco = /^(.*?)[\s_-]*(\d{5,})$/.exec(base);
  if (pco && pco[1]) {
    const p = people.find((x) => x.key === `pco-${pco[2]}`);
    if (p) return { key: p.key, candidatos: [] };
    return buscarPersona(pco[1], people);
  }
  const n = nombreDeArchivo(ruta);
  if (!n) return { key: null, candidatos: [] };
  if (/^\d{3,}$/.test(n)) {
    const p = people.find((x) => x.key === `pco-${n}`);
    return { key: p ? p.key : null, candidatos: [] };
  }
  const w = n.split(' ');
  const pasos = [
    (p) => nombresDe(p).includes(n),
    (p) => w.length >= 2 && nombresDe(p).some((x) => contiene(x.split(' '), w)),
    (p) => nombresDe(p).some((x) => x.split(' ').length >= 2 && contiene(w, x.split(' '))),
  ];
  for (const paso of pasos) {
    const hallados = people.filter(paso);
    if (hallados.length === 1) return { key: hallados[0].key, candidatos: [] };
    if (hallados.length > 1) return { key: null, candidatos: hallados.map((p) => p.key) };
  }
  // Solo el nombre de pila o solo el apellido: se ofrecen como candidatas, no se elige solo.
  const sueltas = people.filter((p) => nombresDe(p).some((x) => contiene(x.split(' '), w)));
  return { key: null, candidatos: sueltas.slice(0, 8).map((p) => p.key) };
}

/**
 * Empareja todas las fotos. Si dos fotos caen en la misma persona, ninguna se asigna sola
 * (se marcan como "repetida" para elegir a mano).
 * archivos: [{ id, ruta }] → [{ id, ruta, key, candidatos, repetida }]
 */
export function emparejarFotos(archivos, people) {
  const res = archivos.map((a) => ({ ...a, ...buscarPersona(a.ruta, people), repetida: false }));
  const cuenta = new Map();
  res.forEach((r) => r.key && cuenta.set(r.key, (cuenta.get(r.key) || 0) + 1));
  return res.map((r) => (r.key && cuenta.get(r.key) > 1 ? { ...r, candidatos: [r.key], key: null, repetida: true } : r));
}

// ---------- Leer un .zip sin librerías (el navegador ya trae el descompresor) ----------

const u16 = (v, i) => v.getUint16(i, true);
const u32 = (v, i) => v.getUint32(i, true);

async function inflar(datos) {
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([datos]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Lee las imágenes de un .zip. Devuelve [{ ruta, blob }]. */
export async function leerZip(archivo) {
  const salida = await abrirZip(archivo, (ruta) => !ignorar(ruta) && esImagen(ruta));
  return salida.map(({ ruta, bytes }) => ({ ruta, blob: new Blob([bytes], { type: tipoDe(ruta) }) }));
}

/**
 * Abre un .zip (o un .xlsx, que por dentro es un .zip) y devuelve [{ ruta, bytes }] de los archivos que `quiere(ruta)`.
 * Acepta archivos guardados sin comprimir o comprimidos con "deflate" (lo normal en Windows, Mac y celulares).
 */
export async function abrirZip(archivo, quiere) {
  const buf = await archivo.arrayBuffer();
  const v = new DataView(buf);
  // Fin del directorio central: firma 0x06054b50, a lo más 64 KB antes del final (comentario).
  let fin = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (u32(v, i) === 0x06054b50) { fin = i; break; }
  }
  if (fin < 0) throw new Error('El archivo no parece un .zip válido.');
  const total = u16(v, fin + 10);
  let p = u32(v, fin + 16);
  const salida = [];
  const texto = new TextDecoder('utf-8');
  for (let k = 0; k < total; k++) {
    if (u32(v, p) !== 0x02014b50) throw new Error('El .zip está dañado.');
    const metodo = u16(v, p + 10);
    const comprimido = u32(v, p + 20);
    const largoNombre = u16(v, p + 28);
    const largoExtra = u16(v, p + 30);
    const largoComentario = u16(v, p + 32);
    const local = u32(v, p + 42);
    const ruta = texto.decode(new Uint8Array(buf, p + 46, largoNombre));
    p += 46 + largoNombre + largoExtra + largoComentario;
    if (ruta.endsWith('/') || !quiere(ruta)) continue;
    const inicio = local + 30 + u16(v, local + 26) + u16(v, local + 28);
    const datos = new Uint8Array(buf, inicio, comprimido);
    let bytes;
    if (metodo === 0) bytes = datos.slice();
    else if (metodo === 8) bytes = await inflar(datos);
    else continue;
    salida.push({ ruta, bytes });
  }
  return salida;
}

function tipoDe(ruta) {
  const e = ruta.split('.').pop().toLowerCase();
  return { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', heif: 'image/heif', bmp: 'image/bmp' }[e] || '';
}
