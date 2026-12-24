// Un solo buscador (página /buscar): personas, canciones y eventos juntos.
// Cada quien encuentra solo lo que ya puede ver en las demás pantallas:
//   personas  → Pastor, Administrador y Coordinador de asistencia: las de Mi iglesia; los demás: las de Hermanos (Directorio.jsx).
//   eventos   → los de Adora (próximos y últimos 3 meses); el Coordinador de asistencia, además, los anteriores.
import { limpio, lineaQueCoincide } from './buscar.js';
import { fechaCorta, formatLong, parseISO, sortEvents, todayISO } from './dates.js';
import { esFuturo, pasadosVisibles } from './limitesEventos.js';
import { etiquetaTipo, tipoEvento } from '../congrega/eventos.js';

export const MINIMO = 2; // letras escritas antes de buscar
const MINIMO_LETRA = 3; // con menos, casi todas las letras de canciones coinciden
const EN_LETRA = 5;

/**
 * Qué tan bien coincide lo buscado: 0 es lo mejor, null es que no coincide. Ignora tildes, mayúsculas y signos.
 * `extra`: otros datos por los que también se puede encontrar (familia, autor, fecha…).
 */
export function puntaje(buscado, nombre, extra = '') {
  const q = limpio(buscado);
  const n = limpio(nombre || '');
  if (!q) return null;
  if (n.startsWith(q)) return 0;
  if (` ${n}`.includes(` ${q}`)) return 1;
  const partes = q.split(' ');
  const empiezan = (texto) => partes.every((x) => ` ${texto}`.includes(` ${x}`));
  if (empiezan(n)) return 2; // "perez gracia" encuentra a Gracia Pérez
  if (n.includes(q)) return 3;
  return empiezan(`${n} ${limpio(extra)}`) ? 4 : null;
}

const nombreDe = (p) => [p.nombre, p.apellido].filter(Boolean).join(' ') || p.name || 'Sin nombre';

/** Las personas que quien busca puede ver, con su estado y tipo si le corresponde saberlos. */
export function personasVisibles(people, { verPersonas, verPrivado, estados = new Map(), tipos = new Map(), inactivos = new Set(), directorio = new Map() }) {
  return people.filter((p) => !p.ejemplo).flatMap((p) => {
    if (!verPersonas) return p.uid || directorio.has(p.key) ? [{ ...p, inactivo: false, visita: false }] : [];
    const inactivo = verPrivado ? (estados.get(p.key) || p).estado === 'inactivo' : inactivos.has(p.key);
    if (inactivo && !verPrivado) return [];
    return [{ ...p, inactivo, visita: (tipos.get(p.key) || p).tipo === 'Visita' }];
  });
}

export function buscarPersonas(personas, q, { familias = new Map(), verPersonas, myUid } = {}) {
  return personas.flatMap((p) => {
    const nombre = nombreDe(p);
    const familia = (p.familiaId && familias.get(p.familiaId)?.name) || '';
    const puntos = puntaje(q, nombre, `${p.apodo || ''} familia ${familia} ${(p.teams || []).join(' ')}`);
    if (puntos === null) return [];
    const to = verPersonas ? `/congrega/personas/${p.key}` : p.key === myUid ? '/congrega/perfil' : `/congrega/directorio?q=${encodeURIComponent(nombre)}`;
    return [{ clase: 'persona', id: p.key, titulo: nombre, detalle: familia && `Familia ${familia}`, etiqueta: p.inactivo ? 'Inactivo' : p.visita ? 'Visita' : 'Persona', to, puntos, persona: p }];
  }).sort((a, b) => Boolean(a.persona.inactivo) - Boolean(b.persona.inactivo) || a.puntos - b.puntos || a.titulo.localeCompare(b.titulo, 'es'));
}

export function buscarCanciones(songs, q) {
  const enLetra = limpio(q).length >= MINIMO_LETRA;
  return songs.flatMap((s) => {
    const base = { clase: 'cancion', id: s.id, titulo: s.title || '', etiqueta: 'Canción', to: `/canciones/${s.id}`, song: s };
    const puntos = puntaje(q, s.title, s.author);
    if (puntos !== null) return [{ ...base, detalle: s.author || '', puntos }];
    const linea = enLetra && lineaQueCoincide(s.content, q);
    return linea ? [{ ...base, detalle: `“${linea}”`, puntos: EN_LETRA }] : [];
  }).sort((a, b) => a.puntos - b.puntos || a.titulo.localeCompare(b.titulo, 'es', { numeric: true }));
}

/** Primero los próximos (el más cercano arriba) y después los pasados (el más reciente arriba). */
export function buscarEventos(events, q, { asisAdmin = false, ahora = new Date() } = {}) {
  const hoy = todayISO(ahora);
  const deAdora = new Set(pasadosVisibles(events, ahora).map((e) => e.id));
  const futuros = sortEvents(events.filter((e) => esFuturo(e, hoy)));
  const pasados = sortEvents(events.filter((e) => e.date && e.date < hoy && (asisAdmin || deAdora.has(e.id))), -1);
  return [...futuros, ...pasados].flatMap((e) => {
    const d = parseISO(e.date);
    const puntos = puntaje(q, e.name, `${etiquetaTipo(tipoEvento(e))} ${formatLong(e.date)} ${fechaCorta(e.date)} ${d.getDate()}/${d.getMonth() + 1}`);
    if (puntos === null) return [];
    const enAdora = e.date >= hoy || deAdora.has(e.id);
    return [{ clase: 'evento', id: e.id, titulo: e.name || 'Evento', detalle: [formatLong(e.date), e.time].filter(Boolean).join(' · '), etiqueta: 'Evento', to: enAdora ? `/eventos/${e.id}` : `/asistencia/eventos/${e.id}`, puntos }];
  });
}

/** Ordena los grupos: primero el que tiene la mejor coincidencia. Los vacíos no van. */
export function ordenarGrupos(grupos) {
  const mejor = (g) => Math.min(...g.filas.map((f) => f.puntos));
  return grupos.filter((g) => g.filas.length).sort((a, b) => mejor(a) - mejor(b));
}
