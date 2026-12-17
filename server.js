// Evaluación de Desempeño – servidor Node.js + Express + SQLite (node:sqlite)
const express = require('express');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'evaluaciones.db');
const MAX_FIRMA_CHARS = 49000;
const PESO_KPI = 0.5;
const PESO_COMPETENCIAS = 0.5;

const OBJETIVOS_KPI = [
  { id: 'obj1', titulo: 'Objetivo 1 Eficiencia Y Productividad' },
  { id: 'obj2', titulo: 'Objetivo 2 Liderazgo' },
  { id: 'obj3', titulo: 'Objetivo 3 Trabajo Sustentable' },
  { id: 'obj4', titulo: 'Objetivo 4 Sentido Del Equipo' }
];

const CRITERIOS = [
  { pilar: '1. EFICIENCIA Y PRODUCTIVIDAD', criterio: 'Planificación', indicador: 'Organiza y prioriza su trabajo y sus recursos, hace seguimiento a su avance y cumple los plazos y estándares comprometidos.', filaEspecial: '25 | 50 | 75 | 100 | 120' },
  { pilar: '1. EFICIENCIA Y PRODUCTIVIDAD', criterio: 'Mejora continua', indicador: 'Identifica oportunidades de mejora en sus procesos, propone acciones concretas y se hace cargo de implementarlas.' },
  { pilar: '1. EFICIENCIA Y PRODUCTIVIDAD', criterio: 'Solución de problemas', indicador: 'Analiza los problemas hasta su causa raíz y aplica soluciones oportunas y fundamentadas, respetando los procedimientos y normas de la empresa.' },
  { pilar: '1. EFICIENCIA Y PRODUCTIVIDAD', criterio: 'Aprendizaje', indicador: 'Se mantiene actualizado en su especialidad, aplica lo aprendido en su trabajo diario y lo comparte con otros.' },
  { pilar: '2. LIDERAZGO', criterio: 'Influencia', indicador: 'Comunica sus ideas con seguridad y argumentos técnicos sólidos, logra acuerdos y maneja bien las objeciones y los desacuerdos.' },
  { pilar: '2. LIDERAZGO', criterio: 'Dirección y supervisión', indicador: 'Organiza y ejecuta sus tareas con autonomía, disciplina y foco, cumpliendo los compromisos sin necesidad de supervisión constante, hace seguimiento a los avances y corrige a tiempo para cumplir las metas.' },
  { pilar: '2. LIDERAZGO', criterio: 'Desarrollo', indicador: 'Identifica fortalezas y brechas en su equipo, entrega retroalimentación constante y apoya el crecimiento de cada persona.' },
  { pilar: '3. TRABAJO SUSTENTABLE', criterio: 'Pasión Por El Cliente', indicador: 'Entiende y anticipa las necesidades de los clientes industriales y retail, responde a tiempo sus requerimientos y reclamos y cuida la relación comercial.' },
  { pilar: '3. TRABAJO SUSTENTABLE', criterio: 'Calidad', indicador: 'Trabaja con rigor y precisión, cumple los estándares de calidad e inocuidad (IFS, HACCP) y reporta a tiempo cualquier desviación.' },
  { pilar: '3. TRABAJO SUSTENTABLE', criterio: 'Visión Integral', indicador: 'Comprende cómo su trabajo afecta a otras áreas, al cliente y a los resultados de Panor, y coordina con los actores clave para lograrlos.' },
  { pilar: '3. TRABAJO SUSTENTABLE', criterio: 'Flexibilidad', indicador: 'Se adapta positivamente a los cambios y a las situaciones de presión, trabaja bien con personas distintas y mantiene su desempeño en escenarios difíciles.' },
  { pilar: '4. SENTIDO DEL EQUIPO', criterio: 'Ambiente de Trabajo', indicador: 'Contribuye a un clima de respeto, confianza e inclusión, valora los distintos puntos de vista y ayuda a resolver los conflictos de forma constructiva.' },
  { pilar: '4. SENTIDO DEL EQUIPO', criterio: 'Colaboración', indicador: 'Coopera activamente con su equipo y con otras áreas, comparte información y conocimientos, y cumple los compromisos que asume con otros.' },
  { pilar: '4. SENTIDO DEL EQUIPO', criterio: 'Comunicación y Escucha', indicador: 'Establece y mantiene relaciones interpersonales, de manera de favorecer espacios de comunicación basados en la confianza y respeto. Participa de manera positiva en espacios de diálogos.' }
];

