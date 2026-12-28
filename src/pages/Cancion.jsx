import { songKey } from '../lib/importar.js';
import { sePuedeEditar } from '../lib/limitesEventos.js';
import { leerEventoNuevo } from '../lib/eventoNuevo.js';
import { ordenEnEvento } from '../lib/ordenEvento.js';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getCapo, getPersonalKey, setCapo as saveCapo, setPersonalKey, useStore } from '../lib/store.jsx';
import { displayKey, guessKey, transposeKey } from '../lib/chordpro.js';
import { sortEvents, todayISO, formatLong } from '../lib/dates.js';
import SongView from '../components/SongView.jsx';
import CompartirCancion from '../components/CompartirCancion.jsx';
import ArrangementEditor from '../components/ArrangementEditor.jsx';
import Icon from '../components/Icon.jsx';
import SpotifyLogo from '../components/SpotifyLogo.jsx';
import { linkAbrir } from '../lib/spotify.js';
import { linkVerYouTube } from '../lib/youtube.js';
import YouTubeLogo from '../components/YouTubeLogo.jsx';
import ConfirmarEliminar from '../components/ConfirmarEliminar.jsx';
import { ElegirNota } from '../components/NotasCancion.jsx';
import { useAcordes } from '../lib/acordes.js';
import { alternarNota, notasPorSeccion } from '../lib/notas.js';
import { LATINO, LETRAS, partesDeTono, pasosHacia } from '../lib/tonalidad.js';

