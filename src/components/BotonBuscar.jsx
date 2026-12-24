// La lupa de la barra de arriba: abre el buscador de toda la app (pages/Buscar.jsx).
import { useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';

/**
 * El iPhone abre el teclado solo si se enfoca un campo en el mismo toque, y la página del buscador aparece un instante después.
 * Este campo invisible abre el teclado y se lo pasa al buscador cuando llega.
 */
function abrirTeclado() {
  const i = document.createElement('input');
  i.setAttribute('aria-hidden', 'true');
  i.tabIndex = -1;
  i.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0';
  document.body.append(i);
  i.focus();
  const quitar = () => i.remove();
  i.addEventListener('blur', () => setTimeout(quitar), { once: true });
  setTimeout(quitar, 3000);
}

export default function BotonBuscar() {
  const navigate = useNavigate();
  return (
    <button type="button" className="boton-buscar" aria-label="Buscar" title="Buscar" onClick={() => { abrirTeclado(); navigate('/buscar'); }}>
      <Icon name="search" size="1.4em" />
    </button>
  );
}
