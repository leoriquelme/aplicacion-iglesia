// Día y hora del servicio principal de cada iglesia: churches/{id}.servicio = { dia: 0-6 (0 = domingo), hora: 'HH:MM' }.
// La app crea sola el servicio de la semana con estos datos. Sin elegir, domingo a las 11:45.
import { parseISO, todayISO } from './dates.js';

export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const SERVICIO_POR_DEFECTO = { dia: 0, hora: '11:45' };
const PREFIJO = 'culto-dominical-'; // se conserva aunque el día sea otro: así se llaman los que ya existen
const ES_CULTO = /culto|adoraci[oó]n|servicio/i;

export const servicioValido = (s) => Number.isInteger(s?.dia) && s.dia >= 0 && s.dia <= 6 && /^([01]\d|2[0-3]):[0-5]\d$/.test(s?.hora || '');

/** Servicio de la iglesia. elegido = la iglesia ya lo guardó (no es el valor por defecto). */
export function servicioDe(iglesia) {
  const s = iglesia?.servicio;
  return servicioValido(s) ? { dia: s.dia, hora: s.hora, elegido: true } : { ...SERVICIO_POR_DEFECTO, elegido: false };
}

export const textoServicio = ({ dia, hora }) => `${DIAS[dia]} ${hora}`;

/** Fecha del próximo `dia` de la semana, contando hoy. */
export function proximaFecha(dia, hoy = todayISO()) {
  const d = parseISO(hoy);
  d.setDate(d.getDate() + ((dia - d.getDay() + 7) % 7));
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const hayCulto = (events, fecha) => events.some((e) => e.date === fecha && ES_CULTO.test(e.name || ''));

/** El servicio de esta semana que falta crear, o null. Si ya se creó y alguien lo cambió de fecha, no se repite. */
export function servicioPorCrear(events = [], { dia, hora }, hoy = todayISO()) {
  const fecha = proximaFecha(dia, hoy);
  const id = PREFIJO + fecha;
  if (hayCulto(events, fecha) || events.some((e) => e.id === id)) return null;
  return { id, name: 'Servicio de Adoración', tipo: 'culto', date: fecha, time: hora, notes: '', items: [] };
}

/**
 * Al cambiar el día o la hora: qué hacer con el servicio que la app ya había creado para los próximos días.
 * → { ev, cambios, vacio } o null. vacio = false si ya tiene canciones o notas (no conviene moverlo de día).
 * Solo mira el que sigue en el día y la hora de antes: si alguien se los cambió a mano, se respeta.
 */
export function servicioPorMover(events = [], antes, despues, hoy = todayISO()) {
  const ev = events.find((e) => e.id?.startsWith(PREFIJO) && e.date > hoy && parseISO(e.date).getDay() === antes.dia && e.time === antes.hora);
  if (!ev) return null;
  if (antes.dia === despues.dia) return antes.hora === despues.hora ? null : { ev, cambios: { time: despues.hora }, vacio: true };
  const fecha = proximaFecha(despues.dia, hoy);
  if (hayCulto(events, fecha)) return null;
  return { ev, cambios: { date: fecha, time: despues.hora }, vacio: !ev.items?.length && !ev.notes };
}
