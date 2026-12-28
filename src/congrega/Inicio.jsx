import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar } from '../components/Avatares.jsx';
import { todayISO } from '../lib/dates.js';
import { proximosDeAdora } from '../lib/limitesEventos.js';
import { activo, esMiembro, nombreDe, useCongrega } from './datos.jsx';
import { sugerencias, teExtranamos } from './sugerencias.js';
import { linkWhatsApp, saludoExtranamos } from '../lib/saludos.js';
import { EnlazarCuentas } from './UnirPerfiles.jsx';
import { AccesoAgenda, AccesoGraficos, AccesoOracion } from './Accesos.jsx';
import { ListaQuienes, VerQuienes } from './Quienes.jsx';
import { etiquetaTipo, resumenPorTipo, tipoEvento } from './eventos.js';

const corto = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace('.', '');

/** Próximas fechas (cumpleaños o aniversarios) dentro de `dias`, a partir de "AAAA-MM-DD" o "MM-DD". */
/** Fechas (cumpleaños, aniversarios) desde `atras` días antes de hoy hasta `dias` días después. */
export function proximas(lista, dias, hoy = new Date(), atras = 0) {
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return lista.map((x) => {
    const m = /(?:(\d{4})-)?(\d{2})-(\d{2})$/.exec(x.fecha || '');
    if (!m) return null;
    const y = base.getFullYear();
    const next = [y - 1, y, y + 1].map((a) => new Date(a, Number(m[2]) - 1, Number(m[3])))
      .find((d) => { const n = Math.round((d - base) / 86400000); return n >= -atras && n <= dias; });
    if (!next) return null;
    const diff = Math.round((next - base) / 86400000);
    return { ...x, next, diff, anos: m[1] ? next.getFullYear() - Number(m[1]) : null };
  }).filter(Boolean).sort((a, b) => a.diff - b.diff);
}
const cuando = (d) => (d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : d === -1 ? 'Ayer' : d < 0 ? `Hace ${-d} días` : `En ${d} días`);
// Ventanas del Inicio: cumpleaños desde ayer hasta 7 días más; aniversarios desde ayer hasta 15 días más.
export const VENTANA_CUMPLE = 7;
export const VENTANA_ANIVERSARIO = 15;

const DESCARTADAS = 'congrega.sugerenciasDescartadas';
const leerDescartadas = () => { try { return new Set(JSON.parse(localStorage.getItem(DESCARTADAS) || '[]')); } catch { return new Set(); } };

/** Cuadro de sugerencias: clasificaciones que probablemente quedaron mal. Se aplican o se descartan. */
function Sugerencias({ lista, porKey, aplicar }) {
  const [fuera, setFuera] = useState(leerDescartadas);
  const [error, setError] = useState('');
  const [todas, setTodas] = useState(false);
  const visibles = lista.filter((x) => !fuera.has(x.id) && porKey.get(x.key));
  if (!visibles.length) return null;
  const descartar = (id) => { const n = new Set(fuera); n.add(id); setFuera(n); try { localStorage.setItem(DESCARTADAS, JSON.stringify([...n].slice(-500))); } catch { /* sin almacenamiento */ } };
  return (
    <section className="card cg-panel ancho cg-sugerencias">
      <div className="cg-panel-head"><h3>💡 Sugerencias</h3><span className="muted small">{visibles.length}</span></div>
      <p className="muted">Datos que parecen mal clasificados. Revísalos y aplica el cambio o descártalo.</p>
      {(todas ? visibles : visibles.slice(0, 6)).map((x) => {
        const p = porKey.get(x.key);
        return (
          <div key={x.id} className="cg-item cg-sugerencia">
            <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="md" />
            <Link className="cg-quien" to={`/congrega/personas/${p.key}`}><span className="cg-nombre">{nombreDe(p)}</span><span className="cg-meta">{x.texto}</span></Link>
            <span className="cg-row cg-sug-acciones">
              <button type="button" className="btn small primary" onClick={() => aplicar(p, x.cambio).then(() => setError('')).catch((e) => setError(`No se pudo: ${e.message}`))}>{x.accion}</button>
              <button type="button" className="btn small ghost" onClick={() => descartar(x.id)}>Descartar</button>
            </span>
          </div>
        );
      })}
      {visibles.length > 6 && <button type="button" className="btn small ghost cg-izq" onClick={() => setTodas(!todas)}>{todas ? 'Ver menos' : `Ver las ${visibles.length}`}</button>}
      {error && <div className="cg-aviso" role="alert">{error}</div>}
    </section>
  );
}

