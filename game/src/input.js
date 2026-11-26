// Keyboard, mouse and touch input for Sky Courier.
// Arrow keys / WASD fly the plane, Space boosts, P pauses, R restarts.
// A click (or tap) starts the game and also works the on-screen buttons.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.clicks = [];
    this.canvas = canvas;
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
      if (e.code === 'Space') this.clicks.push({ x: -1, y: -1, kind: 'space' });
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this._onBlur = () => {
      this.keys.clear();
    };
    this._onPointer = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
      this.clicks.push({ x, y, kind: 'pointer' });
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('pointerdown', this._onPointer);
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  // The plane's control input for this frame.
  control() {
    return {
      pitchUp: this.down('ArrowUp', 'KeyW'),
      pitchDown: this.down('ArrowDown', 'KeyS'),
      bankLeft: this.down('ArrowLeft', 'KeyA'),
      bankRight: this.down('ArrowRight', 'KeyD'),
      throttleUp: this.down('KeyE', 'ShiftLeft', 'ShiftRight'),
      throttleDown: this.down('KeyQ'),
      boost: this.down('Space'),
    };
  }

  pressed(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  // Take and clear the click queue (call once per frame).
  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.canvas.removeEventListener('pointerdown', this._onPointer);
  }
}
