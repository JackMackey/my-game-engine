// =============================================================================
// physics.js — the Body component: velocity, gravity and solid walls
// =============================================================================
//
// Physics in a simple platformer is just two lines of high-school maths,
// repeated every update (dt = seconds per update):
//
//     velocity += acceleration * dt     (gravity speeds you up when falling)
//     position += velocity * dt         (speed moves you)
//
// This is called "Euler integration". Units: game units (pixels) and seconds,
// so vx = 90 means "90 pixels per second to the right".
//
// After moving, the Body asks collision.js to push it out of walls, and
// records what it touched. Your own components read `body.onGround` to decide
// whether jumping is allowed, and set `body.vx` / `body.vy` to move.
// =============================================================================

import { Component } from './entity.js';
import { moveAndCollide } from './collision.js';

export class Body extends Component {
  /**
   * @param {object} [opts]
   * @param {number} [opts.gravity=900]   downward acceleration, units/s²
   * @param {number} [opts.maxFall=500]   terminal velocity, units/s
   * @param {boolean} [opts.collides=true]  stop at the scene's tilemap?
   */
  constructor({ gravity = 900, maxFall = 500, collides = true } = {}) {
    super();
    this.vx = 0;
    this.vy = 0;
    this.gravity = gravity;
    this.maxFall = maxFall;
    this.collides = collides;

    // Results of the last update — read these from other components.
    this.onGround = false;
    this.hitCeiling = false;
    this.hitWall = 0; // -1 = wall on the left, 1 = on the right, 0 = none
  }

  update(dt) {
    const e = this.entity;

    // 1) Gravity changes velocity.
    this.vy = Math.min(this.vy + this.gravity * dt, this.maxFall);

    // 2) Velocity changes position (with collision).
    const tilemap = this.collides && e.scene ? e.scene.tilemap : null;
    const hit = moveAndCollide(e, this.vx * dt, this.vy * dt, tilemap);

    // 3) React to what we hit.
    this.onGround = hit.bottom;
    this.hitCeiling = hit.top;
    this.hitWall = hit.left ? -1 : hit.right ? 1 : 0;
    if (hit.bottom || hit.top) this.vy = 0;
    if (hit.left || hit.right) this.vx = 0;
  }
}
