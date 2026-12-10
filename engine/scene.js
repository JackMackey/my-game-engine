// =============================================================================
// scene.js — a Scene is one "screen" of your game
// =============================================================================
//
// A title screen, a level, a game-over screen: each is a Scene. Exactly one
// scene is active at a time; switch with `game.setScene(new OtherScene())`.
//
// A scene owns:
//   - a list of entities
//   - a camera
//   - optionally a tilemap (the solid level geometry)
//
// Make your own scene by extending this class and overriding the "hooks":
//
//   enter()                  set things up (game, input, audio are ready here)
//   exit()                   clean up (stop music...)
//   update(dt)               game rules, runs after all entities updated
//   drawBackground(r, alpha) screen-space drawing behind the world
//   drawHUD(r, alpha)        screen-space drawing in front (score, lives...)
//
// You don't call step()/render() yourself; the Game does that.
// =============================================================================

import { Camera } from './camera.js';

export class Scene {
  constructor() {
    this.game = null; // set by the Game before enter() is called
    this.entities = [];
    this.camera = new Camera();
    this.tilemap = null;
    this.time = 0; // seconds since this scene started
  }

  // Shortcuts so scenes can write `this.input` instead of `this.game.input`.
  get input() { return this.game.input; }
  get audio() { return this.game.audio; }
  get assets() { return this.game.assets; }
  get renderer() { return this.game.renderer; }

  // --------------------------------------------------------- hooks to override
  enter() {}
  exit() {}
  update(dt) {}
  drawBackground(renderer, alpha) {}
  drawHUD(renderer, alpha) {}

  /**
   * Every tap/click since the last update, as WORLD coordinates
   * (the same coordinates your entities and tiles use).
   *   CSS pixels --(renderer.cssToGame)--> screen units --(camera)--> world
   */
  worldTaps() {
    return this.input.getTaps().map((t) => {
      const s = this.renderer.cssToGame(t.x, t.y);
      return this.camera.screenToWorld(s.x, s.y);
    });
  }

  // ------------------------------------------------------------ entity helpers

  /** Add an entity to the scene and return it. */
  add(entity) {
    entity.scene = this;
    this.entities.push(entity);
    return entity;
  }

  /** All living entities with a tag. */
  findAll(tag) {
    return this.entities.filter((e) => !e.dead && e.has(tag));
  }

  /** The first living entity with a tag (or null). */
  find(tag) {
    return this.entities.find((e) => !e.dead && e.has(tag)) || null;
  }

  // -------------------------------------------------- called by the Game only

  /** One fixed-timestep update of the whole scene. */
  step(dt) {
    this.time += dt;

    // Remember positions before moving, for interpolation.
    for (const e of this.entities) {
      e.prevX = e.x;
      e.prevY = e.y;
    }

    // Update entities. We loop over a copy so entities spawned during the
    // update (e.g. a sparkle) don't get updated until next step.
    for (const e of this.entities.slice()) {
      if (!e.dead) e.update(dt);
    }

    // Scene-wide rules (collisions between entities, win/lose checks...).
    this.update(dt);

    // Remove destroyed entities.
    this.entities = this.entities.filter((e) => !e.dead);

    this.camera.update(dt, this.renderer.width, this.renderer.height);
  }

  /** Draw the whole scene. */
  render(r, alpha) {
    this.drawBackground(r, alpha);

    r.pushCamera(this.camera, alpha); // ---- world space from here ----
    if (this.tilemap) this.tilemap.draw(r, this.camera);
    // Draw lower z first. (sort() is stable, so equal z keeps insertion order.)
    const sorted = this.entities.slice().sort((a, b) => a.z - b.z);
    for (const e of sorted) e.draw(r, alpha);
    if (this.game.debug) {
      // Add ?debug to the URL to see every collision box.
      for (const e of sorted) r.strokeRect(e.x, e.y, e.width, e.height, '#0f0');
    }
    r.popCamera(); // ---- back to screen space ----

    this.drawHUD(r, alpha);
  }
}
