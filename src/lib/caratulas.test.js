import { describe, expect, it, vi } from 'vitest';
import { buscarCaratula, caratulaDe, esMiniaturaVacia, linkBuscarSpotify, miniaturaYouTube } from './caratulas.js';

const link = (id) => `https://open.spotify.com/track/${id}`;
const responde = (datos, ok = true) => vi.fn(async () => ({ ok, status: ok ? 200 : 404, json: async () => datos }));

describe('carátulas de Spotify', () => {
  it('pide la carátula una sola vez por canción', async () => {
    const pedir = responde({ thumbnail_url: 'https://i.scdn.co/image/abc' });
    const l = link('AAAAAAAAAAAAAAAAAAAAA1');
    expect(await buscarCaratula(l, pedir)).toBe('https://i.scdn.co/image/abc');
    expect(await buscarCaratula(`${l}?si=123`, pedir)).toBe('https://i.scdn.co/image/abc');
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(pedir.mock.calls[0][0]).toBe(`https://open.spotify.com/oembed?url=${encodeURIComponent(l)}`);
  });
  it('sin link de Spotify no pide nada', async () => {
    const pedir = responde({});
    expect(await buscarCaratula('', pedir)).toBe('');
    expect(await buscarCaratula('https://example.com/x', pedir)).toBe('');
    expect(pedir).not.toHaveBeenCalled();
  });
  it('si falla queda sin carátula y se puede volver a intentar', async () => {
    const l = link('AAAAAAAAAAAAAAAAAAAAA2');
    expect(await buscarCaratula(l, responde({}, false))).toBe('');
    expect(await buscarCaratula(l, vi.fn(async () => { throw new Error('sin internet'); }))).toBe('');
    expect(await buscarCaratula(l, responde({ thumbnail_url: 'https://i.scdn.co/image/ok' }))).toBe('https://i.scdn.co/image/ok');
  });
  it('un fallo no traba a las demás aunque sean muchas', async () => {
    const pedir = vi.fn(async (u) => { if (u.includes('B0')) throw new Error('x'); return { ok: true, json: async () => ({ thumbnail_url: 'https://i.scdn.co/image/n' }) }; });
    const r = await Promise.all(Array.from({ length: 10 }, (_, i) => buscarCaratula(link(`AAAAAAAAAAAAAAAAAAAAB${i}`), pedir)));
    expect(r.filter(Boolean)).toHaveLength(9);
  });
  it('solo acepta imágenes por https', () => {
    expect(caratulaDe({ thumbnail_url: 'javascript:alert(1)' })).toBe('');
    expect(caratulaDe({ thumbnail_url: null })).toBe('');
    expect(caratulaDe(null)).toBe('');
  });
  it('arma la búsqueda con título y autor', () => {
    expect(linkBuscarSpotify('¡Santo! ¡Santo!', 'Reginald Heber (trad. Juan B. Cabrera)')).toBe('https://open.spotify.com/search/Santo%20Santo%20Reginald%20Heber');
    expect(linkBuscarSpotify('', '')).toBe('');
  });
});

describe('miniaturas de YouTube', () => {
  it('sale del id del video, en chico o en grande', () => {
    expect(miniaturaYouTube('https://youtu.be/dQw4w9WgXcQ?si=1')).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg');
    expect(miniaturaYouTube('https://www.youtube.com/watch?v=dQw4w9WgXcQ', true)).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  });
  it('sin link de un video no hay miniatura', () => {
    expect(miniaturaYouTube('')).toBe('');
    expect(miniaturaYouTube(undefined)).toBe('');
    expect(miniaturaYouTube('https://example.com/watch?v=dQw4w9WgXcQ')).toBe('');
  });
  it('reconoce la imagen gris de un video que no existe', () => {
    expect(esMiniaturaVacia({ naturalWidth: 120 })).toBe(true);
    expect(esMiniaturaVacia({ naturalWidth: 320 })).toBe(false);
  });
});
