// Fast deterministic renderer: Chrome CDP JPEG pipe -> ffmpeg H.264 yuv420p CRF 16 bt709.
//   node scripts/render.mjs --sheet [--fmt 9x16] [--step 4]
//   node scripts/render.mjs [--fmt 9x16]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('playwright-core');
const FFMPEG = require('ffmpeg-static') || 'ffmpeg';

const CHROME = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find((p) => fs.existsSync(p));
if (!CHROME) throw new Error('No system Chrome/Edge found');

const argv = process.argv.slice(2);
const opt = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  return i < 0 ? d : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true);
};
const has = (k) => argv.includes(`--${k}`);

const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'timeline.json'), 'utf8'));
const SIZES = { '16x9': [1920, 1080], '1x1': [1080, 1080], '9x16': [1080, 1920] };
const FORMATS = has('all') ? TL.formats : [opt('fmt', TL.formats[0])];
const AUDIO = path.resolve(ROOT, opt('audio', 'audio/mix.wav'));
const hasAudio = fs.existsSync(AUDIO);
const mkdir = (d) => fs.mkdirSync(d, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav',
};
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--force-color-profile=srgb', '--disable-lcd-text', '--font-render-hinting=none', '--disable-gpu-vsync', '--no-sandbox'],
});

const writeChunk = async (s, buf) => { if (!s.write(buf)) await new Promise((r) => s.once('drain', r)); };

for (const fmt of FORMATS) {
  const [W, H] = SIZES[fmt];
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
  page.on('pageerror', (e) => { console.error('[pageerror]', e.message); process.exitCode = 1; });
  await page.goto(`http://127.0.0.1:${server.address().port}/film/index.html?fmt=${fmt}`);
  await page.waitForFunction(() => window.READY, null, { timeout: 60000 });
  await page.evaluate(() => window.READY);
  const cdp = await page.context().newCDPSession(page);
  const { DUR, FPS, PERIOD } = await page.evaluate(() => ({
    DUR: window.DURATION,
    FPS: window.FPS,
    PERIOD: (window.BEATS && window.BEATS.beat) || 0.5,
  }));
  const grabJpeg = async (t, q = 94) => {
    await page.evaluate((tv) => window.seek(tv), t);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: q });
    return Buffer.from(data, 'base64');
  };

  const t0 = Date.now();
  if (has('sheet')) {
    const stepBeats = +opt('step', 4);
    const phase = +opt('phase', 0.4);
    const times = [];
    for (let b = 0; b * PERIOD < DUR - 0.1; b += stepBeats) {
      times.push(Math.min(DUR - 1 / FPS, (b + phase) * PERIOD));
    }
    const dir = path.join(ROOT, 'review/sheets', fmt); mkdir(dir);
    for (const f of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, f));
    for (let i = 0; i < times.length; i++) {
      fs.writeFileSync(path.join(dir, `b${String(i).padStart(3, '0')}.jpg`), await grabJpeg(times[i], 88));
    }
    const cols = 6;
    const rows = Math.ceil(times.length / cols);
    const tw = 270;
    const th = Math.round(tw * H / W / 2) * 2;
    const out = path.join(ROOT, `review/sheets/sheet_${fmt}.jpg`);
    const r = spawnSync(FFMPEG, [
      '-y', '-loglevel', 'error', '-framerate', '1',
      '-i', path.join(dir, 'b%03d.jpg'),
      '-vf', `scale=${tw}:${th}:flags=lanczos,tile=${cols}x${rows}:padding=8:color=0x16181d`,
      '-frames:v', '1', '-q:v', '3', out,
    ], { stdio: 'inherit' });
    if (r.status) throw new Error('sheet ffmpeg failed');
    console.log(`wrote ${path.relative(ROOT, out)} (${times.length} samples, ${cols}x${rows}) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } else {
    const fps = +opt('fps', FPS);
    const outName = opt('out', `${fmt}.mp4`);
    const out = path.join(ROOT, 'renders', outName);
    mkdir(path.dirname(out));
    const args = [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', '-',
      ...(hasAudio ? ['-i', AUDIO] : []),
      '-c:v', 'libx264', '-preset', 'medium', '-crf', String(opt('crf', 17)),
      '-pix_fmt', 'yuv420p', '-profile:v', 'high',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
      ...(hasAudio ? ['-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k', '-shortest'] : []),
      '-movflags', '+faststart', out,
    ];
    const p = spawn(FFMPEG, args, { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, bad) => p.on('close', (c) => (c ? bad(new Error(`ffmpeg exit ${c}`)) : ok())));
    const N = Math.round(DUR * fps);
    for (let i = 0; i < N; i++) {
      await writeChunk(p.stdin, await grabJpeg(i / fps, 92));
      if (i % 90 === 0 || i === N - 1) process.stdout.write(`\r${fmt} frame ${i + 1}/${N}  ${((Date.now() - t0) / 1000).toFixed(0)}s   `);
    }
    p.stdin.end();
    await done;
    console.log(`\nwrote ${path.relative(ROOT, out)} (${N} frames @ ${fps} fps${hasAudio ? ' + audio/mix.wav' : ''}) in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await page.close();
}

await browser.close();
server.close();
