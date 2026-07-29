/**
 * The eleven legendary weapons.
 *
 * Each weapon has six pieces: damage, an area basic attack, a mobility dash, skill 1,
 * skill 2 and an ultimate with its own cutscene.
 *
 * Skills are deliberately built from *different mechanics*, not the same pulse with a new
 * colour. The archetypes in use:
 *
 *   pulse aura      damage ticks around the caster            (Prahara Agni S1)
 *   terrain field   rewrites the ground, zone damage          (Prahara Agni S2, Bisa Halimun S2)
 *   blink strike    teleports to each target in turn          (Wardenlier S1)
 *   reflect dome    absorbs, then returns damage              (Wardenlier S2)
 *   travelling wave a wall that sweeps forward                (Kalabeku S1)
 *   freeze trap     encases each target in blocks             (Kalabeku S2, Sumpah Firaun S2)
 *   chain           hops target to target with falloff        (Guntur Wisesa S1)
 *   turrets         stationary emitters that keep firing      (Guntur Wisesa S2, Amuk Rimba S2)
 *   mark + detonate marks now, explodes later                 (Cahaya Nirwana S1)
 *   ward            buffs the caster and allies               (Cahaya Nirwana S2)
 *   creeping ring   an expanding front                        (Bisa Halimun S1)
 *   drain beam      single target execute that heals          (Nadi Darah S1)
 *   pact            self buff paid for in health              (Nadi Darah S2, Murka Iblis S2)
 *   barrage         many small impacts over an area           (Sumpah Firaun S1, Lorong Kosmos S1)
 *   root snare      immobilises, damage over time             (Amuk Rimba S1)
 *   vortex          pulls in, then implodes                   (Lorong Kosmos S2)
 *   pierce beam     a line that punches through everything    (Murka Iblis S1)
 */

import { system } from "@minecraft/server";
import { CONFIG } from "./config.js";
import * as V from "./lib/vec.js";
import * as FX from "./lib/fx.js";
import * as C from "./lib/combat.js";
import * as T from "./lib/terrain.js";
import { cinematic, SHOT } from "./lib/cutscene.js";
import { dash, dashDirection } from "./lib/mobility.js";
import * as HUD from "./lib/hud.js";

const S = 20; // ticks per second

/* ================================================================== shared pieces */

function pal(weapon) {
  return FX.PALETTE[weapon.element];
}

/**
 * The flash + sound that opens every skill.
 * The sound comes from the weapon's own set, so each blade is recognisable by ear alone.
 */
function open(player, weapon, name, { sound, pitch = 1 } = {}) {
  const dim = player.dimension;
  const at = V.add(player.location, { x: 0, y: 1, z: 0 });
  const p = pal(weapon);
  FX.p(dim, p.emitter, at);
  FX.burst(dim, at, FX.scale(30, player), p.spark, 2.0);
  FX.doubleRing(dim, player.location, 2.2, FX.scale(30, player), p.mote);
  FX.sound(dim, sound ?? weapon.sounds.cast, at, 1, pitch);
  HUD.cast(player, weapon, name);
}

/** Ground each element leaves behind when it strikes. */
const GROUND = {
  scorch: "scorch",
  frost: {
    "minecraft:water": "minecraft:ice",
    "minecraft:grass_block": "minecraft:snow",
    "minecraft:dirt": "minecraft:snow",
  },
  moss: {
    "minecraft:dirt": "minecraft:moss_block",
    "minecraft:coarse_dirt": "minecraft:moss_block",
    "minecraft:sand": "minecraft:grass_block",
  },
  sand: {
    "minecraft:grass_block": "minecraft:sand",
    "minecraft:dirt": "minecraft:sand",
    "minecraft:water": "minecraft:sand",
  },
  sculk: {
    "minecraft:grass_block": "minecraft:sculk",
    "minecraft:dirt": "minecraft:sculk",
    "minecraft:stone": "minecraft:sculk",
  },
  blood: {
    "minecraft:grass_block": "minecraft:crimson_nylium",
    "minecraft:dirt": "minecraft:coarse_dirt",
  },
};

function applyGround(player, weapon, radius) {
  const kind = weapon.ground;
  if (!kind) return;
  if (kind === "scorch") T.scorchEarth(player.dimension, player.location, radius);
  else if (GROUND[kind]) T.convertSurface(player.dimension, player.location, radius, GROUND[kind]);
}

/** The area component of a normal swing. */
function areaSwing(player, weapon, target, perTarget, { radius, factor } = {}) {
  const r = radius ?? CONFIG.basicAttack.radius;
  const splash = weapon.damage * (factor ?? CONFIG.basicAttack.splashFactor);
  const p = pal(weapon);
  const dim = player.dimension;
  FX.slashArc(player, p.spark, r * 0.75, 22);
  FX.slashArc(player, p.mote, r * 0.55, 14);
  FX.sound(dim, weapon.sounds.hit, player.location, 0.7, 0.9 + Math.random() * 0.3);
  applyGround(player, weapon, r * 0.8);

  if (target) perTarget(target, true);
  for (const e of C.targetsAround(player, player.location, r, { flat: true })) {
    if (target && e.id === target.id) continue;
    C.hurt(e, splash, player);
    perTarget(e, false);
    FX.p(dim, p.spark, V.add(e.location, { x: 0, y: 1, z: 0 }));
  }
}

/** Cosmetic dash trail shared by all mobility skills. */
function trail(player, weapon, extra) {
  const p = pal(weapon);
  return (loc, step) => {
    FX.burst(player.dimension, V.add(loc, { x: 0, y: 0.9, z: 0 }), FX.scale(10, player), p.mote, 1.1);
    FX.p(player.dimension, p.ground, { ...loc, y: loc.y + 0.1 });
    if (extra) extra(loc, step);
  };
}

function dashHits(player, weapon, amount, onHit) {
  const seen = new Set();
  return (loc) => {
    for (const e of C.targetsAround(player, loc, 2.4)) {
      C.hurt(e, seen.has(e.id) ? amount * 0.3 : amount, player);
      if (!seen.has(e.id)) {
        seen.add(e.id);
        if (onHit) onHit(e);
      }
    }
  };
}

/* ------------------------------------------------------------------ archetypes */

/** Damage ticks in a radius around the caster for a while. */
function pulseAura(player, weapon, { radius, ticks, every, damage, onTick, onHit }) {
  const dim = player.dimension;
  const p = pal(weapon);
  FX.overTime(Math.floor(ticks / every), every, (i) => {
    if (!player.isValid) return;
    const origin = player.location;
    const phase = i * 0.5;
    for (let k = 0; k < 3; k++) {
      FX.ring(dim, origin, radius * (0.35 + k * 0.32), FX.scale(radius * 3, player), p.mote, {
        y: 0.6 + k * 0.4,
        phase: k % 2 ? phase : -phase,
      });
    }
    if (onTick) onTick(origin, i);
    for (const e of C.targetsAround(player, origin, radius, { flat: true })) {
      C.hurt(e, damage, player);
      FX.p(dim, p.spark, V.add(e.location, { x: 0, y: 1, z: 0 }));
      if (onHit) onHit(e, i);
    }
  });
}

/** Expanding rings of damage. Each target is only hit by the ring that reaches it. */
function novaRings(player, weapon, { steps, every, radiusAt, damageAt, onHit }) {
  const dim = player.dimension;
  const p = pal(weapon);
  const origin = { ...player.location };
  FX.overTime(steps, every, (i) => {
    const r = radiusAt(i);
    FX.ring(dim, { ...origin, y: origin.y + 0.3 }, r, FX.scale(r * 6, player), p.spark);
    FX.ring(dim, { ...origin, y: origin.y + 1.1 }, r * 0.9, FX.scale(r * 4, player), p.mote);
    const inner = i === 0 ? 0 : radiusAt(i - 1);
    for (const e of C.targetsAround(player, origin, r, { flat: true })) {
      if (V.dist2d(e.location, origin) < inner - 0.5) continue;
      C.hurt(e, damageAt(i), player);
      if (onHit) onHit(e);
    }
  });
}

/** A wall that sweeps forward from the caster, hitting everything it crosses once. */
function travellingWave(player, weapon, { length, width, damage, steps, onHit, ground }) {
  const dim = player.dimension;
  const p = pal(weapon);
  const origin = { ...player.location };
  const dir = V.forward2d(player);
  const hit = new Set();
  FX.overTime(steps, 2, (i) => {
    const t = (i + 1) / steps;
    const at = V.add(origin, V.mul(dir, t * length));
    FX.wall(dim, { ...at, y: at.y + 0.2 }, dir, width, 3.2, FX.scale(width * 5, player), p.mote);
    FX.wall(dim, { ...at, y: at.y + 0.2 }, dir, width * 0.7, 2.0, FX.scale(width * 3, player), p.spark);
    if (ground) T.convertSurface(dim, at, width * 0.5, ground);
    for (const e of C.targetsAround(player, at, width * 0.6)) {
      if (hit.has(e.id)) continue;
      hit.add(e.id);
      C.hurt(e, damage, player);
      C.knockAway(e, origin, 0.7, 0.4);
      if (onHit) onHit(e);
    }
  });
}

/** Teleports behind each target in turn and strikes. */
function blinkStrike(player, weapon, { radius, count, damage, onHit, gap = 6 }) {
  const dim = player.dimension;
  const p = pal(weapon);
  const pool = C.targetsAround(player, player.location, radius, { flat: true }).slice(0, count);
  const home = { ...player.location };
  pool.forEach((target, i) => {
    system.runTimeout(() => {
      if (!player.isValid || !target.isValid) return;
      const behind = V.add(target.location, V.mul(V.forward2d(player), -1.4));
      FX.p(dim, p.emitter, V.add(player.location, { x: 0, y: 1, z: 0 }));
      try {
        player.teleport(
          { x: behind.x, y: target.location.y, z: behind.z },
          { dimension: dim, keepVelocity: false }
        );
      } catch {
        /* blocked, strike from where we are */
      }
      FX.slashArc(player, p.spark, 2.4, 24);
      FX.burst(dim, V.add(target.location, { x: 0, y: 1, z: 0 }), FX.scale(24, player), p.heavy, 1.4);
      FX.sound(dim, "mob.enderdragon.flap", target.location, 1, 1.6);
      C.hurt(target, damage, player);
      C.knockAway(target, player.location, 0.5, 0.5);
      if (onHit) onHit(target);
    }, i * gap);
  });
  // and back to where they started
  system.runTimeout(() => {
    if (!player.isValid) return;
    try {
      player.teleport(home, { dimension: dim, keepVelocity: false });
    } catch {
      /* ignore */
    }
    FX.p(dim, p.emitter, V.add(home, { x: 0, y: 1, z: 0 }));
  }, pool.length * gap + 6);
  return pool.length;
}

/** Marks targets, then blows the marks up together. */
function markDetonate(player, weapon, { radius, delay, damage, onDetonate }) {
  const dim = player.dimension;
  const p = pal(weapon);
  const marked = C.targetsAround(player, player.location, radius, { flat: true });
  for (const e of marked) {
    C.effect(e, "glowing", delay + 20, 0, false);
  }
  FX.overTime(Math.floor(delay / 4), 4, () => {
    for (const e of marked) {
      if (!e.isValid) continue;
      FX.column(dim, e.location, 3.2, FX.scale(10, player), p.mote, 0.35);
      FX.p(dim, p.spark, V.add(e.location, { x: 0, y: 2.4, z: 0 }));
    }
  });
  system.runTimeout(() => {
    for (const e of marked) {
      if (!e.isValid) continue;
      FX.p(dim, p.emitter, V.add(e.location, { x: 0, y: 1, z: 0 }));
      FX.burst(dim, e.location, FX.scale(30, player), p.heavy, 2.0);
      C.hurt(e, damage, player);
      C.knockAway(e, player.location, 0.8, 0.7);
      if (onDetonate) onDetonate(e);
      for (const o of C.targetsAround(player, e.location, 3)) {
        if (o.id !== e.id) C.hurt(o, damage * 0.4, player);
      }
    }
    FX.sound(dim, "random.explode", player.location, 1, 1.1);
  }, delay);
  return marked.length;
}

