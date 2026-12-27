/** Orden de las partes de una canción dentro de un evento: el elegido para ese evento o, si no hay, el de la canción. */
export function ordenEnEvento(evento, song) {
  return evento?.items?.find((i) => i.songId === song.id && i.order?.length)?.order || song.order;
}
