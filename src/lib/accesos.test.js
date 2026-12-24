import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rutaCanciones } from './accesos.js';

const now = new Date(2026, 11, 24, 10, 0);
const songs = [{ id: 's1', title: 'Sublime gracia' }];
const culto = { id: 'c1', name: 'Servicio de Adoración', tipo: 'culto', date: '2026-12-27', time: '11:45', items: [{ songId: 's1' }] };
const ir = (x) => rutaCanciones({ mode: 'cloud', events: [culto], songs, eventsReady: true, ...x }, now);

describe('acceso directo a las canciones', () => {
  it('abre el próximo servicio que tiene canciones', () => {
    expect(ir({ events: [{ ...culto, id: 'viejo', date: '2026-12-20' }, culto] })).toBe('/eventos/c1');
    expect(ir({ eventsReady: false })).toBe('/eventos/c1'); // copia guardada, sin internet
  });
  it('espera mientras faltan los eventos o las canciones, pero no para siempre', () => {
    expect(ir({ events: [], eventsReady: false })).toBe(null);
    expect(ir({ songs: [] })).toBe(null);
    expect(ir({ songs: [], esperado: true })).toBe('/eventos');
  });
  it('sin canciones anotadas va a los eventos; sin iglesia, a las canciones', () => {
    expect(ir({ events: [{ ...culto, items: [] }] })).toBe('/eventos');
    expect(ir({ mode: 'personal' })).toBe('/canciones');
  });
});

describe('manifiesto', () => {
  const { shortcuts } = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  const app = readFileSync('src/App.jsx', 'utf8');
  it('cada acceso abre una página que existe y tiene su ícono', () => {
    expect(shortcuts.length).toBeGreaterThan(0);
    for (const s of shortcuts) {
      const ruta = s.url.replace('./#', '');
      expect(app.includes(`path="${ruta}"`) || app.includes(`path="${ruta}/*"`), s.url).toBe(true);
      for (const i of s.icons) expect(existsSync(`public/${i.src}`), i.src).toBe(true);
    }
  });
});
