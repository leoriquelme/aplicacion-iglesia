// Visitas: desde el lobby (junto al nombre de la iglesia) se decide quién queda en Mi iglesia.
// Mi iglesia muestra solo a quienes participan; las visitas quedan aparte hasta que alguien las suma.
// "Sacar" nunca borra: marca a la persona como inactiva ("No volvió a asistir") para que la asistencia
// pasada siga contando en los gráficos y se pueda recuperar con un toque.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { fechaCorta, todayISO } from '../lib/dates.js';
import { CongregaProvider, activo, nombreDe, norm, useCongrega } from '../congrega/datos.jsx';
import { Avatar } from '../components/Avatares.jsx';
import '../congrega/congrega.css';

export const MOTIVO_SACADO = 'No volvió a asistir';

/** Cuántas veces vino cada persona y cuándo fue la última. */
export function vecesPorPersona(asistencia) {
  const m = new Map();
  asistencia.forEach((a) => {
    const x = m.get(a.personKey) || { eventos: new Set(), ultima: '' };
    x.eventos.add(a.eventId);
    if ((a.date || '') > x.ultima) x.ultima = a.date || '';
    m.set(a.personKey, x);
  });
  return m;
}

/** Las visitas que siguen esperando decisión (activas y marcadas como Visita). */
export const esVisita = (p) => activo(p) && p.tipo === 'Visita' && !p.ejemplo;

function Lista({ titulo, ayuda, filas, veces, sel, setSel, vacio, acciones }) {
  const todos = filas.length > 0 && filas.every((p) => sel.has(p.key));
  const alternar = (k) => setSel((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  return (
    <section className="cg-stack">
      <h2>{titulo}</h2>
      {ayuda}
      {filas.length > 0 && (
        <label className="cg-row visitas-todos">
          <input type="checkbox" checked={todos} onChange={() => setSel(todos ? new Set() : new Set(filas.map((p) => p.key)))} /> Seleccionar todos ({filas.length})
        </label>
      )}
      <div className="card cg-lista" role="list">
        {filas.length ? filas.map((p) => {
          const v = veces.get(p.key);
          const n = v ? v.eventos.size : 0;
          return (
            <label key={p.key} className="cg-item visitas-fila" role="listitem">
              <input type="checkbox" checked={sel.has(p.key)} onChange={() => alternar(p.key)} aria-label={`Seleccionar a ${nombreDe(p)}`} />
              <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="md" />
              <span className="cg-quien">
                <span className="cg-nombre">{nombreDe(p)}</span>
                <span className="cg-meta">
                  <span className={`cg-chip${n <= 1 ? ' visita' : ' ok'}`}>{n === 0 ? 'Sin asistencia' : n === 1 ? 'Vino 1 vez' : `Vino ${n} veces`}</span>
                  {v?.ultima && <span>Última: {fechaCorta(v.ultima)}</span>}
                </span>
              </span>
            </label>
          );
        }) : <div className="muted cg-vacio">{vacio}</div>}
      </div>
      {filas.length > 0 && acciones}
    </section>
  );
}

function Contenido() {
  const c = useCongrega();
  const { people, asistencia, aplicarCambio, asisAdmin, editarPersonas } = c;
  const veces = useMemo(() => vecesPorPersona(asistencia), [asistencia]);
  const [sel, setSel] = useState(() => new Set());
  const [selSacados, setSelSacados] = useState(() => new Set());
  const [trabajando, setTrabajando] = useState(false);
  const [aviso, setAviso] = useState('');
  const orden = (a, b) => norm(nombreDe(a)).localeCompare(norm(nombreDe(b)));
  const visitas = people.filter(esVisita).sort(orden);
  const sacados = people.filter((p) => !activo(p) && p.motivoInactivo === MOTIVO_SACADO).sort(orden);
  const unaVez = visitas.filter((p) => (veces.get(p.key)?.eventos.size || 0) <= 1);
  const elegidos = visitas.filter((p) => sel.has(p.key));

  const aplicar = async (lista, cambio, texto, limpiar) => {
    setTrabajando(true); setAviso('');
    try {
      for (const p of lista) await aplicarCambio(p, cambio);
      setAviso(`Listo: ${texto} ${lista.length} ${lista.length === 1 ? 'persona' : 'personas'}.`);
      limpiar(new Set());
    } catch { setAviso('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.'); }
    setTrabajando(false);
  };

  if (!asisAdmin && !editarPersonas) {
    return <div className="card"><p>Solo el Pastor, el Administrador o el Coordinador de asistencia deciden quién queda en Mi iglesia.</p></div>;
  }

  return (
    <div className="cg-stack">
      <p className="muted">Mi iglesia muestra solo a quienes participan. Aquí decides qué hacer con quienes vinieron de visita. Sacar a alguien no borra su asistencia (así los gráficos siguen correctos) y lo puedes recuperar abajo.</p>
      {aviso && <div className="cg-aviso info" role="status">{aviso}</div>}
      <Lista
        titulo="Visitas por decidir"
        filas={visitas} veces={veces} sel={sel} setSel={setSel}
        vacio="No hay visitas pendientes."
        ayuda={unaVez.length > 0 && (
          <button type="button" className="btn ghost" onClick={() => setSel(new Set(unaVez.map((p) => p.key)))}>Seleccionar los que vinieron una sola vez ({unaVez.length})</button>
        )}
        acciones={(
          <div className="cg-row visitas-acciones">
            {asisAdmin && <button type="button" className="btn primary" disabled={!elegidos.length || trabajando} onClick={() => aplicar(elegidos, { tipo: 'Ocasional' }, 'sumaste a Mi iglesia a', setSel)}>Sumar a Mi iglesia{elegidos.length ? ` (${elegidos.length})` : ''}</button>}
            {editarPersonas && <button type="button" className="btn danger" disabled={!elegidos.length || trabajando} onClick={() => aplicar(elegidos, { estado: 'inactivo', motivoInactivo: MOTIVO_SACADO, fechaInactivo: todayISO() }, 'sacaste de la lista a', setSel)}>Sacar de la lista{elegidos.length ? ` (${elegidos.length})` : ''}</button>}
            {!editarPersonas && <span className="muted">Sacar de la lista lo hace el Pastor o el Administrador.</span>}
          </div>
        )}
      />
      {editarPersonas && (
        <Lista
          titulo="Sacados (se pueden recuperar)"
          filas={sacados} veces={veces} sel={selSacados} setSel={setSelSacados}
          vacio="Nadie sacado todavía."
          acciones={(
            <div className="cg-row visitas-acciones">
              <button type="button" className="btn" disabled={!selSacados.size || trabajando} onClick={() => aplicar(sacados.filter((p) => selSacados.has(p.key)), { estado: 'activo', motivoInactivo: '', fechaInactivo: '' }, 'recuperaste como visita a', setSelSacados)}>Recuperar{selSacados.size ? ` (${selSacados.size})` : ''}</button>
            </div>
          )}
        />
      )}
    </div>
  );
}

export default function Visitas() {
  const { mode } = useStore();
  return (
    <div className="page">
      <Link to="/iglesia" className="back">← Volver</Link>
      <h1>Visitas</h1>
      {mode !== 'cloud' ? <p>Entra con tu iglesia para ver las visitas.</p> : <div className="cg"><CongregaProvider><Contenido /></CongregaProvider></div>}
    </div>
  );
}
