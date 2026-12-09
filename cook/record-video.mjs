// Records a scripted playthrough frame by frame, then encodes an MP4.
// Usage: node cook/record-video.mjs   (dev server must run on :5173)
import { createRequire } from 'node:module';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const require = createRequire(join(process.env.TEMP, 'gvtest', 'index.js'));
const puppeteer = require('puppeteer-core');

const OUT = 'cook/video';
const FRAMES = join(OUT, 'frames');
rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });
const pathX = (z) => (z > 14 ? Math.sin((z - 14) * 0.055) * 5 : 0);

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:5173/', { waitUntil: 'load' });
await page.waitForFunction(() => !document.querySelector('#loader'), { timeout: 120000 });
await new Promise((r) => setTimeout(r, 800));
// CSS popups and fades run on wall time; slow them to match the stepped game time.
const cdp = await page.createCDPSession();
await cdp.send('Animation.enable');
await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.12 });
await page.evaluate(() => window.__gv.manual());

let n = 0;
let st;
const cap = async (count, until) => {
  for (let i = 0; i < count; i++) {
    st = await page.evaluate(() => (window.__gv.step(1), { ...window.__gv.state(), route: window.__gv.routeLeft() }));
    await page.screenshot({ path: join(FRAMES, `${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (until && until(st)) return;
  }
};

await page.evaluate(() => document.querySelector('#overlay').classList.add('hidden'));
await cap(80); // opening orbit over the village
await page.evaluate(() => window.__gv.start());
const [d0] = await page.evaluate(() => window.__gv.doors());
const [dx, dz] = d0.door;
const [fx, fz] = d0.facing;
await page.evaluate((pts) => window.__gv.go(pts), [
  [pathX(40), 40], [pathX(32), 32], [pathX(24), 24], [0, 18],
  [dx + fx * 2.5, dz + fz * 2.5], [dx - fx * 0.5, dz - fz * 0.5],
]);
await cap(500, (s) => s.mode === 'in');
console.log('entered at frame', n, JSON.stringify(st));
await cap(12, (s) => !s.busy);
await page.evaluate(() => window.__gv.go([[0.9, 1.2], [2.8, -3.3], [-1.3, -3.3], [-4.5, -0.3], [-1.2, 2.2]]));
await cap(700, (s) => s.candy >= 5 && s.route === 0);
console.log('collected at frame', n, JSON.stringify(st));
await cap(25);
await page.evaluate(() => window.__gv.go([[0, 3.6], [0, 5.5]]));
await cap(300, (s) => s.mode === 'out');
console.log('exited at frame', n, JSON.stringify(st));
await cap(12, (s) => !s.busy);
await page.evaluate((p) => window.__gv.go([p]), [dx + fx * 7, dz + fz * 7]);
await cap(45);
await page.evaluate(() => window.__gv.winNow());
await cap(200);
console.log('total frames', n);
if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
await browser.close();

const ff = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', '30', '-i', join(FRAMES, '%05d.jpg'),
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', join(OUT, 'gingerbread-village.mp4')], { encoding: 'utf8' });
console.log(ff.status === 0 ? 'wrote ' + join(OUT, 'gingerbread-village.mp4') : 'ffmpeg failed: ' + ff.stderr);
