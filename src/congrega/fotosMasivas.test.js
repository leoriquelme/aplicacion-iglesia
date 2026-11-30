import { describe, expect, it } from 'vitest';
import { deflateRawSync } from 'node:zlib';
import { buscarPersona, emparejarFotos, ignorar, leerZip, nombreDeArchivo } from './fotosMasivas.js';

const people = [
  { key: 'a', nombre: 'Juan Carlos', apellido: 'Pérez Soto' },
  { key: 'b', nombre: 'María José', apellido: 'Núñez', apodo: 'Coté' },
  { key: 'c', nombre: 'Juan', apellido: 'Rojas' },
  { key: 'd', name: 'Pedro Díaz' },
  { key: 'pco-123456', nombre: 'Ana', apellido: 'Rojas' },
];

describe('nombreDeArchivo', () => {
  it('quita carpeta, extensión, tildes y separadores', () => {
    expect(nombreDeArchivo('fotos/Juan_Carlos-Pérez Soto (1).JPG')).toBe('juan carlos perez soto');
  });
});

describe('buscarPersona', () => {
  it('nombre completo exacto', () => expect(buscarPersona('Juan Carlos Pérez Soto.jpg', people).key).toBe('a'));
  it('parte del nombre (nombre y apellido)', () => expect(buscarPersona('juan perez.jpeg', people).key).toBe('a'));
  it('apodo y apellido', () => expect(buscarPersona('Cote Nunez.png', people).key).toBe('b'));
  it('nombre de cuenta', () => expect(buscarPersona('pedro_diaz.webp', people).key).toBe('d'));
  it('palabras de más en el archivo', () => expect(buscarPersona('Pedro Díaz 2024.jpg', people).key).toBe('d'));
  it('formato de Planning Center: nombre y número', () => {
    expect(buscarPersona('Ana_Rojas__123456.jpg', people).key).toBe('pco-123456');
    expect(buscarPersona('Pedro_Diaz__99999999.jpg', people).key).toBe('d');
    expect(buscarPersona('fotos/Juan_Rojas__55555.JPG', people).key).toBe('c');
  });
  it('número de Planning Center', () => expect(buscarPersona('123456.jpg', people).key).toBe('pco-123456'));
  it('solo el nombre de pila no se adivina', () => {
    const r = buscarPersona('Juan.jpg', people);
    expect(r.key).toBe(null);
    expect(r.candidatos.sort()).toEqual(['a', 'c']);
  });
  it('apellido compartido deja candidatas', () => {
    const r = buscarPersona('Rojas.jpg', people);
    expect(r.key).toBe(null);
    expect(r.candidatos.sort()).toEqual(['c', 'pco-123456']);
  });
  it('sin coincidencia', () => expect(buscarPersona('IMG_2034.jpg', people)).toEqual({ key: null, candidatos: [] }));
});

describe('emparejarFotos', () => {
  it('dos fotos de la misma persona quedan para elegir a mano', () => {
    const r = emparejarFotos([{ id: 1, ruta: 'Juan Rojas.jpg' }, { id: 2, ruta: 'juan rojas (2).jpg' }, { id: 3, ruta: 'Ana Rojas.jpg' }], people);
    expect(r.map((x) => x.key)).toEqual([null, null, 'pco-123456']);
    expect(r[0].repetida).toBe(true);
  });
});

describe('ignorar', () => {
  it('archivos del sistema', () => {
    expect(ignorar('__MACOSX/fotos/._Juan.jpg')).toBe(true);
    expect(ignorar('.DS_Store')).toBe(true);
    expect(ignorar('fotos/Juan.jpg')).toBe(false);
  });
});

/** Arma un .zip mínimo (para probar el lector). */
function zip(entradas) {
  const enc = new TextEncoder();
  const locales = []; const central = []; let off = 0;
  for (const { ruta, datos, comprimir } of entradas) {
    const nombre = enc.encode(ruta);
    const cuerpo = comprimir ? deflateRawSync(datos) : datos;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(comprimir ? 8 : 0, 8);
    h.writeUInt32LE(cuerpo.length, 18); h.writeUInt32LE(datos.length, 22); h.writeUInt16LE(nombre.length, 26);
    locales.push(h, nombre, cuerpo);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(comprimir ? 8 : 0, 10);
    c.writeUInt32LE(cuerpo.length, 20); c.writeUInt32LE(datos.length, 24); c.writeUInt16LE(nombre.length, 28);
    c.writeUInt32LE(off, 42);
    central.push(c, nombre);
    off += 30 + nombre.length + cuerpo.length;
  }
  const cd = Buffer.concat(central);
  const e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entradas.length, 8); e.writeUInt16LE(entradas.length, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return new Blob([Buffer.concat([...locales, cd, e])]);
}

describe('leerZip', () => {
  it('lee imágenes comprimidas y sin comprimir, y salta lo demás', async () => {
    const a = Buffer.from('foto-uno'.repeat(50));
    const b = Buffer.from('foto-dos');
    const r = await leerZip(zip([
      { ruta: 'fotos/Juan Pérez.jpg', datos: a, comprimir: true },
      { ruta: 'Ana.png', datos: b, comprimir: false },
      { ruta: 'leeme.txt', datos: b, comprimir: false },
      { ruta: '__MACOSX/._Ana.png', datos: b, comprimir: false },
    ]));
    expect(r.map((x) => x.ruta)).toEqual(['fotos/Juan Pérez.jpg', 'Ana.png']);
    expect(Buffer.from(await r[0].blob.arrayBuffer()).equals(a)).toBe(true);
    expect(r[1].blob.type).toBe('image/png');
  });
  it('rechaza algo que no es zip', async () => {
    await expect(leerZip(new Blob(['hola']))).rejects.toThrow(/zip/);
  });
});
