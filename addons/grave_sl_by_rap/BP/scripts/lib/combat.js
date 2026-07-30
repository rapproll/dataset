/** Targeting, damage and status effect helpers shared by every skill. */

import { EntityDamageCause } from "@minecraft/server";
import { IGNORED_TYPES } from "../config.js";
import * as V from "./vec.js";

/**
 * Everything hittable around `origin`, caster excluded.
 * @param {object} opts includePlayers - defaults to true; flat - use horizontal distance
 */
export function targetsAround(caster, origin, radius, opts = {}) {
  const includePlayers = opts.includePlayers !== false;
  let list;
  try {
    list = caster.dimension.getEntities({
      location: origin,
      maxDistance: radius + 2,
      excludeTypes: IGNORED_TYPES,
    });
  } catch {
    return [];
  }
  const out = [];
  for (const e of list) {
    if (!e || !e.isValid) continue;
    if (e.id === caster.id) continue;
    if (!includePlayers && e.typeId === "minecraft:player") continue;
    const d = opts.flat ? V.dist2d(e.location, origin) : V.dist(e.location, origin);
    if (d <= radius) out.push(e);
  }
  return out;
}

/** Hostile-ish filter: used by the buff/heal skills so pets and villagers are spared. */
const FRIENDLY = new Set([
  "minecraft:villager_v2",
  "minecraft:villager",
  "minecraft:wandering_trader",
  "minecraft:iron_golem",
  "minecraft:snow_golem",
  "minecraft:cat",
  "minecraft:wolf",
  "minecraft:horse",
  "minecraft:donkey",
  "minecraft:mule",
  "minecraft:llama",
  "minecraft:cow",
  "minecraft:sheep",
  "minecraft:pig",
  "minecraft:chicken",
  "minecraft:rabbit",
  "minecraft:allay",
  "minecraft:axolotl",
  "minecraft:parrot",
  "minecraft:fox",
  "minecraft:bee",
  "minecraft:armadillo",
  "minecraft:sniffer",
  "minecraft:camel",
  "minecraft:frog",
  "minecraft:goat",
  "minecraft:mooshroom",
  "minecraft:ocelot",
  "minecraft:panda",
  "minecraft:polar_bear",
  "minecraft:strider",
  "minecraft:turtle",
]);

export function isFriendly(entity) {
  return FRIENDLY.has(entity.typeId);
}

const UNDEAD = new Set([
  "minecraft:zombie",
  "minecraft:husk",
  "minecraft:drowned",
  "minecraft:skeleton",
  "minecraft:stray",
  "minecraft:wither_skeleton",
  "minecraft:zombie_villager_v2",
  "minecraft:zombie_villager",
  "minecraft:zombie_pigman",
  "minecraft:zoglin",
  "minecraft:phantom",
  "minecraft:wither",
  "minecraft:skeleton_horse",
  "minecraft:zombie_horse",
  "minecraft:bogged",
]);

export function isUndead(entity) {
  return UNDEAD.has(entity.typeId);
}

/** Deals damage credited to the caster so kills, loot and aggro behave normally. */
export function hurt(entity, amount, caster, cause = EntityDamageCause.entityAttack) {
  if (amount <= 0) return false;
  try {
    entity.applyDamage(amount, { cause, damagingEntity: caster });
    return true;
  } catch {
    return false;
  }
}

export function effect(entity, type, ticks, amplifier = 0, showParticles = true) {
  try {
    entity.addEffect(type, Math.max(1, Math.round(ticks)), { amplifier, showParticles });
    return true;
  } catch {
    return false;
  }
}

export function ignite(entity, seconds) {
  try {
    entity.setOnFire(Math.max(1, Math.round(seconds)), true);
  } catch {
    /* fire immune or invalid */
  }
}

/** Pushes an entity away from `origin`. Works for players and mobs across API revisions. */
export function knockAway(entity, origin, horizontal, vertical) {
  const d = V.norm({ x: entity.location.x - origin.x, y: 0, z: entity.location.z - origin.z });
  const dir = V.len(d) < 1e-6 ? { x: 0, y: 0, z: 1 } : d;
  try {
    entity.applyKnockback({ x: dir.x * horizontal, z: dir.z * horizontal }, vertical);
    return;
  } catch {
    /* older signature below */
  }
  try {
    entity.applyKnockback(dir.x, dir.z, horizontal, vertical);
  } catch {
    /* immovable entity */
  }
}

/** Pulls an entity toward `origin`. */
export function pullToward(entity, origin, strength) {
  const d = V.norm({ x: origin.x - entity.location.x, y: 0, z: origin.z - entity.location.z });
  try {
    entity.applyKnockback({ x: d.x * strength, z: d.z * strength }, 0.12);
    return;
  } catch {
    /* older signature below */
  }
  try {
    entity.applyKnockback(d.x, d.z, strength, 0.12);
  } catch {
    /* immovable entity */
  }
}

export function getHealth(entity) {
  try {
    const hp = entity.getComponent("minecraft:health");
    return hp ? { current: hp.currentValue, max: hp.effectiveMax } : null;
  } catch {
    return null;
  }
}

/** Heals without ever exceeding the entity's maximum. */
export function heal(entity, amount) {
  const hp = getHealth(entity);
  if (!hp) return;
  try {
    entity.getComponent("minecraft:health").setCurrentValue(
      Math.min(hp.max, hp.current + amount)
    );
  } catch {
    /* invalid entity */
  }
}

export function strikeLightning(dimension, location) {
  try {
    dimension.spawnEntity("minecraft:lightning_bolt", {
      x: Math.floor(location.x) + 0.5,
      y: location.y,
      z: Math.floor(location.z) + 0.5,
    });
    return true;
  } catch {
    return false;
  }
}

/** Cosmetic explosion: never breaks blocks, never starts fires unless asked. */
export function boom(dimension, location, radius, caster, { fire = false, blocks = false } = {}) {
  try {
    dimension.createExplosion(location, radius, {
      breaksBlocks: blocks,
      causesFire: fire,
      source: caster,
    });
  } catch {
    /* explosions are blocked in some worlds */
  }
}

export function shake(player, intensity = 0.28, seconds = 0.45) {
  try {
    player.runCommand(
      `camerashake add @s ${intensity.toFixed(2)} ${seconds.toFixed(2)} positional`
    );
  } catch {
    /* camerashake unavailable */
  }
}
