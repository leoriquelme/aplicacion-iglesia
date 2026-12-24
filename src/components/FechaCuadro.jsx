import { parseISO } from '../lib/dates.js';

/** Cuadrito de calendario: el mes chico arriba y el día grande. */
export default function FechaCuadro({ date, destacado = false }) {
  const d = parseISO(date);
  return (
    <span className={`fecha-cuadro ${destacado ? 'destacado' : ''}`} aria-hidden="true">
      <span>{d.toLocaleDateString('es', { month: 'short' }).replace('.', '')}</span>
      <strong>{d.getDate()}</strong>
    </span>
  );
}