export default function Cancion() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { songs, events, settings, deleteSong, saveEvent, saveSong, can, favorites = [], toggleFavorite, myNotes = {}, setMyNotes } = useStore();
  // Si se abrió desde un evento, el tono lo fijó quien armó el culto.
  const [eventoNuevo] = useState(() => { const e = leerEventoNuevo(); return e && { ...e, id: 'nuevo' }; }); // todavía sin crear: solo sirve para volver y ver su tono y orden
  const ev = params.get('ev');
  const fromEvent = ev === 'nuevo' ? eventoNuevo : ev ? events.find((e) => e.id === ev) : null;
  // Volver lleva al evento si se abrió desde ahí; `delEvento` lo recuerda al pasar por Editar o Presentar.
  const volverA = fromEvent ? `/eventos/${fromEvent.id}` : '/canciones';
  // Tono personal: cada músico guarda su propio tono en su equipo.
  const [personalSteps, setStepsState] = useState(() => getPersonalKey(id));
  const setSteps = (n) => {
    setStepsState(n);
    setPersonalKey(id, n);
  };
  useEffect(() => setStepsState(getPersonalKey(id)), [id]);
  const steps = fromEvent ? Number(params.get('t')) || 0 : personalSteps;
  const delEvento = fromEvent ? `&ev=${fromEvent.id}` : '';
  // Capo personal: el tono suena igual, pero los acordes se muestran con formas más fáciles.
  const [capo, setCapoState] = useState(() => getCapo(id));
  useEffect(() => setCapoState(getCapo(id)), [id]);
  const setCapo = (n) => {
    setCapoState(n);
    saveCapo(id, n);
  };
  const [added, setAdded] = useState('');
  const [editOrder, setEditOrder] = useState(false);
  const [editNotes, setEditNotes] = useState(false);
  const [noteFor, setNoteFor] = useState(null);
  const [verHoja, setVerHoja] = useState(null);
  const { acordes, puedeElegir, alternar } = useAcordes();
  const soloLetra = puedeElegir && !acordes; // quien no toca: la letra, sin herramientas de músico
  const song = songs.find((s) => s.id === id);

  if (!song) {
    return (
      <div className="page">
        <p>No se encontró la canción.</p>
        <Link to={volverA}>{fromEvent ? '← Volver al evento' : '← Volver a canciones'}</Link>
      </div>
    );
  }

  const shownOrder = ordenEnEvento(fromEvent, song);
  // Abierta desde un evento: el orden que se edita es el de ese evento (no el general de la canción).
  const ordenDelEvento = Boolean(fromEvent && ev !== 'nuevo' && can.events && sePuedeEditar(fromEvent));
  const guardarOrden = (order) => {
    if (ordenDelEvento) saveEvent({ ...fromEvent, items: fromEvent.items.map((i) => (i.songId === song.id ? { ...i, order } : i)) });
    else saveSong({ ...song, order });
  };
  const puedeEditarOrden = fromEvent ? ordenDelEvento : can.edit;
  const directorNotes = song.notes || [];
  const misNotas = myNotes[song.id] || [];
  const saveDirector = (list) => saveSong({ ...song, notes: list });
  const saveMias = (list) => setMyNotes?.(song.id, list);
  const removeNote = (section, n) => (n.mine ? saveMias(alternarNota(misNotas, section, n.id)) : saveDirector(alternarNota(directorNotes, section, n.id)));

  // Solo los próximos eventos (nunca los pasados).
  const upcoming = sortEvents(events.filter((e) => e.date >= todayISO()));


  const addToEvent = (eventId) => {
    const ev = events.find((e) => e.id === eventId);
    if (!ev) return;
    saveEvent({ ...ev, items: [...ev.items, { songId: song.id, transpose: steps }] });
    setAdded(`Agregada a "${ev.name}"`);
  };

  const [, inicioTitulo, finTitulo] = String(song.title || '').trim().match(/^(.*\s)?(\S*)$/s);
  const tono = songKey(song);
  const tonoActual = displayKey(tono, steps, settings.notation);
  const hoja = verHoja;
  const setHoja = setVerHoja;

  return (
    <div className={`page cancion ${editOrder ? 'con-panel-orden' : ''}`}>
      <div className="cancion-barra">
        <Link to={volverA} className="barra-btn atras" aria-label={fromEvent ? 'Volver al evento' : 'Volver a canciones'} title={fromEvent ? fromEvent.name : 'Canciones'}>‹</Link>
        <div className="barra-grupo">
          {puedeElegir && <button type="button" className="barra-btn" onClick={alternar}>{acordes ? 'Ocultar acordes' : 'Ver acordes'}</button>}
          {!soloLetra && <Link className="barra-btn barra-presentar" to={`/presentar/cancion/${song.id}?t=${steps}${delEvento}`} title="Presentar"><Icon name="play" /> Presentar</Link>}
          <button type="button" className="barra-btn barra-opciones" onClick={() => setHoja('opciones')} aria-haspopup="dialog"><Icon name="sliders" /> Opciones</button>
        </div>
      </div>

      <div className="cancion-cabeza">
        <h1 className="cancion-titulo">
          {inicioTitulo}
          {/* La última palabra y la estrella van juntas, para que la estrella no quede sola en otra línea. */}
          <span className="cancion-titulo-fin">
            {finTitulo}{' '}
            {toggleFavorite && (
              <button
                className={`fav-star ${favorites.includes(song.id) ? 'on' : ''}`}
                onClick={() => toggleFavorite(song.id)}
                aria-pressed={favorites.includes(song.id)}
                title={favorites.includes(song.id) ? 'Quitar de mis favoritas' : 'Agregar a mis favoritas (solo tú las ves)'}
              >
                {favorites.includes(song.id) ? '★' : '☆'}
              </button>
            )}
          </span>
        </h1>
        {!soloLetra && (
          <button type="button" className="cancion-tono" onClick={() => setHoja('tono')} aria-label={`Cambiar tono${tonoActual ? ` (ahora ${tonoActual})` : ''}`} title="Cambiar tono">
            <small>Tono</small>{tonoActual && <strong>{tonoActual}</strong>}
            {steps !== 0 && <span className="barra-badge">{steps > 0 ? `+${steps}` : steps}</span>}
          </button>
        )}
      </div>
      <p className="cancion-meta">
        {[song.author, song.bpm && `${song.bpm} BPM`, song.compas].filter(Boolean).join(' • ')}
        {linkAbrir(song.spotify) && (
          <a className="spotify-btn" href={linkAbrir(song.spotify)} target="_blank" rel="noopener noreferrer" title="Abrir esta canción en Spotify">
            <SpotifyLogo /> Escuchar en Spotify
          </a>
        )}
        {linkVerYouTube(song.youtube) && (
          <a className="spotify-btn youtube-btn" href={linkVerYouTube(song.youtube)} target="_blank" rel="noopener noreferrer" title="Ver el video en YouTube">
            <YouTubeLogo /> Ver en YouTube
          </a>
        )}
      </p>
      {!soloLetra && (fromEvent || capo > 0) && (
        <p className="cancion-aviso muted small">
          {fromEvent && <>Tono del servicio <Link to={`/eventos/${fromEvent.id}`}>“{fromEvent.name}”</Link>. </>}
          {capo > 0 && <>Capo {capo}{tono ? `: tocas como en ${displayKey(tono, steps - capo, settings.notation)}, suena en ${tonoActual}` : ''}.</>}
        </p>
      )}
      {added && <p className="ok cancion-agregada">✓ {added}</p>}

      {!editOrder && (
        <nav className="orden-fila" aria-label="Orden de la canción">
          <ArrangementEditor
            content={song.content}
            order={shownOrder}
            readOnly
            compact
            onPick={(i) => document.getElementById(`seccion-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          />
          {puedeEditarOrden && (
            <button className="orden-editar" onClick={() => setEditOrder(true)} title="Cambiar el orden de las partes">
              <Icon name="edit" /> Editar orden
            </button>
          )}
        </nav>
      )}

      {/* Editando el orden: la letra a la izquierda y el orden en una columna a la derecha (en celular, arriba). */}
      <div className={editOrder ? 'song-layout orden-editando' : undefined}>
        <div className="song-layout-letra">
          {editNotes && (
            <div className="row gap between notas-ayuda">
              <span className="muted small">Toca “+ Nota” en una parte.</span>
              <button type="button" className="btn small primary" onClick={() => setEditNotes(false)}>✓ Listo</button>
            </div>
          )}
          <SongView content={song.content} songKey={tono} steps={steps - capo} order={shownOrder} settings={{ ...settings, showChords: acordes }}
            className="song-tarjetas"
            notes={notasPorSeccion(directorNotes, misNotas)}
            onAddNote={editNotes ? setNoteFor : undefined}
            onRemoveNote={editNotes ? removeNote : undefined}
            canEditDirector={can.edit}
          />
        </div>
        {editOrder && (
          <div className="orden-columna">
            <aside className="order-panel" aria-label="Editar el orden">
              <div className="row between orden-panel-cabeza">
                <h3>Orden</h3>
                <button className="btn small primary" onClick={() => setEditOrder(false)}>✓ Listo</button>
              </div>
              <p className="muted small">{ordenDelEvento ? `Orden solo para “${fromEvent.name}” · ` : ''}Toca una parte para sumarla al final · Arrastra ⠿ para mover · + repite</p>
              <ArrangementEditor content={song.content} order={ordenDelEvento ? shownOrder : song.order} onChange={guardarOrden} />
            </aside>
          </div>
        )}
      </div>
      {noteFor && (
        <ElegirNota
          section={noteFor}
          canDirector={can.edit}
          director={directorNotes}
          mias={misNotas}
          onDirector={saveDirector}
          onMia={saveMias}
          onClose={() => setNoteFor(null)}
        />
      )}

      {(song.agregadaPor || song.copiedFrom?.church) && (
        <p className="muted small agregada-por">
          {song.agregadaPor ? `Agregada por ${song.agregadaPor}` : `De ${song.copiedFrom.church}${song.copiedFrom.por ? `, agregada por ${song.copiedFrom.por}` : ''}`}
        </p>
      )}

      {hoja === 'opciones' && createPortal(
        <div className="modal-fondo hoja-fondo" role="dialog" aria-modal="true" aria-label="Opciones de la canción" onClick={() => setHoja(null)}>
          <div className="hoja-abajo cancion-opciones" onClick={(e) => e.stopPropagation()}>
            <div className="hoja-cabeza">
              <button type="button" className="hoja-cerrar" onClick={() => setHoja(null)} aria-label="Cerrar">✕</button>
              <h2>Opciones</h2>
            </div>
            <div className="grupo-filas">
              <Link className="fila" to={`/imprimir/cancion/${song.id}?t=${steps}${delEvento}`}><span className="fila-label"><Icon name="print" /> Imprimir o guardar PDF</span></Link>
              {setMyNotes && (
                <button type="button" className="fila" onClick={() => { setEditNotes(!editNotes); setHoja(null); }}>
                  <span className="fila-label"><Icon name="note" /> {editNotes ? 'Terminar de poner notas' : 'Poner notas'}</span>
                </button>
              )}
              {can.events && upcoming.length > 0 && (
                <label className="fila fila-con-select">
                  <span className="fila-label"><Icon name="calendar" /> Agregar a un evento</span>
                  <select className="barra-select" value="" onChange={(e) => { addToEvent(e.target.value); setHoja(null); }} aria-label="Agregar a un evento">
                    <option value="">Elige el evento…</option>
                    {upcoming.map((e) => (
                      <option key={e.id} value={e.id}>{e.name} · {formatLong(e.date)}</option>
                    ))}
                  </select>
                </label>
              )}
              {can.edit && (
                <Link className="fila" to={`/canciones/${song.id}/editar${fromEvent ? `?t=${steps}${delEvento}` : ''}`}><span className="fila-label"><Icon name="edit" /> Editar canción</span></Link>
              )}
            </div>
            <CompartirCancion song={song} />
            {can.delete && <ConfirmarEliminar text="Eliminar canción" question={`¿Eliminar "${song.title}"?`}
              onConfirm={() => deleteSong(song.id)} onDone={() => navigate(volverA)} />}
          </div>
        </div>,
        document.body,
      )}

      {hoja === 'tono' && (
        <CambiarTonalidad
          tono={tono || guessKey(song.content)} steps={steps} capo={capo} notation={settings.notation}
          fijo={fromEvent ? fromEvent.name : ''}
          onGuardar={(nuevoSteps, nuevoCapo) => { if (!fromEvent) setSteps(nuevoSteps); setCapo(nuevoCapo); setHoja(null); }}
          onCerrar={() => setHoja(null)}
        />
      )}
    </div>
  );
}

/** "½ tono", "1 tono", "1½ tonos"… a partir de semitonos. */
function enTonos(semitonos) {
  const enteros = Math.floor(semitonos / 2);
  const medio = semitonos % 2 === 1;
  if (!enteros) return '½ tono';
  return `${enteros}${medio ? '½' : ''} ${enteros === 1 && !medio ? 'tono' : 'tonos'}`;
}

/** Hoja "Cambiar tonalidad": tocar la nota, ♭ / ♯ y el capo. Se aplica al tocar Guardar. */
function CambiarTonalidad({ tono, steps, capo, notation, fijo, onGuardar, onCerrar }) {
  const inicial = partesDeTono(transposeKey(tono, steps)) || { letra: 'C', alt: '' };
  const [letra, setLetra] = useState(inicial.letra);
  const [alt, setAlt] = useState(inicial.alt);
  const [cejilla, setCejilla] = useState(capo);
  const nuevos = tono && !fijo ? pasosHacia(tono, letra, alt) : steps;
  const nombre = (k) => displayKey(tono, k, notation);
  const cambio = nuevos !== steps || cejilla !== capo;
  const alternar = (a) => setAlt((x) => (x === a ? '' : a));
  return createPortal(
    <div className="modal-fondo hoja-fondo" role="dialog" aria-modal="true" aria-label="Cambiar tonalidad" onClick={onCerrar}>
      <div className="hoja-abajo" onClick={(e) => e.stopPropagation()}>
        <div className="hoja-cabeza">
          <button type="button" className="hoja-cerrar" onClick={onCerrar} aria-label="Cerrar">✕</button>
          <h2>Cambiar tonalidad</h2>
        </div>
        {tono ? (
          <>
            <p className="hoja-original">Original {nombre(0)}{fijo ? ` · fijado por "${fijo}"` : ''}</p>
            <div className={`notas-grilla ${fijo ? 'fijo' : ''}`} role="radiogroup" aria-label="Nota">
              {LETRAS.map((l) => (
                <button key={l} type="button" role="radio" aria-checked={l === letra} disabled={!!fijo}
                  className={`nota-btn ${l === letra ? 'elegida' : ''}`} onClick={() => setLetra(l)}>
                  {notation === 'latino' ? LATINO[l] : l}
                </button>
              ))}
            </div>
            <div className="alteraciones">
              <button type="button" disabled={!!fijo} className={alt === 'b' ? 'elegida' : ''} aria-pressed={alt === 'b'} onClick={() => alternar('b')}>♭</button>
              <span aria-hidden="true" />
              <button type="button" disabled={!!fijo} className={alt === '#' ? 'elegida' : ''} aria-pressed={alt === '#'} onClick={() => alternar('#')}>♯</button>
            </div>
            <p className="hoja-resultado">Tono: <strong>{nombre(nuevos)}</strong>{nuevos ? ` (${nuevos > 0 ? '+' : ''}${nuevos})` : ''}</p>
          </>
        ) : <p className="muted">Esta canción no tiene tono elegido.</p>}
        <h3 className="hoja-sub">Capo</h3>
        <div className="cejilla">
          <button type="button" onClick={() => setCejilla((c) => Math.max(0, c - 1))} disabled={cejilla === 0} aria-label="Bajar capo">⌄</button>
          <span className="cejilla-num">{cejilla}{tono && <small> ({nombre(nuevos - cejilla)})</small>}</span>
          <button type="button" onClick={() => setCejilla((c) => Math.min(7, c + 1))} disabled={cejilla === 7} aria-label="Subir capo">⌃</button>
          {cejilla > 0 && <span className="muted small">Tocas como en {tono ? nombre(nuevos - cejilla) : '…'} · {enTonos(cejilla)} más abajo</span>}
        </div>
        <button type="button" className="btn primary big hoja-guardar" disabled={!cambio} onClick={() => onGuardar(nuevos, cejilla)}>Guardar</button>
      </div>
    </div>,
    document.body,
  );
}
