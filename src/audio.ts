let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

function ac() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, delay = 0, slideTo?: number) {
  if (muted) return;
  const c = ac();
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let noiseBuf: AudioBuffer | null = null;

function noise(dur: number, vol: number, freq: number, q = 1, delay = 0) {
  if (muted) return;
  const c = ac();
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + delay;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master!);
  s.start(t, Math.random() * 0.3);
  s.stop(t + dur);
}

const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

export const sfx = {
  unlock: () => void ac(),
  catch(streak: number) {
    const f = NOTES[Math.min(streak, NOTES.length - 1)];
    tone(f, 0.18, 'triangle', 0.18);
    tone(f * 2, 0.12, 'sine', 0.06, 0.02);
  },
  star() {
    [0, 2, 4].forEach((n, i) => tone(NOTES[n] * 2, 0.25, 'sine', 0.12, i * 0.06));
  },
  coal() {
    tone(180, 0.35, 'sawtooth', 0.12, 0, 60);
  },
  build() {
    [0, 2, 3, 5].forEach((n, i) => tone(NOTES[n], 0.35, 'triangle', 0.16, i * 0.09));
  },
  win() {
    [0, 2, 4, 3, 5, 5].forEach((n, i) => tone(NOTES[n], 0.5, 'triangle', 0.16, i * 0.14));
  },
  lose() {
    [4, 3, 1, 0].forEach((n, i) => tone(NOTES[n] / 2, 0.4, 'triangle', 0.15, i * 0.16));
  },
  /** Snow crunch outdoors, a soft wooden tap indoors. */
  step(indoor: boolean) {
    if (indoor) tone(150 + Math.random() * 30, 0.07, 'sine', 0.07);
    else noise(0.11, 0.09, 700 + Math.random() * 500, 0.9);
  },
  door() {
    noise(0.2, 0.06, 500, 2);
    tone(1318.5, 0.5, 'sine', 0.06, 0.05);
    tone(1760, 0.6, 'sine', 0.04, 0.12);
  },
  crackle() {
    noise(0.04 + Math.random() * 0.05, 0.05 + Math.random() * 0.05, 1800 + Math.random() * 1500, 3);
  },
  toggle() {
    muted = !muted;
    return muted;
  },
};
