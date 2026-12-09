import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-600.css';
import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createWorld } from './world';
import { Player } from './player';
import { sfx } from './audio';
import { ui } from './ui';
import { buildVillage, villageKeepOut, localOf, pushOutBox, pushOutCircle, SPAWN, type Spot } from './explore/village';
import { buildRoom, ROOM, type Room } from './explore/interior';
import { Controls } from './explore/controls';
import { Footprints } from './explore/footprints';
import { shotPresets, type Shot } from './explore/shots';

const SPEED = 6.5;
const RADIUS = 0.45;
const KID = 0.7;
const CAM_DIST = 8.5;
const CAM_PITCH = 0.33;

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const outdoor = new THREE.Scene();
outdoor.fog = new THREE.FogExp2(0x1b2f6e, 0.012);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1000);

const player = new Player();
player.group.scale.setScalar(KID);
outdoor.add(player.group);
const world = createWorld(outdoor, {
  flat: { x: 0, z: 30, inner: 62, outer: 130 },
  keepOut: villageKeepOut,
  treeCount: 420,
  treeArea: { x0: -100, x1: 100, z0: -85, z1: 140 },
  bigTree: new THREE.Vector3(0, 0, 0),
  follow: player.group,
});
const village = buildVillage(outdoor, world.bigTree);
const prints = new Footprints(outdoor);
const rooms: Room[] = [];
const TOTAL_CANDY = village.spots.length * 5;

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(outdoor, camera);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.4, 0.95);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 70 : 55;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- State ----------
type State = 'title' | 'play' | 'paused' | 'won' | 'shot';
let state: State = 'title';
let mode: 'out' | 'in' = 'out';
let room: Room | null = null;
let roomIndex = -1;
let busy = false;
let candy = 0;
let elapsed = 0;
let allLit = false;
let wonShown = false;
let winT = 0;
let camYaw = Math.PI;
let heading = Math.PI;
let shot: Shot | null = null;
const pos = player.group.position;
const vel = new THREE.Vector3();
pos.copy(SPAWN);

const controls = new Controls(canvas, document.querySelector('#stick')!, document.querySelector('#knob')!);

const getRoom = (i: number) => (rooms[i] ??= buildRoom(i, village.spots[i].wall, village.spots[i].roof));

function syncHud() {
  ui.setCandy(candy);
  ui.setHouses(village.spots.map((s) => s.lit));
}

function start() {
  sfx.unlock();
  state = 'play';
  ui.hidePanel();
  ui.showHud(true);
  syncHud();
  ui.hint('Follow the lamps to the village');
}

function setPaused(p: boolean) {
  if (p && state === 'play') {
    state = 'paused';
    controls.clear();
    ui.pausePanel(() => setPaused(false));
  } else if (!p && state === 'paused') {
    state = 'play';
    ui.hidePanel();
  }
}

function transition(swap: () => void) {
  busy = true;
  ui.fade(true);
  setTimeout(() => {
    swap();
    needRelease = true;
    ui.fade(false);
    setTimeout(() => (busy = false), 250);
  }, 320);
}

function placeInside(i: number, x = 0, z = ROOM.d / 2 - 1.3, h = Math.PI) {
  mode = 'in';
  roomIndex = i;
  room = getRoom(i);
  room.scene.add(player.group);
  renderPass.scene = room.scene;
  route = [];
  pos.set(x, 0, z);
  heading = h;
  vel.set(0, 0, 0);
}

function placeOutside(x: number, z: number, h: number) {
  mode = 'out';
  room = null;
  roomIndex = -1;
  outdoor.add(player.group);
  renderPass.scene = outdoor;
  route = [];
  pos.set(x, 0, z);
  heading = camYaw = h;
  vel.set(0, 0, 0);
}

function enter(s: Spot) {
  sfx.door();
  transition(() => {
    placeInside(s.i);
    ui.hint(room!.left() ? `Find the candy hidden in this house` : 'This house is already lit');
  });
}

