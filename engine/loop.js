// =============================================================================
// loop.js — the game loop
// =============================================================================
//
// Every game is, at heart, one loop that runs forever:
//
//     while (playing) { readInput(); update(); draw(); }
//
// In a browser we can't write a literal `while` loop (it would freeze the
// page), so instead we ask the browser to call us once per screen refresh with
// `requestAnimationFrame` (rAF). That's usually 60 times a second, but it can
// be 120 on ProMotion iPhones/iPads, 144 on gaming monitors, or fewer when the
// phone is busy.
//
// WHY A *FIXED* TIMESTEP?
// If we moved things by "speed × time since last frame" with a different time
// every frame, physics would behave slightly differently on every device (a
// jump might be a few pixels higher at 30 FPS than at 120 FPS). Instead we run
// the game logic ("update") in fixed slices of exactly `step` seconds
// (1/60 s by default), and the *rendering* happens as often as the screen
// wants. This pattern is famously described in Glenn Fiedler's article
// "Fix Your Timestep!".
//
//   real time:  |----frame----|--frame--|------frame------|
//   updates:    |  u  |  u  |  u  |  u  |  u  |  u  |  u  |
//
// The "accumulator" stores leftover time that wasn't enough for a full step.
// `alpha` (0..1) tells the renderer how far we are between the last update
// and the next one, so it can draw objects smoothly in-between
// (interpolation) — important on 120 Hz screens where we draw twice per update.
// =============================================================================

export class GameLoop {
  /**
   * @param {object}   opts
   * @param {function} opts.update  called with the fixed step (seconds)
   * @param {function} opts.render  called with alpha (0..1) once per frame
   * @param {number}   [opts.step=1/60]  seconds per update
   * @param {number}   [opts.maxFrameTime=0.25]  clamp for huge frame gaps
   */
  constructor({ update, render, step = 1 / 60, maxFrameTime = 0.25 }) {
    this.update = update;
    this.render = render;
    this.step = step;
    this.maxFrameTime = maxFrameTime;

    this.running = false;
    this.accumulator = 0;
    this.lastTime = null; // timestamp of the previous frame (ms)
    this.rafId = 0;

    // Bind once so we can pass `this._frame` to rAF without losing `this`.
    this._frame = this._frame.bind(this);

    // When the tab is hidden, rAF stops. When it comes back, the time gap
    // could be minutes long — forget the old timestamp so we don't try to
    // "catch up" on all those missed updates.
    document.addEventListener('visibilitychange', () => {
      this.lastTime = null;
    });
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = null;
    this.accumulator = 0;
    this.rafId = requestAnimationFrame(this._frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  /** Called by the browser once per screen refresh. `now` is in milliseconds. */
  _frame(now) {
    if (!this.running) return;
    // Ask for the next frame first, so an exception below doesn't kill the loop.
    this.rafId = requestAnimationFrame(this._frame);

    if (this.lastTime === null) this.lastTime = now;
    let frameTime = (now - this.lastTime) / 1000; // ms -> seconds
    this.lastTime = now;

    // If the device hiccuped (e.g. a phone call), don't simulate a huge jump.
    // Without this clamp we could fall into the "spiral of death": too many
    // updates make the frame slow, which demands even more updates next frame.
    if (frameTime > this.maxFrameTime) frameTime = this.maxFrameTime;

    this.accumulator += frameTime;

    // Run as many fixed updates as fit into the accumulated time.
    while (this.accumulator >= this.step) {
      this.update(this.step);
      this.accumulator -= this.step;
    }

    // Draw once, telling the renderer how far we are towards the next update.
    this.render(this.accumulator / this.step);
  }
}
