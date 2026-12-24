// Listas de personas y correos a una lista (como en Planning Center People).
// Solo Administrador y Pastor (los que ya ven los correos de las fichas). El correo sale desde el Gmail
// de quien envía, con todos en copia oculta: la app no envía nada por su cuenta.
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { auth } from '../lib/firebase.js';
import { Avatar } from '../components/Avatares.jsx';
import { RANGOS, TIPOS, nombreDe, nombreTipo, norm, useCongrega } from './datos.jsx';
import { FILTROS_BASE, GENEROS, SEMANAS, destinatarios, enGrupos, enlaceGmail, enlaceMailto, limpiarLista, personasDe, resumenFiltros } from './listas.js';

function useDatosListas() {
  const c = useCongrega();
  const datos = useMemo(() => ({ people: c.people, fichas: c.fichas, asistencia: [...c.asistencia.values()], hoy: new Date() }), [c.people, c.fichas, c.asistencia]);
  return { c, datos };
}

const fecha = (ms) => new Date(ms).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' });

export function Listas() {
  const { c, datos } = useDatosListas();
  const filas = [...c.listas].sort((a, b) => norm(a.nombre).localeCompare(norm(b.nombre)))
    .map((l) => ({ l, ps: personasDe(l, datos) }));
  return (
    <div className="cg-stack">
      <Link className="cg-izq small" to="/congrega/personas">‹ Personas</Link>
      <div className="page-head">
        <h1>Listas</h1>
        <Link className="btn primary" to="/congrega/listas/nueva">+ Nueva lista</Link>
      </div>
      <div className="card cg-lista" role="list">
        {filas.length ? filas.map(({ l, ps }) => (
          <Link key={l.id} className="cg-item" role="listitem" to={`/congrega/listas/${l.id}`}>
            <span className={`cg-lista-icono ${l.tipo === 'auto' ? 'auto' : 'mano'}`} aria-hidden="true">{l.tipo === 'auto' ? '⚡' : '✋'}</span>
            <span className="cg-quien">
              <span className="cg-nombre">{l.nombre}</span>
              <span className="cg-meta">
                <span className={`cg-chip${l.tipo === 'auto' ? ' auto' : ' mano'}`}>{l.tipo === 'auto' ? 'Automática' : 'Elegida a mano'}</span>
                {l.tipo === 'auto' && resumenFiltros(l.filtros).slice(0, 2).map((x) => <span key={x} className="cg-chip">{x}</span>)}
              </span>
            </span>
            <span className="cg-lista-n"><strong>{ps.length}</strong><span>{ps.length === 1 ? 'persona' : 'personas'}</span></span>
          </Link>
        )) : <div className="muted cg-vacio">Todavía no hay listas. Crea la primera con + Nueva lista.</div>}
      </div>
      <p className="muted small">⚡ <strong>Automática</strong>: se arma y se actualiza sola según los filtros. ✋ <strong>A mano</strong>: tú eliges a cada persona.</p>
      {c.envios.length > 0 && (
        <fieldset className="card cg-stack"><legend>Últimos correos</legend>
          {c.envios.slice(0, 6).map((e) => (
            <div key={e.id} className="small"><strong>{e.asunto || 'Sin asunto'}</strong> <span className="muted">· {e.lista} · {e.n} {e.n === 1 ? 'persona' : 'personas'} · {fecha(e.at)}{e.porNombre ? ` · ${e.porNombre}` : ''}</span></div>
          ))}
        </fieldset>
      )}
    </div>
  );
}

