// Marcas de quien ya está presente: Equipo (sirve ese día, en cualquier ministerio) o Visita.
import { nombreDe } from './datos.jsx';
import { MARCAS_ASISTENCIA } from './unir.js';

/** Dos botones que se encienden y apagan con un toque. Es una o la otra; sin ninguna, la persona solo asiste. */
export default function Marcas({ p, m, sinTipo = false, className = '' }) {
  const tipo = m.tipoDe(p);
  return (
    <div className={`cg-marcas ${className}`} role="group" aria-label={`Marcas de ${nombreDe(p)}`}>
      {MARCAS_ASISTENCIA.map(([k, l]) => (
        <button key={k} type="button" className={k} aria-pressed={tipo === k} disabled={sinTipo} onClick={() => m.alternarMarca(p, k)}>
          {tipo === k && <span aria-hidden="true">✓ </span>}{l}
        </button>
      ))}
    </div>
  );
}
