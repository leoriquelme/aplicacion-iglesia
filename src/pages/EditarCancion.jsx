import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { KEYS, customBases, parseMeta, parseSong, syncOrder } from '../lib/chordpro.js';
import SectionButtons from '../components/SectionButtons.jsx';
import { autodetect } from '../lib/importar.js';
import SongView from '../components/SongView.jsx';
import Icon from '../components/Icon.jsx';
import { DECLARACION } from '../lib/comunidad.js';
import YaEnComunidad from '../components/YaEnComunidad.jsx';
import ConfirmX from '../components/ConfirmX.jsx';
import { esLinkSpotify } from '../lib/spotify.js';
import { linkBuscarSpotify } from '../lib/caratulas.js';
import Tapa from '../components/Tapa.jsx';
import { esLinkYouTube } from '../lib/youtube.js';
import SpotifyLogo from '../components/SpotifyLogo.jsx';
import YouTubeLogo from '../components/YouTubeLogo.jsx';

const BORRADOR = 'cancionero-borrador';
const pick = (f) => ({ title: f.title, author: f.author, key: f.key, content: f.content, bpm: f.bpm || '', compas: f.compas || '', spotify: f.spotify || '', youtube: f.youtube || '' });
function leerBorrador() {
  try {
    const b = JSON.parse(localStorage.getItem(BORRADOR));
    return b && b.content ? b : null;
  } catch {
    return null;
  }
}
function guardarBorrador(f) {
  try { localStorage.setItem(BORRADOR, JSON.stringify(pick(f))); } catch { /* sin espacio */ }
}
function borrarBorrador() {
  try { localStorage.removeItem(BORRADOR); } catch { /* nada */ }
}

// Solo compases (métrica). El estilo (balada, rock…) ya no se escribe aquí.
const COMPASES = ['4/4', '3/4', '6/8', '2/4', '12/8'];

const PLANTILLA = `[VERSO]
[G]Escribe aquí la [C]letra con los [G]acordes
[D]entre corchetes, justo antes de la [G]sílaba.

[CORO]
[C]Este es el [G]coro`;

/** Borrador con letra de verdad (no solo el título): ese se conserva aunque se llegue buscando otra canción. */
function borradorEscrito() {
  const b = leerBorrador();
  return b && b.content !== PLANTILLA ? b : null;
}

