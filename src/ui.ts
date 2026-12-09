import * as THREE from 'three';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const v = new THREE.Vector3();

const houseIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>`;
let hintText = '';

export const ui = {
  init(houses: number, candy: number, onStart: () => void, onMute: () => boolean) {
    $('#houses').innerHTML = Array.from({ length: houses }, () => `<span class="house">${houseIcon}</span>`).join('');
    $('#candy-total').textContent = `/ ${candy}`;
    $('#start').addEventListener('click', onStart);
    const mute = $('#mute');
    mute.addEventListener('click', () => {
      const m = onMute();
      mute.textContent = m ? '🔇' : '🔊';
      mute.setAttribute('aria-pressed', String(m));
    });
  },
  hideLoader() {
    const l = $('#loader');
    l.classList.add('done');
    setTimeout(() => l.remove(), 700);
  },
  showHud(on: boolean) {
    $('#hud').classList.toggle('hidden', !on);
    if (!on) this.hint('');
  },
  setCandy(n: number) {
    const el = $('#candy');
    if (el.textContent === String(n)) return;
    el.textContent = String(n);
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  },
  setHouses(lit: boolean[]) {
    document.querySelectorAll('#houses .house').forEach((h, i) => h.classList.toggle('built', lit[i]));
  },
  hint(text: string) {
    if (text === hintText) return;
    hintText = text;
    const el = $('#hint');
    el.textContent = text;
    el.classList.toggle('show', !!text);
  },
  popup(world: THREE.Vector3, camera: THREE.Camera, text: string, cls = '') {
    v.copy(world).project(camera);
    const el = document.createElement('div');
    el.className = `popup ${cls}`;
    el.textContent = text;
    el.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
    el.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  },
  fade(on: boolean) {
    $('#fade').classList.toggle('on', on);
  },
  hidePanel() {
    $('#overlay').classList.add('hidden');
  },
  pausePanel(onResume: () => void) {
    this.panel(`<h2>Paused</h2><p>The kettle is on. Come back when you are ready.</p><button class="btn" id="resume">Resume</button><p class="hint">Press Enter or Esc</p>`);
    $('#resume').addEventListener('click', onResume);
  },
  winPanel(candy: number, houses: number, seconds: number, onContinue: () => void) {
    const m = Math.floor(seconds / 60);
    const s = String(seconds % 60).padStart(2, '0');
    this.panel(`
      <h2>The whole village is lit</h2>
      <p>Every house has its candy back, and the string lights are on from roof to roof.</p>
      <div class="stats"><div><b>${candy}</b><span>Candy</span></div><div><b>${houses}</b><span>Houses</span></div><div><b>${m}:${s}</b><span>Time</span></div></div>
      <div class="btn-row">
        <button class="btn" id="again">Keep exploring</button>
        <a class="btn alt" href="./builder.html">Decorate your own house</a>
      </div>`);
    $('#again').addEventListener('click', onContinue);
  },
  panel(html: string) {
    $('#panel').innerHTML = html;
    $('#overlay').classList.remove('hidden');
  },
};
