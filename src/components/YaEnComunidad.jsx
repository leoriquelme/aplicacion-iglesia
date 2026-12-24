import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { displayKey } from '../lib/chordpro.js';
import { songKey } from '../lib/importar.js';
import { alcanzaParaBuscar, copiaDeComunidad, empiezaIgual, mismoTitulo, parecidas, useComunidad } from '../lib/comunidad.js';
import SongView from './SongView.jsx';
import Icon from './Icon.jsx';

const MAXIMO = 3;

/** Al agregar una canción: mientras se escribe el título, avisa si ya está en la comunidad y deja copiarla. */
export default function YaEnComunidad({ titulo, onUsar }) {
  const { loadLibrary, songs, saveSong, settings } = useStore();
  const navigate = useNavigate();
  const [abierta, setAbierta] = useState(null);
  const buscando = Boolean(loadLibrary) && alcanzaParaBuscar(titulo);
  const { items, error } = useComunidad(loadLibrary, buscando);
  if (!buscando) return null;
  if (error) return <p className="muted small comunidad-aviso">No se pudo buscar en la comunidad. Puedes seguir escribiendo la canción.</p>;
  if (!items) return <p className="muted small comunidad-aviso">Buscando en la comunidad…</p>;

  const lista = parecidas(items, titulo);
  if (!lista.length) return <p className="muted small comunidad-aviso"><Icon name="globe" /> Todavía no está en la comunidad.</p>;

  const igual = lista.some((x) => empiezaIgual(x.title, titulo));
  const usar = (x) => {
    const id = saveSong(copiaDeComunidad(x));
    onUsar?.();
    navigate(`/canciones/${id}`);
  };

  return (
    <section className="card comunidad" aria-label="Canciones de la comunidad">
      <strong className="comunidad-titulo"><Icon name="globe" /> {igual ? 'Ya está en la comunidad' : 'Parecidas en la comunidad'}</strong>
      <ul className="comunidad-lista">
        {lista.slice(0, MAXIMO).map((x) => {
          const mia = songs.find((s) => mismoTitulo(s.title, x.title));
          const viendo = abierta === x.id;
          return (
            <li key={x.id}>
              <div className="comunidad-fila">
                <button type="button" className="lib-title" aria-expanded={viendo} onClick={() => setAbierta(viendo ? null : x.id)}>
                  <strong>{x.title}</strong>
                  <span className="muted small">{[x.author, x.churchName].filter(Boolean).join(' · ')}</span>
                  <span className="comunidad-ver small">{viendo ? 'Ocultar letra' : 'Ver letra'}</span>
                </button>
                {songKey(x) && <span className="key-pill">{displayKey(songKey(x), 0, settings.notation)}</span>}
                {mia
                  ? <Link className="btn small" to={`/canciones/${mia.id}`}>Ya la tienes</Link>
                  : <button type="button" className="btn small primary" onClick={() => usar(x)}>Usar esta</button>}
              </div>
              {viendo && <div className="comunidad-letra"><SongView content={x.content} songKey={songKey(x)} order={x.order} settings={settings} fontSize={15} /></div>}
            </li>
          );
        })}
      </ul>
      {lista.length > MAXIMO && (
        <Link className="small" to={`/canciones/biblioteca?q=${encodeURIComponent(titulo.trim())}`}>Ver las {lista.length} parecidas</Link>
      )}
    </section>
  );
}
