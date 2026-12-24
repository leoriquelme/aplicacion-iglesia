import { describe, expect, it } from 'vitest';
import { analyzeSong, buildSong, importSong, isChordLine, mergeChordLine, mergeWithPrevious, parseHeader, removeSection, sectionNames, setSectionType, splitSection } from './importar.js';
import { parseSong } from './chordpro.js';

describe('detectar acordes', () => {
  it('reconoce líneas de acordes', () => {
    expect(isChordLine('G      D/F#     Em   C')).toBe(true);
    expect(isChordLine('Am7  |  Dsus4  Bb  F#m7b5  (x2)')).toBe(true);
    expect(isChordLine('Sol   Re   Mim   Do')).toBe(true);
    expect(isChordLine('Cuán grande es Él')).toBe(false);
    expect(isChordLine('A ti sea la gloria')).toBe(false);
  });
  it('pone los acordes en su columna', () => {
    expect(mergeChordLine('G          C', 'Cuán grande es Él')).toBe('[G]Cuán grande[C] es Él');
    expect(mergeChordLine('G       D       G', 'Santo es')).toBe('[G]Santo es[D]        [G]');
  });
  it('reconoce títulos de sección', () => {
    expect(parseHeader('CORO:')).toEqual({ base: 'CORO', rest: '', times: 1 });
    expect(parseHeader('Coro (x2)')).toEqual({ base: 'CORO', rest: '', times: 2 });
    expect(parseHeader('Estrofa 2')).toEqual({ base: 'VERSO', rest: '', times: 1 });
    expect(parseHeader('Intro: G D Em C')).toEqual({ base: 'INTRO', rest: 'G D Em C', times: 1 });
    expect(parseHeader('[Pre-Coro]')).toEqual({ base: 'PRE CORO', rest: '', times: 1 });
    expect(parseHeader('Coro de ángeles canta')).toBe(null);
  });
});

describe('importSong', () => {
  it('convierte una canción con títulos y repeticiones', () => {
    const raw = `Tono: G

Intro: G  D  Em  C

Verso 1
G              D
Primera línea aquí
Em             C
Segunda línea aquí

Coro:
C        G
Este es el coro
D            Em
Que se repite

Verso 2
G              D
Otra estrofa distinta

Coro x2
`;
    const r = importSong(raw);
    expect(r.key).toBe('G');
    const secs = parseSong(r.content);
    expect(secs.map((s) => s.name)).toEqual(['INTRO 1', 'VERSO 1', 'CORO 1', 'VERSO 2']);
    expect(r.order).toEqual(['INTRO 1', 'VERSO 1', 'CORO 1', 'VERSO 2', 'CORO 1', 'CORO 1']);
    expect(r.content).toContain('[G]Primera línea a[D]quí');
    expect(r.content).toContain('[INTRO 1]\n[G] [D] [Em] [C]');
  });
  it('sin títulos, adivina el coro por lo que se repite', () => {
    const raw = `G       D
Estrofa uno

C        G
El coro

G       D
Estrofa dos

C        G
El coro`;
    const r = importSong(raw);
    expect(parseSong(r.content).map((s) => [s.name, s.type])).toEqual([
      ['VERSO 1', 'verse'], ['CORO 1', 'chorus'], ['VERSO 2', 'verse'],
    ]);
    expect(r.order).toEqual(['VERSO 1', 'CORO 1', 'VERSO 2', 'CORO 1']);
  });
});

