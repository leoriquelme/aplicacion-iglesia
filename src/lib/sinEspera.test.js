import { describe, expect, it, vi } from 'vitest';
import { sinEspera } from './sinEspera.js';

describe('guardar sin quedarse esperando', () => {
  it('devuelve lo guardado, o falla, si Firebase responde a tiempo', async () => {
    await expect(sinEspera(Promise.resolve('ok'), undefined, 50)).resolves.toBe('ok');
    await expect(sinEspera(Promise.reject(new Error('no')), undefined, 50)).rejects.toThrow('no');
  });
  it('sin respuesta sigue igual, y avisa si después lo rechazan', async () => {
    const avisar = vi.fn(); let rechazar;
    await sinEspera(new Promise((_, r) => { rechazar = r; }), avisar, 5);
    expect(avisar).not.toHaveBeenCalled();
    rechazar(new Error('tarde'));
    await new Promise((r) => { setTimeout(r, 0); });
    expect(avisar).toHaveBeenCalledOnce();
  });
});
