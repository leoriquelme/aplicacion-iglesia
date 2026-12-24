// Accesos directos del ícono instalado (public/manifest.webmanifest → shortcuts): en Android salen al
// mantener apretado el ícono. El manifiesto es fijo, por eso "Canciones del servicio" apunta a una
// página de paso (/proximas-canciones) que decide aquí a qué servicio ir.
import { proximoCulto } from './musica.js';
import { eventDateTime } from './stats.js';
import { isSongItem } from './evento.js';

/**
 * A dónde lleva "Canciones del servicio": el próximo servicio con canciones, o la lista de eventos si no hay.
 * Devuelve null mientras los datos todavía vienen en camino. esperado = ya se esperó bastante (sin internet, por ejemplo).
 */
export function rutaCanciones({ mode, events = [], songs = [], eventsReady = true, esperado = false }, now = new Date()) {
  if (mode === 'personal') return '/canciones';
  const culto = proximoCulto(events, songs, now);
  if (culto) return `/eventos/${encodeURIComponent(culto.event.id)}`;
  // Los eventos pueden llegar antes que las canciones: si alguno las tiene anotadas, falta esperarlas.
  const faltanCanciones = events.some((e) => e.date && eventDateTime({ ...e, time: '' }) >= now
    && (e.items || []).some(isSongItem));
  return esperado || (eventsReady && !faltanCanciones) ? '/eventos' : null;
}
