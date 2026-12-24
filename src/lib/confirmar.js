// "¿Vienes el domingo?": cada hermano confirma con un toque si va al próximo servicio y a cuántos trae.
// churches/{c}/confirmaciones/{evento__uid} = { eventId, uid, date, va, adultos, ninos, at }
// adultos y ninos: los que trae, sin contarse a sí mismo. date: la fecha del servicio al responder; si después
// lo cambian de día, esa respuesta ya no cuenta y se vuelve a preguntar.
import { parseISO, sortEvents, todayISO } from './dates.js';
import { tipoEvento } from '../congrega/eventos.js';

export const MAX_TRAE = 15;
export const confirmacionId = (eventId, uid) => `${eventId}__${uid}`;

/** El próximo Servicio de Adoración que todavía no empieza, o null. */
export function servicioPorConfirmar(events = [], ahora = new Date()) {
  const hoy = todayISO(ahora);
  const hora = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  return sortEvents(events.filter((e) => e.date && tipoEvento(e) === 'culto'
    && (e.date > hoy || (e.date === hoy && (!e.time || e.time > hora)))))[0] || null;
}

/** "27 de diciembre" */
export const diaYMes = (fecha) => parseISO(fecha).toLocaleDateString('es', { day: 'numeric', month: 'long' });

/** "hoy", "mañana", "el domingo" o "el domingo 3 de enero" (si falta una semana o más). */
export function cuandoEs(fecha, ahora = new Date()) {
  const d = parseISO(fecha);
  const dias = Math.round((d - parseISO(todayISO(ahora))) / 86400000);
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  const dia = d.toLocaleDateString('es', { weekday: 'long' });
  return dias < 7 ? `el ${dia}` : `el ${dia} ${diaYMes(fecha)}`;
}

const entre = (n) => Math.min(MAX_TRAE, Math.max(0, Math.trunc(Number(n)) || 0));

/** Lo que se guarda (lo mismo que piden las reglas). Quien no va no trae a nadie. */
export function respuesta(event, uid, { va, adultos = 0, ninos = 0 }, at = Date.now()) {
  return { eventId: event.id, uid, date: event.date, va: Boolean(va), adultos: va ? entre(adultos) : 0, ninos: va ? entre(ninos) : 0, at };
}

/** Cuántos van en total (cada uno más los que trae) y cuántos de ellos son niños. */
export function totales(lista = []) {
  return lista.filter((r) => r.va).reduce((t, r) => ({
    personas: t.personas + 1 + entre(r.adultos) + entre(r.ninos), ninos: t.ninos + entre(r.ninos),
  }), { personas: 0, ninos: 0 });
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const textoTrae = ({ adultos = 0, ninos = 0 }) => [adultos && plural(adultos, 'adulto', 'adultos'), ninos && plural(ninos, 'niño', 'niños')].filter(Boolean).join(' y ');
export const textoTotales = ({ personas, ninos }) => (personas
  ? `${plural(personas, 'confirmado', 'confirmados')}${ninos ? ` · ${plural(ninos, 'es niño', 'son niños')}` : ''}`
  : 'Todavía nadie confirma. Sé el primero.');
