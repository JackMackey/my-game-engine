// =============================================================================
// play-scene.js — the actual level
// =============================================================================
// This is where the engine pieces meet:
//   Tilemap   -> solid ground built from level.js
//   Entities  -> player, enemy, coins, each made from components
//   Collision -> overlaps() for player-vs-coin and player-vs-enemy
//   Camera    -> follows the player, clamped to the level
//   Audio     -> music loop + sound effects
//   Input     -> read by PlayerController; 'mute' handled here
// =============================================================================

import { Scene, Entity, Sprite, Body, Tilemap, overlaps } from '../engine/index.js';
import { LEVEL, TILE, parseLevel } from './level.js';
import { PlayerController, Patrol, Sparkle } from './components.js';
import { res, playSound } from './resources.js';
import { drawBackground } from './background.js';
import { EndScene } from './end-scene.js';

const TS = 16; // tile size
const START_LIVES = 3;

export class PlayScene extends Scene {
  enter() {
    // ---- Level geometry ----
    const level = parseLevel(LEVEL);
    this.tilemap = new Tilemap({
      cols: level.cols,
      rows: level.rows,
      tileSize: TS,
      tileset: res.sheets.tiles,
      data: level.data,
      solid: [TILE.GRASS, TILE.DIRT, TILE.BRICK],
    });

    // ---- Spawn entities listed in the level ----
    for (const s of level.spawns) {
      if (s.type === 'player') this.player = this.add(this.makePlayer(s.col * TS + 3, s.row * TS + 2));
      if (s.type === 'enemy') this.add(this.makeEnemy(s.col * TS + 2, s.row * TS + 6));
      if (s.type === 'coin') this.add(this.makeCoin(s.col * TS + 3, s.row * TS + 3));
    }
    this.controller = this.player.get(PlayerController);
    this.lastSafe = { x: this.player.x, y: this.player.y };

    // ---- Game state ----
    this.lives = START_LIVES;
    this.coinsTotal = this.findAll('coin').length;
    this.coins = 0;
    this.endTimer = -1; // counts down to the end screen once we win/lose

    // ---- Camera ----
    this.camera.follow(this.player, { smoothing: 0.12, offsetY: -20 });
    this.camera.setBounds(0, 0, this.tilemap.widthPx, this.tilemap.heightPx);

    // ---- Sound and controls ----
    this.music = playSound('music', { loop: true, volume: 0.6 });
    if (this.game.touch) this.game.touch.setVisible(true);
  }

  exit() {
    this.music.stop();
  }

  // --------------------------------------------------------- entity factories
  // Each entity = a collision box + a list of components. Order matters:
  // the "brain" decides velocity, then Body moves, then Sprite animates.

  makePlayer(x, y) {
    return new Entity({ x, y, width: 10, height: 14, tags: ['player'], z: 2 })
      .add(new PlayerController(this.input, { jump: () => playSound('jump', { volume: 0.8 }) }))
      .add(new Body({ gravity: 900, maxFall: 480 }))
      .add(new Sprite(res.sheets.player, res.anims.player, { offsetX: -3, offsetY: -2 }));
  }

  makeEnemy(x, y) {
    return new Entity({ x, y, width: 12, height: 10, tags: ['enemy'], z: 1 })
      .add(new Patrol(35))
      .add(new Body())
      .add(new Sprite(res.sheets.enemy, res.anims.enemy, { offsetX: -2, offsetY: -5 }));
  }

  makeCoin(x, y) {
    const coin = new Entity({ x, y, width: 10, height: 10, tags: ['coin'] })
      .add(new Sprite(res.sheets.coin, res.anims.coin, { offsetX: -1, offsetY: -1 }));
    // Start each coin at a different point in its spin so they don't all
    // rotate in perfect sync (looks more alive).
    coin.get(Sprite).time = (x * 0.013) % 1;
    return coin;
  }

  // ------------------------------------------------------------------ rules

  update(dt) {
    if (this.input.wasPressed('mute')) this.audio.toggleMute();

    // Waiting to show the end screen?
    if (this.endTimer >= 0) {
      this.endTimer -= dt;
      if (this.endTimer < 0) {
        this.game.setScene(new EndScene({
          won: this.coins === this.coinsTotal,
          coins: this.coins,
          total: this.coinsTotal,
          time: this.time,
        }));
      }
      return;
    }

    const player = this.player;

    // Remember the last place we stood, to respawn there after falling.
    if (player.get(Body).onGround) this.lastSafe = { x: player.x, y: player.y };

    // Player vs coins
    for (const coin of this.findAll('coin')) {
      if (overlaps(player, coin)) {
        coin.destroy();
        this.coins++;
        playSound('coin', { volume: 0.7 });
        this.add(new Entity({ x: coin.x, y: coin.y, width: 10, height: 10, z: 3 }).add(new Sparkle()));
        if (this.coins === this.coinsTotal) {
          playSound('win');
          this.endTimer = 0.8;
        }
      }
    }

    // Player vs enemy
    for (const enemy of this.findAll('enemy')) {
      if (this.controller.canBeHurt && overlaps(player, enemy)) {
        this.controller.hurt(enemy.centerX);
        this.loseLife();
      }
    }

    // Fell into a pit?
    if (player.y > this.tilemap.heightPx + 32) {
      this.loseLife();
      if (this.lives > 0) {
        player.moveTo(this.lastSafe.x, this.lastSafe.y);
        player.get(Body).vx = player.get(Body).vy = 0;
        this.controller.invincible = 1.6;
        this.camera.snapToTarget(this.renderer.width, this.renderer.height);
      }
    }
  }

  loseLife() {
    this.lives--;
    playSound('hurt');
    this.camera.shake(3, 0.3);
    if (this.lives <= 0) {
      this.endTimer = 1.0;
      this.music.stop();
    }
  }

  // ---------------------------------------------------------------- drawing

  drawBackground(r, alpha) {
    drawBackground(r, this.camera.renderX(alpha), this.time);
  }

  drawHUD(r) {
    // Hearts
    for (let i = 0; i < START_LIVES; i++) {
      res.sheets.heart.draw(r, i < this.lives ? 0 : 1, 8 + i * 10, 8);
    }
    // Coin counter
    res.sheets.coin.draw(r, 0, 42, 5);
    r.text(`${this.coins}/${this.coinsTotal}`, 57, 6, { size: 10, shadow: '#262b44' });

    if (this.audio.muted) r.text('MUTED', 8, 20, { size: 7, color: '#262b44' });
  }
}
