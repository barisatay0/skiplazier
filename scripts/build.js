import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

function parseArgs() {
  const args = process.argv.slice(2);
  let browserArg = process.env.TARGET_BROWSER || 'all';
  let isDev = false;
  let isWatch = false;

  for (const arg of args) {
    if (arg.startsWith('--browser=')) {
      browserArg = arg.split('=')[1];
    }
    if (arg === '--dev') isDev = true;
    if (arg === '--watch') isWatch = true;
  }

  const normalized = browserArg.toLowerCase();
  let targets;
  if (normalized === 'chrome') targets = ['chrome'];
  else if (normalized === 'firefox') targets = ['firefox'];
  else targets = ['chrome', 'firefox'];

  return { targets, isDev, isWatch };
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

async function buildTarget(target, isDev) {
  console.log(`\n📦 Building SkipLazier for [${target.toUpperCase()}]...`);
  const outDir = path.join(projectRoot, 'dist', target);

  // Clean output directory
  if (fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
  fs.mkdirSync(outDir, { recursive: true });

  const commonOptions = {
    bundle: true,
    target: 'es2020',
    sourcemap: isDev ? 'inline' : false,
    logLevel: 'info',
    minify: !isDev,
  };

  // 1. Bundle content scripts as IIFE
  await esbuild.build({
    ...commonOptions,
    entryPoints: ['content.js', 'netflix-bridge.js'].map((f) => path.join(projectRoot, 'content', f)),
    outdir: path.join(outDir, 'content'),
    format: 'iife',
  });

  // 2. Bundle service worker as ES module
  await esbuild.build({
    ...commonOptions,
    entryPoints: [path.join(projectRoot, 'background', 'service-worker.js')],
    outfile: path.join(outDir, 'background', 'service-worker.js'),
    format: 'esm',
  });

  // 3. Bundle popup script as IIFE (not ESM — it's loaded by popup.html directly)
  await esbuild.build({
    ...commonOptions,
    entryPoints: [path.join(projectRoot, 'popup', 'popup.js')],
    outfile: path.join(outDir, 'popup', 'popup.js'),
    format: 'iife',
  });

  // 4. Copy static files & UI assets
  copyRecursiveSync(path.join(projectRoot, 'popup', 'popup.html'), path.join(outDir, 'popup', 'popup.html'));
  copyRecursiveSync(path.join(projectRoot, 'popup', 'popup.css'), path.join(outDir, 'popup', 'popup.css'));

  // 4.5. Patch popup.html to remove type="module" since popup.js is now bundled as IIFE
  const popupHtmlPath = path.join(outDir, 'popup', 'popup.html');
  let popupHtml = fs.readFileSync(popupHtmlPath, 'utf-8');
  popupHtml = popupHtml.replace(
    '<script type="module" src="popup.js"></script>',
    '<script src="popup.js"></script>'
  );
  fs.writeFileSync(popupHtmlPath, popupHtml, 'utf-8');

  // The license has to travel with every copy
  copyRecursiveSync(path.join(projectRoot, 'LICENSE'), path.join(outDir, 'LICENSE'));

  copyRecursiveSync(path.join(projectRoot, '_locales'), path.join(outDir, '_locales'));

  const iconsDir = path.join(projectRoot, 'icons');
  if (fs.existsSync(iconsDir)) {
    copyRecursiveSync(iconsDir, path.join(outDir, 'icons'));
  }

  // 5. Dynamic Manifest Generator
  const rawManifest = fs.readFileSync(path.join(projectRoot, 'manifest.json'), 'utf-8');
  const manifest = JSON.parse(rawManifest);

  // The source manifest uses Firefox's background format; Chrome needs a service worker
  if (target === 'chrome') {
    manifest.background = {
      service_worker: 'background/service-worker.js',
      type: 'module',
    };
    delete manifest.browser_specific_settings;
  } else {
    delete manifest.minimum_chrome_version;
  }

  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf-8'
  );

  console.log(`✅ ${target.toUpperCase()} build completed successfully -> dist/${target}`);
}

async function main() {
  const { targets, isDev, isWatch } = parseArgs();

  if (isWatch) {
    console.log('👁  Watch mode enabled — rebuilding on file changes...\n');
  }

  for (const target of targets) {
    await buildTarget(target, isDev);
  }

  if (isWatch) {
    const watchDirs = ['content', 'background', 'popup', 'shared', 'data'].map(
      (d) => path.join(projectRoot, d)
    );

    let rebuildTimer = null;
    let rebuild = Promise.resolve();
    for (const dir of watchDirs) {
      if (!fs.existsSync(dir)) continue;
      fs.watch(dir, { recursive: true }, (eventType, filename) => {
        if (!filename || filename.endsWith('~') || filename.startsWith('.')) return;
        // One save can fire several events; rebuild once, and never two builds at a time
        clearTimeout(rebuildTimer);
        rebuildTimer = setTimeout(() => {
          console.log(`\n🔄 Change detected: ${filename}`);
          rebuild = rebuild.then(async () => {
            for (const target of targets) await buildTarget(target, isDev);
          }).catch((err) => console.error('❌ Rebuild failed:', err.message));
        }, 150);
      });
    }

    // Keep process alive
    process.stdin.resume();
    console.log('\nPress Ctrl+C to stop watching.\n');
  }
}

main().catch((err) => {
  console.error('❌ Build failed:', err);
  process.exit(1);
});
