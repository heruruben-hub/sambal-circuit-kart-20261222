// Keyboard and mouse controls.
//   Arrows / WASD  steer, accelerate, brake
//   Shift          drift (hold through a corner, release for a mini-turbo)
//   Space / click  use item
//   Mouse          hold and move left/right of centre to steer; click uses item
//   P pause, R restart, M mute, Enter start

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, cleared each frame by consume()
    this.mouseSteer = 0;
    this.mouseDown = false;
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
      this.mouseSteer = 0;
    });

    canvas.addEventListener('pointerdown', (e) => {
      this.mouseDown = true;
      this.pressed.add('mouse');
      this.updateMouse(e);
    });
    window.addEventListener('pointerup', () => {
      this.mouseDown = false;
      this.mouseSteer = 0;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.mouseDown) this.updateMouse(e);
    });
  }

  updateMouse(e) {
    const rect = this.canvas.getBoundingClientRect();
    const rel = ((e.clientX - rect.left) / rect.width) * 2 - 1; // -1..1
    this.mouseSteer = Math.max(-1, Math.min(1, rel * 1.6));
  }

  get left() { return this.keys.has('arrowleft') || this.keys.has('a'); }
  get right() { return this.keys.has('arrowright') || this.keys.has('d'); }
  get up() { return this.keys.has('arrowup') || this.keys.has('w'); }
  get down() { return this.keys.has('arrowdown') || this.keys.has('s'); }
  get drift() { return this.keys.has('shift'); }

  steer() {
    let s = 0;
    if (this.left) s -= 1;
    if (this.right) s += 1;
    if (s === 0 && this.mouseDown) s = this.mouseSteer;
    return s;
  }

  // True once per physical press.
  justPressed(...names) {
    return names.some((n) => this.pressed.has(n));
  }

  endFrame() {
    this.pressed.clear();
  }
}
