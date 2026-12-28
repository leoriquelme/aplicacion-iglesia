// Gráficos: solo para el Pastor y el Administrador. Cada uno responde una pregunta y se puede imprimir en una hoja limpia.
// Los cálculos están en graficos.js. Imprimir vive dentro de Mi iglesia para usar los datos ya cargados, sin leerlos de nuevo.
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { formatLong, todayISO } from '../lib/dates.js';
import { nombreDe, useCongrega } from './datos.jsx';
import { etiquetaTipo } from './eventos.js';
import { MIN_DEJARON, MIN_MENOS, PERIODOS, SECCIONES, calcularGraficos, diaMes } from './graficos.js';
import { ListaQuienes, VerQuienes } from './Quienes.jsx';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const personas = (n) => plural(n, 'persona', 'personas');
const visitasN = (n) => plural(n, 'visita', 'visitas');
const porciento = (n, de) => (de ? Math.round((n / de) * 100) : 0);
const familiaDe = (s) => (/^familia\b/i.test(s) ? s : `Familia ${s}`);
const masOMenos = (d) => (d > 0 ? `${d} más` : d < 0 ? `${-d} menos` : 'lo mismo');

/** Barras hacia el lado: una por fila, con su número al final. `escala`: tono por posición, de más oscuro a más claro. */
function Barras({ items, max = Math.max(1, ...items.map((i) => i.v)), escala }) {
  return (
    <div className="gr-barras">
      {items.map((it, i) => (
        <div key={it.label} className="gr-barra">
          <span>{it.label}</span>
          <div className="gr-pista" title={`${it.label}: ${it.texto || it.v}`}>
            {(it.parte ?? it.v) > 0 && <i data-tono={escala ? i + 1 : undefined} style={{ width: `${Math.max(1.5, ((it.parte ?? it.v) / (it.de ?? max)) * 100)}%` }} />}
          </div>
          <b>{it.texto || it.v}</b>
        </div>
      ))}
    </div>
  );
}

function Leyenda({ items }) {
  return <div className="gr-leyenda">{items.map(([color, label]) => <span key={label}><i data-color={color} aria-hidden="true" />{label}</span>)}</div>;
}

/** Columnas en el tiempo. `partes`: [[color, valor]] de arriba hacia abajo; si `juntas`, van una al lado de la otra. */
function Columnas({ cols, juntas }) {
  const max = Math.max(1, ...cols.map((c) => (juntas ? Math.max(...c.partes.map(([, v]) => v || 0)) : c.total)));
  // Con muchas columnas se escribe una fecha por medio, contando desde la última.
  const paso = Math.ceil(cols.length / 7);
  return (
    <div className="gr-columnas" role="img" aria-label={cols.map((c) => c.titulo).join('. ')} data-juntas={juntas || undefined}>
      {cols.map((c, i) => (
        <div key={c.id} className="gr-columna" title={c.titulo}>
          <div className="gr-torre">
            {!juntas && <b>{c.total}</b>}
            {c.partes.map(([color, v]) => (v ? <i key={color} data-color={color} style={{ height: `${(v / max) * 100}%` }} /> : null))}
          </div>
          <span>{(cols.length - 1 - i) % paso === 0 || cols.length <= 7 ? c.label : ''}</span>
        </div>
      ))}
    </div>
  );
}

const NADA = <div className="muted cg-vacio">Todavía no hay datos para este gráfico.</div>;

