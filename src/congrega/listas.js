// Listas de personas (como en Planning Center People) y correos a una lista.
// Una lista es "auto" (se arma sola con filtros) o "manual" (se eligen las personas a mano).
// En las dos se puede sumar (incluir) o sacar (excluir) personas a mano.
// Los correos salen desde el Gmail de quien envía, con todos en copia oculta (CCO): la app no envía nada sola.

export const SEMANAS = [4, 8, 12, 26, 52];
export const GENEROS = ['Femenino', 'Masculino'];

/** Filtros por defecto de una lista automática. */
export const FILTROS_BASE = { estado: 'activos', miembro: '', asistencia: '', semanas: 8, habitual: [], edades: [], generos: [], ministerios: [], soloContacto: false };

const lista = (x) => (Array.isArray(x) ? x : []);
const fechaHace = (semanas, hoy) => {
  const d = new Date(hoy); d.setDate(d.getDate() - semanas * 7);
  return d.toISOString().slice(0, 10);
};

/** Última fecha (AAAA-MM-DD) en que vino cada persona. asistencia: iterable de { personKey, date }. */
export function ultimaAsistencia(asistencia) {
  const m = new Map();
  for (const a of asistencia || []) {
    if (!a?.personKey || !a.date) continue;
    if (!m.has(a.personKey) || m.get(a.personKey) < a.date) m.set(a.personKey, a.date);
  }
  return m;
}

/** ¿La persona cumple los filtros? ctx = { ficha, ultima, hoy } */
export function cumple(p, filtros, { ficha = {}, ultima = '', hoy = new Date() } = {}) {
  const f = { ...FILTROS_BASE, ...(filtros || {}) };
  const inactivo = p.estado === 'inactivo';
  if (f.estado === 'activos' && inactivo) return false;
  if (f.estado === 'inactivos' && !inactivo) return false;
  // Las visitas de una sola vez no son parte de Mi iglesia: solo entran si se piden con "Asistencia habitual: Visita".
  const habitual = lista(f.habitual);
  if (p.tipo === 'Visita' && !habitual.includes('Visita')) return false;
  if (habitual.length && !habitual.includes(p.tipo || '')) return false;
  if (f.miembro === 'si' && p.miembro !== true) return false;
  if (f.miembro === 'no' && p.miembro === true) return false;
  if (f.asistencia) {
    const desde = fechaHace(Number(f.semanas) || 8, hoy);
    const vino = Boolean(ultima) && ultima >= desde;
    if (f.asistencia === 'vino' && !vino) return false;
    if (f.asistencia === 'novino' && vino) return false;
  }
  const edades = lista(f.edades);
  if (edades.length && !edades.includes(p.rangoEdad || '')) return false;
  const generos = lista(f.generos);
  if (generos.length && !generos.includes(ficha.genero || '')) return false;
  const ministerios = lista(f.ministerios);
  if (ministerios.length && !lista(p.teams).some((t) => ministerios.includes(t))) return false;
  if (f.soloContacto && p.familiaId && p.rolFamilia !== 'Contacto principal') return false;
  return true;
}

/**
 * Personas de una lista.
 * datos = { people, fichas: Map, asistencia: iterable, hoy }
 */
export function personasDe(l, { people = [], fichas = new Map(), asistencia = [], hoy = new Date() } = {}) {
  if (!l) return [];
  const incluir = new Set(lista(l.incluir));
  const excluir = new Set(lista(l.excluir));
  let base;
  if (l.tipo === 'auto') {
    const ultimas = ultimaAsistencia(asistencia);
    base = people.filter((p) => cumple(p, l.filtros, { ficha: fichas.get(p.key) || {}, ultima: ultimas.get(p.key) || '', hoy }));
  } else base = [];
  const keys = new Set(base.map((p) => p.key));
  incluir.forEach((k) => keys.add(k));
  excluir.forEach((k) => keys.delete(k));
  return people.filter((p) => keys.has(p.key));
}

export const correoValido = (e) => /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(String(e || '').trim());

/**
 * A quién le llega: correo de la ficha (o, si no tiene, el de su cuenta de Google).
 * Quien pidió no recibir correos queda fuera. Correos repetidos (p. ej. una familia que comparte uno) van una sola vez.
 */
export function destinatarios(personas, fichas = new Map(), cuentas = new Map()) {
  const reciben = []; const sinCorreo = []; const noQuieren = []; const vistos = new Set();
  for (const p of personas) {
    const f = fichas.get(p.key) || {};
    if (f.noCorreos === true) { noQuieren.push(p); continue; }
    const email = [f.email, cuentas.get(p.key)?.email].map((x) => String(x || '').trim()).find(correoValido);
    if (!email) { sinCorreo.push(p); continue; }
    const k = email.toLowerCase();
    if (vistos.has(k)) continue;
    vistos.add(k); reciben.push({ p, email });
  }
  return { reciben, sinCorreo, noQuieren };
}

