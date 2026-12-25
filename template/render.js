// Usage: npm run render -- posts/<name> [slide numbers]
// Slides with a "scene" become looping 5-second MP4s, slides with a "photo" become JPEGs. All are 1080x1350.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';
import { layerHtml } from './slides.js';

const [dir, ...only] = process.argv.slice(2);
if (!dir) { console.error('Usage: npm run render -- posts/<name> [slide numbers]'); process.exit(1); }
const root = fileURLToPath(new URL('..', import.meta.url));
const FPS = 30, SECONDS = 5, SHIFT = 215, TEXT_TOP = 560;

const post = JSON.parse(await readFile(path.join(dir, 'post.json'), 'utf8'));
if (post.slides.length < 2 || post.slides.length > 10) throw new Error('Instagram carousels made by software need 2 to 10 slides.');
const out = path.join(dir, 'slides');
await mkdir(out, { recursive: true });

const ranges = { 'cyrillic-ext': 'U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F', cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', 'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB', latin: 'U+0000-00FF,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122' };
let css = '';
for (const [name, range] of Object.entries(ranges)) {
  const font = await readFile(path.join(root, `node_modules/@fontsource-variable/onest/files/onest-${name}-wght-normal.woff2`));
  css += `@font-face{font-family:"Onest Variable";font-weight:100 900;src:url(data:font/woff2;base64,${font.toString('base64')}) format("woff2");unicode-range:${range}}\n`;
}
css += await readFile(path.join(root, 'template/style.css'), 'utf8');

function ffmpeg(args) {
  const proc = spawn(process.env.FFMPEG_PATH || 'ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['pipe', 'inherit', 'inherit'] });
  proc.stdin.on('error', () => {}); // a failed encode is reported by its exit code
  const done = new Promise((ok, no) => { proc.on('error', no); proc.on('close', c => (c ? no(new Error(`ffmpeg stopped with code ${c}`)) : ok())); });
  done.catch(() => {});
  return { stdin: proc.stdin, done };
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function openScene(name) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  page.on('pageerror', e => console.error(String(e)));
  await page.route('http://scene.local/**', async route => {
    const file = new URL(route.request().url()).pathname;
    if (file !== '/') return route.fulfill({ contentType: 'text/javascript', body: await readFile(path.join(root, file)) });
    return route.fulfill({ contentType: 'text/html', body: `<canvas id="c"></canvas><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">import { start } from '/template/scenes.js'; start(document.getElementById('c'), ${JSON.stringify(name).replace(/</g, '\\u003c')}, ${SHIFT});</script>` });
  });
  await page.goto('http://scene.local/');
  await page.waitForFunction('window.frame', null, { timeout: 60000 });
  return page;
}

const problems = [];
for (let i = 0; i < post.slides.length; i++) {
  if (only.length && !only.includes(String(i + 1))) continue;
  const s = post.slides[i], name = path.join(out, String(i + 1).padStart(2, '0')), layer = `${name}.layer.png`;
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
  await page.setContent(layerHtml(post, i, css));
  await page.evaluate(() => document.fonts.ready);
  // Text that is too long must stop the post, not cover the picture or get cut off.
  const fits = await page.evaluate(top => {
    const w = document.querySelector('.words');
    return w.getBoundingClientRect().top >= top && [w, ...w.querySelectorAll('*')].every(e => e.closest('svg') || e.getBoundingClientRect().right <= 1009 && e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).display === 'inline');
  }, TEXT_TOP);
  if (!fits) problems.push(i + 1);
  await writeFile(layer, await page.screenshot({ omitBackground: true }));
  await page.close();

  if (s.scene) {
    const scene = await openScene(s.scene);
    const enc = ffmpeg(['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', layer, '-f', 'lavfi', '-t', String(SECONDS), '-i', 'anullsrc=r=44100:cl=stereo',
      '-filter_complex', '[0:v][1:v]overlay=format=auto,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]', '-map', '[v]', '-map', '2:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-t', String(SECONDS), '-movflags', '+faststart', `${name}.mp4`]);
    const total = process.env.PREVIEW ? 1 : FPS * SECONDS;
    for (let f = 0; f < total; f++) {
      const data = await scene.evaluate(t => window.frame(t), f / (FPS * SECONDS));
      const jpg = Buffer.from(data.split(',')[1], 'base64');
      if (!enc.stdin.write(jpg)) await Promise.race([new Promise(r => enc.stdin.once('drain', r)), enc.done]);
      if (f === 0) { const still = ffmpeg(['-f', 'mjpeg', '-i', '-', '-i', layer, '-filter_complex', 'overlay=format=auto', '-frames:v', '1', '-q:v', '2', `${name}.jpg`]); still.stdin.end(jpg); await still.done; }
    }
    enc.stdin.end(); await enc.done; await scene.close();
  } else if (s.photo) {
    const [x, y] = s.focus || [.5, .5];
    await ffmpeg(['-i', path.join(dir, s.photo), '-i', layer, '-filter_complex', `[0:v]scale=1080:900:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:900:(iw-1080)*${Number(x)}:(ih-900)*${Number(y)},pad=1080:1350:0:0:0x080c22[p];[p][1:v]overlay=format=auto`, '-frames:v', '1', '-q:v', '2', `${name}.jpg`]).done;
  } else throw new Error(`Slide ${i + 1} needs a "scene" or a "photo".`);
  console.log(`Slide ${i + 1} done`);
}
await browser.close();
if (problems.length) { console.error(`Text does not fit on slide ${problems.join(', ')}. Shorten it.`); process.exit(1); }