/** Las tarjetas, en orden. `nombres`: a quiénes mirar; en papel salen solo si se pide. */
function tarjetasDe(g, { meses, familias }) {
  const enPeriodo = meses === 12 ? 'el último año' : `los últimos ${meses} meses`;
  const casa = (p) => { const n = p.familiaId && familias.get(p.familiaId)?.name; return n ? familiaDe(n) : ''; };
  const gente = (ps, detalle = casa) => ps.map((p) => ({ key: p.key, p, nombre: nombreDe(p), detalle: detalle(p) }));
  const { resumen: r, anual } = g;
  const hay = (xs) => xs.some((x) => x.v > 0);
  const comparan = anual.comparables.length;
  const [nuevas, volvieron, siguen] = g.embudo.map((x) => x.v);
  const sirven = g.grandes - (g.servicio[0]?.v || 0);
  const cargados = g.servicio[3]?.v || 0;
  const casasLejos = g.casas[2]?.casas || [];
  const pocas = g.frecuencia.length ? g.frecuencia[3].v + g.frecuencia[4].v : 0;
  const fieles = g.frecuencia.length ? g.frecuencia[0].v + g.frecuencia[1].v : 0;

  return [
    {
      id: 'marcha', seccion: 'asistencia', ancho: true, titulo: '¿Cómo va la asistencia?',
      lectura: !r.reuniones ? `Sin asistencia registrada en ${enPeriodo}.`
        : `Vienen ${r.promedio} en promedio${r.delta == null ? '' : `, ${masOMenos(r.delta)} que en los ${meses} meses anteriores`}. ${r.mejor ? `La más alta fue el ${diaMes(r.mejor.date)}, con ${r.mejor.n}.` : ''}`,
      cuerpo: g.columnas.length ? (
        <>
          <Columnas cols={g.columnas.map((c) => ({ ...c, partes: [['b', c.ninos], ['a', c.adultos]], titulo: `${c.label}: ${c.total} (${c.adultos} adultos y jóvenes, ${c.ninos} niños)` }))} />
          <Leyenda items={[['a', 'Adultos y jóvenes'], ['b', 'Niños']]} />
          <p className="muted small">{g.porMes ? 'Promedio de cada mes.' : 'Cada columna es una reunión.'}</p>
        </>
      ) : null,
    },
    {
      id: 'anual', seccion: 'asistencia', ancho: true, titulo: '¿Cómo vamos frente al año pasado?',
      lectura: comparan ? `En los ${plural(comparan, 'mes', 'meses')} que se pueden comparar vienen ${anual.ahora} en promedio; hace un año, ${anual.antes}.` : 'Se podrá comparar cuando haya asistencia registrada del mismo mes en dos años.',
      cuerpo: comparan ? (
        <>
          <Columnas juntas cols={anual.meses.map((m) => ({ id: m.id, label: m.label, partes: [['gris', m.antes], ['a', m.ahora]], titulo: `${m.label}: ${m.ahora ?? 'sin registro'}; hace un año, ${m.antes ?? 'sin registro'}` }))} />
          <Leyenda items={[['a', 'Últimos 12 meses'], ['gris', 'Un año antes']]} />
        </>
      ) : null,
    },
    {
      id: 'frecuencia', seccion: 'asistencia', titulo: '¿Qué tan seguido vienen?', grupos: g.frecuencia,
      lectura: g.frecuencia.length ? `De las últimas ${g.ultimas} reuniones, ${personas(fieles)} vinieron a la mitad o más y ${pocas} casi nunca o ninguna.` : 'Hacen falta al menos dos reuniones con asistencia.',
      cuerpo: hay(g.frecuencia) ? <Barras items={g.frecuencia} escala /> : null,
    },
    {
      id: 'edades', seccion: 'asistencia', titulo: '¿Qué edades vienen?', grupos: g.edades,
      lectura: r.reuniones ? 'Cuántos vienen en promedio, de todos los que hay en cada edad.' : 'Hacen falta reuniones con asistencia.',
      cuerpo: r.reuniones && g.edades.length ? <Barras items={g.edades.map((x) => ({ ...x, parte: x.vienen, de: x.v, texto: `${x.vienen} de ${x.v}` }))} /> : null,
    },
    g.tipos.length > 1 && {
      id: 'tipos', seccion: 'asistencia', titulo: '¿A qué reuniones vienen más?', lectura: `Promedio de asistentes de cada tipo de reunión en ${enPeriodo}.`,
      cuerpo: <Barras items={g.tipos.map((t) => ({ label: t.label, v: t.promedio }))} />,
    },
    {
      id: 'dejaron', seccion: 'cuidado', titulo: '¿Quién dejó de venir?', numero: g.dejaron.length,
      lectura: g.pocasParaDejaron ? `Todavía no se puede saber: hacen falta al menos ${MIN_DEJARON} reuniones con asistencia.` : g.dejaron.length ? 'Venían seguido y faltaron a las últimas tres reuniones o más. Un llamado a tiempo ayuda.' : 'Nadie que viniera seguido lleva tres faltas. ¡Buena noticia!',
      nombres: [{ items: g.dejaron.map((x) => ({ key: x.p.key, p: x.p, nombre: nombreDe(x.p), detalle: `Faltó a ${x.faltas}${x.ultima ? `. Última vez, ${diaMes(x.ultima)}` : ''}` })) }],
    },
    {
      id: 'menos', seccion: 'cuidado', titulo: '¿Quién viene menos que antes?', numero: g.menos.length,
      lectura: g.pocasParaMenos ? `Todavía no se puede saber: hacen falta al menos ${MIN_MENOS} reuniones con asistencia.` : g.menos.length ? 'Todavía vienen, pero la mitad que antes o menos. Es la señal más temprana.' : 'Nadie bajó a la mitad su asistencia.',
      nombres: [{ items: g.menos.map((x) => ({ key: x.p.key, p: x.p, nombre: nombreDe(x.p), detalle: `Antes ${x.antes} de ${x.de}, ahora ${x.ahora} de ${x.de}` })) }],
    },
    {
      id: 'familias', seccion: 'cuidado', titulo: '¿Qué familias hace tiempo no vienen?', grupos: g.casas,
      lectura: g.casas.length ? (casasLejos.length ? `De ${plural(casasLejos.length, 'familia', 'familias')} no ha venido nadie en las últimas tres reuniones o más.` : 'De todas las familias con registro vino alguien hace poco.') : 'Faltan familias o asistencia registrada.',
      cuerpo: hay(g.casas) ? <Barras items={g.casas} escala /> : null,
      nombres: [{ items: casasLejos.map((c) => ({ key: c.id, nombre: familiaDe(c.nombre), a: `/congrega/familias/${c.id}`, detalle: `Faltó a ${c.faltas}` })) }],
    },
    {
      id: 'embudo', seccion: 'visitas', titulo: '¿Se quedan las visitas?', grupos: g.embudo,
      lectura: nuevas ? `De ${plural(nuevas, 'visita nueva', 'visitas nuevas')} en ${enPeriodo}, ${volvieron} ${volvieron === 1 ? 'volvió' : 'volvieron'} y ${siguen} ${siguen === 1 ? 'sigue' : 'siguen'} viniendo (tres veces o más, y hace menos de cinco semanas).` : `Sin visitas nuevas en ${enPeriodo}.`,
      cuerpo: nuevas ? <Barras items={g.embudo} escala /> : null,
      nombres: [{ label: 'Vinieron una vez y no han vuelto', items: g.noVolvieron.map((x) => ({ key: x.p.key, p: x.p, nombre: nombreDe(x.p), detalle: `Vino el ${diaMes(x.desde)}${x.trajo ? ` · preguntar a ${nombreDe(x.trajo)}` : ''}` })) }],
    },
    {
      id: 'visitasmes', seccion: 'visitas', titulo: '¿Cuántas visitas llegan cada mes?',
      lectura: 'Visitas nuevas por mes, y cuántas de ellas volvieron otro día.',
      cuerpo: g.mesesVisitas.some((m) => m.total) ? (
        <>
          <Columnas cols={g.mesesVisitas.map((m) => ({ ...m, partes: [['gris', m.total - m.volvieron], ['a', m.volvieron]], titulo: `${m.label}: ${visitasN(m.total)}, ${m.volvieron} volvieron` }))} />
          <Leyenda items={[['a', 'Volvieron'], ['gris', 'No han vuelto']]} />
        </>
      ) : null,
    },
    g.invitan.length > 0 && {
      id: 'invitan', seccion: 'visitas', titulo: '¿Quién está invitando?', lectura: `Quienes trajeron visitas nuevas en ${enPeriodo}. Vale la pena agradecerles.`, personal: true,
      cuerpo: <Barras items={g.invitan.map((x) => ({ label: nombreDe(x.p), v: x.v }))} />,
    },
    {
      id: 'servicio', seccion: 'comunidad', titulo: '¿Cuántos sirven?', grupos: g.servicio,
      lectura: g.grandes ? `${sirven === 1 ? 'Sirve' : 'Sirven'} ${sirven} de ${g.grandes}, sin contar niños (${porciento(sirven, g.grandes)}%).${cargados ? ` ${personas(cargados)} ${cargados === 1 ? 'está' : 'están'} en tres equipos o más: cuida que no se ${cargados === 1 ? 'canse' : 'cansen'}.` : ''}` : 'Faltan personas activas.',
      cuerpo: hay(g.servicio) ? <Barras items={g.servicio} /> : null,
    },
    {
      id: 'equipos', seccion: 'comunidad', titulo: '¿Qué equipos necesitan gente?', grupos: g.equipos, lectura: 'Personas en cada equipo o ministerio, primero los que tienen menos.',
      cuerpo: g.equipos.length ? <Barras items={g.equipos} /> : null,
    },
    {
      id: 'pasos', seccion: 'comunidad', titulo: '¿Quién podría dar un paso más?', grupos: g.pasos,
      lectura: g.constantes ? `De ${plural(g.constantes, 'persona que viene', 'personas que vienen')} seguido, sin contar niños.${g.sinBautismo ? ` De ${g.sinBautismo} falta anotar si están bautizadas.` : ''}` : 'Hacen falta reuniones con asistencia.',
      cuerpo: g.constantes ? <Barras items={g.pasos} max={g.constantes} /> : null,
      nombres: g.pasos.filter((x) => x.v).map((x) => ({ label: x.label, items: gente(x.ps) })),
    },
    {
      id: 'llegadas', seccion: 'comunidad', titulo: '¿Cuándo llegaron?', grupos: g.llegadas,
      lectura: g.conLlegada ? `Año en que llegaron los que participan hoy. Está anotado en ${g.conLlegada} de ${g.participan.length} fichas.` : 'Falta la fecha de llegada en las fichas.',
      cuerpo: g.llegadas.length ? <Barras items={g.llegadas} /> : null,
    },
    {
      id: 'comunas', seccion: 'comunidad', titulo: '¿Dónde viven?', grupos: g.comunas, lectura: 'Personas por comuna. Sirve para pensar en grupos en casas o en transporte.',
      cuerpo: g.comunas.length ? <Barras items={g.comunas} /> : null,
    },
  ].filter(Boolean).map((t) => ({ ...t, vacia: !t.cuerpo && t.numero == null, nombres: (t.nombres || []).filter((n) => n.items.length) }));
}

