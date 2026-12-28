// Gráficos para el Pastor y el Administrador (Mi iglesia → Gráficos). Aquí solo van los cálculos, sin Firebase ni pantalla.
// Cada gráfico responde una pregunta concreta. Usa lo que Mi iglesia ya tiene cargado: no agrega lecturas a Firebase.
import { etiquetaTipo, resumenPorTipo, tipoEvento } from './eventos.js';
import { invitadores } from './marcado.js';
import { MIN_CULTOS as MIN_DEJARON, teExtranamos } from './sugerencias.js';

export const PERIODOS = [[3, '3 meses'], [6, '6 meses'], [12, '1 año']];
export const SECCIONES = [['asistencia', 'Asistencia'], ['cuidado', 'Cuidado'], ['visitas', 'Visitas'], ['comunidad', 'Comunidad']];
/** Con más reuniones que estas en el período, el gráfico muestra el promedio de cada mes. */
export const MAX_COLUMNAS = 14;
/** Reuniones recientes con que se mide qué tan seguido viene alguien. */
export const RECIENTES = 8;
/** Reuniones que hacen falta para ver quién viene menos: cuatro recientes contra cuatro anteriores. */
export const MIN_MENOS = 8;
export { MIN_DEJARON };
const RANGOS = ['Bebé', 'Niño', 'Adolescente', 'Joven', 'Adulto', 'Adulto Mayor'];

// Niños: rango Bebé o Niño (o marcado como niño si no tiene rango).
export const esNino = (p) => p?.rangoEdad === 'Bebé' || p?.rangoEdad === 'Niño' || (!p?.rangoEdad && p?.esNino === true);
const activo = (p) => p.estado !== 'inactivo';
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const dos = (n) => String(n).padStart(2, '0');
export const nombreMes = (ym) => MESES[Number(ym.slice(5, 7)) - 1];
export const diaMes = (iso) => `${Number(iso.slice(8, 10))} ${nombreMes(iso)}`;
const promedio = (xs) => (xs.length ? Math.round(xs.reduce((t, x) => t + x, 0) / xs.length) : 0);

/** La misma fecha, `n` meses antes. Si ese mes no tiene ese día, el último que tenga. */
export function mesesAntes(iso, n) {
  const [a, m, d] = iso.split('-').map(Number);
  const total = a * 12 + (m - 1) - n;
  const y = Math.floor(total / 12); const mes = (total % 12) + 1;
  return `${y}-${dos(mes)}-${dos(Math.min(d, new Date(Date.UTC(y, mes, 0)).getUTCDate()))}`;
}
const diasAntes = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) - n * 86400000).toISOString().slice(0, 10);
const ultimosMeses = (hoy, n) => Array.from({ length: n }, (_, i) => mesesAntes(`${hoy.slice(0, 7)}-01`, n - 1 - i).slice(0, 7));

/** Cada visita con su primera fecha, cuántos días distintos vino y si siguió viniendo. */
function visitas({ people, asistencia, hoy }) {
  const fechas = new Map(); const primera = new Map();
  asistencia.forEach((a) => {
    if (!a.date) return;
    if (!fechas.has(a.personKey)) fechas.set(a.personKey, new Set());
    fechas.get(a.personKey).add(a.date);
    const x = primera.get(a.personKey);
    if (!x || a.date < x.date) primera.set(a.personKey, a);
  });
  const reciente = diasAntes(hoy, 35);
  return people.flatMap((p) => {
    const a = primera.get(p.key);
    // Llegó como visita si así se registró al agregarla o en su primera asistencia.
    const desde = /^\d{4}-\d{2}-\d{2}$/.test(p.primeraVisita || '') ? p.primeraVisita : a?.tipo === 'visita' ? a.date : '';
    if (!desde || desde > hoy) return [];
    const dias = [...(fechas.get(p.key) || [])].sort();
    const veces = Math.max(1, dias.length);
    return [{ p, desde, veces, volvio: veces >= 2, sigue: activo(p) && veces >= 3 && dias.at(-1) >= reciente }];
  });
}

