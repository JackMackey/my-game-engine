# my-game-engine

A small 2D game engine for the web, written in plain JavaScript (ES modules), with
**no build tools and no dependencies**. Open `index.html` through any static web server
(for example GitHub Pages) and it runs, on desktop and on iPhone Safari.

The demo game, **Bolt's Coin Dash**, is a tiny platformer: run, jump, collect all 33 coins,
and stay away from the slime. All of its art and sound is generated in code, so the
repository contains no image or audio files.

```
index.html          loads engine/engine.css and demo/main.js
engine/             the reusable engine (no game-specific code in here)
demo/               the demo game built on the engine
roguelike/          a turn-based roguelike in progress (open /roguelike/)
```

### Roguelike (work in progress)

Played entirely by tapping or clicking. Currently: one room, tap a tile to walk there
(the route is found with pathfinding), one turn per step.

- `roguelike/config.js`: every design setting (tile size, zoom, diagonal movement, walk speed)
- `roguelike/grid.js`: the dungeon grid and Breadth-First Search pathfinding
- `roguelike/dungeon-scene.js`: tap handling and the turn loop
- `roguelike/art/`: one 32×32 PNG per thing. To use your own art, replace a file and keep its name.

## Playing

| | Keyboard | Touch (landscape) |
|---|---|---|
| Move | Arrow keys / WASD | Left thumb anywhere on the left half (floating joystick) |
| Jump | Space / Z / Up / W | **A** button (hold for a higher jump) |
| Run | Shift / X | Hold **B** |
| Mute | M | ♪ button (top right) |

Add `?debug` to the URL (e.g. `.../my-game-engine/?debug`) to see every collision box.

### Running it on your computer

ES modules don't load from `file://` URLs, so you need a local web server. Any will do, for example:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

---

## How the engine works

### The big picture

```
                 ┌──────────────────────── Game (game.js) ────────────────────────┐
                 │                                                                 │
 keyboard ──►  Input ◄── TouchControls        AudioManager ◄── AssetLoader         │
                 │                                 ▲               (images,       │
                 │                                 │                sounds)       │
                 │        GameLoop (rAF, fixed timestep)                           │
                 │          │ update(1/60) × N        │ render(alpha) × 1          │
                 │          ▼                         ▼                            │
                 │        Scene.step()              Scene.render() ──► Renderer    │
                 │          │                                          (canvas)    │
                 │          ├─ entities ── components (Sprite, Body, your own...)  │
                 │          ├─ tilemap  (solid level geometry)                     │
                 │          └─ camera   (follows an entity)                        │
                 └─────────────────────────────────────────────────────────────────┘
```

Every file in `engine/` starts with a long comment explaining the idea behind it. A good
reading order: `loop.js` → `renderer.js` → `entity.js` → `scene.js` → `sprite.js` →
`collision.js` → `physics.js` → `tilemap.js` → `camera.js` → `input.js` → `touch.js` →
`audio.js` → `assets.js` → `mobile.js` → `game.js`.

### The modules

