/** Tiny vector helpers. Every function returns a fresh object; nothing is mutated. */

export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const mul = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const len = (a) => Math.hypot(a.x, a.y, a.z);

export function norm(a) {
  const l = len(a);
  return l < 1e-6 ? { x: 0, y: 0, z: 0 } : { x: a.x / l, y: a.y / l, z: a.z / l };
}

/** Horizontal distance only - keeps tall mobs from escaping ring skills. */
export function dist2d(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** Point on a circle around `center`, `radius` blocks out, `angle` in radians. */
export function onCircle(center, radius, angle, yOffset = 0) {
  return {
    x: center.x + Math.cos(angle) * radius,
    y: center.y + yOffset,
    z: center.z + Math.sin(angle) * radius,
  };
}

/** The player's flat facing direction (ignores pitch). */
export function forward2d(entity) {
  const v = entity.getViewDirection();
  return norm({ x: v.x, y: 0, z: v.z });
}

/** Unit vector 90 degrees to the right of `dir` on the horizontal plane. */
export function right2d(dir) {
  return norm({ x: -dir.z, y: 0, z: dir.x });
}

export function randomInSphere(radius) {
  let x, y, z;
  do {
    x = Math.random() * 2 - 1;
    y = Math.random() * 2 - 1;
    z = Math.random() * 2 - 1;
  } while (x * x + y * y + z * z > 1);
  return { x: x * radius, y: y * radius, z: z * radius };
}

export const TAU = Math.PI * 2;
