// Sunset Slipstream — keyboard and mouse. One clear job: turn presses and
// clicks into the intents the race loop reads.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, clicked: false };
    this.pressed = new Set();
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.clicked = true;
    });
  }

  /** True once for the frame the key went down. */
  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** Drain the edge-triggered presses after the race loop reads them. */
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }

  held(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  /** Driving intent for this frame, -1..1 on each axis. */
  drive() {
    const throttle = this.held('ArrowUp', 'KeyW') ? 1 : 0;
    const brake = this.held('ArrowDown', 'KeyS') ? 1 : 0;
    const steer = (this.held('ArrowLeft', 'KeyA') ? -1 : 0) + (this.held('ArrowRight', 'KeyD') ? 1 : 0);
    return { throttle, brake, steer, handbrake: this.held('Space') ? 1 : 0 };
  }

  confirmPressed() {
    return this.wasPressed('Enter') || this.wasPressed('Space') || this.wasPressed('NumpadEnter');
  }
}
