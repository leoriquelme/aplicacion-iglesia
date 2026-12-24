// Tipos de evento de asistencia: Servicio de Adoración, Servicio de Oración, Jóvenes, etc.
// El tipo se guarda en events/{id}.tipo. Los eventos antiguos (o creados en Adora) no lo tienen:
// se deduce del nombre, así las estadísticas por tipo incluyen todo el historial.
export const TIPOS_EVENTO = [
  { k: 'culto', l: 'Servicio de Adoración', nombre: 'Servicio de Adoración' },
  { k: 'oracion', l: 'Servicio de Oración', nombre: 'Servicio de Oración' },
  { k: 'jovenes', l: 'Jóvenes', nombre: 'Actividad de jóvenes' },
  { k: 'escuela', l: 'Escuela dominical', nombre: 'Escuela dominical' },
  { k: 'otro', l: 'Otro', nombre: '' },
];
const POR_CLAVE = new Map(TIPOS_EVENTO.map((t) => [t.k, t]));

const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Tipo del evento: el guardado o el que se deduce del nombre. */
export function tipoEvento(ev) {
  if (ev?.tipo && POR_CLAVE.has(ev.tipo)) return ev.tipo;
  const n = sinTildes(ev?.name);
  if (/(^|[^a-z])(oracion|ayuno|vigilia)/.test(n)) return 'oracion';
  if (/joven|juvenil|adolescente/.test(n)) return 'jovenes';
  if (/escuela/.test(n)) return 'escuela';
  if (!n || /culto|adoracion|servicio|dominical|reunion general/.test(n)) return 'culto';
  return 'otro';
}

export const etiquetaTipo = (k) => POR_CLAVE.get(k)?.l || 'Otro';
/** El tipo, solo si dice algo distinto del nombre (evita "Servicio de Oración · Servicio de Oración"). */
export const tipoSiAporta = (ev) => { const l = etiquetaTipo(tipoEvento(ev)); return sinTildes(l).trim() === sinTildes(ev?.name).trim() ? '' : l; };
export const nombrePorDefecto = (k) => POR_CLAVE.get(k)?.nombre || '';

/** Tipo sugerido al abrir un evento: el día del servicio de la iglesia → Servicio de Adoración; otro día → Servicio de Oración. */
export function tipoSugerido(fechaISO, diaServicio = 0) {
  const d = new Date(`${fechaISO}T12:00:00`);
  return d.getDay() === diaServicio ? 'culto' : 'oracion';
}

/** Documento del evento nuevo, listo para saveEvent. */
export function eventoNuevo({ tipo, nombre, fecha, hora = '' }) {
  const k = POR_CLAVE.has(tipo) ? tipo : 'otro';
  return { name: (nombre || '').trim() || nombrePorDefecto(k) || 'Evento', tipo: k, date: fecha, time: hora, items: [] };
}

/** Resumen por tipo: cuántos eventos con registro y promedio de asistentes. */
export function resumenPorTipo(events, conteo) {
  const m = new Map();
  events.forEach((e) => {
    const n = conteo.get(e.id);
    if (!n) return;
    const k = tipoEvento(e);
    const r = m.get(k) || { k, label: etiquetaTipo(k), eventos: 0, total: 0, max: 0 };
    r.eventos++; r.total += n; r.max = Math.max(r.max, n);
    m.set(k, r);
  });
  return TIPOS_EVENTO.map((t) => m.get(t.k)).filter(Boolean).map((r) => ({ ...r, promedio: Math.round(r.total / r.eventos) }));
}

// Unificar nombres (pedido de Leonardo, 30-nov-2026): todo culto, servicio, reunión de adoración o
// dominical se llama "Servicio de Adoración", y todo lo de oración "Servicio de Oración".
// El nombre y el tipo anteriores quedan guardados en nombreAnterior/tipoAnterior para poder revertir.
export const TIPOS_UNIFICADOS = ['culto', 'oracion'];

/** Eventos que todavía no tienen el nombre unificado: [{ ev, tipo, nuevo }]. Idempotente. */
export function eventosParaUnificar(events = []) {
  return events.flatMap((ev) => {
    const tipo = tipoEvento(ev);
    if (!TIPOS_UNIFICADOS.includes(tipo)) return [];
    const nuevo = nombrePorDefecto(tipo);
    if (ev.name === nuevo && ev.tipo === tipo) return [];
    return [{ ev, tipo, nuevo }];
  });
}

/** Cambios a guardar en un evento al unificarlo (conserva el nombre original una sola vez). */
export function cambiosUnificar({ ev, tipo, nuevo }) {
  const c = { name: nuevo, tipo };
  if (ev.nombreAnterior === undefined) { c.nombreAnterior = ev.name || ''; c.tipoAnterior = ev.tipo || ''; }
  return c;
}

/** Eventos unificados que se pueden devolver a su nombre anterior. */
export const eventosParaRevertir = (events = []) => events.filter((e) => typeof e.nombreAnterior === 'string');
