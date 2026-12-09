// =============================================================================
// collision.js — AABB collision detection
// =============================================================================
//
// AABB = "Axis-Aligned Bounding Box": a rectangle that is never rotated, so
// its edges are always horizontal/vertical. Every entity has one (x, y,
// width, height). Testing two of them for overlap is extremely cheap:
//
//      A overlaps B  if  A's left  < B's right
//                   and  A's right > B's left
//                   and  A's top   < B's bottom
//                   and  A's bottom> B's top
//
// If any of those is false, there's a gap between them on that axis.
//
// MOVING AGAINST WALLS (moveAndCollide)
// To stop the player walking through the level we move ONE AXIS AT A TIME:
//   1. move horizontally, and if we're now inside a solid tile, push back out
//   2. then move vertically, and do the same
// Doing the axes separately is what lets you slide along a floor while
// running, and makes it obvious which side was hit (landing vs. bonking your
// head vs. hitting a wall).
//
// Limitation (on purpose, to keep it simple): we only check the tiles at the
// leading edge, so an object must not move more than one tile per update or
// it could tunnel through thin walls. At 60 updates/s with 16px tiles that's
// 960 px/s — far faster than anything in a platformer.
// =============================================================================

/** Do two boxes {x, y, width, height} overlap? */
export function overlaps(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

// A tiny number used so a box exactly touching a tile edge (e.g. standing on
// the floor at y = 224.0) isn't counted as being *inside* the next tile.
const EPS = 0.0001;

/**
 * Move `box` by (dx, dy), stopping at solid tiles of `tilemap`.
 * Changes box.x / box.y directly.
 * @returns {{left: boolean, right: boolean, top: boolean, bottom: boolean}}
 *          which sides bumped into something
 */
export function moveAndCollide(box, dx, dy, tilemap) {
  const hit = { left: false, right: false, top: false, bottom: false };

  // ---- Horizontal ----
  box.x += dx;
  if (tilemap && dx !== 0) {
    const ts = tilemap.tileSize;
    const rowTop = Math.floor(box.y / ts);
    const rowBottom = Math.floor((box.y + box.height - EPS) / ts);
    if (dx > 0) {
      const col = Math.floor((box.x + box.width - EPS) / ts); // column of our right edge
      for (let row = rowTop; row <= rowBottom; row++) {
        if (tilemap.isSolid(col, row)) {
          box.x = col * ts - box.width; // snap flush against the tile's left side
          hit.right = true;
          break;
        }
      }
    } else {
      const col = Math.floor(box.x / ts); // column of our left edge
      for (let row = rowTop; row <= rowBottom; row++) {
        if (tilemap.isSolid(col, row)) {
          box.x = (col + 1) * ts; // snap against the tile's right side
          hit.left = true;
          break;
        }
      }
    }
  }

  // ---- Vertical ----
  box.y += dy;
  if (tilemap && dy !== 0) {
    const ts = tilemap.tileSize;
    const colLeft = Math.floor(box.x / ts);
    const colRight = Math.floor((box.x + box.width - EPS) / ts);
    if (dy > 0) {
      const row = Math.floor((box.y + box.height - EPS) / ts); // row of our feet
      for (let col = colLeft; col <= colRight; col++) {
        if (tilemap.isSolid(col, row)) {
          box.y = row * ts - box.height; // stand on top of the tile
          hit.bottom = true;
          break;
        }
      }
    } else {
      const row = Math.floor(box.y / ts); // row of our head
      for (let col = colLeft; col <= colRight; col++) {
        if (tilemap.isSolid(col, row)) {
          box.y = (row + 1) * ts; // bonk: push down below the tile
          hit.top = true;
          break;
        }
      }
    }
  }

  return hit;
}