const CONTACTADOS = 'congrega.teExtranamos.contactados';
const DIAS_CONTACTADO = 21;
const leerContactados = () => { try { return JSON.parse(localStorage.getItem(CONTACTADOS) || '{}'); } catch { return {}; } };

/** "Te extrañamos" (solo pastores): quienes venían seguido y faltaron a los últimos servicios, con saludo por WhatsApp. */
function TeExtranamos({ lista, fichas, iglesia, ir }) {
  const [hechos, setHechos] = useState(leerContactados);
  const limite = Date.now() - DIAS_CONTACTADO * 86400000;
  const visibles = lista.filter((x) => !(hechos[x.p.key] > limite));
  if (!visibles.length) return null;
  const contactado = (key) => {
    const n = Object.fromEntries(Object.entries({ ...hechos, [key]: Date.now() }).filter(([, t]) => t > limite));
    setHechos(n);
    try { localStorage.setItem(CONTACTADOS, JSON.stringify(n)); } catch { /* sin almacenamiento */ }
  };
  return (
    <section className="card cg-panel ancho cg-sugerencias">
      <div className="cg-panel-head"><h3>💌 Te extrañamos</h3><span className="muted small">{visibles.length}</span></div>
      <p className="muted">Venían seguido y faltaron a los últimos servicios. Un mensaje a tiempo ayuda mucho. Solo lo ven los pastores.</p>
      {visibles.slice(0, 8).map(({ p, faltas, ultima }) => {
        const tel = fichas.get(p.key)?.telefono;
        return (
          <div key={p.key} className="cg-item cg-sugerencia">
            <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="md" />
            <button type="button" className="cg-quien cg-boton-quien" onClick={() => ir(p.key)}>
              <span className="cg-nombre">{nombreDe(p)}</span>
              <span className="cg-meta">Faltó a {faltas} servicios seguidos{ultima ? ` · vino por última vez el ${corto(ultima)}` : ''}</span>
            </button>
            <span className="cg-row cg-sug-acciones">
              <a className="btn small primary" href={linkWhatsApp(tel, saludoExtranamos(p, iglesia))} target="_blank" rel="noreferrer">{tel ? 'Escribirle' : 'WhatsApp'}</a>
              <button type="button" className="btn small ghost" onClick={() => contactado(p.key)}>Ya lo contacté</button>
            </span>
          </div>
        );
      })}
    </section>
  );
}

const CERRAR_DATOS_MIEMBROS = 'congrega.datosMiembros.cerrado';
const camposPendientes = (p, ficha = {}) => [
  ...(!p.rangoEdad ? ['Rango de edad'] : []),
  ...(!ficha.telefono?.trim() ? ['Celular'] : []),
  ...(!ficha.email?.trim() ? ['Correo'] : []),
  ...(!ficha.comuna?.trim() ? ['Comuna'] : []),
  ...(!ficha.region?.trim() ? ['Región'] : []),
  ...(!ficha.fechaLlegada ? ['Fecha de llegada'] : []),
].slice(0, 6);

