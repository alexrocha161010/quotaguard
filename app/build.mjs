// Gera dist/painel.html: um único HTML com o SDK e o código embutidos (o Antigravity bloqueia scripts externos).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('package.json', 'utf-8'));
const out = await build({
  define: { __PANEL_V__: JSON.stringify(pkg.version) },
  entryPoints: ['app/main.js'], bundle: true, format: 'esm', minify: true,
  target: 'es2022', write: false, platform: 'browser',
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('app/painel.html', 'utf-8').replace('/*__APP__*/', () => js);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/painel.html', html);
console.log(`dist/painel.html ${(html.length / 1024).toFixed(0)} KB`);
