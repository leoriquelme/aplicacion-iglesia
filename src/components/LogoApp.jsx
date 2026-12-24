// Los logos de la app, "Las piezas": piezas redondeadas de color que se juntan. El principal ("iglesia") es una
// cruz con los colores de las tres apps. Van sobre un cuadro blanco, que pone el CSS de cada lugar (.logo-cuadro).
// uno: de un solo color, el del texto, para la barra de color. public/icono.svg es el mismo dibujo que "iglesia".
const linea = (x1, y1, x2, y2, ancho, color, claro) => ({ d: `M${x1} ${y1}L${x2} ${y2}`, ancho, color, claro });

const LOGOS = {
  iglesia: {
    solido: true, // las piezas se tapan entre sí; en las demás se transparentan
    piezas: [
      linea(50, 42, 50, 77, 19, '#2fbf8a', 0.7),
      linea(26, 42, 50, 42, 19, '#ffb92e', 0.7),
      linea(74, 42, 50, 42, 19, '#f4605f', 0.7),
      linea(50, 23.5, 50, 42, 19, '#7a5cf0'),
    ],
  },
  adora: {
    piezas: [
      linea(22, 43, 22, 57, 16.5, '#ffd98a', 0.45),
      linea(36, 33, 36, 67, 16.5, '#ffc247', 0.7),
      linea(50, 24, 50, 76, 16.5, '#f9a825'),
      linea(64, 36, 64, 64, 16.5, '#ffc247', 0.7),
      linea(78, 44, 78, 56, 16.5, '#ffd98a', 0.45),
    ],
  },
  congrega: {
    piezas: [
      linea(30, 56, 30, 70, 20, '#7fe0bb', 0.6),
      linea(70, 56, 70, 70, 20, '#7fe0bb', 0.6),
      linea(50, 52, 50, 70, 24, '#2fbf8a'),
      linea(30, 35, 30, 35, 16, '#7fe0bb', 0.6), // cabezas: líneas de largo cero con punta redonda
      linea(70, 35, 70, 35, 16, '#7fe0bb', 0.6),
      linea(50, 27, 50, 27, 19, '#2fbf8a'),
    ],
  },
  asistencia: {
    piezas: [
      linea(27, 53, 43, 69, 19, '#ff9d8f', 0.6),
      linea(43, 69, 74, 33, 19, '#f0525a'),
    ],
  },
};

export default function LogoApp({ id, size = '100%', uno = false }) {
  const logo = LOGOS[id];
  if (!logo) return null;
  const mezcla = uno || logo.solido ? undefined : { mixBlendMode: 'multiply' };
  return (
    <svg className="logo-app" width={size} height={size} viewBox={uno ? '12 12 76 76' : '0 0 100 100'} fill="none" strokeLinecap="round" aria-hidden="true">
      <g style={{ isolation: 'isolate' }}>
        {logo.piezas.map((p) => (
          <path key={p.d} d={p.d} strokeWidth={p.ancho} stroke={uno ? 'currentColor' : p.color} opacity={uno ? p.claro : undefined} style={mezcla} />
        ))}
      </g>
    </svg>
  );
}
