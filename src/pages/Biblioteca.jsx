import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { displayKey } from '../lib/chordpro.js';
import { songKey } from '../lib/importar.js';
import { buscarEnComunidad, conHimnos, copiaDeComunidad, mismoTitulo, useComunidad } from '../lib/comunidad.js';
import SongView from '../components/SongView.jsx';
import Icon from '../components/Icon.jsx';

const DE_A = 20;

/** Agregar una canción: primero se busca (en mi lista, los himnos y la comunidad) y, si no está, se crea. */
export default function Biblioteca() {
  const { loadLibrary, songs, saveSong, settings, can } = useStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { items, error } = useComunidad(loadLibrary);
  const [q, setQ] = useState(params.get('q') || '');
  const [open, setOpen] = useState(null);
  const [tope, setTope] = useState(DE_A);
  const texto = q.trim();
  const cargando = Boolean(loadLibrary) && !items && !error;

  const mias = texto ? buscarEnComunidad(songs, q) : [];
  const otras = buscarEnComunidad(conHimnos(items || []), q).filter((x) => !songs.some((s) => mismoTitulo(s.title, x.title)));
  const nada = texto && !cargando && !mias.length && !otras.length;

  const buscar = (v) => {
    setTope(DE_A); setOpen(null); setQ(v);
    setParams(v ? { q: v } : {}, { replace: true }); // en la dirección, para no perder la búsqueda al volver
  };
  const usar = (x) => navigate(`/canciones/${saveSong(copiaDeComunidad(x))}`);
  const tono = (x) => songKey(x) && <span className="key-pill">{displayKey(songKey(x), 0, settings.notation)}</span>;

  return (
    <div className="page">
      <Link to="/canciones" className="back">← Canciones</Link>
      <h1>{can.edit ? 'Agregar canción' : 'Comunidad'}</h1>
      <input type="search" className="search" placeholder="Título, autor o una frase de la letra…" aria-label="Buscar la canción" value={q} onChange={(e) => buscar(e.target.value)} autoFocus />
      {error && <p className="error">No se pudo buscar en la comunidad. Revisa tu internet.</p>}
      {cargando && <p className="muted">Buscando…</p>}
      <ul className="song-list agregar-lista">
        {mias.map((s) => (
          <li key={`mia-${s.id}`} className="song-row lib-row">
            <Link className="lib-title" to={`/canciones/${s.id}`}>
              <strong>{s.title}</strong>
              {s.linea && <span className="muted small en-letra">“{s.linea}”</span>}
              <span className="muted small">{s.author}</span>
            </Link>
            {tono(s)}
            <Link className="btn small" to={`/canciones/${s.id}`}>Ya la tienes</Link>
          </li>
        ))}
        {otras.slice(0, tope).map((x) => {
          const viendo = open === x.id;
          return (
            <li key={x.id}>
              <div className="song-row lib-row">
                <button type="button" className="lib-title" aria-expanded={viendo} onClick={() => setOpen(viendo ? null : x.id)}>
                  <strong>{x.title}</strong>
                  {x.linea && <span className="muted small en-letra">“{x.linea}”</span>}
                  <span className="muted small">{[x.author, x.churchName].filter(Boolean).join(' · ')}</span>
                  <span className="comunidad-ver small">{viendo ? 'Ocultar letra' : 'Ver letra'}</span>
                </button>
                {tono(x)}
                {can.edit && <button type="button" className="btn small primary" onClick={() => usar(x)}>Usar esta</button>}
              </div>
              {viendo && (
                <div className="card lib-preview">
                  <SongView content={x.content} songKey={songKey(x)} order={x.order} settings={settings} fontSize={16} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {otras.length > tope && <button type="button" className="btn" onClick={() => setTope(tope + DE_A)}>Ver más canciones</button>}
      {!can.edit && nada && <div className="empty card"><p>No encontramos “{texto}”.</p></div>}
      {can.edit && !cargando && (
        <section className="card agregar-crear">
          <h2>{nada ? `No encontramos “${texto}”` : texto ? '¿No es ninguna de estas?' : '¿No está en la lista?'}</h2>
          <p className="muted">Agrégala tú:</p>
          <div className="row gap wrap">
            <Link className={`btn ${nada ? 'primary' : ''}`} to="/canciones/importar" state={{ titulo: texto }}>Pegar la letra o un link</Link>
            <Link className="btn" to="/canciones/nueva" state={{ titulo: texto }}><Icon name="edit" /> Escribirla</Link>
          </div>
        </section>
      )}
    </div>
  );
}
