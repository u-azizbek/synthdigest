// Usage: npm run render -- posts/<name>
// Writes 01.jpg, 02.jpg ... (1080x1350) into posts/<name>/slides.
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { chromium } from 'playwright';
import { slideHtml } from './slides.js';

const dir = process.argv[2];
if (!dir) { console.error('Usage: npm run render -- posts/<name>'); process.exit(1); }

const post = JSON.parse(await readFile(path.join(dir, 'post.json'), 'utf8'));
if (post.slides.length < 2 || post.slides.length > 10) throw new Error('Instagram carousels made by software need 2 to 10 slides.');

const fontDir = path.join(path.dirname(createRequire(import.meta.url).resolve('@fontsource-variable/archivo/package.json')), 'files');
const face = async (file, range) => `@font-face{font-family:"Archivo Variable";font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${(await readFile(path.join(fontDir, file))).toString('base64')}) format("woff2");unicode-range:${range}}`;
const css = [
  await face('archivo-latin-ext-standard-normal.woff2', 'U+0100-02FF,U+1E00-1EFF,U+20A0-20AB'),
  await face('archivo-latin-standard-normal.woff2', 'U+0000-00FF,U+2000-206F,U+20AC,U+2122'),
  await readFile(new URL('./style.css', import.meta.url), 'utf8'),
].join('\n');

const out = path.join(dir, 'slides');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 } });
const problems = [];
for (let i = 0; i < post.slides.length; i++) {
  await page.setContent(slideHtml(post, i, css));
  await page.evaluate(() => document.fonts.ready);
  // Text that is too long must stop the post, not go out cut off.
  const bad = await page.evaluate(() => {
    const slide = document.querySelector('.slide');
    const limit = 1350 - 160;
    return [...slide.querySelectorAll('h1,h2,h3,p,.big,.when,.times div,.side,svg')].some(e => {
      const b = e.getBoundingClientRect();
      return b.bottom > limit || b.right > 992 || e.scrollWidth > e.clientWidth + 1 && !e.matches('svg') || (e.matches('svg') && b.height < 300);
    });
  });
  if (bad) problems.push(i + 1);
  await writeFile(path.join(out, `${String(i + 1).padStart(2, '0')}.jpg`), await page.screenshot({ type: 'jpeg', quality: 93 }));
}
await browser.close();
if (problems.length) { console.error(`Text does not fit on slide ${problems.join(', ')}. Shorten it.`); process.exit(1); }
console.log(`${post.slides.length} slides saved in ${out}`);
