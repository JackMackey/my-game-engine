// =============================================================================
// game.js — the Game object ties every engine system together
// =============================================================================
//
//   Game
//    ├─ renderer  (canvas drawing, Retina scaling, resizing)
//    ├─ input     (keyboard + touch -> actions)
//    ├─ touch     (on-screen joystick and buttons)
//    ├─ audio     (Web Audio playback, iOS unlock)
//    ├─ assets    (image/sound loader)
//    ├─ loop      (fixed-timestep requestAnimationFrame loop)
//    └─ scene     (the current screen: entities, camera, tilemap)
//
// Each frame the loop calls _update() zero or more times, then _render() once.
// =============================================================================

import { GameLoop } from './loop.js';
import { Renderer } from './renderer.js';
import { Input } from './input.js';
import { TouchControls } from './touch.js';
import { AudioManager } from './audio.js';
import { AssetLoader } from './assets.js';
import { installMobileGuards, OrientationGuard } from './mobile.js';

export class Game {
  /**
   * @param {object} opts
   * @param {HTMLCanvasElement} opts.canvas
   * @param {number} [opts.viewHeight=240]    approx. visible height in game units
   * @param {boolean} [opts.pixelArt=true]
   * @param {number} [opts.step=1/60]          seconds per fixed update
   * @param {string} [opts.background='#000']  clear colour
   * @param {Object<string,string[]>} [opts.bindings]  action -> key codes
   * @param {object|null} [opts.touchControls] options for TouchControls, or null for none
   * @param {string} [opts.rotateMessage]
   */
  constructor({
    canvas,
    viewHeight = 240,
    pixelArt = true,
    step = 1 / 60,
    background = '#000',
    bindings = {},
    touchControls = null,
    rotateMessage,
  }) {
    installMobileGuards();

    this.background = background;
    this.renderer = new Renderer(canvas, { viewHeight, pixelArt });
    this.input = new Input();
    for (const [action, keys] of Object.entries(bindings)) this.input.bind(action, keys);
    this.touch = touchControls ? new TouchControls(this.input, touchControls) : null;
    this.audio = new AudioManager();
    this.assets = new AssetLoader(this.audio);
    this.orientation = new OrientationGuard(rotateMessage);

    // Add ?debug to the page URL to draw collision boxes.
    this.debug = new URLSearchParams(location.search).has('debug');

    this.scene = null;
    this._nextScene = null;

    this.loop = new GameLoop({
      step,
      update: (dt) => this._update(dt),
      render: (alpha) => this._render(alpha),
    });
  }

  /** Start running with the first scene. */
  start(scene) {
    this._switchTo(scene);
    this.loop.start();
  }

  /**
   * Change scene. The switch happens at the start of the next update, so the
   * current scene can finish its update safely.
   */
  setScene(scene) {
    this._nextScene = scene;
  }

  /** True while the phone is held upright (rotate overlay visible). */
  get paused() {
    return this.orientation.blocked;
  }

  _switchTo(scene) {
    if (this.scene) this.scene.exit();
    this.scene = scene;
    scene.game = this;
    scene.enter();
    // Start the camera on its target instead of panning in from (0, 0).
    scene.camera.snapToTarget(this.renderer.width, this.renderer.height);
  }

  _update(dt) {
    if (this._nextScene) {
      const next = this._nextScene;
      this._nextScene = null;
      this._switchTo(next);
    }
    if (this.scene && !this.paused) this.scene.step(dt);
    this.input.endStep();
  }

  _render(alpha) {
    this.renderer.beginFrame(this.background);
    if (this.scene) this.scene.render(this.renderer, alpha);
  }
}