function Pildoras({ opciones, valor, onChange, multiple = false }) {
  const activa = (v) => (multiple ? (valor || []).includes(v) : valor === v);
  const tocar = (v) => {
    if (!multiple) return onChange(v);
    const a = valor || [];
    return onChange(a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
  };
  return (
    <div className="cg-tags">
      {opciones.map(([v, l]) => <button key={v} type="button" className="cg-tag" aria-pressed={activa(v)} onClick={() => tocar(v)}>{l}</button>)}
    </div>
  );
}

function Filtro({ titulo, children }) {
  return <div className="cg-filtro"><span className="cg-filtro-t">{titulo}</span>{children}</div>;
}

export function EditarLista() {
  const { id } = useParams();
  const nueva = id === 'nueva';
  const navigate = useNavigate();
  const { c, datos } = useDatosListas();
  const guardada = c.listas.find((l) => l.id === id);
  const [l, setL] = useState(null);
  const [buscar, setBuscar] = useState('');
  const [ver, setVer] = useState(false);
  const [msg, setMsg] = useState('');
  const [guardando, setGuardando] = useState(false);
  if (!nueva && !guardada) return <div className="card">{c.listas.length ? 'Esta lista ya no existe.' : 'Cargando…'} <Link to="/congrega/listas">Volver a Listas</Link></div>;
  const actual = l || (nueva ? { nombre: '', tipo: 'auto', filtros: { ...FILTROS_BASE }, incluir: [], excluir: [] } : { ...guardada, filtros: { ...FILTROS_BASE, ...(guardada.filtros || {}) } });
  const cambio = (x) => setL({ ...actual, ...x });
  const fil = (x) => cambio({ filtros: { ...actual.filtros, ...x } });
  const ps = personasDe(actual, datos);
  const enLista = new Set(ps.map((p) => p.key));
  const { reciben } = destinatarios(ps, c.fichas, c.cuentas);
  const ministerios = [...new Set(c.people.flatMap((p) => p.teams || []))].sort((a, b) => a.localeCompare(b, 'es'));
  const q = norm(buscar);
  const encontrados = q ? c.people.filter((p) => !enLista.has(p.key) && norm(`${nombreDe(p)} ${p.apodo || ''}`).includes(q)).slice(0, 8) : [];
  const sumar = (k) => cambio({ incluir: [...new Set([...(actual.incluir || []), k])], excluir: (actual.excluir || []).filter((x) => x !== k) });
  const quitar = (k) => cambio({ incluir: (actual.incluir || []).filter((x) => x !== k), excluir: actual.tipo === 'auto' ? [...new Set([...(actual.excluir || []), k])] : (actual.excluir || []) });
  const sinCambios = !l && !nueva;

  const guardar = async () => {
    setGuardando(true); setMsg('');
    try {
      const nuevoId = await c.guardarLista(nueva ? null : id, limpiarLista(actual, c.myUid));
      setL(null);
      if (nueva) navigate(`/congrega/listas/${nuevoId}`, { replace: true });
      setMsg('Lista guardada.');
      return nuevoId;
    } catch (e) { setMsg(`No se pudo guardar: ${e.message}`); return null; } finally { setGuardando(false); }
  };
  const enviar = async () => {
    const lid = sinCambios ? id : await guardar();
    if (lid) navigate(`/congrega/listas/${lid}/correo`);
  };
  const borrar = async () => {
    if (!window.confirm(`¿Eliminar la lista "${actual.nombre}"? Las personas no se borran.`)) return;
    await c.borrarLista(id); navigate('/congrega/listas', { replace: true });
  };

  return (
    <div className="cg-stack">
      <Link className="cg-izq small" to="/congrega/listas">‹ Listas</Link>
      <input className="cg-lista-nombre" value={actual.nombre} onChange={(e) => cambio({ nombre: e.target.value })} placeholder="Nombre de la lista (ej. Jóvenes)" maxLength={60} aria-label="Nombre de la lista" />
      <div className="cg-seg cg-izq" role="group" aria-label="Tipo de lista">
        <button type="button" aria-pressed={actual.tipo === 'auto'} onClick={() => cambio({ tipo: 'auto' })}>⚡ Automática</button>
        <button type="button" aria-pressed={actual.tipo !== 'auto'} onClick={() => cambio({ tipo: 'manual', incluir: actual.tipo === 'auto' ? ps.map((p) => p.key) : actual.incluir, excluir: [] })}>✋ A mano</button>
      </div>
      {actual.tipo === 'auto' ? (
        <fieldset className="card cg-stack"><legend>Incluir a quienes…</legend>
          <Filtro titulo="Estado"><Pildoras valor={actual.filtros.estado} onChange={(v) => fil({ estado: v })} opciones={[['activos', 'Activos'], ['inactivos', 'Inactivos'], ['todos', 'Todos']]} /></Filtro>
          <Filtro titulo="Miembro"><Pildoras valor={actual.filtros.miembro} onChange={(v) => fil({ miembro: v })} opciones={[['', 'Cualquiera'], ['si', 'Miembros'], ['no', 'No miembros']]} /></Filtro>
          <Filtro titulo="Asistencia">
            <Pildoras valor={actual.filtros.asistencia} onChange={(v) => fil({ asistencia: v })} opciones={[['', 'Cualquiera'], ['vino', 'Vinieron en las últimas…'], ['novino', 'No vienen hace…']]} />
            {actual.filtros.asistencia && <Pildoras valor={Number(actual.filtros.semanas)} onChange={(v) => fil({ semanas: v })} opciones={SEMANAS.map((s) => [s, `${s} semanas`])} />}
          </Filtro>
          <Filtro titulo="Asistencia habitual"><Pildoras multiple valor={actual.filtros.habitual} onChange={(v) => fil({ habitual: v })} opciones={TIPOS.map((t) => [t, nombreTipo(t)])} /></Filtro>
          <Filtro titulo="Edad"><Pildoras multiple valor={actual.filtros.edades} onChange={(v) => fil({ edades: v })} opciones={RANGOS.map((t) => [t, t])} /></Filtro>
          <Filtro titulo="Género"><Pildoras multiple valor={actual.filtros.generos} onChange={(v) => fil({ generos: v })} opciones={GENEROS.map((g) => [g, g === 'Femenino' ? 'Mujeres' : 'Hombres'])} /></Filtro>
          {ministerios.length > 0 && <Filtro titulo="Ministerio"><Pildoras multiple valor={actual.filtros.ministerios} onChange={(v) => fil({ ministerios: v })} opciones={ministerios.map((m) => [m, m])} /></Filtro>}
          <label className="cg-check-linea small"><input type="checkbox" className="cg-checkbox" checked={actual.filtros.soloContacto === true} onChange={(e) => fil({ soloContacto: e.target.checked })} /> Uno por familia (solo el contacto principal)</label>
          <p className="muted small">Si no eliges nada en un filtro, no se usa. Las visitas de una sola vez no entran, salvo que elijas "Visita".</p>
        </fieldset>
      ) : null}
      <fieldset className="card cg-stack"><legend>{actual.tipo === 'auto' ? 'Sumar personas a mano' : 'Personas de la lista'}</legend>
        <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar persona para sumar…" aria-label="Buscar persona para sumar" />
        {encontrados.length > 0 && (
          <div className="cg-lista" role="list">
            {encontrados.map((p) => (
              <button key={p.key} type="button" className="cg-item" role="listitem" onClick={() => { sumar(p.key); setBuscar(''); }}>
                <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="md" />
                <span className="cg-quien"><span className="cg-nombre">{nombreDe(p)}</span></span>
                <span className="btn small">+ Sumar</span>
              </button>
            ))}
          </div>
        )}
        {actual.tipo === 'auto' && (actual.excluir || []).length > 0 && <p className="muted small">{actual.excluir.length} {actual.excluir.length === 1 ? 'persona sacada' : 'personas sacadas'} a mano. <button type="button" className="btn small ghost" onClick={() => cambio({ excluir: [] })}>Devolverlas</button></p>}
      </fieldset>
      <div className="card cg-stack">
        <div className="cg-row cg-entre">
          <div><strong>{ps.length} {ps.length === 1 ? 'persona' : 'personas'}</strong><div className="muted small">{reciben.length} con correo</div></div>
          <button type="button" className="btn small" aria-expanded={ver} onClick={() => setVer(!ver)}>{ver ? 'Ocultar' : 'Ver personas'}</button>
        </div>
        {ver && (
          <div className="cg-lista" role="list">
            {ps.length ? ps.sort((a, b) => norm(nombreDe(a)).localeCompare(norm(nombreDe(b)))).map((p) => (
              <div key={p.key} className="cg-item" role="listitem">
                <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="md" />
                <Link className="cg-quien" to={`/congrega/personas/${p.key}`}><span className="cg-nombre">{nombreDe(p)}</span></Link>
                <button type="button" className="btn small ghost" onClick={() => quitar(p.key)} aria-label={`Sacar a ${nombreDe(p)} de la lista`}>Sacar</button>
              </div>
            )) : <div className="muted cg-vacio">Nadie cumple estos filtros.</div>}
          </div>
        )}
      </div>
      {msg && <div className={`cg-aviso${msg.startsWith('No') ? '' : ' ok'}`} role="status">{msg}</div>}
      <div className="cg-row">
        <button type="button" className="btn" disabled={guardando || sinCambios} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        <button type="button" className="btn primary" disabled={guardando || !ps.length} onClick={enviar}>✉ Enviar correo</button>
        {!nueva && <button type="button" className="btn ghost" onClick={borrar}>Eliminar lista</button>}
      </div>
    </div>
  );
}

export function CorreoLista() {
  const { id } = useParams();
  const { c, datos } = useDatosListas();
  const l = c.listas.find((x) => x.id === id);
  const [asunto, setAsunto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [registrado, setRegistrado] = useState(false);
  const [msg, setMsg] = useState('');
  const [verFaltan, setVerFaltan] = useState(false);
  if (!l) return <div className="card">{c.listas.length ? 'Esta lista ya no existe.' : 'Cargando…'} <Link to="/congrega/listas">Volver a Listas</Link></div>;
  const ps = personasDe(l, datos);
  const { reciben, sinCorreo, noQuieren } = destinatarios(ps, c.fichas, c.cuentas);
  const grupos = enGrupos(reciben.map((r) => r.email));
  const yo = auth.currentUser?.email || '';
  const anotar = () => {
    if (registrado) return;
    setRegistrado(true);
    c.registrarEnvio(l, asunto, reciben.length).catch(() => {});
  };
  const copiar = async () => {
    try { await navigator.clipboard.writeText(reciben.map((r) => r.email).join(', ')); setMsg('Correos copiados. Pégalos en "CCO" de tu correo.'); } catch { setMsg('No se pudo copiar.'); }
  };
  return (
    <div className="cg-stack">
      <Link className="cg-izq small" to={`/congrega/listas/${id}`}>‹ {l.nombre}</Link>
      <h1 className="cg-titulo">Correo a la lista</h1>
      <div className="cg-correo-cifras">
        <div className="ok"><strong>{reciben.length}</strong>recibirán</div>
        <button type="button" className="no" onClick={() => setVerFaltan(!verFaltan)} aria-expanded={verFaltan}><strong>{sinCorreo.length}</strong>sin correo</button>
        <button type="button" onClick={() => setVerFaltan(!verFaltan)} aria-expanded={verFaltan}><strong>{noQuieren.length}</strong>no quieren correos</button>
      </div>
      {verFaltan && (sinCorreo.length + noQuieren.length > 0) && (
        <div className="card cg-stack small">
          {sinCorreo.length > 0 && <div><strong>Sin correo:</strong> {sinCorreo.map((p, i) => <span key={p.key}>{i ? ', ' : ''}<Link to={`/congrega/personas/${p.key}`}>{nombreDe(p)}</Link></span>)}</div>}
          {noQuieren.length > 0 && <div><strong>Pidieron no recibir correos:</strong> {noQuieren.map((p) => nombreDe(p)).join(', ')}</div>}
        </div>
      )}
      <label className="cg-stack cg-campo-correo"><span className="cg-filtro-t">Asunto</span><input value={asunto} onChange={(e) => setAsunto(e.target.value)} maxLength={150} placeholder="Ej. Retiro de familias" /></label>
      <label className="cg-stack cg-campo-correo"><span className="cg-filtro-t">Mensaje</span><textarea value={mensaje} onChange={(e) => setMensaje(e.target.value)} rows={9} placeholder={'Hola hermanos:\n\n…'} /></label>
      {reciben.length === 0 ? <div className="cg-aviso">Nadie de esta lista tiene correo para recibir.</div> : (
        <div className="cg-stack">
          {grupos.map((g, i) => (
            <a key={i} className="btn primary cg-correo-btn" href={enlaceGmail({ para: yo, cco: g, asunto, mensaje })} target="_blank" rel="noreferrer" onClick={anotar}>
              ✉ Abrir en Gmail para enviar{grupos.length > 1 ? ` (grupo ${i + 1} de ${grupos.length}, ${g.length})` : ''}
            </a>
          ))}
          <div className="cg-row">
            {grupos.map((g, i) => <a key={i} className="btn small" href={enlaceMailto({ para: yo, cco: g, asunto, mensaje })} onClick={anotar}>Otra app de correo{grupos.length > 1 ? ` (${i + 1})` : ''}</a>)}
            <button type="button" className="btn small" onClick={copiar}>Copiar los correos</button>
          </div>
        </div>
      )}
      {msg && <div className="cg-aviso info" role="status">{msg}</div>}
      <p className="muted small">Se abre tu Gmail con el correo listo y todos en copia oculta (CCO): nadie ve el correo de otro y las respuestas te llegan a ti. Revisa y presiona Enviar. Quien pidió no recibir correos queda fuera (Ley 21.719). La app guarda cuándo y a qué lista se envió, no las direcciones.</p>
    </div>
  );
}
