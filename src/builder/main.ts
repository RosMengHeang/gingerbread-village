import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-600.css';
import './builder.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createWorld } from '../world';
import { makeHouse } from '../houses';
import { M, gingerMaterial } from '../materials';
import { COMPONENTS, SWATCHES, byId, renderThumbnails, type CompDef } from './components';

type Vec = [number, number, number];
interface Deco { id: number; type: string; color: number; pos: Vec; normal: Vec; spin: number; scale: number }
interface Design { roof: string; walls: string; snow: boolean; glow: boolean; shape?: string; decos: Deco[] }

const STORAGE = 'gingerbread-workshop-v1';
const ROOFS = ['#e63946', '#f15bb5', '#9b5de5', '#00a6e6', '#2a9d8f', '#3fa34d', '#f4a261', '#ffffff', '#5a2d0c'];
const WALLS: Record<string, { name: string; color: number }> = {
  light: { name: 'Golden', color: 0xd39150 },
  classic: { name: 'Classic', color: 0xb8692f },
  dark: { name: 'Dark', color: 0x7a3f1d },
};
const wallMats = Object.fromEntries(Object.entries(WALLS).map(([k, v]) => [k, gingerMaterial(v.color)]));
const SHAPES: Record<string, { w: number; d: number; h: number }> = {
  cozy: { w: 3.6, d: 3, h: 2.6 },
  tall: { w: 3, d: 2.8, h: 3.5 },
  wide: { w: 4.6, d: 3, h: 2.3 },
  tiny: { w: 2.7, d: 2.5, h: 2.2 },
};
const houseDims = () => SHAPES[design.shape ?? 'cozy'] ?? SHAPES.cozy;
const PLATE_TOP = 0.2;
const UP = new THREE.Vector3(0, 1, 0);
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

// ---------- Renderer & scene ----------
const canvas = $<HTMLCanvasElement>('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1d2257, 0.016);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
camera.position.set(6.5, 4.6, 9);
const world = createWorld(scene);
const warm = new THREE.DirectionalLight(0xffd9a8, 1.1);
warm.position.set(6, 6, 10);
scene.add(warm);

const plate = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.5, PLATE_TOP, 64), M.cookie);
plate.position.y = PLATE_TOP / 2;
plate.receiveShadow = true;
plate.castShadow = true;
scene.add(plate);
const rim = new THREE.Mesh(new THREE.TorusGeometry(4.32, 0.07, 8, 96), M.icing);
rim.rotation.x = Math.PI / 2;
rim.position.y = PLATE_TOP;
scene.add(rim);

const decoRoot = new THREE.Group();
scene.add(decoRoot);
const selBox = new THREE.BoxHelper(new THREE.Object3D(), 0xffd23f);
(selBox.material as THREE.LineBasicMaterial).depthTest = false;
selBox.renderOrder = 10;
selBox.visible = false;
scene.add(selBox);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.45, 0.85));
composer.addPass(new OutputPass());

// ---------- Design state, history and autosave ----------
const blank = (): Design => ({ roof: '#e63946', walls: 'classic', snow: true, glow: true, decos: [] });
function load(): Design {
  try {
    const raw = localStorage.getItem(STORAGE);
    if (raw) {
      const d = JSON.parse(raw) as Design;
      d.decos = (d.decos ?? []).filter((x) => byId[x.type]);
      return { ...blank(), ...d };
    }
  } catch {
    /* corrupt save: start fresh */
  }
  return blank();
}
let design = load();
let nextId = design.decos.reduce((m, d) => Math.max(m, d.id), 0) + 1;
let history = [JSON.stringify(design)];
let hIndex = 0;

function save(s: string) {
  try {
    localStorage.setItem(STORAGE, s);
  } catch {
    /* storage full or blocked; the design still works for this session */
  }
}
function commit() {
  const s = JSON.stringify(design);
  if (history[hIndex] === s) return;
  history = history.slice(0, hIndex + 1);
  history.push(s);
  if (history.length > 120) history.shift();
  hIndex = history.length - 1;
  save(s);
  syncChrome();
}
function restore(i: number) {
  hIndex = i;
  design = JSON.parse(history[i]);
  save(history[i]);
  buildHouse();
  syncDecos();
  syncChrome();
}

