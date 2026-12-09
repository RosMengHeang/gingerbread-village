const STICK_R = 56;

/** Keyboard, a touch joystick on the left half of the screen, and drag-to-look everywhere else. */
export class Controls {
  keys = new Set<string>();
  private stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  private look = { id: -1, x: 0 };
  private lookDX = 0;
  lastLook = -1e9;

  constructor(canvas: HTMLCanvasElement, private base: HTMLElement, private knob: HTMLElement) {
    addEventListener('keydown', (e) => this.keys.add(e.key.toLowerCase()));
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.5 && this.stick.id < 0) {
        Object.assign(this.stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
        this.base.style.left = `${e.clientX}px`;
        this.base.style.top = `${e.clientY}px`;
        this.base.classList.add('on');
        this.knob.style.transform = '';
      } else if (this.look.id < 0) {
        this.look.id = e.pointerId;
        this.look.x = e.clientX;
      }
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stick.id) {
        let dx = e.clientX - this.stick.ox;
        let dy = e.clientY - this.stick.oy;
        const len = Math.hypot(dx, dy);
        if (len > STICK_R) {
          dx *= STICK_R / len;
          dy *= STICK_R / len;
        }
        this.stick.x = dx;
        this.stick.y = dy;
        this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      } else if (e.pointerId === this.look.id) {
        this.lookDX += e.clientX - this.look.x;
        this.look.x = e.clientX;
        this.lastLook = performance.now();
      }
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId === this.stick.id) {
        this.stick.id = -1;
        this.stick.x = this.stick.y = 0;
        this.base.classList.remove('on');
      }
      if (e.pointerId === this.look.id) this.look.id = -1;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  private has(...k: string[]) {
    return k.some((x) => this.keys.has(x)) ? 1 : 0;
  }

  /** x is right, z is forward, length at most 1. */
  move() {
    let x = this.has('d', 'arrowright') - this.has('a', 'arrowleft') + this.stick.x / STICK_R;
    let z = this.has('w', 'arrowup') - this.has('s', 'arrowdown') - this.stick.y / STICK_R;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  /** Horizontal look input in pixels since the last call. Q and E turn the camera too. */
  takeLook(dt: number) {
    const v = this.lookDX + (this.has('e') - this.has('q')) * dt * 420;
    this.lookDX = 0;
    if (this.has('e', 'q')) this.lastLook = performance.now();
    return v;
  }

  clear() {
    this.keys.clear();
    this.stick.id = this.look.id = -1;
    this.stick.x = this.stick.y = 0;
    this.base.classList.remove('on');
  }
}
