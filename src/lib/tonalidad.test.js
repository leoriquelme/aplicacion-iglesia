import { describe, expect, it } from 'vitest';
import { nombreTono, pasosCortos, teclasDePiano } from './tonalidad.js';

const pasos = (tono, nombre, notation) => teclasDePiano(tono, notation).find((t) => t.nombre === nombre)?.steps;

describe('elegir tono en el piano', () => {
  it('cuenta los medios tonos desde el original, por el lado más corto', () => {
    expect(pasos('G', 'A')).toBe(2);
    expect(pasos('G', 'E')).toBe(-3);
    expect(pasos('Am', 'C')).toBe(3);
    expect(pasos('D', 'B♭')).toBe(-4);
    expect(pasos('C', 'F♯')).toBe(6);
    expect(pasosCortos(-7)).toBe(5);
    expect(pasosCortos(12)).toBe(0);
  });
  it('trae las 12 teclas sin repetir, 5 de ellas negras', () => {
    const t = teclasDePiano('Bbm');
    expect(new Set(t.map((x) => x.steps)).size).toBe(12);
    expect(t.filter((x) => x.lugar)).toHaveLength(5);
    expect(teclasDePiano('')).toEqual([]);
  });
  it('escribe el nombre en la notación elegida', () => {
    expect(nombreTono('Bbm', 0)).toBe('B♭m');
    expect(nombreTono('Bb', 0, 'latino')).toBe('Si♭');
    expect(pasos('D', 'Mi', 'latino')).toBe(2);
  });
});
