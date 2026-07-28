/**
 * Particle and sound kit.
 *
 * All six gravesl:* particles are greyscale and take their colour from Molang variables, so
 * one definition covers every element.  Everything here is fire-and-forget: a bad particle id
 * or a chunk that is not loaded must never take a skill down with it, so each spawn is
 * guarded.
 */

import { MolangVariableMap, system, world } from "@minecraft/server";
import { CONFIG } from "../config.js";
import * as V from "./vec.js";

let densityOverride = null;

/** Reads the player's gravesl_fx score, if they set one, and folds it into the density. */
export function densityFor(player) {
  let mult = CONFIG.particleDensity;
  if (densityOverride !== null) mult *= densityOverride;
  try {
    const obj = world.scoreboard.getObjective(CONFIG.fxObjective);
    if (obj) {
      const score = obj.getScore(player);
      if (typeof score === "number") {
        const table = CONFIG.fxLevelMultiplier;
        mult *= table[Math.max(0, Math.min(table.length - 1, score))];
      }
    }
  } catch {
    /* no objective, no participant - full density */
  }
  return mult;
}

/** Scales a particle count by the caster's density setting, always leaving at least one. */
export function scale(count, player) {
  const n = Math.round(count * (player ? densityFor(player) : CONFIG.particleDensity));
  return Math.max(1, n);
}

function vars({ color, size = 0.3, dir, speed = 0, life = 0.8, gravity = 0 }) {
  const mv = new MolangVariableMap();
  mv.setColorRGB("color", {
    red: color[0],
    green: color[1],
    blue: color[2],
  });
  mv.setFloat("size", size);
  mv.setFloat("speed", speed);
  mv.setFloat("life", life);
  mv.setFloat("gravity", gravity);
  mv.setVector3("dir", dir ?? { x: 0, y: 1, z: 0 });
  return mv;
}

/** Spawns one of our tintable particles. Never throws. */
export function p(dim, id, loc, opts) {
  try {
    dim.spawnParticle(id, loc, vars(opts));
  } catch {
    /* unloaded chunk or out of world bounds */
  }
}

/** Spawns a vanilla particle by id. Never throws. */
export function vanilla(dim, id, loc) {
  try {
    dim.spawnParticle(id, loc);
  } catch {
    /* unknown id on this version, or unloaded chunk */
  }
}

export function sound(dim, id, loc, volume = 1, pitch = 1) {
  try {
    dim.playSound(id, loc, { volume, pitch });
  } catch {
    /* unknown sound id */
  }
}

/* ------------------------------------------------------------------ shapes */

/** A flat ring of dust at a fixed height. */
export function ring(dim, center, radius, count, opts) {
  const n = Math.max(4, Math.round(count));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * V.TAU + (opts.phase ?? 0);
    p(dim, opts.id ?? "gravesl:dust", V.onCircle(center, radius, a, opts.y ?? 0), opts);
  }
}

/** A ring whose particles fly outward - reads as a shockwave. */
export function shockRing(dim, center, radius, count, opts) {
  const n = Math.max(6, Math.round(count));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * V.TAU;
    const at = V.onCircle(center, radius, a, opts.y ?? 0.2);
    p(dim, opts.id ?? "gravesl:spark", at, {
      ...opts,
      dir: { x: Math.cos(a), y: 0.05, z: Math.sin(a) },
      speed: opts.speed ?? 1.4,
    });
  }
}

/** A rising helix. `turns` full rotations over `height` blocks. */
export function spiral(dim, base, radius, height, turns, count, opts) {
  const n = Math.max(6, Math.round(count));
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const a = t * V.TAU * turns + (opts.phase ?? 0);
    p(dim, opts.id ?? "gravesl:aura", V.onCircle(base, radius * (1 - t * 0.25), a, t * height), opts);
  }
}

/** A hollow dome of particles. */
export function dome(dim, center, radius, count, opts) {
  const n = Math.max(8, Math.round(count));
  for (let i = 0; i < n; i++) {
    const u = Math.random();
    const theta = Math.random() * V.TAU;
    const phi = Math.acos(1 - u); // upper hemisphere only
    p(
      dim,
      opts.id ?? "gravesl:dust",
      {
        x: center.x + radius * Math.sin(phi) * Math.cos(theta),
        y: center.y + radius * Math.cos(phi),
        z: center.z + radius * Math.sin(phi) * Math.sin(theta),
      },
      opts
    );
  }
}

/** A straight line of particles from `from` along `dir`. */
export function beam(dim, from, dir, length, opts) {
  const step = opts.step ?? 0.45;
  const d = V.norm(dir);
  for (let t = 0; t < length; t += step) {
    p(dim, opts.id ?? "gravesl:spark", V.add(from, V.mul(d, t)), { ...opts, dir: d });
  }
}

/** A vertical column, used for judgement pillars and hell gates. */
export function column(dim, base, height, count, opts) {
  const n = Math.max(4, Math.round(count));
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const a = Math.random() * V.TAU;
    const r = (opts.radius ?? 0.45) * (1 - t * 0.4);
    p(dim, opts.id ?? "gravesl:aura", V.onCircle(base, r, a, t * height), opts);
  }
}

/** An outward burst from a point. */
export function burst(dim, center, count, opts) {
  const n = Math.max(4, Math.round(count));
  for (let i = 0; i < n; i++) {
    const d = V.norm(V.randomInSphere(1));
    p(dim, opts.id ?? "gravesl:spark", center, { ...opts, dir: d, speed: opts.speed ?? 1.2 });
  }
}

/** A single bright flash. Cheap; use it to punctuate every activation. */
export function flash(dim, loc, color, size = 2.2, life = 0.45) {
  p(dim, "gravesl:flash", loc, { color, size, life });
}

/** A flat scorch decal on the ground. */
export function scorch(dim, loc, color, size = 1.4, life = 1.6) {
  p(dim, "gravesl:scorch", loc, { color, size, life });
}

/** A slowly turning rune plate, for ritual circles. */
export function rune(dim, loc, color, size = 2.5, life = 1.2) {
  p(dim, "gravesl:rune", loc, { color, size, life });
}

/**
 * The signature "arc of the blade" swing trail: a short crescent in front of the attacker.
 */
export function slashArc(player, color, radius = 2.6, count = 22) {
  const dim = player.dimension;
  const base = player.location;
  const dir = V.forward2d(player);
  const yaw = Math.atan2(dir.z, dir.x);
  const n = scale(count, player);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1 || 1);
    const a = yaw - 1.05 + t * 2.1;
    const at = {
      x: base.x + Math.cos(a) * radius,
      y: base.y + 1.1 + Math.sin(t * Math.PI) * 0.55,
      z: base.z + Math.sin(a) * radius,
    };
    p(dim, "gravesl:spark", at, {
      color,
      size: 0.42,
      life: 0.3,
      dir: { x: Math.cos(a), y: 0, z: Math.sin(a) },
      speed: 0.35,
    });
  }
}

/**
 * Runs `fn(step, total)` once per `every` ticks for `total` steps. Used by every skill that
 * plays out over time. Returns a cancel function.
 */
export function overTime(total, every, fn) {
  let step = 0;
  let handle = system.runInterval(() => {
    try {
      fn(step, total);
    } catch {
      /* the caster may have left, or a chunk unloaded mid effect */
    }
    if (++step >= total) system.clearRun(handle);
  }, every);
  return () => system.clearRun(handle);
}

/** For debugging / integration tests. */
export function setDensityOverride(value) {
  densityOverride = value;
}
