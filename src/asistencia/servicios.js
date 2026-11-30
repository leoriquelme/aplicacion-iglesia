// Servicios del día para la app Asistencia: se muestran como botones (máximo 2 por día).
import { sortEvents } from '../lib/dates.js';

export const MAX_SERVICIOS_DIA = 2;

/** Los servicios de `fecha` ordenados por hora, como máximo MAX_SERVICIOS_DIA. */
export function serviciosDelDia(events = [], fecha) {
  return sortEvents(events.filter((e) => e && e.date === fecha), 1).slice(0, MAX_SERVICIOS_DIA);
}
