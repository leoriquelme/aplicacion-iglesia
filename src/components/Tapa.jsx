// Tapa de una canción: la carátula de Spotify si tiene su link; si no, la miniatura de su video de YouTube;
// y si no tiene ninguno (o no responden), un cuadro de color con una nota.
import { useCallback, useEffect, useRef, useState } from 'react';
import { buscarCaratula, esMiniaturaVacia, miniaturaYouTube } from '../lib/caratulas.js';
import Icon from './Icon.jsx';
import { SpotifyCompleto, YouTubeCompleto } from './LogosFuente.jsx';
import YouTubeLogo from './YouTubeLogo.jsx';

// Siempre el mismo color para la misma canción.
const tono = (id) => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % 6;

/** onCaratula(id, 'spotify' | 'youtube' | ''): avisa de dónde salió la imagen, para mostrar la fuente. */
export default function Tapa({ song, grande = false, onCaratula }) {
  const ref = useRef(null);
  const [imagen, setImagen] = useState(null); // { url, fuente }
  const [lista, setLista] = useState(false);
  const { id, spotify, youtube } = song;
  const deYouTube = miniaturaYouTube(youtube, grande);
  const video = deYouTube ? { url: deYouTube, fuente: 'youtube' } : null;
  // Solo se pide cuando la canción está por verse en pantalla.
  useEffect(() => {
    setImagen(null); setLista(false); onCaratula?.(id, '');
    if (!spotify && !video) return undefined;
    let viva = true;
    const pedir = () => buscarCaratula(spotify).then((u) => { if (viva) setImagen(u ? { url: u, fuente: 'spotify' } : video); });
    if (typeof IntersectionObserver === 'undefined') { pedir(); return () => { viva = false; }; }
    const ojo = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { ojo.disconnect(); pedir(); } }, { rootMargin: '200px' });
    ojo.observe(ref.current);
    return () => { viva = false; ojo.disconnect(); };
  }, [id, spotify, deYouTube, onCaratula]); // eslint-disable-line react-hooks/exhaustive-deps

  const fallo = () => setImagen(imagen.fuente === 'spotify' ? video : null);
  const cargo = (e) => {
    if (imagen.fuente === 'youtube' && esMiniaturaVacia(e.currentTarget)) { fallo(); return; }
    setLista(true); onCaratula?.(id, imagen.fuente);
  };
  return (
    <span ref={ref} className={`tapa ${grande ? 'tapa-grande' : ''} ${lista ? `con-caratula de-${imagen.fuente}` : ''}`} data-tono={tono(id)} aria-hidden="true">
      {!lista && <Icon name="music" />}
      {imagen && <img key={imagen.url} src={imagen.url} alt="" onLoad={cargo} onError={fallo} />}
    </span>
  );
}

/** Recuerda de dónde salió cada imagen de la pantalla: [fuentes, anotar], con fuentes = { idCanción: 'spotify' | 'youtube' }. */
export function useFuentes() {
  const [fuentes, setFuentes] = useState({});
  const anotar = useCallback((id, f) => setFuentes((v) => ((v[id] || '') === f ? v : { ...v, [id]: f })), []);
  return [fuentes, anotar];
}

/** YouTube pide marcar cuáles imágenes son suyas: su ícono junto al autor. */
export function MarcaYouTube({ fuente }) {
  return fuente === 'youtube' ? <span className="marca-youtube" title="Imagen de YouTube"><YouTubeLogo size={14} /></span> : null;
}

/** De dónde vienen las imágenes que se están viendo: solo sus logos, sin frase, porque Spotify y YouTube exigen mostrarlos con su link. */
export function CreditoCaratulas({ fuentes }) {
  const hay = Object.values(fuentes);
  const spotify = hay.includes('spotify');
  const youtube = hay.includes('youtube');
  if (!spotify && !youtube) return null;
  return (
    <p className="credito-caratulas">
      {spotify && <a href="https://open.spotify.com" target="_blank" rel="noopener noreferrer" aria-label="Carátulas de Spotify" title="Carátulas de Spotify"><SpotifyCompleto /></a>}
      {youtube && <a href="https://www.youtube.com" target="_blank" rel="noopener noreferrer" aria-label="Imágenes de YouTube" title="Imágenes de YouTube"><YouTubeCompleto /></a>}
    </p>
  );
}
