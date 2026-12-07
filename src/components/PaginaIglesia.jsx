import { useStore } from '../lib/store.jsx';
import { PAGINA_IGLESIA } from '../data/iglesia.js';
import Icon from './Icon.jsx';

/** Muestra el dominio sin https:// ni www. para que se lea corto. */
export function dominio(url) {
  try { return new URL(url).host.replace(/^www\./, ''); } catch { return url; }
}

/** Enlace destacado a la página web de la iglesia (reemplaza a los antiguos avisos). */
export default function PaginaIglesia({ url = PAGINA_IGLESIA }) {
  const { church } = useStore();
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="card bloque-musica bloque-pagina">
      <span className="bloque-musica-icono" aria-hidden="true"><Icon name="globe" size="1.6rem" /></span>
      <span className="grow">
        <strong>Página de {church?.name || 'la iglesia'}</strong>
        <span className="muted small">Noticias y actividades · {dominio(url)}</span>
      </span>
      <span className="fila-flecha" aria-hidden="true">↗</span>
    </a>
  );
}