describe('ajustes manuales', () => {
  const base = {
    sections: [
      { base: 'VERSO', lines: ['a', 'b'] },
      { base: 'CORO', lines: ['c'] },
      { base: 'VERSO', lines: ['d', 'e', 'f'] },
    ],
    order: [0, 1, 2, 1],
    key: '',
  };
  it('cambia el tipo y renumera', () => {
    const s = setSectionType(base, 2, 'PUENTE');
    expect(sectionNames(s.sections)).toEqual(['VERSO 1', 'CORO 1', 'PUENTE 1']);
    expect(buildSong(s.sections, s.order).order).toEqual(['VERSO 1', 'CORO 1', 'PUENTE 1', 'CORO 1']);
  });
  it('une con la anterior', () => {
    const s = mergeWithPrevious(base, 1);
    expect(s.sections.map((x) => x.lines)).toEqual([['a', 'b', 'c'], ['d', 'e', 'f']]);
    expect(s.order).toEqual([0, 1, 0]);
  });
  it('divide una sección', () => {
    const s = splitSection(base, 2, 1, 'CORO');
    expect(sectionNames(s.sections)).toEqual(['VERSO 1', 'CORO 1', 'VERSO 2', 'CORO 2']);
    expect(s.order).toEqual([0, 1, 2, 3, 1]);
  });
  it('quita una sección', () => {
    const s = removeSection(base, 1);
    expect(s.order).toEqual([0, 1]);
    expect(buildSong(s.sections, s.order)).toEqual({ content: '[VERSO 1]\na\nb\n\n[VERSO 2]\nd\ne\nf', order: undefined });
  });
});

import { convertPlainChords, songKey } from './importar.js';
import { transposeChord as tc } from './chordpro.js';
describe('acordes sin corchetes', () => {
  it('pasa los acordes de arriba a [G] para poder transponer', () => {
    const r = convertPlainChords('[CORO]\nG       C\nCuán grande es Él\nAm D');
    expect(r).toBe('[CORO]\n[G]Cuán gra[C]nde es Él\n[Am] [D]');
  });
  it('adivina el tono si no hay', () => {
    expect(songKey({ content: '[VERSO]\nAm   F\nhola mundo' })).toBe('Am');
    expect(songKey({ key: 'D', content: '[G]x' })).toBe('D');
    expect(tc('F♯m', 1)).toBe('Gm');
  });
});

import { autodetect } from './importar.js';
describe('autodetectar', () => {
  it('convierte acordes y títulos sin tocar lo que ya está bien', () => {
    const r = autodetect('[VERSO]\n[G]ya bien\n\nCoro:\nG     D\nSanto santo\n\nEstrofa\nEm\nfin');
    expect(r.content).toBe('[VERSO]\n[G]ya bien\n\n[CORO 1]\n[G]Santo [D]santo\n\n[VERSO 2]\n[Em]fin');
    expect([r.chords, r.headers]).toEqual([2, 2]);
  });
});

describe('líneas de acordes con barras y puntuación', () => {
  it('reconoce |D  |F#m  Esus.', () => {
    expect(isChordLine('|D    |F#m   |Esus.')).toBe(true);
    expect(convertPlainChords('|D     |Esus\nCuán alto monte')).toContain('[Esus]');
  });
});

import { autodetect as detectar } from './importar.js';
describe('texto pegado con caracteres invisibles', () => {
  const base = '[VERSO 1]\n             A             Esus\nCuán grande abismo entre nosotros\n           D    F#m         Esus\nCuán alto monte fallé escalar';
  it.each([
    ['salto de línea especial (U+2028)', base.replace(/\n/g, ' ')],
    ['salto de línea antiguo (\\r)', base.replace(/\n/g, '\r')],
    ['Windows (\\r\\n)', base.replace(/\n/g, '\r\n')],
    ['espacio invisible (U+200B)', base.replace(/ (?=[A-Z])/g, '​ ')],
    ['espacio duro', base.replace(/ {2}/g, '  ')],
  ])('%s', (_, text) => {
    const r = detectar(text);
    expect(r.chords).toBe(2);
    expect(r.content).toContain('Cuán grande a[A]bismo entre no[Esus]sotros');
  });
});

