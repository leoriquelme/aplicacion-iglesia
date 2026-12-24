import { describe, expect, it, vi } from 'vitest';

vi.mock('./firebase.js', () => ({ db: null }));
vi.mock('../congrega/estacion.jsx', () => ({ registrar: () => {} }));
const { cambiosDeMisDatos, miNacimiento } = await import('./misDatos.js');

describe('mis datos', () => {
  it('muestra una sola fecha de nacimiento: la de la iglesia y, si falta, la de la cuenta', () => {
    expect(miNacimiento({ fechaNacimiento: '1990-05-02' }, { birthDate: '1990-05-01' })).toBe('1990-05-02');
    expect(miNacimiento({}, { birthDate: '1990-05-01' })).toBe('1990-05-01');
    expect(miNacimiento(undefined, null)).toBe('');
  });
  it('anota solo lo que cambió', () => {
    const d = { telefono: '+56911112222', comuna: 'Ñuñoa' };
    expect(cambiosDeMisDatos(d, { ...d, telefono: ' +56933334444 ' }, '2026-12-24').cambios).toEqual(['telefono']);
    expect(cambiosDeMisDatos(d, d, '2026-12-24').cambios).toEqual([]);
  });
  it('no toca la fecha de nacimiento desde el formulario', () => {
    const { datos } = cambiosDeMisDatos({ fechaNacimiento: '1990-05-02' }, { fechaNacimiento: '1990-05-02', telefono: '1' }, '2026-12-24');
    expect(datos).not.toHaveProperty('fechaNacimiento');
  });
  it('el consentimiento queda con fecha y no se vuelve a escribir', () => {
    expect(cambiosDeMisDatos({}, { consentimiento: true }, '2026-12-24').datos).toMatchObject({ consentimiento: true, fechaConsentimiento: '2026-12-24' });
    expect(cambiosDeMisDatos({ consentimiento: true }, { consentimiento: true }, '2026-12-24').datos).not.toHaveProperty('consentimiento');
  });
});
