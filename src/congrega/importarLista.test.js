import { describe, expect, it } from 'vitest';
import { PLANTILLA, armarPersonas, clasificar, completar, fechaISO, filasCsv, leerPlanilla, reconocer, separarNombre, textoDe } from './importarLista.js';

const HOY = new Date('2026-12-22T12:00:00Z');
const armar = (csv) => { const r = reconocer(filasCsv(csv)); return armarPersonas(r.datos, r.columnas, HOY); };

/** Un .zip mínimo sin comprimir, para armar un .xlsx de prueba. */
function zip(archivos) {
  const e = new TextEncoder(); const partes = []; const central = []; let pos = 0;
  for (const [ruta, texto] of Object.entries(archivos)) {
    const n = e.encode(ruta); const d = e.encode(texto);
    const l = new DataView(new ArrayBuffer(30)); l.setUint32(0, 0x04034b50, true); l.setUint32(18, d.length, true); l.setUint32(22, d.length, true); l.setUint16(26, n.length, true);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, pos, true);
    partes.push(l.buffer, n, d); central.push(c.buffer, n); pos += 30 + n.length + d.length;
  }
  const f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(10, Object.keys(archivos).length, true); f.setUint32(16, pos, true);
  return new Blob([...partes, ...central, f.buffer]);
}

describe('leer la planilla', () => {
  it('CSV con ; o con , comillas y tildes de Windows', () => {
    expect(filasCsv('Nombre;Correo\r\n"Pérez; Ana";a@b.cl\r\n;;\r\n')).toEqual([['Nombre', 'Correo'], ['Pérez; Ana', 'a@b.cl']]);
    expect(filasCsv('a,b\n"di ""hola""\nya",2')).toEqual([['a', 'b'], ['di "hola"\nya', '2']]);
    expect(textoDe(new Uint8Array([0x50, 0xe9, 0x72, 0x65, 0x7a]))).toBe('Pérez');
  });
  it('Excel: textos compartidos, celdas saltadas, fechas y celulares como número; usa la primera hoja del libro', async () => {
    const x = zip({
      'xl/workbook.xml': '<workbook xmlns:r="x"><sheets><sheet name="Personas" sheetId="2" r:id="rId2"/><sheet name="Otra" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
      'xl/sharedStrings.xml': '<sst><si><t>Nombre</t></si><si><r><t>Fecha </t></r><r><t>nacimiento</t></r></si><si><t>Mu&#241;oz &amp; C&#xED;a</t></si></sst>',
      'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row><c r="A1"><v>1</v></c></row></sheetData></worksheet>',
      'xl/worksheets/sheet2.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" s="1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>Celular</t></is></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" s="3"/><c r="C2" s="2"><v>29294</v></c><c r="D2"><v>9.11112222E8</v></c></row></sheetData></worksheet>',
    });
    const filas = await leerPlanilla(x);
    expect(filas).toEqual([['Nombre', '', 'Fecha nacimiento', 'Celular'], ['Muñoz & Cía', '', '29294', '911112222']]);
    expect(fechaISO(filas[1][2], HOY)).toBe('1980-03-14');
  });
  it('avisa si es un Excel antiguo', async () => {
    await expect(leerPlanilla(new Blob([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])]))).rejects.toThrow(/xlsx/);
  });
});

