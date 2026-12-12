// TV UI smoke test — drives the built app (tv-apps/dist/www) in Chromium
// at 1920x1080 with the remote's keys only. All network traffic is
// mocked (playlists, logos, EPG, streams) so it is deterministic and
// works offline / in CI.
//
//   node tv-apps/build.mjs && node tv-apps/tests/ui-smoke.mjs [--shots <dir>]
//
// With ffmpeg on the PATH a short VP9 HLS stream is generated so the
// player reaches "playing"; without it the error card path is tested.
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = require(join(process.cwd(), 'node_modules', 'playwright'))); }

const here = dirname(fileURLToPath(import.meta.url));
const WWW = join(here, '..', 'dist', 'www');
const shotsIdx = process.argv.indexOf('--shots');
const SHOTS = shotsIdx > 0 ? process.argv[shotsIdx + 1] : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('ok   ' + name); }
  else { failed++; console.log('FAIL ' + name + (extra ? ' — ' + extra : '')); }
}

// ---------- fixtures ----------
const PALETTE = ['#e53935', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa', '#00897b', '#3949ab', '#f4511e', '#6d4c41', '#c0ca33'];
function logoSvg(text, i) {
  const c = PALETTE[i % PALETTE.length];
  const t = String(text).slice(0, 14).replace(/[<&>]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><rect x="40" y="30" width="240" height="120" rx="26" fill="${c}"/><text x="160" y="108" font-family="Vazirmatn,Arial" font-size="${t.length > 7 ? 30 : 44}" font-weight="800" text-anchor="middle" fill="#fff">${t}</text></svg>`;
}
const IRAN = [
  ['شبکه 1', 'سراسری', 'IRIB1.ir', 'IRIB 1'], ['شبکه 2', 'سراسری', 'IRIB2.ir', 'IRIB 2'], ['شبکه 3', 'سراسری', 'IRIB3.ir', 'IRIB 3'],
  ['شبکه 4', 'سراسری', 'IRIB4.ir', 'IRIB 4'], ['شبکه خبر', 'سراسری', 'IRINN.ir', 'IRINN'], ['شبکه ورزش', 'سراسری', 'VarzeshTV.ir', 'Varzesh'],
  ['شبکه نسیم', 'سراسری', 'Nasim.ir', 'Nasim'], ['شبکه افق', 'سراسری', 'OfoghTV.ir', 'Ofogh'], ['شبکه تهران', 'سراسری', 'TehranTV.ir', 'Tehran'],
  ['شبکه نمایش', 'سراسری', 'NamayeshTV.ir', 'Namayesh'], ['شبکه مستند', 'سراسری', 'IRIBMostanad.ir', 'Mostanad'], ['شبکه پویا', 'سراسری', 'PooyaTV.ir', 'Pooya'],
  ['ایران اینترنشنال (1080p)', 'اخبار فارسی', '', 'IranIntl'], ['بی‌بی‌سی فارسی', 'اخبار فارسی', '', 'BBC فارسی'], ['صدای آمریکا', 'اخبار فارسی', '', 'VOA'],
  ['یورونیوز فارسی', 'اخبار فارسی', '', 'euronews'], ['من و تو (720p)', 'شبکه‌های فارسی', '', 'Manoto'], ['جم تی وی', 'شبکه‌های فارسی', '', 'GEM TV'],
  ['پرشیانا فیلم', 'پرشیانا', '', 'Persiana'], ['پرشیانا موزیک', 'پرشیانا', '', 'P Music'], ['پرشیانا کامدی', 'پرشیانا', '', 'Comedy'],
  ['پرشیانا اسپورت', 'پرشیانا', '', 'P Sport'], ['آی فیلم', 'فیلم و موسیقی', '', 'iFilm'], ['شبکه سلامت', 'سراسری', 'SalamatTV.ir', 'Salamat'],
  ['شبکه آموزش', 'سراسری', 'AmouzeshTV.ir', 'Amouzesh'], ['تلویزیون اصفهان', 'استانی', '', 'اصفهان'], ['تلویزیون فارس', 'استانی', '', 'فارس'],
  ['تلویزیون خراسان', 'استانی', '', 'خراسان'], ['تلویزیون آذربایجان', 'استانی', '', 'تبریز'], ['تلویزیون گیلان', 'استانی', '', 'گیلان'],
  ['منوتو پلاس', 'شبکه‌های فارسی', '', ''], ['تپش', 'شبکه‌های فارسی', '', ''], ['پی ام سی', 'فیلم و موسیقی', '', 'PMC'],
  ['رادیو جوان TV', 'فیلم و موسیقی', '', ''], ['شبکه امید', 'سراسری', 'IRIBOmid.ir', 'Omid'], ['تلویزیون کرمان', 'استانی', '', 'کرمان'],
];
const WORLD = ['BBC World News', 'CNN International', 'Al Jazeera English', 'France 24', 'DW English', 'Euronews', 'Sky News', 'Bloomberg TV', 'NHK World', 'TRT World', 'CGTN', 'ABC News Live', 'CBS News', 'NBC News Now', 'RT News', 'i24 News', 'Africanews', 'WION', 'NDTV 24x7', 'Arirang'];
let STREAM_OK = false;
function m3u(rows) {
  let out = '#EXTM3U\n';
  rows.forEach((r, i) => {
    const logo = r.logo === '' ? '' : ` tvg-logo="https://logos.test/${i}/${encodeURIComponent(r.logo || r.name)}.svg"`;
    out += `#EXTINF:-1 tvg-id="${r.tvg || ''}"${logo} group-title="${r.group || ''}",${r.name}\n${r.url}\n`;
  });
  return out;
}
function iranM3u() {
  return m3u(IRAN.map(([name, group, tvg, logo], i) => ({
    name, group, tvg, logo,
    url: i === 5 ? 'https://stream.test/broken/live.m3u8' : `https://stream.test/live/${i}/index.m3u8`,
  })));
}
function radioM3u() {
  const names = ['رادیو جوان', 'رادیو پیام', 'رادیو فرهنگ', 'رادیو آوا', 'رادیو ورزش', 'رادیو تهران', 'رادیو جوان ۲', 'رادیو گفتگو', 'رادیو نمایش', 'رادیو قرآن', 'رادیو معارف', 'رادیو اقتصاد'];
  return m3u(names.map((n, i) => ({ name: n, group: 'رادیو', logo: n.replace('رادیو ', ''), url: `https://stream.test/live/r${i}/index.m3u8` })));
}
function genericM3u(key) {
  const base = /categories\/news/.test(key) ? WORLD : WORLD.map((w) => w.replace(/News|World|International|English|Live|Now/g, '').trim() + ' ' + key.toUpperCase().slice(-6, -4));
  return m3u(base.map((n, i) => ({ name: n + (i % 3 === 0 ? ' (1080p)' : i % 3 === 1 ? ' (720p)' : ''), group: 'General', logo: n.split(' ')[0], url: `https://stream.test/live/w${i}/index.m3u8` })));
}
function epgXml() {
  const now = Date.now();
  const fmt = (t) => new Date(t).toISOString().replace(/[-:T]/g, '').slice(0, 14) + ' +0000';
  const titles = ['اخبار سراسری ۲۰:۳۰', 'سریال پایتخت', 'فوتبال برتر', 'مستند حیات وحش', 'خندوانه', 'نود', 'کودک و نوجوان', 'فیلم سینمایی'];
  let x = '<?xml version="1.0" encoding="UTF-8"?><tv>';
  IRAN.filter((r) => r[2]).forEach(([n, g, id], k) => {
    x += `<channel id="${id}"><display-name>${n}</display-name></channel>`;
    for (let j = -1; j < 4; j++) {
      const s = now - 25 * 60000 + j * 50 * 60000 + k * 3 * 60000;
      x += `<programme start="${fmt(s)}" stop="${fmt(s + 50 * 60000)}" channel="${id}"><title>${titles[(k + j + 8) % titles.length]}</title></programme>`;
    }
  });
  return x + '</tv>';
}

