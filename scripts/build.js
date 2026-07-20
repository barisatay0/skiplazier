import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

function parseTargetBrowser() {
  const args = process.argv.slice(2);
  let browserArg = process.env.TARGET_BROWSER || 'all';

  for (const arg of args) {
    if (arg.startsWith('--browser=')) {
      browserArg = arg.split('=')[1];
    }
  }

  const normalized = browserArg.toLowerCase();
  if (normalized === 'chrome') return ['chrome'];
  if (normalized === 'firefox') return ['firefox'];
  return ['chrome', 'firefox'];
}

function copyRecursiveSync(src, dest) {
  if (!fs.existsSync(src)) return;
  const stats = fs.statSync(src);
  if (stats.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const child of fs.readdirSync(src)) {
      copyRecursiveSync(path.join(src, child), path.join(dest, child));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

async function buildTarget(target) {
  console.log(`\n📦 Building StreamShield for [${target.toUpperCase()}]...`);
  const outDir = path.join(projectRoot, 'dist', target);

  // Clean output directory
  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  fs.mkdirSync(outDir, { recursive: true });

  // 1. Bundle content script as IIFE
  await esbuild.build({
    entryPoints: [path.join(projectRoot, 'content', 'content.js')],
    outfile: path.join(outDir, 'content', 'content.js'),
    bundle: true,
    format: 'iife',
    target: 'es2020',
    sourcemap: false,
    logLevel: 'info',
  });

  // 2. Bundle service worker as ES module
  await esbuild.build({
    entryPoints: [path.join(projectRoot, 'background', 'service-worker.js')],
    outfile: path.join(outDir, 'background', 'service-worker.js'),
    bundle: true,
    format: 'esm',
    target: 'es2020',
    sourcemap: false,
    logLevel: 'info',
  });

  // 3. Bundle popup script as IIFE (not ESM — it's loaded by popup.html directly)
  await esbuild.build({
    entryPoints: [path.join(projectRoot, 'popup', 'popup.js')],
    outfile: path.join(outDir, 'popup', 'popup.js'),
    bundle: true,
    format: 'iife',
    target: 'es2020',
    sourcemap: false,
    logLevel: 'info',
  });

  // 4. Copy static files & UI assets
  copyRecursiveSync(path.join(projectRoot, 'popup', 'popup.html'), path.join(outDir, 'popup', 'popup.html'));
  copyRecursiveSync(path.join(projectRoot, 'popup', 'popup.css'), path.join(outDir, 'popup', 'popup.css'));
  copyRecursiveSync(path.join(projectRoot, 'data'), path.join(outDir, 'data'));

  // 4.5. Patch popup.html to remove type="module" since popup.js is now bundled as IIFE
  const popupHtmlPath = path.join(outDir, 'popup', 'popup.html');
  let popupHtml = fs.readFileSync(popupHtmlPath, 'utf-8');
  popupHtml = popupHtml.replace(
    '<script type="module" src="popup.js"></script>',
    '<script src="popup.js"></script>'
  );
  fs.writeFileSync(popupHtmlPath, popupHtml, 'utf-8');

  const iconsDir = path.join(projectRoot, 'icons');
  if (fs.existsSync(iconsDir)) {
    copyRecursiveSync(iconsDir, path.join(outDir, 'icons'));
  }

  // 5. Dynamic Manifest Generator
  const rawManifest = fs.readFileSync(path.join(projectRoot, 'manifest.json'), 'utf-8');
  const manifest = JSON.parse(rawManifest);

  if (target === 'chrome') {
    manifest.background = {
      service_worker: 'background/service-worker.js',
      type: 'module',
    };
    delete manifest.browser_specific_settings;
  } else if (target === 'firefox') {
    manifest.background = {
      scripts: ['background/service-worker.js'],
      type: 'module',
    };
    manifest.browser_specific_settings = {
      gecko: {
        id: 'streamshield@yourdomain.com',
      },
    };
  }

  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf-8'
  );

  console.log(`✅ ${target.toUpperCase()} build completed successfully -> dist/${target}`);
}

async function main() {
  const targets = parseTargetBrowser();
  for (const target of targets) {
    await buildTarget(target);
  }
}

main().catch((err) => {
  console.error('❌ Build failed:', err);
  process.exit(1);
});
