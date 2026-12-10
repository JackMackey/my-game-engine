// =============================================================================
// art.js — all of the demo's graphics, generated in code
// =============================================================================
//
// Two techniques are shown here:
//   1. pixelSheet():      pixel art typed as text (player, enemy, hearts)
//   2. proceduralSheet(): art drawn with code (coins, tiles)
//
// Each function returns a <canvas>. main.js converts them into data URLs and
// loads them through the engine's AssetLoader, exactly as it would load .png
// files. To use real image files instead, delete this file and call
// game.assets.addImage('player', 'demo/images/player.png') etc.
// =============================================================================

import { pixelSheet, proceduralSheet, seededRandom } from '../engine/index.js';

// A small shared palette keeps everything looking like it belongs together.
export const COLORS = {
  outline: '#262b44',
  white: '#ffffff',
  metal: '#c0cbdc',
  metalDark: '#8b9bb4',
  visor: '#2ce8f5',
  red: '#e43b44',
  redDark: '#a22633',
  yellow: '#feae34',
  yellowLight: '#fee761',
  purple: '#b55088',
  purpleDark: '#68386c',
  grass: '#63c74d',
  grassDark: '#3e8948',
  dirt: '#b86f50',
  dirtDark: '#733e39',
  brick: '#c28569',
  brickDark: '#3f2832',
  skyTop: '#5fcde4',
  skyBottom: '#c0f0ff',
};
const C = COLORS;

// ---------------------------------------------------------------------- player
// "Bolt", a little robot. 16×16 frames:
//   0-1 idle (antenna blinks), 2-5 run, 6 jump, 7 hurt

const ROBOT_TOP = [
  '.......rr.......',
  '.......kk.......',
  '...kkkkkkkkkk...',
  '...kggggggggk...',
  '...kgkkkkkkgk...',
  '...kgkccwckgk...',
  '...kgkcccckgk...',
  '...kgkkkkkkgk...',
  '...kggggggggk...',
  '...kkkkkkkkkk...',
  '....kddddddk....',
  '...kkdddyddkk...',
  '....kddddddk....',
  '....kkkkkkkk....',
];
const LEGS = {
  stand:  ['....kd....dk....', '....kk....kk....'],
  wide:   ['...kd......dk...', '...kk......kk...'],
  narrow: ['.....kd..dk.....', '.....kk..kk.....'],
  tucked: ['....kdk..kdk....', '................'],
};
// Build a frame from the shared top half + a pair of leg rows, optionally
// replacing some characters (to recolour the antenna or visor).
function robot(legs, swaps = {}) {
  return [...ROBOT_TOP, ...LEGS[legs]].map((row, y) =>
    y <= 8 ? row.replace(/[rc]/g, (ch) => swaps[ch] || ch) : row);
}

export function makePlayerSheet() {
  return pixelSheet(
    [
      robot('stand'),                // 0 idle
      robot('stand', { r: 'R' }),    // 1 idle, antenna off
      robot('wide'),                 // 2 run
      robot('stand'),                // 3 run
      robot('narrow'),               // 4 run
      robot('stand'),                // 5 run
      robot('tucked'),               // 6 jump
      robot('tucked', { c: 'r', r: 'R' }), // 7 hurt: red visor
    ],
    {
      k: C.outline, g: C.metal, d: C.metalDark, c: C.visor, w: C.white,
      r: C.red, R: C.redDark, y: C.yellowLight,
    },
  );
}

// ----------------------------------------------------------------------- enemy
// A grumpy slime that squishes as it walks. 16×16, frames 0-1.

export function makeEnemySheet() {
  return pixelSheet(
    [
      [
        '................',
        '................',
        '................',
        '................',
        '................',
        '......kkkk......',
        '....kkppppkk....',
        '...kppppppppk...',
        '..kppwkppwkppk..',
        '..kppwkppwkppk..',
        '.kppppppppppppk.',
        '.kpppkwkkwkpppk.',
        '.kppppppppppppk.',
        '.kPPPPPPPPPPPPk.',
        '..kkkkkkkkkkkk..',
        '................',
      ],
      [
        '................',
        '................',
        '................',
        '................',
        '................',
        '................',
        '......kkkk......',
        '...kkkppppkkk...',
        '..kppwkppwkppk..',
        '.kpppwkppwkpppk.',
        '.kppppppppppppk.',
        '.kpppkwkkwkpppk.',
        'kppppppppppppppk',
        'kPPPPPPPPPPPPPPk',
        '.kkkkkkkkkkkkkk.',
        '................',
      ],
    ],
    { k: C.outline, p: C.purple, P: C.purpleDark, w: C.white },
  );
}

