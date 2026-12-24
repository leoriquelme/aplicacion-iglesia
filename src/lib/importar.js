// Convierte una canción copiada de una página web (acordes en la línea de arriba
// de la letra) al formato de la app: [CORO], [VERSO 2] y acordes como [G].
import { MAX_SECTION_NUMBER, cleanText, guessKey, nextSectionName, sectionHeader } from './chordpro.js';

// Notación latina también en mayúsculas: "LA MI SI DO#m".
const NOTE = '(?:Do|Re|Mi|Fa|Sol|La|Si|DO|RE|MI|FA|SOL|LA|SI|[A-G])[#b♯♭]?';
// Incluye las formas de Cifra Club y LaCuerda: A7M, G7+, B7(4), A7/9, D4, Asus…
const CHORD_TOKEN_RE = new RegExp(
  `^\\(?${NOTE}(?:m(?!aj)|min|maj|M|dim|aug|sus|add|[#b]?\\d+|º|°|\\+|-|\\([^)]*\\)|/\\d+)*(?:/${NOTE})?\\)?$`
);
// Cosas que pueden aparecer en una línea de acordes y no son letra.
const FILLER_RE = /^(\||\|\||-+|\/+|\.+|%|x\d+|\(x\d+\)|\(?\d+x\)?|\*+|:|\(|\)|\(?bis\)?|n\.?c)$/i;

const SECTION_WORDS = [
  [/^(intro|introducci[oó]n)$/i, 'INTRO'],
  [/^(pre[\s-]*coro|precoro|pre[\s-]*chorus|prechorus|pre[\s-]*estribillo)$/i, 'PRE CORO'],
  [/^(coro|estribillo|chorus|refr[aá]n)$/i, 'CORO'],
  [/^(verso|estrofa|verse)$/i, 'VERSO'],
  [/^(puente|bridge)$/i, 'PUENTE'],
  [/^(interludio|interlude)$/i, 'INTERLUDIO'],
  [/^(instrumental|solo)$/i, 'INSTRUMENTAL'],
  [/^(final|outro|cierre)$/i, 'FINAL'],
  [/^(coda|tag)$/i, 'CODA'],
];
const HEADER_RE = /^\s*[[(]?\s*([a-záéíóúñ]+(?:[\s-]+[a-záéíóúñ]+)*)\s*(\d+)?\s*[\])]?\s*[:.]?\s*(.*)$/i;
const KEY_RE = /^\s*(?:tono|tonalidad|key|tono original)\s*:?\s*((?:Do|Re|Mi|Fa|Sol|La|Si|[A-G])[#b]?m?)\b/i;

export function isChordToken(t) {
  return CHORD_TOKEN_RE.test(t);
}

function tokens(line) {
  // Separa también por barras de compás "|" y quita puntos o comas pegados al acorde ("D.", "Esus,").
  return line.trim().split(/[\s|]+/).map((t) => t.replace(/^[.,;:·*]+|[.,;:·*]+$/g, '')).filter(Boolean);
}

/** Una línea es de acordes si todo lo que tiene son acordes (o separadores como "|"). */
export function isChordLine(line) {
  const ts = tokens(line);
  if (!ts.length) return false;
  let chords = 0;
  for (const t of ts) {
    if (isChordToken(t)) chords++;
    else if (!FILLER_RE.test(t)) return false;
  }
  return chords > 0;
}

/** "Coro:", "[VERSO 2]", "Intro: G D Em" → { base, rest } */
export function parseHeader(line) {
  const times = Number(line.match(/\(?\s*x\s*(\d+)\s*\)?\s*$/i)?.[1]) || 1;
  const m = line.replace(/\s*\(?\s*x\s*\d+\s*\)?\s*$/i, '').match(HEADER_RE);
  if (!m) return null;
  const word = m[1].trim();
  const found = SECTION_WORDS.find(([re]) => re.test(word));
  if (!found) return null;
  const rest = m[3].trim();
  if (rest && !isChordLine(rest) && !/^\(?x\d+\)?$/i.test(rest)) return null; // "Coro de ángeles canta…" es letra
  return { base: found[1], rest: isChordLine(rest) ? rest : '', times };
}

// "DO#m" → "Do#m", "LA/DO#" → "La/Do#": la nota latina queda con mayúscula inicial.
const titleLatin = (c) => c.replace(/(^|\/)(DO|RE|MI|FA|SOL|LA|SI)(?=[^a-z]|m|$)/g, (_, a, n) => a + n[0] + n.slice(1).toLowerCase());
const normChord = (c) => titleLatin(c.replace(/[()]/g, '').replace(/♯/g, '#').replace(/♭/g, 'b'));

/** Pone los acordes de la línea de arriba dentro de la letra, en la misma columna. */
export function mergeChordLine(chordLine, lyric) {
  const found = [];
  const re = /[^\s|]+/g;
  let m;
  while ((m = re.exec(chordLine))) {
    const t = m[0].replace(/^[.,;:·*]+|[.,;:·*]+$/g, '');
    if (isChordToken(t)) found.push({ pos: m.index + m[0].indexOf(t), chord: normChord(t) });
  }
  let text = lyric;
  const maxPos = found.length ? found[found.length - 1].pos : 0;
  if (text.length < maxPos) text = text.padEnd(maxPos, ' ');
  for (let i = found.length - 1; i >= 0; i--) {
    const { pos, chord } = found[i];
    text = text.slice(0, pos) + `[${chord}]` + text.slice(pos);
  }
  return text.trimEnd();
}

function chordsOnly(line) {
  return tokens(line).filter(isChordToken).map((c) => `[${normChord(c)}]`).join(' ');
}

const plainKey = (text) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-zñ0-9]+/g, ' ').trim();

