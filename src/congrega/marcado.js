// Lógica compartida para marcar asistencia (pantalla Asistencia y Estación).
import { activo, nombreDe, norm } from './datos.jsx';
import { tipoPorDefecto } from './unir.js';

/**
 * Todo lo necesario para marcar en un evento.
 * `ctx` es el valor de useCongrega(); `ev` el evento elegido; `onError(msg)` avisa fallas.
 */
export function marcadoDe(ctx, ev, onError = () => {}) {
  const { people, asistencia, participations = [], marcar } = ctx;
  const presentes = new Map();
  if (ev) asistencia.forEach((a) => { if (a.eventId === ev.id) presentes.set(a.personKey, a); });
  const persona = (k) => people.find((p) => p.key === k);

  // Tipo por defecto: colaborador si sirve en este evento; visita sus 3 primeras veces; después, regular.
  const tipoDe = (p) => {
    const a = presentes.get(p.key);
    if (a?.tipo) return a.tipo;
    const sirve = participations.some((x) => x.eventId === ev?.id && x.personKey === p.key && !x.estado);
    let anteriores = 0; asistencia.forEach((x) => { if (x.personKey === p.key && x.date && x.date < (ev?.date || '')) anteriores++; });
    return tipoPorDefecto(p, { sirve, anteriores });
  };
  const falla = () => onError('No se pudo guardar. Revisa la conexión.');
  const toggle = (p) => marcar(ev, p.key, !presentes.has(p.key), tipoDe(p)).catch(falla);
  const cambiarTipo = (p, tipo) => marcar(ev, p.key, true, tipo, presentes.get(p.key)?.at).catch(falla);
  /** Enciende Equipo o Visita; si ya estaba encendida, la apaga y la persona queda solo como asistente. */
  const alternarMarca = (p, tipo) => cambiarTipo(p, tipoDe(p) === tipo ? 'regular' : tipo);
  // Todos a la vez: sin señal cada guardado queda esperando, y de a uno solo se marcaría el primero.
  const marcarVarios = (keys) => Promise.all(keys.map((k) => { const p = persona(k); return p && !presentes.has(k) ? marcar(ev, k, true, tipoDe(p)).catch(falla) : undefined; }));
  /** Marca presente a alguien que ya está en la lista y anota con quién vino ('' lo quita). Avisa el error quien llama. */
  const traer = (key, invitadoPor) => {
    const a = presentes.get(key);
    return marcar(ev, key, true, a ? tipoDe(persona(key) || { key }) : 'visita', a?.at, invitadoPor);
  };
  /** Con quién vino hoy esta persona, si se anotó. */
  const vinoCon = (p) => persona(presentes.get(p.key)?.invitadoPor) || null;
  /** Las visitas que trajeron hoy estas personas (una familia). */
  const visitasDe = (ps) => people.filter((x) => ps.some((p) => p.key === presentes.get(x.key)?.invitadoPor));
  /** Familiares activos (sin la persona misma). Los inactivos no aparecen. */
  const familiaDe = (p) => (p.familiaId ? people.filter((m) => m.familiaId === p.familiaId && m.key !== p.key && activo(m)) : []);
  const cuenta = { regular: 0, visita: 0, colaborador: 0 };
  presentes.forEach((a, k) => { const p = persona(k); if (p) cuenta[tipoDe(p)]++; });
  return { presentes, persona, tipoDe, toggle, alternarMarca, marcarVarios, familiaDe, traer, vinoCon, visitasDe, cuenta, falla };
}

/** Con quién vino cada persona, la última vez que se anotó: Map(personKey → key de quien la trajo). */
export function invitadores(asistencia) {
  const ultimo = new Map();
  asistencia.forEach((a) => {
    if (!a.invitadoPor) return;
    const x = ultimo.get(a.personKey);
    if (!x || (a.date || '') > (x.date || '')) ultimo.set(a.personKey, a);
  });
  return new Map([...ultimo].map(([k, a]) => [k, a.invitadoPor]));
}

