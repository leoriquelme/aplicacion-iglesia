// Botones para pasar de una app a otra desde la barra de arriba. En el computador hay un botón por app;
// en el celular, un solo botón con la app actual que despliega las demás. El color de la barra lo pone
// diseno.css según data-app (Adora dorado, Mi iglesia verde, Asistencia roja, el lobby violeta).
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { APPS, elegirApp } from '../congrega/apps.js';
import { useAuth } from '../lib/cloud.jsx';
import LogoApp from './LogoApp.jsx';

/** Por qué una app está cerrada: tiene iglesia pero la cerró, o todavía no es parte de ninguna. */
export const avisoSinIglesia = (profile) => (Object.keys(profile?.churches || {}).length ? 'Entra a tu iglesia para usarla' : 'Primero únete a una iglesia');

/** actual: 'adora' | 'congrega' | 'asistencia' | 'iglesia' (el lobby). conIglesia: hay una iglesia abierta. */
export default function BarraApps({ actual, conIglesia }) {
  const SIN_IGLESIA = avisoSinIglesia((useAuth() || {}).profile);
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);
  const boton = useRef(null);
  const app = APPS.find((a) => a.id === actual);

  useEffect(() => {
    if (!abierto) return undefined;
    const afuera = (e) => { if (!ref.current?.contains(e.target)) setAbierto(false); };
    const tecla = (e) => { if (e.key === 'Escape') { setAbierto(false); boton.current?.focus(); } };
    document.addEventListener('pointerdown', afuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', afuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  const elegir = (id) => { elegirApp(id); setAbierto(false); };

  return (
    <>
      <nav className="apps-botones" aria-label="Apps">
        {APPS.map((a) => (a.iglesia && !conIglesia ? (
          <span key={a.id} className="app-boton bloqueada" title={SIN_IGLESIA}><LogoApp id={a.id} size="1.35em" uno /> {a.nombre}</span>
        ) : (
          <Link key={a.id} to={a.ruta} className="app-boton" aria-current={a.id === actual ? 'true' : undefined} onClick={() => elegir(a.id)}>
            <LogoApp id={a.id} size="1.35em" uno /> {a.nombre}
          </Link>
        )))}
      </nav>

      <div className="apps-menu" ref={ref}>
        <button type="button" ref={boton} className="apps-menu-boton" aria-expanded={abierto} aria-controls="apps-menu-panel" onClick={() => setAbierto((v) => !v)}>
          {app && <LogoApp id={app.id} size="1.35em" uno />}
          <span>{app ? app.nombre : 'Elegir app'}</span>
          <span className="apps-menu-flecha" aria-hidden="true">▾</span>
        </button>
        {abierto && (
          <nav className="apps-menu-panel" id="apps-menu-panel" aria-label="Cambiar de app">
            {APPS.map((a) => {
              const bloqueada = a.iglesia && !conIglesia;
              const fila = (
                <>
                  <span className="apps-menu-icono logo-cuadro"><LogoApp id={a.id} /></span>
                  <span className="grow"><strong>{a.nombre}</strong>{bloqueada && <span className="muted">{SIN_IGLESIA}</span>}</span>
                  {a.id === actual && <span className="apps-menu-aqui">Estás aquí</span>}
                </>
              );
              return bloqueada
                ? <span key={a.id} className="apps-menu-fila bloqueada">{fila}</span>
                : <Link key={a.id} to={a.ruta} data-app={a.id} className="apps-menu-fila" aria-current={a.id === actual ? 'true' : undefined} onClick={() => elegir(a.id)}>{fila}</Link>;
            })}
            <Link to="/iglesia" data-app="iglesia" className="apps-menu-fila" aria-current={actual === 'iglesia' ? 'true' : undefined} onClick={() => setAbierto(false)}>
              <span className="apps-menu-icono logo-cuadro"><LogoApp id="iglesia" /></span>
              <span className="grow"><strong>Inicio de la iglesia</strong></span>
              {actual === 'iglesia' && <span className="apps-menu-aqui">Estás aquí</span>}
            </Link>
          </nav>
        )}
      </div>
    </>
  );
}
