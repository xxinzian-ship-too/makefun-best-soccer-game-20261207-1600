// Harbor City Kickoff: keyboard and mouse input, nothing else.
// One file, one job: turning key presses and clicks into game intents.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since the last frame was consumed
    this.click = null; // { x, y } in canvas CSS pixels, consumed by the game
    this.mouse = { x: 0, y: 0 };
    this.canvas = canvas;
    this.onKeyDown = (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(key);
      this.keys.add(key);
    };
    this.onKeyUp = (event) => this.keys.delete(event.key.toLowerCase());
    this.onMouseMove = (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    this.onMouseDown = (event) => {
      const rect = canvas.getBoundingClientRect();
      this.click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      this.mouse = { ...this.click };
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
  }

  down(...keys) {
    return keys.some((k) => this.keys.has(k));
  }

  // True once per physical press; the game consumes it each frame.
  wasPressed(...keys) {
    return keys.some((k) => this.pressed.has(k));
  }

  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('a', 'arrowleft')) x -= 1;
    if (this.down('d', 'arrowright')) x += 1;
    if (this.down('w', 'arrowup')) y -= 1;
    if (this.down('s', 'arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  consumeClick() {
    const click = this.click;
    this.click = null;
    return click;
  }

  endFrame() {
    this.pressed.clear();
  }

  destroy() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
  }
}
