/**
 * The eleven legendary weapons.
 *
 * Every weapon has the same six pieces:
 *   damage    the attack damage of the item itself (see BP/items/*.json)
 *   basic     the area hit that replaces a plain melee swing
 *   mobility  jongkok + lompat (Wardenlier: double shift)
 *   skill1    hotbar slot 7  /  first HUD button
 *   skill2    hotbar slot 8  /  second HUD button
 *   ultimate  hotbar slot 9  /  third HUD button
 */

import { system } from "@minecraft/server";
import { CONFIG } from "./config.js";
import * as V from "./lib/vec.js";
import * as FX from "./lib/fx.js";
import * as C from "./lib/combat.js";
import * as T from "./lib/terrain.js";
import { dash, dashDirection } from "./lib/mobility.js";
import * as HUD from "./lib/hud.js";

const S = 20; // ticks per second

/* ------------------------------------------------------------------ shared pieces */

/** The flash + boom that opens every skill, so activations always read clearly. */
function open(player, weapon, name, { size = 2.6, sound = "mob.evocation_illager.prepare_attack" } = {}) {
  const loc = V.add(player.location, { x: 0, y: 1, z: 0 });
  FX.flash(player.dimension, loc, weapon.color, size, 0.5);
  FX.burst(player.dimension, loc, FX.scale(26, player), {
    color: weapon.color,
    size: 0.4,
    life: 0.6,
    speed: 1.6,
  });
  FX.sound(player.dimension, sound, loc, 1, 1);
  HUD.cast(player, weapon, name);
}

/**
 * Ground each element leaves behind when it strikes.  This is what makes the flame weapons
 * bake the earth dry, the frost ones glaze it, and so on.
 */