// ---------- Base de datos ----------
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS evaluaciones (
    clave TEXT NOT NULL,
    rol TEXT NOT NULL CHECK (rol IN ('AUTO','JEFE')),
    colaborador TEXT, cargo TEXT, evaluador TEXT, fecha TEXT, periodo TEXT, motivo TEXT,
    finalizada INTEGER NOT NULL DEFAULT 0,
    kpi_json TEXT, scores_json TEXT,
    promedio REAL, kpi_total REAL, resultado_final REAL,
    comentario TEXT, firma_evaluador TEXT, firma_colaborador TEXT,
    guardado TEXT NOT NULL,
    PRIMARY KEY (clave, rol)
  );
`);

// ---------- Utilidades ----------
const txt = v => (v === null || v === undefined ? '' : String(v).trim());
const makeKey = (colaborador, periodo, motivo) =>
  [colaborador, periodo, motivo].map(v => txt(v).replace(/\s+/g, ' ').toLowerCase()).join('||');
const nota = v => {
  if (v === '' || v === null || v === undefined) return '';
  const n = Number(v);
  return Number.isNaN(n) ? '' : (n >= 1 && n <= 5 ? Math.round(n) : '');
};
const porcentajeKpi = v => {
  if (v === '' || v === null || v === undefined) return '';
  const n = Number(v);
  return Number.isNaN(n) ? '' : Number(Math.max(0, Math.min(120, n)).toFixed(1));
};
function kpiTotal100(kpi) {
  const vals = OBJETIVOS_KPI.map(o => { const v = porcentajeKpi((kpi || {})[o.id]); return v === '' ? 0 : v; });
  const prom = vals.reduce((a, b) => a + b, 0) / OBJETIVOS_KPI.length;
  return Number(Math.max(0, Math.min(100, prom)).toFixed(1));
}
function compA100(prom1a5) {
  if (!prom1a5 || Number(prom1a5) <= 0) return 0;
  return Number(Math.max(0, Math.min(100, ((Number(prom1a5) - 1) / 4) * 100)).toFixed(1));
}
function resultadoFinal100(kpi, promComp) {
  const tieneKpis = OBJETIVOS_KPI.some(o => porcentajeKpi((kpi || {})[o.id]) !== '');
  const tieneComp = Boolean(promComp && Number(promComp) > 0);
  if (!tieneKpis && !tieneComp) return null;
  const k = kpiTotal100(kpi), c = compA100(promComp);
  if (tieneKpis && !tieneComp) return k;
  if (!tieneKpis && tieneComp) return c;
  return Number(Math.max(0, Math.min(100, k * PESO_KPI + c * PESO_COMPETENCIAS)).toFixed(1));
}
function validarFirma(f, nombre) {
  const s = txt(f);
  if (!s) return '';
  if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s)) throw new Error(`La ${nombre} no tiene un formato válido.`);
  if (s.length > MAX_FIRMA_CHARS) throw new Error(`La ${nombre} es demasiado grande. Vuelve a firmar con un trazo más simple.`);
  return s;
}
const rowToEntry = r => {
  const kpi = JSON.parse(r.kpi_json || '{}');
  const scores = JSON.parse(r.scores_json || '{}');
  return {
    kpiScores: kpi, kpiTotal100: kpiTotal100(kpi), scores,
    promedio: r.promedio > 0 ? r.promedio : null,
    resultadoFinal100: resultadoFinal100(kpi, r.promedio > 0 ? r.promedio : null),
    comentario: r.comentario || '', cargo: r.cargo || '', evaluador: r.evaluador || '',
    fecha: r.fecha || '', guardado: r.guardado
  };
};
function detalle(clave) {
  const rows = db.prepare('SELECT * FROM evaluaciones WHERE clave = ?').all(clave);
  if (!rows.length) return { existe: false, clave };
  const base = rows[0];
  const auto = rows.find(r => r.rol === 'AUTO');
  const jefe = rows.find(r => r.rol === 'JEFE');
  const finalizada = rows.some(r => r.finalizada);
  const firmaEv = (rows.find(r => r.firma_evaluador) || {}).firma_evaluador || '';
  const firmaCo = (rows.find(r => r.firma_colaborador) || {}).firma_colaborador || '';
  const jefeOrBase = jefe || base;
  return {
    existe: true, clave, colaborador: base.colaborador, periodo: base.periodo, motivo: base.motivo || 'Anual',
    cargo: jefeOrBase.cargo, evaluador: jefeOrBase.evaluador, fecha: jefeOrBase.fecha,
    finalizada, firmaEvaluador: firmaEv, firmaColaborador: firmaCo,
    auto: auto ? rowToEntry(auto) : null, jefe: jefe ? rowToEntry(jefe) : null
  };
}
function estadoTexto(item) {
  if (item.finalizada) return 'Finalizada';
  if (item.auto && item.jefe) return 'Completa (Auto + Supervisor)';
  if (item.auto) return 'Falta Supervisor';
  if (item.jefe) return 'Falta Autoevaluación';
  return 'En proceso';
}

// ---------- App ----------
const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/criterios', (req, res) => res.json({ OBJETIVOS_KPI, CRITERIOS }));

app.post('/api/guardar', (req, res) => {
  try {
    const p = req.body || {};
    const rol = p.rol === 'JEFE' ? 'JEFE' : 'AUTO';
    const colaborador = txt(p.colaborador).replace(/\s+/g, ' ');
    const periodo = txt(p.periodo);
    const motivo = txt(p.motivo) || 'Anual';
    if (!colaborador) throw new Error('Falta el nombre del colaborador.');

    const clave = makeKey(colaborador, periodo, motivo);
    const scores = {};
    CRITERIOS.forEach(c => { scores[c.criterio] = nota((p.scores || {})[c.criterio]); });
    const kpi = {};
    OBJETIVOS_KPI.forEach(o => { kpi[o.id] = porcentajeKpi((p.kpiScores || {})[o.id]); });
    const validas = Object.values(scores).filter(n => n !== '');
    const promedio = validas.length ? Number((validas.reduce((a, b) => a + b, 0) / validas.length).toFixed(2)) : null;
    const resultado = resultadoFinal100(kpi, promedio);

    const firmaEv = validarFirma(p.firmaEvaluador, 'firma del evaluador');
    const firmaCo = validarFirma(p.firmaColaborador, 'firma del colaborador');

    const previas = db.prepare('SELECT finalizada, firma_evaluador, firma_colaborador FROM evaluaciones WHERE clave = ?').all(clave);
    const finalizadaPrev = previas.some(r => r.finalizada);
    const estado = p.finalizada || finalizadaPrev ? 1 : 0;
    const fEv = firmaEv || (previas.find(r => r.firma_evaluador) || {}).firma_evaluador || '';
    const fCo = firmaCo || (previas.find(r => r.firma_colaborador) || {}).firma_colaborador || '';

    db.prepare(`
      INSERT INTO evaluaciones (clave, rol, colaborador, cargo, evaluador, fecha, periodo, motivo, finalizada,
        kpi_json, scores_json, promedio, kpi_total, resultado_final, comentario, firma_evaluador, firma_colaborador, guardado)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(clave, rol) DO UPDATE SET
        colaborador=excluded.colaborador, cargo=excluded.cargo, evaluador=excluded.evaluador, fecha=excluded.fecha,
        periodo=excluded.periodo, motivo=excluded.motivo, finalizada=excluded.finalizada,
        kpi_json=excluded.kpi_json, scores_json=excluded.scores_json, promedio=excluded.promedio,
        kpi_total=excluded.kpi_total, resultado_final=excluded.resultado_final, comentario=excluded.comentario,
        firma_evaluador=excluded.firma_evaluador, firma_colaborador=excluded.firma_colaborador, guardado=excluded.guardado
    `).run(clave, rol, colaborador, txt(p.cargo), txt(p.evaluador), txt(p.fecha), periodo, motivo, estado,
      JSON.stringify(kpi), JSON.stringify(scores), promedio, kpiTotal100(kpi), resultado, txt(p.comentario),
      fEv, fCo, new Date().toISOString());

    // Propaga estado y firmas a ambos roles del mismo registro
    db.prepare('UPDATE evaluaciones SET finalizada = ?, firma_evaluador = ?, firma_colaborador = ? WHERE clave = ?')
      .run(estado, fEv, fCo, clave);

    res.json({
      ok: true, clave, finalizada: estado === 1, kpiTotal100: kpiTotal100(kpi),
      promedioCompetencias: promedio, resultadoFinal100: resultado,
      mensaje: p.finalizada
        ? `✔ Evaluación guardada y finalizada. Resultado final: ${resultado !== null ? resultado + '%' : '0%'}.`
        : (rol === 'AUTO' ? '✔ Autoevaluación guardada.' : '✔ Evaluación del supervisor guardada.')
    });
  } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
});

app.post('/api/firma-evaluador', (req, res) => {
  try {
    const clave = txt((req.body || {}).clave);
    const firma = validarFirma((req.body || {}).firma, 'firma del evaluador');
    if (!clave) throw new Error('Clave no válida.');
    if (!firma) throw new Error('Dibuja tu firma antes de guardar.');
    const r = db.prepare('UPDATE evaluaciones SET firma_evaluador = ? WHERE clave = ?').run(firma, clave);
    if (!r.changes) throw new Error('No se encontró el registro.');
    res.json({ ok: true, mensaje: '✔ Firma del evaluador guardada correctamente.' });
  } catch (e) { res.status(400).json({ ok: false, error: e.message }); }
});

app.get('/api/registros', (req, res) => {
  const claves = db.prepare('SELECT DISTINCT clave FROM evaluaciones').all().map(r => r.clave);
  const registros = claves.map(k => {
    const it = detalle(k);
    const ultimo = [it.auto && it.auto.guardado, it.jefe && it.jefe.guardado].filter(Boolean).sort().pop() || '';
    return {
      clave: it.clave, colaborador: it.colaborador, cargo: it.cargo, evaluador: it.evaluador, fecha: it.fecha,
      periodo: it.periodo, motivo: it.motivo, finalizada: it.finalizada,
      kpiAuto100: it.auto ? it.auto.kpiTotal100 : null, kpiJefe100: it.jefe ? it.jefe.kpiTotal100 : null,
      promAuto: it.auto ? it.auto.promedio : null, promJefe: it.jefe ? it.jefe.promedio : null,
      resAuto100: it.auto ? it.auto.resultadoFinal100 : null, resJefe100: it.jefe ? it.jefe.resultadoFinal100 : null,
      estado: estadoTexto(it), ultimo
    };
  });
  registros.sort((a, b) => (a.ultimo < b.ultimo ? 1 : a.ultimo > b.ultimo ? -1 : 0));
  res.json({ registros });
});

app.get('/api/detalle/:clave', (req, res) => res.json(detalle(req.params.clave)));

app.delete('/api/evaluacion/:clave', (req, res) => {
  db.prepare('DELETE FROM evaluaciones WHERE clave = ?').run(req.params.clave);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Evaluación de Desempeño en http://localhost:${PORT}`);
  console.log(`Base de datos: ${DB_PATH}`);
});
