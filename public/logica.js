// Criterios y cálculo de la evaluación, compartidos por el servidor (Node) y la demo estática (navegador).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Logica = factory();
})(typeof self !== 'undefined' ? self : this, function () {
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
  function estadoTexto(item) {
    if (item.finalizada) return 'Finalizada';
    if (item.auto && item.jefe) return 'Completa (Auto + Supervisor)';
    if (item.auto) return 'Falta Supervisor';
    if (item.jefe) return 'Falta Autoevaluación';
    return 'En proceso';
  }

  return { OBJETIVOS_KPI, CRITERIOS, txt, makeKey, nota, porcentajeKpi, kpiTotal100, compA100, resultadoFinal100, estadoTexto };
});
