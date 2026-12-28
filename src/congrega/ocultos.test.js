import { describe, expect, it } from 'vitest';
import { cambioVisible, conOcultos } from './ocultos.js';

const marta = { key: 'm', name: 'Marta', birthday: '12-30', teams: ['Coro'] };

describe('datos que se ocultan de quien está inactivo', () => {
  it('saca el cumpleaños y los equipos de la ficha visible y los guarda aparte', () => {
    expect(cambioVisible(marta, undefined, true)).toEqual({ quitar: ['birthday', 'teams'], poner: {}, guardar: { birthday: '12-30', teams: ['Coro'] } });
  });
  it('una vez oculto no hay nada más que hacer, y el Pastor lo sigue viendo', () => {
    const p = { key: 'm', name: 'Marta' }; const ficha = { ocultos: { birthday: '12-30', teams: ['Coro'] } };
    expect(cambioVisible(p, ficha, true)).toBeNull();
    expect(conOcultos(p, ficha)).toEqual(marta);
  });
  it('si se editó después, manda lo nuevo y no se pierde lo demás', () => {
    expect(cambioVisible({ key: 'm', teams: [] }, { ocultos: { birthday: '12-30', teams: ['Coro'] } }, true).guardar).toEqual({ birthday: '12-30', teams: [] });
  });
  it('al reactivar vuelve lo oculto, sin pisar lo que ya tiene', () => {
    expect(cambioVisible({ key: 'm', teams: ['Bajo'] }, { ocultos: { birthday: '12-30', teams: ['Coro'] } }, false)).toEqual({ quitar: [], poner: { birthday: '12-30' }, guardar: null });
  });
  it('a una persona activa no le cambia nada', () => expect(cambioVisible(marta, {}, false)).toBeNull());
});
