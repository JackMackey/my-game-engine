// =============================================================================
// config.js — every design knob in one place
// =============================================================================
// Design decisions live here, not scattered through the code. Change a number,
// reload the page, and the game follows.
// =============================================================================

export const CONFIG = {
  // Size of one tile, in pixels of your art. All art is drawn at 32×32.
  TILE_SIZE: 32,

  // Roughly how many game pixels tall the screen is. With 32px tiles,
  // 240 shows about 7–8 tiles top to bottom (tiles ≈ 43pt on an iPhone,
  // a comfortable size to tap). Smaller number = zoomed in, bigger = zoomed out.
  VIEW_HEIGHT: 240,

  // Can the player move diagonally? (Rogue and Brogue: yes.)
  // When true, you still can't cut diagonally past the corner of a wall.
  ALLOW_DIAGONALS: true,

  // Seconds the walking animation takes per tile. Game logic is turn-based;
  // this only controls how fast a multi-tile walk *looks*.
  STEP_TIME: 0.12,
};