// ---------------------------------------------------------------------- hearts
// HUD lives. Frame 0 = full, frame 1 = empty.

export function makeHeartSheet() {
  const heart = (fill) => [
    '.kk.kk.',
    `k${fill}${fill}k${fill}${fill}k`,
    `k${fill}${fill}${fill}${fill}${fill}k`,
    `.k${fill}${fill}${fill}k.`,
    `..k${fill}k..`,
    '...k...',
  ];
  return pixelSheet([heart('r'), heart('g')], { k: C.outline, r: C.red, g: C.metalDark });
}

// ----------------------------------------------------------------------- coins
// A spinning coin, drawn with maths instead of text: for every row we work
// out how wide an ellipse is at that height, then squash it for each frame.

export function makeCoinSheet() {
  const SIZE = 12;
  const widths = [1, 0.6, 0.15, 0.6]; // how "face-on" the coin is in each frame
  return proceduralSheet(SIZE, SIZE, widths.length, (ctx, frame) => {
    const r = SIZE / 2;
    const squash = widths[frame];
    const ellipse = (radius, color) => {
      ctx.fillStyle = color;
      for (let y = 0; y < SIZE; y++) {
        const dy = (y + 0.5 - r) / radius;
        if (Math.abs(dy) > 1) continue;
        const half = Math.max(0.5, Math.sqrt(1 - dy * dy) * radius * squash);
        const x0 = Math.round(r - half);
        const x1 = Math.round(r + half);
        ctx.fillRect(x0, y, Math.max(1, x1 - x0), 1);
      }
    };
    ellipse(6, C.outline);
    ellipse(5, C.yellow);
    ellipse(3.5, C.yellowLight);
    if (frame === 0) {
      ctx.fillStyle = C.yellow; // a little stamped mark on the face
      ctx.fillRect(5, 3, 2, 6);
    }
  });
}

// ----------------------------------------------------------------------- tiles
// 16×16 tiles. Tile ids used by the level (frame = id - 1):
//   1 = grass top, 2 = dirt, 3 = brick platform

export function makeTileSheet() {
  const T = 16;
  return proceduralSheet(T, T, 3, (ctx, frame) => {
    const rand = seededRandom(frame + 1); // same "random" speckles every load
    const px = (x, y, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1); };

    if (frame === 0 || frame === 1) {
      // Dirt with darker speckles
      ctx.fillStyle = C.dirt;
      ctx.fillRect(0, 0, T, T);
      for (let i = 0; i < 14; i++) px(Math.floor(rand() * T), Math.floor(rand() * T), C.dirtDark);
    }
    if (frame === 0) {
      // Grass on top with a wavy edge
      for (let x = 0; x < T; x++) {
        const depth = 4 + ((x * 7) % 3 === 0 ? 1 : 0) + (x % 5 === 2 ? 1 : 0);
        ctx.fillStyle = C.grass;
        ctx.fillRect(x, 0, 1, depth);
        px(x, depth, C.grassDark);
      }
      for (let x = 1; x < T; x += 4) px(x, 1, '#a2e86c'); // highlights
    }
    if (frame === 2) {
      // Bricks: mortar background, then two staggered rows of bricks
      ctx.fillStyle = C.brickDark;
      ctx.fillRect(0, 0, T, T);
      ctx.fillStyle = C.brick;
      for (let row = 0; row < 2; row++) {
        const y = row * 8 + 1;
        const shift = row % 2 ? 4 : 0;
        for (let x = -8 + shift; x < T; x += 8) ctx.fillRect(x + 1, y, 7, 6);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(0, 0, T, 1);
    }
  });
}