// ---------- House ----------
let house: ReturnType<typeof makeHouse> | null = null;
let houseKey = '';
function buildHouse() {
  const key = `${design.roof}|${design.walls}|${design.snow}|${design.shape}`;
  if (key !== houseKey) {
    if (house) {
      scene.remove(house.group);
      house.group.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    }
    house = makeHouse({ ...houseDims(), roof: design.roof, seed: 3, plain: true, snow: design.snow, wall: wallMats[design.walls] ?? M.ginger });
    house.group.position.y = PLATE_TOP;
    scene.add(house.group);
    houseKey = key;
    // Aim at the middle of the house so tall shapes keep their roof in view.
    controls.target.y = PLATE_TOP + houseDims().h * 0.75;
  }
  house!.light.intensity = design.glow ? 7 : 0;
  M.window.emissiveIntensity = design.glow ? 2.4 : 0.1;
}

// ---------- Decorations ----------
const objects = new Map<number, THREE.Object3D>();
const tmpQ = new THREE.Quaternion();
const spinQ = new THREE.Quaternion();

function place(o: THREE.Object3D, d: Deco) {
  const def = byId[d.type];
  const n = new THREE.Vector3(...d.normal);
  o.position.set(...d.pos);
  if (def.mount === 'surface') {
    tmpQ.setFromUnitVectors(UP, n);
    spinQ.setFromAxisAngle(UP, d.spin);
    o.quaternion.copy(tmpQ).multiply(spinQ);
  } else {
    const facing = Math.hypot(n.x, n.z) > 0.3 ? Math.atan2(n.x, n.z) : 0;
    o.rotation.set(0, facing + d.spin, 0);
  }
  o.scale.setScalar(d.scale);
}

function makeObject(d: Deco) {
  const o = byId[d.type].make(d.color);
  o.traverse((c) => {
    if (c instanceof THREE.Mesh) c.castShadow = c.receiveShadow = true;
  });
  o.userData.id = d.id;
  place(o, d);
  return o;
}

function syncDecos() {
  for (const o of objects.values()) decoRoot.remove(o);
  objects.clear();
  for (const d of design.decos) {
    const o = makeObject(d);
    decoRoot.add(o);
    objects.set(d.id, o);
  }
  select(selected !== null && objects.has(selected) ? selected : null);
}

function refreshDeco(d: Deco) {
  const old = objects.get(d.id);
  if (old) decoRoot.remove(old);
  const o = makeObject(d);
  decoRoot.add(o);
  objects.set(d.id, o);
  if (selected === d.id) selBox.setFromObject(o);
}

// ---------- Placement ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const groundPlane = new THREE.Plane(UP, 0);
const down = new THREE.Raycaster();

function setRay(x: number, y: number) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}

function surfaceHit(r: THREE.Raycaster) {
  const hit = r.intersectObjects([house!.group, plate], true).find((h) => h.face);
  if (hit) return { pos: hit.point.clone(), normal: hit.face!.normal.clone().transformDirection(hit.object.matrixWorld) };
  const p = new THREE.Vector3();
  if (r.ray.intersectPlane(groundPlane, p) && p.length() < 12) return { pos: p, normal: UP.clone() };
  return null;
}

function floorAt(p: THREE.Vector3) {
  down.set(new THREE.Vector3(p.x, 10, p.z), new THREE.Vector3(0, -1, 0));
  return down.intersectObject(plate, false)[0]?.point.y ?? 0;
}

const insideHouse = (p: THREE.Vector3, m: number) => Math.abs(p.x) < houseDims().w / 2 + m && Math.abs(p.z) < houseDims().d / 2 + m;

/** Upright parts dropped on a wall or roof stand on the ground in front of it instead of floating. */
function resolve(def: CompDef, hit: { pos: THREE.Vector3; normal: THREE.Vector3 }) {
  if (def.mount === 'surface' || hit.normal.y > 0.8) return hit;
  const n = hit.normal.clone().setY(0);
  if (n.lengthSq() < 1e-4) n.set(0, 0, 1);
  n.normalize();
  const p = hit.pos.clone().addScaledVector(n, 0.2);
  for (let i = 0; i < 60 && insideHouse(p, 0.22); i++) p.addScaledVector(n, 0.08);
  p.y = floorAt(p);
  return { pos: p, normal: n };
}