// Test HLS (VP9 + Opus in fMP4: plays in open-source Chromium).
let hlsDir = null;
try {
  execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  hlsDir = join(tmpdir(), 'tv-smoke-hls');
  if (!existsSync(join(hlsDir, 'index.m3u8'))) {
    mkdirSync(hlsDir, { recursive: true });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=25',
      '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000',
      '-t', '24', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '1M', '-g', '50',
      '-c:a', 'libopus', '-b:a', '64k',
      '-f', 'hls', '-hls_time', '4', '-hls_playlist_type', 'vod', '-hls_segment_type', 'fmp4',
      join(hlsDir, 'index.m3u8')], { stdio: 'inherit' });
  }
  STREAM_OK = existsSync(join(hlsDir, 'index.m3u8'));
} catch (e) { hlsDir = null; STREAM_OK = false; }
console.log('test stream: ' + (STREAM_OK ? 'ffmpeg VP9 HLS' : 'none (error-path only)'));

// ---------- server for dist/www ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = join(WWW, p === '/' ? 'index.html' : p);
  if (!f.startsWith(WWW) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: 'fa-IR' });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(m.text()); });

await page.route('**/*', async (route) => {
  const url = route.request().url();
  const cors = { 'Access-Control-Allow-Origin': '*' };
  if (url.startsWith(BASE)) return route.continue();
  if (url.includes('fonts.g')) return route.abort();
  if (url.includes('workers.dev')) return route.fulfill({ status: 204, headers: cors, body: '' });
  if (url.startsWith('https://logos.test/')) {
    const parts = url.split('/');
    return route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'image/svg+xml' }, body: logoSvg(decodeURIComponent(parts[4].replace(/\.svg$/, '')), +parts[3]) });
  }
  if (url.endsWith('.xml')) return route.fulfill({ status: 200, headers: cors, body: epgXml() });
  if (url.startsWith('https://stream.test/')) {
    if (!STREAM_OK || url.includes('/broken/')) return route.fulfill({ status: 404, headers: cors, body: 'nope' });
    const name = url.split('/').pop().split('?')[0];
    const f = join(hlsDir, name);
    if (!existsSync(f)) return route.fulfill({ status: 404, headers: cors, body: '' });
    const ct = name.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp4';
    return route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': ct }, body: readFileSync(f) });
  }
  if (/\.m3u8?(\?|$)/.test(url)) {
    let body = '#EXTM3U\n';
    if (url.includes('persiana-tv-epg') && url.endsWith('final.m3u')) body = iranM3u();
    else if (url.endsWith('/radio.m3u')) body = radioM3u();
    else if (url.includes('iptv-org.github.io')) body = genericM3u(url);
    return route.fulfill({ status: 200, headers: { ...cors, 'Content-Type': 'audio/x-mpegurl' }, body });
  }
  return route.fulfill({ status: 404, headers: cors, body: '' });
});

