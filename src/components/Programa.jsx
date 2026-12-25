import { Link } from 'react-router-dom';
import { displayKey } from '../lib/chordpro.js';
import { songKey } from '../lib/importar.js';
import { horario } from '../lib/evento.js';
import { useStore } from '../lib/store.jsx';

/** Orden del servicio para leer: hora (o número), qué viene, quién y en qué tono. `max` corta la lista. */
export default function Programa({ event, lines, max = Infinity }) {
  const { settings } = useStore();
  const { horas } = horario(event, lines);
  const conHoras = horas.some(Boolean);
  return (
    <ol className={`programa ${conHoras ? 'con-horas' : ''}`}>
      {lines.slice(0, max).map(({ item, index, song }, n) => {
        const quien = song ? item.quien && `Dirige ${item.quien}` : item.detail;
        return (
          <li key={index} className={song ? 'es-cancion' : ''}>
            <span className="programa-hora">{conHoras ? horas[n] : n + 1}</span>
            <span className="grow">
              {song ? <Link to={`/canciones/${song.id}?t=${item.transpose || 0}&ev=${event.id}`}>{song.title}</Link> : item.label}
              {quien && <span className="muted small">{quien}</span>}
            </span>
            {song && songKey(song) && <span className="programa-tono">{displayKey(songKey(song), item.transpose || 0, settings.notation)}</span>}
          </li>
        );
      })}
    </ol>
  );
}