// ---------- Selection & inspector ----------
let selected: number | null = null;
const findDeco = (id: number | null) => design.decos.find((d) => d.id === id);

function select(id: number | null) {
  selected = id;
  const o = id !== null ? objects.get(id) : undefined;
  selBox.visible = !!o;
  if (o) selBox.setFromObject(o);
  const d = findDeco(id);
  $('#inspector').classList.toggle('hidden', !d);
  if (!d) return;
  const def = byId[d.type];
  $<HTMLImageElement>('#insp-thumb').src = def.thumb ?? '';
  $('#insp-name').textContent = def.name;
  $('#insp-color-row').classList.toggle('hidden', !def.colorable);
  $('#insp-colors').innerHTML = SWATCHES.map(
    (c) => `<button class="swatch${c === d.color ? ' on' : ''}" data-color="${c}" style="--c:#${c.toString(16).padStart(6, '0')}" aria-label="Color"></button>`,
  ).join('');
  $<HTMLInputElement>('#insp-size').value = String(d.scale);
  $<HTMLInputElement>('#insp-spin').value = String(Math.round(THREE.MathUtils.radToDeg(d.spin) + 360) % 360);
}

function removeSelected() {
  if (selected === null) return;
  design.decos = design.decos.filter((d) => d.id !== selected);
  const o = objects.get(selected);
  if (o) decoRoot.remove(o);
  objects.delete(selected);
  select(null);
  commit();
}

function duplicateSelected() {
  const d = findDeco(selected);
  if (!d) return;
  const n = new THREE.Vector3(...d.normal);
  const tangent = new THREE.Vector3().crossVectors(n, Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
  const start = new THREE.Vector3(...d.pos).addScaledVector(tangent, 0.35 * d.scale).addScaledVector(n, 0.6);
  const hit = surfaceHit(new THREE.Raycaster(start, n.clone().negate()));
  const def = byId[d.type];
  const r = hit ? resolve(def, hit) : { pos: new THREE.Vector3(...d.pos).addScaledVector(tangent, 0.35), normal: n };
  const copy: Deco = { ...d, id: nextId++, pos: r.pos.toArray(), normal: r.normal.toArray() };
  design.decos.push(copy);
  refreshDeco(copy);
  select(copy.id);
  commit();
}

function editSelected(change: (d: Deco) => void, rebuild = false, record = true) {
  const d = findDeco(selected);
  if (!d) return;
  change(d);
  if (rebuild) refreshDeco(d);
  else {
    const o = objects.get(d.id)!;
    place(o, d);
    selBox.setFromObject(o);
  }
  if (record) commit();
}

$('#insp-colors').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-color]');
  if (!b) return;
  editSelected((d) => (d.color = Number(b.dataset.color)), true);
  select(selected);
});
const sizeInput = $<HTMLInputElement>('#insp-size');
sizeInput.addEventListener('input', () => editSelected((d) => (d.scale = Number(sizeInput.value)), false, false));
sizeInput.addEventListener('change', () => commit());
const spinInput = $<HTMLInputElement>('#insp-spin');
spinInput.addEventListener('input', () => editSelected((d) => (d.spin = THREE.MathUtils.degToRad(Number(spinInput.value))), false, false));
spinInput.addEventListener('change', () => commit());
$('#insp-dup').addEventListener('click', duplicateSelected);
$('#insp-del').addEventListener('click', removeSelected);
$('#insp-close').addEventListener('click', () => select(null));

// ---------- Drag and drop ----------
interface Drag { kind: 'new' | 'move'; deco: Deco; obj: THREE.Object3D; valid: boolean; moved: boolean; startX: number; startY: number }
let drag: Drag | null = null;
const ghost = $<HTMLImageElement>('#drag-ghost');

