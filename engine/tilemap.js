// =============================================================================
// tilemap.js — a grid of tiles for level geometry
// =============================================================================
//
// Most 2D levels are built from a grid of square tiles (e.g. 16×16). Storing
// the level as a grid of numbers is tiny, easy to edit, and makes collision
// fast: to know if a point is solid, divide by the tile size to get the
// column/row and look it up — no need to test against every block.
//
//   tile id 0         = empty air
//   tile id 1, 2, 3.. = frame (id - 1) of the tileset sprite sheet
//
// Which ids are solid is up to you (the `solid` option).
// =============================================================================

export class Tilemap {
  /**
   * @param {object} opts
   * @param {number} opts.cols
   * @param {number} opts.rows
   * @param {number} opts.tileSize
   * @param {SpriteSheet} opts.tileset   frame (id-1) is drawn for tile id
   * @param {number[]} [opts.data]       cols*rows ids, row by row (default: all 0)
   * @param {number[]} [opts.solid]      which tile ids block movement
   */
  constructor({ cols, rows, tileSize, tileset, data, solid = [] }) {
    this.cols = cols;
    this.rows = rows;
    this.tileSize = tileSize;
    this.tileset = tileset;
    this.data = data ? Array.from(data) : new Array(cols * rows).fill(0);
    this.solid = new Set(solid);
  }

  get widthPx() { return this.cols * this.tileSize; }
  get heightPx() { return this.rows * this.tileSize; }

  /** Tile id at a column/row (0 if outside the map). */
  get(col, row) {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return 0;
    return this.data[row * this.cols + col];
  }

  set(col, row, id) {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    this.data[row * this.cols + col] = id;
  }

  /**
   * Is this cell solid? Outside the map, the left and right sides count as
   * walls (so you can't walk off the edge of the world), while above and below
   * are open (so you can jump above the top and fall into pits).
   */
  isSolid(col, row) {
    if (col < 0 || col >= this.cols) return true;
    if (row < 0 || row >= this.rows) return false;
    return this.solid.has(this.data[row * this.cols + col]);
  }

  /** Is the world-space point (x, y) inside a solid tile? */
  isSolidAt(x, y) {
    return this.isSolid(Math.floor(x / this.tileSize), Math.floor(y / this.tileSize));
  }

  /**
   * Draw only the tiles the camera can see ("culling"). A level can be
   * thousands of tiles wide; drawing just the visible ~30×16 keeps it fast.
   */
  draw(renderer, camera) {
    const ts = this.tileSize;
    const c0 = Math.max(0, Math.floor(camera.x / ts));
    const r0 = Math.max(0, Math.floor(camera.y / ts));
    const c1 = Math.min(this.cols - 1, Math.floor((camera.x + camera.viewWidth) / ts) + 1);
    const r1 = Math.min(this.rows - 1, Math.floor((camera.y + camera.viewHeight) / ts) + 1);
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const id = this.data[row * this.cols + col];
        if (id > 0) this.tileset.draw(renderer, id - 1, col * ts, row * ts);
      }
    }
  }
}