const key = async (k, n = 1, wait = 260) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await page.waitForTimeout(wait); } };
const shot = async (name) => { if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: join(SHOTS, name + '.png') }); } };
const focused = () => page.evaluate(() => { const c = window.__tv.Nav.cur; return c ? { cls: c.className, text: (c.textContent || '').trim().slice(0, 60), sec: (c.closest('[data-sec]') || { getAttribute: () => '' }).getAttribute('data-sec') } : null; });

await page.goto(BASE + 'index.html');
await page.waitForFunction(() => document.getElementById('splash').hidden === true, null, { timeout: 20000 });
await page.waitForTimeout(800);

// --- Home ---
const railCount = await page.locator('#homeRails .rail-row').count();
check('home renders rails', railCount >= 5, 'rails=' + railCount);
const iranCards = await page.locator('#homeRails [data-sec="rail-fas"] .card.f').count();
check('Iran rail has channel cards', iranCards >= 10, 'cards=' + iranCards);
let f = await focused();
check('initial focus is a card in the Iran rail', f && f.sec === 'rail-fas', JSON.stringify(f));
const heroTitle = await page.locator('#heroTitle').textContent();
check('hero shows the focused channel', heroTitle && heroTitle.length > 1, heroTitle);
await shot('01-home');

await key('ArrowLeft', 3);
f = await focused();
check('ArrowLeft (RTL) moves along the rail', f && f.sec === 'rail-fas');
await page.waitForTimeout(500);
const hero2 = await page.locator('#heroTitle').textContent();
check('hero follows focus', hero2 !== heroTitle, hero2);
await shot('02-home-focus');
await key('ArrowDown', 2);
f = await focused();
check('ArrowDown moves to another rail', f && f.sec !== 'rail-fas', JSON.stringify(f));
await shot('03-home-rails');
await key('ArrowUp', 2);

