/**
 * Particle and sound kit - vanilla particles only.
 *
 * The first version shipped custom particle definitions tinted through Molang variables.
 * Bedrock rejected the vector variables (`unable to find member variable .x`), so every
 * effect now uses stock Minecraft particle ids. No custom particle files, no Molang.
 *
 * Each element gets its own palette, which is what makes eleven weapons look different
 * while sharing the same shape helpers (ring, dome, spiral, beam, column, burst).
 *
 * Spawns are guarded and every failure is counted, so `/gravesl:diag` can report exactly
 * which particle id a given Minecraft version refused.
 */

import { system } from "@minecraft/server";
import { CONFIG } from "../config.js";
import * as V from "./vec.js";

/** particle id -> how many times it failed to spawn. Read by the diagnostics command. */
export const spawnFailures = new Map();
export const spawnCounts = new Map();

let densityOverride = null;
const fxLevels = new Map(); // playerId -> 0..3

export function setFxLevel(playerId, level) {
  fxLevels.set(playerId, Math.max(0, Math.min(CONFIG.fxLevelMultiplier.length - 1, level | 0)));
}

export function getFxLevel(playerId) {
  return fxLevels.get(playerId) ?? 0;
}

export function densityFor(player) {
  let mult = CONFIG.particleDensity;
  if (densityOverride !== null) mult *= densityOverride;
  return mult * CONFIG.fxLevelMultiplier[getFxLevel(player?.id)];
}

/** Scales a particle count by the caster's FX level, always leaving at least one. */
export function scale(count, player) {
  return Math.max(1, Math.round(count * densityFor(player)));
}

/* ------------------------------------------------------------------ palettes */

/**
 * Per element particle sets. `mote` is the workhorse used in rings and spirals, `spark` is
 * the sharper accent, `heavy` is reserved for impacts, `emitter` is a one-shot vanilla
 * emitter, and `ground` is what settles on the floor.
 */
export const PALETTE = {
  fire: {
    mote: "minecraft:basic_flame_particle",
    spark: "minecraft:lava_particle",
    heavy: "minecraft:mobflame_single",
    emitter: "minecraft:huge_explosion_emitter",
    ground: "minecraft:campfire_smoke_particle",
  },
  sculk: {
    mote: "minecraft:sculk_soul_particle",
    spark: "minecraft:sculk_charge_pop_particle",
    heavy: "minecraft:soul_particle",
    emitter: "minecraft:sonic_explosion",
    ground: "minecraft:basic_smoke_particle",
  },
  ice: {
    mote: "minecraft:snowflake_particle",
    spark: "minecraft:basic_crit_particle",
    heavy: "minecraft:ice_evaporation_emitter",
    emitter: "minecraft:ice_evaporation_emitter",
    ground: "minecraft:water_splash_particle",
  },
  thunder: {
    mote: "minecraft:electric_spark_particle",
    spark: "minecraft:basic_crit_particle",
    heavy: "minecraft:critical_hit_emitter",
    emitter: "minecraft:large_explosion",
    ground: "minecraft:basic_smoke_particle",
  },
  holy: {
    mote: "minecraft:totem_particle",
    spark: "minecraft:endrod",
    heavy: "minecraft:enchanting_table_particle",
    emitter: "minecraft:large_explosion",
    ground: "minecraft:villager_happy",
  },
  poison: {
    mote: "minecraft:villager_happy",
    spark: "minecraft:villager_angry",
    heavy: "minecraft:basic_smoke_particle",
    emitter: "minecraft:large_explosion",
    ground: "minecraft:campfire_smoke_particle",
  },
  blood: {
    mote: "minecraft:basic_crit_particle",
    spark: "minecraft:critical_hit_emitter",
    heavy: "minecraft:redstone_ore_dust_particle",
    emitter: "minecraft:large_explosion",
    ground: "minecraft:basic_smoke_particle",
  },
  sand: {
    mote: "minecraft:basic_smoke_particle",
    spark: "minecraft:campfire_smoke_particle",
    heavy: "minecraft:basic_crit_particle",
    emitter: "minecraft:large_explosion",
    ground: "minecraft:campfire_smoke_particle",
  },
  nature: {
    mote: "minecraft:villager_happy",
    spark: "minecraft:endrod",
    heavy: "minecraft:basic_smoke_particle",
    emitter: "minecraft:large_explosion",
    ground: "minecraft:villager_happy",
  },
  cosmic: {
    mote: "minecraft:endrod",
    spark: "minecraft:enchanting_table_particle",
    heavy: "minecraft:portal_reverse_particle",
    emitter: "minecraft:huge_explosion_emitter",
    ground: "minecraft:basic_smoke_particle",
  },
  demon: {
    mote: "minecraft:soul_particle",
    spark: "minecraft:dragon_breath_fire",
    heavy: "minecraft:basic_flame_particle",
    emitter: "minecraft:huge_explosion_emitter",
    ground: "minecraft:campfire_smoke_particle",
  },
};

/* ------------------------------------------------------------------ raw spawn */

