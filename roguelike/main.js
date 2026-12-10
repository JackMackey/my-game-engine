// =============================================================================
// main.js — the roguelike's entry point (loaded by index.html in this folder)
// =============================================================================

import { Game, Scene } from '../engine/index.js';
import { CONFIG } from './config.js';
import { DungeonScene } from './dungeon-scene.js';

showErrorsOnScreen();

const game = new Game({
  canvas: document.getElementById('game'),
  viewHeight: CONFIG.VIEW_HEIGHT,
  background: '#000',
  // Played entirely by tapping/clicking: no key bindings, no on-screen pad.
  touchControls: null,
  rotateMessage: 'Turn your phone sideways to play',
});

// -----------------------------------------------------------------------------
// Loading: every image is a file in roguelike/art/. To use your own drawing,
// replace the file with a 32×32 PNG of the same name.
// -----------------------------------------------------------------------------
const ART = ['floor', 'wall', 'player'];

class LoadingScene extends Scene {
  enter() {
    for (const name of ART) this.assets.addImage(name, `art/${name}.png`);
    this.assets.loadAll()
      .then(() => this.game.setScene(new DungeonScene()))
      .catch((err) => { this.error = err.message; });
  }
  drawHUD(r) {
    r.text(this.error ? 'Loading failed: ' + this.error : 'Loading...', r.width / 2, r.height / 2,
      { size: 10, align: 'center', color: this.error ? '#e43b44' : '#fff' });
  }
}

game.start(new LoadingScene());
window.game = game; // for poking at in the browser console

// Phones have no developer console handy, so print any crash on the page.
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
