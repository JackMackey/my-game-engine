// =============================================================================
// grid.js — the dungeon grid and pathfinding
// =============================================================================
//
// In a grid-based roguelike, everything lives on whole tiles: the player is
// "at column 4, row 7", never "at x = 131.5". Positions in *pixels* only
// matter when drawing (column × TILE_SIZE).
//
// PATHFINDING (tap-to-move): when you tap a far-away tile, we need the route
// there that avoids walls. We use Breadth-First Search (BFS):
//
//   1. Start at the player's tile. Its distance is 0.
//   2. Look at all its neighbours: they're distance 1.
//   3. Look at THEIR neighbours that we haven't seen yet: distance 2.
//   4. ...like a ripple spreading across water, until we reach the target.
//
// Because the ripple spreads one step at a time, the first time it touches
// the target is guaranteed to be by a shortest route. We remember where each
// tile was reached *from*, then walk those links backwards to get the path.
// BFS is perfect here because every step costs the same (one turn).
// =============================================================================

export const TILE = { FLOOR: 0, WALL: 1 };

const STRAIGHT = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const DIAGONAL = [[1, -1], [1, 1], [-1, 1], [-1, -1]];

export class DungeonGrid {
  /**
   * Build from text: '#' = wall, '.' = floor, '@' = player start (floor).
   * Temporary — this will be replaced by procedural generation.
   */
  static fromText(lines) {
    const rows = lines.length;
    const cols = Math.max(...lines.map((l) => l.length));
    const grid = new DungeonGrid(cols, rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = lines[r][c] || '#';
        grid.set(c, r, ch === '#' ? TILE.WALL : TILE.FLOOR);
        if (ch === '@') grid.start = { col: c, row: r };
      }
    }
    return grid;
  }

  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.tiles = new Array(cols * rows).fill(TILE.WALL);
    this.start = { col: 1, row: 1 };
  }

  inBounds(col, row) {
    return col >= 0 && row >= 0 && col < this.cols && row < this.rows;
  }

  get(col, row) {
    return this.inBounds(col, row) ? this.tiles[row * this.cols + col] : TILE.WALL;
  }

  set(col, row, tile) {
    if (this.inBounds(col, row)) this.tiles[row * this.cols + col] = tile;
  }

  isWalkable(col, row) {
    return this.get(col, row) === TILE.FLOOR;
  }

  /**
   * The tiles you can step to from (col, row) in one move.
   * Diagonal moves are only allowed if both tiles beside the diagonal are
   * open, so you can't squeeze through the corner where two walls touch.
   */
  neighbors(col, row, allowDiagonals) {
    const out = [];
    for (const [dc, dr] of STRAIGHT) {
      if (this.isWalkable(col + dc, row + dr)) out.push({ col: col + dc, row: row + dr });
    }
    if (allowDiagonals) {
      for (const [dc, dr] of DIAGONAL) {
        if (this.isWalkable(col + dc, row + dr) &&
            this.isWalkable(col + dc, row) &&
            this.isWalkable(col, row + dr)) {
          out.push({ col: col + dc, row: row + dr });
        }
      }
    }
    return out;
  }

  /**
   * Shortest route between two tiles (Breadth-First Search).
   * @returns {{col,row}[] | null}  the steps to take (not including the
   *          start tile), or null if the target can't be reached
   */
  findPath(from, to, allowDiagonals) {
    if (!this.isWalkable(to.col, to.row)) return null;
    const key = (c, r) => r * this.cols + c;
    const cameFrom = new Map([[key(from.col, from.row), null]]);
    const queue = [from];

    for (let i = 0; i < queue.length; i++) { // an index is faster than queue.shift()
      const cur = queue[i];
      if (cur.col === to.col && cur.row === to.row) {
        // Found it: follow the "came from" links back to the start.
        const path = [];
        for (let step = cur; step && key(step.col, step.row) !== key(from.col, from.row);
             step = cameFrom.get(key(step.col, step.row))) {
          path.push(step);
        }
        return path.reverse();
      }
      for (const n of this.neighbors(cur.col, cur.row, allowDiagonals)) {
        const k = key(n.col, n.row);
        if (!cameFrom.has(k)) {
          cameFrom.set(k, cur);
          queue.push(n);
        }
      }
    }
    return null; // the ripple ran out of tiles without reaching the target
  }
}