/** Sugerencia privada para que Administración complete una ficha y pueda saltar a otra. */
function SugerirDatosMiembros({ people, fichas, churchId, myUid }) {
  const claveCierre = `${CERRAR_DATOS_MIEMBROS}:${churchId || 'iglesia'}:${myUid || 'admin'}`;
  const [cerrado, setCerrado] = useState(() => { try { return localStorage.getItem(claveCierre) === '1'; } catch { return false; } });
  const [saltados, setSaltados] = useState(() => new Set());
  const pendientes = people.filter((p) => activo(p) && esMiembro(p)).map((p) => ({ p, campos: camposPendientes(p, fichas.get(p.key) || {}) })).filter((x) => x.campos.length);
  const visibles = pendientes.filter((x) => !saltados.has(x.p.key));
  const actual = visibles[0];
  if (cerrado || !actual) return null;
  const cerrar = () => { try { localStorage.setItem(claveCierre, '1'); } catch { /* sin almacenamiento */ } setCerrado(true); };
  return (
    <section className="card cg-panel">
      <div className="cg-panel-head"><h3>Completar datos de miembros</h3><button type="button" className="btn small ghost" onClick={cerrar}>Cerrar</button></div>
      <p className="muted">Hay datos sin completar en esta ficha. Agrega solo lo que conozcas.</p>
      <div className="cg-rec">
        <span className="cg-quien"><span className="cg-nombre">{nombreDe(actual.p)}</span><span className="cg-meta">Falta: {actual.campos.join(' · ')}</span></span>
      </div>
      <div className="cg-row">
        <Link className="btn small primary" to={`/congrega/personas/${actual.p.key}?editar=1`}>Agregar datos</Link>
        <button type="button" className="btn small ghost" onClick={() => setSaltados((s) => new Set([...s, actual.p.key]))}>Saltar</button>
        <span className="muted small">{saltados.size + 1} de {pendientes.length}</span>
      </div>
    </section>
  );
}

function Recordatorio({ r, titulo, sub, onClick }) {
  return (
    <button type="button" className="cg-rec" onClick={onClick}>
      <span className={`cg-dia${r.diff === 0 ? ' hoy' : ''}`}><b>{r.next.getDate()}</b><small>{r.next.toLocaleDateString('es-CL', { month: 'short' }).replace('.', '')}</small></span>
      <span className="cg-quien"><span className="cg-nombre">{titulo}</span><span className="cg-meta">{sub}</span></span>
    </button>
  );
}

