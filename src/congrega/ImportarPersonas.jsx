// Importar personas desde una planilla (Excel o CSV): elegir archivo → revisar columnas y personas → guardar.
// No borra ni cambia nada de lo que ya estaba: a quien ya existe solo se le completan los datos que le faltan.
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { descargar } from '../lib/descargar.js';
import ConfirmX from '../components/ConfirmX.jsx';
import { nombreDe, norm, useCongrega } from './datos.jsx';
import { CAMPOS, PLANTILLA, armarPersonas, clasificar, completar, leerPlanilla, reconocer } from './importarLista.js';

const QUE = {
  nueva: ['Nueva', 'ok'], existe: ['Ya está: se completa', ''], repetida: ['Repetida en la planilla: se salta', 'visita'],
  dudosa: ['Calza con varias: se salta', 'visita'], sinNombre: ['Sin nombre: se salta', 'visita'],
};
const LOTE = 80; // personas por envío (4 documentos cada una; Firebase acepta 500)
const personas = (n) => `${n} ${n === 1 ? 'persona' : 'personas'}`;

export default function ImportarPersonas() {
  const { people, fichas, familias, churchId, isAdmin, myUid, anotar, guardarPersona, soloLectura } = useCongrega();
  const [archivo, setArchivo] = useState('');
  const [planilla, setPlanilla] = useState(null); // { titulos, columnas, datos }
  const [omitir, setOmitir] = useState(() => new Set());
  const [progreso, setProgreso] = useState('');
  const [error, setError] = useState('');
  const [listo, setListo] = useState(null); // { texto, creadas, familias }
  const input = useRef(null);
  const filas = useMemo(() => (planilla ? clasificar(armarPersonas(planilla.datos, planilla.columnas), people, fichas) : []), [planilla, people, fichas]);

  if (!isAdmin) return <div className="card muted">Solo el Administrador puede importar personas.</div>;
  if (soloLectura) return <div className="card muted">El plan de la iglesia está vencido: por ahora se puede ver y descargar todo, pero no agregar personas. <Link to="/iglesia">Volver a la iglesia</Link></div>;

  const cuenta = (q) => filas.filter((f) => f.que === q && !omitir.has(f.fila)).length;
  const nuevas = filas.filter((f) => f.que === 'nueva' && !omitir.has(f.fila));
  const existen = filas.filter((f) => f.que === 'existe' && !omitir.has(f.fila));
  const saltadas = cuenta('repetida') + cuenta('dudosa') + cuenta('sinNombre');
  const conAviso = filas.filter((f) => f.avisos.length).length;
  const tieneNombre = planilla?.columnas.includes('nombre');

  const elegir = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setError(''); setListo(null); setPlanilla(null); setOmitir(new Set());
    try {
      const r = reconocer(await leerPlanilla(f));
      if (!r.datos.length) throw new Error('La planilla no tiene personas. La primera fila debe tener los títulos (Nombre, Apellidos…) y desde la segunda van las personas.');
      if (r.datos.length > 3000) throw new Error('La planilla tiene más de 3.000 filas. Divídela en varias.');
      setArchivo(f.name);
      setPlanilla(r);
    } catch (err) {
      setError(err.message || 'No se pudo abrir el archivo.');
    }
  };
  const cambiarColumna = (i, campo) => setPlanilla((p) => ({ ...p, columnas: p.columnas.map((c, j) => (j === i ? campo : c === campo ? '' : c)) }));
  const alternar = (fila) => setOmitir((s) => { const n = new Set(s); if (n.has(fila)) n.delete(fila); else n.add(fila); return n; });

  const guardar = async () => {
    setError('');
    const creadas = []; const familiasNuevas = [];
    let completadas = 0;
    const ref = (...x) => doc(db, 'churches', churchId, ...x);
    const nueva = (c) => doc(collection(db, 'churches', churchId, c));
    // Familias: se usa la que ya existe con ese nombre; si no, se crea una.
    const porNombre = new Map([...familias.values()].map((f) => [norm(f.name).trim(), f.id]));
    const enLote = [];
    [...nuevas, ...existen].forEach((f) => {
      const k = norm(f.familia).trim();
      if (!k || porNombre.has(k)) return;
      const r = nueva('families');
      porNombre.set(k, r.id); enLote.push([r, { name: f.familia }]);
    });
    const familiaDe = (f) => porNombre.get(norm(f.familia).trim()) || null;
    try {
      for (let i = 0; i < enLote.length; i += 400) {
        const b = writeBatch(db);
        enLote.slice(i, i + 400).forEach(([r, d]) => b.set(r, d));
        await b.commit();
        familiasNuevas.push(...enLote.slice(i, i + 400).map(([r]) => r.id));
      }
      const ahora = Date.now();
      for (let i = 0; i < nuevas.length; i += LOTE) {
        setProgreso(`Guardando ${i} de ${nuevas.length}…`);
        const b = writeBatch(db);
        const keys = [];
        nuevas.slice(i, i + LOTE).forEach((f) => {
          const r = nueva('people');
          const { miembro, tipo, ...visible } = f.persona;
          b.set(r, { ...visible, uid: '', role: 'colaborador', familiaId: familiaDe(f), creadoEn: ahora });
          b.set(ref('estadoPersonas', r.id), { estado: 'activo', miembro: miembro === true });
          b.set(ref('clasificacionPersonas', r.id), { tipo: tipo || '' });
          b.set(ref('fichas', r.id), { ...f.ficha, actualizadoEn: ahora, actualizadoPor: myUid });
          keys.push(r.id);
        });
        await b.commit();
        creadas.push(...keys);
      }
      for (const f of existen) {
        setProgreso(`Completando datos: ${completadas} de ${existen.length}…`);
        const p = people.find((x) => x.key === f.key);
        // El nombre no se toca, y quien tiene cuenta maneja sus propios equipos.
        const { name, nombre, apellido, teams, ...resto } = f.persona; // eslint-disable-line no-unused-vars
        const visible = completar(p, { ...resto, ...(p.uid ? {} : { teams }), familiaId: familiaDe(f) });
        const privada = completar(fichas.get(f.key), f.ficha);
        if (Object.keys(visible).length || Object.keys(privada).length) {
          await guardarPersona(f.key, Object.keys(visible).length ? { name: p.name || nombreDe(p), ...visible } : null, privada, ['Importación de planilla']);
        }
        completadas++;
      }
      anotar('Importó personas', '', `${creadas.length} nuevas, ${completadas} revisadas`);
      setPlanilla(null);
      setListo({ texto: `Listo: ${personas(creadas.length)} ${creadas.length === 1 ? 'nueva' : 'nuevas'}${completadas ? ` y ${completadas} que ya estaban, con sus datos completados` : ''}.`, creadas, familias: familiasNuevas });
    } catch (err) {
      // Lo que alcanzó a guardarse queda reconocido como "Ya está" y se puede volver a tocar Guardar sin duplicar.
      setError(`Se cortó a la mitad: ${err.message || err}. Alcanzaron a guardarse ${creadas.length} nuevas. Toca Guardar otra vez para seguir; no se van a duplicar.`);
      if (creadas.length || familiasNuevas.length) setListo({ texto: '', creadas, familias: familiasNuevas });
    }
    setProgreso('');
  };

  /** Borra solo lo que creó esta importación (a quien ya estaba no se le quita nada). */
  const deshacer = async () => {
    setError('');
    setProgreso('Deshaciendo…');
    try {
      const refs = [
        ...listo.creadas.flatMap((k) => ['people', 'estadoPersonas', 'clasificacionPersonas', 'fichas'].map((c) => doc(db, 'churches', churchId, c, k))),
        ...listo.familias.filter((id) => !people.some((p) => p.familiaId === id && !listo.creadas.includes(p.key))).map((id) => doc(db, 'churches', churchId, 'families', id)),
      ];
      for (let i = 0; i < refs.length; i += 400) {
        const b = writeBatch(db);
        refs.slice(i, i + 400).forEach((r) => b.delete(r));
        await b.commit();
      }
      anotar('Deshizo una importación', '', personas(listo.creadas.length));
      setListo({ texto: `Se quitaron ${personas(listo.creadas.length)} de esta importación.`, creadas: [], familias: [] });
    } catch (err) {
      setError('No se pudo deshacer: ' + (err.message || err));
    }
    setProgreso('');
  };

  return (
    <div className="cg-stack">
      <div className="page-head">
        <h1>Importar personas</h1>
        <Link className="btn ghost" to="/congrega/personas/varias">Volver</Link>
      </div>
      <section className="card cg-stack">
        <p>Trae la lista de tu iglesia desde Excel (.xlsx) o CSV. La primera fila debe tener los títulos: <strong>Nombre</strong>, Apellidos, Celular, Correo, Fecha de nacimiento, Familia… Solo el nombre es obligatorio.</p>
        <p className="muted small">Antes de guardar ves a todas las personas. A quien ya está en la app solo se le agregan los datos que le faltan: no se cambia ni se borra nada.</p>
        <div className="cg-row">
          <button type="button" className="btn primary" disabled={Boolean(progreso)} onClick={() => input.current?.click()}>Elegir planilla</button>
          <button type="button" className="btn" onClick={() => descargar('planilla-personas.csv', PLANTILLA, 'text/csv;charset=utf-8')}>Descargar planilla de ejemplo</button>
          <input ref={input} type="file" accept=".xlsx,.xls,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={elegir} />
        </div>
        {progreso && <div className="cg-aviso info" role="status">{progreso}</div>}
        {error && <div className="cg-aviso" role="alert">{error}</div>}
        {listo && !progreso && (
          <div className="cg-aviso info cg-row" role="status">
            {listo.texto && <span className="cg-grow">{listo.texto} <Link to="/congrega/personas">Ver personas ›</Link></span>}
            {listo.creadas.length > 0 && <ConfirmX className="btn small" label="Deshacer esta importación" text="Deshacer" armedText={`¿Quitar ${personas(listo.creadas.length)}?`} onConfirm={deshacer} />}
          </div>
        )}
      </section>

      {planilla && (
        <>
          <details className="card cg-stack" open={!tieneNombre}>
            <summary><strong>Columnas de {archivo}</strong> <span className="muted small">({planilla.columnas.filter(Boolean).length} de {planilla.titulos.length} reconocidas)</span></summary>
            <p className="muted small">Corrige aquí si algún dato quedó en el lugar equivocado. Lo que diga “No traer” se ignora.</p>
            <div className="cg-grid">
              {planilla.titulos.map((t, i) => (
                <label key={i} className="cg-dato">
                  <span>{t || `Columna ${i + 1}`}</span>
                  <select value={planilla.columnas[i]} onChange={(e) => cambiarColumna(i, e.target.value)}>
                    <option value="">No traer</option>
                    {CAMPOS.map(([id, l]) => <option key={id} value={id}>{l}</option>)}
                  </select>
                  <span className="muted small importar-muestra">{planilla.datos.map((f) => f[i]).find(Boolean) || '(vacía)'}</span>
                </label>
              ))}
            </div>
          </details>

          {!tieneNombre ? <div className="cg-aviso" role="alert">Falta decir qué columna tiene el nombre. Elígela arriba.</div> : (
            <>
              <div className="muted">
                {cuenta('nueva')} nuevas · {cuenta('existe')} ya están{saltadas ? ` · ${saltadas} se saltan` : ''}{conAviso ? ` · ${conAviso} con algún dato que no se entendió` : ''}
              </div>
              <div className="card cg-lista importar-lista" role="list">
                {filas.map((f) => {
                  const usable = f.que === 'nueva' || f.que === 'existe';
                  const [texto, clase] = QUE[f.que];
                  return (
                    <label key={f.fila} className="cg-item" role="listitem">
                      <input type="checkbox" className="cg-checkbox" checked={usable && !omitir.has(f.fila)} disabled={!usable || Boolean(progreso)} onChange={() => alternar(f.fila)} aria-label={`Importar a ${f.persona.name || 'fila sin nombre'}`} />
                      <span className="cg-quien">
                        <span className="cg-nombre">{f.persona.name || '(sin nombre)'}</span>
                        <span className="cg-meta">
                          <span className={`cg-chip ${clase}`}>{texto}</span>
                          <span>{[f.familia && `Familia ${f.familia}`, f.ficha.telefono, f.ficha.email, f.persona.rangoEdad].filter(Boolean).join(' · ')}</span>
                        </span>
                        {f.avisos.length > 0 && <span className="small importar-aviso">{f.avisos.join('. ')}. Ese dato queda vacío.</span>}
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="muted small">🔒 Celular, correo, dirección y nacimiento quedan en la ficha privada, que solo ven el Administrador y el Pastor. Importa solo a personas que le dieron sus datos a la iglesia; en el caso de los niños, con permiso de sus padres.</p>
              <div className="cg-row">
                <button type="button" className="btn primary" disabled={Boolean(progreso) || !(nuevas.length + existen.length)} onClick={guardar}>Guardar {personas(nuevas.length + existen.length)}</button>
                <button type="button" className="btn ghost" disabled={Boolean(progreso)} onClick={() => setPlanilla(null)}>Cancelar</button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