describe('coro escrito dos veces', () => {
  const CORO_A = `G        D
Cantaré de tu amor por siempre
Em       C
alabaré tu nombre Señor`;
  const CORO_B = `G        D
Cantaré de tu amor por siempre,
Em       C
alabaré tu nombre, Señor, oh`;
  const VERSO1 = `C        G
Primera estrofa de la canción
D        G
termina aquí la primera`;
  const VERSO2 = `C        G
Segunda estrofa muy distinta
D        G
con otras palabras nuevas`;

  it('reconoce el coro aunque cambie la puntuación o una palabra', () => {
    const r = analyzeSong([VERSO1, CORO_A, VERSO2, CORO_B].join('\n\n'));
    expect(r.sections.map((s) => s.base)).toEqual(['VERSO', 'CORO', 'VERSO']);
    expect(r.order).toEqual([0, 1, 2, 1]);
  });

  it('separa el coro pegado al verso sin línea en blanco', () => {
    const r = analyzeSong([VERSO1, CORO_A, VERSO2 + '\n' + CORO_A].join('\n\n'));
    expect(r.sections.map((s) => s.base)).toEqual(['VERSO', 'CORO', 'VERSO']);
    expect(r.order).toEqual([0, 1, 2, 1]);
  });

  it('el coro dos veces seguidas en un mismo bloque', () => {
    const r = analyzeSong([VERSO1, CORO_A + '\n' + CORO_A].join('\n\n'));
    expect(r.sections.length).toBe(2);
    expect(r.order).toEqual([0, 1, 1]);
  });

  it('con título "Coro" la segunda vez sin acordes', () => {
    const r = analyzeSong(['Verso\n' + VERSO1, 'Coro\n' + CORO_A, 'Coro\nCantaré de tu amor por siempre\nalabaré tu nombre Señor'].join('\n\n'));
    expect(r.sections.length).toBe(2);
    expect(r.order).toEqual([0, 1, 1]);
  });

  it('dos versos distintos no se juntan', () => {
    const r = analyzeSong([VERSO1, VERSO2].join('\n\n'));
    expect(r.sections.length).toBe(2);
  });
});

describe('notación latina en mayúsculas', () => {
  const TXT = '[INTRO 1]\nLA MI SI DO#m\nLA MI SI DO#m\n\n[VERSO 2]\nLA     MI\nTu amor venció\nSI DO#m\nla oscuridad';
  it('detecta LA MI SI DO#m', () => {
    expect(isChordLine('LA MI SI DO#m')).toBe(true);
    expect(isChordLine('SOL7 RE/FA# FAmaj7')).toBe(true);
    const r = autodetect(TXT);
    expect(r.content).toContain('[La] [Mi] [Si] [Do#m]');
    expect(r.content).toContain('[La]Tu amor[Mi] venció');
    expect(r.content).toContain('[Si]la [Do#m]oscuridad');
  });
  it('se puede cambiar de tono', () => {
    expect(tc('DO#m', 2)).toBe('D#m');
    expect(tc('LA', 0, { notation: 'latino' })).toBe('La');
    expect(tc('RE/FA#', 2)).toBe('E/G#');
  });
  it('la letra en mayúsculas no se confunde', () => {
    expect(isChordLine('MI DIOS ES FIEL')).toBe(false);
  });
});