// Letra de unas líneas para comparar: sin acordes, tildes ni signos, y sin los ecos entre paréntesis ("(¡yeah!)").
const lyricKey = (lines) => {
  const text = lines.map((l) => l.replace(/\[[^\]]*\]/g, '')).join(' ');
  return plainKey(text.replace(/\([^)]*\)/g, ' ')) || plainKey(text);
};

const words = (k) => (k ? k.split(' ') : []);

/** Parecido entre dos listas (0 a 1), contando lo que coincide en el mismo orden. */
function similarity(x, y) {
  if (!x.length || !y.length) return 0;
  // Largo de la subsecuencia común más larga (LCS).
  let prev = new Array(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    const row = [0];
    for (let j = 1; j <= y.length; j++) {
      row[j] = x[i - 1] === y[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], row[j - 1]);
    }
    prev = row;
  }
  return (2 * prev[y.length]) / (x.length + y.length);
}

/** Parecido entre dos letras (0 a 1), por palabras en el mismo orden. */
export function lyricSimilarity(a, b) {
  return similarity(words(a), words(b));
}

const lyricLines = (lines) => lines.filter((l) => lyricKey([l]));
const chordList = (lines) => lines.join(' ').match(/\[[^\]]*\]/g) || [];

/**
 * ¿Es el mismo bloque escrito otra vez (ej. el coro)? Puede cambiar alguna palabra, pero
 * todas las líneas deben corresponderse: si una línea es distinta, es otra sección y no se pierde.
 */
