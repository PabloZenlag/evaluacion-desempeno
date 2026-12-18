// Demo estática (GitHub Pages): responde las llamadas /api/... dentro del navegador,
// guardando en localStorage en vez de SQLite. Reproduce el comportamiento de server.js.
(function () {
  const L = window.Logica;
  const STORE = 'evaluacion-desempeno-demo';
  const MAX_FIRMA_CHARS = 49000;
  const { OBJETIVOS_KPI, CRITERIOS, txt, makeKey, nota, porcentajeKpi, kpiTotal100, resultadoFinal100, estadoTexto } = L;

  // Filas con la misma forma que la tabla `evaluaciones` del servidor.
  const leer = () => { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; } };
  const escribir = filas => localStorage.setItem(STORE, JSON.stringify(filas));

  function validarFirma(f, nombre) {
    const s = txt(f);
    if (!s) return '';
    if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s)) throw new Error(`La ${nombre} no tiene un formato válido.`);
    if (s.length > MAX_FIRMA_CHARS) throw new Error(`La ${nombre} es demasiado grande. Vuelve a firmar con un trazo más simple.`);
    return s;
  }
  const rowToEntry = r => ({
    kpiScores: r.kpi, kpiTotal100: kpiTotal100(r.kpi), scores: r.scores,
    promedio: r.promedio > 0 ? r.promedio : null,
    resultadoFinal100: resultadoFinal100(r.kpi, r.promedio > 0 ? r.promedio : null),
    comentario: r.comentario || '', cargo: r.cargo || '', evaluador: r.evaluador || '',
    fecha: r.fecha || '', guardado: r.guardado
  });
  function detalle(clave) {
    const rows = leer().filter(r => r.clave === clave);
    if (!rows.length) return { existe: false, clave };
    const base = rows[0];
    const auto = rows.find(r => r.rol === 'AUTO');
    const jefe = rows.find(r => r.rol === 'JEFE');
    const jefeOrBase = jefe || base;
    return {
      existe: true, clave, colaborador: base.colaborador, periodo: base.periodo, motivo: base.motivo || 'Anual',
      cargo: jefeOrBase.cargo, evaluador: jefeOrBase.evaluador, fecha: jefeOrBase.fecha,
      finalizada: rows.some(r => r.finalizada),
      firmaEvaluador: (rows.find(r => r.firma_evaluador) || {}).firma_evaluador || '',
      firmaColaborador: (rows.find(r => r.firma_colaborador) || {}).firma_colaborador || '',
      auto: auto ? rowToEntry(auto) : null, jefe: jefe ? rowToEntry(jefe) : null
    };
  }

  function guardar(p) {
    p = p || {};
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

    let filas = leer();
    const previas = filas.filter(r => r.clave === clave);
    const estado = p.finalizada || previas.some(r => r.finalizada) ? 1 : 0;
    const fEv = firmaEv || (previas.find(r => r.firma_evaluador) || {}).firma_evaluador || '';
    const fCo = firmaCo || (previas.find(r => r.firma_colaborador) || {}).firma_colaborador || '';

    filas = filas.filter(r => !(r.clave === clave && r.rol === rol));
    filas.push({
      clave, rol, colaborador, cargo: txt(p.cargo), evaluador: txt(p.evaluador), fecha: txt(p.fecha), periodo, motivo,
      finalizada: estado, kpi, scores, promedio, comentario: txt(p.comentario), guardado: new Date().toISOString()
    });
    // Propaga estado y firmas a ambos roles del mismo registro
    filas.forEach(r => { if (r.clave === clave) { r.finalizada = estado; r.firma_evaluador = fEv; r.firma_colaborador = fCo; } });
    escribir(filas);

    return {
      ok: true, clave, finalizada: estado === 1, kpiTotal100: kpiTotal100(kpi),
      promedioCompetencias: promedio, resultadoFinal100: resultado,
      mensaje: p.finalizada
        ? `✔ Evaluación guardada y finalizada. Resultado final: ${resultado !== null ? resultado + '%' : '0%'}.`
        : (rol === 'AUTO' ? '✔ Autoevaluación guardada.' : '✔ Evaluación del supervisor guardada.')
    };
  }

  function registros() {
    const claves = [...new Set(leer().map(r => r.clave))];
    const lista = claves.map(k => {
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
    lista.sort((a, b) => (a.ultimo < b.ultimo ? 1 : a.ultimo > b.ultimo ? -1 : 0));
    return { registros: lista };
  }

  function responder(metodo, ruta, body) {
    if (metodo === 'GET' && ruta === '/api/criterios') return { OBJETIVOS_KPI, CRITERIOS };
    if (metodo === 'POST' && ruta === '/api/guardar') return guardar(body);
    if (metodo === 'GET' && ruta === '/api/registros') return registros();
    let m;
    if (metodo === 'GET' && (m = ruta.match(/^\/api\/detalle\/(.+)$/))) return detalle(decodeURIComponent(m[1]));
    if (metodo === 'DELETE' && (m = ruta.match(/^\/api\/evaluacion\/(.+)$/))) {
      const clave = decodeURIComponent(m[1]);
      escribir(leer().filter(r => r.clave !== clave));
      return { ok: true };
    }
    throw Object.assign(new Error('Ruta no disponible en la demo.'), { status: 404 });
  }

  const fetchOriginal = window.fetch.bind(window);
  window.fetch = async (url, opts = {}) => {
    const u = String(url);
    if (!u.startsWith('/api/')) return fetchOriginal(url, opts);
    const metodo = (opts.method || 'GET').toUpperCase();
    try {
      const data = responder(metodo, u.split('?')[0], opts.body ? JSON.parse(opts.body) : null);
      return new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
    } catch (e) {
      return new Response(JSON.stringify({ ok: false, error: e.message }), { status: e.status || 400, headers: { 'Content-Type': 'application/json' } });
    }
  };

  // Aviso visible de que es una demostración.
  document.addEventListener('DOMContentLoaded', () => {
    const d = document.createElement('div');
    d.className = 'no-imprimir';
    d.style.cssText = 'background:#fff4ce;color:#5c4400;border-bottom:1px solid #e6d28a;padding:8px 20px;font-size:13px';
    d.innerHTML = '<b>Versión de demostración.</b> Las evaluaciones se guardan solo en este navegador: no se comparten con otras personas ni equipos y se pierden si borras los datos del navegador.';
    const header = document.querySelector('header');
    header.parentNode.insertBefore(d, header.nextSibling);
  });
})();