function Nombres({ grupos, max = Infinity }) {
  return grupos.map((n) => (
    <div key={n.label || 'lista'} className="gr-nombres">
      {n.label && <h4>{n.label} ({n.items.length})</h4>}
      <ul>{n.items.slice(0, max).map((x) => (
        <li key={x.key}>{max === Infinity ? <strong>{x.nombre}</strong> : <Link to={x.a || `/congrega/personas/${x.key}`}>{x.nombre}</Link>}{x.detalle && <span className="muted"> {x.detalle}</span>}</li>
      ))}</ul>
      {n.items.length > max && <p className="muted small">Y {n.items.length - max} más.</p>}
    </div>
  ));
}

/** Período y tipo de reunión van en la dirección: así la hoja para imprimir sale igual que la pantalla. */
function useGraficos() {
  const { people, fichas, familias, asistencia, events = [], listo } = useCongrega();
  const [params, setParams] = useSearchParams();
  const hoy = todayISO();
  const meses = PERIODOS.some(([n]) => String(n) === params.get('meses')) ? Number(params.get('meses')) : 3;
  const pedido = params.get('tipo');
  const g = useMemo(() => {
    const calcular = (tipo) => calcularGraficos({ people, fichas, familias, asistencia, events, hoy, meses, tipo });
    const conCulto = calcular(pedido || 'culto');
    // Sin Servicio de Adoración registrado, se parte con todas las reuniones.
    return pedido || conCulto.hayRegistro ? { ...conCulto, tipo: pedido || 'culto' } : { ...calcular('todos'), tipo: 'todos' };
  }, [people, fichas, familias, asistencia, events, hoy, meses, pedido]);
  const cambiar = (k, v) => setParams((p) => { const x = new URLSearchParams(p); if (v) x.set(k, v); else x.delete(k); return x; }, { replace: true });
  return { g, meses, hoy, params, cambiar, tarjetas: tarjetasDe(g, { meses, familias }), listo: listo.asistencia && listo.familias };
}

