import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { fotoCuadrada } from '../lib/foto.js';
import { Avatar } from '../components/Avatares.jsx';
import { activo, nombreDe, norm, useCongrega } from './datos.jsx';
import { emparejarFotos, esImagen, ignorar, leerZip } from './fotosMasivas.js';

/**
 * Importar fotos de muchas personas a la vez (solo Administrador).
 * Se eligen fotos sueltas, una carpeta o un .zip; cada foto se achica en el teléfono o computador
 * (192 px, menos de 60 KB) y se empareja con la persona por el nombre del archivo.
 */
export default function ImportarFotos() {
  const { people, churchId, isAdmin, anotar } = useCongrega();
  const [filas, setFilas] = useState([]); // { id, ruta, foto, key, candidatos, repetida, error }
  const [progreso, setProgreso] = useState(null); // { hechas, total, que }
  const [reemplazar, setReemplazar] = useState(true);
  const [error, setError] = useState('');
  const [listo, setListo] = useState('');
  const fotosRef = useRef(null);
  const carpetaRef = useRef(null);
  const ordenadas = useMemo(() => people.filter(activo).sort((a, b) => norm(nombreDe(a)).localeCompare(norm(nombreDe(b)))), [people]);
  const porKey = useMemo(() => new Map(people.map((p) => [p.key, p])), [people]);

  if (!isAdmin) return <div className="card muted">Solo el Administrador puede importar fotos.</div>;

  const elegir = async (e) => {
    const lista = [...(e.target.files || [])];
    e.target.value = '';
    if (!lista.length) return;
    setError(''); setListo('');
    try {
      // Juntar las imágenes: las sueltas y las de cada .zip.
      setProgreso({ hechas: 0, total: lista.length, que: 'Abriendo archivos…' });
      const imagenes = [];
      for (const f of lista) {
        const ruta = f.webkitRelativePath || f.name;
        if (/\.zip$/i.test(f.name)) {
          for (const x of await leerZip(f)) imagenes.push({ ruta: x.ruta, file: new File([x.blob], x.ruta.split('/').pop(), { type: x.blob.type }) });
        } else if (!ignorar(ruta) && (esImagen(f.name) || f.type?.startsWith('image/'))) {
          imagenes.push({ ruta, file: f });
        }
      }
      if (!imagenes.length) throw new Error('No se encontraron fotos (jpg, png, webp o heic) en lo que elegiste.');
      // Achicar de a una (en iPhone, de a muchas se llena la memoria).
      const base = Date.now();
      const nuevas = [];
      for (let i = 0; i < imagenes.length; i++) {
        setProgreso({ hechas: i, total: imagenes.length, que: 'Preparando fotos…' });
        const { ruta, file } = imagenes[i];
        let foto = ''; let falla = '';
        try { foto = await fotoCuadrada(file); } catch (err) { falla = /heic|heif/i.test(ruta) ? 'Este navegador no abre fotos HEIC. Conviértela a JPG o usa un iPhone/Safari.' : err.message; }
        nuevas.push({ id: `${base}-${i}`, ruta, foto, error: falla });
      }
      setFilas((antes) => [...antes, ...emparejarFotos(nuevas, people)]);
    } catch (err) {
      setError(err.message || 'No se pudieron abrir los archivos.');
    }
    setProgreso(null);
  };

  const asignar = (id, key) => setFilas((fs) => fs.map((f) => (f.id === id ? { ...f, key: key || null } : f)));
  const quitar = (id) => setFilas((fs) => fs.filter((f) => f.id !== id));

  // Una persona con dos fotos elegidas: solo vale la última de la lista.
  const usadas = new Map();
  filas.forEach((f) => { if (f.key && f.foto) usadas.set(f.key, f.id); });
  const aGuardar = filas.filter((f) => f.key && f.foto && usadas.get(f.key) === f.id && (reemplazar || !porKey.get(f.key)?.photo));
  const sinPersona = filas.filter((f) => f.foto && !f.key).length;

  const guardar = async () => {
    setError(''); setListo('');
    try {
      for (let i = 0; i < aGuardar.length; i += 40) {
        setProgreso({ hechas: i, total: aGuardar.length, que: 'Guardando…' });
        const b = writeBatch(db);
        aGuardar.slice(i, i + 40).forEach((f) => b.update(doc(db, 'churches', churchId, 'people', f.key), { photo: f.foto }));
        await b.commit();
      }
      anotar('Importó fotos', '', `${aGuardar.length} ${aGuardar.length === 1 ? 'foto' : 'fotos'}`);
      const hechas = new Set(aGuardar.map((f) => f.id));
      setFilas((fs) => fs.filter((f) => !hechas.has(f.id)));
      setListo(`Listo: ${aGuardar.length} ${aGuardar.length === 1 ? 'foto guardada' : 'fotos guardadas'}.`);
    } catch (err) {
      setError('No se pudieron guardar las fotos: ' + (err.message || err));
    }
    setProgreso(null);
  };

  const estado = (f) => {
    if (f.error) return <span className="cg-chip visita">No se pudo abrir</span>;
    if (f.key && usadas.get(f.key) !== f.id) return <span className="cg-chip visita">Otra foto va a esta persona</span>;
    if (f.key && porKey.get(f.key)?.photo) return <span className="cg-chip">{reemplazar ? 'Reemplaza su foto' : 'Ya tiene foto: se salta'}</span>;
    if (f.key) return <span className="cg-chip ok">Lista</span>;
    if (f.repetida) return <span className="cg-chip visita">Dos fotos para la misma persona: elige</span>;
    return <span className="cg-chip visita">{f.candidatos.length ? 'Elige entre las posibles' : 'Sin coincidencia: elige a mano'}</span>;
  };

  return (
    <div className="cg-stack">
      <div className="page-head">
        <h1>Importar fotos</h1>
        <Link className="btn ghost" to="/congrega/personas">Volver</Link>
      </div>
      <section className="card cg-stack">
        <p><strong>Cómo se emparejan:</strong> cada foto debe llamarse como la persona, por ejemplo <code>Juan Pérez.jpg</code>. No importan las tildes, mayúsculas, guiones ni guiones bajos. Basta el nombre y un apellido si no hay otra persona que calce. También sirve el formato en que Planning Center exporta las fotos (<code>Juan_Pérez__12345678.jpg</code>): primero se busca por el número y, si no, por el nombre.</p>
        <p className="muted small">Si un nombre calza con varias personas o con ninguna, no se adivina: eliges a la persona en la lista antes de guardar. Puedes volver a importar cuando quieras para actualizar las fotos.</p>
        <p className="muted small">🔒 Las fotos se achican (192 px) y se guardan en la ficha de cada persona dentro de la iglesia. Las ven solo quienes entraron a la iglesia con su cuenta; no quedan públicas en internet.</p>
        <div className="cg-row">
          <button type="button" className="btn primary" disabled={Boolean(progreso)} onClick={() => fotosRef.current?.click()}>Elegir fotos o .zip</button>
          <button type="button" className="btn" disabled={Boolean(progreso)} onClick={() => carpetaRef.current?.click()}>Elegir carpeta</button>
          <input ref={fotosRef} type="file" accept="image/*,.heic,.heif,.zip,application/zip" multiple hidden onChange={elegir} />
          <input ref={carpetaRef} type="file" webkitdirectory="" directory="" multiple hidden onChange={elegir} />
        </div>
        {progreso && <div className="cg-aviso info" role="status">{progreso.que} {progreso.total > 1 ? `${progreso.hechas} de ${progreso.total}` : ''}</div>}
        {error && <div className="cg-aviso" role="alert">{error}</div>}
        {listo && <div className="cg-aviso info" role="status">{listo} <Link to="/congrega/personas">Ver personas ›</Link></div>}
      </section>

      {filas.length > 0 && (
        <>
          <div className="cg-row cg-entre">
            <span className="muted">{filas.length} {filas.length === 1 ? 'foto' : 'fotos'} · {aGuardar.length} para guardar{sinPersona ? ` · ${sinPersona} sin persona` : ''}</span>
            <label className="cg-row small"><input type="checkbox" checked={reemplazar} onChange={(e) => setReemplazar(e.target.checked)} /> Reemplazar fotos que ya existen</label>
          </div>
          <div className="card cg-lista" role="list">
            {filas.map((f) => {
              const opciones = f.candidatos?.length && !f.key ? f.candidatos.map((k) => porKey.get(k)).filter(Boolean) : [];
              return (
                <div key={f.id} className="cg-item" role="listitem">
                  {f.foto ? <img src={f.foto} alt="" className="cg-foto-import" /> : <Avatar name="?" size="lg" photo="" />}
                  <span className="cg-quien cg-grow">
                    <span className="cg-nombre small">{f.ruta.split('/').pop()}</span>
                    <span className="cg-meta">{estado(f)}{f.error && <span className="small">{f.error}</span>}</span>
                    {f.foto && (
                      <select value={f.key || ''} onChange={(e) => asignar(f.id, e.target.value)} aria-label={`Persona de ${f.ruta}`}>
                        <option value="">— Elegir persona —</option>
                        {opciones.length > 0 && <optgroup label="Posibles">{opciones.map((p) => <option key={p.key} value={p.key}>{nombreDe(p)}</option>)}</optgroup>}
                        <optgroup label="Todas">{ordenadas.map((p) => <option key={p.key} value={p.key}>{nombreDe(p)}{p.photo ? ' (tiene foto)' : ''}</option>)}</optgroup>
                      </select>
                    )}
                  </span>
                  <button type="button" className="btn small ghost" aria-label={`Quitar ${f.ruta}`} onClick={() => quitar(f.id)}>✕</button>
                </div>
              );
            })}
          </div>
          <div className="cg-row">
            <button type="button" className="btn primary" disabled={!aGuardar.length || Boolean(progreso)} onClick={guardar}>
              Guardar {aGuardar.length} {aGuardar.length === 1 ? 'foto' : 'fotos'}
            </button>
            <button type="button" className="btn ghost" disabled={Boolean(progreso)} onClick={() => { setFilas([]); setListo(''); }}>Limpiar lista</button>
          </div>
        </>
      )}
    </div>
  );
}
