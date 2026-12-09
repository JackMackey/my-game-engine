// =============================================================================
// end-scene.js — "You win!" / "Game over" screen
// =============================================================================
// Scenes can receive data through their constructor — here, the results.
// =============================================================================

import { Scene } from '../engine/index.js';
import { playSound } from './resources.js';
import { drawBackground } from './background.js';
import { PlayScene } from './play-scene.js';

export class EndScene extends Scene {
  constructor({ won, coins, total, time }) {
    super();
    this.won = won;
    this.coins = coins;
    this.total = total;
    this.playTime = time;
  }

  enter() {
    if (this.game.touch) this.game.touch.setVisible(false);
    if (!this.won) playSound('lose');
  }

  update() {
    // Wait a second so a button you were still mashing doesn't restart instantly.
    if (this.time < 1) return;
    if (this.input.wasTapped() || this.input.wasPressed('jump') || this.input.wasPressed('start')) {
      this.game.setScene(new PlayScene());
    }
  }

  drawBackground(r) {
    drawBackground(r, this.time * 10, this.time);
  }

  drawHUD(r) {
    const cx = r.width / 2;
    const h = r.height;
    r.text(this.won ? 'YOU WIN!' : 'GAME OVER', cx, h * 0.25, {
      size: 24, align: 'center', color: this.won ? '#fee761' : '#e43b44', shadow: '#262b44',
    });
    r.text(`Coins: ${this.coins} / ${this.total}`, cx, h * 0.45, { size: 10, align: 'center', color: '#262b44' });
    r.text(`Time: ${this.playTime.toFixed(1)} s`, cx, h * 0.53, { size: 10, align: 'center', color: '#262b44' });
    if (this.time > 1 && this.time % 1 < 0.6) {
      const touch = this.game.touch && this.game.touch.enabled;
      r.text(touch ? 'TAP TO PLAY AGAIN' : 'PRESS SPACE TO PLAY AGAIN', cx, h * 0.72, {
        size: 12, align: 'center', shadow: '#262b44',
      });
    }
  }
}
