// =============================================================================
// renderer.js — drawing to a <canvas> that is sharp on Retina screens
// =============================================================================
//
// THREE KINDS OF "PIXEL" (this is the confusing part, so read slowly!)
//
//  1. CSS pixels     — what web layout uses. An iPhone 15 in landscape is about
//                      852 × 393 CSS pixels.
//  2. Device pixels  — the real dots on the screen. iPhones have
//                      `devicePixelRatio` = 3, so that's 2556 × 1179 dots.
//  3. Game units     — the coordinate system the GAME thinks in. We pick a
//                      target height (e.g. 240 units tall, like a retro
//                      console) and the width follows the screen's shape.
//
// To stay sharp we make the canvas's *backing store* (canvas.width/height) as
// big as the real device pixels, while its CSS size fills the window. If we
// only matched the CSS size, the browser would stretch a small image by 3× and
// everything would look blurry.
//
// For pixel art we also want every game pixel to be a whole number of device
// pixels (e.g. exactly 5×5 dots), otherwise some art pixels come out 4 dots
// wide and others 5, which looks wobbly. So by default the scale is rounded to
// an integer, and the visible game area is "about" `viewHeight` units tall.
// =============================================================================

export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} [opts]
   * @param {number}  [opts.viewHeight=240]  roughly how many game units tall the view is
   * @param {boolean} [opts.pixelArt=true]   nearest-neighbour scaling + integer scale
   */
  constructor(canvas, { viewHeight = 240, pixelArt = true } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.targetHeight = viewHeight;
    this.pixelArt = pixelArt;

    // These are filled in by resize():
    this.scale = 1;    // device pixels per game unit
    this.width = 0;    // visible width  in game units
    this.height = 0;   // visible height in game units
    this.cssScale = 1; // CSS pixels per game unit (handy for touch coordinates)

    canvas.classList.add('game-canvas');
    this.resize = this.resize.bind(this);
    this.resize();

    // Re-fit whenever the window changes size or the phone rotates. iOS
    // sometimes reports the *old* size right after rotating, so we check
    // again a moment later too.
    window.addEventListener('resize', this.resize);
    window.addEventListener('orientationchange', () => {
      this.resize();
      setTimeout(this.resize, 300);
    });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', this.resize);
  }

  resize() {
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;

    // 1) CSS size: fill the window.
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';

    // 2) Backing-store size: real device pixels.
    const devW = Math.round(cssW * dpr);
    const devH = Math.round(cssH * dpr);
    this.canvas.width = devW;
    this.canvas.height = devH;

    // 3) How many device pixels per game unit?
    let scale = devH / this.targetHeight;
    if (this.pixelArt) scale = Math.max(1, Math.round(scale));
    this.scale = scale;
    this.width = devW / scale;
    this.height = devH / scale;
    this.cssScale = scale / dpr;

    // Changing canvas.width resets all context settings, so set them again.
    // imageSmoothingEnabled = false means "nearest neighbour": crisp pixels.
    this.ctx.imageSmoothingEnabled = !this.pixelArt;
  }

  /**
   * Convert a position in CSS pixels (like a tap's clientX/clientY) into
   * screen-space game units. Use camera.screenToWorld() to go one step
   * further, into world coordinates.
   */
  cssToGame(cssX, cssY) {
    return { x: cssX / this.cssScale, y: cssY / this.cssScale };
  }

  /** Round a game-unit coordinate to the nearest whole device pixel. */
  snap(v) {
    return Math.round(v * this.scale) / this.scale;
  }

  /** Start a new frame: reset to screen space and clear to a colour. */
  beginFrame(color = '#000') {
    const ctx = this.ctx;
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  /**
   * Switch to WORLD space: everything drawn until popCamera() is shifted by
   * the camera position. This is how a camera "moves" — we never move the
   * world, we just offset where it's drawn.
   */
  pushCamera(camera, alpha = 1) {
    const s = this.scale;
    const cx = Math.round(camera.renderX(alpha) * s);
    const cy = Math.round(camera.renderY(alpha) * s);
    this.ctx.setTransform(s, 0, 0, s, -cx, -cy);
  }

  /** Back to SCREEN space (0,0 = top-left of the screen). Use for HUDs. */
  popCamera() {
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
  }

  /** Filled rectangle, in the current space. */
  rect(x, y, w, h, color) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  /** Rectangle outline (useful for debugging hitboxes). */
  strokeRect(x, y, w, h, color, lineWidth = 1 / this.scale) {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lineWidth;
    this.ctx.strokeRect(x, y, w, h);
  }

  /**
   * Draw part of an image (one frame of a sprite sheet).
   * (sx, sy, sw, sh) = which rectangle of the source image
   * (dx, dy)         = where to put its top-left corner
   * flipX            = mirror horizontally (so one set of art can face both ways)
   */
  drawFrame(image, sx, sy, sw, sh, dx, dy, flipX = false) {
    const ctx = this.ctx;
    dx = this.snap(dx);
    dy = this.snap(dy);
    if (!flipX) {
      ctx.drawImage(image, sx, sy, sw, sh, dx, dy, sw, sh);
    } else {
      ctx.save();
      ctx.translate(dx + sw, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
      ctx.restore();
    }
  }

  /** Draw text. Sizes are in game units, so text scales with the game. */
  text(str, x, y, {
    size = 8,
    color = '#fff',
    align = 'left',
    baseline = 'top',
    font = 'ui-monospace, Menlo, Consolas, monospace',
    weight = 'bold',
    shadow = null, // e.g. '#000' for a 1-unit drop shadow
  } = {}) {
    const ctx = this.ctx;
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    if (shadow) {
      ctx.fillStyle = shadow;
      ctx.fillText(str, x + 1, y + 1);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
}
