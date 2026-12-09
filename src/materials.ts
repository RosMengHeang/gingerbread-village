import * as THREE from 'three';

export const CANDY_COLORS = [0xe63946, 0x2a9d8f, 0xf4a261, 0x9b5de5, 0x00bbf9, 0xf15bb5, 0xfee440];

function canvas(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!] as const;
}

function toTexture(c: HTMLCanvasElement, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function stripeTexture(a: string, b: string, stripes = 6) {
  const [c, g] = canvas();
  g.fillStyle = a;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = b;
  const s = 128 / stripes;
  for (let i = -stripes; i < stripes * 2; i += 2) {
    g.beginPath();
    g.moveTo(i * s, 0);
    g.lineTo(i * s + s, 0);
    g.lineTo(i * s + s + 128, 128);
    g.lineTo(i * s + 128, 128);
    g.fill();
  }
  return toTexture(c);
}

export function peppermintTexture() {
  const [c, g] = canvas(256);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#e63946';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(128, 128);
    g.arc(128, 128, 128, a, a + Math.PI / 10);
    g.quadraticCurveTo(128 + Math.cos(a + 0.6) * 60, 128 + Math.sin(a + 0.6) * 60, 128, 128);
    g.fill();
  }
  return toTexture(c, false);
}

export function softDotTexture() {
  const [c, g] = canvas(64);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return toTexture(c, false);
}

function speckleTexture() {
  const [c, g] = canvas(256);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = Math.random() > 0.5 ? 160 : 70;
    g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.6})`;
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, Math.random() * 2.2, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const speckle = speckleTexture();

/** Gingerbread with piped icing: scallops along the top and bottom and small hearts, for house walls. */
export function icedGingerMaterial(color: number, repeatX = 1, repeatY = 1) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 3500; i++) {
    g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,220,170' : '60,25,5'},${Math.random() * 0.12})`;
    g.beginPath();
    g.arc(Math.random() * S, Math.random() * S, Math.random() * 2.2, 0, 7);
    g.fill();
  }
  g.strokeStyle = '#fffaf2';
  g.lineCap = 'round';
  g.lineWidth = 9;
  for (const y of [34, S - 34]) {
    g.beginPath();
    for (let x = 0; x <= S; x += 64) g.arc(x + 32, y, 32, Math.PI, 0, y > S / 2);
    g.stroke();
  }
  g.lineWidth = 7;
  for (let x = 32; x < S; x += 64) {
    g.beginPath();
    g.arc(x, 34 + 10, 5, 0, 7);
    g.stroke();
  }
  const heart = (x: number, y: number, s: number) => {
    g.beginPath();
    g.moveTo(x, y + s * 0.9);
    g.bezierCurveTo(x - s * 1.4, y - s * 0.2, x - s * 0.6, y - s * 1.2, x, y - s * 0.4);
    g.bezierCurveTo(x + s * 0.6, y - s * 1.2, x + s * 1.4, y - s * 0.2, x, y + s * 0.9);
    g.stroke();
  };
  g.lineWidth = 6;
  heart(S * 0.12, S * 0.5, 22);
  heart(S * 0.88, S * 0.5, 22);
  g.lineWidth = 5;
  for (const [x, y] of [[S * 0.5, S * 0.86], [S * 0.3, S * 0.2], [S * 0.7, S * 0.2]]) {
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, bumpMap: speckle, bumpScale: 1 });
}
export function gingerMaterial(color: number) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, bumpMap: speckle, bumpScale: 1.2 });
}
export const softDot = softDotTexture();

export const M = {
  ginger: new THREE.MeshStandardMaterial({ color: 0xb8692f, roughness: 0.82, bumpMap: speckle, bumpScale: 1.2 }),
  cookie: new THREE.MeshStandardMaterial({ color: 0xc98244, roughness: 0.75, bumpMap: speckle, bumpScale: 0.8 }),
  chocolate: new THREE.MeshStandardMaterial({ color: 0x4a230c, roughness: 0.45 }),
  icing: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0x1a1a22 }),
  snow: new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: 0.9 }),
  window: new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffa53a, emissiveIntensity: 2.4 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.8, roughness: 0.25, emissive: 0x553300 }),
  pine: new THREE.MeshStandardMaterial({ color: 0x1d5e45, roughness: 0.8, flatShading: true }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x5b3418, roughness: 0.9 }),
  red: new THREE.MeshStandardMaterial({ color: 0xd62839, roughness: 0.55 }),
};

export const gumdropMats = CANDY_COLORS.map(
  (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.6, sheen: 0.6, sheenColor: new THREE.Color(0xffffff) }),
);

export function caneMaterial(repeatX: number) {
  const tex = stripeTexture('#ffffff', '#e63946', 4);
  tex.repeat.set(repeatX, 1);
  return new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.25, clearcoat: 1 });
}
