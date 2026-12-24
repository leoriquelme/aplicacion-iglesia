// Partes de un culto además de las canciones.

/** Partes preestablecidas que se pueden agregar a un evento. */
export const PARTES = [
  'Bienvenida', 'Oración', 'Lectura bíblica', 'Anuncios', 'Ofrenda', 'Predicación', 'Cena del Señor', 'Bendición',
];

/** Un ítem es canción si no dice lo contrario (los eventos antiguos solo tenían canciones). */
export const isSongItem = (item) => !item.type || item.type === 'song';

/** Ítems del evento con su canción (si es canción); quita canciones que ya no existen. */
export function eventLines(event, songs) {
  const byId = new Map(songs.map((s) => [s.id, s]));
  return (event.items || [])
    .map((item, index) => (isSongItem(item) ? { item, index, song: byId.get(item.songId) } : { item, index }))
    .filter((x) => !isSongItem(x.item) || x.song);
}

/** Minutos que suele durar cada parte: solo se usan si quien arma el servicio toca "Poner minutos sugeridos". */
const MINUTOS_CANCION = 5;
const MINUTOS_PARTE = { Predicación: 40, 'Cena del Señor': 15, Bendición: 2 };
export const MAX_MINUTOS = 240;
export const minutosSugeridos = (item) => (isSongItem(item) ? MINUTOS_CANCION : MINUTOS_PARTE[item.label] || 5);

/** Lo que se escribe en "min" → entero entre 1 y MAX_MINUTOS, o null si queda vacío. */
export const limpiarMinutos = (texto) => Math.min(MAX_MINUTOS, Math.max(0, Math.round(Number(texto)) || 0)) || null;

/**
 * Hora en que empieza cada línea: { horas: ['11:00', …], fin: '12:15' }.
 * No adivina: si a una parte le faltan los minutos, lo que viene después queda sin hora ('').
 * Sin minutos en ninguna parte no hay horario (horas vacías).
 */
export function horario(event, lines) {
  const vacio = { horas: lines.map(() => ''), fin: '' };
  if (!/^\d{1,2}:\d{2}$/.test(event.time || '') || !lines.some((l) => l.item.min)) return vacio;
  const [h, m] = event.time.split(':').map(Number);
  let t = h * 60 + m;
  const hora = () => (t === null ? '' : `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  const horas = lines.map(({ item }) => {
    const empieza = hora();
    t = t === null || !item.min ? null : t + item.min;
    return empieza;
  });
  return { horas, fin: hora() };
}

/** El servicio anterior más cercano que ya tiene programa (para partir de ahí), o null. */
export function servicioAnterior(event, events) {
  return events
    .filter((e) => e.id !== event.id && e.date < event.date && !e.soloAsistencia && e.items?.length)
    .sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')))[0] || null;
}

/** Copia de un programa. Lo que cambia cada semana (quién predica, quién dirige) queda en blanco. */
export function copiarPrograma(items, { canciones = true } = {}) {
  return items
    .filter((i) => canciones || !isSongItem(i))
    .map(({ quien, ...i }) => (isSongItem(i) ? i : { ...i, detail: '' })); // eslint-disable-line no-unused-vars
}
