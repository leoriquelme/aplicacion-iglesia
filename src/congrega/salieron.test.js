import { describe, expect, it } from 'vitest';
import { quienesSalieron } from './salieron.js';

const m = (o) => new Map(Object.entries(o));
describe('quienes ya no están en la iglesia', () => {
  const people = m({ ana: { name: 'Ana', uid: 'ana' }, beto: { name: 'Beto', uid: 'beto' }, nina: { name: 'Nina', uid: '' } });
  it('muestra a quien salió y a quien quedó sin ficha visible, nunca a los miembros ni a quien no tiene cuenta', () => {
    const r = quienesSalieron({ people, members: m({ ana: {} }), fichas: m({ ana: {}, beto: {}, nina: {}, ida: {} }), cuentas: m({ beto: { email: 'b@x.cl' }, ida: { nombre: 'Ida', email: 'i@x.cl' } }) });
    expect(r).toEqual([
      { key: 'beto', nombre: 'Beto', correo: 'b@x.cl', datos: ['ficha privada', 'correo'] },
      { key: 'ida', nombre: 'Ida', correo: 'i@x.cl', datos: ['ficha privada', 'correo'] },
    ]);
  });
  it('si no se pudo leer la lista de miembros, no muestra a nadie', () => {
    expect(quienesSalieron({ people, members: new Map() })).toEqual([]);
  });
});
