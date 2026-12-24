// Inicio de Adora: las canciones del próximo servicio, con su tapa, en una fila que se desliza de lado.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { proximoCulto } from '../lib/musica.js';
import { fechaCorta } from '../lib/dates.js';
import { songKey } from '../lib/importar.js';
import { displayKey } from '../lib/chordpro.js';
import Tapa, { CreditoSpotify } from './Tapa.jsx';

export default function CancionesDelCulto({ events, songs, notation }) {
  const [credito, setCredito] = useState(false);
  const culto = proximoCulto(events, songs);
  if (!culto) return null;
  return (
    <section className="carrusel" aria-label={`Canciones de ${culto.event.name}`}>
      <h2 className="bloque-titulo">Próximas canciones</h2>
      <p className="muted carrusel-evento">{culto.event.name}, {fechaCorta(culto.event.date).toLowerCase()}</p>
      <ul className="carrusel-fila">
        {culto.lines.map(({ song }, i) => (
          <li key={`${song.id}-${i}`}>
            <Link to={`/canciones/${song.id}`} className="carrusel-cancion">
              <Tapa song={song} grande onCaratula={setCredito} />
              <span className="carrusel-pie">
                <strong>{song.title}</strong>
                {songKey(song) && <span className="key-pill">{displayKey(songKey(song), 0, notation)}</span>}
              </span>
              {song.author && <span className="muted small">{song.author}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {credito && <CreditoSpotify />}
    </section>
  );
}