/** Busca por nombre, apodo o familia. */
export const coincide = (p, q, familias) => !q || norm(`${nombreDe(p)} ${p.apodo || ''} ${(p.familiaId && familias.get(p.familiaId)?.name) || ''}`).includes(q);

/**
 * Resumen de la última jornada con asistencia (todos los eventos de ese día):
 * { fecha, eventos: [{ ev, n }], personas, regular, visita, colaborador, primeraVez }
 */
export function resumenJornada(events, asistencia, people, hasta) {
  const porFecha = new Map();
  asistencia.forEach((a) => { if (a.date && a.date <= hasta) porFecha.set(a.date, true); });
  const fecha = [...porFecha.keys()].sort().pop();
  if (!fecha) return null;
  const evs = new Map(); const quienes = new Map(); const primera = new Map();
  asistencia.forEach((a) => {
    if (a.date && (!primera.has(a.personKey) || a.date < primera.get(a.personKey))) primera.set(a.personKey, a.date);
  });
  asistencia.forEach((a) => {
    if (a.date !== fecha) return;
    evs.set(a.eventId, (evs.get(a.eventId) || 0) + 1);
    // Si vino a dos eventos ese día, cuenta una vez con el tipo "más fuerte" (colaborador > visita > regular).
    const peso = { colaborador: 3, visita: 2, regular: 1 };
    // Sin tipo guardado (asistencia antigua o importada): la primera vez cuenta como visita.
    const t = a.tipo || (primera.get(a.personKey) === fecha ? 'visita' : 'regular');
    if (!quienes.has(a.personKey) || peso[t] > peso[quienes.get(a.personKey)]) quienes.set(a.personKey, t);
  });
  const r = { fecha, eventos: [], personas: quienes.size, regular: 0, visita: 0, colaborador: 0, primeraVez: 0 };
  quienes.forEach((t, k) => { r[t]++; if (primera.get(k) === fecha && people.some((p) => p.key === k)) r.primeraVez++; });
  r.eventos = [...evs].map(([id, n]) => ({ ev: events.find((e) => e.id === id) || { id, name: 'Evento' }, n })).sort((a, b) => b.n - a.n);
  return r;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
/** Días desde `hoy` ("AAAA-MM-DD") hasta el "MM-DD" más cercano (negativo si ya pasó). */
export function diasHasta(md, hoy) {
  if (!/^\d{2}-\d{2}$/.test(md || '')) return null;
  const [y, m, d] = hoy.split('-').map(Number);
  const base = Date.UTC(y, m - 1, d);
  const [mm, dd] = md.split('-').map(Number);
  let mejor = null;
  [y - 1, y, y + 1].forEach((a) => { const n = Math.round((Date.UTC(a, mm - 1, dd) - base) / 86400000); if (mejor == null || Math.abs(n) < Math.abs(mejor)) mejor = n; });
  return mejor;
}

/**
 * Cumpleaños y aniversario de matrimonio cerca de `hoy` (desde 6 días antes hasta 6 días después).
 * Usa people.birthday y people.aniversarioMD ("MM-DD"). Devuelve [{ tipo, dias, texto, icono }].
 */
export function celebraciones(p, hoy) {
  const out = [];
  const [y, m, d] = hoy.split('-').map(Number);
  const dia = (n) => DIAS[new Date(Date.UTC(y, m - 1, d + n)).getUTCDay()];
  const cuando = (n) => (n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : n > 0 ? `el ${dia(n)}` : `el ${dia(n)} pasado`);
  [['cumple', p.birthday, '🎂', 'cumpleaños'], ['aniversario', p.aniversarioMD, '💍', 'aniversario']].forEach(([tipo, md, icono, que]) => {
    const n = diasHasta(md, hoy);
    if (n == null || n < -6 || n > 6) return;
    const texto = n === 0 ? `¡Hoy está de ${que}!` : n > 0 ? `Está de ${que} ${cuando(n)}` : `Estuvo de ${que} ${cuando(n)}`;
    out.push({ tipo, dias: n, texto, icono, cuando: cuando(n) });
  });
  return out;
}
