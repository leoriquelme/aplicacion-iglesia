// Portada: lo que ve quien llega sin haber entrado. Cuenta qué es la app, deja probar un poco de cada una
// y lleva a entrar. No nombra a ninguna iglesia: los datos de los ejemplos son inventados.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { APP_ETAPA, APP_NOMBRE } from '../lib/marca.js';
import { entrarConGoogle, mensajeAcceso } from '../lib/acceso.js';
import { DIAS_PRUEBA, pesos } from '../lib/planes.js';
import { leerConfigPlanes } from '../lib/ventas.js';
import { degradeDe, iniciales } from '../lib/participacion.js';
import { GoogleG } from '../pages/Bienvenida.jsx';
import SongView from '../components/SongView.jsx';
import TransposeControls from '../components/TransposeControls.jsx';
import Icon from '../components/Icon.jsx';
import { ALTO, ANCHO, ARCO, MEDALLON, vidrios } from './vitral.js';
import './portada.css';

const APPS = [
  { id: 'adora', nombre: 'Adora', icon: 'music' },
  { id: 'congrega', nombre: 'Mi iglesia', icon: 'users' },
  { id: 'asistencia', nombre: 'Asistencia', icon: 'hand' },
];
const VIDRIOS = vidrios();

const irA = (id) => {
  const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(`portada-${id}`)?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' });
};

export default function Portada() {
  const [planes, setPlanes] = useState(null); // { activo, precio }: lo maneja el Super Admin
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { leerConfigPlanes().then(setPlanes); }, []);
  useEffect(() => { document.title = `${APP_NOMBRE}: canciones, hermanos y asistencia de tu iglesia`; }, []);

  const google = async () => {
    setBusy(true);
    setError('');
    try { await entrarConGoogle(); } catch (e) { setError(mensajeAcceso(e)); } finally { setBusy(false); }
  };
  const entrar = (
    <div className="portada-entrar">
      <button type="button" className="btn primary big portada-google" disabled={busy} onClick={google}>
        <span className="portada-g"><GoogleG /></span> Entrar con Google
      </button>
      <Link className="btn ghost" to="/entrar">Usar mi correo</Link>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );

  return (
    <div className="portada">
      <header className="portada-barra">
        <span className="brand"><span className="brand-mark" aria-hidden="true">I</span>{APP_NOMBRE}<span className="beta-pill">{APP_ETAPA}</span></span>
        <Link className="btn small" to="/entrar">Entrar</Link>
      </header>

      <main>
        <section className="portada-inicio">
          <div className="portada-frase">
            <h1>Las canciones, los hermanos y la asistencia de tu iglesia, en un solo lugar</h1>
            <p>Son tres apps con una sola cuenta. Se abren en el celular, la tablet o el computador.</p>
            {entrar}
          </div>
          <nav className="vitral" aria-label="Las tres apps">
            {APPS.map((a) => <Ventana key={a.id} {...a} />)}
          </nav>
        </section>

        <section className="portada-app" id="portada-adora" data-app="adora">
          <div className="portada-texto">
            <h2>Adora, para que todos toquen en el mismo tono</h2>
            <p>Las letras con sus acordes, la lista de canciones de cada servicio y quién sirve ese día.</p>
            <ul>
              <li>Cambia el tono y los acordes se ajustan solos.</li>
              <li>El director pasa de canción y los celulares del equipo lo siguen.</li>
              <li>Las canciones quedan guardadas para abrirlas sin internet.</li>
            </ul>
            <p className="muted">Adora también sirve para una persona sola, sin pertenecer a una iglesia.</p>
          </div>
          <DemoAdora />
        </section>

        <section className="portada-app al-reves" id="portada-congrega" data-app="congrega">
          <div className="portada-texto">
            <h2>Mi iglesia, para conocer y cuidar a cada familia</h2>
            <p>Las fichas de los hermanos, sus familias, los cumpleaños y los motivos de oración.</p>
            <ul>
              <li>Cada persona ve solo lo que le corresponde. Pruébalo cambiando quién mira la ficha.</li>
              <li>El celular se muestra a los demás solo si la persona lo decide.</li>
              <li>Si ya tienes una lista en Excel, la subes y quedan todos cargados.</li>
            </ul>
          </div>
          <DemoFicha />
        </section>

        <section className="portada-app" id="portada-asistencia" data-app="asistencia">
          <div className="portada-texto">
            <h2>Asistencia, para saber quién vino y a quién llamar</h2>
            <p>Un pequeño equipo marca en la entrada, con un toque por persona. Prueba con estas seis.</p>
            <ul>
              <li>Varios pueden marcar a la vez, cada uno en su celular.</li>
              <li>Las visitas se anotan ahí mismo.</li>
              <li>Los pastores ven quién ha dejado de venir.</li>
            </ul>
          </div>
          <DemoAsistencia />
        </section>

        <section className="portada-partir">
          <div>
            <h2>Para empezar</h2>
            <ol>
              <li><strong>Entra con tu cuenta.</strong> Sirve la de Google o tu correo.</li>
              <li><strong>Crea tu iglesia,</strong> o únete con el código si ya existe.</li>
              <li><strong>Invita a los demás</strong> con un link por WhatsApp.</li>
            </ol>
          </div>
          <Precio planes={planes} />
        </section>

        <section className="portada-cierre">
          <h2>Pruébala con tu iglesia este domingo</h2>
          {entrar}
        </section>
      </main>
    </div>
  );
}