/**
 * Todo lo que muestran los gráficos. `meses`: período; `tipo`: tipo de reunión ('culto', 'oracion'…) o 'todos'.
 * people, fichas, familias, asistencia: como los entrega useCongrega(). hoy: "AAAA-MM-DD".
 */
export function calcularGraficos({ people: todas, fichas = new Map(), familias = new Map(), asistencia, events, hoy, meses = 3, tipo = 'culto' }) {
  const people = todas.filter((p) => !p.ejemplo);
  const porKey = new Map(people.map((p) => [p.key, p]));
  const vino = new Map(); // evento → personas
  asistencia.forEach((a) => {
    const p = porKey.get(a.personKey);
    if (!p) return;
    if (!vino.has(a.eventId)) vino.set(a.eventId, new Set());
    vino.get(a.eventId).add(p);
  });
  const conRegistro = events.filter((e) => e.date && e.date <= hoy && vino.has(e.id)).sort((a, b) => a.date.localeCompare(b.date));
  const evs = tipo === 'todos' ? conRegistro : conRegistro.filter((e) => tipoEvento(e) === tipo);
  const cuantos = (e) => vino.get(e.id).size;
  const ninosDe = (e) => [...vino.get(e.id)].filter(esNino).length;
  const desde = mesesAntes(hoy, meses); const antes = mesesAntes(desde, meses);
  const enPeriodo = evs.filter((e) => e.date > desde);
  const enAnterior = evs.filter((e) => e.date > antes && e.date <= desde);
  // Personas que participan: activas y que no son visitas, igual que la lista de Personas.
  const participan = people.filter((p) => activo(p) && p.tipo !== 'Visita');
  const grupo = (label, ps, extra) => ({ label, ps, v: ps.length, ...extra });

  // 1. ¿Cómo va la asistencia?
  const columna = (label, lista) => { const total = promedio(lista.map(cuantos)); const ninos = Math.min(total, promedio(lista.map(ninosDe))); return { label, total, ninos, adultos: total - ninos }; };
  const porMes = enPeriodo.length > MAX_COLUMNAS;
  const mesesDe = [...new Set(enPeriodo.map((e) => e.date.slice(0, 7)))];
  const columnas = porMes
    ? mesesDe.map((ym) => ({ id: ym, ...columna(nombreMes(ym), enPeriodo.filter((e) => e.date.startsWith(ym))) }))
    : enPeriodo.map((e) => ({ id: e.id, ...columna(diaMes(e.date), [e]) }));
  const prom = promedio(enPeriodo.map(cuantos)); const promAntes = promedio(enAnterior.map(cuantos));
  const mejor = enPeriodo.reduce((m, e) => (!m || cuantos(e) >= cuantos(m) ? e : m), null);
  const distintas = new Set(enPeriodo.flatMap((e) => [...vino.get(e.id)]));
  const resumen = {
    promedio: prom, reuniones: enPeriodo.length, anterior: enAnterior.length >= 2 ? promAntes : null,
    delta: enPeriodo.length && enAnterior.length >= 2 ? prom - promAntes : null,
    mejor: mejor && { n: cuantos(mejor), date: mejor.date }, distintas: distintas.size,
  };

  // 2. Este año y el anterior: promedio de cada mes contra el mismo mes de hace un año.
  const promMes = (ym) => { const xs = evs.filter((e) => e.date.startsWith(ym)); return xs.length ? promedio(xs.map(cuantos)) : null; };
  const anual = ultimosMeses(hoy, 12).map((ym) => ({ id: ym, label: nombreMes(ym), ahora: promMes(ym), antes: promMes(`${Number(ym.slice(0, 4)) - 1}${ym.slice(4)}`) }));
  const comparables = anual.filter((m) => m.ahora != null && m.antes != null);

  // 3. ¿Qué edades vienen? Cuántos vienen en promedio de cada rango, frente a los que participan.
  const edades = RANGOS.map((r) => {
    const ps = participan.filter((p) => p.rangoEdad === r);
    const suyos = new Set(ps);
    return grupo(r, ps, { vienen: Math.min(ps.length, promedio(enPeriodo.map((e) => [...vino.get(e.id)].filter((p) => suyos.has(p)).length))) });
  }).filter((x) => x.v);

  // 4. ¿Qué tan seguido vienen?
  const ultimas = evs.slice(-RECIENTES);
  const vecesDe = (p, lista) => lista.filter((e) => vino.get(e.id).has(p)).length;
  const parte = new Map(participan.map((p) => [p.key, ultimas.length ? vecesDe(p, ultimas) / ultimas.length : 0]));
  const entre = (min, max) => participan.filter((p) => parte.get(p.key) >= min && parte.get(p.key) < max);
  const frecuencia = ultimas.length < 2 ? [] : [
    grupo('Casi siempre', entre(0.75, 2)), grupo('Seguido', entre(0.5, 0.75)), grupo('A veces', entre(0.25, 0.5)),
    grupo('Rara vez', entre(0.0001, 0.25)), grupo('No vinieron', entre(0, 0.0001)),
  ];

  // 5. Promedio por tipo de reunión, en el período.
  const tipos = resumenPorTipo(conRegistro.filter((e) => e.date > desde), new Map(conRegistro.map((e) => [e.id, cuantos(e)])));

  // 6. ¿Quién dejó de venir? Venía seguido y faltó a las últimas tres o más.
  const elegidas = new Set(evs);
  const dejaron = teExtranamos({ people, asistencia, events, hoy, tipoDe: (e) => (elegidas.has(e) ? 'culto' : '') });
  const fueron = new Set(dejaron.map((x) => x.p.key));

  // 7. ¿Quién viene menos que antes? Las últimas reuniones contra las anteriores.
  const n = Math.min(6, Math.floor(evs.length / 2));
  const ahoraEvs = evs.slice(-n); const antesEvs = evs.slice(-2 * n, -n);
  const menos = evs.length < MIN_MENOS ? [] : participan.filter((p) => !fueron.has(p.key))
    .map((p) => ({ p, antes: vecesDe(p, antesEvs), ahora: vecesDe(p, ahoraEvs), de: n }))
    .filter((x) => x.antes >= (n * 2) / 3 && x.ahora <= x.antes / 2)
    .sort((a, b) => (b.antes - b.ahora) - (a.antes - a.ahora));

  // 8. Familias: hace cuánto no viene nadie de la casa.
  const casas = new Map();
  participan.forEach((p) => { if (p.familiaId && familias.has(p.familiaId)) casas.set(p.familiaId, [...(casas.get(p.familiaId) || []), p]); });
  const alReves = [...evs].reverse();
  const listaCasas = [...casas].map(([id, ps]) => ({ id, nombre: familias.get(id).name || 'Familia', ps, faltas: alReves.findIndex((e) => ps.some((p) => vino.get(e.id).has(p))) }));
  const deCasas = (label, f) => { const l = listaCasas.filter((c) => f(c.faltas)); return { label, v: l.length, casas: l, ps: l.flatMap((c) => c.ps) }; };
  const casasGrupos = !evs.length || !listaCasas.length ? [] : [
    deCasas('Vino a la última reunión', (x) => x === 0), deCasas('Faltó a la última o a las dos últimas', (x) => x === 1 || x === 2),
    deCasas('Faltó a tres o más', (x) => x >= 3), deCasas('Sin asistencia registrada', (x) => x === -1),
  ];

  // 9 a 11. Visitas: cuántas llegaron, cuántas volvieron, cuántas siguen y quién las trajo.
  const todasVisitas = visitas({ people, asistencia, hoy });
  const nuevas = todasVisitas.filter((x) => x.desde > desde);
  const embudo = [
    grupo('Vinieron por primera vez', nuevas.map((x) => x.p)), grupo('Volvieron otro día', nuevas.filter((x) => x.volvio).map((x) => x.p)),
    grupo('Siguen viniendo', nuevas.filter((x) => x.sigue).map((x) => x.p)),
  ];
  const mesesVisitas = ultimosMeses(hoy, Math.max(6, meses)).map((ym) => {
    const l = todasVisitas.filter((x) => x.desde.startsWith(ym));
    return { id: ym, label: nombreMes(ym), total: l.length, volvieron: l.filter((x) => x.volvio).length };
  });
  const trajo = invitadores(asistencia);
  const porInvitador = new Map();
  nuevas.forEach((x) => { const q = porKey.get(trajo.get(x.p.key)); if (q) porInvitador.set(q, [...(porInvitador.get(q) || []), x.p]); });
  const invitan = [...porInvitador].map(([q, ps]) => ({ ...grupo('', ps), p: q })).sort((a, b) => b.v - a.v).slice(0, 8);
  // Una semana de plazo: quien vino el último domingo todavía no tuvo ocasión de volver.
  const noVolvieron = nuevas.filter((x) => !x.volvio && x.desde <= diasAntes(hoy, 7)).map((x) => ({ p: x.p, desde: x.desde, trajo: porKey.get(trajo.get(x.p.key)) || null }));

  // 12 y 13. ¿Cuántos sirven y en qué? Los niños no cuentan.
  const grandes = participan.filter((p) => !esNino(p));
  const equiposDe = (p) => (p.teams || []).length;
  const servicio = !grandes.length ? [] : [
    grupo('En ningún equipo', grandes.filter((p) => equiposDe(p) === 0)), grupo('En 1 equipo', grandes.filter((p) => equiposDe(p) === 1)),
    grupo('En 2 equipos', grandes.filter((p) => equiposDe(p) === 2)), grupo('En 3 o más', grandes.filter((p) => equiposDe(p) >= 3)),
  ];
  const agrupar = (de) => {
    const m = new Map();
    participan.forEach((p) => [].concat(de(p) || []).forEach((k) => m.set(k, [...(m.get(k) || []), p])));
    return [...m].map(([k, ps]) => grupo(k, ps)).sort((a, b) => b.v - a.v || a.label.localeCompare(b.label));
  };
  // Todos, y primero los más chicos: son los que necesitan gente.
  const equipos = agrupar((p) => p.teams).sort((a, b) => a.v - b.v || a.label.localeCompare(b.label));

  // 14. ¿Quién podría dar un paso? Vienen al menos a la mitad de las reuniones.
  const constantes = ultimas.length < 2 ? [] : grandes.filter((p) => parte.get(p.key) >= 0.5);
  const pasos = !constantes.length ? [] : [
    grupo('Aún no son miembros', constantes.filter((p) => p.miembro !== true)),
    grupo('No están bautizados', constantes.filter((p) => fichas.get(p.key)?.bautizado === false)),
    grupo('No sirven en ningún equipo', constantes.filter((p) => !equiposDe(p))),
  ];

  // 15 y 16. Dónde viven y en qué año llegaron.
  const comunas = agrupar((p) => fichas.get(p.key)?.comuna?.trim()).slice(0, 8);
  const llegadas = agrupar((p) => /^\d{4}/.exec(fichas.get(p.key)?.fechaLlegada || '')?.[0]).sort((a, b) => a.label.localeCompare(b.label));
  const conLlegada = llegadas.reduce((t, x) => t + x.v, 0);

  return {
    tipoLabel: tipo === 'todos' ? 'Todas las reuniones' : etiquetaTipo(tipo),
    tiposConRegistro: resumenPorTipo(conRegistro, new Map(conRegistro.map((e) => [e.id, cuantos(e)]))),
    hayRegistro: evs.length > 0, participan, resumen, columnas, porMes,
    anual: { meses: anual, comparables, ahora: promedio(comparables.map((m) => m.ahora)), antes: promedio(comparables.map((m) => m.antes)) },
    edades, frecuencia, ultimas: ultimas.length, tipos, dejaron, menos,
    // Con menos reuniones que estas todavía no se puede saber: una lista vacía no es una buena noticia.
    pocasParaDejaron: evs.length < MIN_DEJARON, pocasParaMenos: evs.length < MIN_MENOS, casas: casasGrupos,
    embudo, mesesVisitas, invitan, noVolvieron, grandes: grandes.length, servicio, equipos,
    constantes: constantes.length, sinBautismo: constantes.filter((p) => fichas.get(p.key)?.bautizado == null).length, pasos,
    comunas, llegadas: llegadas.slice(-8), conLlegada,
  };
}
