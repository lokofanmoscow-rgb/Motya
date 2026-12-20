import { build } from 'esbuild';
import { readFile, mkdir, writeFile } from 'node:fs/promises';

const read = (path) => readFile(path, 'utf8');
const css = await read('web/style.css');
const template = (await read('web/index.html')).replace('/* style */', () => css);
const license = await read('node_modules/three/LICENSE');

async function bundle(folder, offline) {
  const { outputFiles } = await build({
    entryPoints: ['web/app.js'],
    bundle: true,
    minify: true,
    write: false,
    target: 'safari15',
    define: { OFFLINE: String(offline) },
    loader: { '.webp': 'dataurl', '.bin': 'binary', '.glsl': 'text' },
  });
  const page = template.replace('/* app */', () =>
    outputFiles[0].text.replace(/[ \t]+$/gm, '').replaceAll('</script', '<\\/script'),
  );
  await mkdir(folder, { recursive: true });
  await writeFile(folder + '/index.html', page + '\n<!--\n' + license + '\n-->');
}

// Keep one copy of each asset on GitHub Pages. Also make a portable HTML for offline viewing.
await bundle('docs', false);
await bundle('dist', true);