/** Una ventana del vitral. Al tocarla baja a la parte de esa app. */
function Ventana({ id, nombre, icon }) {
  return (
    <button type="button" className="ventana" data-app={id} onClick={() => irA(id)}>
      <svg viewBox={`-5 -5 ${ANCHO + 10} ${ALTO + 10}`} aria-hidden="true">
        <clipPath id={`arco-${id}`}><path d={ARCO} /></clipPath>
        <g clipPath={`url(#arco-${id})`} className="ventana-vidrios">
          {VIDRIOS.map((v) => <path key={v.d} d={v.d} className={`v${v.tono}`} />)}
          <circle {...MEDALLON} className="ventana-medallon" />
        </g>
        <path d={ARCO} className="ventana-marco" />
        <svg x={MEDALLON.cx - 24} y={MEDALLON.cy - 24} width="48" height="48" className="ventana-icono"><Icon name={icon} size="48" /></svg>
      </svg>
      <span>{nombre}</span>
    </button>
  );
}

// "Santo, santo, santo" (himno de dominio público).
const CANCION = `[VERSO 1]
[D]Santo, [Bm]santo, [A]san[D]to, [G]Señor omnipo[D]tente
[A]Siempre el labio [D]mío lo[A]ores [E7]te da[A]rá`;

function DemoAdora() {
  const [pasos, setPasos] = useState(0);
  return (
    <div className="card portada-demo">
      <div className="portada-demo-arriba">
        <strong>Santo, santo, santo</strong>
        <TransposeControls songKey="D" steps={pasos} onChange={setPasos} notation="latino" compact />
      </div>
      <SongView content={CANCION} songKey="D" steps={pasos} settings={{ notation: 'latino', showChords: true, fontSize: '1.15rem' }} />
    </div>
  );
}

const Circulo = ({ nombre, size = 'md' }) => <span className={`avatar avatar-${size}`} style={{ background: degradeDe(nombre) }} aria-hidden="true">{iniciales(nombre)}</span>;

function DemoFicha() {
  const [mira, setMira] = useState('hermano');
  const pastor = mira === 'pastor';
  const datos = [
    ['Familia', 'Torres Rojas', true],
    ['Cumpleaños', '14 de marzo', true],
    ['Dirección', 'Los Aromos 120', pastor],
    ['Nota pastoral', 'Visitar esta semana', pastor],
  ];
  return (
    <div className="card portada-demo">
      <div className="portada-demo-arriba">
        <span id="portada-mira">Quién mira</span>
        <div className="portada-mira" role="group" aria-labelledby="portada-mira">
          {[['hermano', 'Un hermano'], ['pastor', 'El pastor']].map(([k, t]) => (
            <button key={k} type="button" aria-pressed={mira === k} onClick={() => setMira(k)}>{t}</button>
          ))}
        </div>
      </div>
      <div className="portada-ficha"><Circulo nombre="Ana Torres" size="lg" /><strong>Ana Torres</strong></div>
      <dl>
        {datos.map(([k, v, ve]) => <div key={k} className={ve ? '' : 'oculto'}><dt>{k}</dt><dd>{ve ? v : 'No lo ve'}</dd></div>)}
      </dl>
    </div>
  );
}

const LLEGAN = ['Ana Torres', 'Benjamín Rojas', 'Carla Muñoz', 'Daniel Soto', 'Elena Vargas', 'Felipe Castro'];

function DemoAsistencia() {
  const [vino, setVino] = useState(() => new Set(['Ana Torres', 'Daniel Soto']));
  const tocar = (x) => setVino((s) => { const t = new Set(s); if (!t.delete(x)) t.add(x); return t; });
  return (
    <div className="card portada-demo">
      <div className="portada-demo-arriba">
        <strong>Servicio del domingo</strong>
        <span className="portada-cuenta" role="status">{vino.size} de {LLEGAN.length}</span>
      </div>
      <div className="portada-llegan">
        {LLEGAN.map((x) => (
          <button key={x} type="button" aria-pressed={vino.has(x)} onClick={() => tocar(x)}>
            <Circulo nombre={x} /><span>{x}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Con los planes apagados la app es gratis; al encenderlos en #/super aparece el precio solo. */
function Precio({ planes }) {
  if (!planes?.activo) {
    return (
      <div className="portada-precio">
        <h2>Cuánto cuesta</h2>
        <p className="portada-monto">Gratis</p>
        <p>Mientras la app está en etapa {APP_ETAPA}. Incluye las tres apps y no pedimos tarjeta.</p>
      </div>
    );
  }
  return (
    <div className="portada-precio">
      <h2>Cuánto cuesta</h2>
      <p className="portada-monto">{pesos(planes.precio)} <span>al mes por iglesia</span></p>
      <p>IVA incluido, con las tres apps. Los primeros {DIAS_PRUEBA} días son gratis y no pedimos tarjeta.</p>
      <p>Si tienes un cupón, lo escribes en “Plan y cupones” después de crear tu iglesia.</p>
    </div>
  );
}
