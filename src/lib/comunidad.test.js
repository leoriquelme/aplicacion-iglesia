import { describe, expect, it, vi } from 'vitest';
import { buscarEnComunidad, compartidaAtrasada, conHimnos, cargarComunidad, copiaDeComunidad, mismoTitulo, parecidas } from './comunidad.js';

const items = [
  { id: 'a', title: 'Dios, cuán grande es', author: 'Himno', churchName: 'Iglesia Norte', content: '[G]Señor mi Dios' },
  { id: 'b', title: 'Cuán grande es Él', author: 'Carl Boberg', churchName: 'Iglesia Sur', content: '[C]Al contem[G]plar los cielos' },
  { id: 'c', title: 'Santo, Santo, Santo', author: '', churchName: 'Iglesia Sur', content: '[D]Señor omnipotente' },
];
const ids = (l) => l.map((x) => x.id);

describe('canciones de la comunidad', () => {
  it('encuentra parecidas sin tildes ni signos, primero la que empieza igual', () => {
    expect(ids(parecidas(items, 'cuan grande'))).toEqual(['b', 'a']);
    expect(ids(parecidas(items, 'santo santo'))).toEqual(['c']);
  });
  it('sirve escribir título y autor juntos', () => {
    expect(ids(parecidas(items, 'grande boberg'))).toEqual(['b']);
  });
  it('con menos de 3 letras no busca', () => {
    expect(parecidas(items, 'cu')).toEqual([]);
    expect(parecidas(items, ' ¡! ')).toEqual([]);
  });
  it('la búsqueda completa mira también la iglesia y la letra', () => {
    expect(ids(buscarEnComunidad(items, 'iglesia sur'))).toEqual(['b', 'c']);
    expect(buscarEnComunidad(items, 'contemplar los')).toMatchObject([{ id: 'b', linea: 'Al contemplar los cielos' }]);
    expect(buscarEnComunidad(items, 'no existe')).toEqual([]);
    expect(buscarEnComunidad(items, '')).toHaveLength(3);
  });
  it('suma los himnos de la app sin repetir los que ya están', () => {
    const r = conHimnos(items);
    expect(buscarEnComunidad(r, 'castillo fuerte')).toHaveLength(1);
    expect(buscarEnComunidad(r, 'santo santo santo').map((x) => x.id)).toEqual(['c']);
  });
  it('sabe cuándo la copia compartida quedó atrasada', () => {
    const s = { title: 'A', content: '[G]a', key: 'G', order: ['CORO'] };
    expect(compartidaAtrasada({ ...s, author: '' }, s)).toBe(false);
    expect(compartidaAtrasada(s, { ...s, notes: ['x'] })).toBe(false);
    expect(compartidaAtrasada(s, { ...s, content: '[G]b' })).toBe(true);
    expect(compartidaAtrasada(s, { ...s, order: ['VERSO', 'CORO'] })).toBe(true);
  });
  it('reconoce el mismo título', () => {
    expect(mismoTitulo('¡Santo santo SANTO!', 'Santo, Santo, Santo')).toBe(true);
    expect(mismoTitulo('Santo', 'Santo, Santo')).toBe(false);
  });
  it('la copia guarda de qué iglesia viene y no arrastra otros datos', () => {
    expect(copiaDeComunidad({ ...items[1], sharedBy: 'Ana', order: ['CORO'] }, 5)).toEqual({
      title: 'Cuán grande es Él', author: 'Carl Boberg', key: '', content: '[C]Al contem[G]plar los cielos',
      order: ['CORO'], copiedFrom: { church: 'Iglesia Sur', por: 'Ana', at: 5 },
    });
  });
  it('baja la lista una vez por 5 minutos y reintenta si falló', async () => {
    const bajar = vi.fn().mockRejectedValueOnce(new Error('sin internet')).mockResolvedValue(items);
    await expect(cargarComunidad(bajar, 0)).rejects.toThrow('sin internet');
    await cargarComunidad(bajar, 0);
    await cargarComunidad(bajar, 1000);
    expect(bajar).toHaveBeenCalledTimes(2);
    await cargarComunidad(bajar, 6 * 60 * 1000);
    expect(bajar).toHaveBeenCalledTimes(3);
  });
});