function startNewDrag(def: CompDef, e: PointerEvent) {
  const deco: Deco = { id: nextId++, type: def.id, color: def.defaultColor ?? SWATCHES[0], pos: [0, -50, 0], normal: [0, 1, 0], spin: 0, scale: 1 };
  const obj = makeObject(deco);
  obj.visible = false;
  decoRoot.add(obj);
  drag = { kind: 'new', deco, obj, valid: false, moved: false, startX: e.clientX, startY: e.clientY };
  ghost.src = def.thumb ?? '';
  moveGhost(e, true);
  controls.enabled = false;
  document.body.classList.add('dragging');
  select(null);
}

function moveGhost(e: PointerEvent, show: boolean) {
  ghost.style.transform = `translate(${e.clientX - 36}px, ${e.clientY - 36}px)`;
  ghost.classList.toggle('show', show);
}

addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 3) drag.moved = true;
  if (!drag.moved) return;
  const overCanvas = document.elementFromPoint(e.clientX, e.clientY) === canvas;
  let hit = null;
  if (overCanvas) {
    setRay(e.clientX, e.clientY);
    hit = surfaceHit(ray);
  }
  if (hit) {
    const r = resolve(byId[drag.deco.type], hit);
    drag.deco.pos = r.pos.toArray();
    drag.deco.normal = r.normal.toArray();
    place(drag.obj, drag.deco);
    drag.obj.visible = true;
    drag.valid = true;
    if (drag.kind === 'move') selBox.setFromObject(drag.obj);
  } else if (drag.kind === 'new') {
    drag.obj.visible = false;
    drag.valid = false;
  }
  if (drag.kind === 'new') moveGhost(e, !hit);
});

function endDrag() {
  if (!drag) return;
  const d = drag;
  drag = null;
  controls.enabled = true;
  document.body.classList.remove('dragging');
  ghost.classList.remove('show');
  if (d.kind === 'new') {
    if (d.valid) {
      design.decos.push(d.deco);
      objects.set(d.deco.id, d.obj);
      select(d.deco.id);
      commit();
      pulseHint();
    } else decoRoot.remove(d.obj);
  } else if (d.moved) commit();
}
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);

let downAt: { x: number; y: number } | null = null;
// Registered before OrbitControls so grabbing a decoration can switch orbiting off first.
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  setRay(e.clientX, e.clientY);
  const hit = ray.intersectObject(decoRoot, true).find((h) => h.object.visible);
  if (hit) {
    let o: THREE.Object3D = hit.object;
    while (o.parent && o.parent !== decoRoot) o = o.parent;
    const deco = findDeco(o.userData.id as number);
    if (deco) {
      select(deco.id);
      drag = { kind: 'move', deco, obj: o, valid: true, moved: false, startX: e.clientX, startY: e.clientY };
      controls.enabled = false;
      return;
    }
  }
  downAt = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
  if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5) select(null);
  downAt = null;
});

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, PLATE_TOP + houseDims().h * 0.75, 0);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 4.5;
controls.maxDistance = 18;
controls.maxPolarAngle = 1.45;

// ---------- Palette & house controls ----------
renderThumbnails();
$('#parts').innerHTML = COMPONENTS.map(
  (c) => `<button class="part" data-id="${c.id}" title="Drag ${c.name} onto the house"><img src="${c.thumb}" alt="" draggable="false"><span>${c.name}</span></button>`,
).join('');
document.querySelectorAll<HTMLElement>('.part').forEach((el) => {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    startNewDrag(byId[el.dataset.id!], e);
  });
});

$('#roofs').innerHTML = ROOFS.map((c) => `<button class="swatch" data-roof="${c}" style="--c:${c}" aria-label="Roof color ${c}"></button>`).join('');
$('#walls').innerHTML = Object.entries(WALLS)
  .map(([k, v]) => `<button class="chip" data-wall="${k}"><i style="--c:#${v.color.toString(16)}"></i>${v.name}</button>`)
  .join('');
