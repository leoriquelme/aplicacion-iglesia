// Quien no toca ni canta ve la letra sola; con "Ver acordes" elige verlos (se recuerda en este equipo).
import { useState } from 'react';
import { grupoDe } from './participacion.js';
import { useStore } from './store.jsx';

const KEY = 'cancionero-ver-acordes';
const leer = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

/** Necesita los acordes: edita canciones, usa Adora sin iglesia o sirve en algo que no es solo multimedia. */
export const usaAcordes = ({ mode, can, me }) => mode !== 'cloud' || Boolean(can?.edit)
  || (me?.teams || []).some((t) => ['instrumentos', 'voces', 'otros'].includes(grupoDe(t)));

/** { acordes: se muestran, puedeElegir: mostrar el botón Ver/Ocultar acordes, alternar } */
export function useAcordes() {
  const store = useStore();
  const [quiere, setQuiere] = useState(leer);
  const musico = usaAcordes(store);
  const alternar = () => {
    try { localStorage.setItem(KEY, quiere ? '0' : '1'); } catch { /* sin almacenamiento */ }
    setQuiere(!quiere);
  };
  return { acordes: musico ? store.settings.showChords : quiere, puedeElegir: !musico, alternar };
}