const GROUND = {
  scorch: "scorch", // handled by T.scorchEarth: grass burns off, water boils away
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

/**
 * The area component of a normal swing. Every weapon calls this, then layers its own
 * element on top through `perTarget`.
 */
function areaSwing(player, weapon, target, perTarget, { radius, factor } = {}) {
  const r = radius ?? CONFIG.basicAttack.radius;
  const splash = weapon.damage * (factor ?? CONFIG.basicAttack.splashFactor);
  FX.slashArc(player, weapon.color, r * 0.75, 24);
  FX.scorch(player.dimension, { ...player.location, y: player.location.y + 0.06 }, weapon.color, r * 0.9, 0.7);
  applyGround(player, weapon, r * 0.8);

  if (target) perTarget(target, true);
  for (const e of C.targetsAround(player, player.location, r, { flat: true })) {
    if (target && e.id === target.id) continue;
    C.hurt(e, splash, player);
    perTarget(e, false);
    FX.p(player.dimension, "gravesl:spark", V.add(e.location, { x: 0, y: 1, z: 0 }), {
      color: weapon.color,
      size: 0.4,
      life: 0.35,
      dir: { x: 0, y: 1, z: 0 },
      speed: 0.9,
    });
  }
}

/** Cosmetic dash trail shared by all mobility skills. */
function trail(player, weapon, extra) {
  return (loc, step) => {
    FX.burst(player.dimension, V.add(loc, { x: 0, y: 0.9, z: 0 }), FX.scale(9, player), {
      color: weapon.color,
      size: 0.34,
      life: 0.45,
      speed: 0.5,
      gravity: -0.4,
    });
    FX.scorch(player.dimension, { ...loc, y: loc.y + 0.05 }, weapon.color, 1.5, 0.8);
    if (extra) extra(loc, step);
  };
}

/** Damages everything the dash passes through. */
function dashHits(player, weapon, amount, onHit) {
  return (loc) => {
    for (const e of C.targetsAround(player, loc, 2.2)) {
      C.hurt(e, amount, player);
      if (onHit) onHit(e);
    }
  };
}

/** Expanding rings of damage - used by most ultimates. */
function novaRings(player, weapon, { steps, every, radiusAt, damageAt, onHit, particle }) {
  const dim = player.dimension;
  const origin = { ...player.location };
  FX.overTime(steps, every, (i) => {
    const r = radiusAt(i);
    FX.shockRing(dim, { ...origin, y: origin.y + 0.35 }, r, FX.scale(r * 7, player), {
      color: weapon.color,
      size: 0.5,
      life: 0.45,
      id: particle ?? "gravesl:spark",
      speed: 1.1,
    });
    FX.ring(dim, { ...origin, y: origin.y + 0.1 }, r, FX.scale(r * 5, player), {
      color: weapon.color,
      size: 0.7,
      life: 0.6,
      id: "gravesl:dust",
    });
    const inner = i === 0 ? 0 : radiusAt(i - 1);
    for (const e of C.targetsAround(player, origin, r, { flat: true })) {
      if (V.dist2d(e.location, origin) < inner - 0.5) continue;
      C.hurt(e, damageAt(i), player);
      if (onHit) onHit(e);
    }
  });
}

/* ------------------------------------------------------------------ weapon table */

export const WEAPONS = {
  /* ============================================================ 1. PRAHARA AGNI */
  prahara_agni: {
    id: "prahara_agni",
    name: "Prahara Agni",
    colour: "6",
    lore: "Bilah Sang Dewa Api",
    damage: 10,
    color: [1.0, 0.52, 0.13],
    ground: "scorch",
    cooldowns: { mobility: 90, skill1: 260, skill2: 460, ultimate: 900 },
    names: {
      mobility: "Lonjakan Api",
      skill1: "Narasi Sang Dewa Api",
      skill2: "Neraka",
      ultimate: "Hantaman Raja Api",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.prahara_agni, target, (e) => {
        C.ignite(e, 4);
        FX.column(player.dimension, e.location, 2.2, FX.scale(10, player), {
          color: [1, 0.45, 0.1],
          size: 0.4,
          life: 0.5,
          gravity: 1.2,
        });
      });
    },

    mobility(player) {
      const w = WEAPONS.prahara_agni;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`, { size: 2.0, sound: "mob.ghast.fireball" });
      const hit = dashHits(player, w, 4, (e) => C.ignite(e, 3));
      dash(player, dir, trail(player, w, (loc) => {
        hit(loc);
        FX.spiral(player.dimension, loc, 0.9, 1.8, 1.5, FX.scale(10, player), {
          color: [1, 0.6, 0.15],
          size: 0.36,
          life: 0.5,
          gravity: 0.8,
        });
      }), { ticks: 8, speed: 1.0 });
    },

    /**
     * Fire orbs circle every entity within 10 blocks of the wielder, and each pulse costs
     * them half a heart.
     */
    skill1(player) {
      const w = WEAPONS.prahara_agni;
      open(player, w, w.names.skill1, { size: 3.4, sound: "mob.blaze.shoot" });
      const dim = player.dimension;
      const RADIUS = 10;
      FX.overTime(8 * 4, 5, (i) => {
        if (!player.isValid) return;
        const origin = player.location;
        const phase = (i / 6) * V.TAU;

        // the wielder's own halo, sweeping out to the full 10 blocks
        for (let k = 0; k < 3; k++) {
          const r = 3.4 + k * 3.3;
          FX.ring(dim, { ...origin, y: origin.y + 0.9 + k * 0.35 }, r, FX.scale(r * 3.2, player), {
            color: w.color,
            size: 0.5,
            life: 0.45,
            id: "gravesl:aura",
            phase: phase * (k % 2 ? -1 : 1),
            gravity: 0.5,
          });
        }

        for (const e of C.targetsAround(player, origin, RADIUS, { flat: true })) {
          // three orbs spinning around the victim
          for (let k = 0; k < 3; k++) {
            const a = phase * 2 + (k * V.TAU) / 3;
            FX.p(dim, "gravesl:aura", V.onCircle(e.location, 1.15, a, 0.9 + Math.sin(phase + k) * 0.5), {
              color: [1, 0.6, 0.18],
              size: 0.55,
              life: 0.4,
              gravity: 0.3,
            });
          }
          if (i % 4 === 0) {
            C.hurt(e, 1, player); // 0.5 heart per pulse
            C.ignite(e, 2);
            FX.flash(dim, V.add(e.location, { x: 0, y: 1, z: 0 }), [1, 0.5, 0.1], 1.1, 0.3);
          }
        }
        if (i % 8 === 0) {
          FX.sound(dim, "mob.blaze.breathe", origin, 0.8, 1.4);
          T.scorchEarth(dim, origin, 5);
        }
      });
    },

    /** 10 blocks of lava, with a glass box keeping the wielder alive in the middle of it. */
    skill2(player) {
      const w = WEAPONS.prahara_agni;
      open(player, w, w.names.skill2, { size: 4.5, sound: "mob.wither.spawn" });
      const dim = player.dimension;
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
        FX.dome(dim, { ...origin, y: origin.y + 0.3 }, 10, FX.scale(46, player), {
          color: [1, 0.35, 0.05],
          size: 0.7,
          life: 0.9,
          id: "gravesl:aura",
          gravity: 0.9,
        });
        FX.ring(dim, { ...origin, y: origin.y + 0.2 }, 10, FX.scale(70, player), {
          color: [1, 0.7, 0.2],
          size: 0.8,
          life: 0.7,
          id: "gravesl:dust",
          phase: i * 0.2,
        });
        for (const e of C.targetsAround(player, origin, 10.5, { flat: true })) {
          C.ignite(e, 5);
          C.hurt(e, 2, player);
        }
        if (i % 3 === 0) FX.sound(dim, "fire.fire", origin, 0.8, 0.8);
      });

      system.runTimeout(() => T.scorchEarth(dim, origin, 12), dur + 10);
    },

    /** Leap, then come down on whatever is in front. */
    ultimate(player) {
      const w = WEAPONS.prahara_agni;
      open(player, w, w.names.ultimate, { size: 5, sound: "mob.enderdragon.flap" });
      const dim = player.dimension;
      C.effect(player, "slow_falling", 100, 0, false);
      C.shake(player, 0.3, 0.5);

      // 1. the leap
      dash(player, { x: 0, y: 1, z: 0 }, trail(player, w), { ticks: 7, speed: 0.95 });

      // 2. glide forward at the top of the arc
      system.runTimeout(() => {
        if (!player.isValid) return;
        const flat = V.forward2d(player);
        dash(player, V.norm({ x: flat.x, y: -0.15, z: flat.z }), trail(player, w, (loc) => {
          FX.column(dim, loc, 3, FX.scale(14, player), {
            color: w.color,
            size: 0.55,
            life: 0.5,
            gravity: 1.4,
          });
        }), { ticks: 10, speed: 1.15 });
      }, 9);

      // 3. the slam
      system.runTimeout(() => {
        if (!player.isValid) return;
        const flat = V.forward2d(player);
        const impact = V.add(player.location, V.mul(flat, 2.5));
        C.shake(player, 0.85, 0.9);
        FX.flash(dim, V.add(impact, { x: 0, y: 1, z: 0 }), [1, 0.8, 0.3], 7, 0.7);
        FX.sound(dim, "random.explode", impact, 1, 0.6);
        C.boom(dim, impact, 3.2, player, { fire: true, blocks: false });

        novaRings(player, w, {
          steps: 5,
          every: 3,
          radiusAt: (i) => 3 + i * 2.6,
          damageAt: (i) => Math.max(6, 26 - i * 4),
          particle: "gravesl:spark",
          onHit: (e) => {
            C.ignite(e, 8);
            C.knockAway(e, impact, 1.5, 0.85);
            C.effect(e, "weakness", 6 * S, 1);
          },
        });

        // a cone of fire pillars marching away from the impact
        for (let i = 1; i <= 8; i++) {
          system.runTimeout(() => {
            const at = V.add(impact, V.mul(flat, i * 1.8));
            FX.column(dim, at, 4.5, FX.scale(20, player), {
              color: [1, 0.5, 0.1],
              size: 0.7,
              life: 0.7,
              gravity: 2.2,
            });
            for (const e of C.targetsAround(player, at, 2.6)) {
              C.hurt(e, 8, player);
              C.ignite(e, 6);
            }
          }, i * 2);
        }
        T.scorchEarth(dim, impact, 13);
        T.fieldOf(dim, impact, 3.2, "minecraft:fire", 100);
      }, 20);
    },
  },

  /* ============================================================ 2. WARDENLIER */
  wardenlier: {
    id: "wardenlier",
    name: "Wardenlier",
    colour: "3",
    lore: "Sabit Sunyi Sang Penjaga",
    damage: 15,
    color: [0.16, 0.86, 0.8],
    ground: "sculk",
    cooldowns: { mobility: 160, skill1: 300, skill2: 460, ultimate: 1200 },
    names: {
      mobility: "Gaung Kelam",
      skill1: "Jerat Sculk",
      skill2: "Nyanyian Kegelapan",
      ultimate: "Kiamat Sonik",
    },
    mobilityTrigger: "doubleSneak",
    /** Every third hit on the same wielder calls down lightning and blinds the victim. */
    hitCombo: 3,

    basic(player, target) {
      const w = WEAPONS.wardenlier;
      areaSwing(player, w, target, (e) => {
        C.effect(e, "darkness", 2 * S, 0);
        FX.p(player.dimension, "gravesl:rune", V.add(e.location, { x: 0, y: 0.1, z: 0 }), {
          color: w.color,
          size: 1.6,
          life: 0.6,
        });
      }, { radius: 4.2, factor: 0.5 });
      FX.vanilla(player.dimension, "minecraft:sculk_charge_pop_particle", player.location);
    },

    onComboHit(player, target) {
      const w = WEAPONS.wardenlier;
      const dim = player.dimension;
      C.strikeLightning(dim, target.location);
      C.effect(target, "blindness", 3 * S, 0);
      C.hurt(target, 6, player);
      FX.flash(dim, V.add(target.location, { x: 0, y: 1.2, z: 0 }), [0.7, 1, 1], 4, 0.5);
      FX.column(dim, target.location, 6, FX.scale(24, player), {
        color: [0.6, 1, 1],
        size: 0.5,
        life: 0.5,
        gravity: 3,
      });
      FX.sound(dim, "ambient.weather.thunder", target.location, 1, 1.2);
      HUD.say(player, "§b§lPETIR SUNYI §7— combo 3 hit");
    },

    /** Two quick shifts: a sonic shockwave, ten seconds of blindness out to 13 blocks. */
    mobility(player) {
      const w = WEAPONS.wardenlier;
      const dim = player.dimension;
      open(player, w, w.names.mobility, { size: 5, sound: "mob.warden.sonic_boom" });
      const origin = { ...player.location };

      FX.sound(dim, "mob.warden.sonic_charge", origin, 1, 1);
      FX.vanilla(dim, "minecraft:sonic_explosion", V.add(origin, { x: 0, y: 1.2, z: 0 }));

      for (const e of C.targetsAround(player, origin, 13, { flat: true })) {
        C.effect(e, "blindness", 10 * S, 0);
        C.effect(e, "darkness", 10 * S, 0);
        C.hurt(e, 9, player);
        C.knockAway(e, origin, 1.1, 0.5);
        FX.beam(dim, V.add(origin, { x: 0, y: 1.1, z: 0 }), V.sub(e.location, origin), V.dist(origin, e.location), {
          color: w.color,
          size: 0.5,
          life: 0.35,
          speed: 0.2,
          step: 0.6,
        });
      }

      novaRings(player, w, {
        steps: 6,
        every: 2,
        radiusAt: (i) => 2 + i * 2.2,
        damageAt: () => 0,
        particle: "gravesl:spark",
      });
      FX.overTime(6, 2, (i) => {
        FX.dome(dim, { ...origin, y: origin.y + 0.4 }, 3 + i * 2, FX.scale(60, player), {
          color: w.color,
          size: 0.55,
          life: 0.5,
          id: "gravesl:dust",
        });
      });
      C.shake(player, 0.6, 0.8);

      // and the reposition half of the mobility: warp along the view
      system.runTimeout(() => {
        if (!player.isValid) return;
        const flat = V.forward2d(player);
        dash(player, flat, trail(player, w), { ticks: 7, speed: 1.1 });
      }, 6);
    },

    /** Sculk tendrils pin everything in a wide radius. */
    skill1(player) {
      const w = WEAPONS.wardenlier;
      open(player, w, w.names.skill1, { size: 3.6, sound: "block.sculk_catalyst.bloom" });
      const dim = player.dimension;
      const origin = { ...player.location };
      T.convertSurface(dim, origin, 6, {
        "minecraft:grass_block": "minecraft:sculk",
        "minecraft:dirt": "minecraft:sculk",
        "minecraft:stone": "minecraft:sculk",
        "minecraft:sand": "minecraft:sculk",
        "minecraft:gravel": "minecraft:sculk",
        "minecraft:deepslate": "minecraft:sculk",
      });

      FX.overTime(5 * 4, 5, (i) => {
        FX.ring(dim, { ...origin, y: origin.y + 0.15 }, 12, FX.scale(80, player), {
          color: w.color,
          size: 0.8,
          life: 0.6,
          id: "gravesl:dust",
          phase: i * 0.25,
        });
        for (const e of C.targetsAround(player, origin, 12, { flat: true })) {
          C.effect(e, "slowness", 2 * S, 4);
          C.effect(e, "weakness", 2 * S, 1);
          C.effect(e, "mining_fatigue", 2 * S, 2);
          FX.column(dim, e.location, 2.4, FX.scale(12, player), {
            color: w.color,
            size: 0.45,
            life: 0.5,
            gravity: 0.6,
          });
          if (i % 4 === 0) {
            C.hurt(e, 4, player);
            FX.vanilla(dim, "minecraft:sculk_soul_particle", V.add(e.location, { x: 0, y: 1, z: 0 }));
          }
        }
        if (i % 6 === 0) FX.sound(dim, "block.sculk_shrieker.shriek", origin, 0.9, 1);
      });
    },

    /** A dome of pure darkness: they go blind, the wielder sees perfectly. */
    skill2(player) {
      const w = WEAPONS.wardenlier;
      open(player, w, w.names.skill2, { size: 4.4, sound: "mob.warden.heartbeat" });
      const dim = player.dimension;
      const dur = 12 * S;
      C.effect(player, "night_vision", dur + 60, 0, false);
      C.effect(player, "resistance", dur, 1, false);
      C.effect(player, "speed", dur, 1, false);

      FX.overTime(Math.floor(dur / 6), 6, (i) => {
        if (!player.isValid) return;
        const origin = player.location;
        FX.dome(dim, { ...origin, y: origin.y + 0.5 }, 14, FX.scale(80, player), {
          color: [0.05, 0.25, 0.3],
          size: 1.1,
          life: 0.9,
          id: "gravesl:dust",
        });
        FX.spiral(dim, origin, 4, 6, 3, FX.scale(30, player), {
          color: w.color,
          size: 0.5,
          life: 0.6,
          phase: i * 0.4,
          gravity: 0.2,
        });
        for (const e of C.targetsAround(player, origin, 14, { flat: true })) {
          C.effect(e, "blindness", 3 * S, 0);
          C.effect(e, "darkness", 3 * S, 0);
          C.effect(e, "wither", 2 * S, 0);
          if (i % 3 === 0) C.hurt(e, 3, player);
        }
        if (i % 5 === 0) FX.sound(dim, "mob.warden.angry", origin, 0.7, 0.8);
      });
    },

    /** Three sonic rings, then the ground itself turns to sculk. */
    ultimate(player) {
      const w = WEAPONS.wardenlier;
      open(player, w, w.names.ultimate, { size: 7, sound: "mob.warden.sonic_boom" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.shake(player, 1.0, 1.6);

      [0, 14, 28].forEach((delay, wave) => {
        system.runTimeout(() => {
          const radius = 6 + wave * 5;
          FX.sound(dim, "mob.warden.sonic_boom", origin, 1, 1 - wave * 0.15);
          FX.flash(dim, V.add(origin, { x: 0, y: 1.4, z: 0 }), w.color, 6 + wave * 2, 0.6);
          novaRings(player, w, {
            steps: 5,
            every: 2,
            radiusAt: (i) => 2 + (i / 4) * radius,
            damageAt: () => 0,
          });
          for (const e of C.targetsAround(player, origin, radius, { flat: true })) {
            C.hurt(e, 22 - wave * 3, player);
            C.effect(e, "blindness", 8 * S, 0);
            C.effect(e, "slowness", 6 * S, 3);
            C.knockAway(e, origin, 1.3, 0.7);
            FX.vanilla(dim, "minecraft:sonic_explosion", V.add(e.location, { x: 0, y: 1, z: 0 }));
          }
          T.convertSurface(dim, origin, radius * 0.7, {
            "minecraft:grass_block": "minecraft:sculk",
            "minecraft:dirt": "minecraft:sculk",
            "minecraft:coarse_dirt": "minecraft:sculk",
            "minecraft:stone": "minecraft:sculk",
            "minecraft:sand": "minecraft:sculk",
            "minecraft:deepslate": "minecraft:sculk",
            "minecraft:gravel": "minecraft:sculk",
          });
        }, delay);
      });

      // a lingering shriek field
      FX.overTime(10, 6, () => {
        FX.dome(dim, { ...origin, y: origin.y + 0.5 }, 16, FX.scale(90, player), {
          color: w.color,
          size: 0.9,
          life: 0.8,
          id: "gravesl:aura",
          gravity: 0.4,
        });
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
    color: [0.6, 0.9, 1.0],
    ground: "frost",
    cooldowns: { mobility: 80, skill1: 240, skill2: 420, ultimate: 880 },
    names: {
      mobility: "Seluncur Beku",
      skill1: "Badai Salju",
      skill2: "Sangkar Es",
      ultimate: "Zaman Es",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.kalabeku, target, (e) => {
        C.effect(e, "slowness", 3 * S, 1);
        C.effect(e, "mining_fatigue", 3 * S, 1);
        FX.vanilla(player.dimension, "minecraft:snowflake_particle", V.add(e.location, { x: 0, y: 1, z: 0 }));
      });
    },

    mobility(player) {
      const w = WEAPONS.kalabeku;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`, { size: 2.2, sound: "random.glass" });
      const hit = dashHits(player, w, 3, (e) => C.effect(e, "slowness", 3 * S, 2));
      dash(player, dir, trail(player, w, (loc) => {
        hit(loc);
        T.fieldOf(player.dimension, loc, 1.6, "minecraft:frosted_ice", 120);
        FX.ring(player.dimension, { ...loc, y: loc.y + 0.1 }, 1.4, FX.scale(10, player), {
          color: w.color,
          size: 0.4,
          life: 0.5,
          id: "gravesl:dust",
        });
      }), { ticks: 10, speed: 1.05 });
    },

    skill1(player) {
      const w = WEAPONS.kalabeku;
      open(player, w, w.names.skill1, { size: 3.4, sound: "mob.snowgolem.shoot" });
      const dim = player.dimension;
      FX.overTime(7 * 4, 5, (i) => {
        if (!player.isValid) return;
        const origin = player.location;
        for (let k = 0; k < 4; k++) {
          FX.spiral(dim, origin, 9 - k * 1.6, 5, 2, FX.scale(26, player), {
            color: w.color,
            size: 0.5,
            life: 0.6,
            phase: i * 0.55 + k,
            gravity: -0.15,
          });
        }
        for (const e of C.targetsAround(player, origin, 9, { flat: true })) {
          C.effect(e, "slowness", 3 * S, 3);
          C.effect(e, "weakness", 3 * S, 0);
          if (i % 4 === 0) {
            C.hurt(e, 3, player);
            FX.vanilla(dim, "minecraft:ice_evaporation_emitter", e.location);
          }
        }
        if (i % 6 === 0) FX.sound(dim, "mob.snowgolem.shoot", origin, 0.6, 0.7);
      });
    },

    /** Everything nearby is sealed inside a block of ice. */
    skill2(player) {
      const w = WEAPONS.kalabeku;
      open(player, w, w.names.skill2, { size: 4, sound: "random.glass" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.effect(player, "resistance", 8 * S, 2, false);

      const victims = C.targetsAround(player, origin, 10, { flat: true });
      for (const e of victims) {
        const at = e.location;
        const plan = [];
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            for (let dy = 0; dy <= 2; dy++) {
              plan.push({
                x: Math.floor(at.x) + dx,
                y: Math.floor(at.y) + dy,
                z: Math.floor(at.z) + dz,
                type: dx === 0 && dz === 0 && dy < 2 ? "minecraft:ice" : "minecraft:packed_ice",
              });
            }
          }
        }
        T.applyTemporary(dim, plan, 8 * S);
        C.effect(e, "slowness", 8 * S, 6);
        C.effect(e, "weakness", 8 * S, 3);
        C.hurt(e, 7, player);
        FX.flash(dim, V.add(at, { x: 0, y: 1, z: 0 }), w.color, 2.4, 0.5);
      }
      T.fieldOf(dim, origin, 10, "minecraft:snow_layer", 8 * S, { skipRadius: 1.5 });
      FX.overTime(16, 10, () => {
        FX.dome(dim, { ...origin, y: origin.y + 0.4 }, 10, FX.scale(50, player), {
          color: w.color,
          size: 0.6,
          life: 0.9,
          id: "gravesl:dust",
        });
      });
      HUD.say(player, `§b§l${w.names.skill2} §7— ${victims.length} target dibekukan`);
    },

    ultimate(player) {
      const w = WEAPONS.kalabeku;
      open(player, w, w.names.ultimate, { size: 6.5, sound: "mob.wither.spawn" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.shake(player, 0.8, 1.2);
      C.effect(player, "resistance", 10 * S, 2, false);

      novaRings(player, w, {
        steps: 8,
        every: 3,
        radiusAt: (i) => 2 + i * 1.9,
        damageAt: (i) => Math.max(5, 24 - i * 2.2),
        onHit: (e) => {
          C.effect(e, "slowness", 10 * S, 5);
          C.effect(e, "weakness", 10 * S, 2);
          C.knockAway(e, origin, 0.5, 0.4);
        },
      });
      T.convertSurface(dim, origin, 14, {
        "minecraft:water": "minecraft:ice",
        "minecraft:flowing_water": "minecraft:ice",
        "minecraft:lava": "minecraft:obsidian",
        "minecraft:grass_block": "minecraft:snow",
        "minecraft:dirt": "minecraft:snow",
        "minecraft:coarse_dirt": "minecraft:snow",
        "minecraft:sand": "minecraft:snow",
        "minecraft:stone": "minecraft:packed_ice",
        "minecraft:gravel": "minecraft:packed_ice",
      });
      FX.overTime(20, 5, (i) => {
        FX.dome(dim, { ...origin, y: origin.y + 0.5 }, 14, FX.scale(90, player), {
          color: w.color,
          size: 0.9,
          life: 1.0,
          id: "gravesl:aura",
          gravity: -0.5,
        });
        if (i % 4 === 0) FX.sound(dim, "random.glass", origin, 1, 0.6);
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
    color: [1.0, 0.95, 0.45],
    ground: "scorch",
    cooldowns: { mobility: 70, skill1: 220, skill2: 400, ultimate: 960 },
    names: {
      mobility: "Kilat Kedip",
      skill1: "Rantai Halilintar",
      skill2: "Kubah Statis",
      ultimate: "Amarah Langit",
    },

    basic(player, target) {
      const w = WEAPONS.guntur_wisesa;
      areaSwing(player, w, target, (e, isMain) => {
        FX.vanilla(player.dimension, "minecraft:electric_spark_particle", V.add(e.location, { x: 0, y: 1, z: 0 }));
        if (isMain) {
          // arc onward to one more victim
          const next = C.targetsAround(player, e.location, 5).filter((o) => o.id !== e.id)[0];
          if (next) {
            C.hurt(next, w.damage * 0.5, player);
            FX.beam(player.dimension, V.add(e.location, { x: 0, y: 1, z: 0 }), V.sub(next.location, e.location), V.dist(e.location, next.location), {
              color: w.color, size: 0.4, life: 0.25, speed: 0.1, step: 0.4,
            });
          }
        }
      });
    },

    mobility(player) {
      const w = WEAPONS.guntur_wisesa;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`, { size: 2.6, sound: "ambient.weather.thunder" });
      const from = { ...player.location };
      FX.column(player.dimension, from, 5, FX.scale(20, player), {
        color: w.color, size: 0.5, life: 0.4, gravity: 4,
      });
      dash(player, dir, trail(player, w, (loc) => {
        FX.vanilla(player.dimension, "minecraft:electric_spark_particle", V.add(loc, { x: 0, y: 1, z: 0 }));
        for (const e of C.targetsAround(player, loc, 2.4)) {
          C.hurt(e, 5, player);
          FX.vanilla(player.dimension, "minecraft:electric_spark_particle", e.location);
        }
      }), { ticks: 6, speed: 1.5 });
      system.runTimeout(() => {
        if (!player.isValid) return;
        FX.column(player.dimension, player.location, 5, FX.scale(20, player), {
          color: w.color, size: 0.5, life: 0.4, gravity: 4,
        });
        for (const e of C.targetsAround(player, player.location, 3.5)) C.hurt(e, 5, player);
      }, 7);
    },

    /** Lightning that hops from target to target. */
    skill1(player) {
      const w = WEAPONS.guntur_wisesa;
      open(player, w, w.names.skill1, { size: 3.2, sound: "ambient.weather.thunder" });
      const dim = player.dimension;
      let from = V.add(player.location, { x: 0, y: 1.2, z: 0 });
      const hit = new Set();
      let damage = 14;

      const hop = (index) => {
        if (index >= 6 || !player.isValid) return;
        const pool = C.targetsAround(player, from, 12).filter((e) => !hit.has(e.id));
        if (!pool.length) return;
        pool.sort((a, b) => V.dist(a.location, from) - V.dist(b.location, from));
        const target = pool[0];
        hit.add(target.id);
        const to = V.add(target.location, { x: 0, y: 1, z: 0 });
        // three jittered strands so the arc reads as real lightning rather than a straight line
        for (let strand = 0; strand < 3; strand++) {
          const wobble = V.mul(V.randomInSphere(0.7), strand === 0 ? 0 : 1);
          FX.beam(dim, V.add(from, wobble), V.sub(to, from), V.dist(from, to), {
            color: w.color, size: 0.5, life: 0.3, speed: 0.15, step: 0.22,
          });
        }
        FX.flash(dim, to, w.color, 2.6, 0.35);
        FX.burst(dim, to, FX.scale(22, player), {
          color: w.color, size: 0.45, life: 0.4, speed: 1.5,
        });
        FX.column(dim, target.location, 4, FX.scale(16, player), {
          color: w.color, size: 0.5, life: 0.4, gravity: 3,
        });
        C.hurt(target, damage, player);
        C.effect(target, "slowness", 3 * S, 1);
        C.strikeLightning(dim, target.location);
        FX.sound(dim, "ambient.weather.lightning.impact", to, 0.8, 1.3);
        from = to;
        damage = Math.max(5, damage - 2);
        system.runTimeout(() => hop(index + 1), 4);
      };
      hop(0);
    },

    /** A dome of static that keeps zapping whatever stands in it. */
    skill2(player) {
      const w = WEAPONS.guntur_wisesa;
      open(player, w, w.names.skill2, { size: 4, sound: "ambient.weather.thunder" });
      const dim = player.dimension;
      const origin = { ...player.location };
      const dur = 10 * S;
      C.effect(player, "speed", dur, 1, false);
      C.effect(player, "haste", dur, 1, false);

      FX.overTime(Math.floor(dur / 5), 5, (i) => {
        FX.dome(dim, { ...origin, y: origin.y + 0.4 }, 10, FX.scale(60, player), {
          color: w.color, size: 0.5, life: 0.5, id: "gravesl:spark", speed: 0.2,
        });
        FX.ring(dim, { ...origin, y: origin.y + 0.1 }, 10, FX.scale(60, player), {
          color: w.color, size: 0.7, life: 0.5, id: "gravesl:dust", phase: i * 0.3,
        });
        for (const e of C.targetsAround(player, origin, 10, { flat: true })) {
          FX.beam(dim, V.add(origin, { x: 0, y: 1.2, z: 0 }), V.sub(e.location, origin), V.dist(origin, e.location), {
            color: w.color, size: 0.35, life: 0.2, speed: 0.1, step: 0.7,
          });
          if (i % 3 === 0) {
            C.hurt(e, 2, player);
            FX.vanilla(dim, "minecraft:electric_spark_particle", V.add(e.location, { x: 0, y: 1, z: 0 }));
          }
          C.effect(e, "slowness", 2 * S, 1);
        }
      });
    },

    /** Twelve bolts rain down over three seconds. */
    ultimate(player) {
      const w = WEAPONS.guntur_wisesa;
      open(player, w, w.names.ultimate, { size: 6, sound: "ambient.weather.thunder" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.shake(player, 0.7, 2.5);

      for (let i = 0; i < 14; i++) {
        system.runTimeout(() => {
          if (!player.isValid) return;
          const known = C.targetsAround(player, origin, 14, { flat: true });
          const at = known.length && i % 2 === 0
            ? known[Math.floor(Math.random() * known.length)].location
            : V.onCircle(origin, 2 + Math.random() * 12, Math.random() * V.TAU);
          C.strikeLightning(dim, at);
          FX.column(dim, at, 12, FX.scale(30, player), {
            color: w.color, size: 0.65, life: 0.4, gravity: 6,
          });
          FX.flash(dim, V.add(at, { x: 0, y: 1, z: 0 }), w.color, 4.5, 0.4);
          C.boom(dim, at, 2.2, player, { fire: false, blocks: false });
          for (const e of C.targetsAround(player, at, 4)) {
            C.hurt(e, 12, player);
            C.effect(e, "slowness", 4 * S, 2);
            FX.vanilla(dim, "minecraft:electric_spark_particle", e.location);
          }
        }, i * 4);
      }
      FX.overTime(14, 4, (i) => {
        FX.ring(dim, { ...origin, y: origin.y + 0.15 }, 14, FX.scale(80, player), {
          color: w.color, size: 0.8, life: 0.6, id: "gravesl:dust", phase: i * 0.4,
        });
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
    color: [1.0, 0.97, 0.8],
    ground: "moss",
    cooldowns: { mobility: 90, skill1: 240, skill2: 380, ultimate: 900 },
    names: {
      mobility: "Sayap Cahaya",
      skill1: "Penghakiman Suci",
      skill2: "Perisai Nirwana",
      ultimate: "Fajar Terakhir",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.cahaya_nirwana, target, (e) => {
        if (C.isUndead(e)) C.hurt(e, 6, player);
        FX.column(player.dimension, e.location, 2.6, FX.scale(10, player), {
          color: [1, 1, 0.85], size: 0.4, life: 0.5, gravity: 2,
        });
      });
      C.heal(player, 2);
      FX.vanilla(player.dimension, "minecraft:heart_particle", V.add(player.location, { x: 0, y: 2, z: 0 }));
    },

    mobility(player) {
      const w = WEAPONS.cahaya_nirwana;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`, { size: 3, sound: "beacon.activate" });
      C.effect(player, "slow_falling", 6 * S, 0, false);
      dash(player, V.norm({ x: dir.x, y: dir.y + 0.35, z: dir.z }), trail(player, w, (loc) => {
        FX.p(player.dimension, "gravesl:rune", { ...loc, y: loc.y + 0.05 }, {
          color: w.color, size: 2.2, life: 0.9,
        });
        for (const e of C.targetsAround(player, loc, 2.6)) {
          C.hurt(e, C.isUndead(e) ? 10 : 4, player);
        }
      }), { ticks: 9, speed: 1.05 });
    },

    /** Pillars of light drop on up to eight hostiles; the undead take double. */
    skill1(player) {
      const w = WEAPONS.cahaya_nirwana;
      open(player, w, w.names.skill1, { size: 3.6, sound: "beacon.power" });
      const dim = player.dimension;
      const pool = C.targetsAround(player, player.location, 12, { flat: true })
        .filter((e) => !C.isFriendly(e))
        .slice(0, 8);
      pool.forEach((e, i) => {
        system.runTimeout(() => {
          if (!e.isValid) return;
          const at = e.location;
          FX.column(dim, at, 14, FX.scale(40, player), {
            color: w.color, size: 0.8, life: 0.6, gravity: -3, radius: 0.8,
          });
          FX.flash(dim, V.add(at, { x: 0, y: 1.2, z: 0 }), w.color, 4, 0.5);
          FX.p(dim, "gravesl:rune", { ...at, y: at.y + 0.08 }, { color: w.color, size: 3.2, life: 1.2 });
          FX.sound(dim, "beacon.activate", at, 1, 1.4);
          C.hurt(e, C.isUndead(e) ? 26 : 13, player);
          C.effect(e, "slowness", 4 * S, 2);
          for (const o of C.targetsAround(player, at, 3)) if (o.id !== e.id) C.hurt(o, 5, player);
        }, i * 5);
      });
      HUD.say(player, `§f§l${w.names.skill1} §7— ${pool.length} target dihakimi`);
    },

    /** A barrier that buffs the wielder and shoves everything else away. */
    skill2(player) {
      const w = WEAPONS.cahaya_nirwana;
      open(player, w, w.names.skill2, { size: 4.2, sound: "beacon.activate" });
      const dim = player.dimension;
      const dur = 10 * S;
      C.effect(player, "absorption", dur, 3, true);
      C.effect(player, "resistance", dur, 2, false);
      C.effect(player, "regeneration", dur, 2, true);
      C.effect(player, "fire_resistance", dur, 0, false);

      FX.overTime(Math.floor(dur / 5), 5, (i) => {
        if (!player.isValid) return;
        const origin = player.location;
        FX.dome(dim, { ...origin, y: origin.y + 0.6 }, 8, FX.scale(55, player), {
          color: w.color, size: 0.65, life: 0.6, id: "gravesl:dust",
        });
        FX.ring(dim, { ...origin, y: origin.y + 0.05 }, 8, FX.scale(40, player), {
          color: w.color, size: 0.9, life: 0.5, id: "gravesl:rune", phase: i * 0.2,
        });
        for (const e of C.targetsAround(player, origin, 8, { flat: true })) {
          if (C.isFriendly(e)) continue;
          C.knockAway(e, origin, 0.55, 0.18);
          C.effect(e, "weakness", 3 * S, 1);
          if (i % 4 === 0) C.hurt(e, 3, player);
        }
        // heal the wielder's allies standing inside the barrier
        for (const e of C.targetsAround(player, origin, 8, { flat: true })) {
          if (e.typeId === "minecraft:player" || C.isFriendly(e)) {
            C.heal(e, 1);
            C.effect(e, "regeneration", 3 * S, 0, false);
          }
        }
      });
    },

    ultimate(player) {
      const w = WEAPONS.cahaya_nirwana;
      open(player, w, w.names.ultimate, { size: 8, sound: "beacon.power" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.shake(player, 0.7, 1.4);
      C.heal(player, 20);
      C.effect(player, "absorption", 15 * S, 4, true);
      C.effect(player, "strength", 15 * S, 1, false);

      FX.column(dim, origin, 30, FX.scale(80, player), {
        color: w.color, size: 1.3, life: 1.2, gravity: -6, radius: 2.2,
      });
      novaRings(player, w, {
        steps: 8,
        every: 3,
        radiusAt: (i) => 2 + i * 1.95,
        damageAt: (i) => Math.max(6, 25 - i * 2),
        onHit: (e) => {
          if (C.isUndead(e)) C.hurt(e, 18, player);
          C.effect(e, "blindness", 5 * S, 0);
          C.knockAway(e, origin, 0.9, 0.55);
        },
      });
      FX.overTime(24, 4, (i) => {
        FX.spiral(dim, origin, 12 - (i % 6), 10, 2, FX.scale(50, player), {
          color: w.color, size: 0.7, life: 0.8, phase: i * 0.5, gravity: -0.8,
        });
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
    color: [0.5, 0.95, 0.3],
    ground: "moss",
    cooldowns: { mobility: 80, skill1: 220, skill2: 380, ultimate: 860 },
    names: {
      mobility: "Kabut Bisa",
      skill1: "Wabah Hijau",
      skill2: "Rawa Beracun",
      ultimate: "Kematian Perlahan",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.bisa_halimun, target, (e) => {
        C.effect(e, "poison", 5 * S, 1);
        FX.vanilla(player.dimension, "minecraft:villager_angry", V.add(e.location, { x: 0, y: 1.6, z: 0 }));
      });
    },

    mobility(player) {
      const w = WEAPONS.bisa_halimun;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`, { size: 2.4, sound: "mob.slime.big" });
      C.effect(player, "invisibility", 3 * S, 0, false);
      const clouds = [];
      dash(player, dir, trail(player, w, (loc) => {
        clouds.push({ ...loc });
        FX.dome(player.dimension, loc, 1.8, FX.scale(12, player), {
          color: w.color, size: 0.7, life: 1.0, id: "gravesl:dust",
        });
      }), { ticks: 9, speed: 1.0 });

      // the cloud keeps poisoning after the dash is over - each victim is only counted once
      // per pulse, however many cloud puffs happen to overlap them
      FX.overTime(24, 5, () => {
        const touched = new Set();
        for (const at of clouds) {
          FX.p(player.dimension, "gravesl:aura", V.add(at, { x: 0, y: 0.5, z: 0 }), {
            color: w.color, size: 0.6, life: 0.9, gravity: 0.1,
          });
          for (const e of C.targetsAround(player, at, 2.4)) {
            if (touched.has(e.id)) continue;
            touched.add(e.id);
            C.effect(e, "poison", 4 * S, 1);
            C.hurt(e, 1, player);
          }
        }
      });
    },

    skill1(player) {
      const w = WEAPONS.bisa_halimun;
      open(player, w, w.names.skill1, { size: 3.4, sound: "mob.slime.attack" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.effect(player, "poison", 1, 0, false); // wielder is immune from here on
      FX.overTime(28, 5, (i) => {
        const r = 1.5 + (i / 28) * 10;
        FX.dome(dim, { ...origin, y: origin.y + 0.3 }, r, FX.scale(r * 7, player), {
          color: w.color, size: 0.8, life: 0.9, id: "gravesl:dust",
        });
        FX.ring(dim, { ...origin, y: origin.y + 0.1 }, r, FX.scale(r * 4, player), {
          color: [0.35, 0.8, 0.2], size: 1.0, life: 0.8, id: "gravesl:aura", gravity: 0.2,
        });
        for (const e of C.targetsAround(player, origin, r, { flat: true })) {
          C.effect(e, "poison", 6 * S, 2);
          C.effect(e, "wither", 3 * S, 0);
          C.effect(e, "nausea", 4 * S, 0);
          if (i % 4 === 0) C.hurt(e, 3, player);
        }
        if (i % 7 === 0) FX.sound(dim, "mob.slime.big", origin, 0.7, 0.6);
      });
    },

    skill2(player) {
      const w = WEAPONS.bisa_halimun;
      open(player, w, w.names.skill2, { size: 3.8, sound: "bucket.empty_water" });
      const dim = player.dimension;
      const origin = { ...player.location };
      const dur = 12 * S;
      T.fieldOf(dim, origin, 9, "minecraft:mud", dur, { skipRadius: 1.2 });
      C.effect(player, "speed", dur, 1, false);

      FX.overTime(Math.floor(dur / 6), 6, (i) => {
        FX.ring(dim, { ...origin, y: origin.y + 0.12 }, 9, FX.scale(55, player), {
          color: w.color, size: 0.9, life: 0.8, id: "gravesl:dust", phase: i * 0.2,
        });
        for (let k = 0; k < FX.scale(18, player); k++) {
          const at = V.onCircle(origin, Math.random() * 9, Math.random() * V.TAU, 0.2);
          FX.p(dim, "gravesl:aura", at, { color: w.color, size: 0.55, life: 1.1, gravity: 0.35 });
        }
        for (const e of C.targetsAround(player, origin, 9, { flat: true })) {
          C.effect(e, "poison", 4 * S, 2);
          C.effect(e, "slowness", 3 * S, 3);
          if (i % 3 === 0) C.hurt(e, 2, player);
        }
      });
    },

    ultimate(player) {
      const w = WEAPONS.bisa_halimun;
      open(player, w, w.names.ultimate, { size: 6.5, sound: "mob.slime.big" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.shake(player, 0.6, 1.2);
      C.boom(dim, origin, 3, player, { fire: false, blocks: false });

      for (const e of C.targetsAround(player, origin, 13, { flat: true })) {
        C.effect(e, "poison", 12 * S, 4);
        C.effect(e, "wither", 8 * S, 2);
        C.effect(e, "nausea", 10 * S, 0);
        C.effect(e, "weakness", 12 * S, 2);
        C.effect(e, "slowness", 10 * S, 2);
        C.hurt(e, 18, player);
        FX.column(dim, e.location, 4, FX.scale(20, player), {
          color: w.color, size: 0.6, life: 0.7, gravity: 1,
        });
      }
      novaRings(player, w, {
        steps: 7,
        every: 3,
        radiusAt: (i) => 2 + i * 1.9,
        damageAt: () => 4,
        particle: "gravesl:dust",
      });
      FX.overTime(30, 4, () => {
        FX.dome(dim, { ...origin, y: origin.y + 0.5 }, 13, FX.scale(70, player), {
          color: w.color, size: 1.0, life: 1.1, id: "gravesl:dust",
        });
      });
      T.convertSurface(dim, origin, 13, {
        "minecraft:grass_block": "minecraft:mud",
        "minecraft:dirt": "minecraft:mud",
        "minecraft:sand": "minecraft:mud",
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
    color: [0.9, 0.15, 0.2],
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
        FX.burst(player.dimension, V.add(e.location, { x: 0, y: 1, z: 0 }), FX.scale(8, player), {
          color: w.color, size: 0.35, life: 0.5, speed: 0.8, gravity: -1.5,
        });
      });
      if (drained) {
        C.heal(player, drained);
        FX.vanilla(player.dimension, "minecraft:heart_particle", V.add(player.location, { x: 0, y: 2, z: 0 }));
      }
    },

    mobility(player) {
      const w = WEAPONS.nadi_darah;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`, { size: 2.4, sound: "mob.wither.shoot" });
      const seen = new Set();
      dash(player, dir, trail(player, w, (loc) => {
        for (const e of C.targetsAround(player, loc, 2.4)) {
          C.hurt(e, 6, player);
          if (!seen.has(e.id)) {
            seen.add(e.id);
            C.heal(player, 3);
            C.effect(e, "wither", 4 * S, 1);
          }
        }
      }), { ticks: 9, speed: 1.15 });
    },

    /** Rip health out of everything nearby and pour it into the wielder. */
    skill1(player) {
      const w = WEAPONS.nadi_darah;
      open(player, w, w.names.skill1, { size: 3.6, sound: "mob.wither.shoot" });
      const dim = player.dimension;
      FX.overTime(20, 5, (i) => {
        if (!player.isValid) return;
        const origin = player.location;
        let gained = 0;
        for (const e of C.targetsAround(player, origin, 10, { flat: true })) {
          const to = V.add(origin, { x: 0, y: 1.2, z: 0 });
          FX.beam(dim, V.add(e.location, { x: 0, y: 1, z: 0 }), V.sub(to, e.location), V.dist(e.location, to), {
            color: w.color, size: 0.35, life: 0.3, speed: 0.9, step: 0.5,
          });
          C.effect(e, "weakness", 3 * S, 1);
          if (i % 4 === 0) {
            C.hurt(e, 3, player);
            gained += 3;
          }
        }
        if (gained) C.heal(player, gained);
        FX.ring(dim, { ...origin, y: origin.y + 0.1 }, 10, FX.scale(50, player), {
          color: w.color, size: 0.8, life: 0.5, id: "gravesl:dust", phase: i * 0.35,
        });
        FX.spiral(dim, origin, 2.5, 3, 2, FX.scale(18, player), {
          color: w.color, size: 0.5, life: 0.5, phase: -i * 0.6, gravity: 0.6,
        });
      });
    },

    /** A ritual circle: they rot inside it, the wielder grows stronger. */
    skill2(player) {
      const w = WEAPONS.nadi_darah;
      open(player, w, w.names.skill2, { size: 4, sound: "mob.wither.spawn" });
      const dim = player.dimension;
      const origin = { ...player.location };
      const dur = 12 * S;
      C.effect(player, "strength", dur, 2, false);
      C.effect(player, "regeneration", dur, 2, false);
      C.effect(player, "speed", dur, 0, false);

      FX.overTime(Math.floor(dur / 5), 5, (i) => {
        for (let k = 0; k < 3; k++) {
          FX.ring(dim, { ...origin, y: origin.y + 0.08 + k * 0.02 }, 3 + k * 2.5, FX.scale(30, player), {
            color: w.color, size: 1.6, life: 0.7, id: "gravesl:rune",
            phase: i * (k % 2 ? 0.3 : -0.3),
          });
        }
        FX.column(dim, origin, 5, FX.scale(16, player), {
          color: w.color, size: 0.55, life: 0.6, gravity: 1.2, radius: 0.8,
        });
        for (const e of C.targetsAround(player, origin, 8, { flat: true })) {
          C.effect(e, "wither", 4 * S, 1);
          C.effect(e, "slowness", 3 * S, 2);
          C.effect(e, "weakness", 4 * S, 2);
          if (i % 3 === 0) {
            C.hurt(e, 3, player);
            C.heal(player, 2);
          }
        }
        if (i % 6 === 0) FX.sound(dim, "mob.wither.ambient", origin, 0.6, 0.6);
      });
    },

    /** The lower the wielder's health, the harder this lands. */
    ultimate(player) {
      const w = WEAPONS.nadi_darah;
      open(player, w, w.names.ultimate, { size: 7, sound: "mob.wither.death" });
      const dim = player.dimension;
      const origin = { ...player.location };
      const hp = C.getHealth(player);
      const missing = hp ? 1 - hp.current / hp.max : 0;
      const power = 20 + Math.round(missing * 26); // up to 46 at a sliver of health
      C.shake(player, 0.8, 1.3);
      HUD.say(player, `§c§l${w.names.ultimate} §7— kekuatan §f${power}`);

      novaRings(player, w, {
        steps: 7,
        every: 3,
        radiusAt: (i) => 2 + i * 2.05,
        damageAt: (i) => Math.max(8, power - i * 3),
        onHit: (e) => {
          C.effect(e, "wither", 10 * S, 2);
          C.effect(e, "weakness", 10 * S, 2);
          C.knockAway(e, origin, 1.0, 0.5);
          C.heal(player, 3);
        },
      });
      FX.overTime(26, 4, (i) => {
        FX.dome(dim, { ...origin, y: origin.y + 0.5 }, 14, FX.scale(80, player), {
          color: w.color, size: 0.9, life: 0.9, id: "gravesl:aura", gravity: 0.6,
        });
        FX.spiral(dim, origin, 6, 8, 3, FX.scale(40, player), {
          color: [0.55, 0.05, 0.08], size: 0.7, life: 0.8, phase: i * 0.5, gravity: 0.4,
        });
      });
      T.convertSurface(dim, origin, 12, {
        "minecraft:grass_block": "minecraft:crimson_nylium",
        "minecraft:dirt": "minecraft:crimson_nylium",
        "minecraft:stone": "minecraft:netherrack",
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
    color: [0.95, 0.82, 0.45],
    ground: "sand",
    cooldowns: { mobility: 80, skill1: 240, skill2: 420, ultimate: 900 },
    names: {
      mobility: "Pasir Fana",
      skill1: "Badai Gurun",
      skill2: "Sarkofagus",
      ultimate: "Amarah Firaun",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.sumpah_firaun, target, (e) => {
        C.effect(e, "blindness", 2 * S, 0);
        FX.vanilla(player.dimension, "minecraft:falling_dust_top_snow_particle", e.location);
      });
    },

    mobility(player) {
      const w = WEAPONS.sumpah_firaun;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`, { size: 2.6, sound: "mob.husk.step" });
      C.effect(player, "invisibility", 2 * S, 0, false);
      C.effect(player, "speed", 5 * S, 1, false);
      dash(player, dir, trail(player, w, (loc) => {
        FX.dome(player.dimension, loc, 1.9, FX.scale(14, player), {
          color: w.color, size: 0.65, life: 0.8, id: "gravesl:dust",
        });
        for (const e of C.targetsAround(player, loc, 2.5)) {
          C.hurt(e, 5, player);
          C.effect(e, "blindness", 3 * S, 0);
        }
      }), { ticks: 9, speed: 1.2 });
    },

    skill1(player) {
      const w = WEAPONS.sumpah_firaun;
      open(player, w, w.names.skill1, { size: 3.8, sound: "mob.husk.ambient" });
      const dim = player.dimension;
      FX.overTime(32, 5, (i) => {
        if (!player.isValid) return;
        const origin = player.location;
        for (let k = 0; k < 3; k++) {
          FX.spiral(dim, origin, 11 - k * 2.4, 6, 2.5, FX.scale(30, player), {
            color: w.color, size: 0.7, life: 0.7, phase: i * 0.7 + k * 1.1, gravity: 0.1,
          });
        }
        for (const e of C.targetsAround(player, origin, 11, { flat: true })) {
          C.effect(e, "blindness", 3 * S, 0);
          C.effect(e, "slowness", 3 * S, 2);
          if (i % 4 === 0) C.hurt(e, 4, player);
        }
        if (i % 8 === 0) FX.sound(dim, "mob.husk.ambient", origin, 0.6, 0.8);
      });
    },

    /** Everything nearby gets buried in a sandstone tomb. */
    skill2(player) {
      const w = WEAPONS.sumpah_firaun;
      open(player, w, w.names.skill2, { size: 4, sound: "mob.zombie.wood" });
      const dim = player.dimension;
      const victims = C.targetsAround(player, player.location, 9, { flat: true });
      victims.forEach((e, i) => {
        system.runTimeout(() => {
          if (!e.isValid) return;
          const at = e.location;
          const plan = [];
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              for (let dy = 0; dy <= 2; dy++) {
                const shell = dx !== 0 || dz !== 0 || dy === 2;
                plan.push({
                  x: Math.floor(at.x) + dx,
                  y: Math.floor(at.y) + dy,
                  z: Math.floor(at.z) + dz,
                  type: shell ? "minecraft:chiseled_sandstone" : "minecraft:sand",
                });
              }
            }
          }
          T.applyTemporary(dim, plan, 6 * S);
          C.effect(e, "slowness", 6 * S, 6);
          C.effect(e, "blindness", 6 * S, 0);
          C.effect(e, "wither", 6 * S, 1);
          C.hurt(e, 8, player);
          FX.flash(dim, V.add(at, { x: 0, y: 1, z: 0 }), w.color, 2.6, 0.5);
          FX.p(dim, "gravesl:rune", { ...at, y: at.y + 2.2 }, { color: w.color, size: 2.4, life: 1.4 });
          FX.sound(dim, "dig.sand", at, 1, 0.7);
          // sand geysers up around the tomb for as long as it stands
          FX.overTime(24, 5, (k) => {
            FX.column(dim, at, 3.4, FX.scale(16, player), {
              color: w.color, size: 0.6, life: 0.7, gravity: 1.6, radius: 1.3,
            });
            FX.ring(dim, { ...at, y: at.y + 0.1 }, 1.9, FX.scale(14, player), {
              color: w.color, size: 0.6, life: 0.6, id: "gravesl:dust", phase: k * 0.4,
            });
            FX.p(dim, "gravesl:rune", { ...at, y: at.y + 3.1 }, {
              color: w.color, size: 2.2, life: 0.6,
            });
          });
        }, i * 4);
      });

      // a swirling sandstorm covers the whole burial
      FX.overTime(26, 5, (i) => {
        if (!player.isValid) return;
        FX.spiral(dim, player.location, 9, 5, 2.5, FX.scale(34, player), {
          color: w.color, size: 0.7, life: 0.7, phase: i * 0.6, gravity: 0.15,
        });
      });
      HUD.say(player, `§e§l${w.names.skill2} §7— ${victims.length} target dimakamkan`);
    },

    ultimate(player) {
      const w = WEAPONS.sumpah_firaun;
      open(player, w, w.names.ultimate, { size: 7, sound: "mob.wither.spawn" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.shake(player, 0.8, 1.5);

      // four obelisks rise around the caster and fire beams inward
      for (let k = 0; k < 4; k++) {
        const at = V.onCircle(origin, 7, (k / 4) * V.TAU);
        const y = T.surfaceY(dim, Math.floor(at.x), Math.floor(at.z), origin.y);
        const base = { x: at.x, y: (y ?? origin.y) + 1, z: at.z };
        const plan = [];
        for (let dy = 0; dy < 5; dy++) {
          plan.push({
            x: Math.floor(at.x), y: Math.floor(base.y) + dy, z: Math.floor(at.z),
            type: dy === 4 ? "minecraft:gold_block" : "minecraft:chiseled_sandstone",
          });
        }
        T.applyTemporary(dim, plan, 10 * S);
        FX.overTime(20, 5, () => {
          FX.column(dim, base, 5, FX.scale(14, player), {
            color: w.color, size: 0.5, life: 0.5, gravity: 1.5,
          });
          FX.beam(dim, V.add(base, { x: 0, y: 5, z: 0 }), V.sub(V.add(origin, { x: 0, y: 2, z: 0 }), base), 7, {
            color: w.color, size: 0.4, life: 0.3, speed: 0.2, step: 0.6,
          });
        });
      }

      novaRings(player, w, {
        steps: 8,
        every: 3,
        radiusAt: (i) => 2 + i * 1.8,
        damageAt: (i) => Math.max(7, 24 - i * 2),
        onHit: (e) => {
          C.effect(e, "blindness", 8 * S, 0);
          C.effect(e, "wither", 8 * S, 1);
          C.effect(e, "slowness", 8 * S, 3);
          C.knockAway(e, origin, 0.9, 0.6);
        },
      });
      T.convertSurface(dim, origin, 14, {
        "minecraft:grass_block": "minecraft:sand",
        "minecraft:dirt": "minecraft:sand",
        "minecraft:coarse_dirt": "minecraft:sand",
        "minecraft:water": "minecraft:sand",
        "minecraft:stone": "minecraft:sandstone",
        "minecraft:gravel": "minecraft:sand",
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
    color: [0.35, 0.9, 0.45],
    ground: "moss",
    cooldowns: { mobility: 80, skill1: 230, skill2: 400, ultimate: 880 },
    names: {
      mobility: "Terjangan Akar",
      skill1: "Cengkeraman Akar",
      skill2: "Hutan Purba",
      ultimate: "Kutukan Rimba",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.amuk_rimba, target, (e) => {
        C.effect(e, "poison", 3 * S, 0);
        FX.column(player.dimension, e.location, 2, FX.scale(9, player), {
          color: [0.3, 0.85, 0.4], size: 0.4, life: 0.5, gravity: 0.8,
        });
      });
      C.heal(player, 1);
    },

    mobility(player) {
      const w = WEAPONS.amuk_rimba;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`, { size: 2.4, sound: "block.sweet_berry_bush.break" });
      dash(player, V.norm({ x: dir.x, y: dir.y + 0.2, z: dir.z }), trail(player, w, (loc) => {
        for (const e of C.targetsAround(player, loc, 2.5)) {
          C.hurt(e, 5, player);
          C.effect(e, "poison", 4 * S, 1);
          C.effect(e, "slowness", 3 * S, 1);
        }
        FX.p(player.dimension, "gravesl:rune", { ...loc, y: loc.y + 0.05 }, {
          color: w.color, size: 2.0, life: 0.9,
        });
      }), { ticks: 9, speed: 1.1 });
    },

    skill1(player) {
      const w = WEAPONS.amuk_rimba;
      open(player, w, w.names.skill1, { size: 3.4, sound: "block.vine.step" });
      const dim = player.dimension;
      const origin = { ...player.location };
      FX.overTime(24, 5, (i) => {
        FX.ring(dim, { ...origin, y: origin.y + 0.1 }, 10, FX.scale(55, player), {
          color: w.color, size: 0.85, life: 0.7, id: "gravesl:dust", phase: i * 0.25,
        });
        for (const e of C.targetsAround(player, origin, 10, { flat: true })) {
          C.effect(e, "slowness", 2 * S, 6);
          C.effect(e, "weakness", 3 * S, 1);
          C.effect(e, "poison", 3 * S, 1);
          FX.column(dim, e.location, 2.6, FX.scale(12, player), {
            color: w.color, size: 0.5, life: 0.6, gravity: 0.7,
          });
          if (i % 4 === 0) C.hurt(e, 4, player);
        }
        C.heal(player, 0.5);
      });
    },

    /** A grove springs up: moss underfoot, leaves boxing the enemies in. */
    skill2(player) {
      const w = WEAPONS.amuk_rimba;
      open(player, w, w.names.skill2, { size: 4.2, sound: "block.azalea_leaves.break" });
      const dim = player.dimension;
      const origin = { ...player.location };
      const dur = 12 * S;
      T.convertSurface(dim, origin, 10, {
        "minecraft:dirt": "minecraft:moss_block",
        "minecraft:coarse_dirt": "minecraft:moss_block",
        "minecraft:stone": "minecraft:moss_block",
        "minecraft:sand": "minecraft:grass_block",
        "minecraft:gravel": "minecraft:podzol",
      });
      C.effect(player, "regeneration", dur, 2, false);
      C.effect(player, "resistance", dur, 1, false);
      C.effect(player, "saturation", 2, 1, false);

      for (const e of C.targetsAround(player, origin, 10, { flat: true })) {
        const at = e.location;
        const plan = [];
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            for (let dy = 0; dy <= 2; dy++) {
              if (dx === 0 && dz === 0 && dy < 2) continue;
              plan.push({
                x: Math.floor(at.x) + dx, y: Math.floor(at.y) + dy, z: Math.floor(at.z) + dz,
                type: "minecraft:azalea_leaves",
              });
            }
          }
        }
        T.applyTemporary(dim, plan, dur);
        C.effect(e, "slowness", dur, 5);
        C.effect(e, "poison", dur, 1);
      }

      FX.overTime(Math.floor(dur / 6), 6, (i) => {
        FX.dome(dim, { ...origin, y: origin.y + 0.4 }, 10, FX.scale(55, player), {
          color: w.color, size: 0.7, life: 1.0, id: "gravesl:dust",
        });
        FX.spiral(dim, origin, 4, 6, 2, FX.scale(24, player), {
          color: [0.55, 1, 0.5], size: 0.5, life: 0.8, phase: i * 0.4, gravity: -0.2,
        });
      });
    },

    ultimate(player) {
      const w = WEAPONS.amuk_rimba;
      open(player, w, w.names.ultimate, { size: 6.5, sound: "mob.ravager.roar" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.shake(player, 0.7, 1.3);
      C.heal(player, 18);
      C.effect(player, "regeneration", 12 * S, 3, false);
      C.effect(player, "strength", 12 * S, 1, false);

      novaRings(player, w, {
        steps: 8,
        every: 3,
        radiusAt: (i) => 2 + i * 1.85,
        damageAt: (i) => Math.max(6, 22 - i * 2),
        onHit: (e) => {
          C.effect(e, "poison", 10 * S, 3);
          C.effect(e, "slowness", 8 * S, 4);
          C.knockAway(e, origin, 0.8, 0.9);
        },
      });
      // thorn spikes erupt in a spiral
      for (let i = 0; i < 24; i++) {
        system.runTimeout(() => {
          const at = V.onCircle(origin, 2 + (i / 24) * 12, (i / 24) * V.TAU * 3);
          FX.column(dim, at, 3.5, FX.scale(14, player), {
            color: w.color, size: 0.6, life: 0.6, gravity: 2.5,
          });
          for (const e of C.targetsAround(player, at, 2.4)) C.hurt(e, 7, player);
        }, i * 2);
      }
      T.convertSurface(dim, origin, 14, {
        "minecraft:dirt": "minecraft:moss_block",
        "minecraft:coarse_dirt": "minecraft:moss_block",
        "minecraft:sand": "minecraft:grass_block",
        "minecraft:stone": "minecraft:moss_block",
        "minecraft:netherrack": "minecraft:crimson_nylium",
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
    color: [0.75, 0.5, 1.0],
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
        FX.vanilla(player.dimension, "minecraft:portal_east", V.add(e.location, { x: 0, y: 1, z: 0 }));
      });
    },

    /** A hard blink: it will punch through a wall and drop you on the far side. */
    mobility(player) {
      const w = WEAPONS.lorong_kosmos;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`, { size: 3, sound: "mob.endermen.portal" });
      const dim = player.dimension;
      const from = { ...player.location };

      // walk outward and keep the last spot that can actually hold the player
      let best = null;
      for (let t = 1; t <= 12; t++) {
        const at = V.add(from, V.mul(dir, t));
        if (T.passable(dim, { x: at.x, y: at.y + 0.1, z: at.z }) &&
            T.passable(dim, { x: at.x, y: at.y + 1.7, z: at.z })) {
          best = at;
        }
      }
      if (!best) best = V.add(from, V.mul(dir, 1.5));

      FX.spiral(dim, from, 1.4, 2.6, 3, FX.scale(28, player), {
        color: w.color, size: 0.5, life: 0.5, gravity: 0.4,
      });
      FX.flash(dim, V.add(from, { x: 0, y: 1, z: 0 }), w.color, 3, 0.4);
      try {
        player.teleport(best, { dimension: dim, keepVelocity: false });
      } catch {
        /* blocked: stay put */
      }
      FX.flash(dim, V.add(best, { x: 0, y: 1, z: 0 }), w.color, 3.4, 0.5);
      FX.beam(dim, V.add(from, { x: 0, y: 1, z: 0 }), dir, V.dist(from, best), {
        color: w.color, size: 0.5, life: 0.5, speed: 0.2, step: 0.4,
      });
      FX.sound(dim, "mob.endermen.portal", best, 1, 1.1);
      for (const e of C.targetsAround(player, best, 4)) {
        C.hurt(e, 8, player);
        C.effect(e, "levitation", 20, 1);
      }
    },

    skill1(player) {
      const w = WEAPONS.lorong_kosmos;
      open(player, w, w.names.skill1, { size: 4, sound: "mob.enderdragon.growl" });
      const dim = player.dimension;
      const origin = { ...player.location };
      for (let i = 0; i < 12; i++) {
        system.runTimeout(() => {
          if (!player.isValid) return;
          const at = V.onCircle(origin, Math.random() * 12, Math.random() * V.TAU);
          const sky = { ...at, y: at.y + 16 };
          // the meteor falls
          FX.overTime(8, 1, (k) => {
            const p = V.add(sky, { x: 0, y: -k * 2, z: 0 });
            FX.burst(dim, p, FX.scale(9, player), {
              color: w.color, size: 0.6, life: 0.4, speed: 0.5, gravity: -1,
            });
            FX.p(dim, "gravesl:flash", p, { color: w.color, size: 1.6, life: 0.2 });
          });
          system.runTimeout(() => {
            FX.flash(dim, at, w.color, 5, 0.5);
            C.boom(dim, at, 2.6, player, { fire: false, blocks: false });
            FX.sound(dim, "random.explode", at, 1, 1.2);
            for (const e of C.targetsAround(player, at, 4.5)) {
              C.hurt(e, 13, player);
              C.knockAway(e, at, 0.9, 0.7);
              C.effect(e, "slowness", 3 * S, 1);
            }
            FX.shockRing(dim, { ...at, y: at.y + 0.2 }, 4, FX.scale(30, player), {
              color: w.color, size: 0.6, life: 0.5,
            });
          }, 9);
        }, i * 6);
      }
    },

    /** A black hole that drags everything in, then collapses. */
    skill2(player) {
      const w = WEAPONS.lorong_kosmos;
      open(player, w, w.names.skill2, { size: 3.2, sound: "mob.endermen.portal" });
      const dim = player.dimension;
      const view = player.getViewDirection();
      const core = V.add(player.location, { x: view.x * 6, y: 1.6 + view.y * 4, z: view.z * 6 });

      FX.overTime(30, 2, (i) => {
        const t = i / 30;
        FX.dome(dim, core, 1.2 + Math.sin(i * 0.4) * 0.3, FX.scale(16, player), {
          color: [0.35, 0.1, 0.6], size: 0.9, life: 0.35, id: "gravesl:dust",
        });
        FX.spiral(dim, V.add(core, { x: 0, y: -2, z: 0 }), 5 * (1 - t * 0.7), 4, 3, FX.scale(34, player), {
          color: w.color, size: 0.5, life: 0.35, phase: i * 0.8, gravity: 0.1,
        });
        for (const e of C.targetsAround(player, core, 12)) {
          C.pullToward(e, core, 0.9);
          if (i % 4 === 0) C.hurt(e, 2, player);
        }
      });

      system.runTimeout(() => {
        FX.flash(dim, core, [1, 1, 1], 9, 0.6);
        FX.sound(dim, "mob.enderdragon.death", core, 1, 1.4);
        C.boom(dim, core, 4.5, player, { fire: false, blocks: false });
        C.shake(player, 0.9, 0.8);
        for (const e of C.targetsAround(player, core, 9)) {
          C.hurt(e, 30, player);
          C.knockAway(e, core, 1.8, 1.1);
          C.effect(e, "levitation", 40, 2);
        }
        novaRings(player, w, {
          steps: 5, every: 2, radiusAt: (i) => 2 + i * 2.2, damageAt: () => 0,
        });
      }, 62);
    },

    ultimate(player) {
      const w = WEAPONS.lorong_kosmos;
      open(player, w, w.names.ultimate, { size: 8, sound: "mob.enderdragon.growl" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.shake(player, 1.0, 2.0);

      // everything is thrown skyward, then slammed back down
      for (const e of C.targetsAround(player, origin, 16, { flat: true })) {
        C.effect(e, "levitation", 30, 4);
        C.hurt(e, 10, player);
      }
      FX.overTime(30, 2, (i) => {
        FX.dome(dim, { ...origin, y: origin.y + 1 }, 4 + i * 0.4, FX.scale(50, player), {
          color: w.color, size: 0.7, life: 0.5, id: "gravesl:aura", gravity: 0.5,
        });
        FX.spiral(dim, origin, 14 - i * 0.3, 14, 4, FX.scale(50, player), {
          color: [0.5, 0.3, 0.9], size: 0.6, life: 0.5, phase: i * 0.7,
        });
      });

      system.runTimeout(() => {
        if (!player.isValid) return;
        FX.flash(dim, V.add(origin, { x: 0, y: 2, z: 0 }), [1, 1, 1], 12, 0.8);
        FX.sound(dim, "random.explode", origin, 1, 0.5);
        C.shake(player, 1.2, 1.2);
        novaRings(player, w, {
          steps: 9,
          every: 3,
          radiusAt: (i) => 2 + i * 1.9,
          damageAt: (i) => Math.max(9, 32 - i * 2.5),
          onHit: (e) => {
            C.knockAway(e, origin, 0.4, -0.6);
            C.effect(e, "slowness", 8 * S, 3);
            C.effect(e, "weakness", 8 * S, 2);
          },
        });
        for (let k = 0; k < 5; k++) {
          system.runTimeout(() => C.boom(dim, V.onCircle(origin, 4 + k * 2, k * 1.3), 3, player, {}), k * 4);
        }
      }, 62);
    },
  },

  /* ============================================================ 11. MURKA IBLIS */
  murka_iblis: {
    id: "murka_iblis",
    name: "Murka Iblis",
    colour: "5",
    lore: "Kapak Raja Iblis",
    damage: 13,
    color: [0.72, 0.35, 1.0],
    ground: "scorch",
    cooldowns: { mobility: 90, skill1: 250, skill2: 420, ultimate: 1000 },
    names: {
      mobility: "Terkaman Iblis",
      skill1: "Gerbang Neraka",
      skill2: "Perjanjian Iblis",
      ultimate: "Kiamat Iblis",
    },

    basic(player, target) {
      areaSwing(player, WEAPONS.murka_iblis, target, (e) => {
        C.effect(e, "wither", 3 * S, 1);
        C.ignite(e, 3);
        FX.vanilla(player.dimension, "minecraft:soul_particle", V.add(e.location, { x: 0, y: 1, z: 0 }));
      }, { radius: 4.0, factor: 0.5 });
    },

    mobility(player) {
      const w = WEAPONS.murka_iblis;
      const { dir, label } = dashDirection(player);
      open(player, w, `${w.names.mobility} §7[${label}]`, { size: 2.8, sound: "mob.blaze.hit" });
      const hit = dashHits(player, w, 8, (e) => {
        C.effect(e, "wither", 5 * S, 1);
        C.ignite(e, 4);
      });
      dash(player, dir, trail(player, w, (loc) => {
        hit(loc);
        FX.column(player.dimension, loc, 2.4, FX.scale(12, player), {
          color: w.color, size: 0.5, life: 0.5, gravity: 1,
        });
      }), { ticks: 10, speed: 1.25 });
    },

    skill1(player) {
      const w = WEAPONS.murka_iblis;
      open(player, w, w.names.skill1, { size: 4.4, sound: "mob.ghast.scream" });
      const dim = player.dimension;
      const origin = { ...player.location };
      // eight gates open in a ring and spew fire inward
      for (let k = 0; k < 8; k++) {
        const at = V.onCircle(origin, 10, (k / 8) * V.TAU);
        FX.overTime(24, 5, (i) => {
          FX.column(dim, at, 6, FX.scale(18, player), {
            color: w.color, size: 0.7, life: 0.7, gravity: 2, radius: 1.1,
          });
          FX.p(dim, "gravesl:rune", { ...at, y: at.y + 3 }, { color: w.color, size: 3, life: 0.9 });
          if (i % 3 === 0) {
            for (const e of C.targetsAround(player, at, 3.5)) {
              C.hurt(e, 6, player);
              C.ignite(e, 5);
              C.effect(e, "wither", 4 * S, 1);
            }
          }
        });
      }
      FX.overTime(24, 5, (i) => {
        FX.ring(dim, { ...origin, y: origin.y + 0.12 }, 10, FX.scale(70, player), {
          color: w.color, size: 0.9, life: 0.7, id: "gravesl:dust", phase: i * 0.3,
        });
        for (const e of C.targetsAround(player, origin, 10, { flat: true })) {
          C.ignite(e, 4);
          if (i % 4 === 0) C.hurt(e, 4, player);
        }
      });
      T.fieldOf(dim, origin, 10, "minecraft:netherrack", 12 * S, { skipRadius: 8.5 });
    },

    /** Trade two hearts for a brutal buff, and weaken everything nearby. */
    skill2(player) {
      const w = WEAPONS.murka_iblis;
      open(player, w, w.names.skill2, { size: 4, sound: "mob.wither.spawn" });
      const dim = player.dimension;
      const dur = 12 * S;
      const hp = C.getHealth(player);
      if (hp && hp.current > 5) C.hurt(player, 4, player); // the price of the pact
      C.effect(player, "strength", dur, 2, false);
      C.effect(player, "speed", dur, 1, false);
      C.effect(player, "fire_resistance", dur, 0, false);
      C.effect(player, "haste", dur, 1, false);
      C.effect(player, "absorption", dur, 1, false);
      HUD.say(player, `§5§l${w.names.skill2} §7— §c-2 heart §7untuk §fkekuatan iblis`);

      FX.overTime(Math.floor(dur / 5), 5, (i) => {
        if (!player.isValid) return;
        const origin = player.location;
        FX.spiral(dim, origin, 1.6, 3.2, 3, FX.scale(22, player), {
          color: w.color, size: 0.55, life: 0.5, phase: i * 0.7, gravity: 0.7,
        });
        FX.p(dim, "gravesl:rune", { ...origin, y: origin.y + 0.06 }, {
          color: w.color, size: 3.4, life: 0.6,
        });
        for (const e of C.targetsAround(player, origin, 10, { flat: true })) {
          C.effect(e, "weakness", 3 * S, 2);
          C.effect(e, "slowness", 2 * S, 1);
        }
      });
    },

    ultimate(player) {
      const w = WEAPONS.murka_iblis;
      open(player, w, w.names.ultimate, { size: 8, sound: "mob.wither.death" });
      const dim = player.dimension;
      const origin = { ...player.location };
      C.shake(player, 1.1, 1.8);
      C.effect(player, "fire_resistance", 20 * S, 0, false);

      FX.column(dim, origin, 26, FX.scale(70, player), {
        color: w.color, size: 1.2, life: 1.1, gravity: 5, radius: 2.4,
      });
      novaRings(player, w, {
        steps: 9,
        every: 3,
        radiusAt: (i) => 2 + i * 1.85,
        damageAt: (i) => Math.max(10, 34 - i * 2.6),
        onHit: (e) => {
          C.ignite(e, 12);
          C.effect(e, "wither", 10 * S, 2);
          C.effect(e, "weakness", 10 * S, 2);
          C.knockAway(e, origin, 1.4, 0.9);
        },
      });
      for (let k = 0; k < 8; k++) {
        system.runTimeout(() => {
          const at = V.onCircle(origin, 3 + k * 1.5, k * 1.1);
          C.boom(dim, at, 3, player, { fire: true, blocks: false });
          FX.column(dim, at, 7, FX.scale(22, player), {
            color: w.color, size: 0.8, life: 0.7, gravity: 3,
          });
        }, k * 4);
      }
      T.scorchEarth(dim, origin, 15);
      T.fieldOf(dim, origin, 6, "minecraft:fire", 8 * S, { skipRadius: 1.5 });
      T.convertSurface(dim, origin, 15, {
        "minecraft:grass_block": "minecraft:netherrack",
        "minecraft:dirt": "minecraft:netherrack",
        "minecraft:coarse_dirt": "minecraft:netherrack",
        "minecraft:stone": "minecraft:basalt",
        "minecraft:sand": "minecraft:soul_sand",
      });
    },
  },
};

/** Fill in cooldown defaults so the HUD can always divide by a real number. */
for (const w of Object.values(WEAPONS)) {
  w.cooldowns = { ...CONFIG.cooldowns, ...(w.cooldowns ?? {}) };
}

export const WEAPON_IDS = Object.keys(WEAPONS);

/**
 * Idle glow while a legendary weapon is held: motes trail off the blade and a faint decal
 * follows the wielder.  Called from the main loop, and scaled by the player's FX level so a
 * weak device can turn it right down.
 */
export function passiveAura(player, weapon, tick) {
  const dim = player.dimension;
  const at = player.location;
  const phase = (tick / 14) % V.TAU;
  FX.ring(dim, { ...at, y: at.y + 1.15 }, 0.62, FX.scale(4, player), {
    color: weapon.color,
    size: 0.24,
    life: 0.5,
    id: "gravesl:aura",
    phase,
    gravity: 0.35,
  });
  if (tick % 12 === 0) {
    FX.scorch(dim, { ...at, y: at.y + 0.04 }, weapon.color, 1.0, 0.9);
  }
}

export function weaponFor(itemTypeId) {
  if (!itemTypeId || !itemTypeId.startsWith("gravesl:")) return null;
  return WEAPONS[itemTypeId.slice("gravesl:".length)] ?? null;
}