/** Stationary emitters placed in a ring that keep firing at whatever is near them. */
function summonTurrets(player, weapon, { count, distance, ticks, every, damage, blockType, onHit }) {
  const dim = player.dimension;
  const p = pal(weapon);
  const origin = { ...player.location };
  const spots = [];
  for (let k = 0; k < count; k++) {
    const at = V.onCircle(origin, distance, (k / count) * V.TAU);
    const y = T.surfaceY(dim, Math.floor(at.x), Math.floor(at.z), origin.y);
    const base = { x: at.x, y: (y ?? Math.floor(origin.y)) + 1, z: at.z };
    spots.push(base);
    if (blockType) {
      const plan = [];
      for (let dy = 0; dy < 3; dy++) {
        plan.push({ x: Math.floor(at.x), y: Math.floor(base.y) + dy, z: Math.floor(at.z), type: blockType });
      }
      T.applyTemporary(dim, plan, ticks);
    }
  }
  FX.overTime(Math.floor(ticks / every), every, (i) => {
    for (const base of spots) {
      FX.column(dim, base, 3.6, FX.scale(12, player), p.mote, 0.6);
      FX.p(dim, p.spark, V.add(base, { x: 0, y: 3.2, z: 0 }));
      const near = C.targetsAround(player, base, 7);
      for (const e of near) {
        FX.beam(dim, V.add(base, { x: 0, y: 2.6, z: 0 }), V.sub(e.location, base), V.dist(base, e.location), p.spark, 0.5);
        if (i % 2 === 0) {
          C.hurt(e, damage, player);
          if (onHit) onHit(e);
        }
      }
    }
  });
  return spots;
}

/** Many small impacts scattered over an area. */
function barrage(player, weapon, { shots, radius, gap, damage, splash, fromSky, onHit }) {
  const dim = player.dimension;
  const p = pal(weapon);
  const origin = { ...player.location };
  for (let i = 0; i < shots; i++) {
    system.runTimeout(() => {
      if (!player.isValid) return;
      const known = C.targetsAround(player, origin, radius, { flat: true });
      const at =
        known.length && i % 2 === 0
          ? { ...known[Math.floor(Math.random() * known.length)].location }
          : V.onCircle(origin, Math.random() * radius, Math.random() * V.TAU);
      if (fromSky) {
        FX.beam(dim, { ...at, y: at.y + 14 }, { x: 0, y: -1, z: 0 }, 14, p.mote, 0.7);
      }
      FX.p(dim, p.emitter, at);
      FX.burst(dim, at, FX.scale(24, player), p.spark, 2.2);
      FX.sound(dim, "random.explode", at, 0.8, 1.2 + Math.random() * 0.3);
      for (const e of C.targetsAround(player, at, splash ?? 4)) {
        C.hurt(e, damage, player);
        C.knockAway(e, at, 0.6, 0.5);
        if (onHit) onHit(e);
      }
    }, i * gap);
  }
}

/** Pulls everything toward a point, then implodes. */
function vortex(player, weapon, { core, ticks, radius, pull, tickDamage, burstDamage, onBurst }) {
  const dim = player.dimension;
  const p = pal(weapon);
  FX.overTime(Math.floor(ticks / 2), 2, (i) => {
    const t = (i * 2) / ticks;
    FX.dome(dim, core, 1.0 + Math.sin(i * 0.4) * 0.35, FX.scale(14, player), p.heavy);
    FX.spiral(dim, V.add(core, { x: 0, y: -2.5, z: 0 }), radius * 0.45 * (1 - t * 0.7), 5, 3, FX.scale(30, player), p.mote, i * 0.9);
    for (const e of C.targetsAround(player, core, radius)) {
      C.pullToward(e, core, pull);
      if (i % 4 === 0) C.hurt(e, tickDamage, player);
    }
  });
  system.runTimeout(() => {
    FX.p(dim, p.emitter, core);
    FX.burst(dim, core, FX.scale(60, player), p.spark, 4);
    FX.sound(dim, "mob.enderdragon.death", core, 1, 1.4);
    for (const e of C.targetsAround(player, core, radius * 0.75)) {
      C.hurt(e, burstDamage, player);
      C.knockAway(e, core, 1.8, 1.1);
      if (onBurst) onBurst(e);
    }
  }, ticks);
}

/** A line that punches through everything in front of the caster. */
function pierceBeam(player, weapon, { length, width, damage, ticks, onHit }) {
  const dim = player.dimension;
  const p = pal(weapon);
  const eye = V.add(player.location, { x: 0, y: 1.5, z: 0 });
  const dir = player.getViewDirection();
  FX.overTime(ticks, 2, (i) => {
    FX.beam(dim, eye, dir, length, p.spark, 0.35);
    FX.beam(dim, V.add(eye, { x: 0, y: 0.15, z: 0 }), dir, length, p.mote, 0.55);
    for (let t = 1; t < length; t += 1.5) {
      const at = V.add(eye, V.mul(dir, t));
      if (i % 2 === 0) {
        for (const e of C.targetsAround(player, at, width)) {
          C.hurt(e, damage, player);
          if (onHit) onHit(e);
        }
      }
    }
  });
}

/** Single target drain that feeds the caster. */
function drainBeam(player, weapon, { radius, ticks, every, damage, healRatio }) {
  const dim = player.dimension;
  const p = pal(weapon);
  let locked = C.targetsAround(player, player.location, radius, { flat: true })[0];
  FX.overTime(Math.floor(ticks / every), every, () => {
    if (!player.isValid) return;
    if (!locked || !locked.isValid) {
      locked = C.targetsAround(player, player.location, radius, { flat: true })[0];
    }
    if (!locked) return;
    const from = V.add(locked.location, { x: 0, y: 1, z: 0 });
    const to = V.add(player.location, { x: 0, y: 1.3, z: 0 });
    FX.beam(dim, from, V.sub(to, from), V.dist(from, to), p.spark, 0.3);
    FX.spiral(dim, locked.location, 1.2, 2.4, 2, FX.scale(14, player), p.mote);
    C.hurt(locked, damage, player);
    C.effect(locked, "weakness", 3 * S, 1);
    C.heal(player, damage * healRatio);
    FX.p(dim, "minecraft:heart_particle", V.add(player.location, { x: 0, y: 2.2, z: 0 }));
  });
}

/** Encases each nearby target in blocks. */
function encase(player, weapon, { radius, ticks, shell, core, damage, effects }) {
  const dim = player.dimension;
  const p = pal(weapon);
  const victims = C.targetsAround(player, player.location, radius, { flat: true });
  victims.forEach((e, i) => {
    system.runTimeout(() => {
      if (!e.isValid) return;
      const at = e.location;
      const plan = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          for (let dy = 0; dy <= 2; dy++) {
            const isShell = dx !== 0 || dz !== 0 || dy === 2;
            plan.push({
              x: Math.floor(at.x) + dx,
              y: Math.floor(at.y) + dy,
              z: Math.floor(at.z) + dz,
              type: isShell ? shell : core,
            });
          }
        }
      }
      T.applyTemporary(dim, plan, ticks);
      C.hurt(e, damage, player);
      for (const [type, amp] of effects) C.effect(e, type, ticks, amp);
      FX.p(dim, p.emitter, V.add(at, { x: 0, y: 1, z: 0 }));
      FX.overTime(Math.floor(ticks / 6), 6, (k) => {
        FX.column(dim, at, 3.4, FX.scale(12, player), p.mote, 1.2);
        FX.ring(dim, at, 1.8, FX.scale(12, player), p.spark, { y: 0.2, phase: k * 0.4 });
      });
    }, i * 4);
  });
  return victims.length;
}

/* ================================================================== weapon table */