export default function Inicio() {
  const { people, events = [], asistencia, fichas, familias, churchId, myUid, verPrivado: isAdmin, verClasificacion, verAsistencia: marca, pastor, asisAdmin, verGraficos, aplicarCambio, admin, church, inactivos } = useCongrega();
  const [quienes, setQuienes] = useState(null);
  // El círculo para ver y editar a las personas de cada gráfico: Administrativo de asistencia, Pastor y Administrador.
  const ver = pastor || asisAdmin;
  const porKey = new Map(people.map((p) => [p.key, p]));
  const navigate = useNavigate();
  const hoy = todayISO();
  const activos = people.filter(activo);
  // Igual que la lista de Personas y el lobby: las visitas se cuentan aparte.
  const participan = activos.filter((p) => p.tipo !== 'Visita');
  const conteo = new Map(); asistencia.forEach((a) => conteo.set(a.eventId, (conteo.get(a.eventId) || 0) + 1));
  const evs = events.filter((e) => e.date && e.date <= hoy && conteo.has(e.id)).sort((a, b) => b.date.localeCompare(a.date));
  // Se compara con el anterior del mismo tipo: una reunión de oración no se mide contra un domingo.
  const ult = evs[0]; const ant = ult && evs.slice(1).find((e) => tipoEvento(e) === tipoEvento(ult));
  const nUlt = ult ? conteo.get(ult.id) : 0;
  const mes = hoy.slice(0, 7);
  const visitasMes = people.filter((p) => p.tipo === 'Visita' && (p.primeraVisita || '').slice(0, 7) === mes).length;
  const proxEventos = proximosDeAdora(events, hoy).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);

  // Cumpleaños: la fecha completa (ficha privada) o el "MM-DD" visible que cada uno pone en Adora.
  const cumple = proximas(activos.map((p) => ({ p, fecha: fichas.get(p.key)?.fechaNacimiento || p.birthday })), VENTANA_CUMPLE, new Date(), 1);
  const anivRaw = isAdmin ? proximas(activos.map((p) => ({ p, fecha: fichas.get(p.key)?.aniversario })), VENTANA_ANIVERSARIO, new Date(), 1) : [];
  const parejas = new Map();
  anivRaw.forEach((a) => { const k = `${a.p.familiaId || a.p.key}|${a.next.getTime()}`; if (!parejas.has(k)) parejas.set(k, { ...a, nombres: [] }); parejas.get(k).nombres.push(a.p.nombre || a.p.name); });

  const vinieronA = (id) => [...asistencia.values()].filter((a) => a.eventId === id).map((a) => porKey.get(a.personKey)).filter(Boolean);
  // El promedio del mes es del Servicio de Adoración (culto), la reunión principal; si no hay, de todos los eventos.
  const porTipo = resumenPorTipo(evs, conteo);
  const filtroTipo = porTipo.some((r) => r.k === 'culto') ? 'culto' : 'todos';
  const evsTipo = filtroTipo === 'todos' ? evs : evs.filter((e) => tipoEvento(e) === filtroTipo);
  const padFecha = (n) => String(n).padStart(2, '0');
  const ir = (k) => navigate(`/congrega/personas/${k}`);
  const delta = ult && ant ? nUlt - conteo.get(ant.id) : null;
  // Promedio mensual (del tipo de reunión principal). Si este mes aún no tiene registros, muestra el mes pasado.
  const promMes = (ym) => { const xs = evsTipo.filter((e) => e.date.slice(0, 7) === ym); return xs.length ? { n: xs.length, v: Math.round(xs.reduce((t, e) => t + conteo.get(e.id), 0) / xs.length) } : null; };
  const mesAntes = (ym) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${padFecha(m - 1)}`; };
  const nombreMes = (ym) => new Date(`${ym}-15T12:00:00`).toLocaleDateString('es-CL', { month: 'long' });
  const mesProm = promMes(mes) ? mes : mesAntes(mes);
  const pm = promMes(mesProm); const pmAnt = promMes(mesAntes(mesProm));
  const deltaMes = pm && pmAnt ? pm.v - pmAnt.v : null;

  return (
    <div className="cg-stack">
      <div className="page-head"><div><h1>Mi iglesia</h1><p className="muted">Personas y asistencia de la iglesia</p></div></div>
      <div className="cg-accesos">{verGraficos && <AccesoGraficos />}<AccesoOracion /><AccesoAgenda /></div>
      <div className="datos-grid">
        <div className="card dato cg-dato-ver">{ver && ult && <VerQuienes titulo={`Asistencia ${corto(ult.date)}`} grupos={[{ label: ult.name || 'Evento', ps: vinieronA(ult.id) }]} onAbrir={setQuienes} />}<strong>{ult ? nUlt : '—'}</strong><span>{ult ? `Asistencia ${corto(ult.date)} · ${etiquetaTipo(tipoEvento(ult))}` : marca ? 'Sin asistencia registrada' : 'Asistencia (solo quienes la marcan)'}</span>
          {delta != null && <span className={`cg-delta ${delta >= 0 ? 'sube' : 'baja'}`}>{delta > 0 ? `▲ ${delta} más` : delta < 0 ? `▼ ${-delta} menos` : 'Igual'} que la vez anterior</span>}</div>
        <div className="card dato"><strong>{pm ? pm.v : '—'}</strong><span>Promedio de {nombreMes(mesProm)}{filtroTipo !== 'todos' ? ` · ${etiquetaTipo(filtroTipo)}` : ''}{pm ? ` (${pm.n} ${pm.n === 1 ? 'evento' : 'eventos'})` : ''}</span>
          {deltaMes != null && <span className={`cg-delta ${deltaMes >= 0 ? 'sube' : 'baja'}`}>{deltaMes > 0 ? `▲ ${deltaMes} más` : deltaMes < 0 ? `▼ ${-deltaMes} menos` : 'Igual'} que {nombreMes(mesAntes(mesProm))}</span>}</div>
        <Link className="card dato" to="/congrega/personas"><strong>{isAdmin || inactivos ? participan.length : '—'}</strong><span>Personas activas{isAdmin ? ` · ${participan.filter(esMiembro).length} miembros` : ''} ›</span></Link>
        <div className="card dato cg-dato-ver">{ver && visitasMes > 0 && <VerQuienes titulo="Visitas nuevas este mes" grupos={[{ label: 'Visitas', ps: people.filter((p) => p.tipo === 'Visita' && (p.primeraVisita || '').slice(0, 7) === mes) }]} onAbrir={setQuienes} />}<strong>{verClasificacion ? visitasMes : '—'}</strong><span>Visitas nuevas este mes</span></div>
      </div>
      <div className="cg-dash">
        {admin && <EnlazarCuentas />}
        {pastor && <TeExtranamos lista={teExtranamos({ people: activos, asistencia, events, hoy, tipoDe: tipoEvento })} fichas={fichas} iglesia={church?.name} ir={ir} />}
        {isAdmin && <SugerirDatosMiembros people={people} fichas={fichas} churchId={churchId} myUid={myUid} />}
        {ver && <Sugerencias lista={sugerencias({ people, fichas, asistencia, events, hoy })} porKey={porKey} aplicar={aplicarCambio} />}
        <section className="card cg-panel"><h3>Cumpleaños próximos</h3><p className="muted">Desde ayer hasta los próximos {VENTANA_CUMPLE} días</p>
          {cumple.length ? cumple.slice(0, 8).map((c) => <Recordatorio key={c.p.key} r={c} titulo={nombreDe(c.p)} sub={`${cuando(c.diff)}${c.anos ? ` · ${c.diff < 0 ? 'cumplió' : 'cumple'} ${c.anos}` : ''}`} onClick={() => ir(c.p.key)} />) : <div className="muted cg-vacio">Nadie está de cumpleaños esta semana.</div>}
        </section>
        {isAdmin && (
          <section className="card cg-panel"><h3>Aniversarios de matrimonio</h3><p className="muted">Desde ayer hasta los próximos {VENTANA_ANIVERSARIO} días</p>
            {parejas.size ? [...parejas.values()].slice(0, 8).map((a) => {
              const fam = a.p.familiaId && familias.get(a.p.familiaId);
              return <Recordatorio key={`${a.p.key}${a.diff}`} r={a} titulo={`${a.nombres.join(' y ')}${fam ? ` · ${fam.name}` : ''}`} sub={`${cuando(a.diff)}${a.anos ? ` · ${a.anos} ${a.anos === 1 ? 'año' : 'años'} de casados` : ''}`} onClick={() => ir(a.p.key)} />;
            }) : <div className="muted cg-vacio">No hay aniversarios en los próximos 15 días.</div>}
          </section>
        )}
        <section className="card cg-panel"><h3>Próximos eventos</h3><p className="muted">Los mismos eventos de Adora</p>
          {proxEventos.length ? proxEventos.map((e) => (
            <button type="button" key={e.id} className="cg-rec" onClick={() => navigate(`/eventos/${e.id}`)}>
              <span className="cg-dia"><b>{Number(e.date.slice(8))}</b><small>{corto(e.date).split(' ')[1]}</small></span>
              <span className="cg-quien"><span className="cg-nombre">{e.name || 'Evento'}</span><span className="cg-meta">{e.time || ''}</span></span>
            </button>
          )) : <div className="muted cg-vacio">No hay eventos próximos.</div>}
        </section>
      </div>
      <ListaQuienes abierto={quienes} onCerrar={() => setQuienes(null)} />
    </div>
  );
}
