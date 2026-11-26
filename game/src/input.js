// Keyboard, mouse and touch input for Storm Run.
// Arrows / WASD fly the plane, Space boosts, E/Q work the throttle, P
// pauses, R restarts. On the title screen, 1/2/3 pick a plane and Q/W/E
// pick a contract — a click or tap on a card does the same.
export class Controls {
  constructor(canvas) {
    this.keys = new Set();
    this.justPressed = new Set();
    this.clicks = [];
    this.canvas = canvas;
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      // Edge-triggered presses: only the first keydown counts, not the
      // auto-repeat while the key is held.
      if (!this.keys.has(e.code)) this.justPressed.add(e.code);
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

  // True once per key press, consumed on read: a held key does not keep
  // firing (so P pauses once, it does not toggle every frame).
  pressed(...codes) {
    let hit = false;
    for (const c of codes) {
      if (this.justPressed.has(c)) {
        this.justPressed.delete(c);
        hit = true;
      }
    }
    return hit;
  }

  // Drop presses nobody consumed this frame, so a key tapped mid-flight
  // does not fire later in a different state.
  flushPressed() {
    this.justPressed.clear();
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