// --- Player --- (a fixture channel served by the test stream)
await page.evaluate(() => {
  const c = Array.from(document.querySelectorAll('#homeRails [data-sec="rail-fas"] .card[data-cid]')).find((x) => x.getAttribute('data-cid').includes('stream.test/live/'));
  window.__tv.Nav.focus(c);
});
await key('Enter', 1, 400);
check('Enter opens the player', await page.locator('#player').isVisible());
if (STREAM_OK) {
  await page.waitForFunction(() => { const v = document.getElementById('video'); return v.readyState >= 3 && !v.paused; }, null, { timeout: 20000 }).catch(() => {});
  const playing = await page.evaluate(() => { const v = document.getElementById('video'); return v.readyState >= 3 && !v.paused; });
  check('test stream plays', playing);
}
if (STREAM_OK) {
  await page.waitForTimeout(800);
  await shot('04-player-osd');
  await key('ArrowLeft', 2);
  f = await focused();
  check('OSD buttons take focus', f && f.cls.includes('ctrl'), JSON.stringify(f));
  await key('Escape', 1, 500); // hide OSD
  check('Back hides the OSD', !(await page.locator('#player.osd-on').count()));
  await key('ArrowRight', 1, 500);
  check('Left/Right opens the channel list', await page.locator('#zapList.on').count() === 1);
  await key('ArrowDown', 2);
  await shot('05-player-channel-list');
  await key('Escape', 1, 400);
  await key('ArrowUp', 1, 1200); // zap to next channel
  const zapName = await page.locator('#osdName').textContent();
  check('ArrowUp zaps to another channel', zapName && zapName.length > 0, zapName);
  await key('Escape', 1, 300);
  if (await page.locator('#player.osd-on').count()) await key('Escape', 1, 300);
  if (await page.locator('#player').isVisible()) await key('Escape', 1, 500);
} else {
  // No test stream: the fixture 404s and the error card must appear.
  await page.waitForSelector('#errCard:not([hidden])', { timeout: 40000 }).catch(() => {});
  check('unplayable stream shows the error card', await page.locator('#errCard').isVisible());
  await key('Escape', 1, 500);
}
check('Back closes the player', !(await page.locator('#player').isVisible()));
f = await focused();
check('focus returns to the grid after the player', f && f.cls.includes('card'), JSON.stringify(f));

// Error card: play the broken channel (index 5 = شبکه ورزش) via the API.
await page.evaluate(() => {
  const all = Array.from(document.querySelectorAll('#homeRails .card[data-cid]'));
  const c = all.find((x) => x.getAttribute('data-cid').includes('/broken/'));
  if (c) { window.__tv.Nav.focus(c); c._activate(); }
});
await page.waitForSelector('#errCard:not([hidden])', { timeout: 40000 }).catch(() => {});
check('broken stream shows the error card', await page.locator('#errCard').isVisible());
await shot('06-player-error');
await key('Escape', 1, 500);

