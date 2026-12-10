// =============================================================================
// title-scene.js — "tap to start"
// =============================================================================
// The title screen has a hidden job: on iPhone, sound can only start after the
// player touches the screen. Asking them to tap to start means audio is
// already unlocked by the time the level (and its music) begins.
// =============================================================================

import { Scene, Entity, Sprite } from '../engine/index.js';
import { res } from './resources.js';
import { drawBackground } from './background.js';
import { PlayScene } from './play-scene.js';

export class TitleScene extends Scene {
  enter() {
    if (this.game.touch) this.game.touch.setVisible(false);
    // A robot running on the spot, just for show. No Body = no physics.
    this.robot = this.add(new Entity({ width: 16, height: 16 })
      .add(new Sprite(res.sheets.player, res.anims.player)));
    this.robot.get(Sprite).play('run');
  }

  update() {
    // Keep the robot centred even if the screen size changes.
    this.robot.moveTo(Math.round(this.renderer.width / 2 - 8), Math.round(this.renderer.height * 0.5));

    // Ignore input for a moment so a tap from the previous screen doesn't skip this one.
    if (this.time < 0.3) return;
    if (this.input.wasTapped() || this.input.wasPressed('jump') || this.input.wasPressed('start')) {
      this.game.setScene(new PlayScene());
    }
  }

  drawBackground(r) {
    drawBackground(r, this.time * 20, this.time);
  }

  drawHUD(r) {
    const cx = r.width / 2;
    const h = r.height;
    r.text("BOLT'S COIN DASH", cx, h * 0.22, { size: 20, align: 'center', shadow: '#262b44' });
    r.text('Collect every coin. Avoid the slime!', cx, h * 0.36, { size: 8, align: 'center', color: '#262b44' });

    const touch = this.game.touch && this.game.touch.enabled;
    // Blink: visible for the first half of every second.
    if (this.time % 1 < 0.6) {
      r.text(touch ? 'TAP TO START' : 'PRESS SPACE TO START', cx, h * 0.7, { size: 12, align: 'center', shadow: '#262b44' });
    }
    const help = touch
      ? 'Left thumb: move   A: jump   B: run (hold)'
      : 'Arrows/WASD: move   Space/Z: jump   Shift/X: run   M: mute';
    r.text(help, cx, h * 0.84, { size: 7, align: 'center', color: '#262b44' });
  }
}