function Filtros({ g, meses, cambiar }) {
  return (
    <div className="cg-row gr-filtros no-print">
      <div className="cg-seg" role="group" aria-label="Período">
        {PERIODOS.map(([n, l]) => <button key={n} type="button" aria-pressed={meses === n} onClick={() => cambiar('meses', String(n))}>{l}</button>)}
      </div>
      {g.tiposConRegistro.length > 1 && (
        <select className="cg-filtro-tipo" value={g.tipo} onChange={(e) => cambiar('tipo', e.target.value)} aria-label="Tipo de reunión">
          {g.tiposConRegistro.map((t) => <option key={t.k} value={t.k}>{etiquetaTipo(t.k)}</option>)}
          <option value="todos">Todas las reuniones</option>
        </select>
      )}
    </div>
  );
}

function Resumen({ g }) {
  const { resumen: r } = g;
  const nuevas = g.embudo[0].v;
  return (
    <div className="datos-grid">
      <div className="card dato"><strong>{r.reuniones ? r.promedio : '—'}</strong><span>Vienen en promedio</span>
        {r.delta != null && <span className={`cg-delta ${r.delta >= 0 ? 'sube' : 'baja'}`}>{r.delta > 0 ? `▲ ${r.delta} más` : r.delta < 0 ? `▼ ${-r.delta} menos` : 'Igual'} que antes</span>}</div>
      <div className="card dato"><strong>{r.distintas || '—'}</strong><span>Personas distintas vinieron</span></div>
      <div className="card dato"><strong>{g.pocasParaDejaron ? '—' : g.dejaron.length + g.menos.length}</strong><span>Personas para llamar o visitar</span></div>
      <div className="card dato"><strong>{nuevas}</strong><span>Visitas nuevas{nuevas ? `, ${g.embudo[1].v} ${g.embudo[1].v === 1 ? 'volvió' : 'volvieron'}` : ''}</span></div>
    </div>
  );
}

