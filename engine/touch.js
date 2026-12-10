// =============================================================================
// touch.js — on-screen joystick and buttons for phones and tablets
// =============================================================================
//
// Phones have no keyboard, so we draw controls on top of the game using
// ordinary HTML elements (styled in engine.css). They don't contain any game
// logic: they simply tell the Input object "the 'jump' action is down" — the
// same thing a keyboard key would do. The game never knows the difference.
//
// We use *Pointer Events* (pointerdown/move/up), which work for touch, mouse
// and pen. Each finger gets its own `pointerId`, which is how we support
// multi-touch: one thumb on the joystick while the other presses jump.
//
// The joystick is "floating": put your left thumb down anywhere on the left
// half of the screen and the stick appears under it. That's much more
// forgiving than a fixed stick you have to find without looking.
// =============================================================================

export class TouchControls {
  /**
   * @param {Input} input
   * @param {object} [opts]
   * @param {boolean} [opts.joystick=true]  show a floating joystick on the left half
   * @param {Array}   [opts.buttons]  e.g. [{ action: 'jump', label: 'A' },
   *                                         { action: 'mute', label: '♪', position: 'top' }]
   * @param {number}  [opts.stickRadius=50]  how far (CSS px) the knob can travel
   */
  constructor(input, { joystick = true, buttons = [], stickRadius = 50 } = {}) {
    this.input = input;
    this.stickRadius = stickRadius;
    this.visible = false;
    this.buttons = []; // filled by _createButton

    // Only show controls on touch devices. `pointer: coarse` means "the main
    // pointer is a finger". We also switch them on the first time a real touch
    // happens (some tablets with keyboards report a fine pointer).
    this.enabled = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    window.addEventListener('touchstart', () => {
      if (!this.enabled) { this.enabled = true; this._applyVisibility(); }
    }, { passive: true });

    this.root = document.createElement('div');
    this.root.className = 'tc-root';
    document.body.appendChild(this.root);

    if (joystick) this._createJoystick();

    const main = document.createElement('div');
    main.className = 'tc-buttons';
    const top = document.createElement('div');
    top.className = 'tc-top';
    this.root.append(main, top);
    for (const b of buttons) {
      this._createButton(b, b.position === 'top' ? top : main);
    }
  }

  /** Show or hide the controls (e.g. hide them on a title screen). */
  setVisible(v) {
    this.visible = v;
    this._applyVisibility();
  }

  _applyVisibility() {
    const show = this.visible && this.enabled;
    this.root.classList.toggle('tc-visible', show);
    if (!show) this._releaseEverything();
  }

  // ------------------------------------------------------------------ joystick

  _createJoystick() {
    // The zone is an invisible left half of the screen that catches touches.
    const zone = document.createElement('div');
    zone.className = 'tc-stick-zone';
    const base = document.createElement('div');
    base.className = 'tc-stick-base tc-rest';
    const knob = document.createElement('div');
    knob.className = 'tc-stick-knob';
    base.appendChild(knob);
    zone.appendChild(base);
    this.root.appendChild(zone);

    this.stick = { zone, base, knob, pointerId: null, originX: 0, originY: 0 };

    zone.addEventListener('pointerdown', (e) => {
      if (this.stick.pointerId !== null) return; // already using another finger
      e.preventDefault();
      this.stick.pointerId = e.pointerId;
      // "Capture" means we keep getting this finger's move/up events even
      // if it slides off the zone.
      zone.setPointerCapture(e.pointerId);
      this.stick.originX = e.clientX;
      this.stick.originY = e.clientY;
      base.classList.remove('tc-rest');
      this._placeBase();
      this._moveStick(e.clientX, e.clientY);
    });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stick.pointerId) this._moveStick(e.clientX, e.clientY);
    });

    const end = (e) => {
      if (e.pointerId === this.stick.pointerId) this._releaseStick();
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', end);
  }

  _placeBase() {
    this.stick.base.style.left = this.stick.originX + 'px';
    this.stick.base.style.top = this.stick.originY + 'px';
  }

  _moveStick(x, y) {
    const s = this.stick;
    const r = this.stickRadius;
    let dx = x - s.originX;
    let dy = y - s.originY;
    const dist = Math.hypot(dx, dy);

    // If the thumb goes past the edge, drag the whole stick along with it.
    // This way reversing direction is instant instead of needing to travel
    // all the way back across the base.
    if (dist > r) {
      s.originX = x - (dx / dist) * r;
      s.originY = y - (dy / dist) * r;
      this._placeBase();
      dx = x - s.originX;
      dy = y - s.originY;
    }
    s.knob.style.transform = `translate(${dx}px, ${dy}px)`;

    // Convert to -1..1 with a small "dead zone" in the middle so a resting
    // thumb doesn't make the player creep.
    const nx = applyDeadZone(dx / r, 0.2);
    const ny = applyDeadZone(dy / r, 0.2);
    this.input.setStick(nx, ny);

    // Also press digital actions, so games can use isDown('left') etc.
    this.input.setVirtual('left', nx < -0.3);
    this.input.setVirtual('right', nx > 0.3);
    this.input.setVirtual('up', ny < -0.5);
    this.input.setVirtual('down', ny > 0.5);
  }

  _releaseStick() {
    const s = this.stick;
    if (!s || s.pointerId === null) return;
    s.pointerId = null;
    s.knob.style.transform = '';
    s.base.style.left = '';
    s.base.style.top = '';
    s.base.classList.add('tc-rest');
    this.input.setStick(0, 0);
    for (const a of ['left', 'right', 'up', 'down']) this.input.setVirtual(a, false);
  }

  // ------------------------------------------------------------------- buttons

  _createButton({ action, label = '', className = '' }, parent) {
    const el = document.createElement('div');
    el.className = 'tc-btn ' + className;
    el.textContent = label;
    parent.appendChild(el);

    const pointers = new Set(); // which fingers are on this button
    const sync = () => {
      const down = pointers.size > 0;
      el.classList.toggle('tc-pressed', down);
      this.input.setVirtual(action, down);
    };

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pointers.add(e.pointerId);
      sync();
    });
    const up = (e) => { pointers.delete(e.pointerId); sync(); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);

    this.buttons.push({ action, pointers, sync });
  }

  _releaseEverything() {
    this._releaseStick();
    for (const b of this.buttons) {
      b.pointers.clear();
      b.sync();
    }
  }
}

/** Values within ±dz become 0; the rest is rescaled so it still reaches ±1. */
function applyDeadZone(v, dz) {
  v = Math.max(-1, Math.min(1, v));
  if (Math.abs(v) < dz) return 0;
  return Math.sign(v) * (Math.abs(v) - dz) / (1 - dz);
}
