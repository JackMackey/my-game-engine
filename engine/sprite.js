// =============================================================================
// sprite.js — sprite sheets and frame-based animation
// =============================================================================
//
// A SPRITE SHEET is one image containing many same-sized pictures ("frames")
// in a grid. Frames are numbered left-to-right, top-to-bottom:
//
//     +----+----+----+----+
//     | 0  | 1  | 2  | 3  |     e.g. 0-1 = idle, 2-5 = run, 6 = jump
//     +----+----+----+----+
//     | 4  | 5  | 6  | ...
//
// An ANIMATION is a list of frame numbers plus a speed (frames per second).
// Animation is just a flip-book: show frame A for a moment, then frame B...
//
// The SPRITE component owns a set of named animations and plays one at a
// time; it draws itself at its entity's position.
// =============================================================================

import { Component } from './entity.js';

export class SpriteSheet {
  /**
   * @param {HTMLImageElement|HTMLCanvasElement} image
   * @param {number} frameWidth
   * @param {number} frameHeight
   */
  constructor(image, frameWidth, frameHeight) {
    this.image = image;
    this.frameWidth = frameWidth;
    this.frameHeight = frameHeight;
    this.columns = Math.max(1, Math.floor(image.width / frameWidth));
  }

  /** Draw frame number `frame` with its top-left at (x, y). */
  draw(renderer, frame, x, y, flipX = false) {
    const sx = (frame % this.columns) * this.frameWidth;
    const sy = Math.floor(frame / this.columns) * this.frameHeight;
    renderer.drawFrame(this.image, sx, sy, this.frameWidth, this.frameHeight, x, y, flipX);
  }
}

export class Animation {
  /**
   * @param {number[]} frames  frame numbers in the sheet, e.g. [2, 3, 4, 5]
   * @param {number} [fps=8]   frames per second
   * @param {boolean} [loop=true]  false = stop on the last frame
   */
  constructor(frames, fps = 8, loop = true) {
    this.frames = frames;
    this.fps = fps;
    this.loop = loop;
  }
}

export class Sprite extends Component {
  /**
   * @param {SpriteSheet} sheet
   * @param {Object<string, Animation>} animations  e.g. { idle: new Animation([0,1], 2) }
   * @param {object} [opts]
   * @param {number} [opts.offsetX=0]  where to draw relative to the entity box.
   * @param {number} [opts.offsetY=0]  (Art is often bigger than the hitbox.)
   */
  constructor(sheet, animations, { offsetX = 0, offsetY = 0 } = {}) {
    super();
    this.sheet = sheet;
    this.animations = animations;
    this.offsetX = offsetX;
    this.offsetY = offsetY;
    this.speed = 1;        // multiply animation speed (e.g. run faster)
    this.current = null;   // name of the playing animation
    this.time = 0;         // seconds since it started
    this.finished = false; // true when a non-looping animation reached its end
    this.play(Object.keys(animations)[0]);
  }

  /** Switch animation. Calling play() with the one already playing does nothing. */
  play(name, restart = false) {
    if (name === this.current && !restart) return;
    if (!this.animations[name]) throw new Error(`No animation called "${name}"`);
    this.current = name;
    this.time = 0;
    this.finished = false;
  }

  /** The sheet frame number to show right now. */
  get frame() {
    const anim = this.animations[this.current];
    let i = Math.floor(this.time * anim.fps);
    if (anim.loop) {
      i %= anim.frames.length;
    } else if (i >= anim.frames.length) {
      i = anim.frames.length - 1;
      this.finished = true;
    }
    return anim.frames[i];
  }

  update(dt) {
    this.time += dt * this.speed;
  }

  draw(renderer, alpha) {
    const e = this.entity;
    this.sheet.draw(
      renderer,
      this.frame,
      e.renderX(alpha) + this.offsetX,
      e.renderY(alpha) + this.offsetY,
      e.flipX,
    );
  }
}
