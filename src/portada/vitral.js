// Geometría del vitral de la portada: una ventana en arco apuntado, con un medallón al centro,
// rayos de vidrio que salen de él y rombos en la parte de abajo. Solo cálculos.

export const ANCHO = 150;
export const ALTO = 380;
const R = 44; // radio del medallón
const CENTRO = { x: ANCHO / 2, y: 172 };
const CORTE = 262; // desde aquí hacia abajo van los rombos
const RAYOS = 12;

/** Contorno de la ventana (arco equilátero: el radio es el ancho). */
export const ARCO = `M0 ${ALTO}V130A${ANCHO} ${ANCHO} 0 0 1 ${ANCHO / 2} 0A${ANCHO} ${ANCHO} 0 0 1 ${ANCHO} 130V${ALTO}Z`;
export const MEDALLON = { cx: CENTRO.x, cy: CENTRO.y, r: R };

const n = (v) => Math.round(v * 10) / 10;
const poligono = (puntos) => `M${puntos.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;

/** Pedazos de vidrio: [{ d, tono }]. `tono` va de 0 (claro) a 4 (oscuro) y se repite siempre igual. */
export function vidrios() {
  const out = [];
  const largo = 240; // pasa el borde: lo recorta el contorno
  for (let i = 0; i < RAYOS; i++) {
    const a = ((i - 0.5) / RAYOS) * 2 * Math.PI - Math.PI / 2;
    const b = ((i + 0.5) / RAYOS) * 2 * Math.PI - Math.PI / 2;
    const p = (ang, r) => [CENTRO.x + Math.cos(ang) * r, CENTRO.y + Math.sin(ang) * r];
    const medio = i % 2 ? 78 : 92; // cada rayo se parte en dos pedazos
    out.push({ d: poligono([p(a, R - 2), p(b, R - 2), p(b, medio), p(a, medio)]), tono: (i * 2) % 5 });
    out.push({ d: poligono([p(a, medio), p(b, medio), p(b, largo), p(a, largo)]), tono: (i * 3 + 2) % 5 });
  }
  const w = ANCHO / 3;
  const h = 46;
  out.push({ d: poligono([[0, CORTE], [ANCHO, CORTE], [ANCHO, ALTO], [0, ALTO]]), tono: 1 });
  for (let f = -1; f <= 6; f++) {
    for (let c = -1; c <= 3; c++) {
      const x = c * w + (f % 2 ? w / 2 : 0) + w / 2;
      const y = CORTE + (f * h) / 2;
      if (y - h / 2 < CORTE - 1) continue;
      out.push({ d: poligono([[x, y - h / 2], [x + w / 2, y], [x, y + h / 2], [x - w / 2, y]]), tono: Math.abs(f * 2 + c * 3) % 5 });
    }
  }
  return out;
}
