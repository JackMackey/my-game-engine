// =============================================================================
// main.js — the demo's entry point (loaded by ../index.html)
// =============================================================================
// 1. Create the Game with key bindings and touch controls.
// 2. Start with a LoadingScene that queues and loads every asset.
// 3. When loading finishes, switch to the TitleScene.
// =============================================================================

import { Game, Scene } from '../engine/index.js';
import { makePlayerSheet, makeEnemySheet, makeCoinSheet, makeTileSheet, makeHeartSheet } from './art.js';
import { makeSoundURLs } from './sounds.js';
import { initResources } from './resources.js';
import { TitleScene } from './title-scene.js';

showErrorsOnScreen();

const game = new Game({
  canvas: document.getElementById('game'),
  viewHeight: 240,          // about 15 tiles of 16px tall
  background: '#1a1c2c',
  // action -> keyboard keys (KeyboardEvent.code names)
  bindings: {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    jump: ['Space', 'KeyZ', 'ArrowUp', 'KeyW', 'KeyK'],
    run: ['ShiftLeft', 'ShiftRight', 'KeyX', 'KeyJ'],
    start: ['Enter'],
    mute: ['KeyM'],
  },
  // On-screen controls (only shown on touch screens)
  touchControls: {
    joystick: true,
    buttons: [
      { action: 'jump', label: 'A' },
      { action: 'run', label: 'B' },
      { action: 'mute', label: '♪', position: 'top' },
    ],
  },
  rotateMessage: 'Turn your phone sideways to play',
});

// -----------------------------------------------------------------------------
// LoadingScene: queue every asset, load them, show a progress bar meanwhile.
// -----------------------------------------------------------------------------
class LoadingScene extends Scene {
  enter() {
    this.progress = 0;
    this.error = null;

    // Our art is generated, so we turn each canvas into a data: URL. With real
    // files you'd write: assets.addImage('player', 'demo/images/player.png')
    const images = {
      player: makePlayerSheet(),
      enemy: makeEnemySheet(),
      coin: makeCoinSheet(),
      tiles: makeTileSheet(),
      heart: makeHeartSheet(),
    };
    for (const [name, canvas] of Object.entries(images)) {
      this.assets.addImage(name, canvas.toDataURL());
    }

    for (const [name, url] of Object.entries(makeSoundURLs())) {
      this.assets.addSound(name, url);
    }

    this.assets.loadAll((p) => { this.progress = p; })
      .then(() => {
        initResources(this.game);
        this.game.setScene(new TitleScene());
      })
      .catch((err) => {
        this.error = err.message;
        console.error(err);
      });
  }

  drawHUD(r) {
    const w = 120;
    const x = (r.width - w) / 2;
    const y = r.height / 2;
    if (this.error) {
      r.text('Loading failed: ' + this.error, r.width / 2, y, { size: 7, align: 'center', color: '#e43b44' });
      return;
    }
    r.text('LOADING', r.width / 2, y - 14, { size: 8, align: 'center' });
    r.rect(x, y, w, 6, '#333c57');
    r.rect(x, y, w * this.progress, 6, '#feae34');
  }
}

game.start(new LoadingScene());

// Expose for tinkering in the browser console: try `game.debug = true`.
window.game = game;

// -----------------------------------------------------------------------------
// Phones have no developer console handy, so print any crash on the page.
// -----------------------------------------------------------------------------
function showErrorsOnScreen() {
  const show = (msg) => {
    let box = document.getElementById('error-box');
    if (!box) {
      box = document.createElement('pre');
      box.id = 'error-box';
      box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:999;margin:0;padding:8px;' +
        'background:rgba(120,0,0,.9);color:#fff;font:12px monospace;white-space:pre-wrap;max-height:40%;overflow:auto';
      document.body.appendChild(box);
    }
    box.textContent += msg + '\n';
  };
  window.addEventListener('error', (e) => show(`Error: ${e.message} (${e.filename}:${e.lineno})`));
  window.addEventListener('unhandledrejection', (e) => show(`Error: ${e.reason && e.reason.message || e.reason}`));
}
