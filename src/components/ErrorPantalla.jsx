import { Component } from 'react';

/**
 * Si una pantalla falla o no alcanza a bajar (sin señal), muestra qué hacer en vez de quedar en blanco.
 * Se recarga la app completa: una página que no bajó queda recordada como fallida hasta recargar.
 */
export default class ErrorPantalla extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) { return { error }; }

  componentDidCatch(error) { console.error('Falló una pantalla:', error); }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const noBajo = /import|fetch|load|module|chunk/i.test(String(error?.message || error));
    return (
      <div className="error-pantalla" role="alert">
        <h1>{noBajo ? 'Esta pantalla no alcanzó a bajar' : 'Algo falló en esta pantalla'}</h1>
        <p>{noBajo ? 'Puede ser la señal. Lo que ya guardaste no se pierde.' : 'Lo que ya guardaste no se pierde. Si vuelve a pasar, avísale al Administrador de tu iglesia.'}</p>
        <div className="error-pantalla-botones">
          <button type="button" className="btn primary" onClick={() => window.location.reload()}>Volver a intentar</button>
          <button type="button" className="btn ghost" onClick={() => { window.location.hash = '#/iglesia'; window.location.reload(); }}>Ir al inicio</button>
        </div>
      </div>
    );
  }
}
