// =============================================================================
// background.js — sky, sun, clouds and hills drawn with plain shapes
// =============================================================================
// PARALLAX: far-away things should move slower than near things when the
// camera moves. We offset each layer by camera.x multiplied by a factor:
// 0 = fixed to the screen (the sun), 1 = moves with the world (the level).
// =============================================================================

import { COLORS } from './art.js';

let skyGradient = null;
let gradientHeight = 0;

export function drawBackground(r, cameraX, time) {
  const ctx = r.ctx;
  const w = r.width;
  const h = r.height;

  // Sky. Creating a gradient is a bit costly, so cache it until the size changes.
  if (!skyGradient || gradientHeight !== h) {
    skyGradient = ctx.createLinearGradient(0, 0, 0, h);
    skyGradient.addColorStop(0, COLORS.skyTop);
    skyGradient.addColorStop(1, COLORS.skyBottom);
    gradientHeight = h;
  }
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, w, h);

  // Sun (factor 0: never moves)
  circle(ctx, w * 0.82, h * 0.18, 16, '#fff6c2');
  circle(ctx, w * 0.82, h * 0.18, 12, '#ffe066');

  // Clouds (factor 0.1, plus slow drifting over time)
  for (let i = 0; i < 6; i++) {
    const span = w + 120;
    const x = mod(i * 113 - cameraX * 0.1 + time * 5, span) - 60;
    const y = 18 + ((i * 41) % 70);
    circle(ctx, x, y, 9, '#ffffff');
    circle(ctx, x + 10, y - 4, 11, '#ffffff');
    circle(ctx, x + 22, y, 8, '#ffffff');
  }

  // Hills: far (factor 0.2) then near (factor 0.45)
  hills(ctx, w, h, cameraX * 0.2, h * 0.58, 16, '#a6dcc2');
  hills(ctx, w, h, cameraX * 0.45, h * 0.70, 12, '#6fbf8a');
}

function hills(ctx, w, h, offset, baseY, height, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w + 4; x += 4) {
    const wx = x + offset;
    const y = baseY - Math.sin(wx * 0.018) * height - Math.sin(wx * 0.047) * height * 0.4;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w + 4, h);
  ctx.closePath();
  ctx.fill();
}

function circle(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function mod(a, b) {
  return ((a % b) + b) % b;
}
