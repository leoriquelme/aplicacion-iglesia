// Estación de asistencia: pantalla completa para un teléfono o tablet en la entrada.
// Se abre desde la pestaña Hoy tocando el servicio (/asistencia/marcar?ev=ID) de la app Asistencia.
// Letra grande, fotos y un toque para marcar. Si la persona tiene familia, se abre su familia.
// Avisa los cumpleaños y aniversarios de la semana.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { fechaCorta, formatLong, todayISO } from '../lib/dates.js';
import { activo, nombreDe, norm, useCongrega } from './datos.jsx';
import { celebraciones, coincide, marcadoDe } from './marcado.js';
import { Contador, Familia, useEvento } from './Asistencia.jsx';
import VisitaNueva, { nombreConFamilia } from './VisitaNueva.jsx';
import { Avatar } from '../components/Avatares.jsx';
import { TIPOS_ASISTENCIA } from './unir.js';

// "Ocultar a los que ya marqué": se recuerda en este equipo.
const OCULTAR = 'cg-estacion-ocultar-presentes';
const leerOcultar = () => { try { return localStorage.getItem(OCULTAR) === '1'; } catch { return false; } };

export default function Estacion() {
  const ctx = useCongrega();
  const { people, familias, marca, sinTipo } = ctx;
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const elegido = ctx.events?.find((e) => e.id === params.get('ev'));
  const porDefecto = useEvento();
  const ev = elegido || (ctx.asisAdmin ? porDefecto.ev : null);
  const { opciones, setEventId } = porDefecto;
  const [buscar, setBuscar] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [ocultar, setOcultar] = useState(leerOcultar);
  const [familia, setFamilia] = useState(null);
  const [visita, setVisita] = useState(null);
  const [error, setError] = useState('');
  const [nuevas, setNuevas] = useState(null); // visitas de hoy por decidir al cerrar: { key: 'iglesia' | 'visita' }
  const [completa, setCompleta] = useState(Boolean(document.fullscreenElement));
  useEffect(() => {
    const f = () => setCompleta(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);

  if (!marca) {
    return <div className="cg-estacion"><div className="card"><p>Para marcar asistencia necesitas estar en el equipo de asistencia.</p><Link className="btn" to="/asistencia">Volver</Link></div></div>;
  }
  if (!ev) {
    return <div className="cg-estacion"><div className="card"><p>Elige el evento y toca su botón en la pestaña <strong>Hoy</strong>.</p><Link className="btn" to="/asistencia">Ir a Hoy</Link></div></div>;
  }

  const m = marcadoDe(ctx, ev, setError);
  const q = norm(buscar);
  // Al buscar, el Coordinador también encuentra a los inactivos (por si alguien volvió); el equipo no los ve.
  const base = people.filter((p) => (q ? coincide(p, q, familias) && (ctx.asisAdmin || activo(p) || m.presentes.has(p.key)) : activo(p) || m.presentes.has(p.key)));
  const nPresentes = base.filter((p) => m.presentes.has(p.key)).length;
  const nAyudando = base.filter((p) => m.presentes.has(p.key) && m.tipoDe(p) === 'colaborador').length;
  // Al buscar siempre aparecen los ya marcados: si no, parecería que la persona no está y se agregaría como visita.
  const escondiendo = ocultar && filtro === 'todos' && !q;
  const cambiarOcultar = (si) => { setOcultar(si); try { localStorage.setItem(OCULTAR, si ? '1' : '0'); } catch { /* sin almacenamiento */ } };
  const lista = base.filter((p) => (filtro === 'presentes' ? m.presentes.has(p.key) : filtro === 'ausentes' ? !m.presentes.has(p.key)
    : filtro === 'ayudando' ? m.presentes.has(p.key) && m.tipoDe(p) === 'colaborador' : !escondiendo || !m.presentes.has(p.key)))
    .sort((a, b) => norm(nombreDe(a)).localeCompare(norm(nombreDe(b))));
  // Un toque marca a la persona y a toda su familia; después se puede quitar a quien no vino.
  const tocar = (p) => {
    const parientes = m.familiaDe(p);
    if (!m.presentes.has(p.key) && parientes.length) { m.marcarVarios([p.key, ...parientes.map((x) => x.key)]); setFamilia(p); return; }
    m.toggle(p);
  };
  const hoy = todayISO();
  const fiesta = (p) => celebraciones(p, ev.date || hoy);
  const festejados = people.filter((p) => activo(p) && fiesta(p).length);
  const visitasNuevas = people.filter((p) => p.tipo === 'Visita' && activo(p) && m.presentes.has(p.key) && (p.primeraVisita || '') === (ev.date || ''));
  const cerrar = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    navigate('/asistencia', { state: { cerrado: { nombre: ev.name || 'Evento', n: m.presentes.size } } });
  };
  const guardarNuevas = async () => {
    try {
      for (const p of visitasNuevas) if (nuevas[p.key] === 'iglesia') await ctx.aplicarCambio(p, { tipo: 'Ocasional' });
      setNuevas(null); cerrar();
    } catch { setError('No se pudo guardar. Inténtalo de nuevo.'); setNuevas(null); }
  };
  const pantallaCompleta = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});

  return (
    <div className="cg-estacion">
      <header className="cg-estacion-head">
        <Link className="btn ghost" to="/asistencia" onClick={() => document.fullscreenElement && document.exitFullscreen().catch(() => {})}>← Salir</Link>
        <div className="cg-grow">
          {ctx.asisAdmin && !elegido ? (
            <select value={ev.id} onChange={(e) => setEventId(e.target.value)} aria-label="Evento">
              {opciones.map((e) => <option key={e.id} value={e.id}>{fechaCorta(e.date)} · {e.name || 'Evento'}</option>)}
            </select>
          ) : <strong className="cg-estacion-evento">{ev.name || 'Evento'}</strong>}
          <div className="muted">{formatLong(ev.date)}</div>
        </div>
        <Contador m={m} />
      </header>
      <div className="cg-estacion-buscar">
        <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Busca por nombre o apellido…" aria-label="Buscar persona" autoFocus />
        {document.documentElement.requestFullscreen && <button type="button" className="btn ghost" onClick={pantallaCompleta}>{completa ? 'Salir de pantalla completa' : 'Pantalla completa'}</button>}
        <div className="cg-seg cg-estacion-filtros" role="group" aria-label="Mostrar">
          {[['todos', 'Todos', base.length], ['ausentes', 'Ausentes', base.length - nPresentes], ['presentes', 'Presentes', nPresentes], ['ayudando', 'Equipo', nAyudando]].map(([k, l, n]) => (
            <button key={k} type="button" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{l} <span className="cg-filtro-n">{n}</span></button>
          ))}
        </div>
        {filtro === 'todos' && (
          <label className="cg-estacion-ocultar">
            <input type="checkbox" role="switch" className="interruptor" checked={ocultar} onChange={(e) => cambiarOcultar(e.target.checked)} />
            <span>Ocultar a los ya presentes</span>
            {escondiendo && nPresentes > 0 && <span className="muted">{nPresentes === 1 ? '1 oculto' : `${nPresentes} ocultos`}</span>}
          </label>
        )}
      </div>
      {festejados.length > 0 && (
        <div className="cg-fiestas" aria-label="Cumpleaños y aniversarios de la semana">
          {festejados.map((p) => fiesta(p).map((f) => (
            <button key={p.key + f.tipo} type="button" className={`cg-fiesta${f.dias === 0 ? ' hoy' : ''}`} onClick={() => setBuscar(nombreDe(p))}>
              {f.icono} <strong>{nombreDe(p)}</strong> · {f.cuando}
            </button>
          )))}
        </div>
      )}
      {error && <div className="cg-aviso" role="alert">{error}</div>}
      {sinTipo && <div className="cg-aviso">La asistencia se guarda, pero no si vino como Equipo o Visita. Recarga la app; si sigue igual, avísale al Administrador.</div>}
      {ctx.sinInvitado && <div className="cg-aviso">La visita quedó anotada, pero no con quién vino. Avísale al Administrador: falta actualizar las reglas de la app.</div>}
      <div className="cg-estacion-grid">
        {lista.map((p) => {
          const presente = m.presentes.has(p.key);
          const tipo = presente ? m.tipoDe(p) : '';
          const ayuda = tipo === 'colaborador';
          const fam = p.familiaId && familias.get(p.familiaId);
          const con = presente && m.vinoCon(p);
          return (
            <div key={p.key} className="cg-tarjeta-caja">
              <button type="button" className={`cg-tarjeta${presente ? ' presente' : ''}${presente && ayuda ? ' ayudando' : ''}`} aria-pressed={presente} onClick={() => tocar(p)}>
                <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="xl" />
                <span className="cg-tarjeta-nombre">{nombreDe(p)}</span>
                <span className="cg-tarjeta-meta">{presente ? (ayuda ? '✓ Presente · equipo' : '✓ Presente') : fam ? fam.name : ' '}</span>
                {con && <span className="cg-tarjeta-con">Vino con {nombreDe(con)}</span>}
                {fiesta(p).map((f) => <span key={f.tipo} className={`cg-tarjeta-fiesta${f.dias === 0 ? ' hoy' : ''}`}>{f.icono} {f.texto}</span>)}
              </button>
              {/* Cómo vino hoy: Asiste, Equipo (sirve ese día en cualquier ministerio) o Visita. */}
              {presente && (
                <div className="cg-seg cg-tipo-estacion" role="group" aria-label={`Cómo vino ${nombreDe(p)}`}>
                  {TIPOS_ASISTENCIA.map(([k, l]) => (
                    <button key={k} type="button" aria-pressed={tipo === k} disabled={sinTipo} onClick={() => tipo !== k && m.cambiarTipo(p, k)}>{l}</button>
                  ))}
                </div>
              )}
              {presente && tipo !== 'visita' && <button type="button" className="cg-trajo" aria-label={`Agregar una visita que trajo ${nombreDe(p)}`} onClick={() => setVisita({ con: p })}>+ Trajo visita</button>}
            </div>
          );
        })}
        {!lista.length && <div className="card muted cg-vacio">{filtro === 'presentes' && !q ? 'Todavía no hay nadie marcado.' : (filtro === 'ausentes' || (escondiendo && nPresentes > 0)) && !q ? '¡Llegaron todos!' : filtro === 'ayudando' && !q ? 'Nadie marcado como equipo. Si alguien sirve hoy, márcalo presente y toca “Equipo”.' : 'Nadie coincide. Si es su primera vez, toca “Agregar visita”.'}</div>}
      </div>
      <div className="cg-barra-final">
        <button type="button" className="btn cg-agregar-visita" onClick={() => setVisita({ con: null })}>+ Agregar visita</button>
        <button type="button" className="btn primary cg-cerrar-asistencia" onClick={() => {
          // Si hoy se agregaron visitas, el Coordinador decide si quedan en Mi iglesia o solo como visita.
          const hoyNuevas = ctx.asisAdmin ? visitasNuevas : [];
          if (hoyNuevas.length) { setNuevas(Object.fromEntries(hoyNuevas.map((p) => [p.key, 'visita']))); return; }
          cerrar();
        }}>✓ Terminar y cerrar</button>
      </div>

      {familia && (
        <div className="modal-fondo" role="dialog" aria-modal="true" aria-label="Familia" onClick={(e) => e.target === e.currentTarget && setFamilia(null)}>
          <div className="modal cg-stack cg-estacion-modal cg-modal-familia">
            <h2>¡Hola, {familia.nombre || nombreDe(familia)}!</h2>
            {[familia, ...m.familiaDe(familia)].flatMap((x) => fiesta(x).map((f) => <div key={x.key + f.tipo} className="cg-aviso info">{f.icono} {nombreDe(x)}: {f.texto}</div>))}
            <p className="muted">Marcamos a la familia {familias.get(familia.familiaId)?.name || ''}. Si alguien no vino, tócalo para quitarlo.</p>
            <Familia p={familia} m={m} conTipo sinTipo={sinTipo} />
            {m.visitasDe([familia, ...m.familiaDe(familia)]).length > 0 && (
              <div className="cg-trajeron">
                <span className="muted small">Trajeron de visita a:</span>
                {m.visitasDe([familia, ...m.familiaDe(familia)]).map((x) => (
                  <div key={x.key} className="cg-row">
                    <Avatar name={nombreDe(x)} personKey={x.key} photo={x.photo || ''} size="sm" />
                    <span className="cg-grow">{nombreDe(x)}<span className="muted"> · con {nombreDe(m.vinoCon(x))}</span></span>
                    <button type="button" className="btn small ghost" aria-label={`${nombreDe(x)} no vino con esta familia`} onClick={() => m.traer(x.key, '').catch(() => setError('No se pudo guardar. Revisa la conexión.'))}>Quitar</button>
                  </div>
                ))}
              </div>
            )}
            {[familia, ...m.familiaDe(familia)].some((x) => m.presentes.has(x.key)) && (
              <button type="button" className="btn" onClick={() => { setVisita({ con: [familia, ...m.familiaDe(familia)].find((x) => m.presentes.has(x.key)), volver: familia }); setFamilia(null); }}>+ Trajeron una visita</button>
            )}
            <button type="button" className="btn primary" onClick={() => { setFamilia(null); setBuscar(''); }}>Listo</button>
          </div>
        </div>
      )}
      {nuevas && (
        <div className="modal-fondo" role="dialog" aria-modal="true" aria-label="Visitas de hoy">
          <div className="modal cg-stack cg-estacion-modal">
            <h2>Visitas de hoy</h2>
            <p className="muted">¿Las sumas a Mi iglesia o quedan solo como visita? Las visitas no aparecen en la lista de Mi iglesia; las puedes revisar después en el lobby, en Visitas.</p>
            {visitasNuevas.map((p) => (
              <div key={p.key} className="cg-row visitas-decidir">
                <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="md" />
                <strong className="cg-grow">{nombreDe(p)}{m.vinoCon(p) && <span className="muted small cg-vino-con">Vino con {nombreConFamilia(m.vinoCon(p), familias)}</span>}</strong>
                <div className="cg-seg" role="group" aria-label={`Qué hacer con ${nombreDe(p)}`}>
                  <button type="button" aria-pressed={nuevas[p.key] === 'iglesia'} onClick={() => setNuevas({ ...nuevas, [p.key]: 'iglesia' })}>Sumar a Mi iglesia</button>
                  <button type="button" aria-pressed={nuevas[p.key] === 'visita'} onClick={() => setNuevas({ ...nuevas, [p.key]: 'visita' })}>Solo visita</button>
                </div>
              </div>
            ))}
            <button type="button" className="btn primary" onClick={guardarNuevas}>Guardar y cerrar</button>
            <button type="button" className="btn ghost" onClick={() => setNuevas(null)}>Volver a la asistencia</button>
          </div>
        </div>
      )}
      {visita && (
        <div className="modal-fondo" role="dialog" aria-modal="true" aria-label="Visita nueva">
          <VisitaNueva className="modal cg-estacion-modal" ev={ev} m={m} anfitrion={visita.con}
            titulo={visita.con ? (m.familiaDe(visita.con).length ? 'Visita que trajo la familia' : `Visita que trajo ${nombreDe(visita.con)}`) : undefined}
            onListo={() => { setVisita(null); setBuscar(''); if (visita.volver) setFamilia(visita.volver); }}
            onCancelar={() => { setVisita(null); if (visita.volver) setFamilia(visita.volver); }} />
        </div>
      )}
    </div>
  );
}
