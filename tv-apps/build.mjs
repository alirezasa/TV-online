// Build the Smart-TV apps from tv-apps/shared/ (one UI for both):
//
//   tv-apps/dist/www/                         plain web build (preview in any browser)
//   tv-apps/android-tv/app/src/main/assets/www/  bundled into the Android TV APK
//   tv-apps/dist/tizen/                       Samsung Tizen web-app project (config.xml + www)
//   tv-apps/dist/MahvarehOnline-unsigned.wgt  zip of dist/tizen (sign it with Tizen Studio)
//
// The channel catalog is NOT duplicated in git: data.js, quality.json
// and hidden.json come from static/ (the single source of truth, see
// static/scripts/gen-data.mjs) and hls.min.js from web/. Run:
//   node tv-apps/build.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const shared = join(here, 'shared');
const dist = join(here, 'dist');
const www = join(dist, 'www');
const androidWww = join(here, 'android-tv', 'app', 'src', 'main', 'assets', 'www');
const tizenSrc = join(here, 'tizen');
const tizenOut = join(dist, 'tizen');

function firstExisting(...paths) {
  for (const p of paths) if (existsSync(p)) return p;
  return null;
}

const pkg = JSON.parse(readFileSync(join(here, 'version.json'), 'utf-8'));

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
cpSync(shared, www, { recursive: true });

const sharedFiles = [
  ['js/data.js', firstExisting(join(root, 'static', 'data.js'), join(root, 'web', 'data.js')), true],
  ['js/hls.min.js', firstExisting(join(root, 'static', 'hls.min.js'), join(root, 'web', 'hls.min.js')), true],
  ['quality.json', firstExisting(join(root, 'static', 'quality.json'), join(root, 'web', 'quality.json')), false],
  ['hidden.json', firstExisting(join(root, 'static', 'hidden.json'), join(root, 'web', 'hidden.json')), false],
];
for (const [dest, src, required] of sharedFiles) {
  if (!src) {
    if (required) throw new Error('missing source for ' + dest);
    console.warn('build: optional ' + dest + ' not found, skipped');
    continue;
  }
  copyFileSync(src, join(www, dest));
}
// Stamp the version into the page (shown in Settings on the web build).
const idx = join(www, 'index.html');
writeFileSync(idx, readFileSync(idx, 'utf-8').replace('<html lang="fa" dir="rtl">', `<html lang="fa" dir="rtl" data-version="${pkg.version}">`));
console.log('build: shared -> tv-apps/dist/www');

// Android TV: assets/www inside the Gradle project.
rmSync(androidWww, { recursive: true, force: true });
mkdirSync(androidWww, { recursive: true });
cpSync(www, androidWww, { recursive: true });
console.log('build: www -> android-tv/app/src/main/assets/www');

// Tizen: config.xml + icon + www at the widget root.
rmSync(tizenOut, { recursive: true, force: true });
mkdirSync(tizenOut, { recursive: true });
cpSync(www, tizenOut, { recursive: true });
// Samsung's device APIs (webapis.appcommon / productinfo) are served by
// the TV itself from $WEBAPIS — only the Tizen build references them.
const tIdx = join(tizenOut, 'index.html');
writeFileSync(tIdx, readFileSync(tIdx, 'utf-8').replace('<script src="js/hls.min.js"></script>', '<script src="$WEBAPIS/webapis/webapis.js"></script>\n  <script src="js/hls.min.js"></script>'));
const config = readFileSync(join(tizenSrc, 'config.xml'), 'utf-8').replace(/(<widget[^>]*\sversion=")[0-9.]+"/, `$1${pkg.version}"`);
writeFileSync(join(tizenOut, 'config.xml'), config);
copyFileSync(join(tizenSrc, 'icon.png'), join(tizenOut, 'icon.png'));
console.log('build: www -> tv-apps/dist/tizen (Tizen project root)');

try {
  const wgt = join(dist, 'MahvarehOnline-unsigned.wgt');
  rmSync(wgt, { force: true });
  execFileSync('zip', ['-qr', wgt, '.'], { cwd: tizenOut });
  console.log('build: tv-apps/dist/MahvarehOnline-unsigned.wgt (sign before installing)');
} catch (e) {
  console.warn('build: zip not available — skipped the .wgt archive');
}
