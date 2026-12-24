import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { displayKey } from '../lib/chordpro.js';
import { songKey } from '../lib/importar.js';
import { buscarEnComunidad, copiaDeComunidad, mismoTitulo, useComunidad } from '../lib/comunidad.js';
import SongView from '../components/SongView.jsx';
import Icon from '../components/Icon.jsx';

/** La comunidad: buscar canciones que compartieron otras iglesias y copiarlas a la propia. */
export default function Biblioteca() {
  const { loadLibrary, songs, saveSong, settings, can } = useStore();
  const [params] = useSearchParams();
  const { items, error } = useComunidad(loadLibrary);
  const [q, setQ] = useState(params.get('q') || '');
  const [open, setOpen] = useState(null);
  const [copied, setCopied] = useState({});

  if (!loadLibrary) {
    return (
      <div className="page">
        <Link to="/canciones" className="back">← Canciones</Link>
        <p>La comunidad funciona cuando entras con tu cuenta.</p>
      </div>
    );
  }

  const list = buscarEnComunidad(items || [], q);

  const copy = (x) => {
    const id = saveSong(copiaDeComunidad(x));
    setCopied((c) => ({ ...c, [x.id]: id }));
  };

  return (
    <div className="page">
      <Link to="/canciones" className="back">← Canciones</Link>
      <h1>Comunidad</h1>
      <p className="muted">Canciones que compartieron otras iglesias, listas para copiar.</p>
      <input type="search" className="search" placeholder="Buscar por título, autor, letra o iglesia…" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <p className="error">No se pudo cargar: {error}</p>}
      {items === null && !error && <p className="muted">Cargando…</p>}
      {items?.length > 0 && <p className="muted small">{list.length === items.length ? `${items.length} ${items.length === 1 ? 'canción' : 'canciones'}` : `${list.length} de ${items.length}`}</p>}
      {items && items.length === 0 && (
        <div className="empty card"><p>Aún no hay canciones compartidas.</p></div>
      )}
      {items?.length > 0 && list.length === 0 && (
        <div className="empty card">
          <p>Esa canción todavía no está en la comunidad.</p>
          {can.edit && <Link className="btn primary" to="/canciones/nueva">+ Agregarla yo</Link>}
        </div>
      )}
      <ul className="song-list">
        {list.map((x) => {
          const have = songs.some((s) => mismoTitulo(s.title, x.title));
          return (
            <li key={x.id} className="lib-item">
              <div className="song-row lib-row">
                <button className="lib-title" onClick={() => setOpen(open === x.id ? null : x.id)}>
                  <strong>{x.title}</strong>
                  {x.author && <span className="muted"> · {x.author}</span>}
                  {x.linea && <div className="muted small en-letra">“{x.linea}”</div>}
                  <div className="muted small"><Icon name="church" /> {x.churchName}{x.sharedBy ? ` · compartida por ${x.sharedBy}` : ''}</div>
                </button>
                {songKey(x) && <span className="key-pill">{displayKey(songKey(x), 0, settings.notation)}</span>}
                {copied[x.id] ? (
                  <Link className="btn small" to={`/canciones/${copied[x.id]}`}>✓ Ver copia</Link>
                ) : can.edit ? (
                  <button className="btn small primary" disabled={have} title={have ? 'Ya tienes una canción con ese título' : ''} onClick={() => copy(x)}>
                    {have ? 'Ya la tienes' : 'Usar esta'}
                  </button>
                ) : null}
              </div>
              {open === x.id && (
                <div className="card lib-preview">
                  <SongView content={x.content} songKey={songKey(x)} order={x.order} settings={settings} fontSize={16} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
