import { describe, expect, it } from 'vitest';
import { ordenEnEvento } from './ordenEvento.js';

const song = { id: 'fiel', order: ['Verso 1', 'Coro 1'] };

describe('orden de una canción en un evento', () => {
  it('usa el orden elegido para el evento', () => {
    const ev = { items: [{ songId: 'otra', order: ['Puente'] }, { songId: 'fiel', order: ['Coro 1', 'Verso 1', 'Coro 1'] }] };
    expect(ordenEnEvento(ev, song)).toEqual(['Coro 1', 'Verso 1', 'Coro 1']);
  });
  it('sin evento o sin orden propio, usa el de la canción', () => {
    expect(ordenEnEvento(null, song)).toBe(song.order);
    expect(ordenEnEvento({}, song)).toBe(song.order);
    expect(ordenEnEvento({ items: [{ songId: 'fiel', order: [] }] }, song)).toBe(song.order);
  });
});