export default function EditarCancion() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { songs, settings, saveSong, shareSong, isTest, me, can } = useStore();
  const textRef = useRef(null);
  const pendingCursor = useRef(null);
  const existing = songs.find((s) => s.id === id);
  const [form, setForm] = useState(
    () => existing || location.state?.imported || (!id && borradorEscrito()) || { title: location.state?.titulo || (!id && leerBorrador()?.title) || '', author: '', key: 'G', content: PLANTILLA }
  );
  const [acepta, setAcepta] = useState(false); // la declaración de quien agrega la letra; sin ella no se comparte
  const [preguntarCompartir, setPreguntarCompartir] = useState(false);
  const [error, setError] = useState('');
  const [detectMsg, setDetectMsg] = useState('');
  const [verMultimedia, setVerMultimedia] = useState(false);
  const [preguntarSalir, setPreguntarSalir] = useState(false);
  // Canción existente: los cambios NO se guardan solos. Solo se guardan al tocar "Listo".
  // Si sales con la flecha y hay cambios, se pregunta si quieres descartarlos.
  // Canción nueva: se guarda un borrador en este equipo hasta pulsar "Crear".
  const original = useRef(existing ? JSON.stringify(pick(existing)) : null);
  const hayCambios = !!existing && JSON.stringify(pick(form)) !== original.current;

  useEffect(() => {
    if (!can.edit || existing || id) return;
    guardarBorrador(form);
  }, [form]); // eslint-disable-line react-hooks/exhaustive-deps

  // Si se cierra la pestaña o se recarga con cambios sin guardar, el navegador avisa.
  useEffect(() => {
    if (!hayCambios) return undefined;
    const avisar = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [hayCambios]);

  const sePuedeCompartir = !existing && Boolean(shareSong) && !isTest;
  const volverA = existing ? `/canciones/${existing.id}${location.search}` : '/canciones';
  const deshacerTodo = () => {
    setForm(existing);
    setDetectMsg('');
    setError('');
  };

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  // Inserta "[NOMBRE]" donde está el cursor, empezando una sección nueva.
  const insertSection = (name) => {
    const ta = textRef.current;
    const v = form.content;
    const pos = ta ? ta.selectionStart : v.length;
    const lineStart = v.lastIndexOf('\n', pos - 1) + 1;
    const at = pos > lineStart && v.slice(lineStart, pos).trim() ? v.indexOf('\n', pos) === -1 ? v.length : v.indexOf('\n', pos) : lineStart;
    const before = v.slice(0, at);
    const after = v.slice(at).replace(/^\n/, '');
    const prefix = before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
    const insert = `${prefix}[${name}]\n`;
    const content = before + insert + after;
    setForm((f) => ({ ...f, content }));
    pendingCursor.current = before.length + insert.length;
  };

  // Después de insertar, deja el cursor listo para escribir la nueva sección.
  useLayoutEffect(() => {
    const ta = textRef.current;
    if (pendingCursor.current === null || !ta) return;
    ta.focus();
    ta.setSelectionRange(pendingCursor.current, pendingCursor.current);
    pendingCursor.current = null;
  }, [form.content]);

  const sectionNames = parseSong(form.content).map((s) => s.name);

  if (!can.edit) {
    return <div className="page"><p>Tu perfil no permite editar canciones.</p><Link to="/canciones">← Volver</Link></div>;
  }

  if (id && !existing) {
    return (
      <div className="page">
        <p>No se encontró la canción.</p>
        <Link to="/canciones">← Volver a canciones</Link>
      </div>
    );
  }


  const onContent = (e) => {
    const content = e.target.value;
    // Si se pega una canción con {title:}, {artist:} o {key:}, se usan esos datos.
    const meta = parseMeta(content);
    setForm((f) => ({
      ...f,
      content,
      title: f.title || meta.title || '',
      author: f.author || meta.author || '',
      key: meta.key && !f.key ? meta.key : f.key,
    }));
  };

  const submit = (e) => {
    e.preventDefault();
    guardar(acepta);
  };

  const guardar = (compartir, sinCompartir = false) => {
    setPreguntarCompartir(false);
    if (!form.title.trim()) {
      setError('La canción necesita un título.');
      return;
    }
    if (form.compas && !COMPASES.includes(form.compas)) {
      setError('Elige un compás de la lista (por ejemplo 4/4 o 6/8).');
      return;
    }
    if (sePuedeCompartir && !compartir && !sinCompartir) {
      setPreguntarCompartir(true);
      return;
    }
    const newId = saveSong({ ...(existing || {}), ...form, ...(existing || !me?.name ? {} : { agregadaPor: me.name }), ...(existing ? { order: syncOrder(existing.order, existing.content, form.content) } : {}), title: form.title.trim(), author: form.author.trim() });
    if (!existing) {
      borrarBorrador();
      // Si no se puede (sin internet o sin permiso), la canción igual queda guardada y se puede compartir después.
      if (sePuedeCompartir && compartir) shareSong({ ...form, id: newId, title: form.title.trim(), author: form.author.trim() }).catch(() => {});
    }
    navigate(existing ? volverA : `/canciones/${newId}`);
  };

  return (
    <div className="page wide">
      <div className="editor-barra">
        <Link
          to={volverA}
          className="barra-btn atras"
          aria-label="Volver"
          onClick={(e) => {
            if (hayCambios) {
              e.preventDefault();
              setPreguntarSalir(true);
            }
          }}
        >‹</Link>
        <div className="editor-barra-titulo">
          <span className="muted small">{existing ? 'Editar canción' : 'Nueva canción'}</span>
          <strong>{form.title.trim() || 'Sin título'}</strong>
        </div>
        <button type="submit" form="editor-cancion" className="btn primary">{existing ? 'Listo' : 'Crear'}</button>
      </div>
      <form id="editor-cancion" onSubmit={submit} className="editor">
        <div className="editor-fields">
          <label>
            Título
            <input value={form.title} onChange={set('title')} placeholder="Ej. Cuán grande es Él" />
          </label>
          {/* El borrador se olvida solo si no se alcanzó a escribir la letra. */}
          {!existing && <YaEnComunidad titulo={form.title} onUsar={() => { if (form.content === PLANTILLA) borrarBorrador(); }} />}
          <div className="row gap">
            <label className="grow">
              Autor
              <input value={form.author} onChange={set('author')} placeholder="Opcional" />
            </label>
            <label>
              Tono
              <select value={form.key} onChange={set('key')}>
                <option value="">—</option>
                {KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
          </div>
          <div className="row gap">
            <label>
              Tempo (BPM)
              <input
                type="number" min="30" max="260" inputMode="numeric" style={{ width: '7rem' }}
                value={form.bpm || ''}
                onChange={(e) => setForm((f) => ({ ...f, bpm: e.target.value ? Math.min(260, Math.max(0, Number(e.target.value))) : '' }))}
                placeholder="Ej. 72"
              />
            </label>
            <label>
              Compás
              <select value={form.compas || ''} onChange={(e) => setForm((f) => ({ ...f, compas: e.target.value }))}>
                <option value="">—</option>
                {COMPASES.map((c) => <option key={c} value={c}>{c}</option>)}
                {form.compas && !COMPASES.includes(form.compas) && <option value={form.compas}>{form.compas} (elige otro)</option>}
              </select>
              {form.compas && !COMPASES.includes(form.compas) && <span className="error small">Elige un compás de la lista.</span>}
            </label>
          </div>
          <div className="multimedia">
            <button type="button" className={`btn small multimedia-btn ${verMultimedia ? 'activo' : ''}`} onClick={() => setVerMultimedia((v) => !v)} aria-expanded={verMultimedia}>
              <Icon name="play" /> Multimedia
              {(form.spotify || form.youtube) && (
                <span className="multimedia-logos">
                  {form.spotify && <SpotifyLogo size={16} />}
                  {form.youtube && <YouTubeLogo size={16} />}
                </span>
              )}
              <span className="multimedia-flecha" aria-hidden="true">{verMultimedia ? '▴' : '▾'}</span>
            </button>
            {verMultimedia && (
              <div className="multimedia-panel">
                <label>
                  <span className="multimedia-label"><SpotifyLogo size={16} /> Link de Spotify</span>
                  <input
                    type="url" inputMode="url"
                    value={form.spotify || ''}
                    onChange={(e) => setForm((f) => ({ ...f, spotify: e.target.value.trim().slice(0, 300) }))}
                    placeholder="Spotify → Compartir → Copiar enlace"
                  />
                  {!esLinkSpotify(form.spotify) && <span className="error small">Ese link no parece de Spotify. Debe empezar con https://open.spotify.com/…</span>}
                </label>
                <div className="multimedia-caratula">
                  {linkBuscarSpotify(form.title, form.author) && (
                    <a className="btn small" href={linkBuscarSpotify(form.title, form.author)} target="_blank" rel="noopener noreferrer"><SpotifyLogo size={16} /> Buscar en Spotify</a>
                  )}
                </div>
                <label>
                  <span className="multimedia-label"><YouTubeLogo size={16} /> Link de YouTube</span>
                  <input
                    type="url" inputMode="url"
                    value={form.youtube || ''}
                    onChange={(e) => setForm((f) => ({ ...f, youtube: e.target.value.trim().slice(0, 300) }))}
                    placeholder="YouTube → Compartir → Copiar enlace"
                  />
                  {!esLinkYouTube(form.youtube) && <span className="error small">Ese link no parece de un video de YouTube.</span>}
                </label>
                <div className="multimedia-caratula">
                  <Tapa song={{ id: 'nueva', spotify: form.spotify, youtube: form.youtube }} />
                  <span className="muted small grow">La canción muestra la carátula de Spotify. Si no tiene, usa la imagen del video de YouTube.</span>
                </div>
                <p className="muted small">Los dos son opcionales. Aparecen como botones en la canción y en el servicio.</p>
              </div>
            )}
          </div>
          <div className="field">
            <label htmlFor="letra" className="field-label">Letra y acordes</label>
            <div className="row gap wrap between">
              <SectionButtons existingNames={sectionNames} customBases={customBases(form.content)} onInsert={insertSection} />
              <button
                type="button"
                className="btn small"
                title="Convierte acordes escritos arriba de la letra (sin corchetes) al formato [G]"
                onClick={() => {
                  const r = autodetect(form.content);
                  if (!r.chords && !r.headers) {
                    setDetectMsg('No encontré acordes sin corchetes. La canción ya está lista.');
                  } else {
                    setForm((f) => ({ ...f, content: r.content }));
                    const partes = [];
                    if (r.chords) partes.push(`${r.chords} ${r.chords === 1 ? 'línea de acordes' : 'líneas de acordes'}`);
                    if (r.headers) partes.push(`${r.headers} ${r.headers === 1 ? 'título de sección' : 'títulos de sección'}`);
                    setDetectMsg(`✓ Listo: convertí ${partes.join(' y ')}. Revisa la vista previa.`);
                  }
                }}
              >
                <Icon name="guitar" /> Autodetectar acordes
              </button>
              {!existing && (
                <Link className="btn small primary" to="/canciones/importar">⤓ Importar desde la web</Link>
              )}
            </div>
            {detectMsg && <p className={`small ${detectMsg.startsWith('✓') ? 'ok' : 'muted'}`} style={{ margin: 0 }}>{detectMsg}</p>}
            <textarea id="letra" ref={textRef} value={form.content} onChange={onContent} rows={18} spellCheck={false} />
          </div>
          <details className="help">
            <summary>Ayuda</summary>
            <ul>
              <li>Sección: <code>[CORO]</code> sola en una línea; termina con una línea vacía.</li>
              <li>Acorde antes de la sílaba: <code>[G]Cuán grande es [C]Él</code></li>
              <li>Cada sección una vez; el orden se elige después.</li>
            </ul>
          </details>
          {sePuedeCompartir && (
            <label className="check declaracion">
              <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
              <span className="small">{DECLARACION}</span>
            </label>
          )}
          {error && <p className="error">{error}</p>}
          {!existing && (
            <div className="row gap">
              <button className="btn primary">Crear</button>
              <Link className="btn" to="/canciones" onClick={borrarBorrador}>Cancelar</Link>
            </div>
          )}
          {hayCambios && (
            <div className="row gap wrap editor-sin-guardar">
              <span className="small muted">Cambios sin guardar. Toca <strong>Listo</strong> para guardarlos.</span>
              <ConfirmX
                label="Volver a como estaba"
                className="btn small"
                text="↺ Volver a como estaba"
                armedText="¿Borrar tus cambios? Toca otra vez"
                onConfirm={deshacerTodo}
              />
            </div>
          )}
        </div>
        <div className="editor-preview">
          <div className="muted small">Vista previa</div>
          <h2>{form.title || 'Sin título'}</h2>
          <SongView content={form.content} songKey={form.key} settings={settings} fontSize={18} />
        </div>
      </form>
      {preguntarCompartir && createPortal(
        <div className="modal-fondo" role="dialog" aria-modal="true" aria-label="Compartir la canción" onClick={() => setPreguntarCompartir(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Antes de crearla</h2>
            <p>{DECLARACION}</p>
            <div className="modal-botones">
              <button type="button" className="btn primary" onClick={() => guardar(true)}>Acepto y crear</button>
              <button type="button" className="btn" onClick={() => guardar(false, true)}>Solo para mi iglesia</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
      {preguntarSalir && createPortal(
        <div className="modal-fondo" role="dialog" aria-modal="true" aria-label="¿Descartar cambios?" onClick={() => setPreguntarSalir(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>¿Descartar cambios?</h2>
            <p className="muted">Hiciste cambios en esta canción y no los guardaste. Si sales, la canción queda como estaba.</p>
            <div className="modal-botones">
              <button type="button" className="btn primary" onClick={() => setPreguntarSalir(false)}>Seguir editando</button>
              <button type="button" className="btn danger" onClick={() => navigate(volverA)}>Descartar cambios</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