$('#roofs').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-roof]');
  if (!b) return;
  design.roof = b.dataset.roof!;
  buildHouse();
  commit();
});
$('#walls').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-wall]');
  if (!b) return;
  design.walls = b.dataset.wall!;
  buildHouse();
  commit();
});
const snowToggle = $<HTMLInputElement>('#opt-snow');
const glowToggle = $<HTMLInputElement>('#opt-glow');
snowToggle.addEventListener('change', () => {
  design.snow = snowToggle.checked;
  buildHouse();
  commit();
});
glowToggle.addEventListener('change', () => {
  design.glow = glowToggle.checked;
  buildHouse();
  commit();
});

function syncChrome() {
  document.querySelectorAll<HTMLElement>('[data-roof]').forEach((b) => b.classList.toggle('on', b.dataset.roof === design.roof));
  document.querySelectorAll<HTMLElement>('[data-wall]').forEach((b) => b.classList.toggle('on', b.dataset.wall === design.walls));
  snowToggle.checked = design.snow;
  glowToggle.checked = design.glow;
  $<HTMLButtonElement>('#undo').disabled = hIndex <= 0;
  $<HTMLButtonElement>('#redo').disabled = hIndex >= history.length - 1;
  const n = design.decos.length;
  $('#count').textContent = `${n} decoration${n === 1 ? '' : 's'}`;
  $('#empty-hint').classList.toggle('hidden', n > 0);
}

function pulseHint() {
  $('#count').classList.remove('bump');
  void $('#count').offsetWidth;
  $('#count').classList.add('bump');
}

function toast(msg: string) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1800);
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

interface Theme { name: string; roofs: string[]; walls: string[]; snow: boolean; colors: number[]; surface: string[]; upright: string[] }
const THEMES: Theme[] = [
  { name: 'Candy Land', roofs: ['#f15bb5', '#9b5de5', '#00a6e6'], walls: ['light'], snow: false, colors: [0xf15bb5, 0x9b5de5, 0x00bbf9, 0xfee440, 0xffffff], surface: ['gumdrop', 'button', 'peppermint', 'icing'], upright: ['lollipop', 'cane', 'kid'] },
  { name: 'Winter Wonderland', roofs: ['#ffffff', '#00a6e6'], walls: ['classic', 'light'], snow: true, colors: [0xffffff, 0x00bbf9, 0x2a9d8f], surface: ['icing', 'star', 'button', 'wreath'], upright: ['snowman', 'tree', 'tree', 'lamp'] },
  { name: 'Christmas Classic', roofs: ['#e63946', '#3fa34d'], walls: ['classic'], snow: true, colors: [0xe63946, 0x3fa34d, 0xffffff], surface: ['wreath', 'peppermint', 'gumdrop', 'icing'], upright: ['cane', 'present', 'lamp', 'tree'] },
  { name: 'Chocolate Lodge', roofs: ['#5a2d0c', '#f4a261'], walls: ['dark'], snow: true, colors: [0xf4a261, 0xfee440, 0xffffff, 0x5a2d0c], surface: ['chocolate', 'button', 'icing', 'star'], upright: ['kid', 'tree', 'present', 'lamp'] },
  { name: 'Rainbow Party', roofs: ROOFS.slice(0, 7), walls: ['light', 'classic'], snow: false, colors: SWATCHES.slice(0, 8), surface: ['gumdrop', 'button', 'star', 'peppermint', 'icing'], upright: ['lollipop', 'present', 'kid', 'cane'] },
];
const recentThemes: number[] = [];