describe('entender los datos', () => {
  it('fechas en orden día/mes, y nunca inventadas', () => {
    expect(fechaISO('3/4/1980', HOY)).toBe('1980-04-03');
    expect(fechaISO('14-03-80', HOY)).toBe('1980-03-14');
    expect(fechaISO('01.02.15', HOY)).toBe('2015-02-01');
    expect(fechaISO('1980-03-14 00:00:00', HOY)).toBe('1980-03-14');
    ['31/02/1980', '14/03', 'marzo', '14/03/2090', ''].forEach((x) => expect(fechaISO(x, HOY)).toBe(''));
  });
  it('separa el nombre completo', () => {
    expect(separarNombre('Juan Pérez Soto')).toEqual({ nombre: 'Juan', apellido: 'Pérez Soto' });
    expect(separarNombre('Ana María Pérez Soto')).toEqual({ nombre: 'Ana María', apellido: 'Pérez Soto' });
    expect(separarNombre('Pérez Soto, Ana')).toEqual({ nombre: 'Ana', apellido: 'Pérez Soto' });
  });
  it('encuentra los títulos aunque haya un encabezado antes, y deja vacías las columnas que no conoce', () => {
    const r = reconocer(filasCsv('Listado 2026;;\nNOMBRES;Apellido Paterno;Rut\nAna;Pérez;1-9'));
    expect(r.columnas).toEqual(['nombre', 'apellido', '']);
    expect(r.datos).toEqual([['Ana', 'Pérez', '1-9']]);
  });
  it('la planilla de ejemplo se lee completa y sin avisos', () => {
    const [ana, tomas] = armar(PLANTILLA);
    expect(ana.persona).toEqual({ name: 'Ana María Pérez Soto', nombre: 'Ana María', apellido: 'Pérez Soto', birthday: '03-14', rangoEdad: 'Adulto', esNino: false, miembro: true, tipo: 'Regular', teams: ['Adoración'] });
    expect(ana.ficha).toMatchObject({ telefono: '9 1111 2222', email: 'ana@ejemplo.cl', fechaNacimiento: '1980-03-14', genero: 'Femenino', estadoCivil: 'Casado/a', comuna: 'Maipú' });
    expect(tomas.persona).toMatchObject({ rangoEdad: 'Niño', esNino: true, miembro: false });
    expect([...ana.avisos, ...tomas.avisos]).toEqual([]);
    expect(ana.familia).toBe(tomas.familia);
  });
  it('“Familia Rojas” y “Rojas” son la misma familia', () => {
    expect(armar('Nombre;Familia\nAna Pérez;Familia Rojas\nLuis Rojas;Rojas').map((x) => x.familia)).toEqual(['Rojas', 'Rojas']);
  });
  it('avisa de lo que no entiende', () => {
    const [p] = armar('Nombre;Correo;Fecha nacimiento\nAna Pérez;ana(arroba)x;marzo');
    expect(p.avisos).toHaveLength(2);
    expect(p.ficha).toEqual({});
  });
});

describe('repetidas', () => {
  const que = (csv, people, fichas) => clasificar(armar(csv), people, fichas).map((x) => x.key || x.que);
  it('reconoce a quien ya está, también si vino de Planning Center', () => {
    expect(que('Nombre\nana perez', [{ key: 'pco-1', nombre: 'Ana', apellido: 'Pérez Soto' }])).toEqual(['pco-1']);
  });
  it('otro segundo apellido u otra fecha de nacimiento es otra persona', () => {
    expect(que('Nombre\nJuan Pérez Rojas', [{ key: 'a', nombre: 'Juan', apellido: 'Pérez Soto' }])).toEqual(['nueva']);
    expect(que('Nombre;Nacimiento\nJuan Pérez;01/01/2010', [{ key: 'a', name: 'Juan Pérez' }], new Map([['a', { fechaNacimiento: '1980-01-01' }]]))).toEqual(['nueva']);
  });
  it('un hijo con el celular de su mamá no se confunde con ella', () => {
    expect(que('Nombre;Celular\nTomás Rojas;9 1111 2222', [{ key: 'a', name: 'Ana Pérez' }], new Map([['a', { telefono: '911112222' }]]))).toEqual(['nueva']);
  });
  it('si calza con dos, desempata el celular; si no, queda dudosa', () => {
    const dos = [{ key: 'a', name: 'Ana Pérez' }, { key: 'b', name: 'Ana Pérez' }];
    expect(que('Nombre\nAna Pérez', dos)).toEqual(['dudosa']);
    expect(que('Nombre;Celular\nAna Pérez;+56 9 1111 2222', dos, new Map([['b', { telefono: '9 1111 2222' }]]))).toEqual(['b']);
  });
  it('repetida dentro de la misma planilla, y sin nombre', () => {
    expect(que('Nombre;Correo\nAna Pérez;\nANA PÉREZ;\n;x@y.cl', [])).toEqual(['nueva', 'repetida', 'sinNombre']);
  });
  it('completar nunca cambia lo que ya estaba', () => {
    expect(completar({ email: 'a@b.cl', comuna: '', miembro: false }, { email: 'otro@b.cl', comuna: 'Maipú', miembro: true, genero: 'Femenino' })).toEqual({ comuna: 'Maipú', genero: 'Femenino' });
  });
});
