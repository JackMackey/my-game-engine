// =============================================================================
// components.js — the demo's own components (behaviours)
// =============================================================================
//
// The engine gives us generic components (Sprite, Body). Game-specific
// behaviour goes into components like these. Each one finds its sibling
// components through `this.entity.get(SomeClass)`.
// =============================================================================

import { Component, Body, Sprite } from '../engine/index.js';

// Moves `value` towards `target` by at most `amount` (never overshoots).
function approach(value, target, amount) {
  return value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);
}

// ---------------------------------------------------------------------------
// PlayerController — turns input into movement, and picks the animation.
// ---------------------------------------------------------------------------
// Platformer "game feel" tricks used here (all tiny, all make a big difference):
//  * Acceleration instead of instant full speed: movement feels weighty.
//  * Variable jump height: let go of jump early for a small hop.
//  * Coyote time: you can still jump for a moment after running off a ledge.
//  * Jump buffering: pressing jump slightly *before* landing still works.

const WALK_SPEED = 95;     // units per second
const RUN_SPEED = 150;     // while holding the run button
const GROUND_ACCEL = 900;  // units per second²
const AIR_ACCEL = 550;
const GROUND_FRICTION = 1100;
const AIR_FRICTION = 250;
const JUMP_SPEED = 360;    // jump height = speed² / (2 × gravity) = 72 units (4.5 tiles)
const JUMP_CUT_SPEED = 140; // max upward speed once jump is released
const COYOTE_TIME = 0.1;   // seconds
const JUMP_BUFFER = 0.12;  // seconds

export class PlayerController extends Component {
  constructor(input, sounds) {
    super();
    this.input = input;
    this.sounds = sounds;   // { jump: () => ..., hurt: () => ... }
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.stunned = 0;       // seconds of no control after being hit
    this.invincible = 0;    // seconds of blinking invulnerability
  }

  /** Knock the player away from `fromX` and make them briefly invincible. */
  hurt(fromX) {
    const e = this.entity;
    const body = e.get(Body);
    const dir = e.centerX < fromX ? -1 : 1;
    body.vx = dir * 160;
    body.vy = -220;
    this.stunned = 0.4;
    this.invincible = 1.6;
  }

  get canBeHurt() {
    return this.invincible <= 0;
  }

  update(dt) {
    const e = this.entity;
    const body = e.get(Body);
    const sprite = e.get(Sprite);
    const input = this.input;

    // Blink while invincible: visible on alternate 1/15ths of a second.
    if (this.invincible > 0) {
      this.invincible -= dt;
      e.visible = this.invincible <= 0 || Math.floor(this.invincible * 15) % 2 === 0;
    }

    if (this.stunned > 0) {
      this.stunned -= dt;
      sprite.play('hurt');
      return; // no control while stunned; Body still applies gravity
    }

    // ---- Horizontal movement ----
    const axis = input.axisX();
    const maxSpeed = input.isDown('run') ? RUN_SPEED : WALK_SPEED;
    if (axis !== 0) {
      const accel = body.onGround ? GROUND_ACCEL : AIR_ACCEL;
      body.vx = approach(body.vx, axis * maxSpeed, accel * dt);
      e.flipX = axis < 0; // art faces right; mirror it when going left
    } else {
      const friction = body.onGround ? GROUND_FRICTION : AIR_FRICTION;
      body.vx = approach(body.vx, 0, friction * dt);
    }

    // ---- Jumping ----
    this.coyote = body.onGround ? COYOTE_TIME : this.coyote - dt;
    this.jumpBuffer = input.wasPressed('jump') ? JUMP_BUFFER : this.jumpBuffer - dt;

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      body.vy = -JUMP_SPEED; // negative y is up on screens
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.sounds.jump();
    }
    // Released jump while still rising? Cut the jump short.
    if (!input.isDown('jump') && body.vy < -JUMP_CUT_SPEED) body.vy = -JUMP_CUT_SPEED;

    // ---- Animation ----
    if (!body.onGround) {
      sprite.play('jump');
    } else if (Math.abs(body.vx) > 5) {
      sprite.play('run');
      sprite.speed = Math.abs(body.vx) / WALK_SPEED; // legs move faster when running
    } else {
      sprite.play('idle');
      sprite.speed = 1;
    }
  }
}

// ---------------------------------------------------------------------------
// Patrol — walk back and forth, turning at walls and at the edge of a ledge.
// ---------------------------------------------------------------------------

export class Patrol extends Component {
  constructor(speed = 35) {
    super();
    this.speed = speed;
    this.dir = -1; // start walking left
  }

  update(dt) {
    const e = this.entity;
    const body = e.get(Body);
    const tilemap = e.scene.tilemap;

    if (body.onGround) {
      // Look at the ground just ahead of our front foot. No ground = ledge.
      const aheadX = this.dir > 0 ? e.right + 1 : e.x - 1;
      const groundAhead = tilemap.isSolidAt(aheadX, e.bottom + 1);
      if (!groundAhead || body.hitWall === this.dir) this.dir *= -1;
    }
    body.vx = this.dir * this.speed;
    e.flipX = this.dir < 0;
  }
}

// ---------------------------------------------------------------------------
// Sparkle — a short-lived burst of particles, drawn with plain shapes.
// Shows that a component can draw itself without any sprite at all.
// ---------------------------------------------------------------------------

export class Sparkle extends Component {
  constructor(color = '#fee761', lifetime = 0.35) {
    super();
    this.color = color;
    this.lifetime = lifetime;
    this.age = 0;
  }

  update(dt) {
    this.age += dt;
    if (this.age >= this.lifetime) this.entity.destroy(); // remove itself when done
  }

  draw(r) {
    const e = this.entity;
    const t = this.age / this.lifetime;   // 0 -> 1 over its life
    const dist = 3 + t * 10;              // particles fly outwards
    const size = Math.max(1, 3 * (1 - t)); // ...and shrink
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const x = e.centerX + Math.cos(angle) * dist - size / 2;
      const y = e.centerY + Math.sin(angle) * dist - size / 2;
      r.rect(r.snap(x), r.snap(y), size, size, this.color);
    }
  }
}