/** Parte los correos en grupos para que el enlace de Gmail no sea demasiado largo (y nunca más de 90 por correo). */
export function enGrupos(emails, { maxLargo = 5000, maxPorGrupo = 90 } = {}) {
  const grupos = []; let actual = []; let largo = 0;
  for (const e of emails) {
    const l = encodeURIComponent(e).length + 1;
    if (actual.length && (largo + l > maxLargo || actual.length >= maxPorGrupo)) { grupos.push(actual); actual = []; largo = 0; }
    actual.push(e); largo += l;
  }
  if (actual.length) grupos.push(actual);
  return grupos;
}

/** Enlace que abre Gmail con el correo listo, todos en copia oculta. */
export function enlaceGmail({ para = '', cco = [], asunto = '', mensaje = '' }) {
  const q = new URLSearchParams({ view: 'cm', fs: '1' });
  if (para) q.set('to', para);
  if (cco.length) q.set('bcc', cco.join(','));
  if (asunto) q.set('su', asunto);
  if (mensaje) q.set('body', mensaje);
  return `https://mail.google.com/mail/?${q.toString()}`;
}

/** Lo mismo para cualquier otra app de correo (mailto). */
export function enlaceMailto({ para = '', cco = [], asunto = '', mensaje = '' }) {
  const partes = [];
  if (cco.length) partes.push(`bcc=${cco.map(encodeURIComponent).join(',')}`);
  if (asunto) partes.push(`subject=${encodeURIComponent(asunto)}`);
  if (mensaje) partes.push(`body=${encodeURIComponent(mensaje)}`);
  return `mailto:${encodeURIComponent(para)}${partes.length ? `?${partes.join('&')}` : ''}`;
}

/** Resumen corto de los filtros (chips en la lista). */
export function resumenFiltros(f0) {
  const f = { ...FILTROS_BASE, ...(f0 || {}) };
  const r = [];
  if (f.estado === 'inactivos') r.push('Inactivos'); else if (f.estado === 'todos') r.push('Activos e inactivos');
  if (f.miembro === 'si') r.push('Miembros'); else if (f.miembro === 'no') r.push('No miembros');
  if (f.asistencia === 'vino') r.push(`Vinieron · ${f.semanas} sem.`);
  if (f.asistencia === 'novino') r.push(`No vienen hace ${f.semanas} sem.`);
  if (lista(f.habitual).length) r.push(`Asistencia: ${f.habitual.map((t) => (t === 'Activo' ? 'Viene siempre' : t)).join(', ')}`);
  if (lista(f.edades).length) r.push(`Edad: ${f.edades.join(', ')}`);
  if (lista(f.generos).length) r.push(f.generos.map((g) => (g === 'Femenino' ? 'Mujeres' : 'Hombres')).join(', '));
  if (lista(f.ministerios).length) r.push(f.ministerios.join(', '));
  if (f.soloContacto) r.push('Uno por familia');
  return r;
}

/** Deja la lista lista para guardar (mismos campos que aceptan las reglas). */
export function limpiarLista(l, uid) {
  const f = { ...FILTROS_BASE, ...(l.filtros || {}) };
  const corta = (a, n = 20) => lista(a).map((x) => String(x).slice(0, 40)).slice(0, n);
  return {
    nombre: String(l.nombre || '').trim().slice(0, 60) || 'Lista sin nombre',
    tipo: l.tipo === 'auto' ? 'auto' : 'manual',
    filtros: {
      estado: ['activos', 'inactivos', 'todos'].includes(f.estado) ? f.estado : 'activos',
      miembro: ['', 'si', 'no'].includes(f.miembro) ? f.miembro : '',
      asistencia: ['', 'vino', 'novino'].includes(f.asistencia) ? f.asistencia : '',
      semanas: SEMANAS.includes(Number(f.semanas)) ? Number(f.semanas) : 8,
      habitual: corta(f.habitual), edades: corta(f.edades), generos: corta(f.generos), ministerios: corta(f.ministerios),
      soloContacto: f.soloContacto === true,
    },
    incluir: [...new Set(lista(l.incluir).map(String))].slice(0, 800),
    excluir: [...new Set(lista(l.excluir).map(String))].slice(0, 800),
    por: uid || '',
    at: Date.now(),
  };
}