export const WEAPONS = {
  /* ============================================================ 1. PRAHARA AGNI */
  prahara_agni: {
    id: "prahara_agni",
    name: "Prahara Agni",
    colour: "6",
    lore: "Bilah Sang Dewa Api",
    damage: 10,
    element: "fire",
    sounds: {
      cast: "mob.blaze.shoot",
      hit: "fire.ignite",
      ult: "mob.ghast.scream",
      impact: "random.explode",
      special: "mob.blaze.breathe",
    },
    ground: "scorch",
    cooldowns: { mobility: 90, skill1: 260, skill2: 460, ultimate: 900 },
    names: {
      mobility: "Lonjakan Api",
      skill1: "Narasi Sang Dewa Api",
      skill2: "Neraka",
      ultimate: "Hantaman Raja Api",
    },

    basic(player, target) {
      const w = WEAPONS.prahara_agni;
      areaSwing(player, w, target, (e) => {
        C.ignite(e, 4);
        FX.column(player.dimension, e.location, 2.2, FX.scale(10, player), pal(w).mote, 0.35);
      });
    },

    mobility(player) {
      const w = WEAPONS.prahara_agni;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`);
      const hit = dashHits(player, w, 6, (e) => C.ignite(e, 3));
      dash(player, dir, trail(player, w, (loc) => {
        hit(loc);
        T.fieldOf(player.dimension, loc, 1.4, "minecraft:fire", 60);
      }), { ticks: 8, speed: 1.0 });
    },

    /** PULSE AURA - fire orbs circle every entity within 10 blocks, half a heart a pulse. */
    skill1(player) {
      const w = WEAPONS.prahara_agni;
      open(player, w, w.names.skill1);
      const dim = player.dimension;
      const p = pal(w);
      pulseAura(player, w, {
        radius: 10,
        ticks: 8 * S,
        every: 5,
        damage: 1, // 0.5 heart per pulse
        onTick: (origin, i) => {
          if (i % 6 === 0) T.scorchEarth(dim, origin, 6);
        },
        onHit: (e, i) => {
          C.ignite(e, 2);
          for (let k = 0; k < 3; k++) {
            const a = i * 0.9 + (k * V.TAU) / 3;
            FX.p(dim, p.heavy, V.onCircle(e.location, 1.15, a, 0.9 + Math.sin(i * 0.5 + k) * 0.5));
          }
        },
      });
    },

    /** TERRAIN FIELD - 10 blocks of lava, glass box keeping the wielder alive. */
    skill2(player) {
      const w = WEAPONS.prahara_agni;
      open(player, w, w.names.skill2);
      const dim = player.dimension;
      const p = pal(w);
      const origin = { ...player.location };
      const dur = CONFIG.terrain.lavaDuration;

      T.cageAround(player, "minecraft:glass", dur);
      C.effect(player, "fire_resistance", dur + 60, 0, false);
      C.effect(player, "resistance", dur + 20, 1, false);

      system.runTimeout(() => {
        T.fieldOf(dim, origin, 10, "minecraft:lava", dur, { skipRadius: 2.2 });
        FX.sound(dim, "bucket.empty_lava", origin, 1, 0.7);
      }, 8);

      FX.overTime(Math.floor(dur / 10), 10, (i) => {
        FX.dome(dim, { ...origin, y: origin.y + 0.3 }, 10, FX.scale(48, player), p.mote);
        FX.ring(dim, { ...origin, y: origin.y + 0.2 }, 10, FX.scale(70, player), p.spark, { phase: i * 0.2 });
        for (const e of C.targetsAround(player, origin, 10.5, { flat: true })) {
          C.ignite(e, 5);
          C.hurt(e, 3, player);
        }
        if (i % 3 === 0) FX.sound(dim, "fire.fire", origin, 0.8, 0.8);
      });
      system.runTimeout(() => T.scorchEarth(dim, origin, 12), dur + 10);
    },

    /** CUTSCENE - low hero shot, the leap, then a top down slam. */
    ultimate(player) {
      const w = WEAPONS.prahara_agni;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      cinematic(player, {
        ticks: 140,
        poses: [
          { at: 0, pose: "grip" },
          { at: 30, pose: "raise" },
          { at: 60, pose: "dive" },
          { at: 66, pose: "slam" },
          { at: 110, pose: "roar" },
        ],
        fog: "minecraft:fog_crimson_forest",
        title: ["§6§lHANTAMAN RAJA API", "§ePrahara Agni"],
        shots: [
          { at: 0, ease: 0.8, shot: (o, f) => SHOT.low(o, f, 6) },
          { at: 30, ease: 1.4, shot: (o) => SHOT.top(o, 16) },
          { at: 62, ease: 0.6, shot: (o, f) => SHOT.behind(o, f, 9, 4) },
          { at: 104, ease: 1.6, shot: (o) => SHOT.wide(o, 1.1, 20, 12) },
        ],
        beats: [
          {
            at: 8,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.spiral(dim, origin, 3, 8, 3, FX.scale(60, caster), p.mote);
              FX.sound(dim, "mob.blaze.breathe", origin, 1, 0.6);
              C.shake(caster, 0.4, 1.4);
            },
          },
          {
            at: 34,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              // the king rises on a pillar of fire
              FX.column(dim, origin, 22, FX.scale(90, caster), p.mote, 2.4);
              FX.p(dim, p.emitter, V.add(origin, { x: 0, y: 8, z: 0 }));
              try {
                caster.teleport({ ...origin, y: origin.y + 9 }, { dimension: dim, keepVelocity: false });
              } catch {
                /* ceiling */
              }
              C.effect(caster, "slow_falling", 6 * S, 0, false);
            },
          },
          {
            at: 66,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              // and comes down
              try {
                caster.teleport({ ...origin, y: origin.y + 0.2 }, { dimension: dim, keepVelocity: false });
              } catch {
                /* ignore */
              }
              C.shake(caster, 1.2, 1.0);
              FX.p(dim, p.emitter, origin);
              FX.sound(dim, "random.explode", origin, 1, 0.5);
              C.boom(dim, origin, 4, caster, { fire: true, blocks: false });
              for (const e of C.targetsAround(caster, origin, 14, { flat: true })) {
                C.hurt(e, 34, caster);
                C.ignite(e, 12);
                C.knockAway(e, origin, 1.6, 0.9);
              }
              T.scorchEarth(dim, origin, 16);
            },
          },
          {
            at: 72,
            fn: (caster, origin) => {
              novaRings(caster, w, {
                steps: 6,
                every: 4,
                radiusAt: (i) => 3 + i * 3.0,
                damageAt: (i) => Math.max(8, 26 - i * 3),
                onHit: (e) => {
                  C.ignite(e, 10);
                  C.effect(e, "weakness", 8 * S, 1);
                },
              });
              // fire pillars marching out in eight directions
              for (let ray = 0; ray < 8; ray++) {
                for (let step = 1; step <= 7; step++) {
                  system.runTimeout(() => {
                    const at = V.onCircle(origin, step * 2.2, (ray / 8) * V.TAU);
                    FX.column(caster.dimension, at, 5, FX.scale(16, caster), pal(w).mote, 0.7);
                    for (const e of C.targetsAround(caster, at, 2.6)) {
                      C.hurt(e, 9, caster);
                      C.ignite(e, 6);
                    }
                  }, step * 3);
                }
              }
              T.fieldOf(caster.dimension, origin, 4, "minecraft:fire", 120);
            },
          },
        ],
      });
    },
  },

  /* ============================================================ 2. WARDENLIER */
  wardenlier: {
    id: "wardenlier",
    name: "Wardenlier",
    colour: "3",
    lore: "Sabit Sunyi Sang Penjaga",
    damage: 15,
    element: "sculk",
    sounds: {
      cast: "mob.warden.roar",
      hit: "block.sculk_catalyst.bloom",
      ult: "mob.warden.sonic_boom",
      impact: "mob.warden.sonic_boom",
      special: "mob.wither.ambient",
    },
    ground: "sculk",
    cooldowns: { mobility: 160, skill1: 300, skill2: 460, ultimate: 1200 },
    names: {
      mobility: "Gaung Kelam",
      skill1: "Sambaran Sunyi",
      skill2: "Perisai Kegelapan",
      ultimate: "Kiamat Sonik",
    },
    mobilityTrigger: "doubleSneak",
    hitCombo: 3,

    basic(player, target) {
      const w = WEAPONS.wardenlier;
      areaSwing(player, w, target, (e) => {
        C.effect(e, "darkness", 2 * S, 0);
      }, { radius: 4.2, factor: 0.5 });
    },

    /** Every third hit calls down lightning and blinds for 3 seconds. */
    onComboHit(player, target) {
      const w = WEAPONS.wardenlier;
      const dim = player.dimension;
      const p = pal(w);
      C.strikeLightning(dim, target.location);
      C.effect(target, "blindness", 3 * S, 0);
      C.hurt(target, 8, player);
      FX.p(dim, "minecraft:critical_hit_emitter", V.add(target.location, { x: 0, y: 1.2, z: 0 }));
      FX.column(dim, target.location, 6, FX.scale(26, player), p.spark, 0.5);
      // the wither cry lands together with the bolt - Wardenlier's signature
      FX.sound(dim, w.sounds.special, target.location, 1.2, 0.8);
      FX.sound(dim, "ambient.weather.thunder", target.location, 1, 1.2);
      FX.sound(dim, "ambient.weather.lightning.impact", target.location, 1, 1.1);
      HUD.say(player, "§b§lPETIR SUNYI §7— combo 3 hit");
    },

    /** Double shift: sonic boom, 10s blindness out to 13 blocks, then a warp forward. */
    mobility(player) {
      const w = WEAPONS.wardenlier;
      const dim = player.dimension;
      const p = pal(w);
      open(player, w, w.names.mobility);
      const origin = { ...player.location };

      FX.sound(dim, "mob.warden.sonic_charge", origin, 1, 1);
      FX.p(dim, "minecraft:sonic_explosion", V.add(origin, { x: 0, y: 1.2, z: 0 }));

      for (const e of C.targetsAround(player, origin, 13, { flat: true })) {
        C.effect(e, "blindness", 10 * S, 0);
        C.effect(e, "darkness", 10 * S, 0);
        C.hurt(e, 11, player);
        C.knockAway(e, origin, 1.1, 0.5);
        FX.beam(dim, V.add(origin, { x: 0, y: 1.1, z: 0 }), V.sub(e.location, origin), V.dist(origin, e.location), p.spark, 0.5);
      }
      FX.overTime(7, 2, (i) => {
        const r = 2 + i * 2.0;
        FX.ring(dim, { ...origin, y: origin.y + 0.3 }, r, FX.scale(r * 7, player), p.spark);
        FX.dome(dim, { ...origin, y: origin.y + 0.4 }, r, FX.scale(40, player), p.mote);
      });
      C.shake(player, 0.6, 0.8);
      system.runTimeout(() => {
        if (!player.isValid) return;
        dash(player, V.forward2d(player), trail(player, w), { ticks: 7, speed: 1.1 });
      }, 6);
    },

    /** BLINK STRIKE - warps behind up to 5 targets and cuts each one. */
    skill1(player) {
      const w = WEAPONS.wardenlier;
      open(player, w, w.names.skill1);
      const n = blinkStrike(player, w, {
        radius: 14,
        count: 5,
        damage: 24,
        onHit: (e) => {
          C.effect(e, "darkness", 5 * S, 0);
          C.effect(e, "slowness", 4 * S, 2);
          FX.p(player.dimension, "minecraft:sonic_explosion", V.add(e.location, { x: 0, y: 1, z: 0 }));
        },
      });
      HUD.say(player, `§3§l${w.names.skill1} §7— ${n} target disambar`);
    },

    /** REFLECT DOME - soaks damage for 10s and throws it back at everything nearby. */
    skill2(player) {
      const w = WEAPONS.wardenlier;
      open(player, w, w.names.skill2);
      const dim = player.dimension;
      const p = pal(w);
      const dur = 12 * S;
      C.effect(player, "resistance", dur, 2, false);
      C.effect(player, "night_vision", dur + 60, 0, false);
      C.effect(player, "absorption", dur, 2, false);

      let stored = 6;
      FX.overTime(Math.floor(dur / 6), 6, (i) => {
        if (!player.isValid) return;
        const origin = player.location;
        FX.dome(dim, { ...origin, y: origin.y + 0.5 }, 6.5, FX.scale(50, player), p.mote);
        FX.ring(dim, origin, 6.5, FX.scale(34, player), p.spark, { y: 0.2, phase: i * 0.3 });
        // the longer it holds, the harder it hits back
        stored = Math.min(26, stored + 1.2);
        if (i % 3 === 0) {
          for (const e of C.targetsAround(player, origin, 12, { flat: true })) {
            C.hurt(e, stored * 0.45, player);
            C.effect(e, "blindness", 3 * S, 0);
            C.effect(e, "wither", 3 * S, 0);
            FX.beam(dim, V.add(origin, { x: 0, y: 1.2, z: 0 }), V.sub(e.location, origin), V.dist(origin, e.location), p.heavy, 0.6);
          }
          FX.sound(dim, "mob.warden.angry", origin, 0.8, 0.8);
        }
      });
    },

    /**
     * CUTSCENE - the Warden's judgement.
     * The caster rises with both arms overhead, hangs there while the deep dark closes in,
     * then dives straight down. On impact the camera shakes hard and the ground itself erupts
     * in columns of sonic boom that fire upward, ring after ring.
     */
    ultimate(player) {
      const w = WEAPONS.wardenlier;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      const groundY = player.location.y;

      cinematic(player, {
        ticks: 200,
        fog: "minecraft:fog_deep_dark",
        title: ["§3§lKIAMAT SONIK", "§bWardenlier"],
        poses: [
          { at: 0, pose: "grip" },
          { at: 14, pose: "raise", blend: 0.4 },
          { at: 46, pose: "float", blend: 0.5 },
          { at: 86, pose: "dive", blend: 0.12 },
          { at: 104, pose: "slam", blend: 0.05 },
          { at: 150, pose: "roar", blend: 0.4 },
        ],
        shots: [
          // low hero shot as he lifts off
          { at: 0, ease: 1.0, shot: (o, f) => SHOT.low(o, f, 6) },
          // camera climbs with him
          { at: 16, ease: 1.8, shot: (o) => SHOT.orbit({ ...o, y: o.y + 9 }, 1.0, 9, 4, 10) },
          // hanging shot, looking up from below
          { at: 50, ease: 2.0, shot: (o) => SHOT.orbit({ ...o, y: o.y + 2 }, 3.2, 11, 1, -34) },
          // snap to the impact point for the dive
          { at: 88, ease: 0.25, shot: (o) => SHOT.orbit(o, 5.0, 7, 5, 22) },
          // pull out for the eruption
          { at: 108, ease: 1.2, shot: (o) => SHOT.wide(o, 2.0, 19, 11) },
          { at: 158, ease: 2.4, shot: (o) => SHOT.top(o, 26) },
        ],
        beats: [
          {
            at: 6,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.sound(dim, "mob.warden.nearby_closest", origin, 1, 0.6);
              FX.sound(dim, "mob.warden.heartbeat", origin, 1, 0.7);
              FX.spiral(dim, origin, 4, 10, 4, FX.scale(70, caster), p.mote);
              C.shake(caster, 0.35, 4.0);
            },
          },
          {
            at: 16,
            fn: (caster, origin) => {
              // lift off, one step per tick so it reads as flight not a teleport
              const dim = caster.dimension;
              FX.overTime(22, 1, (i) => {
                if (!caster.isValid) return;
                const y = groundY + 0.55 * (i + 1);
                try {
                  caster.teleport({ ...origin, y }, { dimension: dim, keepVelocity: false });
                } catch {
                  /* ceiling */
                }
                FX.ring(dim, { ...origin, y }, 1.6, FX.scale(12, caster), p.spark);
                FX.p(dim, p.mote, { ...origin, y: y - 0.5 });
              });
              C.effect(caster, "slow_falling", 12 * S, 0, false);
              C.effect(caster, "resistance", 12 * S, 4, false);
            },
          },
          {
            at: 48,
            fn: (caster, origin) => {
              // hanging in the dark, charging
              const dim = caster.dimension;
              FX.sound(dim, "mob.warden.sonic_charge", origin, 1, 0.8);
              FX.overTime(18, 2, (i) => {
                const at = { ...origin, y: groundY + 12 };
                FX.dome(dim, at, 1.5 + i * 0.25, FX.scale(34, caster), p.mote);
                FX.spiral(dim, { ...origin, y: groundY }, 9 - i * 0.3, 12, 3, FX.scale(46, caster), p.spark, i * 0.7);
              });
              for (const e of C.targetsAround(caster, origin, 22, { flat: true })) {
                C.effect(e, "darkness", 14 * S, 0);
                C.effect(e, "slowness", 10 * S, 2);
              }
            },
          },
          {
            at: 88,
            fn: (caster, origin) => {
              // the dive
              const dim = caster.dimension;
              FX.sound(dim, "mob.warden.roar", origin, 1, 1.4);
              FX.overTime(14, 1, (i) => {
                if (!caster.isValid) return;
                const y = Math.max(groundY, groundY + 12 - 1.0 * (i + 1));
                try {
                  caster.teleport({ ...origin, y }, { dimension: dim, keepVelocity: false });
                } catch {
                  /* ignore */
                }
                FX.burst(dim, { ...origin, y }, FX.scale(18, caster), p.spark, 1.3);
                FX.p(dim, p.heavy, { ...origin, y: y + 1 });
              });
            },
          },
          {
            at: 104,
            fn: (caster, origin) => {
              // impact
              const dim = caster.dimension;
              try {
                caster.teleport({ ...origin, y: groundY }, { dimension: dim, keepVelocity: false });
              } catch {
                /* ignore */
              }
              C.shake(caster, 1.6, 2.2);
              FX.sound(dim, w.sounds.impact, origin, 1, 0.6);
              FX.sound(dim, "random.explode", origin, 1, 0.4);
              FX.p(dim, "minecraft:sonic_explosion", V.add(origin, { x: 0, y: 1, z: 0 }));
              C.boom(dim, origin, 4.5, caster, { fire: false, blocks: false });
              for (const e of C.targetsAround(caster, origin, 16, { flat: true })) {
                C.hurt(e, 40, caster);
                C.effect(e, "blindness", 12 * S, 0);
                C.knockAway(e, origin, 1.6, 1.2);
              }
              T.convertSurface(dim, origin, 10, GROUND.sculk);
            },
          },
          {
            at: 108,
            fn: (caster, origin) => {
              // the ground erupts: rings of sonic boom columns firing straight up
              const dim = caster.dimension;
              for (let wave = 0; wave < 5; wave++) {
                system.runTimeout(() => {
                  const radius = 4 + wave * 3.5;
                  FX.sound(dim, "mob.warden.sonic_boom", origin, 1, 1.1 - wave * 0.12);
                  C.shake(caster, 0.8 - wave * 0.1, 0.8);
                  const spokes = 10 + wave * 3;
                  for (let k = 0; k < spokes; k++) {
                    const at = V.onCircle(origin, radius, (k / spokes) * V.TAU + wave * 0.4);
                    // a column that shoots upward out of the ground
                    FX.column(dim, at, 9, FX.scale(26, caster), p.spark, 0.8);
                    FX.beam(dim, at, { x: 0, y: 1, z: 0 }, 9, p.mote, 0.5);
                    FX.p(dim, "minecraft:sonic_explosion", V.add(at, { x: 0, y: 1.5, z: 0 }));
                    for (const e of C.targetsAround(caster, at, 3.2)) {
                      C.hurt(e, 26 - wave * 2, caster);
                      C.effect(e, "blindness", 10 * S, 0);
                      C.knockAway(e, at, 0.4, 1.3); // thrown upward by the column
                    }
                  }
                  FX.ring(dim, { ...origin, y: origin.y + 0.3 }, radius, FX.scale(radius * 9, caster), p.spark);
                  T.convertSurface(dim, origin, radius, GROUND.sculk);
                }, wave * 12);
              }
            },
          },
          {
            at: 176,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.sound(dim, "mob.warden.angry", origin, 1, 0.7);
              FX.overTime(10, 3, () => {
                FX.dome(dim, { ...origin, y: origin.y + 0.5 }, 18, FX.scale(90, caster), p.heavy);
              });
            },
          },
        ],
      });
    },
  },

  /* ============================================================ 3. KALABEKU */
  kalabeku: {
    id: "kalabeku",
    name: "Kalabeku",
    colour: "b",
    lore: "Sabit Zaman Es",
    damage: 9,
    element: "ice",
    sounds: {
      cast: "random.glass",
      hit: "dig.glass",
      ult: "mob.snowgolem.shoot",
      impact: "random.anvil_land",
      special: "random.glass",
    },
    ground: "frost",
    cooldowns: { mobility: 80, skill1: 240, skill2: 420, ultimate: 880 },
    names: {
      mobility: "Seluncur Beku",
      skill1: "Ombak Gletser",
      skill2: "Sangkar Es",
      ultimate: "Zaman Es",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.kalabeku, target, (e) => {
        C.effect(e, "slowness", 3 * S, 1);
        C.effect(e, "mining_fatigue", 3 * S, 1);
      });
    },

    mobility(player) {
      const w = WEAPONS.kalabeku;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`);
      const hit = dashHits(player, w, 5, (e) => C.effect(e, "slowness", 3 * S, 2));
      dash(player, dir, trail(player, w, (loc) => {
        hit(loc);
        T.fieldOf(player.dimension, loc, 1.6, "minecraft:frosted_ice", 120);
      }), { ticks: 10, speed: 1.05 });
    },

    /** TRAVELLING WAVE - a glacier front sweeps 18 blocks forward. */
    skill1(player) {
      const w = WEAPONS.kalabeku;
      open(player, w, w.names.skill1);
      travellingWave(player, w, {
        length: 18,
        width: 7,
        damage: 17,
        steps: 14,
        ground: { "*": null, "minecraft:water": "minecraft:ice", "minecraft:grass_block": "minecraft:snow", "minecraft:dirt": "minecraft:snow", "minecraft:stone": "minecraft:packed_ice" },
        onHit: (e) => {
          C.effect(e, "slowness", 6 * S, 4);
          C.effect(e, "weakness", 6 * S, 1);
          FX.p(player.dimension, "minecraft:ice_evaporation_emitter", e.location);
        },
      });
    },

    /** FREEZE TRAP - everything nearby is sealed inside ice. */
    skill2(player) {
      const w = WEAPONS.kalabeku;
      open(player, w, w.names.skill2);
      C.effect(player, "resistance", 8 * S, 2, false);
      const n = encase(player, w, {
        radius: 10,
        ticks: 8 * S,
        shell: "minecraft:packed_ice",
        core: "minecraft:ice",
        damage: 12,
        effects: [["slowness", 6], ["weakness", 3], ["mining_fatigue", 3]],
      });
      T.fieldOf(player.dimension, player.location, 10, "minecraft:snow_layer", 8 * S, { skipRadius: 1.5 });
      HUD.say(player, `§b§l${w.names.skill2} §7— ${n} target dibekukan`);
    },

    /** CUTSCENE - top down as the world freezes, then a wide shot for the shatter. */
    ultimate(player) {
      const w = WEAPONS.kalabeku;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      cinematic(player, {
        ticks: 150,
        poses: [
          { at: 0, pose: "channel" },
          { at: 30, pose: "cross" },
          { at: 86, pose: "reap" },
          { at: 120, pose: "roar" },
        ],
        fog: "minecraft:fog_frozen_peaks",
        title: ["§b§lZAMAN ES", "§fKalabeku"],
        shots: [
          { at: 0, ease: 1.2, shot: (o) => SHOT.top(o, 10) },
          { at: 34, ease: 2.4, shot: (o) => SHOT.top(o, 26) },
          { at: 88, ease: 1.2, shot: (o, f) => SHOT.low(o, f, 7) },
          { at: 118, ease: 2.0, shot: (o) => SHOT.wide(o, 3.4, 24, 14) },
        ],
        beats: [
          {
            at: 12,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.sound(dim, "random.glass", origin, 1, 0.5);
              // the freeze creeps outward
              FX.overTime(14, 4, (i) => {
                const r = 2 + i * 1.1;
                FX.ring(dim, origin, r, FX.scale(r * 7, caster), p.mote, { y: 0.2 });
                T.convertSurface(dim, origin, r, {
                  "minecraft:water": "minecraft:ice",
                  "minecraft:flowing_water": "minecraft:ice",
                  "minecraft:lava": "minecraft:obsidian",
                  "minecraft:grass_block": "minecraft:snow",
                  "minecraft:dirt": "minecraft:snow",
                  "minecraft:sand": "minecraft:snow",
                  "minecraft:stone": "minecraft:packed_ice",
                });
                for (const e of C.targetsAround(caster, origin, r, { flat: true })) {
                  C.effect(e, "slowness", 12 * S, 6);
                  C.hurt(e, 4, caster);
                }
              });
            },
          },
          {
            at: 90,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              // a glacier spire erupts under every target
              for (const e of C.targetsAround(caster, origin, 18, { flat: true })) {
                const at = e.location;
                const plan = [];
                for (let dy = 0; dy < 5; dy++) {
                  plan.push({ x: Math.floor(at.x), y: Math.floor(at.y) + dy, z: Math.floor(at.z), type: "minecraft:packed_ice" });
                }
                T.applyTemporary(dim, plan, 6 * S);
                FX.column(dim, at, 6, FX.scale(24, caster), p.mote, 1.0);
                C.hurt(e, 30, caster);
                C.effect(e, "weakness", 12 * S, 3);
              }
              C.shake(caster, 1.0, 1.2);
              FX.sound(dim, "random.glass", origin, 1, 0.7);
            },
          },
          {
            at: 120,
            fn: (caster, origin) => {
              novaRings(caster, w, {
                steps: 8,
                every: 3,
                radiusAt: (i) => 3 + i * 2.2,
                damageAt: (i) => Math.max(7, 24 - i * 2),
                onHit: (e) => {
                  C.effect(e, "slowness", 12 * S, 5);
                  C.knockAway(e, origin, 0.6, 0.5);
                },
              });
              FX.overTime(10, 3, () => {
                FX.dome(caster.dimension, { ...origin, y: origin.y + 0.5 }, 16, FX.scale(80, caster), p.mote);
              });
            },
          },
        ],
      });
    },
  },

  /* ============================================================ 4. GUNTUR WISESA */
  guntur_wisesa: {
    id: "guntur_wisesa",
    name: "Guntur Wisesa",
    colour: "e",
    lore: "Kehendak Sang Halilintar",
    damage: 12,
    element: "thunder",
    sounds: {
      cast: "ambient.weather.thunder",
      hit: "random.orb",
      ult: "item.trident.thunder",
      impact: "ambient.weather.lightning.impact",
      special: "ambient.weather.thunder",
    },
    ground: "scorch",
    cooldowns: { mobility: 70, skill1: 220, skill2: 400, ultimate: 960 },
    names: {
      mobility: "Kilat Kedip",
      skill1: "Rantai Halilintar",
      skill2: "Menara Statis",
      ultimate: "Amarah Langit",
    },

    basic(player, target) {
      const w = WEAPONS.guntur_wisesa;
      areaSwing(player, w, target, (e, isMain) => {
        if (!isMain) return;
        const next = C.targetsAround(player, e.location, 5).filter((o) => o.id !== e.id)[0];
        if (!next) return;
        C.hurt(next, w.damage * 0.5, player);
        FX.beam(player.dimension, V.add(e.location, { x: 0, y: 1, z: 0 }), V.sub(next.location, e.location), V.dist(e.location, next.location), pal(w).mote, 0.35);
      });
    },

    mobility(player) {
      const w = WEAPONS.guntur_wisesa;
      const { dir, label } = dashDirection(player);
      const p = pal(w);
      open(player, w, `${w.names.mobility} §7[${label}]`);
      FX.column(player.dimension, player.location, 5, FX.scale(22, player), p.mote, 0.5);
      dash(player, dir, trail(player, w, (loc) => {
        for (const e of C.targetsAround(player, loc, 2.4)) C.hurt(e, 7, player);
      }), { ticks: 6, speed: 1.5 });
      system.runTimeout(() => {
        if (!player.isValid) return;
        FX.column(player.dimension, player.location, 5, FX.scale(22, player), p.mote, 0.5);
        C.strikeLightning(player.dimension, player.location);
        for (const e of C.targetsAround(player, player.location, 3.5)) C.hurt(e, 7, player);
      }, 7);
    },

    /** CHAIN - hops target to target, six links, damage falls off. */
    skill1(player) {
      const w = WEAPONS.guntur_wisesa;
      const p = pal(w);
      open(player, w, w.names.skill1);
      const dim = player.dimension;
      let from = V.add(player.location, { x: 0, y: 1.2, z: 0 });
      const hit = new Set();
      let damage = 20;

      const hop = (index) => {
        if (index >= 6 || !player.isValid) return;
        const pool = C.targetsAround(player, from, 12).filter((e) => !hit.has(e.id));
        if (!pool.length) return;
        pool.sort((a, b) => V.dist(a.location, from) - V.dist(b.location, from));
        const target = pool[0];
        hit.add(target.id);
        const to = V.add(target.location, { x: 0, y: 1, z: 0 });
        for (let strand = 0; strand < 3; strand++) {
          const wobble = strand === 0 ? { x: 0, y: 0, z: 0 } : V.randomInSphere(0.6);
          FX.beam(dim, V.add(from, wobble), V.sub(to, from), V.dist(from, to), p.mote, 0.25);
        }
        FX.burst(dim, to, FX.scale(24, player), p.spark, 1.6);
        FX.column(dim, target.location, 4, FX.scale(18, player), p.mote, 0.4);
        C.hurt(target, damage, player);
        C.effect(target, "slowness", 3 * S, 1);
        C.strikeLightning(dim, target.location);
        FX.sound(dim, "ambient.weather.lightning.impact", to, 0.8, 1.3);
        from = to;
        damage = Math.max(7, damage - 2.5);
        system.runTimeout(() => hop(index + 1), 4);
      };
      hop(0);
    },

    /** TURRETS - four copper rods that keep zapping whatever comes near. */
    skill2(player) {
      const w = WEAPONS.guntur_wisesa;
      open(player, w, w.names.skill2);
      C.effect(player, "speed", 12 * S, 1, false);
      C.effect(player, "haste", 12 * S, 1, false);
      summonTurrets(player, w, {
        count: 4,
        distance: 6,
        ticks: 12 * S,
        every: 5,
        damage: 6,
        blockType: "minecraft:lightning_rod",
        onHit: (e) => {
          C.effect(e, "slowness", 2 * S, 1);
          FX.p(player.dimension, "minecraft:electric_spark_particle", V.add(e.location, { x: 0, y: 1, z: 0 }));
        },
      });
    },

    /** CUTSCENE - high overhead, the sky opens, sixteen bolts. */
    ultimate(player) {
      const w = WEAPONS.guntur_wisesa;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      cinematic(player, {
        ticks: 160,
        poses: [
          { at: 0, pose: "point" },
          { at: 26, pose: "raise" },
          { at: 98, pose: "slam" },
          { at: 134, pose: "cross" },
        ],
        fog: "minecraft:fog_savanna",
        title: ["§e§lAMARAH LANGIT", "§6Guntur Wisesa"],
        shots: [
          { at: 0, ease: 1.0, shot: (o, f) => SHOT.behind(o, f, 7, 3) },
          { at: 28, ease: 2.6, shot: (o) => SHOT.top(o, 30) },
          { at: 96, ease: 1.4, shot: (o) => SHOT.orbit(o, 2.6, 13, 7) },
          { at: 132, ease: 1.6, shot: (o) => SHOT.wide(o, 0.4, 22, 13) },
        ],
        beats: [
          {
            at: 10,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.beam(dim, V.add(origin, { x: 0, y: 1, z: 0 }), { x: 0, y: 1, z: 0 }, 30, p.mote, 0.4);
              FX.sound(dim, "ambient.weather.thunder", origin, 1, 0.5);
              C.shake(caster, 0.6, 4.0);
            },
          },
          {
            at: 32,
            fn: (caster, origin) => {
              barrage(caster, w, {
                shots: 16,
                radius: 16,
                gap: 4,
                damage: 18,
                splash: 4.5,
                fromSky: true,
                onHit: (e) => {
                  C.effect(e, "slowness", 5 * S, 2);
                  C.strikeLightning(caster.dimension, e.location);
                },
              });
            },
          },
          {
            at: 100,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              // one giant bolt on the caster, radiating outward
              FX.column(dim, origin, 30, FX.scale(90, caster), p.mote, 1.6);
              C.strikeLightning(dim, origin);
              C.shake(caster, 1.3, 1.4);
              novaRings(caster, w, {
                steps: 8,
                every: 3,
                radiusAt: (i) => 3 + i * 2.4,
                damageAt: (i) => Math.max(9, 30 - i * 2.6),
                onHit: (e) => {
                  C.effect(e, "slowness", 8 * S, 3);
                  C.knockAway(e, origin, 1.0, 0.8);
                },
              });
              for (let k = 0; k < 8; k++) {
                system.runTimeout(() => C.strikeLightning(dim, V.onCircle(origin, 5 + k, k * 1.3)), k * 3);
              }
            },
          },
        ],
      });
    },
  },

  /* ============================================================ 5. CAHAYA NIRWANA */
  cahaya_nirwana: {
    id: "cahaya_nirwana",
    name: "Cahaya Nirwana",
    colour: "f",
    lore: "Pedang Penghakiman Suci",
    damage: 9,
    element: "holy",
    sounds: {
      cast: "beacon.activate",
      hit: "random.orb",
      ult: "random.totem",
      impact: "beacon.power",
      special: "random.levelup",
    },
    ground: "moss",
    cooldowns: { mobility: 90, skill1: 240, skill2: 380, ultimate: 900 },
    names: {
      mobility: "Sayap Cahaya",
      skill1: "Cap Penghakiman",
      skill2: "Perisai Nirwana",
      ultimate: "Fajar Terakhir",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.cahaya_nirwana, target, (e) => {
        if (C.isUndead(e)) C.hurt(e, 7, player);
      });
      C.heal(player, 2);
      FX.p(player.dimension, "minecraft:heart_particle", V.add(player.location, { x: 0, y: 2, z: 0 }));
    },

    mobility(player) {
      const w = WEAPONS.cahaya_nirwana;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`);
      C.effect(player, "slow_falling", 6 * S, 0, false);
      dash(player, V.norm({ x: dir.x, y: dir.y + 0.35, z: dir.z }), trail(player, w, (loc) => {
        for (const e of C.targetsAround(player, loc, 2.6)) {
          C.hurt(e, C.isUndead(e) ? 12 : 5, player);
        }
      }), { ticks: 9, speed: 1.05 });
    },

    /** MARK + DETONATE - brands everything in 12 blocks, blows the brands after 2s. */
    skill1(player) {
      const w = WEAPONS.cahaya_nirwana;
      open(player, w, w.names.skill1);
      const n = markDetonate(player, w, {
        radius: 12,
        delay: 2 * S,
        damage: 22,
        onDetonate: (e) => {
          if (C.isUndead(e)) C.hurt(e, 16, player);
          C.effect(e, "slowness", 5 * S, 2);
          FX.column(player.dimension, e.location, 12, FX.scale(30, player), pal(w).spark, 0.7);
        },
      });
      HUD.say(player, `§f§l${w.names.skill1} §7— ${n} target dicap`);
    },

    /** WARD - buffs the caster and any allies inside, shoves hostiles out. */
    skill2(player) {
      const w = WEAPONS.cahaya_nirwana;
      const p = pal(w);
      open(player, w, w.names.skill2);
      const dim = player.dimension;
      const dur = 10 * S;
      C.effect(player, "absorption", dur, 3, true);
      C.effect(player, "resistance", dur, 2, false);
      C.effect(player, "regeneration", dur, 2, true);
      C.effect(player, "fire_resistance", dur, 0, false);

      FX.overTime(Math.floor(dur / 5), 5, (i) => {
        if (!player.isValid) return;
        const origin = player.location;
        FX.dome(dim, { ...origin, y: origin.y + 0.6 }, 8, FX.scale(55, player), p.mote);
        FX.ring(dim, origin, 8, FX.scale(40, player), p.spark, { y: 0.1, phase: i * 0.2 });
        for (const e of C.targetsAround(player, origin, 8, { flat: true })) {
          if (e.typeId === "minecraft:player" || C.isFriendly(e)) {
            C.heal(e, 1.5);
            C.effect(e, "regeneration", 3 * S, 0, false);
            continue;
          }
          C.knockAway(e, origin, 0.55, 0.18);
          C.effect(e, "weakness", 3 * S, 1);
          C.hurt(e, 4, player);
        }
      });
    },

    /** CUTSCENE - the camera rises from the ground into the sky with the light. */
    ultimate(player) {
      const w = WEAPONS.cahaya_nirwana;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      cinematic(player, {
        ticks: 150,
        poses: [
          { at: 0, pose: "kneel" },
          { at: 28, pose: "raise" },
          { at: 90, pose: "float" },
          { at: 128, pose: "point" },
        ],
        fog: "minecraft:fog_the_end",
        title: ["§f§lFAJAR TERAKHIR", "§eCahaya Nirwana"],
        shots: [
          { at: 0, ease: 1.0, shot: (o, f) => SHOT.low(o, f, 5) },
          { at: 30, ease: 3.0, shot: (o) => SHOT.orbit(o, 1.2, 9, 14, 55) },
          { at: 92, ease: 2.4, shot: (o) => SHOT.top(o, 32) },
          { at: 126, ease: 1.8, shot: (o) => SHOT.wide(o, 2.2, 20, 10) },
        ],
        beats: [
          {
            at: 12,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.column(dim, origin, 34, FX.scale(110, caster), p.mote, 2.6);
              FX.sound(dim, "beacon.activate", origin, 1, 0.6);
              C.heal(caster, 20);
              C.effect(caster, "absorption", 20 * S, 4, true);
              C.effect(caster, "strength", 20 * S, 1, false);
            },
          },
          {
            at: 40,
            fn: (caster, origin) => {
              // judgement pillars, one per target, undead take double
              const pool = C.targetsAround(caster, origin, 20, { flat: true }).filter((e) => !C.isFriendly(e));
              pool.forEach((e, i) => {
                system.runTimeout(() => {
                  if (!e.isValid) return;
                  const dim = caster.dimension;
                  FX.column(dim, e.location, 20, FX.scale(44, caster), p.spark, 0.9);
                  FX.p(dim, p.emitter, V.add(e.location, { x: 0, y: 1, z: 0 }));
                  FX.sound(dim, "beacon.power", e.location, 1, 1.5);
                  C.hurt(e, C.isUndead(e) ? 48 : 26, caster);
                  C.effect(e, "blindness", 8 * S, 0);
                  C.knockAway(e, origin, 0.7, 0.9);
                }, i * 5);
              });
            },
          },
          {
            at: 96,
            fn: (caster, origin) => {
              novaRings(caster, w, {
                steps: 9,
                every: 3,
                radiusAt: (i) => 3 + i * 2.1,
                damageAt: (i) => Math.max(8, 28 - i * 2.2),
                onHit: (e) => {
                  if (C.isUndead(e)) C.hurt(e, 20, caster);
                  C.effect(e, "weakness", 10 * S, 2);
                },
              });
              // allies get healed by the dawn
              for (const e of C.targetsAround(caster, origin, 20, { flat: true })) {
                if (e.typeId === "minecraft:player" || C.isFriendly(e)) {
                  C.heal(e, 20);
                  C.effect(e, "regeneration", 10 * S, 2, false);
                }
              }
            },
          },
        ],
      });
    },
  },

  /* ============================================================ 6. BISA HALIMUN */
  bisa_halimun: {
    id: "bisa_halimun",
    name: "Bisa Halimun",
    colour: "a",
    lore: "Taring Kabut Beracun",
    damage: 8,
    element: "poison",
    sounds: {
      cast: "mob.slime.attack",
      hit: "mob.slime.attack",
      ult: "mob.slime.big",
      impact: "random.explode",
      special: "mob.slime.big",
    },
    ground: "moss",
    cooldowns: { mobility: 80, skill1: 220, skill2: 380, ultimate: 860 },
    names: {
      mobility: "Kabut Bisa",
      skill1: "Wabah Merambat",
      skill2: "Rawa Beracun",
      ultimate: "Kematian Perlahan",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.bisa_halimun, target, (e) => {
        C.effect(e, "poison", 5 * S, 1);
      });
    },

    mobility(player) {
      const w = WEAPONS.bisa_halimun;
      const p = pal(w);
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`);
      C.effect(player, "invisibility", 3 * S, 0, false);
      const clouds = [];
      dash(player, dir, trail(player, w, (loc) => {
        clouds.push({ ...loc });
        FX.dome(player.dimension, loc, 1.8, FX.scale(14, player), p.mote);
      }), { ticks: 9, speed: 1.0 });

      FX.overTime(24, 5, () => {
        const touched = new Set();
        for (const at of clouds) {
          FX.p(player.dimension, p.mote, V.add(at, { x: 0, y: 0.5, z: 0 }));
          for (const e of C.targetsAround(player, at, 2.4)) {
            if (touched.has(e.id)) continue;
            touched.add(e.id);
            C.effect(e, "poison", 4 * S, 1);
            C.hurt(e, 2, player);
          }
        }
      });
    },

    /** CREEPING RING - a plague front that widens from 2 to 12 blocks. */
    skill1(player) {
      const w = WEAPONS.bisa_halimun;
      const p = pal(w);
      open(player, w, w.names.skill1);
      const dim = player.dimension;
      const origin = { ...player.location };
      const hit = new Set();
      FX.overTime(30, 5, (i) => {
        const r = 2 + (i / 30) * 10;
        FX.ring(dim, { ...origin, y: origin.y + 0.15 }, r, FX.scale(r * 6, player), p.mote);
        FX.ring(dim, { ...origin, y: origin.y + 0.9 }, r * 0.95, FX.scale(r * 3, player), p.spark);
        for (const e of C.targetsAround(player, origin, r, { flat: true })) {
          C.effect(e, "poison", 8 * S, 2);
          C.effect(e, "wither", 4 * S, 0);
          C.effect(e, "nausea", 6 * S, 0);
          // the front hits hard once, then just tops the poison up
          if (!hit.has(e.id)) {
            hit.add(e.id);
            C.hurt(e, 15, player);
            FX.p(dim, p.emitter, V.add(e.location, { x: 0, y: 1, z: 0 }));
          } else if (i % 5 === 0) {
            C.hurt(e, 2, player);
          }
        }
      });
    },

    /** TERRAIN FIELD - a poison swamp the caster can wade through freely. */
    skill2(player) {
      const w = WEAPONS.bisa_halimun;
      const p = pal(w);
      open(player, w, w.names.skill2);
      const dim = player.dimension;
      const origin = { ...player.location };
      const dur = 12 * S;
      T.fieldOf(dim, origin, 9, "minecraft:mud", dur, { skipRadius: 1.2 });
      C.effect(player, "speed", dur, 1, false);

      FX.overTime(Math.floor(dur / 6), 6, (i) => {
        FX.ring(dim, { ...origin, y: origin.y + 0.12 }, 9, FX.scale(55, player), p.mote, { phase: i * 0.2 });
        FX.disc(dim, origin, 9, FX.scale(26, player), p.spark, 0.3);
        for (const e of C.targetsAround(player, origin, 9, { flat: true })) {
          C.effect(e, "poison", 4 * S, 2);
          C.effect(e, "slowness", 3 * S, 3);
          C.hurt(e, 3, player);
        }
      });
    },

    /** CUTSCENE - slow creeping orbit as the plague closes in. */
    ultimate(player) {
      const w = WEAPONS.bisa_halimun;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      cinematic(player, {
        ticks: 160,
        poses: [
          { at: 0, pose: "channel" },
          { at: 38, pose: "roar" },
          { at: 104, pose: "point" },
          { at: 138, pose: "cross" },
        ],
        fog: "minecraft:fog_swamp",
        title: ["§a§lKEMATIAN PERLAHAN", "§2Bisa Halimun"],
        shots: [
          { at: 0, ease: 1.4, shot: (o) => SHOT.orbit(o, 0.6, 7, 2, 5) },
          { at: 40, ease: 3.2, shot: (o) => SHOT.orbit(o, 3.4, 12, 5) },
          { at: 104, ease: 2.0, shot: (o) => SHOT.top(o, 24) },
          { at: 136, ease: 1.6, shot: (o, f) => SHOT.low(o, f, 8) },
        ],
        beats: [
          {
            at: 14,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.sound(dim, "mob.slime.big", origin, 1, 0.4);
              // the fog rolls out slowly and stacks poison as it goes
              FX.overTime(20, 5, (i) => {
                const r = 2 + i * 0.9;
                FX.dome(dim, { ...origin, y: origin.y + 0.3 }, r, FX.scale(r * 6, caster), p.mote);
                for (const e of C.targetsAround(caster, origin, r, { flat: true })) {
                  C.effect(e, "poison", 16 * S, 3);
                  C.effect(e, "wither", 10 * S, 1);
                  C.hurt(e, 5, caster);
                }
              });
            },
          },
          {
            at: 108,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              // everything rots at once
              for (const e of C.targetsAround(caster, origin, 18, { flat: true })) {
                C.hurt(e, 30, caster);
                C.effect(e, "poison", 20 * S, 4);
                C.effect(e, "wither", 12 * S, 2);
                C.effect(e, "nausea", 16 * S, 0);
                C.effect(e, "weakness", 20 * S, 2);
                FX.column(dim, e.location, 5, FX.scale(24, caster), p.spark, 0.6);
                FX.p(dim, p.emitter, e.location);
              }
              C.shake(caster, 0.8, 1.6);
              T.convertSurface(dim, origin, 16, {
                "minecraft:grass_block": "minecraft:mud",
                "minecraft:dirt": "minecraft:mud",
                "minecraft:sand": "minecraft:mud",
              });
            },
          },
          {
            at: 138,
            fn: (caster, origin) => {
              novaRings(caster, w, {
                steps: 7,
                every: 3,
                radiusAt: (i) => 3 + i * 2.2,
                damageAt: () => 8,
                onHit: (e) => C.effect(e, "poison", 12 * S, 3),
              });
            },
          },
        ],
      });
    },
  },

  /* ============================================================ 7. NADI DARAH */
  nadi_darah: {
    id: "nadi_darah",
    name: "Nadi Darah",
    colour: "c",
    lore: "Sabit Pemanen Darah",
    damage: 11,
    element: "blood",
    sounds: {
      cast: "mob.wither.shoot",
      hit: "random.anvil_land",
      ult: "mob.wither.death",
      impact: "mob.wither.spawn",
      special: "mob.wither.ambient",
    },
    ground: "blood",
    cooldowns: { mobility: 80, skill1: 240, skill2: 400, ultimate: 940 },
    names: {
      mobility: "Rembesan Darah",
      skill1: "Sedotan Darah",
      skill2: "Lingkaran Sesajen",
      ultimate: "Kutukan Merah",
    },

    basic(player, target) {
      const w = WEAPONS.nadi_darah;
      let drained = 0;
      areaSwing(player, w, target, (e, isMain) => {
        C.effect(e, "wither", 4 * S, 0);
        drained += isMain ? 2 : 1;
      });
      if (drained) {
        C.heal(player, drained);
        FX.p(player.dimension, "minecraft:heart_particle", V.add(player.location, { x: 0, y: 2, z: 0 }));
      }
    },

    mobility(player) {
      const w = WEAPONS.nadi_darah;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`);
      const hit = dashHits(player, w, 9, (e) => {
        C.heal(player, 4);
        C.effect(e, "wither", 4 * S, 1);
      });
      dash(player, dir, trail(player, w, hit), { ticks: 9, speed: 1.15 });
    },

    /** DRAIN BEAM - locks the nearest target and siphons it into the caster. */
    skill1(player) {
      const w = WEAPONS.nadi_darah;
      open(player, w, w.names.skill1);
      drainBeam(player, w, {
        radius: 12,
        ticks: 6 * S,
        every: 6,
        damage: 7,
        healRatio: 0.8,
      });
    },

    /** PACT - ritual circle: they rot inside it, the caster grows stronger. */
    skill2(player) {
      const w = WEAPONS.nadi_darah;
      const p = pal(w);
      open(player, w, w.names.skill2);
      const dim = player.dimension;
      const origin = { ...player.location };
      const dur = 12 * S;
      C.effect(player, "strength", dur, 2, false);
      C.effect(player, "regeneration", dur, 2, false);
      C.effect(player, "speed", dur, 0, false);

      FX.overTime(Math.floor(dur / 5), 5, (i) => {
        for (let k = 0; k < 3; k++) {
          FX.ring(dim, origin, 3 + k * 2.5, FX.scale(28, player), p.mote, {
            y: 0.1 + k * 0.05,
            phase: i * (k % 2 ? 0.3 : -0.3),
          });
        }
        FX.column(dim, origin, 5, FX.scale(16, player), p.spark, 0.8);
        for (const e of C.targetsAround(player, origin, 8, { flat: true })) {
          C.effect(e, "wither", 4 * S, 1);
          C.effect(e, "slowness", 3 * S, 2);
          C.effect(e, "weakness", 4 * S, 2);
          C.hurt(e, 4, player);
          C.heal(player, 2);
        }
        if (i % 6 === 0) FX.sound(dim, "mob.wither.ambient", origin, 0.6, 0.6);
      });
    },

    /** CUTSCENE - the camera pushes in low while blood geysers erupt. */
    ultimate(player) {
      const w = WEAPONS.nadi_darah;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      const hp = C.getHealth(player);
      const missing = hp ? 1 - hp.current / hp.max : 0;
      const power = 26 + Math.round(missing * 30);
      HUD.say(player, `§c§l${w.names.ultimate} §7— kekuatan §f${power}`);

      cinematic(player, {
        ticks: 150,
        poses: [
          { at: 0, pose: "grip" },
          { at: 32, pose: "reap" },
          { at: 88, pose: "roar" },
          { at: 122, pose: "channel" },
        ],
        fog: "minecraft:fog_crimson_forest",
        title: ["§c§lKUTUKAN MERAH", "§4Nadi Darah"],
        shots: [
          { at: 0, ease: 1.2, shot: (o, f) => SHOT.low(o, f, 10) },
          { at: 34, ease: 2.8, shot: (o, f) => SHOT.low(o, f, 3.2) },
          { at: 90, ease: 1.4, shot: (o) => SHOT.orbit(o, 3.0, 10, 4, 12) },
          { at: 124, ease: 1.8, shot: (o) => SHOT.wide(o, 5.0, 18, 11) },
        ],
        beats: [
          {
            at: 12,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.spiral(dim, origin, 3.5, 7, 3, FX.scale(70, caster), p.mote);
              FX.sound(dim, "mob.wither.ambient", origin, 1, 0.5);
              C.shake(caster, 0.5, 2.4);
            },
          },
          {
            at: 40,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              // a geyser under every target, all draining into the caster
              const pool = C.targetsAround(caster, origin, 18, { flat: true });
              pool.forEach((e, i) => {
                system.runTimeout(() => {
                  if (!e.isValid) return;
                  FX.column(dim, e.location, 7, FX.scale(30, caster), p.mote, 0.9);
                  FX.p(dim, p.emitter, e.location);
                  const to = V.add(origin, { x: 0, y: 1.4, z: 0 });
                  FX.beam(dim, V.add(e.location, { x: 0, y: 1, z: 0 }), V.sub(to, e.location), V.dist(e.location, to), p.spark, 0.35);
                  C.hurt(e, power * 0.6, caster);
                  C.effect(e, "wither", 12 * S, 2);
                  C.heal(caster, 6);
                }, i * 4);
              });
            },
          },
          {
            at: 96,
            fn: (caster, origin) => {
              novaRings(caster, w, {
                steps: 8,
                every: 3,
                radiusAt: (i) => 3 + i * 2.2,
                damageAt: (i) => Math.max(10, power - i * 3),
                onHit: (e) => {
                  C.effect(e, "wither", 12 * S, 2);
                  C.knockAway(e, origin, 1.1, 0.6);
                  C.heal(caster, 3);
                },
              });
              T.convertSurface(caster.dimension, origin, 14, GROUND.blood);
            },
          },
        ],
      });
    },
  },

  /* ============================================================ 8. SUMPAH FIRAUN */
  sumpah_firaun: {
    id: "sumpah_firaun",
    name: "Sumpah Firaun",
    colour: "g",
    lore: "Bilah Kutukan Gurun",
    damage: 10,
    element: "sand",
    sounds: {
      cast: "mob.husk.ambient",
      hit: "dig.sand",
      ult: "mob.wither.spawn",
      impact: "random.anvil_land",
      special: "dig.sand",
    },
    ground: "sand",
    cooldowns: { mobility: 80, skill1: 240, skill2: 420, ultimate: 900 },
    names: {
      mobility: "Pasir Fana",
      skill1: "Hujan Sarkofagus",
      skill2: "Sarkofagus",
      ultimate: "Amarah Firaun",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.sumpah_firaun, target, (e) => {
        C.effect(e, "blindness", 2 * S, 0);
      });
    },

    mobility(player) {
      const w = WEAPONS.sumpah_firaun;
      const p = pal(w);
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`);
      C.effect(player, "invisibility", 2 * S, 0, false);
      C.effect(player, "speed", 5 * S, 1, false);
      dash(player, dir, trail(player, w, (loc) => {
        FX.dome(player.dimension, loc, 1.9, FX.scale(14, player), p.mote);
        for (const e of C.targetsAround(player, loc, 2.5)) {
          C.hurt(e, 7, player);
          C.effect(e, "blindness", 3 * S, 0);
        }
      }), { ticks: 9, speed: 1.2 });
    },

    /** BARRAGE - stone coffins drop out of the sky across 12 blocks. */
    skill1(player) {
      const w = WEAPONS.sumpah_firaun;
      open(player, w, w.names.skill1);
      barrage(player, w, {
        shots: 10,
        radius: 12,
        gap: 6,
        damage: 14,
        splash: 3.6,
        fromSky: true,
        onHit: (e) => {
          C.effect(e, "blindness", 4 * S, 0);
          C.effect(e, "slowness", 4 * S, 2);
        },
      });
    },

    /** FREEZE TRAP variant - buried in sandstone tombs. */
    skill2(player) {
      const w = WEAPONS.sumpah_firaun;
      const p = pal(w);
      open(player, w, w.names.skill2);
      const n = encase(player, w, {
        radius: 9,
        ticks: 6 * S,
        shell: "minecraft:chiseled_sandstone",
        core: "minecraft:sand",
        damage: 13,
        effects: [["slowness", 6], ["blindness", 0], ["wither", 1]],
      });
      FX.overTime(26, 5, (i) => {
        if (!player.isValid) return;
        FX.spiral(player.dimension, player.location, 9, 5, 2.5, FX.scale(34, player), p.mote, i * 0.6);
      });
      HUD.say(player, `§e§l${w.names.skill2} §7— ${n} target dimakamkan`);
    },

    /** CUTSCENE - four obelisks rise, the camera orbits between them. */
    ultimate(player) {
      const w = WEAPONS.sumpah_firaun;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      cinematic(player, {
        ticks: 160,
        poses: [
          { at: 0, pose: "cross" },
          { at: 34, pose: "channel" },
          { at: 58, pose: "raise" },
          { at: 126, pose: "slam" },
        ],
        fog: "minecraft:fog_desert",
        title: ["§6§lAMARAH FIRAUN", "§eSumpah Firaun"],
        shots: [
          { at: 0, ease: 1.0, shot: (o) => SHOT.orbit(o, 0, 6, 2, 0) },
          { at: 36, ease: 2.6, shot: (o) => SHOT.orbit(o, 2.4, 14, 8) },
          { at: 92, ease: 1.6, shot: (o) => SHOT.top(o, 26) },
          { at: 128, ease: 1.8, shot: (o, f) => SHOT.behind(o, f, 12, 5) },
        ],
        beats: [
          {
            at: 14,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              // the obelisks
              for (let k = 0; k < 4; k++) {
                const at = V.onCircle(origin, 8, (k / 4) * V.TAU);
                const y = T.surfaceY(dim, Math.floor(at.x), Math.floor(at.z), origin.y);
                const base = { x: at.x, y: (y ?? Math.floor(origin.y)) + 1, z: at.z };
                const plan = [];
                for (let dy = 0; dy < 7; dy++) {
                  plan.push({
                    x: Math.floor(at.x),
                    y: Math.floor(base.y) + dy,
                    z: Math.floor(at.z),
                    type: dy === 6 ? "minecraft:gold_block" : "minecraft:chiseled_sandstone",
                  });
                }
                T.applyTemporary(dim, plan, 8 * S);
                FX.overTime(28, 4, () => {
                  FX.column(dim, base, 7, FX.scale(18, caster), p.mote, 0.8);
                  FX.beam(dim, V.add(base, { x: 0, y: 7, z: 0 }), V.sub(V.add(origin, { x: 0, y: 2, z: 0 }), base), 8, p.spark, 0.5);
                });
              }
              FX.sound(dim, "mob.wither.spawn", origin, 1, 0.7);
              C.shake(caster, 0.6, 3.0);
            },
          },
          {
            at: 60,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              // a sandstorm that scours everything
              FX.overTime(20, 4, (i) => {
                FX.spiral(dim, origin, 16 - i * 0.3, 8, 3, FX.scale(60, caster), p.mote, i * 0.9);
                for (const e of C.targetsAround(caster, origin, 16, { flat: true })) {
                  C.effect(e, "blindness", 12 * S, 0);
                  C.effect(e, "slowness", 10 * S, 3);
                  C.hurt(e, 5, caster);
                }
              });
            },
          },
          {
            at: 130,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.p(dim, p.emitter, origin);
              C.shake(caster, 1.2, 1.2);
              novaRings(caster, w, {
                steps: 9,
                every: 3,
                radiusAt: (i) => 3 + i * 2.0,
                damageAt: (i) => Math.max(9, 30 - i * 2.4),
                onHit: (e) => {
                  C.effect(e, "wither", 10 * S, 1);
                  C.knockAway(e, origin, 1.0, 0.7);
                },
              });
              T.convertSurface(dim, origin, 16, {
                "minecraft:grass_block": "minecraft:sand",
                "minecraft:dirt": "minecraft:sand",
                "minecraft:coarse_dirt": "minecraft:sand",
                "minecraft:water": "minecraft:sand",
                "minecraft:stone": "minecraft:sandstone",
                "minecraft:gravel": "minecraft:sand",
              });
            },
          },
        ],
      });
    },
  },

  /* ============================================================ 9. AMUK RIMBA */
  amuk_rimba: {
    id: "amuk_rimba",
    name: "Amuk Rimba",
    colour: "2",
    lore: "Tombak Penjaga Rimba",
    damage: 9,
    element: "nature",
    sounds: {
      cast: "block.sweet_berry_bush.break",
      hit: "dig.grass",
      ult: "mob.ravager.roar",
      impact: "random.explode",
      special: "dig.grass",
    },
    ground: "moss",
    cooldowns: { mobility: 80, skill1: 230, skill2: 400, ultimate: 880 },
    names: {
      mobility: "Terjangan Akar",
      skill1: "Cengkeraman Akar",
      skill2: "Totem Rimba",
      ultimate: "Kutukan Rimba",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.amuk_rimba, target, (e) => {
        C.effect(e, "poison", 3 * S, 0);
      });
      C.heal(player, 1);
    },

    mobility(player) {
      const w = WEAPONS.amuk_rimba;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`);
      const hit = dashHits(player, w, 7, (e) => {
        C.effect(e, "poison", 4 * S, 1);
        C.effect(e, "slowness", 3 * S, 1);
      });
      dash(player, V.norm({ x: dir.x, y: dir.y + 0.2, z: dir.z }), trail(player, w, hit), {
        ticks: 9,
        speed: 1.1,
      });
    },

    /** ROOT SNARE - pins everything in 10 blocks and bleeds it. */
    skill1(player) {
      const w = WEAPONS.amuk_rimba;
      const p = pal(w);
      open(player, w, w.names.skill1);
      const dim = player.dimension;
      const origin = { ...player.location };
      const snared = new Set();
      FX.overTime(24, 5, (i) => {
        FX.ring(dim, { ...origin, y: origin.y + 0.1 }, 10, FX.scale(55, player), p.mote, { phase: i * 0.25 });
        for (const e of C.targetsAround(player, origin, 10, { flat: true })) {
          C.effect(e, "slowness", 2 * S, 6);
          C.effect(e, "weakness", 3 * S, 1);
          C.effect(e, "poison", 3 * S, 1);
          FX.column(dim, e.location, 2.6, FX.scale(12, player), p.mote, 0.4);
          if (!snared.has(e.id)) {
            snared.add(e.id);
            C.hurt(e, 12, player);
            FX.p(dim, p.emitter, e.location);
          } else if (i % 4 === 0) {
            C.hurt(e, 4, player);
          }
        }
        C.heal(player, 0.5);
      });
    },

    /** TURRETS - five living totems that lash out at what comes near. */
    skill2(player) {
      const w = WEAPONS.amuk_rimba;
      open(player, w, w.names.skill2);
      C.effect(player, "regeneration", 12 * S, 2, false);
      C.effect(player, "resistance", 12 * S, 1, false);
      T.convertSurface(player.dimension, player.location, 10, GROUND.moss);
      summonTurrets(player, w, {
        count: 5,
        distance: 5.5,
        ticks: 12 * S,
        every: 5,
        damage: 7,
        blockType: "minecraft:oak_log",
        onHit: (e) => {
          C.effect(e, "poison", 3 * S, 1);
          C.effect(e, "slowness", 2 * S, 2);
        },
      });
    },

    /** CUTSCENE - from the treetops, looking down as the forest takes over. */
    ultimate(player) {
      const w = WEAPONS.amuk_rimba;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      cinematic(player, {
        ticks: 150,
        poses: [
          { at: 0, pose: "kneel" },
          { at: 34, pose: "roar" },
          { at: 88, pose: "reap" },
          { at: 122, pose: "raise" },
        ],
        fog: "minecraft:fog_jungle",
        title: ["§2§lKUTUKAN RIMBA", "§aAmuk Rimba"],
        shots: [
          { at: 0, ease: 1.2, shot: (o) => SHOT.orbit(o, 1.6, 9, 12, 48) },
          { at: 36, ease: 2.4, shot: (o) => SHOT.top(o, 20) },
          { at: 90, ease: 1.4, shot: (o, f) => SHOT.low(o, f, 6) },
          { at: 124, ease: 1.8, shot: (o) => SHOT.wide(o, 2.8, 20, 12) },
        ],
        beats: [
          {
            at: 12,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.sound(dim, "mob.ravager.roar", origin, 1, 0.6);
              C.heal(caster, 20);
              C.effect(caster, "regeneration", 20 * S, 3, false);
              C.effect(caster, "strength", 20 * S, 1, false);
              // the ground turns to forest floor in rings
              FX.overTime(16, 4, (i) => {
                const r = 2 + i * 1.0;
                FX.ring(dim, origin, r, FX.scale(r * 6, caster), p.mote, { y: 0.2 });
                T.convertSurface(dim, origin, r, GROUND.moss);
              });
            },
          },
          {
            at: 44,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              // roots erupt in a spiral, then a cage of leaves per target
              for (let i = 0; i < 30; i++) {
                system.runTimeout(() => {
                  const at = V.onCircle(origin, 2 + (i / 30) * 15, (i / 30) * V.TAU * 3);
                  FX.column(dim, at, 4.5, FX.scale(16, caster), p.spark, 0.6);
                  for (const e of C.targetsAround(caster, at, 2.6)) {
                    C.hurt(e, 11, caster);
                    C.effect(e, "poison", 12 * S, 3);
                  }
                }, i * 2);
              }
              for (const e of C.targetsAround(caster, origin, 18, { flat: true })) {
                const at = e.location;
                const plan = [];
                for (let dx = -1; dx <= 1; dx++) {
                  for (let dz = -1; dz <= 1; dz++) {
                    for (let dy = 0; dy <= 3; dy++) {
                      if (dx === 0 && dz === 0 && dy < 3) continue;
                      plan.push({
                        x: Math.floor(at.x) + dx,
                        y: Math.floor(at.y) + dy,
                        z: Math.floor(at.z) + dz,
                        type: "minecraft:azalea_leaves",
                      });
                    }
                  }
                }
                T.applyTemporary(dim, plan, 8 * S);
                C.effect(e, "slowness", 12 * S, 6);
              }
            },
          },
          {
            at: 128,
            fn: (caster, origin) => {
              novaRings(caster, w, {
                steps: 8,
                every: 3,
                radiusAt: (i) => 3 + i * 2.1,
                damageAt: (i) => Math.max(8, 26 - i * 2.2),
                onHit: (e) => {
                  C.effect(e, "poison", 14 * S, 3);
                  C.knockAway(e, origin, 0.9, 1.0);
                },
              });
            },
          },
        ],
      });
    },
  },

  /* ============================================================ 10. LORONG KOSMOS */
  lorong_kosmos: {
    id: "lorong_kosmos",
    name: "Lorong Kosmos",
    colour: "d",
    lore: "Pedang Pembelah Ruang",
    damage: 12,
    element: "cosmic",
    sounds: {
      cast: "mob.endermen.portal",
      hit: "random.orb",
      ult: "mob.enderdragon.growl",
      impact: "mob.enderdragon.death",
      special: "portal.travel",
    },
    cooldowns: { mobility: 70, skill1: 260, skill2: 400, ultimate: 1000 },
    names: {
      mobility: "Lompatan Dimensi",
      skill1: "Hujan Meteor",
      skill2: "Singularitas",
      ultimate: "Keruntuhan Bintang",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.lorong_kosmos, target, (e) => {
        C.effect(e, "levitation", 12, 0);
      });
    },

    /** A hard blink that will punch through a wall and drop you on the far side. */
    mobility(player) {
      const w = WEAPONS.lorong_kosmos;
      const p = pal(w);
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`);
      const dim = player.dimension;
      const from = { ...player.location };

      let best = null;
      for (let t = 1; t <= 12; t++) {
        const at = V.add(from, V.mul(dir, t));
        if (
          T.passable(dim, { x: at.x, y: at.y + 0.1, z: at.z }) &&
          T.passable(dim, { x: at.x, y: at.y + 1.7, z: at.z })
        ) {
          best = at;
        }
      }
      if (!best) best = V.add(from, V.mul(dir, 1.5));

      FX.spiral(dim, from, 1.4, 2.6, 3, FX.scale(30, player), p.mote);
      FX.p(dim, p.emitter, V.add(from, { x: 0, y: 1, z: 0 }));
      try {
        player.teleport(best, { dimension: dim, keepVelocity: false });
      } catch {
        /* blocked */
      }
      FX.p(dim, p.emitter, V.add(best, { x: 0, y: 1, z: 0 }));
      FX.beam(dim, V.add(from, { x: 0, y: 1, z: 0 }), dir, V.dist(from, best), p.spark, 0.3);
      FX.sound(dim, "mob.endermen.portal", best, 1, 1.1);
      for (const e of C.targetsAround(player, best, 4)) {
        C.hurt(e, 11, player);
        C.effect(e, "levitation", 20, 1);
      }
    },

    /** BARRAGE - twelve meteors out of the sky. */
    skill1(player) {
      const w = WEAPONS.lorong_kosmos;
      open(player, w, w.names.skill1);
      barrage(player, w, {
        shots: 12,
        radius: 13,
        gap: 5,
        damage: 16,
        splash: 4.5,
        fromSky: true,
        onHit: (e) => {
          C.effect(e, "slowness", 3 * S, 1);
          C.boom(player.dimension, e.location, 2, player, {});
        },
      });
    },

    /** VORTEX - a black hole at the aim point that pulls, then implodes. */
    skill2(player) {
      const w = WEAPONS.lorong_kosmos;
      open(player, w, w.names.skill2);
      const view = player.getViewDirection();
      const core = V.add(player.location, { x: view.x * 6, y: 1.6 + view.y * 4, z: view.z * 6 });
      vortex(player, w, {
        core,
        ticks: 60,
        radius: 12,
        pull: 0.9,
        tickDamage: 3,
        burstDamage: 34,
        onBurst: (e) => C.effect(e, "levitation", 40, 2),
      });
    },

    /** CUTSCENE - the camera pulls right back for the supernova. */
    ultimate(player) {
      const w = WEAPONS.lorong_kosmos;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      cinematic(player, {
        ticks: 170,
        poses: [
          { at: 0, pose: "float" },
          { at: 26, pose: "spin" },
          { at: 94, pose: "slam" },
          { at: 134, pose: "kneel" },
        ],
        fog: "minecraft:fog_the_end",
        title: ["§d§lKERUNTUHAN BINTANG", "§5Lorong Kosmos"],
        shots: [
          { at: 0, ease: 1.0, shot: (o, f) => SHOT.low(o, f, 4) },
          { at: 28, ease: 3.4, shot: (o) => SHOT.wide(o, 1.0, 30, 18) },
          { at: 96, ease: 1.2, shot: (o) => SHOT.orbit(o, 4.0, 12, 6) },
          { at: 136, ease: 2.2, shot: (o) => SHOT.top(o, 34) },
        ],
        beats: [
          {
            at: 12,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.column(dim, origin, 30, FX.scale(90, caster), p.mote, 1.6);
              FX.sound(dim, "mob.enderdragon.growl", origin, 1, 0.5);
              // everything is thrown skyward
              for (const e of C.targetsAround(caster, origin, 20, { flat: true })) {
                C.effect(e, "levitation", 60, 5);
                C.hurt(e, 12, caster);
              }
              C.shake(caster, 0.6, 3.4);
            },
          },
          {
            at: 40,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.overTime(24, 2, (i) => {
                FX.dome(dim, { ...origin, y: origin.y + 6 }, 4 + i * 0.5, FX.scale(50, caster), p.mote);
                FX.spiral(dim, origin, 18 - i * 0.4, 16, 5, FX.scale(60, caster), p.spark, i * 0.8);
              });
            },
          },
          {
            at: 100,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              // and slammed back into the ground
              FX.p(dim, p.emitter, V.add(origin, { x: 0, y: 2, z: 0 }));
              FX.sound(dim, "random.explode", origin, 1, 0.4);
              C.shake(caster, 1.4, 1.6);
              for (const e of C.targetsAround(caster, origin, 20, { flat: true })) {
                C.hurt(e, 36, caster);
                C.knockAway(e, origin, 0.4, -0.9);
                C.effect(e, "slowness", 10 * S, 3);
              }
              novaRings(caster, w, {
                steps: 10,
                every: 3,
                radiusAt: (i) => 3 + i * 2.1,
                damageAt: (i) => Math.max(10, 34 - i * 2.6),
                onHit: (e) => C.effect(e, "weakness", 10 * S, 2),
              });
              for (let k = 0; k < 6; k++) {
                system.runTimeout(() => C.boom(dim, V.onCircle(origin, 4 + k * 2.4, k * 1.3), 3.2, caster, {}), k * 4);
              }
            },
          },
        ],
      });
    },
  },

  /* ============================================================ 11. MURKA IBLIS */
  murka_iblis: {
    id: "murka_iblis",
    name: "Murka Iblis",
    colour: "5",
    lore: "Kapak Raja Iblis",
    damage: 13,
    element: "demon",
    sounds: {
      cast: "mob.ghast.scream",
      hit: "mob.blaze.hit",
      ult: "mob.wither.death",
      impact: "random.explode",
      special: "mob.wither.spawn",
    },
    ground: "scorch",
    cooldowns: { mobility: 90, skill1: 250, skill2: 420, ultimate: 1000 },
    names: {
      mobility: "Terkaman Iblis",
      skill1: "Sinar Neraka",
      skill2: "Perjanjian Iblis",
      ultimate: "Kiamat Iblis",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.murka_iblis, target, (e) => {
        C.effect(e, "wither", 3 * S, 1);
        C.ignite(e, 3);
      }, { radius: 4.0, factor: 0.5 });
    },

    mobility(player) {
      const w = WEAPONS.murka_iblis;
      const p = pal(w);
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`);
      const hit = dashHits(player, w, 11, (e) => {
        C.effect(e, "wither", 5 * S, 1);
        C.ignite(e, 4);
      });
      dash(player, dir, trail(player, w, (loc) => {
        hit(loc);
        FX.column(player.dimension, loc, 2.4, FX.scale(12, player), p.mote, 0.4);
      }), { ticks: 10, speed: 1.25 });
    },

    /** PIERCE BEAM - a line of hellfire that punches through everything for 2s. */
    skill1(player) {
      const w = WEAPONS.murka_iblis;
      open(player, w, w.names.skill1);
      pierceBeam(player, w, {
        length: 26,
        width: 2.2,
        damage: 7,
        ticks: 12,
        onHit: (e) => {
          C.ignite(e, 6);
          C.effect(e, "wither", 5 * S, 1);
        },
      });
      T.scorchEarth(player.dimension, player.location, 8);
    },

    /** PACT - two hearts for a brutal buff, and everything nearby is weakened. */
    skill2(player) {
      const w = WEAPONS.murka_iblis;
      const p = pal(w);
      open(player, w, w.names.skill2);
      const dim = player.dimension;
      const dur = 12 * S;
      const hp = C.getHealth(player);
      if (hp && hp.current > 5) C.hurt(player, 4, player);
      C.effect(player, "strength", dur, 2, false);
      C.effect(player, "speed", dur, 1, false);
      C.effect(player, "fire_resistance", dur, 0, false);
      C.effect(player, "haste", dur, 1, false);
      C.effect(player, "absorption", dur, 1, false);
      HUD.say(player, `§5§l${w.names.skill2} §7— §c-2 heart §7untuk §fkekuatan iblis`);

      FX.overTime(Math.floor(dur / 5), 5, (i) => {
        if (!player.isValid) return;
        const origin = player.location;
        FX.spiral(dim, origin, 1.6, 3.2, 3, FX.scale(24, player), p.mote, i * 0.7);
        FX.ring(dim, origin, 2.4, FX.scale(18, player), p.spark, { y: 0.1, phase: -i * 0.4 });
        for (const e of C.targetsAround(player, origin, 10, { flat: true })) {
          C.effect(e, "weakness", 3 * S, 2);
          C.effect(e, "slowness", 2 * S, 1);
          C.hurt(e, 2, player);
        }
      });
    },

    /** CUTSCENE - over the shoulder, then low, as the hell gate opens. */
    ultimate(player) {
      const w = WEAPONS.murka_iblis;
      const p = pal(w);
      open(player, w, w.names.ultimate, { sound: w.sounds.ult });
      cinematic(player, {
        ticks: 170,
        poses: [
          { at: 0, pose: "grip" },
          { at: 30, pose: "roar" },
          { at: 90, pose: "raise" },
          { at: 96, pose: "slam" },
        ],
        fog: "minecraft:fog_soulsand_valley",
        title: ["§5§lKIAMAT IBLIS", "§dMurka Iblis"],
        shots: [
          { at: 0, ease: 1.0, shot: (o, f) => SHOT.behind(o, f, 6, 2.5) },
          { at: 32, ease: 2.0, shot: (o, f) => SHOT.low(o, f, 8) },
          { at: 92, ease: 2.6, shot: (o) => SHOT.orbit(o, 3.6, 16, 10) },
          { at: 140, ease: 1.6, shot: (o) => SHOT.top(o, 28) },
        ],
        beats: [
          {
            at: 12,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.sound(dim, "mob.ghast.scream", origin, 1, 0.5);
              C.effect(caster, "fire_resistance", 25 * S, 0, false);
              // eight gates open in a ring
              for (let k = 0; k < 8; k++) {
                const at = V.onCircle(origin, 11, (k / 8) * V.TAU);
                FX.overTime(30, 4, () => {
                  FX.column(dim, at, 8, FX.scale(20, caster), p.mote, 1.2);
                  FX.p(dim, p.spark, V.add(at, { x: 0, y: 4, z: 0 }));
                  for (const e of C.targetsAround(caster, at, 3.6)) {
                    C.hurt(e, 5, caster);
                    C.ignite(e, 6);
                  }
                });
              }
              C.shake(caster, 0.7, 4.0);
            },
          },
          {
            at: 96,
            fn: (caster, origin) => {
              const dim = caster.dimension;
              FX.column(dim, origin, 28, FX.scale(90, caster), p.mote, 2.4);
              FX.p(dim, p.emitter, origin);
              C.shake(caster, 1.3, 1.6);
              for (const e of C.targetsAround(caster, origin, 18, { flat: true })) {
                C.hurt(e, 38, caster);
                C.ignite(e, 15);
                C.effect(e, "wither", 14 * S, 2);
                C.knockAway(e, origin, 1.5, 1.0);
              }
              novaRings(caster, w, {
                steps: 10,
                every: 3,
                radiusAt: (i) => 3 + i * 2.0,
                damageAt: (i) => Math.max(11, 36 - i * 2.8),
                onHit: (e) => {
                  C.ignite(e, 10);
                  C.effect(e, "weakness", 12 * S, 2);
                },
              });
              for (let k = 0; k < 8; k++) {
                system.runTimeout(() => {
                  const at = V.onCircle(origin, 3 + k * 1.8, k * 1.1);
                  C.boom(dim, at, 3.2, caster, { fire: true, blocks: false });
                  FX.column(dim, at, 7, FX.scale(24, caster), p.mote, 0.8);
                }, k * 4);
              }
              T.scorchEarth(dim, origin, 17);
              T.convertSurface(dim, origin, 16, {
                "minecraft:grass_block": "minecraft:netherrack",
                "minecraft:dirt": "minecraft:netherrack",
                "minecraft:coarse_dirt": "minecraft:netherrack",
                "minecraft:stone": "minecraft:basalt",
                "minecraft:sand": "minecraft:soul_sand",
              });
            },
          },
          {
            at: 144,
            fn: (caster, origin) => {
              T.fieldOf(caster.dimension, origin, 7, "minecraft:fire", 10 * S, { skipRadius: 1.5 });
            },
          },
        ],
      });
    },
  },
};

/** Fill in cooldown defaults so the HUD can always divide by a real number. */
for (const w of Object.values(WEAPONS)) {
  w.cooldowns = { ...CONFIG.cooldowns, ...(w.cooldowns ?? {}) };
}

export const WEAPON_IDS = Object.keys(WEAPONS);

/** Idle glow while a legendary weapon is held. */
export function passiveAura(player, weapon, tick) {
  const dim = player.dimension;
  const at = player.location;
  const p = pal(weapon);
  FX.ring(dim, { ...at, y: at.y + 1.1 }, 0.6, FX.scale(3, player), p.mote, {
    phase: (tick / 12) % V.TAU,
  });
  if (tick % 16 === 0) FX.p(dim, p.ground, { ...at, y: at.y + 0.1 });
}

export function weaponFor(itemTypeId) {
  if (!itemTypeId || !itemTypeId.startsWith("gravesl:")) return null;
  return WEAPONS[itemTypeId.slice("gravesl:".length)] ?? null;
}
