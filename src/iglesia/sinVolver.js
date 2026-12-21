// Quiénes vinieron una sola vez y no han vuelto (pantalla Visitas del lobby). Sin Firebase, para poder probarlo.

const activo = (p) => p.estado !== 'inactivo';

/** Recién después de este plazo se da por hecho que alguien "no volvió". */
export const SEMANAS_SIN_VOLVER = 3;

/** Cuántas veces vino cada persona y cuándo fue la última. */
export function vecesPorPersona(asistencia) {
  const m = new Map();
  asistencia.forEach((a) => {
    const x = m.get(a.personKey) || { eventos: new Set(), ultima: '' };
    x.eventos.add(a.eventId);
    if ((a.date || '') > x.ultima) x.ultima = a.date || '';
    m.set(a.personKey, x);
  });
  return m;
}

/** Las visitas que siguen esperando decisión (activas y marcadas como Visita). */
export const esVisita = (p) => activo(p) && p.tipo === 'Visita' && !p.ejemplo;

/** Fecha (AAAA-MM-DD) hasta la cual una única asistencia cuenta como "no volvió". */
export function limiteSinVolver(hoyISO) {
  const [a, m, d] = hoyISO.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d - SEMANAS_SIN_VOLVER * 7)).toISOString().slice(0, 10);
}

/** Vino exactamente una vez y ya pasó el plazo. Sin asistencia registrada no se puede saber: no cuenta. */
export function noVolvio(p, veces, hoyISO) {
  const v = veces.get(p.key);
  return Boolean(v) && v.eventos.size === 1 && v.ultima !== '' && v.ultima <= limiteSinVolver(hoyISO);
}

/**
 * Quienes figuran en Mi iglesia pero vinieron una sola vez. Nunca propone a miembros, a quien usa la app
 * ni a quien sirve en un ministerio: ellos participan aunque su asistencia no esté registrada.
 */
export const deMiIglesiaSinVolver = (people, veces, hoyISO) => people.filter((p) => activo(p) && p.tipo !== 'Visita' && !p.ejemplo
  && p.miembro !== true && !p.uid && !(p.teams || []).length && noVolvio(p, veces, hoyISO));