| File | What it does |
|---|---|
| `loop.js` | **Game loop.** `requestAnimationFrame` drives a fixed-timestep loop: game logic always advances in exact 1/60 s steps (so physics behave the same on every device), and rendering happens once per screen refresh. `alpha` is passed to the renderer so it can interpolate between steps, which keeps motion smooth on 120 Hz screens. |
| `renderer.js` | **Canvas 2D renderer.** Sizes the canvas's backing store to real device pixels (×3 on iPhone) so it stays sharp on Retina screens, and refits it whenever the window resizes or the phone rotates. The game draws in *game units* (about 240 tall); the scale is rounded to a whole number so pixel art stays crisp. Handles world space (shifted by the camera) and screen space (for HUDs). |
| `input.js` | **Input actions.** Maps keys to named actions (`jump`, `left`…). Lets you ask `isDown`, `wasPressed`, `wasReleased`, and `axisX()` (analog). Presses are recorded per fixed step, so even very quick taps are never missed. |
| `touch.js` | **On-screen controls.** A floating joystick on the left half of the screen and configurable buttons, built from HTML elements with Pointer Events (so multi-touch works). They set the same actions on `Input` that the keyboard does. Only shown on touch screens. |
| `audio.js` | **Sound.** Web Audio API playback with volume, pitch and looping, plus mute. Unlocks audio on the first tap or key press, which iOS requires, and wakes it again after interruptions. |
| `assets.js` | **Asset loader.** Queue images and sounds by name, `await loadAll(onProgress)`, then get them with `assets.image('name')` / `assets.sound('name')`. Accepts normal file paths, `data:` URLs and `blob:` URLs. |
| `entity.js` | **Entities and components.** An `Entity` is a box (x, y, width, height) with tags and a list of `Component`s. You build behaviour by combining components rather than through subclassing. |
| `scene.js` | **Scenes.** One screen of the game (title, level, game over). Owns the entities, a camera and an optional tilemap. Override `enter`, `exit`, `update`, `drawBackground` and `drawHUD`. |
| `sprite.js` | **Sprites and animation.** `SpriteSheet` cuts an image into frames; `Animation` is a list of frames plus a speed; the `Sprite` component plays named animations and can mirror them with `entity.flipX`. |
| `collision.js` | **AABB collision.** `overlaps(a, b)` tests two boxes. `moveAndCollide(box, dx, dy, tilemap)` moves one axis at a time and pushes the box out of solid tiles, reporting which sides it hit. |
| `physics.js` | **`Body` component.** Velocity, gravity, terminal velocity and tilemap collision. Exposes `onGround`, `hitWall` and `hitCeiling`. |
| `tilemap.js` | **Tilemap.** A grid of tile ids, which ids are solid, and drawing of only the visible tiles. |
| `camera.js` | **Camera.** Smoothly follows a target, is clamped to the level bounds, and can shake. |
| `mobile.js` | **Mobile polish.** Blocks scrolling, pinch-zoom, double-tap zoom and the long-press menu. Shows a "rotate your phone" overlay in portrait and pauses the game while it's visible. |
| `pixelart.js` | **Generated art.** `pixelSheet()` turns text like `'.kk.kk.'` into a sprite sheet; `proceduralSheet()` lets you draw frames with code. |
| `synth.js` | **Generated sound.** Square, triangle, sine, saw and noise tones, pitch slides, melodies and mixing, exported as WAV `blob:` URLs. |
| `engine.css` | Full-screen page setup, touch-control styling and the rotate overlay. |
| `index.js` | Re-exports everything, so you can `import { Game, Scene, ... } from '../engine/index.js'`. |

### One frame, step by step

1. The browser calls `GameLoop._frame(now)` (via `requestAnimationFrame`).
2. The loop adds the elapsed time to its *accumulator* and runs `Game._update(1/60)` as many times as fits:
   1. If `setScene()` was called, switch scenes now (`exit()` the old one, `enter()` the new one).
   2. `Scene.step(dt)`:
      - remember every entity's previous position (for interpolation)
      - `entity.update(dt)` → each component's `update(dt)`, in the order they were added
        (for example PlayerController sets the velocity, then Body moves and collides, then Sprite advances its animation)
      - `scene.update(dt)`: your rules (pick up coins, take damage, win or lose)
      - remove destroyed entities
      - update the camera
   3. `input.endStep()`: forget this step's "pressed" and "released" events.
3. `Game._render(alpha)` clears the screen and calls `Scene.render`:
   `drawBackground` → (camera on) tilemap, entities sorted by `z` → (camera off) `drawHUD`.

---

## Making a new game

The smallest complete game: a square you move with the arrow keys or the joystick.

**index.html**

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
  <link rel="stylesheet" href="engine/engine.css">
</head>
<body>
  <canvas id="game"></canvas>
  <script type="module" src="mygame/main.js"></script>
</body>
</html>
```

**mygame/main.js**

```js
import { Game, Scene, Entity, Component, Body, Tilemap, SpriteSheet, proceduralSheet }
  from '../engine/index.js';

// 1. A component: the behaviour "move with the controls".
class Controls extends Component {
  update(dt) {
    const body = this.entity.get(Body);
    body.vx = this.entity.scene.input.axisX() * 100;
    if (body.onGround && this.entity.scene.input.wasPressed('jump')) body.vy = -300;
  }
  draw(r, alpha) {
    const e = this.entity;
    r.rect(e.renderX(alpha), e.renderY(alpha), e.width, e.height, 'tomato');
  }
}