// --- Rail → Countries ---
for (let i = 0; i < 40; i++) { f = await focused(); if (f && f.sec === 'nav') break; await key('ArrowRight', 1, 90); }
f = await focused();
check('rail reachable with ArrowRight (RTL)', f && f.sec === 'nav', JSON.stringify(f));
check('rail expands when focused', await page.locator('#rail.open').count() === 1);
await shot('07-rail-open');
await key('ArrowDown', 1); await key('ArrowDown', 1); // countries
await key('Enter', 1, 600);
check('countries view shown', await page.locator('#view-countries.shown').count() === 1);
const cc = await page.locator('#countriesGrid .card').count();
check('countries grid lists feeds', cc > 100, 'count=' + cc);
await key('ArrowDown', 1);
await shot('08-countries');
await key('Enter', 1, 1200);
check('country opens the browse grid', await page.locator('#view-browse.shown').count() === 1);
await shot('09-browse-country');
await key('Escape', 1, 600);
check('Back returns to countries', await page.locator('#view-countries.shown').count() === 1);

// --- Live (Iran) browse with filters ---
await key('Escape', 1, 300);
await key('ArrowUp', 1); // live
await key('Enter', 1, 1000);
check('Iranian channels view', await page.locator('#view-browse.shown').count() === 1);
const chips = await page.locator('#browseFilters .chip').count();
check('group filter chips', chips >= 3, 'chips=' + chips);
await key('ArrowDown', 3);
await shot('10-browse-iran');
await key('ArrowUp', 6);
f = await focused();
check('Up from the grid reaches the filter chips', f && f.cls.includes('chip'), JSON.stringify(f));
await key('ArrowLeft', 1); await key('Enter', 1, 500);
const sub = await page.locator('#browseSub').textContent();
check('chip filters the grid', /·/.test(sub), sub);

// --- Search ---
await page.evaluate(() => window.__tv.Nav.focus(document.querySelector('.rail-item:nth-child(6)')));
await key('Enter', 1, 500);
check('search view shown', await page.locator('#view-search.shown').count() === 1);
await key('Enter', 1, 150); // on-screen key «ا»
check('on-screen keyboard types', (await page.locator('#searchQ').textContent()).startsWith('ا'));
await page.evaluate(() => { window.__tv.handle('Backspace'); 'شبکه'.split('').forEach((ch) => window.__tv.handle('Char', ch)); });
await page.waitForTimeout(2500);
const q = await page.locator('#searchQ').textContent();
check('typing fills the query', q.includes('شبکه'), q);
const results = await page.locator('#searchGrid .card').count();
check('search finds channels', results > 3, 'results=' + results);
await shot('11-search');

// --- Settings + language ---
await key('Escape', 1, 200); // query → cleared
await page.evaluate(() => window.__tv.Nav.focus(document.querySelector('.rail-item:nth-child(7)')));
await key('Enter', 1, 600);
check('settings view shown', await page.locator('#view-settings.shown').count() === 1);
await shot('12-settings');
await key('Enter', 1, 400); // language dialog
check('language dialog opens', await page.locator('#dialogWrap:not([hidden])').count() === 1);
await key('ArrowDown', 1); await key('ArrowDown', 1); // en is 2nd: from fa(checked) down 1
await key('ArrowUp', 1);
await key('Enter', 1, 800);
check('English switches to LTR', await page.evaluate(() => document.documentElement.dir) === 'ltr');
await page.evaluate(() => window.__tv.Nav.focus(document.querySelector('.rail-item:nth-child(1)')));
await key('Enter', 1, 1200);
await shot('13-home-english');
// back to Persian for the exit test
await page.evaluate(() => { localStorage.setItem('msat_lang', 'fa'); });

// --- Exit dialog ---
await page.evaluate(() => window.__tv.Nav.focus(document.querySelector('.rail-item:nth-child(1)')));
await key('Escape', 1, 500);
check('Back on Home rail asks to exit', await page.locator('#dialogWrap:not([hidden])').count() === 1);
await shot('14-exit-dialog');
await key('Escape', 1, 300);
check('Back closes the dialog', await page.locator('#dialogWrap[hidden]').count() === 1);

check('no page errors', errors.length === 0, errors.slice(0, 5).join(' | '));

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
