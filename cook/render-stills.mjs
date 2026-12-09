// Renders the fixed shot presets to PNG stills.
// Usage: node cook/render-stills.mjs <outDir> [S01 S02 ...]   (dev server must run on :5173)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const require = createRequire(join(process.env.TEMP, 'gvtest', 'index.js'));
const puppeteer = require('puppeteer-core');

const [outDir, ...ids] = process.argv.slice(2);
const shots = ids.length ? ids : ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09'];
mkdirSync(outDir, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,720'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !document.querySelector('#loader'), { timeout: 120000 });
for (const id of shots) {
  await page.evaluate((s) => window.__gv.shot(s), id);
  // Let a few frames settle (software GL is slow)
  await page.evaluate(() => new Promise((r) => { let n = 0; const f = () => (++n > 6 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  await page.screenshot({ path: join(outDir, `${id}.png`) });
  console.log('rendered', id);
}
if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
await browser.close();
