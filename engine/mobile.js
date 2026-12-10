// =============================================================================
// mobile.js — making a web page behave like a game on phones
// =============================================================================
//
// Mobile browsers assume you're reading a document: swiping scrolls, pinching
// zooms, double-tapping zooms, long-pressing selects text. In a game all of
// those get in the way. Defences, in layers:
//
//  1. index.html's viewport <meta> tag asks for no zooming. (iOS Safari
//     ignores `user-scalable=no` for accessibility reasons, hence 2–4.)
//  2. engine.css sets `touch-action: none` (no browser gestures on our
//     elements), `overscroll-behavior: none` (no rubber-band bounce) and
//     disables text selection and the long-press callout.
//  3. Below: we cancel the touch/gesture events Safari uses for scrolling and
//     pinch-zoom (`gesturestart` is a Safari-only pinch event).
//  4. Below: we cancel the second tap of a quick double-tap.
//
// ORIENTATION: our game is designed for landscape. In portrait we show a
// "rotate your phone" overlay (pure CSS, see engine.css) and the Game pauses.
// =============================================================================

let guardsInstalled = false;

export function installMobileGuards() {
  if (guardsInstalled) return;
  guardsInstalled = true;

  // `passive: false` is required, otherwise the browser ignores preventDefault().
  const block = (e) => e.preventDefault();
  const opts = { passive: false };

  document.addEventListener('touchmove', block, opts);      // scrolling / pull-to-refresh
  document.addEventListener('gesturestart', block, opts);   // Safari pinch-zoom
  document.addEventListener('gesturechange', block, opts);
  document.addEventListener('gestureend', block, opts);
  document.addEventListener('dblclick', block, opts);       // double-click zoom
  document.addEventListener('contextmenu', block);          // long-press menu

  // Double-tap zoom: if two taps end within 300 ms, cancel the second one.
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouchEnd < 300) e.preventDefault();
    lastTouchEnd = now;
  }, opts);
}

/**
 * Shows a "please rotate" overlay in portrait on touch devices and tells the
 * game to pause while it's visible.
 */
export class OrientationGuard {
  constructor(message = 'Rotate your phone to landscape to play') {
    // Same condition as the CSS media query, so JS and CSS always agree.
    this.query = window.matchMedia('(orientation: portrait) and (pointer: coarse)');

    this.overlay = document.createElement('div');
    this.overlay.id = 'rotate-overlay';
    this.overlay.innerHTML = `<div class="rotate-icon">📱</div><p></p>`;
    this.overlay.querySelector('p').textContent = message;
    document.body.appendChild(this.overlay);
  }

  /** True while the game should be paused because the phone is upright. */
  get blocked() {
    return this.query.matches;
  }
}