const consulta = (params, extra = {}) => { const x = new URLSearchParams(params); Object.entries(extra).forEach(([k, v]) => x.set(k, v)); const s = x.toString(); return s ? `?${s}` : ''; };

export default function Graficos() {
  const { g, meses, params, cambiar, tarjetas, listo } = useGraficos();
  const [quienes, setQuienes] = useState(null);
  return (
    <div className="cg-stack">
      <div className="page-head">
        <div><h1>Gráficos</h1><p className="muted">Solo los ven el Pastor y el Administrador</p></div>
        <Link className="btn primary" to={`/congrega/graficos/imprimir${consulta(params)}`}><Icon name="print" /> Imprimir</Link>
      </div>
      {!listo ? <div className="cargando-pagina">Cargando…</div> : (
        <>
          <Filtros g={g} meses={meses} cambiar={cambiar} />
          <Resumen g={g} />
          {SECCIONES.map(([id, titulo]) => (
            <section key={id} className="cg-stack">
              <h2 className="bloque-titulo">{titulo}</h2>
              <div className="cg-dash gr-tarjetas">
                {tarjetas.filter((t) => t.seccion === id).map((t) => (
                  <article key={t.id} className={`card cg-panel gr-tarjeta${t.ancho ? ' ancho' : ''}`}>
                    <div className="cg-panel-head">
                      <h3>{t.titulo}</h3>
                      {t.grupos?.some((x) => x.v > 0) && <VerQuienes titulo={t.titulo} grupos={t.grupos} onAbrir={setQuienes} />}
                      {!t.vacia && <Link className="cg-ver-quienes" to={`/congrega/graficos/imprimir${consulta(params, { solo: t.id })}`} aria-label={`Imprimir ${t.titulo}`} title="Imprimir este gráfico"><Icon name="print" /></Link>}
                    </div>
                    <p className="gr-lectura">{t.lectura}</p>
                    {t.numero > 0 && <strong className="gr-numero">{t.numero}</strong>}
                    {t.cuerpo || (t.vacia && NADA)}
                    {/* Los pasos se ven con el botón de personas; aquí serían demasiados nombres. */}
                    {t.id !== 'pasos' && <Nombres grupos={t.nombres} max={6} />}
                  </article>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
      <ListaQuienes abierto={quienes} onCerrar={() => setQuienes(null)} />
    </div>
  );
}

/** Hoja para imprimir o guardar como PDF: se elige qué secciones van y si lleva nombres (de entrada, no). */
export function ImprimirGraficos() {
  const { church } = useCongrega();
  const { g, meses, hoy, params, cambiar, tarjetas, listo } = useGraficos();
  const [fuera, setFuera] = useState(() => new Set());
  const [conNombres, setConNombres] = useState(false);
  const solo = params.get('solo');
  const vuelta = new URLSearchParams(params); vuelta.delete('solo');
  const elegibles = tarjetas.filter((t) => !t.vacia && (solo ? t.id === solo : !fuera.has(t.seccion)));
  // Un gráfico hecho de nombres (quién invita) solo sale en la hoja con nombres.
  const van = elegibles.filter((t) => conNombres || !t.personal);
  const hayNombres = elegibles.some((t) => t.nombres.length || t.personal);
  const confidencial = conNombres && hayNombres;
  const alternar = (id) => setFuera((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  return (
    <div className="print-page">
      <div className="cg-stack no-print gr-opciones">
        <div className="cg-row">
          <Link className="btn" to={`/congrega/graficos${consulta(vuelta)}`}>← Volver</Link>
          <button type="button" className="btn primary" disabled={!listo || !van.length} onClick={() => window.print()}><Icon name="print" /> Imprimir o guardar PDF</button>
        </div>
        <Filtros g={g} meses={meses} cambiar={cambiar} />
        {solo ? <button type="button" className="btn small cg-izq" onClick={() => cambiar('solo', '')}>Imprimir todos los gráficos</button> : (
          <div className="cg-tags" role="group" aria-label="Qué imprimir">
            {SECCIONES.map(([id, l]) => <button key={id} type="button" className="cg-tag" aria-pressed={!fuera.has(id)} onClick={() => alternar(id)}>{l}</button>)}
          </div>
        )}
        {hayNombres && (
          <label className="cg-row gr-con-nombres">
            <input type="checkbox" className="cg-checkbox" checked={conNombres} onChange={(e) => setConNombres(e.target.checked)} />
            <span className="cg-grow">Incluir los nombres. La hoja sale marcada como confidencial.</span>
          </label>
        )}
        <p className="muted small">En el celular: pulsa el botón y elige &quot;Guardar como PDF&quot; o compártelo.</p>
      </div>
      {!listo ? <div className="cargando-pagina">Cargando…</div> : (
        <article className="hoja gr-hoja">
          {/* Donde el navegador lo permite, el aviso se repite al pie de cada hoja. */}
          {confidencial && <style>{'@page { @bottom-center { content: "Confidencial · solo para el equipo pastoral"; font: 700 9pt sans-serif; color: #b3261e; } }'}</style>}
          {confidencial && <p className="gr-confidencial">Confidencial: lleva nombres de personas. Solo para el equipo pastoral.</p>}
          <header className="hoja-head">
            {church?.name && <div className="hoja-iglesia">{church.name}</div>}
            <h1>Gráficos de la iglesia</h1>
            <div>{PERIODOS.find(([n]) => n === meses)[1]} hasta el {formatLong(hoy).toLowerCase()} · {g.tipoLabel}</div>
          </header>
          {!van.length && <p>{elegibles.length ? 'Este gráfico está hecho de nombres: marca “Incluir los nombres” para imprimirlo.' : 'Elige al menos una sección para imprimir.'}</p>}
          {!solo && van.length > 0 && <Resumen g={g} />}
          {SECCIONES.filter(([id]) => van.some((t) => t.seccion === id)).map(([id, titulo]) => (
            <section key={id}>
              <h2>{titulo}</h2>
              <div className="gr-hoja-grilla">
                {van.filter((t) => t.seccion === id).map((t) => (
                  <div key={t.id} className={t.ancho || solo || (confidencial && t.nombres.length) ? 'ancho' : undefined}>
                    <h3>{t.titulo}</h3>
                    <p className="gr-lectura">{t.lectura}</p>
                    {t.numero > 0 && <strong className="gr-numero">{t.numero}</strong>}
                    {t.cuerpo}
                    {confidencial && (t.nombres.length > 0 || t.personal) && (
                      <><p className="gr-sello">Confidencial</p><Nombres grupos={t.nombres} /></>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </article>
      )}
    </div>
  );
}
