// Formulario para anotar una visita (una persona o una familia) y con quién vino,
// para saber a quién preguntar después. Lo usan Tomar asistencia y Revisar.
import { useState } from 'react';
import { activo, nombreDe, norm, useCongrega } from './datos.jsx';
import { coincide } from './marcado.js';
import { sinEspera } from '../lib/sinEspera.js';
import { Avatar } from '../components/Avatares.jsx';

const VACIA = { nombre: '', apellido: '' };

/** "Abel Reyes (familia Reyes Mendez)": la persona a quien preguntar y su familia. */
export const nombreConFamilia = (p, familias) => {
  const fam = p.familiaId && familias.get(p.familiaId)?.name;
  return fam ? `${nombreDe(p)} (${/^familia /i.test(fam) ? fam : `familia ${fam}`})` : nombreDe(p);
};

function Sugeridos({ personas, familias, texto, onElegir }) {
  if (!personas.length) return null;
  return (
    <div className="cg-sugeridos">
      {texto && <span className="muted small">{texto}</span>}
      {personas.map((p) => (
        <button key={p.key} type="button" className="cg-sugerido" onClick={() => onElegir(p)}>
          <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="sm" />
          <span>{nombreConFamilia(p, familias)}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * `anfitrion`: con quién vino, si ya se sabe (se abrió desde su tarjeta o su familia).
 * `onListo` se llama al terminar de guardar.
 */
export default function VisitaNueva({ ev, m, anfitrion = null, titulo, className = '', onListo, onCancelar }) {
  const { people, familias, registrarVisita, asisAdmin } = useCongrega();
  const [quien, setQuien] = useState(anfitrion);
  const [buscar, setBuscar] = useState('');
  const [filas, setFilas] = useState([VACIA]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  // El Coordinador también encuentra a los inactivos; el equipo no los ve.
  const visibles = people.filter((p) => asisAdmin || activo(p));
  const elegidas = new Set(filas.map((f) => f.key).filter(Boolean));
  const parientes = anfitrion ? [anfitrion, ...m.familiaDe(anfitrion)].filter((p) => m.presentes.has(p.key)) : [];
  const q = norm(buscar.trim());
  const posibles = q.length >= 2
    ? visibles.filter((p) => !elegidas.has(p.key) && coincide(p, q, familias)).sort((a, b) => m.presentes.has(b.key) - m.presentes.has(a.key)).slice(0, 4) : [];
  const cambiar = (i, cambio) => setFilas(filas.map((f, j) => (j === i ? { ...f, ...cambio } : f)));
  const yaEsta = (f) => {
    const t = norm(`${f.nombre} ${f.apellido}`.trim());
    if (f.key || t.length < 3) return [];
    return visibles.filter((p) => p.key !== quien?.key && !elegidas.has(p.key) && norm(nombreDe(p)).includes(t)).slice(0, 3);
  };
  const listas = filas.filter((f) => f.key || f.nombre.trim());

  const guardar = async (e) => {
    e.preventDefault();
    if (!listas.length || guardando) return;
    setGuardando(true); setError('');
    let pendientes = listas;
    try {
      for (const f of listas) {
        await sinEspera(f.key ? m.traer(f.key, quien?.key || '')
          : registrarVisita({ nombre: f.nombre.trim(), apellido: f.apellido.trim() }, ev, quien?.key || ''), m.falla);
        // Lo ya guardado sale de la lista: si falla la conexión, al reintentar no se repite.
        pendientes = pendientes.filter((x) => x !== f);
      }
      onListo();
    } catch {
      setFilas(pendientes);
      setError('No se pudo guardar. Revisa la conexión e inténtalo de nuevo.');
      setGuardando(false);
    }
  };

  return (
    <form className={`${className} cg-stack cg-visita-nueva`} onSubmit={guardar}>
      <h2>{titulo || '¡Bienvenido!'}</h2>
      {filas.map((f, i) => (f.key ? (
        <div key={i} className="cg-row cg-elegido">
          <span className="cg-grow">{f.nombre}</span>
          <button type="button" className="btn small ghost" onClick={() => setFilas(filas.length > 1 ? filas.filter((_, j) => j !== i) : [VACIA])}>Quitar</button>
        </div>
      ) : (
        <div key={i} className="cg-stack cg-visita-fila">
          <div className="cg-visita-campos">
            <input autoFocus aria-label={`Nombre de la visita ${i + 1}`} placeholder="Nombre" value={f.nombre} onChange={(e) => cambiar(i, { nombre: e.target.value })} />
            <input aria-label={`Apellido de la visita ${i + 1}`} placeholder="Apellido" value={f.apellido} onChange={(e) => cambiar(i, { apellido: e.target.value })} />
            {filas.length > 1 && <button type="button" className="btn small ghost" aria-label={`Quitar la visita ${i + 1}`} onClick={() => setFilas(filas.filter((_, j) => j !== i))}>✕</button>}
          </div>
          <Sugeridos personas={yaEsta(f)} familias={familias} texto="¿Ya está en la lista? Tócalo:" onElegir={(p) => cambiar(i, { key: p.key, nombre: nombreDe(p), apellido: '' })} />
        </div>
      )))}
      <button type="button" className="btn small ghost cg-izq" onClick={() => setFilas([...filas, { ...VACIA, apellido: filas[filas.length - 1].apellido }])}>+ Otra persona de la familia</button>
      {parientes.length > 1 ? (
        <div className="cg-stack cg-con-quien">
          <span className="muted small">¿A quién le preguntamos por esta visita?</span>
          <div className="cg-sugeridos" role="group" aria-label="A quién preguntar">
            {parientes.map((p) => (
              <button key={p.key} type="button" className="cg-sugerido" aria-pressed={quien?.key === p.key} onClick={() => setQuien(p)}>
                <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="sm" /><span>{nombreDe(p)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : !anfitrion && (quien ? (
        <div className="cg-row cg-elegido">
          <span className="cg-grow">Vino con <strong>{nombreConFamilia(quien, familias)}</strong></span>
          <button type="button" className="btn small ghost" onClick={() => setQuien(null)}>Cambiar</button>
        </div>
      ) : (
        <div className="cg-stack cg-con-quien">
          <input type="search" aria-label="¿Con quién vino?" placeholder="¿Con quién vino? (opcional)" value={buscar} onChange={(e) => setBuscar(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
          <Sugeridos personas={posibles} familias={familias} onElegir={(p) => { setQuien(p); setBuscar(''); }} />
        </div>
      ))}
      {error && <div className="cg-aviso" role="alert">{error}</div>}
      <button className="btn primary" type="submit" disabled={guardando || !listas.length}>{guardando ? 'Guardando…' : 'Agregar y marcar presente'}</button>
      <button className="btn ghost" type="button" disabled={guardando} onClick={onCancelar}>Cancelar</button>
    </form>
  );
}