describe('respeta la estructura del texto pegado', () => {
  // La canción tal como se canta: cada sección en su orden, sin acordes, espacios ni signos.
  const plano = (t) => t.split('\n').filter((l) => !isChordLine(l)).join(' ').replace(/\[[^\]]*\]/g, '').toLowerCase().replace(/[^a-zñáéíóú]+/g, ' ').trim();
  const cantada = (r) => plano(r.order.map((n) => r.sections[n].lines.join('\n')).join('\n'));
  const nombres = (r) => r.order.map((n) => sectionNames(r.sections)[n]);

  const FRASE = 'D        G/D\n¿Quién vendrá a mi lado?\nD\nMi amparo está en el cielo';
  const VERSO1 = 'G            D\nLa mañana canta su bondad\nA         Bm\nel campo entero florece';
  const VERSO2 = 'G            D\nCuando la noche se acerca\nA         Bm\nuna lámpara queda encendida';
  const PRE = 'A        G\nSi pierdo la senda\nGm       D\nhay una voz que llama';
  const CORO = '     G        D\nLevanto mi canto a la aurora\n     A        Bm\nbrilla la luz sobre el valle\n     G     D  A\nnada me faltará';
  const RESPUESTA = 'D        G/D\n¿Quién vendrá a mi lado?\nD\nMi amparo está en el cielo\nD        G/D\n¿Quién levanta al cansado?\nD\nMi amparo está en el cielo';
  const PUENTE = 'Bm       A\nDesde el monte más lejano\nG        F#m\nhasta la orilla del río';
  const CANCION = [FRASE, '( G  D  A  Bm )', VERSO1, PRE, CORO, VERSO2, PRE, CORO, `${RESPUESTA} (oh)`, `${RESPUESTA} (¡sí!)`, PUENTE, PRE].join('\n\n');

  it('una canción sin títulos conserva cada estrofa y el orden', () => {
    const r = analyzeSong(CANCION);
    expect(nombres(r)).toEqual([
      'VERSO 1', 'INTERLUDIO 1', 'VERSO 2', 'PRE CORO 1', 'CORO 1', 'VERSO 3', 'PRE CORO 1', 'CORO 1',
      'PUENTE 1', 'PUENTE 1', 'PUENTE 2', 'PRE CORO 1',
    ]);
    expect(cantada(r).replace(/ (oh|sí)(?= )/g, '')).toBe(plano(CANCION).replace(/ (oh|sí)(?= )/g, ''));
  });

  it('una frase que también abre una estrofa más larga no la parte', () => {
    const r = analyzeSong([FRASE, VERSO1, RESPUESTA].join('\n\n'));
    expect(r.sections.map((s) => s.lines.length)).toEqual([2, 2, 4]);
  });

  it('da lo mismo si viene con una línea vacía entre cada línea', () => {
    const doble = CANCION.split('\n\n').map((b) => b.split('\n').join('\n\n')).join('\n\n\n');
    expect(analyzeSong(doble)).toEqual(analyzeSong(CANCION));
  });

  it('un coro con una línea distinta no pierde esa línea', () => {
    const l = ['Levanto mi canto a la aurora', 'brilla la luz sobre el valle', 'nada me faltará jamás', 'porque tú vas conmigo siempre', 'y tu paz me sostiene hoy'];
    const otro = [...l.slice(0, 4), 'cantaremos juntos amén'];
    const texto = [VERSO1, l.join('\n'), VERSO2, l.join('\n'), otro.join('\n')].join('\n\n');
    const r = analyzeSong(texto);
    expect(nombres(r)).toEqual(['VERSO 1', 'CORO 1', 'VERSO 2', 'CORO 1', 'CORO 2']);
    expect(cantada(r)).toBe(plano(texto));
  });

  it('un himno de tres estrofas y coro no inventa un puente', () => {
    const V3 = 'G            D\nAl final de la jornada\nA         Bm\nveremos el nuevo día';
    const r = analyzeSong([VERSO1, CORO, VERSO2, CORO, V3, CORO].join('\n\n'));
    expect(nombres(r)).toEqual(['VERSO 1', 'CORO 1', 'VERSO 2', 'CORO 1', 'VERSO 3', 'CORO 1']);
  });

  it('con títulos, un verso con una línea vacía en medio sigue siendo un solo verso', () => {
    const r = analyzeSong(`Intro: G D\n\nVerso 1\n${VERSO1}\n\n${PUENTE}\n\nCoro.\n${CORO}\n\nVerso 2\n${VERSO2}\n\nCoro`);
    expect(nombres(r)).toEqual(['INTRO 1', 'VERSO 1', 'CORO 1', 'VERSO 2', 'CORO 1']);
    expect(r.sections[1].lines.length).toBe(4);
  });

  it('un título repetido con número vuelve a esa sección, y (x2) la repite', () => {
    const r = analyzeSong(`Coro 1 (x2)\n${CORO}\n\nCoro 2\n${PUENTE}\n\nCoro 1`);
    expect(nombres(r)).toEqual(['CORO 1', 'CORO 1', 'CORO 2', 'CORO 1']);
  });

  it('reconoce los acordes de Cifra Club y no los toma por letra', () => {
    for (const l of ['A7M  G7+  D4', 'B7(4)  F#m7(b5)  E4/7', 'A7sus  Bb9  C#m7/G#', 'N.C.  G*  D (bis)', 'Am7(9) | D7(#9)']) expect([l, isChordLine(l)]).toEqual([l, true]);
    for (const l of ['Dame Fe', 'Solo a Ti', 'A Dios', 'Mi Amado', 'Gloria']) expect([l, isChordLine(l)]).toEqual([l, false]);
    expect(tc('A7/9', 2)).toBe('B7/9');
    expect(tc('A7/9/C#', 2)).toBe('B7/9/D#');
  });

  it('cambia las letras cirílicas escondidas por las nuestras', () => {
    expect(importSong('G\nnada puedе separarme').content).toContain('nada puede separarme');
  });
});
