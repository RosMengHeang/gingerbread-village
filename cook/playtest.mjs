import { createRequire } from 'node:module';
import { join } from 'node:path';
const require = createRequire(join(process.env.TEMP, 'gvtest', 'index.js'));
const puppeteer = require('puppeteer-core');
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !document.querySelector('#loader'), { timeout: 120000 });
const st = () => page.evaluate(() => window.__gv.state());
const hold = async (key, ms) => { await page.keyboard.down(key); await new Promise((r) => setTimeout(r, ms)); await page.keyboard.up(key); };
const log = (l, v) => console.log(l, JSON.stringify(v));
log('title', await st());
await page.keyboard.press('Enter');
await new Promise((r) => setTimeout(r, 500));
log('started', await st());
await hold('w', 4000);
log('after W 4s', await st());
await page.screenshot({ path: 'cook/stills/pt_walk.png' });
// Go to house 0's door: stand 2.5 out from the door facing it
const door = await page.evaluate(() => {
  const g = window.__gv; return null;
});
await page.evaluate(() => {
  // house 0 at angle 40deg, radius 19; door faces the center
  const a = 40 * Math.PI / 180, R = 19 - 2.8 - 2.5;
  window.__gv.teleport(Math.sin(a) * R, Math.cos(a) * R, a);
});
await new Promise((r) => setTimeout(r, 1500));
await hold('w', 5000);
await new Promise((r) => setTimeout(r, 1500));
log('after walking into door', await st());
await page.screenshot({ path: 'cook/stills/pt_inside.png' });
// walk forward toward the rug candy
await hold('w', 2500);
log('after walk in room', await st());
await page.evaluate(() => window.__gv.collectRoom());
log('after collecting', await st());
await new Promise((r) => setTimeout(r, 800));
await page.screenshot({ path: 'cook/stills/pt_collected.png' });
await hold('s', 9000);
await new Promise((r) => setTimeout(r, 1500));
log('after walking back out', await st());
await page.screenshot({ path: 'cook/stills/pt_outside.png' });
console.log('hint:', await page.evaluate(() => document.querySelector('#hint').textContent));
if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
await browser.close();
