import { describe, expect, it } from 'vitest';
import { aCentavos, conDescuento, describirCupon, estadoPlan, finPlan, planDe, precioTxt, problemaCupon, sumarMeses, totalAPagar, trasPago, validarCupon } from './planes.js';

const DIA = 86400000;
const t = (s) => new Date(`${s}T12:00:00`).getTime();
const prueba = { plan: 'prueba', createdAt: t('2027-01-01'), cupon: null };
const mitad = { codigo: 'FUNDADORA', tipo: 'porcentaje', valor: 50, meses: 12, at: t('2027-01-10') };

describe('vencimiento', () => {
  it('una iglesia sin plan es gratis y no vence', () => {
    expect(estadoPlan(planDe({ name: 'X' }))).toMatchObject({ limitado: false, vencido: false });
  });
  it('la prueba dura 30 días', () => {
    expect(estadoPlan(prueba, t('2027-01-02')).dias).toBe(29);
    expect(estadoPlan(prueba, prueba.createdAt + 30 * DIA - 1).vencido).toBe(false);
    expect(estadoPlan(prueba, prueba.createdAt + 30 * DIA).vencido).toBe(true);
    expect(estadoPlan(prueba, prueba.createdAt + 24 * DIA).porVencer).toBe(true);
  });
  it('los meses gratis se suman a lo que queda, o desde que se usó el cupón si ya venció', () => {
    const c = { tipo: 'gratis', meses: 2 };
    expect(finPlan({ ...prueba, cupon: { ...c, at: t('2027-01-05') } })).toBe(prueba.createdAt + 90 * DIA);
    expect(finPlan({ ...prueba, cupon: { ...c, at: t('2027-06-01') } })).toBe(t('2027-06-01') + 60 * DIA);
  });
  it('convierte las fechas de Firebase', () => {
    expect(planDe({ plan: 'pagado', vence: { toMillis: () => 5 } }).vence).toBe(5);
  });
});

describe('cobro', () => {
  it('los montos se guardan en centavos de dólar', () => {
    expect([100, 50, 1200, 150000].map(precioTxt)).toEqual(['1 USD', '0,50 USD', '12 USD', '1.500 USD']);
    expect(['1', '0.5', '0,5', '1.99'].map(aCentavos)).toEqual([100, 50, 50, 199]);
    for (const mal of ['', 'uno', '1.999', '-1']) expect(aCentavos(mal)).toBeNaN();
  });
  it('descuento por porcentaje y por monto, nunca bajo cero', () => {
    expect(conDescuento(100, mitad)).toBe(50);
    expect(conDescuento(100, { tipo: 'monto', valor: 25 })).toBe(75);
    expect(conDescuento(100, { tipo: 'monto', valor: 200 })).toBe(0);
  });
  it('el descuento dura solo los meses que le quedan al cupón', () => {
    expect(totalAPagar(10000, 3, { ...mitad, usados: 11 })).toBe(25000);
    expect(totalAPagar(10000, 2, null)).toBe(20000);
  });
  it('pagar corre el vencimiento desde donde estaba, o desde hoy si ya venció', () => {
    const p = { plan: 'pagado', vence: t('2027-03-10'), cupon: null };
    expect(trasPago(p, 1, 100, t('2027-03-01')).vence).toBe(t('2027-04-10'));
    expect(trasPago(p, 1, 100, t('2027-05-01')).vence).toBe(t('2027-06-01'));
  });
  it('el cupón se gasta mes a mes y se termina', () => {
    const p = { ...prueba, cupon: mitad };
    expect(trasPago(p, 1, 100, t('2027-01-20'))).toMatchObject({ monto: 50, cupon: { usados: 1 }, terminado: '' });
    expect(trasPago(p, 12, 100, t('2027-01-20'))).toMatchObject({ monto: 600, cupon: null, terminado: 'FUNDADORA' });
  });
  it('los meses gratis no se pierden ni se repiten al pagar', () => {
    const p = { ...prueba, cupon: { codigo: 'REGALO', tipo: 'gratis', valor: 0, meses: 1, at: t('2027-01-02') } };
    const r = trasPago(p, 1, 100, t('2027-01-20'));
    expect(r).toMatchObject({ monto: 100, cupon: null, terminado: 'REGALO' });
    expect(r.vence).toBe(sumarMeses(prueba.createdAt + 60 * DIA, 1));
  });
  it('fin de mes', () => {
    expect(sumarMeses(t('2027-01-31'), 1)).toBe(t('2027-02-28'));
    expect(sumarMeses(t('2027-12-15'), 2)).toBe(t('2028-02-15'));
  });
});

describe('cupones', () => {
  const c = { codigo: 'HOLA', activo: true, usos: 0, max: 1, hasta: null };
  it('avisa por qué no sirve', () => {
    expect(problemaCupon(c)).toBe('');
    expect(problemaCupon(null)).toMatch('no existe');
    expect(problemaCupon({ ...c, activo: false })).toMatch('disponible');
    expect(problemaCupon({ ...c, usos: 1 })).toMatch('todas las veces');
    expect(problemaCupon({ ...c, hasta: 1 })).toMatch('venció');
    expect(problemaCupon(c, ['HOLA'])).toMatch('ya usó');
  });
  it('revisa los datos al crearlo', () => {
    const ok = { codigo: 'HOLA', tipo: 'porcentaje', valor: 50, meses: 12, max: 10 };
    expect(validarCupon(ok)).toBe('');
    expect(validarCupon({ ...ok, tipo: 'gratis', valor: 0 })).toBe('');
    for (const mal of [{ codigo: 'a' }, { valor: 101 }, { meses: 0 }, { max: 0 }, { meses: 1.5 }]) expect(validarCupon({ ...ok, ...mal })).not.toBe('');
  });
  it('lo describe', () => {
    expect(describirCupon(mitad)).toBe('50% de descuento por 12 meses');
    expect(describirCupon({ tipo: 'monto', valor: 50, meses: 3 })).toBe('0,50 USD de descuento por 3 meses');
    expect(describirCupon({ tipo: 'gratis', meses: 1 })).toBe('1 mes gratis');
  });
});
