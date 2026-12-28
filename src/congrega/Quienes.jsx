// Ver (y editar) a las personas detrás de un número o de un gráfico.
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatares.jsx';
import { nombreDe, nombreTipo } from './datos.jsx';

/** Botón circular para ver (y editar) a las personas detrás de un gráfico. */
export function VerQuienes({ titulo, grupos, onAbrir }) {
  const n = new Set(grupos.flatMap((g) => g.ps.map((p) => p.key))).size;
  return (
    <button type="button" className="cg-ver-quienes" onClick={() => onAbrir({ titulo, grupos })} aria-label={`Ver a las ${n} personas de ${titulo}`} title="Ver y editar a estas personas">
      <span aria-hidden="true">👥</span>
    </button>
  );
}

export function ListaQuienes({ abierto, onCerrar }) {
  if (!abierto) return null;
  const grupos = abierto.grupos.filter((g) => g.ps.length);
  return (
    <div className="modal-fondo" role="dialog" aria-modal="true" aria-label={abierto.titulo} onClick={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="modal cg-stack cg-quienes">
        <div className="cg-row cg-entre"><h2>{abierto.titulo}</h2><button type="button" className="btn small ghost" onClick={onCerrar} aria-label="Cerrar">✕</button></div>
        {!grupos.length && <div className="muted cg-vacio">No hay personas aquí.</div>}
        {grupos.map((g) => (
          <details key={g.label} open={grupos.length === 1}>
            <summary><strong>{g.label}</strong> <span className="muted">· {g.ps.length}</span></summary>
            <div className="cg-lista">
              {[...g.ps].sort((a, b) => nombreDe(a).localeCompare(nombreDe(b))).map((p) => (
                <div key={p.key} className="cg-item">
                  <Avatar name={nombreDe(p)} personKey={p.key} photo={p.photo || ''} size="md" />
                  <Link className="cg-quien" to={`/congrega/personas/${p.key}`}><span className="cg-nombre">{nombreDe(p)}</span><span className="cg-meta">{[nombreTipo(p.tipo), p.rangoEdad].filter(Boolean).join(' · ')}</span></Link>
                  <Link className="btn small" to={`/congrega/personas/${p.key}?editar=1`}>Editar</Link>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
