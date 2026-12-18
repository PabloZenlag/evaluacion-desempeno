# Evaluación de Desempeño

Aplicación web para autoevaluación y evaluación del supervisor: KPIs, competencias 1 a 5, firmas en pantalla, resultado final automático (0% a 100%) e impresión a PDF. Los datos se guardan en una base SQLite local (`data/evaluaciones.db`).

## Requisitos

- Node.js 22.13 o superior (usa el módulo `node:sqlite` integrado; no requiere compilar nada).

## Uso

```bash
npm install
npm start
```

Luego abre http://localhost:3000.

- **Formulario**: completa los datos, los KPIs y las competencias, firma y guarda.
- **Guardar borrador** / **Guardar y finalizar**: el resultado final se calcula solo (50% KPIs + 50% competencias).
- **Registros**: lista evaluaciones, permite abrirlas, imprimirlas o borrarlas.
- **Buscar**: carga una evaluación por colaborador, periodo y motivo.
- **Imprimir / PDF**: usa la función de impresión del navegador; elige "Guardar como PDF".

## Demo en GitHub Pages

Hay una versión de demostración que corre solo en el navegador: https://pablozenlag.github.io/evaluacion-desempeno/

- Guarda las evaluaciones en el `localStorage` del navegador, no en un servidor. Lo que guarda una persona no lo ve nadie más, y se pierde al borrar los datos del navegador. Sirve para mostrar la app, no para usarla con evaluaciones reales.
- Se publica sola con cada push a `main` (`.github/workflows/pages.yml`).
- Para armarla a mano: `node scripts/build-demo.js` genera la carpeta `_site/`.
- El cálculo y los criterios están en `public/logica.js`, que usan tanto `server.js` como la demo (`demo/demo-api.js`), así que siempre dan el mismo resultado.

## Variables de entorno (opcional)

- `PORT`: puerto (por defecto 3000).
- `DB_PATH`: ruta del archivo SQLite (por defecto `data/evaluaciones.db`).

## Respaldo de datos

Copia el archivo `data/evaluaciones.db` cuando la aplicación esté detenida.

## Cálculo

- KPIs: promedio de los 4 objetivos (cada uno de 0% a 120%), limitado a 0%–100%.
- Competencias: promedio de los 14 criterios (1 a 5), convertido a 0%–100% con (promedio − 1) / 4 × 100.
- Resultado final = 50% KPIs + 50% competencias.
