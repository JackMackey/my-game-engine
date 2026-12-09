// =============================================================================
// index.js — the engine's front door
// =============================================================================
// Import everything from one place:
//
//     import { Game, Scene, Entity, Sprite, Body } from '../engine/index.js';
//
// Each module is also usable on its own if you only want one piece.
// =============================================================================

export { Game } from './game.js';
export { GameLoop } from './loop.js';
export { Renderer } from './renderer.js';
export { Input } from './input.js';
export { TouchControls } from './touch.js';
export { AudioManager } from './audio.js';
export { AssetLoader } from './assets.js';
export { Scene } from './scene.js';
export { Entity, Component } from './entity.js';
export { SpriteSheet, Animation, Sprite } from './sprite.js';
export { Body } from './physics.js';
export { overlaps, moveAndCollide } from './collision.js';
export { Tilemap } from './tilemap.js';
export { Camera } from './camera.js';
export { installMobileGuards, OrientationGuard } from './mobile.js';
export { pixelSheet, proceduralSheet, makeCanvas, seededRandom } from './pixelart.js';
export * as synth from './synth.js';