function exit() {
  const s = village.spots[roomIndex];
  sfx.door();
  transition(() => {
    const p = s.door.clone().addScaledVector(s.facing, RADIUS + 2.4);
    placeOutside(p.x, p.z, Math.atan2(s.facing.x, s.facing.z));
    // Start beside the kid along the house front; straight behind would put the camera inside the house.
    camYaw = heading + 1.35;
    if (allLit && !wonShown) {
      state = 'won';
      winT = 0;
      ui.showHud(false);
      sfx.win();
    } else ui.hint(village.litCount ? `${village.litCount} of ${village.spots.length} houses lit` : '');
  });
}

function collect(r: Room, k: number) {
  const p = r.pickups[k];
  p.taken = 0.001;
  candy++;
  const left = r.left();
  sfx.catch(5 - left);
  ui.popup(p.base.clone().add(new THREE.Vector3(0, 0.8, 0)), camera, left ? `${5 - left} of 5` : 'House lit!', left ? 'gold' : 'gold big');
  if (!left) {
    village.setLit(roomIndex);
    sfx.build();
    allLit = village.litCount === village.spots.length;
    ui.hint(allLit ? 'Every house is lit. Step outside!' : 'House lit! Head back outside');
  } else ui.hint(`${left} more candy in this house`);
  syncHud();
}

const angleDamp = (a: number, b: number, k: number, dt: number) => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * (1 - Math.exp(-k * dt));
};

function collide() {
  if (mode === 'out') {
    for (const s of village.spots) pushOutBox(pos, s.pos.x, s.pos.z, s.yaw, s.hw, s.hd, RADIUS);
    for (const c of village.circles) pushOutCircle(pos, c.x, c.z, c.r + RADIUS);
    for (const c of world.trees) if (Math.abs(c.x - pos.x) < 4 && Math.abs(c.z - pos.z) < 4) pushOutCircle(pos, c.x, c.z, c.r + RADIUS);
    // Stay on the flat ground the village sits on
    const ez = (pos.z - 30) * 1.2;
    const r = Math.hypot(pos.x, ez);
    if (r > 60) {
      pos.x *= 60 / r;
      pos.z = 30 + (ez * 60) / r / 1.2;
    }
  } else if (room) {
    for (const b of room.boxes) pushOutBox(pos, b.x, b.z, 0, b.hx, b.hz, RADIUS);
    for (const c of room.circles) pushOutCircle(pos, c.x, c.z, c.r + RADIUS);
    pos.x = THREE.MathUtils.clamp(pos.x, -ROOM.w / 2 + RADIUS, ROOM.w / 2 - RADIUS);
    pos.z = THREE.MathUtils.clamp(pos.z, -ROOM.d / 2 + RADIUS, ROOM.d / 2 - RADIUS);
  }
}

addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    if (state === 'title') start();
    else if (state === 'paused') setPaused(false);
  }
  if (e.key === 'Escape' || e.key.toLowerCase() === 'p') setPaused(state === 'play');
});
addEventListener('blur', () => setPaused(true));
document.addEventListener('visibilitychange', () => document.hidden && setPaused(true));

ui.init(village.spots.length, TOTAL_CANDY, start, () => sfx.toggle());

function applyShot(id: string) {
  const s = shotPresets(village)[id];
  if (!s) return false;
  shot = s;
  state = 'shot';
  ui.hidePanel();
  ui.showHud(false);
  village.spots.forEach((sp) => village.setLit(sp.i, !!s.lit?.includes(sp.i)));
  village.setWin(!!s.win);
  if (s.mode === 'in') placeInside(s.house ?? 0, s.player[0], s.player[1], s.player[2]);
  else placeOutside(s.player[0], s.player[1], s.player[2]);
  heading = s.player[2];
  camera.position.set(...s.cam);
  camera.lookAt(...s.look);
  return true;
}

