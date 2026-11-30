// Inscripción de los hermanos para servir en un evento y el historial de participación.
import { eventDateTime } from './stats.js';

/** Grupos y roles que se pueden elegir. Cada persona elige uno solo por evento. */
export const GRUPOS = [
  {
    id: 'instrumentos',
    nombre: 'Instrumentos',
    roles: ['Guitarra acústica', 'Guitarra eléctrica', 'Bajo', 'Batería', 'Teclado', 'Piano', 'Percusión', 'Violín'],
  },
  {
    id: 'voces',
    nombre: 'Voces y coros',
    roles: ['Voz principal', 'Segunda voz', 'Coro'],
  },
  {
    id: 'multimedia',
    nombre: 'Multimedia y audio',
    roles: ['Sonido', 'Proyección', 'Transmisión', 'Fotografía y video', 'Luces'],
  },
  // Equipos que cada persona define en su perfil (ej. Bienvenida, Niños).
  { id: 'otros', nombre: 'Otros equipos', roles: [] },
];

export const HISTORIAL_MESES = 3;

export function grupoDe(role) {
  return GRUPOS.find((g) => g.roles.includes(role))?.id || 'otros';
}

/** Id del registro: uno por persona y evento, así nadie queda con dos roles en el mismo servicio. */
export const participationId = (eventId, personKey) => `${eventId}__${personKey}`;

/** Inscritos de un evento, agrupados como GRUPOS. */
export function inscritosPorGrupo(participations, eventId) {
  const mine = participations.filter((p) => p.eventId === eventId);
  return GRUPOS.map((g) => ({
    ...g,
    personas: mine
      .filter((p) => p.group === g.id)
      .sort((a, b) => g.roles.indexOf(a.role) - g.roles.indexOf(b.role) || a.role.localeCompare(b.role, 'es') || a.name.localeCompare(b.name, 'es')),
  }));
}

/**
 * Historial: cuántas veces sirvió cada persona en los últimos 3 meses.
 * Solo cuentan eventos que todavía existen y cuya fecha y hora ya pasaron.
 * Devuelve [{ key, name, count, roles: { rol: veces }, lastDate, items: [{ date, eventName, role }] }].
 */
export function historial(participations, events, now = new Date()) {
  const desde = new Date(now);
  desde.setMonth(desde.getMonth() - HISTORIAL_MESES);
  const byId = new Map(events.map((e) => [e.id, e]));
  const people = new Map();
  for (const p of participations) {
    const ev = byId.get(p.eventId);
    if (!ev) continue;
    const when = eventDateTime(ev);
    if (when > now || when < desde) continue;
    const st = people.get(p.personKey) || { key: p.personKey, name: p.name, count: 0, roles: {}, lastDate: null, items: [] };
    st.count += 1;
    st.roles[p.role] = (st.roles[p.role] || 0) + 1;
    if (!st.lastDate || ev.date > st.lastDate) st.lastDate = ev.date;
    st.items.push({ date: ev.date, eventName: ev.name, role: p.role });
    people.set(p.personKey, st);
  }
  return [...people.values()]
    .map((st) => ({ ...st, items: st.items.sort((a, b) => b.date.localeCompare(a.date)) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'));
}

/** Iniciales para el círculo: primera letra del nombre y del apellido ("Leo Riquelme" → "LR"). */
export function iniciales(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : words[0][1] || '';
  return (first + last).toUpperCase();
}

/** Color estable para cada persona. */
export function colorDe(key = '') {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 55% 45%)`;
}

// Ocho degradados que combinan con el diseño (vitral): cada persona siempre tiene el mismo.
const DEGRADES = [
  ['#5a82ff', '#2d58e6'], ['#2fc2b4', '#0f8f8a'], ['#3fcf8e', '#12925f'], ['#f5b544', '#d4810f'],
  ['#f78a6b', '#d9553a'], ['#f27396', '#c8385f'], ['#a184f5', '#6c4fd6'], ['#4cb4f5', '#1a7fc4'],
];
/** Círculo con iniciales: degradado con luz arriba, elegido por el nombre o la clave. */
export function degradeDe(key = '') {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = DEGRADES[h % DEGRADES.length];
  return `linear-gradient(160deg, ${a}, ${b})`;
}

/**
 * Lista para "Proponer a alguien": quita a los ya inscritos o propuestos, filtra por nombre
 * (sin importar tildes ni mayúsculas) y separa en dos grupos, cada uno en orden alfabético:
 * - sugeridos: ya sirvieron en algún evento o tienen un rol/equipo en sus ajustes.
 * - resto: todos los demás.
 * Cada persona sugerida trae `veces` (cuántas veces sirvió en los eventos cargados).
 */
export function personasParaProponer(people, participations = [], ocupados = [], buscar = '') {
  const sinTilde = (t = '') => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const veces = new Map();
  for (const p of participations) veces.set(p.personKey, (veces.get(p.personKey) || 0) + 1);
  const q = sinTilde(buscar).trim().split(/\s+/).filter(Boolean);
  const libres = people
    .filter((p) => !ocupados.includes(p.key))
    .filter((p) => q.every((w) => sinTilde(p.name).includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map((p) => ({ ...p, veces: veces.get(p.key) || 0 }));
  const sugerido = (p) => p.veces > 0 || (p.teams || []).length > 0;
  return { sugeridos: libres.filter(sugerido), resto: libres.filter((p) => !sugerido(p)) };
}