/** Spawns a vanilla particle. Never throws; failures are counted for diagnostics. */
export function p(dim, id, loc) {
  try {
    dim.spawnParticle(id, loc);
    spawnCounts.set(id, (spawnCounts.get(id) ?? 0) + 1);
  } catch {
    spawnFailures.set(id, (spawnFailures.get(id) ?? 0) + 1);
  }
}

export function sound(dim, id, loc, volume = 1, pitch = 1) {
  try {
    dim.playSound(id, loc, { volume, pitch });
  } catch {
    /* unknown sound id on this version */
  }
}

/* ------------------------------------------------------------------ shapes
 * Every shape takes the element's palette so the caller reads as
 *   FX.ring(dim, at, 8, FX.scale(40, player), pal.mote)
 */

export function ring(dim, center, radius, count, id, { y = 0, phase = 0 } = {}) {
  const n = Math.max(4, Math.round(count));
  for (let i = 0; i < n; i++) {
    p(dim, id, V.onCircle(center, radius, (i / n) * V.TAU + phase, y));
  }
}

/** Two counter-rotating rings; reads much better than a single flat circle. */
export function doubleRing(dim, center, radius, count, id, phase = 0) {
  ring(dim, center, radius, count / 2, id, { y: 0.15, phase });
  ring(dim, center, radius * 0.82, count / 2, id, { y: 0.9, phase: -phase });
}

export function spiral(dim, base, radius, height, turns, count, id, phase = 0) {
  const n = Math.max(6, Math.round(count));
  for (let i = 0; i < n; i++) {
    const t = i / n;
    p(dim, id, V.onCircle(base, radius * (1 - t * 0.3), t * V.TAU * turns + phase, t * height));
  }
}

export function dome(dim, center, radius, count, id) {
  const n = Math.max(8, Math.round(count));
  for (let i = 0; i < n; i++) {
    const theta = Math.random() * V.TAU;
    const phi = Math.acos(1 - Math.random());
    p(dim, id, {
      x: center.x + radius * Math.sin(phi) * Math.cos(theta),
      y: center.y + radius * Math.cos(phi),
      z: center.z + radius * Math.sin(phi) * Math.sin(theta),
    });
  }
}

export function beam(dim, from, dir, length, id, step = 0.4) {
  const d = V.norm(dir);
  for (let t = 0; t < length; t += step) p(dim, id, V.add(from, V.mul(d, t)));
}

export function column(dim, base, height, count, id, radius = 0.5) {
  const n = Math.max(4, Math.round(count));
  for (let i = 0; i < n; i++) {
    const t = i / n;
    p(dim, id, V.onCircle(base, radius * (1 - t * 0.35), Math.random() * V.TAU, t * height));
  }
}

export function burst(dim, center, count, id, spread = 1.4) {
  const n = Math.max(4, Math.round(count));
  for (let i = 0; i < n; i++) {
    p(dim, id, V.add(center, V.mul(V.norm(V.randomInSphere(1)), Math.random() * spread)));
  }
}

/** Filled disc on the floor - the "arena marker" look. */
export function disc(dim, center, radius, count, id, y = 0.15) {
  const n = Math.max(6, Math.round(count));
  for (let i = 0; i < n; i++) {
    const r = radius * Math.sqrt(Math.random());
    p(dim, id, V.onCircle(center, r, Math.random() * V.TAU, y));
  }
}

/** A wall of particles across the caster's facing - used for cleaves and shockwaves. */
export function wall(dim, center, dir, width, height, count, id) {
  const side = V.right2d(dir);
  const n = Math.max(6, Math.round(count));
  for (let i = 0; i < n; i++) {
    const u = (i / n - 0.5) * width;
    p(dim, id, {
      x: center.x + side.x * u,
      y: center.y + Math.random() * height,
      z: center.z + side.z * u,
    });
  }
}

/** The crescent swing trail in front of the attacker. */
export function slashArc(player, id, radius = 2.6, count = 20) {
  const dim = player.dimension;
  const base = player.location;
  const dir = V.forward2d(player);
  const yaw = Math.atan2(dir.z, dir.x);
  const n = scale(count, player);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1 || 1);
    const a = yaw - 1.05 + t * 2.1;
    p(dim, id, {
      x: base.x + Math.cos(a) * radius,
      y: base.y + 1.05 + Math.sin(t * Math.PI) * 0.6,
      z: base.z + Math.sin(a) * radius,
    });
  }
}

/**
 * Runs `fn(step, total)` every `every` ticks for `total` steps. Used by every skill that
 * plays out over time. Returns a cancel function.
 */
export function overTime(total, every, fn) {
  let step = 0;
  const handle = system.runInterval(() => {
    try {
      fn(step, total);
    } catch {
      /* caster gone or chunk unloaded mid effect */
    }
    if (++step >= total) system.clearRun(handle);
  }, every);
  return () => system.clearRun(handle);
}

export function setDensityOverride(value) {
  densityOverride = value;
}

/** Every particle id this module can emit - used by the validator and the diag command. */
export function allParticleIds() {
  const ids = new Set();
  for (const pal of Object.values(PALETTE)) for (const id of Object.values(pal)) ids.add(id);
  return [...ids];
}
