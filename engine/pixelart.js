// =============================================================================
// pixelart.js — make sprite sheets from text, so no image files are needed
// =============================================================================
//
// You can "draw" pixel art right in your code with strings, one character per
// pixel, and a palette saying which colour each character means:
//
//     const heart = [
//       '.kk.kk.',
//       'krrkrrk',      palette: { k: '#000', r: '#e43b44' }
//       '.krrrk.',      '.' (or space) = transparent
//       '..krk..',
//       '...k...',
//     ];
//
// pixelSheet() lays several such frames side by side in one <canvas>, which
// you can use as a sprite sheet. A canvas can be drawn exactly like an image,
// or turned into a URL with canvas.toDataURL() and loaded by the AssetLoader.
// =============================================================================

/**
 * @param {string[][]} frames  array of frames; each frame is an array of rows
 * @param {Object<string,string>} palette  character -> CSS colour
 * @returns {HTMLCanvasElement} all frames in one row, left to right
 */
export function pixelSheet(frames, palette) {
  const h = frames[0].length;
  const w = frames[0][0].length;

  // Check the art for typos — much easier to debug than a garbled sprite.
  frames.forEach((rows, f) => {
    if (rows.length !== h) throw new Error(`pixelSheet: frame ${f} has ${rows.length} rows, expected ${h}`);
    rows.forEach((row, r) => {
      if (row.length !== w) {
        throw new Error(`pixelSheet: frame ${f} row ${r} is ${row.length} wide, expected ${w}: "${row}"`);
      }
    });
  });

  const canvas = makeCanvas(w * frames.length, h);
  const ctx = canvas.getContext('2d');
  frames.forEach((rows, f) => {
    rows.forEach((row, y) => {
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const color = palette[ch];
        if (!color) throw new Error(`pixelSheet: no palette colour for "${ch}"`);
        ctx.fillStyle = color;
        ctx.fillRect(f * w + x, y, 1, 1);
      }
    });
  });
  return canvas;
}

/**
 * Build a sheet by calling `drawFrame(ctx, frameIndex, x0)` for each frame —
 * for art that's easier to describe with code (circles, noise) than strings.
 */
export function proceduralSheet(frameWidth, frameHeight, frameCount, drawFrame) {
  const canvas = makeCanvas(frameWidth * frameCount, frameHeight);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < frameCount; i++) {
    ctx.save();
    ctx.translate(i * frameWidth, 0);
    drawFrame(ctx, i);
    ctx.restore();
  }
  return canvas;
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * A seeded random number generator ("mulberry32"). Math.random() gives
 * different numbers every time; this gives the SAME sequence for the same
 * seed, so generated art looks identical on every load.
 */
export function seededRandom(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
