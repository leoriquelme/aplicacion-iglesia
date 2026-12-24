// Tapa de una canción: la carátula de Spotify si la canción tiene su link; si no, un cuadro de color con una nota.
import { useEffect, useRef, useState } from 'react';
import { buscarCaratula } from '../lib/caratulas.js';
import Icon from './Icon.jsx';

// Siempre el mismo color para la misma canción.
const tono = (id) => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) % 6;

/** onCaratula(true/false): avisa si se está mostrando una carátula (para poner la atribución a Spotify). */
export default function Tapa({ song, grande = false, onCaratula }) {
  const ref = useRef(null);
  const [url, setUrl] = useState('');
  const [lista, setLista] = useState(false);
  // Solo se pide cuando la canción está por verse en pantalla.
  useEffect(() => {
    setUrl(''); setLista(false);
    if (!song.spotify) return undefined;
    let viva = true;
    const pedir = () => buscarCaratula(song.spotify).then((u) => { if (viva) setUrl(u); });
    if (typeof IntersectionObserver === 'undefined') { pedir(); return () => { viva = false; }; }
    const ojo = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { ojo.disconnect(); pedir(); } }, { rootMargin: '200px' });
    ojo.observe(ref.current);
    return () => { viva = false; ojo.disconnect(); };
  }, [song.spotify]);
  return (
    <span ref={ref} className={`tapa ${grande ? 'tapa-grande' : ''} ${lista ? 'con-caratula' : ''}`} data-tono={tono(song.id)} aria-hidden="true">
      {!lista && <Icon name="music" />}
      {url && <img src={url} alt="" onLoad={() => { setLista(true); onCaratula?.(true); }} onError={() => setUrl('')} />}
    </span>
  );
}

/** Spotify pide mostrar de dónde vienen las carátulas. */
export function CreditoSpotify() {
  return <p className="credito-spotify muted small">Carátulas de <a href="https://open.spotify.com" target="_blank" rel="noopener noreferrer">Spotify</a></p>;
}