if (import.meta.env.DEV) {
  Object.assign(window, {
    __gv: {
      shot: applyShot,
      start,
      state: () => ({ state, mode, roomIndex, candy, lit: village.litCount, pos: pos.toArray(), busy }),
      enter: (i: number) => enter(village.spots[i]),
      exit,
      teleport: (x: number, z: number, h = heading) => {
        pos.set(x, 0, z);
        heading = camYaw = h;
      },
      go: (pts: [number, number][]) => (route = pts.map(([x, z]) => new THREE.Vector2(x, z))),
      routeLeft: () => route.length,
      doors: () => village.spots.map((s) => ({ door: [s.door.x, s.door.z], facing: [s.facing.x, s.facing.z] })),
      winNow: () => {
        village.spots.forEach((s) => village.setLit(s.i));
        candy = TOTAL_CANDY;
        allLit = true;
        syncHud();
        state = 'won';
        winT = 0;
        ui.showHud(false);
        sfx.win();
      },
      manual: () => {
        renderer.setAnimationLoop(null);
        manualT = timer.getElapsed();
      },
      step: (n = 1, dt = 1 / 30) => {
        for (let k = 0; k < n; k++) frame(dt);
      },
      collectRoom: () => room?.pickups.forEach((p, k) => p.taken === 0 && collect(room!, k)),
      keys: controls.keys,
    },
  });
  const q = new URLSearchParams(location.search).get('shot');
  if (q) applyShot(q);
}

// ---------- Loop ----------
const timer = new THREE.Timer();
timer.connect(document);
const look = new THREE.Vector3();
const camTarget = new THREE.Vector3();
const lookTarget = new THREE.Vector3();
const tmp = new THREE.Vector3();
let firstFrame = true;
let snapCam = true;
let footSide = 1;
/** After a door transition, movement waits until the stick or keys are released so the kid does not walk straight back through. */
let needRelease = false;
/** Dev-only scripted walking: the kid heads for each point in turn. */
let route: THREE.Vector2[] = [];
let manualT = 0;

