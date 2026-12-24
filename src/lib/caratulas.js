// Carátulas de Spotify para las canciones que tienen pegado su link de Spotify.
// Usa oEmbed (https://developer.spotify.com/documentation/embeds/reference/oembed): no pide cuenta ni clave.
// Las condiciones de Spotify no dejan guardar sus carátulas: aquí solo se recuerdan mientras la app está abierta.
import { linkAbrir } from './spotify.js';
import { idYouTube } from './youtube.js';

const MAX_A_LA_VEZ = 4;
const pedidas = new Map(); // link → Promise<string>
const cola = [];
let enCurso = 0;

function siguiente() {
  while (enCurso < MAX_A_LA_VEZ && cola.length) {
    const tarea = cola.shift();
    enCurso += 1;
    tarea().finally(() => { enCurso -= 1; siguiente(); });
  }
}

/** Dirección de la carátula, solo si viene por https. '' si la respuesta no trae una. */
export function caratulaDe(respuesta) {
  const u = respuesta?.thumbnail_url;
  return typeof u === 'string' && u.startsWith('https://') ? u : '';
}

/** Carátula del link de Spotify de una canción. Devuelve '' si no hay link, no hay internet o Spotify no responde. */
export function buscarCaratula(spotify, pedir = (u) => fetch(u)) {
  const link = linkAbrir(spotify);
  if (!link) return Promise.resolve('');
  if (!pedidas.has(link)) {
    pedidas.set(link, new Promise((ok) => {
      cola.push(async () => {
        try {
          const r = await pedir(`https://open.spotify.com/oembed?url=${encodeURIComponent(link)}`);
          if (!r.ok) throw new Error(String(r.status));
          ok(caratulaDe(await r.json()));
        } catch {
          pedidas.delete(link); // la próxima vez se intenta de nuevo
          ok('');
        }
      });
      siguiente();
    }));
  }
  return pedidas.get(link);
}

/** Miniatura del video de YouTube de una canción, o '' si no tiene. Chica: 320×180. Grande: 480×360, con franjas negras. */
export function miniaturaYouTube(youtube, grande = false) {
  const id = idYouTube(youtube);
  return id ? `https://i.ytimg.com/vi/${id}/${grande ? 'hqdefault' : 'mqdefault'}.jpg` : '';
}

/** Si el video ya no existe, YouTube manda una imagen gris de 120×90. */
export const esMiniaturaVacia = (img) => img.naturalWidth <= 120;

/** Búsqueda en Spotify con el título y el autor, para encontrar el link y pegarlo. */
export function linkBuscarSpotify(titulo, autor = '') {
  const q = [titulo, autor.replace(/\(.*?\)/g, '')].join(' ').replace(/[¡!¿?/]/g, ' ').replace(/\s+/g, ' ').trim();
  return q ? `https://open.spotify.com/search/${encodeURIComponent(q)}` : '';
}
