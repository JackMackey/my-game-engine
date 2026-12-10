// =============================================================================
// resources.js — shared sprite sheets and a sound helper for all scenes
// =============================================================================
// After the AssetLoader finishes, initResources() wraps the loaded images in
// SpriteSheets once, so every scene can reuse them via `res.sheets.player`.
// =============================================================================

import { SpriteSheet, Animation } from '../engine/index.js';

export const res = {
  game: null,
  sheets: {},
  anims: {},
};

export function initResources(game) {
  res.game = game;
  const img = (name) => game.assets.image(name);

  res.sheets.player = new SpriteSheet(img('player'), 16, 16);
  res.sheets.enemy = new SpriteSheet(img('enemy'), 16, 16);
  res.sheets.coin = new SpriteSheet(img('coin'), 12, 12);
  res.sheets.tiles = new SpriteSheet(img('tiles'), 16, 16);
  res.sheets.heart = new SpriteSheet(img('heart'), 7, 6);

  // Frame numbers refer to the order the frames were drawn in art.js.
  res.anims.player = {
    idle: new Animation([0, 0, 0, 1], 3),
    run: new Animation([2, 3, 4, 5], 10),
    jump: new Animation([6], 1),
    hurt: new Animation([7], 1),
  };
  res.anims.enemy = { walk: new Animation([0, 1], 4) };
  res.anims.coin = { spin: new Animation([0, 1, 2, 1], 8) };
}

/** Play a loaded sound by name. Returns a handle with .stop(). */
export function playSound(name, opts) {
  return res.game.audio.play(res.game.assets.sound(name), opts);
}
