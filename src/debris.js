// The little cubes the hero breaks into. They fall, bounce and slide on solids,
// drop down pits, and fade out after a few seconds.
const DEBRIS_SIZE = 6;      // 4 x 6 cubes make up the 24 x 36 hero
const DEBRIS_LIFE = 4;      // seconds before a cube is gone
const DEBRIS_GRAVITY = 1400;
const DEBRIS_BOUNCE = 0.35;
const DEBRIS_FRICTION = 260; // lower slides farther

const debris = {
  pieces: [],

  // Break a rectangle into cubes that burst away from its middle.
  burst(x, y, w, h) {
    for (let col = 0; col < w / DEBRIS_SIZE; col++) {
      for (let row = 0; row < h / DEBRIS_SIZE; row++) {
        const px = x + col * DEBRIS_SIZE;
        const py = y + row * DEBRIS_SIZE;
        const sideways = (px + DEBRIS_SIZE / 2 - (x + w / 2)) / (w / 2); // -1 left .. 1 right
        this.pieces.push({
          x: px,
          y: py,
          vx: sideways * 120 + (Math.random() - 0.5) * 110,
          // Upper cubes are thrown higher.
          vy: -(60 + (1 - row * DEBRIS_SIZE / h) * 170 + Math.random() * 70),
          life: DEBRIS_LIFE,
        });
      }
    }
  },

  update(dt) {
    for (const p of this.pieces) {
      p.life -= dt;
      p.vy += DEBRIS_GRAVITY * dt;

      p.x += p.vx * dt;
      for (const [sx, sy, sw, sh] of level.solids) {
        if (!cubeTouches(p, sx, sy, sw, sh)) continue;
        p.x = p.vx > 0 ? sx - DEBRIS_SIZE : sx + sw;
        p.vx *= -DEBRIS_BOUNCE;
      }

      p.y += p.vy * dt;
      for (const [sx, sy, sw, sh] of level.solids) {
        if (!cubeTouches(p, sx, sy, sw, sh)) continue;
        if (p.vy > 0) {
          p.y = sy - DEBRIS_SIZE;
          if (p.vy > 90) { // a real impact: small bounce
            p.vy *= -DEBRIS_BOUNCE;
            p.vx *= 0.8;
          } else {         // lying on the floor: slide to a stop
            p.vy = 0;
            p.vx = approach(p.vx, 0, DEBRIS_FRICTION * dt);
          }
        } else {
          p.y = sy + sh;
          p.vy = 0;
        }
      }
    }
    this.pieces = this.pieces.filter((p) => p.life > 0 && p.y < level.height + 60);
  },
};

function cubeTouches(p, sx, sy, sw, sh) {
  return p.x < sx + sw && p.x + DEBRIS_SIZE > sx &&
         p.y < sy + sh && p.y + DEBRIS_SIZE > sy;
}