// 2. A scene: build the world in enter(), add rules in update().
class Level extends Scene {
  enter() {
    // A 1-tile tileset drawn with code, and a floor along the bottom.
    const tiles = new SpriteSheet(
      proceduralSheet(16, 16, 1, (ctx) => { ctx.fillStyle = '#556'; ctx.fillRect(0, 0, 16, 16); }), 16, 16);
    this.tilemap = new Tilemap({ cols: 60, rows: 15, tileSize: 16, tileset: tiles, solid: [1] });
    for (let c = 0; c < 60; c++) this.tilemap.set(c, 14, 1);

    const hero = this.add(new Entity({ x: 32, y: 32, width: 12, height: 12 })
      .add(new Controls())
      .add(new Body()));
    this.camera.follow(hero);
    this.camera.setBounds(0, 0, this.tilemap.widthPx, this.tilemap.heightPx);
    if (this.game.touch) this.game.touch.setVisible(true);
  }
  drawHUD(r) {
    r.text('Hello, engine!', 8, 8);
  }
}

// 3. The game: bindings, touch buttons, and the first scene.
const game = new Game({
  canvas: document.getElementById('game'),
  viewHeight: 240,
  background: '#87ceeb',
  bindings: {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    jump: ['Space', 'ArrowUp'],
  },
  touchControls: { joystick: true, buttons: [{ action: 'jump', label: 'A' }] },
});
game.start(new Level());
```

### Recipes

**Load real image and sound files** (in a loading scene, or before `game.start`):

```js
game.assets.addImage('hero', 'mygame/images/hero.png')
           .addSound('jump', 'mygame/sounds/jump.mp3');
await game.assets.loadAll((p) => console.log(Math.round(p * 100) + '%'));
```

For iPhone, use `.mp3`, `.m4a` or `.wav` sounds (Safari doesn't support `.ogg` everywhere).

**Animated sprite:**

```js
const sheet = new SpriteSheet(game.assets.image('hero'), 16, 16);
entity.add(new Sprite(sheet, {
  idle: new Animation([0, 1], 2),
  run:  new Animation([2, 3, 4, 5], 10),
  jump: new Animation([6], 1),
}, { offsetX: -2, offsetY: -2 }));   // art bigger than the hitbox? offset it
entity.get(Sprite).play('run');
entity.flipX = true;                  // face left
```

**Play a sound:**

```js
const handle = game.audio.play(game.assets.sound('jump'), { volume: 0.8, rate: 1.2 });
const music  = game.audio.play(game.assets.sound('music'), { loop: true });
music.stop();
```

Start music after the player has tapped at least once (a "tap to start" screen is the usual way),
because iOS keeps audio silent until then.

**Find and collide entities:**

```js
for (const coin of this.findAll('coin')) {
  if (overlaps(player, coin)) coin.destroy();
}
```

**Switch scenes and pass data along:**

```js
this.game.setScene(new GameOverScene({ score: this.score }));
```

**Hide the touch controls on menus:** `this.game.touch.setVisible(false)`.

### Tips

- **Units:** positions are game units (pixels of your art), velocities are units per second,
  and `dt` is in seconds. Positive y points *down* the screen.
- **Component order matters:** add the "brain" component (input or AI) first, then `Body`, then `Sprite`.
- **Fast objects:** `moveAndCollide` checks only the leading edge, so objects should move less than one
  tile per step (960 px/s with 16 px tiles at 60 steps per second).
- **Debugging on a phone:** the demo prints uncaught errors in a red box at the bottom of the screen
  (see `showErrorsOnScreen` in `demo/main.js`). Copy it into your own games.
- **No sound on iPhone?** Check the ring/silent switch. Web Audio follows it.

---

## iPhone notes

- **Landscape only:** in portrait a "Turn your phone sideways" overlay appears and the game pauses.
- **More screen:** in Safari, tap the **aA** button in the address bar and choose **Hide Toolbar**.
  Or tap **Share → Add to Home Screen**: launched from the Home Screen icon, the game opens
  full-screen with no Safari bars at all.
- **Updates:** GitHub Pages may cache files for up to 10 minutes. If a change doesn't show up, wait a
  moment and reload.