/** Replaces the whole design with a fresh themed house; the old one stays reachable with Undo. */
function surprise() {
  const fresh = THEMES.map((_, i) => i).filter((i) => !recentThemes.includes(i));
  const ti = pick(fresh);
  recentThemes.push(ti);
  if (recentThemes.length > 2) recentThemes.shift();
  const theme = THEMES[ti];
  const others = <T,>(arr: T[], current: T) => (arr.length > 1 ? arr.filter((x) => x !== current) : arr);
  design.roof = pick(others(theme.roofs, design.roof));
  design.walls = pick(theme.walls);
  design.snow = theme.snow;
  design.glow = true;
  design.shape = pick(others(Object.keys(SHAPES), design.shape ?? 'cozy'));
  design.decos = [];
  buildHouse();
  house!.group.updateMatrixWorld(true);

  const dims = houseDims();
  const colorFor = (id: string) => (byId[id].colorable ? pick(theme.colors) : byId[id].defaultColor ?? 0);
  const center = new THREE.Vector3(0, PLATE_TOP + dims.h * 0.7, 0);
  let added = 0;
  for (let i = 0; i < 120 && added < 32; i++) {
    const dir = new THREE.Vector3(rand(-1, 1), rand(-0.1, 1), rand(-0.4, 1)).normalize();
    const r = new THREE.Raycaster(center.clone().addScaledVector(dir, 12), dir.clone().negate());
    const hit = r.intersectObject(house!.group, true).find((h) => h.face);
    if (!hit || hit.point.y < PLATE_TOP + 0.25) continue;
    const type = pick(theme.surface);
    const n = hit.face!.normal.clone().transformDirection(hit.object.matrixWorld);
    design.decos.push({ id: nextId++, type, color: colorFor(type), pos: hit.point.toArray(), normal: n.toArray(), spin: rand(0, Math.PI * 2), scale: rand(0.85, 1.3) });
    added++;
  }
  const count = 6 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i++) {
    const a = (i - (count - 1) / 2) * 0.45 + rand(-0.1, 0.1);
    const type = pick(theme.upright);
    const n = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const p = n.clone().multiplyScalar(rand(2.9, 3.7));
    p.y = PLATE_TOP;
    design.decos.push({ id: nextId++, type, color: colorFor(type), pos: p.toArray(), normal: n.toArray(), spin: 0, scale: rand(0.9, 1.25) });
  }
  syncDecos();
  commit();
  toast(`New house: ${theme.name}!`);
}

function snapshot() {
  const wasVisible = selBox.visible;
  selBox.visible = false;
  composer.render();
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = 'my-gingerbread-house.png';
  a.click();
  selBox.visible = wasVisible;
  toast('Picture saved');
}

$('#undo').addEventListener('click', () => hIndex > 0 && restore(hIndex - 1));
$('#redo').addEventListener('click', () => hIndex < history.length - 1 && restore(hIndex + 1));
$('#clear').addEventListener('click', () => {
  if (!design.decos.length) return;
  design.decos = [];
  syncDecos();
  commit();
  toast('Cleared. Undo brings it back.');
});
$('#surprise').addEventListener('click', surprise);
$('#snap').addEventListener('click', snapshot);

addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT' && (e.target as HTMLInputElement).type !== 'range') return;
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if (mod && k === 'z' && !e.shiftKey) {
    e.preventDefault();
    if (hIndex > 0) restore(hIndex - 1);
  } else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) {
    e.preventDefault();
    if (hIndex < history.length - 1) restore(hIndex + 1);
  } else if (mod && k === 'd') {
    e.preventDefault();
    duplicateSelected();
  } else if (selected !== null) {
    if (k === 'delete' || k === 'backspace') removeSelected();
    else if (k === 'escape') select(null);
    else if (k === 'r') {
      editSelected((d) => (d.spin += THREE.MathUtils.degToRad(e.shiftKey ? -15 : 15)));
      select(selected);
    } else if (k === ']' || k === '=' || k === '+') {
      editSelected((d) => (d.scale = Math.min(2.5, d.scale + 0.1)));
      select(selected);
    } else if (k === '[' || k === '-') {
      editSelected((d) => (d.scale = Math.max(0.4, d.scale - 0.1)));
      select(selected);
    }
  }
});

// ---------- Start ----------
function resize() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = w / h < 1 ? 62 : 45;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
buildHouse();
syncDecos();
syncChrome();

if (import.meta.env.DEV) Object.assign(window, { __ws: { design: () => design, camera, canvas, objects } });

const timer = new THREE.Timer();
timer.connect(document);
let first = true;
renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  world.update(dt, timer.getElapsed());
  controls.update(dt);
  if (selBox.visible && selected !== null) {
    const o = objects.get(selected);
    if (o) selBox.setFromObject(o);
  }
  composer.render();
  if (first) {
    first = false;
    $('#loader').classList.add('done');
    setTimeout(() => $('#loader').remove(), 700);
  }
});
