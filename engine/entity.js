// =============================================================================
// entity.js — Entities (things in the world) and Components (their abilities)
// =============================================================================
//
// An ENTITY is anything that exists in the game world: the player, a coin, an
// enemy, a puff of smoke. On its own an entity is just a box — a position and
// a size — plus a list of components.
//
// A COMPONENT is one ability you bolt onto an entity:
//   Sprite  -> "I can be drawn with an animation"
//   Body    -> "I fall with gravity and bump into walls"
//   PlayerController -> "I respond to the controls"
//
// This is "composition over inheritance": instead of a deep class tree
// (Thing -> Character -> Player), you build a player by combining small
// pieces. An enemy can reuse Body and Sprite but swap PlayerController for a
// Patrol component. (Big engines use full Entity-Component-*Systems*; this is
// the friendly, simplified version of the idea.)
//
// Every update, an entity updates its components in the order they were
// added, so add "brain" components (input/AI) before Body, and Sprite last.
// =============================================================================

export class Component {
  constructor() {
    /** The entity this component belongs to (set by entity.add()). */
    this.entity = null;
  }
  /** Called once when added to an entity. */
  added() {}
  /** Called every fixed update. dt = seconds (e.g. 1/60). */
  update(dt) {}
  /** Called every rendered frame, in world space. alpha = interpolation 0..1. */
  draw(renderer, alpha) {}
}

export class Entity {
  /**
   * @param {object} [opts]
   * @param {number} [opts.x=0]  left edge, in game units
   * @param {number} [opts.y=0]  top edge
   * @param {number} [opts.width=16]
   * @param {number} [opts.height=16]
   * @param {string[]} [opts.tags]  labels for finding entities, e.g. ['coin']
   * @param {number} [opts.z=0]  draw order: higher z is drawn on top
   */
  constructor({ x = 0, y = 0, width = 16, height = 16, tags = [], z = 0 } = {}) {
    // The entity's collision box ("AABB" — see collision.js).
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;

    // Where we were at the start of the current update. The renderer blends
    // between prev and current position for smooth motion (see loop.js).
    this.prevX = x;
    this.prevY = y;

    this.tags = new Set(tags);
    this.z = z;
    this.components = [];
    this.scene = null;     // set when added to a scene
    this.dead = false;     // set by destroy(); the scene removes it after the update
    this.visible = true;
    this.flipX = false;    // face left? (used by Sprite)
  }

  /** Attach a component. Returns the entity so calls can be chained. */
  add(component) {
    component.entity = this;
    this.components.push(component);
    component.added();
    return this;
  }

  /** Find the first component of a given class, e.g. entity.get(Body). */
  get(ComponentClass) {
    return this.components.find((c) => c instanceof ComponentClass) || null;
  }

  has(tag) {
    return this.tags.has(tag);
  }

  update(dt) {
    for (const c of this.components) c.update(dt);
  }

  draw(renderer, alpha) {
    if (!this.visible) return;
    for (const c of this.components) c.draw(renderer, alpha);
  }

  /** Mark for removal. It disappears at the end of the current update. */
  destroy() {
    this.dead = true;
  }

  /** Interpolated position for drawing (between last update and this one). */
  renderX(alpha) { return this.prevX + (this.x - this.prevX) * alpha; }
  renderY(alpha) { return this.prevY + (this.y - this.prevY) * alpha; }

  /** Teleport without interpolating (no "smear" across the screen). */
  moveTo(x, y) {
    this.x = this.prevX = x;
    this.y = this.prevY = y;
  }

  get centerX() { return this.x + this.width / 2; }
  get centerY() { return this.y + this.height / 2; }
  get right() { return this.x + this.width; }
  get bottom() { return this.y + this.height; }
}