function isSame(linesA, linesB) {
  const a = lyricKey(linesA);
  const b = lyricKey(linesB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (words(a).length < 4 || words(b).length < 4) return false;
  const la = lyricLines(linesA);
  const lb = lyricLines(linesB);
  const sim = lyricSimilarity(a, b);
  if (la.length !== lb.length) return sim >= 0.97; // la misma letra, cortada en otras líneas
  return sim >= 0.85 && la.every((l, i) => lyricSimilarity(lyricKey([l]), lyricKey([lb[i]])) >= 0.6);
}

/** ¿Alguna línea de un trozo se repite en el otro? Entonces forman una sola estrofa. */
const shareLine = (a, b) => lyricLines(a).some((x) => lyricLines(b).some((y) => isSame([x], [y])));

/**
 * Si un bloque trae pegado (sin línea en blanco) otro bloque que se repite en la canción,
 * o el mismo coro dos veces seguidas, se separa en dos.
 */
function splitMerged(blocks) {
  const out = [];
  for (const b of blocks) out.push(b);
  for (let guard = 0; guard < 20; guard++) {
    let changed = false;
    for (let i = 0; i < out.length && !changed; i++) {
      const a = out[i];
      const al = lyricLines(a.lines).length;
      if (al < 4) continue;
      // El mismo bloque dos veces seguidas: mitad y mitad.
      if (a.lines.length % 2 === 0) {
        const h = a.lines.length / 2;
        if (lyricLines(a.lines.slice(0, h)).length >= 2 && isSame(a.lines.slice(0, h), a.lines.slice(h))) {
          out.splice(i, 1, { ...a, lines: a.lines.slice(0, h) }, { ...a, lines: a.lines.slice(h), times: 1 });
          changed = true;
          continue;
        }
      }
      if (a.base) continue; // con título, se respeta lo que escribió el autor
      for (const b of out) {
        if (b === a || lyricLines(b.lines).length < 2 || b.lines.length >= a.lines.length) continue;
        const n = b.lines.length;
        if (isSame(a.lines.slice(-n), b.lines) && !shareLine(a.lines.slice(0, -n), b.lines)) {
          out.splice(i, 1, { ...a, lines: a.lines.slice(0, -n) }, { base: b.base, lines: a.lines.slice(-n), times: 1 });
          changed = true;
          break;
        }
        if (isSame(a.lines.slice(0, n), b.lines) && !shareLine(a.lines.slice(n), b.lines)) {
          out.splice(i, 1, { base: b.base, lines: a.lines.slice(0, n), times: 1 }, { ...a, base: null, lines: a.lines.slice(n) });
          changed = true;
          break;
        }
      }
    }
    if (!changed) break;
  }
  return out;
}

/**
 * Con los versos titulados ("Verso 1", "Verso 2"…), un bloque sin título es la continuación
 * de la sección de arriba, salvo que se repita en la canción (el coro sin título).
 */
function joinContinuations(blocks) {
  if (!blocks.some((b) => b.base === 'VERSO')) return blocks;
  const out = [];
  for (const b of blocks) {
    const prev = out[out.length - 1];
    const again = blocks.some((x) => x !== b && isSame(x.lines, b.lines));
    if (!b.base && prev?.base && lyricKey(prev.lines) && lyricKey(b.lines) && !again) prev.lines = [...prev.lines, ...b.lines];
    else out.push(b);
  }
  return out;
}

/**
 * Pone tipo a los bloques sin título. "ids" dice qué bloque es repetición de cuál.
 * - Vuelve a aparecer más adelante → CORO. Si siempre va justo antes del coro → PRE CORO.
 * - Se parece mucho al coro → CORO. Distinto a los versos y después del segundo coro → PUENTE.
 * - El resto → VERSO.
 */
function guessBases(blocks, ids) {
  const sung = blocks.map((b, i) => i).filter((i) => lyricKey(blocks[i].lines));
  const seq = sung.map((i) => ids[i]);
  const bases = new Map(); // id → tipo
  for (const i of sung) if (blocks[i].base && !bases.has(ids[i])) bases.set(ids[i], blocks[i].base);

  const free = [...new Set(seq)].filter((id) => !bases.has(id));
  const at = (id) => seq.flatMap((x, i) => (x === id ? [i] : []));
  const returns = (id) => at(id).some((p, k, all) => k > 0 && p > all[k - 1] + 1);
  let repeated = free.filter(returns);
  const titledChorus = [...bases.values()].includes('CORO');
  if (!repeated.length && !titledChorus) repeated = free.filter((id) => at(id).length > 1);
  // Si la canción empieza con un bloque que vuelve y hay otro que también vuelve, el primero es un verso.
  if (repeated.length > 1) repeated = repeated.filter((id) => id !== seq[0]);

  const isChorus = (id) => repeated.includes(id) || bases.get(id) === 'CORO';
  // ¿"b" viene siempre justo después de "a"?
  const leads = (a, b) => a !== b && at(b).every((p, k, all) => seq[p - 1] === a || (k > 0 && all[k - 1] === p - 1));
  const all = [...new Set(seq)];
  for (const id of repeated) {
    const before = all.some((x) => repeated.includes(x) && leads(x, id));
    const pre = !before && all.some((x) => isChorus(x) && at(x).length > 1 && leads(id, x));
    bases.set(id, pre ? 'PRE CORO' : 'CORO');
  }

  const linesOf = (id) => blocks[ids.indexOf(id)].lines;
  const withBase = (base) => [...bases].filter(([, b]) => b === base).map(([id]) => id);
  const choruses = withBase('CORO');
  for (const id of all) {
    if (bases.has(id)) continue;
    const lines = linesOf(id);
    const likeChorus = choruses.some((c) => lyricSimilarity(lyricKey(lines), lyricKey(linesOf(c))) >= 0.6);
    const chorusesBefore = seq.slice(0, seq.indexOf(id)).filter((x, i, a) => choruses.includes(x) && a[i - 1] !== x).length;
    const verses = withBase('VERSO').map(linesOf);
    const likeVerse = verses.some((v) => {
      const a = chordList(v);
      const b = chordList(lines);
      return a.length && b.length ? similarity(a, b) >= 0.75 : lyricLines(v).length === lyricLines(lines).length;
    });
    bases.set(id, likeChorus ? 'CORO' : chorusesBefore >= 2 && verses.length && !likeVerse ? 'PUENTE' : 'VERSO');
  }
  return bases;
}

// Letras cirílicas que se ven igual a las nuestras y vienen escondidas en letras copiadas de algunas páginas.
const LOOKALIKE = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', А: 'A', В: 'B', Е: 'E', С: 'C', О: 'O', Р: 'P', М: 'M', Т: 'T', Н: 'H', К: 'K' };

/** Líneas del texto pegado, limpias. Si vino con una línea vacía entre cada línea, la quita. */
function pastedLines(raw) {
  const lines = cleanText(raw)
    .replace(/[\u0400-\u04ff]/g, (c) => LOOKALIKE[c] || c)
    .replace(/\t/g, '    ')
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => !/^\s*```\w*$/.test(l));
  const full = lines.filter(Boolean).length;
  const alone = lines.filter((l, i) => l && !lines[i - 1] && !lines[i + 1]).length;
  const chords = lines.filter((l) => l && isChordLine(l)).length;
  if (full < 6 || alone < full * 0.8 || chords < full * 0.3) return lines;
  return lines.filter((l, i) => l || !lines[i - 1]); // dos vacías seguidas sí separan secciones
}

/**
 * Analiza el texto pegado. Devuelve { sections: [{ base, lines }], order, key }.
 * - Los títulos como "Coro:" o "Estrofa 2" se convierten en [CORO], [VERSO 2]…
 * - Si no hay títulos, cada bloque del texto es una sección y su tipo se adivina (ver guessBases).
 * - Las secciones repetidas se escriben una sola vez y se guarda el orden original.
 */
export function analyzeSong(raw) {
  const lines = pastedLines(raw);
  let key = '';
  const blocks = [];
  let cur = null;
  const newBlock = (base) => {
    cur = { base, lines: [], times: 1 };
    blocks.push(cur);
    return cur;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) {
      if (cur && cur.lines.length) cur = null;
      continue;
    }
    const k = line.match(KEY_RE);
    if (k) {
      key = k[1];
      continue;
    }
    const header = parseHeader(line);
    if (header) {
      newBlock(header.base).times = Math.min(header.times, 4);
      cur.num = Number(line.match(/^[^\d(]*?(\d+)/)?.[1]) || 0;
      if (header.rest) cur.lines.push(chordsOnly(header.rest));
      continue;
    }
    if (isChordLine(line)) {
      const next = lines[i + 1];
      if (next !== undefined && next.trim() && !isChordLine(next) && !parseHeader(next)) {
        (cur || newBlock(null)).lines.push(mergeChordLine(line, next));
        i++;
      } else {
        (cur || newBlock(null)).lines.push(chordsOnly(line));
      }
      continue;
    }
    (cur || newBlock(null)).lines.push(line.trim());
  }

  const all = splitMerged(joinContinuations(blocks));
  // Los bloques de solo acordes sin título: al comienzo son la intro; después, un interludio.
  all.forEach((b, i) => {
    if (!b.base && !lyricKey(b.lines)) b.base = i === 0 ? 'INTRO' : i === all.length - 1 ? 'FINAL' : 'INTERLUDIO';
  });
  // Para cada bloque, cuál es el primero igual a él. Dos títulos distintos no se juntan.
  const ids = [];
  all.forEach((b, i) => {
    const first = b.lines.length
      ? ids.findIndex((id, k) => id === k && all[k].lines.length && (!b.base || !all[k].base || b.base === all[k].base) && (
        lyricKey(b.lines) ? isSame(all[k].lines, b.lines)
          : !lyricKey(all[k].lines) && chordList(all[k].lines).join() === chordList(b.lines).join()))
      : -1;
    ids.push(first >= 0 ? first : i);
  });
  const bases = guessBases(all, ids);

  const sections = []; // { base, lines, id, num }
  const order = []; // posiciones en "sections", en el orden en que se canta
  const countOf = (base) => sections.filter((x) => x.base === base).length;
  const add = (n, times) => { for (let t = 0; t < times; t++) order.push(n); };
  all.forEach((b, i) => {
    if (!b.lines.length) {
      // "Coro" solo, sin letra: repetir el de ese número o, si no, el último de ese tipo.
      const prev = sections.map((_, k) => k).filter((k) => sections[k].base === b.base);
      const n = prev.find((k) => b.num && sections[k].num === b.num) ?? prev[prev.length - 1];
      if (n !== undefined) add(n, b.times);
      return;
    }
    const same = sections.findIndex((x) => x.id === ids[i]);
    if (same >= 0) {
      // Se queda con la versión que tiene más acordes.
      if (chordList(b.lines).length > chordList(sections[same].lines).length) sections[same].lines = b.lines;
      add(same, b.times);
      return;
    }
    const base = bases.get(ids[i]) || b.base;
    if (countOf(base) >= MAX_SECTION_NUMBER && sections.length) {
      // Más de 10 del mismo tipo: se junta con la sección anterior.
      sections[sections.length - 1].lines = [...sections[sections.length - 1].lines, ...b.lines];
      return;
    }
    sections.push({ base, lines: b.lines, id: ids[i], num: b.num });
    add(sections.length - 1, b.times);
  });

  return { sections: sections.map(({ base, lines }) => ({ base, lines })), order, key };
}

/** Nombres de cada sección según su tipo: VERSO 1, VERSO 2, CORO 1… */
export function sectionNames(sections) {
  const seen = {};
  return sections.map((x) => {
    seen[x.base] = (seen[x.base] || 0) + 1;
    return `${x.base} ${seen[x.base]}`;
  });
}

/** Arma el texto final y el orden (o undefined si es el orden natural). */
export function buildSong(sections, order) {
  const names = sectionNames(sections);
  const content = sections.map((x, i) => `[${names[i]}]\n${x.lines.join('\n')}`).join('\n\n');
  const natural = sections.map((_, i) => i);
  const valid = order.filter((i) => i >= 0 && i < sections.length);
  const same = valid.length === natural.length && valid.every((n, i) => n === i);
  return { content, order: same || !valid.length ? undefined : valid.map((i) => names[i]) };
}

/** Convierte el texto pegado. Devuelve { content, order, key }. */
export function importSong(raw) {
  const r = analyzeSong(raw);
  return { ...buildSong(r.sections, r.order), key: r.key };
}

// ---- Ajustes manuales (devuelven copias nuevas) ----

const dedupe = (order) => order.filter((n, i) => i === 0 || n !== order[i - 1]);

/** Une la sección i con la anterior. */
export function mergeWithPrevious(state, i) {
  if (i <= 0) return state;
  const sections = state.sections.map((x) => ({ ...x, lines: [...x.lines] }));
  sections[i - 1].lines.push(...sections[i].lines);
  sections.splice(i, 1);
  const order = dedupe(state.order.map((n) => (n === i ? i - 1 : n > i ? n - 1 : n)));
  return { ...state, sections, order };
}

/** Divide la sección i antes de la línea "line": la segunda parte queda como nueva sección. */
export function splitSection(state, i, line, base) {
  const sec = state.sections[i];
  if (line <= 0 || line >= sec.lines.length) return state;
  const sections = [...state.sections];
  sections.splice(i, 1, { ...sec, lines: sec.lines.slice(0, line) }, { base: base || sec.base, lines: sec.lines.slice(line) });
  const order = state.order.flatMap((n) => (n === i ? [i, i + 1] : n > i ? [n + 1] : [n]));
  return { ...state, sections, order };
}

export function removeSection(state, i) {
  const sections = state.sections.filter((_, k) => k !== i);
  const order = dedupe(state.order.filter((n) => n !== i).map((n) => (n > i ? n - 1 : n)));
  return { ...state, sections, order };
}

export function setSectionType(state, i, base) {
  const used = state.sections.filter((x, k) => k !== i && x.base === base).length;
  if (used >= MAX_SECTION_NUMBER) return state;
  return { ...state, sections: state.sections.map((x, k) => (k === i ? { ...x, base } : x)) };
}

/**
 * Para mostrar y transponer: si alguien escribió los acordes en la línea de arriba
 * (sin corchetes), los pasa al formato [G] para que también cambien de tono.
 */
export function convertPlainChords(content = '') {
  const lines = cleanText(content).split('\n');
  const plain = (l) => l.trim() && !l.includes('[') && !l.trim().startsWith('{') && !l.trim().startsWith('#');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\t/g, '    ');
    if (plain(line) && isChordLine(line)) {
      const next = lines[i + 1];
      if (next !== undefined && plain(next) && !isChordLine(next)) {
        out.push(mergeChordLine(line, next.replace(/\t/g, '    ').trimEnd()));
        i++;
      } else {
        out.push(chordsOnly(line));
      }
      continue;
    }
    out.push(lines[i]);
  }
  return out.join('\n');
}

/** Tono de una canción: el elegido o, si no hay, el del primer acorde. */
export function songKey(song) {
  return song?.key || guessKey(convertPlainChords(song?.content || ''));
}

/**
 * Botón "Autodetectar acordes" del editor: pasa los acordes escritos arriba de la letra
 * al formato [G] y los títulos como "Coro:" o "Estrofa 2" a [CORO], [VERSO 2].
 * Devuelve { content, chords, headers } con cuántas líneas cambió.
 */
export function autodetect(content = '') {
  const lines = cleanText(content).split('\n');
  const names = lines.map((l) => sectionHeader(l)).filter(Boolean);
  let headers = 0;
  const withHeaders = lines.map((line) => {
    if (!line.trim() || line.includes('[') || sectionHeader(line)) return line;
    const h = parseHeader(line);
    if (!h) return line;
    const name = nextSectionName(h.base, names);
    if (!name) return line;
    names.push(name);
    headers++;
    return `[${name}]` + (h.rest ? `\n${chordsOnly(h.rest)}` : '');
  });
  const before = withHeaders.join('\n');
  const after = convertPlainChords(before);
  const chords = before.split('\n').filter((l) => l.trim() && !l.includes('[') && isChordLine(l)).length;
  return { content: after, chords, headers };
}
