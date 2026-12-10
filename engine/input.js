// =============================================================================
// input.js — keyboard (and virtual on-screen buttons) mapped to ACTIONS
// =============================================================================
//
// Games shouldn't ask "is the Space key down?". They should ask "is JUMP down?"
// and let a table decide which keys (or touch buttons) mean JUMP. That table is
// called a set of *bindings*, and it makes remapping and touch support easy:
//
//     input.bind('jump', ['Space', 'KeyZ', 'ArrowUp']);
//     if (input.wasPressed('jump')) ...
//
// Three questions you can ask about an action:
//   isDown(a)      — held right now?                 (e.g. running)
//   wasPressed(a)  — went down since the last update? (e.g. start a jump)
//   wasReleased(a) — went up since the last update?
//
// "Since the last update" matters: browser events arrive at random moments,
// but our game logic runs in fixed steps. So we *record* presses as they
// happen, and clear the record at the end of every update (endStep()). That
// way a very quick tap that goes down AND up between two updates still counts.
//
// Key names use `KeyboardEvent.code` ('KeyA', 'ArrowLeft', 'Space', ...),
// which names the physical key, so WASD still works on AZERTY keyboards.
// =============================================================================

export class Input {
  constructor() {
    this.actionKeys = new Map();  // action -> Set of key codes
    this.keyActions = new Map();  // key code -> Set of actions (reverse lookup)
    this.keysDown = new Set();    // key codes currently held
    this.virtualDown = new Set(); // actions held by on-screen buttons

    this.pressed = new Set();     // actions that went down this step
    this.released = new Set();    // actions that went up this step
    this.tapped = false;          // any touch/click anywhere this step
    this.taps = [];               // where those taps happened: [{x, y}] in CSS pixels

    // Analog stick from the touch joystick, each axis -1..1.
    this.stick = { x: 0, y: 0 };

    window.addEventListener('keydown', (e) => this._onKey(e, true));
    window.addEventListener('keyup', (e) => this._onKey(e, false));

    // If the window loses focus while a key is held, we'd never get its keyup
    // and the player would run forever. So release everything on blur.
    window.addEventListener('blur', () => this._releaseAllKeys());

    // Record taps/clicks and where they happened — handy for "tap to start"
    // screens and for games played by tapping the world (see Scene.worldTaps()).
    // Capture phase = we see it even if another element handles it.
    // Only the main mouse button counts; fingers and pens always count.
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.tapped = true;
      this.taps.push({ x: e.clientX, y: e.clientY });
    }, true);
  }

  /** Map an action name to one or more key codes. Can be called many times. */
  bind(action, codes) {
    if (!this.actionKeys.has(action)) this.actionKeys.set(action, new Set());
    for (const code of codes) {
      this.actionKeys.get(action).add(code);
      if (!this.keyActions.has(code)) this.keyActions.set(code, new Set());
      this.keyActions.get(code).add(action);
    }
  }

  isDown(action) {
    if (this.virtualDown.has(action)) return true;
    const codes = this.actionKeys.get(action);
    if (!codes) return false;
    for (const code of codes) if (this.keysDown.has(code)) return true;
    return false;
  }

  wasPressed(action) { return this.pressed.has(action); }
  wasReleased(action) { return this.released.has(action); }

  /** True if the screen was touched/clicked anywhere since the last update. */
  wasTapped() { return this.tapped; }

  /**
   * Every tap since the last update, in CSS pixels from the top-left of the
   * window. Most games want Scene.worldTaps() instead, which converts these
   * into world coordinates.
   */
  getTaps() { return this.taps; }

  /**
   * Horizontal axis, -1 (left) .. +1 (right). Uses the analog joystick when
   * it's being touched, otherwise the 'left'/'right' actions.
   */
  axisX() {
    if (this.stick.x !== 0) return this.stick.x;
    return (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
  }

  axisY() {
    if (this.stick.y !== 0) return this.stick.y;
    return (this.isDown('down') ? 1 : 0) - (this.isDown('up') ? 1 : 0);
  }

  /** Used by the touch controls to hold/release an action. */
  setVirtual(action, down) {
    this._changeActions([action], () => {
      if (down) this.virtualDown.add(action);
      else this.virtualDown.delete(action);
    });
  }

  /** Used by the touch joystick. */
  setStick(x, y) {
    this.stick.x = x;
    this.stick.y = y;
  }

  /** Call after every fixed update: forget this step's presses/releases. */
  endStep() {
    this.pressed.clear();
    this.released.clear();
    this.tapped = false;
    this.taps = [];
  }

  // ---------------------------------------------------------------- internals

  _onKey(e, down) {
    const actions = this.keyActions.get(e.code);
    if (!actions) return; // not a key we care about: let the browser have it
    e.preventDefault();   // stop arrows/space from scrolling the page
    if (down && e.repeat) return; // ignore auto-repeat when a key is held
    this._changeActions(actions, () => {
      if (down) this.keysDown.add(e.code);
      else this.keysDown.delete(e.code);
    });
  }

  /**
   * Run `mutate` (which changes key/button state) and record which actions
   * flipped from up->down or down->up as a result. Doing it this way means
   * holding BOTH Space and Z (both bound to jump) only counts as one press.
   */
  _changeActions(actions, mutate) {
    const before = new Map();
    for (const a of actions) before.set(a, this.isDown(a));
    mutate();
    for (const a of actions) {
      const now = this.isDown(a);
      if (now && !before.get(a)) this.pressed.add(a);
      if (!now && before.get(a)) this.released.add(a);
    }
  }

  _releaseAllKeys() {
    const all = [...this.actionKeys.keys()];
    this._changeActions(all, () => this.keysDown.clear());
  }
}
