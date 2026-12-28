// Límites de eventos por iglesia (pedido de Leonardo, 19-nov-2026).
import { parseISO, todayISO } from './dates.js';

export const MAX_FUTUROS = 10;      // eventos próximos como máximo
export const MESES_PASADOS = 3;     // los pasados se ven hasta 3 meses atrás
export const HORAS_EDITAR = 72;     // un evento pasado se edita hasta 3 días después

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const esFuturo = (e, hoy = todayISO()) => Boolean(e.date) && e.date >= hoy;

/** ¿Ya empezó? (su fecha y hora ya pasaron; sin hora, cuenta desde el día siguiente) */
export function yaEmpezo(e, ahora = new Date()) {
  const hoy = iso(ahora);
  if (!e?.date || e.date > hoy) return false;
  if (e.date < hoy) return true;
  const hora = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  return Boolean(e.time) && e.time.padStart(5, '0') <= hora;
}

/** Próximos de Adora: los que se borraron de Adora pero guardan asistencia no cuentan. */
export const proximosDeAdora = (events, hoy = todayISO()) => events.filter((e) => !e.soloAsistencia && esFuturo(e, hoy));

/** Fecha límite (ISO) para mostrar eventos pasados: hoy menos 3 meses. */
export function limitePasados(ahora = new Date()) {
  return iso(new Date(ahora.getFullYear(), ahora.getMonth() - MESES_PASADOS, ahora.getDate()));
}

/** Eventos pasados que todavía se muestran (últimos 3 meses). */
export const pasadosVisibles = (events, ahora = new Date()) => {
  const hoy = iso(ahora), desde = limitePasados(ahora);
  return events.filter((e) => !e.soloAsistencia && e.date < hoy && e.date >= desde); // los de solo asistencia son de Congrega
};

/** ¿Se puede editar? Los próximos sí; los pasados solo hasta 72 h después de su fecha y hora. */
export function sePuedeEditar(e, ahora = new Date()) {
  if (!e?.date) return true;
  if (esFuturo(e, iso(ahora))) return true;
  const [h, m] = (e.time || '23:59').split(':').map(Number);
  const inicio = parseISO(e.date);
  inicio.setHours(h || 0, m || 0);
  return ahora - inicio < HORAS_EDITAR * 3600000;
}

/** ¿Se puede agregar otro evento próximo? (excluye el que se está editando) */
export const cabeOtroFuturo = (events, exceptId, hoy = todayISO()) =>
  proximosDeAdora(events, hoy).filter((e) => e.id !== exceptId).length < MAX_FUTUROS;
