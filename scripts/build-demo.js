// Arma la demo estática para GitHub Pages: copia public/ y agrega el adaptador demo/demo-api.js,
// que reemplaza al servidor guardando los datos en el navegador (localStorage).
// Uso: node scripts/build-demo.js [carpeta-destino]   (por defecto: _site)
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const destino = path.resolve(process.argv[2] || path.join(raiz, '_site'));

fs.rmSync(destino, { recursive: true, force: true });
fs.cpSync(path.join(raiz, 'public'), destino, { recursive: true });
fs.copyFileSync(path.join(raiz, 'demo', 'demo-api.js'), path.join(destino, 'demo-api.js'));

const indexPath = path.join(destino, 'index.html');
const html = fs.readFileSync(indexPath, 'utf8');
const marca = '<script>';
if (!html.includes(marca)) throw new Error('No se encontró el <script> principal en public/index.html');
const scripts = '<script src="logica.js"></script>\n<script src="demo-api.js"></script>\n';
fs.writeFileSync(indexPath, html.replace(marca, scripts + marca));

console.log(`Demo generada en ${destino}`);
