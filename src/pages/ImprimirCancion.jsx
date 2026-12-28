import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getCapo, useStore } from '../lib/store.jsx';
import { displayKey } from '../lib/chordpro.js';
import { songKey } from '../lib/importar.js';
import { leerEventoNuevo } from '../lib/eventoNuevo.js';
import { ordenEnEvento } from '../lib/ordenEvento.js';
import { enDosColumnas } from '../lib/hojaCancion.js';
import { notasPorSeccion } from '../lib/notas.js';
import { useAcordes } from '../lib/acordes.js';
import SongView from '../components/SongView.jsx';
import Icon from '../components/Icon.jsx';

/** Hoja de una canción para imprimir o guardar como PDF, en el tono, capo y orden con que se estaba viendo. */
export default function ImprimirCancion() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { songs, events, settings, church } = useStore();
  const { acordes } = useAcordes();
  const song = songs.find((s) => s.id === id);

  // El navegador usa el título de la página como nombre del PDF.
  const titulo = song?.title;
  useEffect(() => {
    if (!titulo) return undefined;
    const antes = document.title;
    document.title = titulo;
    return () => { document.title = antes; };
  }, [titulo]);

  if (!song) return <div className="page"><p>No se encontró la canción.</p><Link to="/canciones">← Volver a canciones</Link></div>;

  const ev = params.get('ev');
  const evento = ev === 'nuevo' ? leerEventoNuevo() : ev ? events.find((e) => e.id === ev) : null;
  const steps = Number(params.get('t')) || 0;
  const capo = acordes ? getCapo(id) : 0;
  const tono = songKey(song);
  const orden = ordenEnEvento(evento, song);
  const datos = [
    song.author,
    acordes && tono && `Tono ${displayKey(tono, steps, settings.notation)}`,
    capo > 0 && `Capo ${capo}${tono ? ` (tocar como en ${displayKey(tono, steps - capo, settings.notation)})` : ''}`,
    song.bpm && `${song.bpm} BPM`,
    song.compas,
  ].filter(Boolean).join(' · ');

  return (
    <div className="page print-page">
      <div className="row gap no-print" style={{ marginBottom: '1rem' }}>
        <Link className="btn" to={`/canciones/${song.id}${ev ? `?t=${steps}&ev=${ev}` : ''}`}>← Volver</Link>
        <button className="btn primary" onClick={() => window.print()}><Icon name="print" /> Imprimir o guardar PDF</button>
      </div>
      <p className="muted small no-print">En el celular: pulsa el botón y elige &quot;Guardar como PDF&quot; o compártelo.</p>

      <article className="hoja">
        <header className="hoja-head">
          {church?.name && <div className="hoja-iglesia">{church.name}</div>}
          <h1>{song.title}</h1>
          {datos && <div>{datos}</div>}
        </header>
        {/* Solo las notas del director: las propias son privadas y la hoja se suele repartir. */}
        <SongView
          content={song.content} songKey={tono} steps={steps - capo} order={orden}
          settings={{ ...settings, showChords: acordes }} fontSize="1em"
          className={`hoja-cancion ${enDosColumnas(song.content, orden) ? 'dos-columnas' : ''}`}
          notes={notasPorSeccion(song.notes || [], [])}
        />
      </article>
    </div>
  );
}