function frame(fixedDt?: number) {
  let dt: number;
  let t: number;
  if (fixedDt !== undefined) {
    dt = fixedDt;
    t = manualT += dt;
  } else {
    timer.update();
    dt = Math.min(timer.getDelta(), 0.05);
    t = timer.getElapsed();
  }
  const frozen = state === 'paused';

  if (!frozen) {
    world.update(dt, t);
    village.update(dt, t);
    room?.update(dt, t);
  }

  let moving = 0;
  if (state === 'play' && !busy) {
    elapsed += dt;
    const lookDX = controls.takeLook(dt);
    if (mode === 'out') camYaw -= lookDX * 0.006;
    const input = controls.move();
    if (needRelease) {
      if (Math.hypot(input.x, input.z) < 0.1) needRelease = false;
      input.x = input.z = 0;
    }
    const yaw = mode === 'out' ? camYaw : Math.PI;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    if (route.length) {
      const dx = route[0].x - pos.x;
      const dz = route[0].y - pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.35) route.shift();
      else {
        input.z = (dx * fx + dz * fz) / d;
        input.x = (dx * -fz + dz * fx) / d;
      }
    }
    // forward is (fx, fz); right is (-fz, fx)
    const wx = fx * input.z - fz * input.x;
    const wz = fz * input.z + fx * input.x;
    const mag = Math.min(1, Math.hypot(input.x, input.z));
    vel.x = THREE.MathUtils.damp(vel.x, wx * SPEED, 12, dt);
    vel.z = THREE.MathUtils.damp(vel.z, wz * SPEED, 12, dt);
    pos.x += vel.x * dt;
    pos.z += vel.z * dt;
    collide();
    const sp = Math.hypot(vel.x, vel.z);
    moving = sp / SPEED;
    if (mag > 0.1) heading = angleDamp(heading, Math.atan2(wx, wz), 12, dt);
    if (mode === 'out' && sp > 1 && performance.now() - controls.lastLook > 900) camYaw = angleDamp(camYaw, heading, 1.1, dt);

    if (mode === 'out') {
      let near: Spot | null = null;
      for (const s of village.spots) {
        const { lx, lz } = localOf(pos, s);
        if (Math.abs(lx) < s.doorHalf && lz > s.hd - 0.05 && lz < s.hd + RADIUS + 1.6) near = s;
        const pushing = mag > 0.2 && wx * -s.facing.x + wz * -s.facing.z > 0.35;
        if (Math.abs(lx) < s.doorHalf && lz < s.hd + RADIUS + 0.3 && pushing) {
          enter(s);
          break;
        }
      }
      if (near && !busy) ui.hint(near.lit ? 'This house is lit. Walk in to visit' : 'Walk into the door to go inside');
      else if (Math.hypot(pos.x, pos.z) < 30 && !busy && !village.litCount) ui.hint('Find a door and step inside');
    } else if (room) {
      for (let k = 0; k < room.pickups.length; k++) {
        const p = room.pickups[k];
        if (p.taken === 0 && Math.hypot(p.base.x - pos.x, p.base.z - pos.z) < 1.3) collect(room, k);
      }
      if (Math.abs(pos.x) < ROOM.door && pos.z > ROOM.d / 2 - RADIUS - 0.05 && wz > 0.3) exit();
      if (Math.random() < dt * 4) sfx.crackle();
    }
  } else if (!frozen) {
    vel.multiplyScalar(Math.exp(-8 * dt));
  }

  player.group.rotation.y = heading;
  if (!frozen) {
    const stepped = player.update(dt, t, moving, false, state === 'title' || state === 'won');
    if (stepped) {
      sfx.step(mode === 'in');
      if (mode === 'out') {
        footSide = -footSide;
        prints.add(pos.x - Math.cos(heading) * footSide * 0.17, pos.z + Math.sin(heading) * footSide * 0.17, heading);
      }
    }
  }

  // Camera
  if (state === 'shot' && shot) {
    camera.position.set(...shot.cam);
    camera.lookAt(...shot.look);
  } else {
    if (state === 'title') {
      const a = t * 0.05;
      camTarget.set(Math.sin(a) * 42, 17, Math.cos(a) * 42);
      lookTarget.set(0, 5, 0);
    } else if (state === 'won') {
      winT += dt;
      camTarget.set(0, 34, 30);
      lookTarget.set(0, 2, -2);
      if (winT > 3.2 && !wonShown) {
        wonShown = true;
        ui.winPanel(candy, village.litCount, Math.round(elapsed), () => {
          ui.hidePanel();
          ui.showHud(true);
          state = 'play';
          snapCam = false;
        });
        village.setWin(true);
      }
      if (winT > 1.2) village.setWin(true);
    } else if (mode === 'out') {
      const back = CAM_DIST * Math.cos(CAM_PITCH);
      lookTarget.set(pos.x, 1.7, pos.z);
      let dist = back;
      // Pull the camera in when a house would block the view
      for (let k = 1; k <= 10; k++) {
        const f = (k / 10) * back;
        tmp.set(pos.x - Math.sin(camYaw) * f, 0, pos.z - Math.cos(camYaw) * f);
        const hit = village.spots.some((s) => {
          const { lx, lz } = localOf(tmp, s);
          return Math.abs(lx) < s.hw + 0.4 && Math.abs(lz) < s.hd + 0.4;
        });
        if (hit) {
          dist = Math.max(2.2, f - back / 10);
          break;
        }
      }
      // When pulled in, rise to look down over the kid instead of staring at the back of its head
      camTarget.set(pos.x - Math.sin(camYaw) * dist, 1.7 + CAM_DIST * Math.sin(CAM_PITCH) + (back - dist) * 0.4, pos.z - Math.cos(camYaw) * dist);
    } else {
      camTarget.set(pos.x * 0.45, 4.4, ROOM.d / 2 + 4.2);
      lookTarget.set(pos.x * 0.6, 1.3, pos.z * 0.5 - 0.8);
    }
    const k = snapCam || busy ? 1 : 1 - Math.exp(-dt * (mode === 'in' ? 5 : 7));
    camera.position.lerp(camTarget, k);
    look.lerp(lookTarget, k);
    snapCam = busy;
    camera.lookAt(look);
  }

  composer.render();
  if (firstFrame) {
    firstFrame = false;
    ui.hideLoader();
  }
}
renderer.setAnimationLoop(() => frame());
