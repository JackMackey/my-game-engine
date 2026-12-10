// =============================================================================
// camera.js — which part of the world is on screen
// =============================================================================
//
// The camera is just a rectangle in world space: its top-left (x, y) and the
// size of the screen in game units. The renderer shifts all world drawing by
// (-x, -y), so whatever is inside the rectangle ends up on screen.
//
// FOLLOWING: each update the camera moves a fraction of the way towards the
// target ("lerp" = linear interpolation). Moving 15% of the remaining distance
// each step gives a smooth ease-out that never overshoots.
//
// BOUNDS: we clamp the camera to the level so you never see past its edges.
//
// SHAKE: a few frames of random offset make hits feel punchy.
// =============================================================================

export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.prevX = 0;
    this.prevY = 0;
    this.viewWidth = 0;
    this.viewHeight = 0;

    this.target = null;   // an entity to follow
    this.smoothing = 0.15; // 0..1 fraction of the distance moved per 1/60 s
    this.offsetX = 0;      // look a bit ahead/above the target
    this.offsetY = 0;
    this.bounds = null;    // { x, y, width, height } or null for no limits

    this.shakeTime = 0;
    this.shakeStrength = 0;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  follow(entity, { smoothing = 0.15, offsetX = 0, offsetY = 0 } = {}) {
    this.target = entity;
    this.smoothing = smoothing;
    this.offsetX = offsetX;
    this.offsetY = offsetY;
  }

  setBounds(x, y, width, height) {
    this.bounds = { x, y, width, height };
  }

  shake(strength = 3, time = 0.25) {
    this.shakeStrength = strength;
    this.shakeTime = time;
  }

  /** Jump straight to the target with no smoothing (e.g. when a level starts). */
  snapToTarget(viewWidth, viewHeight) {
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    if (this.target) {
      const [tx, ty] = this._desired();
      this.x = tx;
      this.y = ty;
    }
    this._clamp();
    this.prevX = this.x;
    this.prevY = this.y;
  }

  update(dt, viewWidth, viewHeight) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;

    if (this.target) {
      const [tx, ty] = this._desired();
      // Make smoothing independent of the update rate: "smoothing per 1/60 s".
      const k = 1 - Math.pow(1 - this.smoothing, dt * 60);
      this.x += (tx - this.x) * k;
      this.y += (ty - this.y) * k;
    }
    this._clamp();

    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      this.shakeX = (Math.random() * 2 - 1) * this.shakeStrength;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeStrength;
    } else {
      this.shakeX = this.shakeY = 0;
    }
  }

  /** Interpolated position used for drawing (see loop.js for why). */
  renderX(alpha) { return this.prevX + (this.x - this.prevX) * alpha + this.shakeX; }
  renderY(alpha) { return this.prevY + (this.y - this.prevY) * alpha + this.shakeY; }

  /**
   * Convert a screen-space point (game units, 0,0 = top-left of the screen)
   * into a world-space point, by adding where the camera is looking.
   */
  screenToWorld(x, y) {
    return { x: x + this.x, y: y + this.y };
  }

  /** Is a box {x,y,width,height} at least partly on screen? */
  sees(box) {
    return box.x + box.width > this.x && box.x < this.x + this.viewWidth &&
           box.y + box.height > this.y && box.y < this.y + this.viewHeight;
  }

  // Where the camera's top-left should be to centre the target.
  _desired() {
    const t = this.target;
    return [
      t.x + t.width / 2 - this.viewWidth / 2 + this.offsetX,
      t.y + t.height / 2 - this.viewHeight / 2 + this.offsetY,
    ];
  }

  _clamp() {
    const b = this.bounds;
    if (!b) return;
    // Horizontally: if the level is narrower than the screen, centre it.
    if (b.width <= this.viewWidth) this.x = b.x + (b.width - this.viewWidth) / 2;
    else this.x = Math.max(b.x, Math.min(this.x, b.x + b.width - this.viewWidth));
    // Vertically: if the level is shorter than the screen, keep the *bottom*
    // of the level at the bottom of the screen (extra space appears as sky).
    if (b.height <= this.viewHeight) this.y = b.y + b.height - this.viewHeight;
    else this.y = Math.max(b.y, Math.min(this.y, b.y + b.height - this.viewHeight));
  }
}
