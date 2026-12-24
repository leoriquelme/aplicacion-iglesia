// Página de paso del acceso directo "Canciones del servicio" (al mantener apretado el ícono de la app).
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useStore } from '../lib/store.jsx';
import { rutaCanciones } from '../lib/accesos.js';

const ESPERA_MAX = 4000;

export default function ProximasCanciones() {
  const { mode, events, songs, eventsReady } = useStore();
  const [esperado, setEsperado] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setEsperado(true), ESPERA_MAX);
    return () => clearTimeout(t);
  }, []);
  const ruta = rutaCanciones({ mode, events, songs, eventsReady, esperado });
  return ruta ? <Navigate to={ruta} replace /> : <div className="cargando-pagina">Buscando las canciones…</div>;
}
