// =============================================================================
// dungeon-scene.js — one room, tap-to-move, turn by turn
// =============================================================================
//
// TURN-BASED, BUT DRAWN SMOOTHLY
// The engine runs 60 updates per second, but the *game* only advances when
// the player acts. Two separate ideas:
//
//   game state  — the player's tile (col, row) and the turn counter. These
//                 change instantly, once per action.
//   animation   — the player's pixel position (x, y) slides towards the
//                 tile over CONFIG.STEP_TIME seconds, purely for looks.
//
// TAP-TO-MOVE
// Tap a tile -> find a path (grid.js) -> take one step per turn until you
// arrive. Tapping again mid-walk picks a new destination; tapping yourself
// stops.
//
// Every action ends with endTurn(). Right now nothing else happens there, but
// that's where monsters will take their turns later.
// =============================================================================

import { Scene, Entity, Sprite, SpriteSheet, Animation } from '../engine/index.js';
import { CONFIG } from './config.js';
import { DungeonGrid, TILE } from './grid.js';

const TS = CONFIG.TILE_SIZE;

// A temporary hand-made room ('#' wall, '.' floor, '@' start).
// Procedural generation will replace this in a later step.
const ROOM = [
  '########################',
  '#......................#',
  '#..##..........##......#',
  '#..##..........##......#',
  '#......................#',
  '#.........######.......#',
  '#..@......#............#',
  '#.........#....##......#',
  '#.........#....##......#',
  '#..##.....#............#',
  '#..##..................#',
  '#......................#',
  '########################',
];

export class DungeonScene extends Scene {
  enter() {
    this.grid = DungeonGrid.fromText(ROOM);
    this.img = {
      floor: this.assets.image('floor'),
      wall: this.assets.image('wall'),
    };

    // ---- The player ----
    const start = this.grid.start;
    this.player = this.add(new Entity({ x: start.col * TS, y: start.row * TS, width: TS, height: TS, z: 1 })
      .add(new Sprite(new SpriteSheet(this.assets.image('player'), TS, TS), { idle: new Animation([0]) })));
    this.player.col = start.col; // the player's tile: this is the real game state
    this.player.row = start.row;

    // ---- Turn state ----
    this.turn = 0;
    this.path = [];        // tiles still to walk through
    this.walk = null;      // the step currently being animated
    this.blocked = null;   // a tile we couldn't reach, flashed briefly

    // ---- Camera ----
    this.camera.follow(this.player, { smoothing: 0.2 });
    this.camera.setBounds(0, 0, this.grid.cols * TS, this.grid.rows * TS);
  }

  update(dt) {
    this.handleTaps();
    this.animateWalk(dt);

    // Not mid-step and still somewhere to go? Take the next step (one turn).
    if (!this.walk && this.path.length > 0) this.stepTo(this.path.shift());

    if (this.blocked) {
      this.blocked.time -= dt;
      if (this.blocked.time <= 0) this.blocked = null;
    }
  }

  // ------------------------------------------------------------------ input

  handleTaps() {
    for (const tap of this.worldTaps()) {
      const col = Math.floor(tap.x / TS);
      const row = Math.floor(tap.y / TS);

      if (col === this.player.col && row === this.player.row) {
        this.path = []; // tapped yourself: stop walking
        continue;
      }

      // Plan from where the player will be once the current step finishes.
      const from = { col: this.player.col, row: this.player.row };
      const path = this.grid.findPath(from, { col, row }, CONFIG.ALLOW_DIAGONALS);
      if (path) {
        this.path = path;
        this.blocked = null;
      } else {
        this.path = [];
        this.blocked = { col, row, time: 0.4 }; // wall or unreachable
      }
    }
  }

  // ------------------------------------------------------------------ turns

  /** The player's action for this turn: move one tile. */
  stepTo(tile) {
    const p = this.player;
    // Game state changes instantly...
    p.col = tile.col;
    p.row = tile.row;
    // ...and the animation catches up over the next few frames.
    this.walk = { fromX: p.x, fromY: p.y, toX: tile.col * TS, toY: tile.row * TS, t: 0 };
    this.endTurn();
  }

  /** Everything that happens after the player acts. */
  endTurn() {
    this.turn++;
    // Later: monsters act here, status effects tick, etc.
  }

  animateWalk(dt) {
    const w = this.walk;
    if (!w) return;
    w.t = Math.min(1, w.t + dt / CONFIG.STEP_TIME);
    this.player.x = w.fromX + (w.toX - w.fromX) * w.t;
    this.player.y = w.fromY + (w.toY - w.fromY) * w.t;
    if (w.t >= 1) this.walk = null;
  }

  // ---------------------------------------------------------------- drawing

  drawBackground(r) {
    r.rect(0, 0, r.width, r.height, '#000');
  }

  render(r, alpha) {
    // Draw the map, path and markers in world space, then let the engine draw
    // entities and the HUD as usual.
    this.drawBackground(r, alpha);
    r.pushCamera(this.camera, alpha);
    this.drawMap(r);
    this.drawPath(r);
    for (const e of this.entities) e.draw(r, alpha);
    r.popCamera();
    this.drawHUD(r);
  }

  drawMap(r) {
    // Only draw tiles the camera can see.
    const cam = this.camera;
    const c0 = Math.max(0, Math.floor(cam.x / TS));
    const r0 = Math.max(0, Math.floor(cam.y / TS));
    const c1 = Math.min(this.grid.cols - 1, Math.floor((cam.x + cam.viewWidth) / TS) + 1);
    const r1 = Math.min(this.grid.rows - 1, Math.floor((cam.y + cam.viewHeight) / TS) + 1);
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const image = this.grid.get(col, row) === TILE.WALL ? this.img.wall : this.img.floor;
        r.drawFrame(image, 0, 0, TS, TS, col * TS, row * TS);
      }
    }
  }

  drawPath(r) {
    // Small dots for the route, an outline on the destination.
    for (let i = 0; i < this.path.length; i++) {
      const t = this.path[i];
      if (i === this.path.length - 1) {
        r.strokeRect(t.col * TS + 2, t.row * TS + 2, TS - 4, TS - 4, '#fee761', 2);
      } else {
        r.rect(t.col * TS + TS / 2 - 2, t.row * TS + TS / 2 - 2, 4, 4, 'rgba(254,231,97,0.6)');
      }
    }
    if (this.blocked) {
      const b = this.blocked;
      r.strokeRect(b.col * TS + 2, b.row * TS + 2, TS - 4, TS - 4, '#e43b44', 2);
    }
  }

  drawHUD(r) {
    r.text(`Turn ${this.turn}`, 8, 8, { size: 10, shadow: '#000' });
    if (this.turn === 0) {
      r.text('Tap a tile to walk there', r.width / 2, r.height - 18, { size: 10, align: 'center', shadow: '#000' });
    }
  }
}
