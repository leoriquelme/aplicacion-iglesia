// Saludo de arriba en Inicio y en el lobby: "Buenas noches, Ana" y la fecha de hoy.
import { formatLong, todayISO } from '../lib/dates.js';

/** hora: 0 a 23. */
export const saludoSegunHora = (hora) => (hora >= 5 && hora < 12 ? 'Buenos días' : hora >= 12 && hora < 20 ? 'Buenas tardes' : 'Buenas noches');

export default function Saludo({ nombre }) {
  const primero = (nombre || '').trim().split(/\s+/)[0];
  return (
    <p className="saludo">
      <strong>{saludoSegunHora(new Date().getHours())}{primero ? `, ${primero}` : ''}</strong>
      <span>{formatLong(todayISO()).replace(/ de \d{4}$/, '')}</span>
    </p>
  );
}
