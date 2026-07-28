/**
 * Temporary terrain edits.
 *
 * Skills like Neraka (lava field + glass cage) rewrite hundreds of blocks, so every edit goes
 * through `applyTemporary`, which
 *   1. snapshots the original permutation of each block,
 *   2. writes the new blocks a few hundred per tick instead of all at once,
 *   3. puts everything back when the timer runs out.
 *
 * Blocks that hold items, and blocks a player can never replace, are skipped outright.
 */

import { BlockPermutation, system } from "@minecraft/server";
import { CONFIG } from "../config.js";

/** Never touch these - they either hold player items or are world structure. */
const PROTECTED = new Set([
  "minecraft:bedrock",
  "minecraft:barrier",
  "minecraft:command_block",
  "minecraft:chain_command_block",
  "minecraft:repeating_command_block",
  "minecraft:structure_block",
  "minecraft:jigsaw",
  "minecraft:end_portal",
  "minecraft:end_portal_frame",
  "minecraft:end_gateway",
  "minecraft:portal",
  "minecraft:chest",
  "minecraft:trapped_chest",
  "minecraft:ender_chest",
  "minecraft:barrel",
  "minecraft:shulker_box",
  "minecraft:undyed_shulker_box",
  "minecraft:furnace",
  "minecraft:lit_furnace",
  "minecraft:blast_furnace",
  "minecraft:lit_blast_furnace",
  "minecraft:smoker",
  "minecraft:lit_smoker",
  "minecraft:hopper",
  "minecraft:dispenser",
  "minecraft:dropper",
  "minecraft:brewing_stand",
  "minecraft:beacon",
  "minecraft:conduit",
  "minecraft:enchanting_table",
  "minecraft:crafter",
  "minecraft:decorated_pot",
  "minecraft:lectern",
  "minecraft:jukebox",
  "minecraft:campfire",
  "minecraft:soul_campfire",
  "minecraft:spawner",
  "minecraft:mob_spawner",
  "minecraft:trial_spawner",
  "minecraft:vault",
  "minecraft:sculk_shrieker",
  "minecraft:reinforced_deepslate",
]);

function isProtected(block) {
  if (!block) return true;
  const id = block.typeId;
  if (PROTECTED.has(id)) return true;
  // catch every sign, bed, banner and shulker colour variant without listing them all
  return (
    id.includes("sign") ||
    id.includes("shulker_box") ||
    id.includes("_bed") ||
    id.includes("banner") ||
    id.includes("command_block")
  );
}

/**
 * @param {Dimension} dimension
 * @param {Array<{x:number,y:number,z:number,type:string}>} plan
 * @param {number} durationTicks how long before the original blocks return; 0 = permanent
 */
export function applyTemporary(dimension, plan, durationTicks) {
  const capped = plan.slice(0, CONFIG.terrain.hardBlockLimit);
  const saved = [];
  let index = 0;

  const writeChunk = () => {
    let budget = CONFIG.terrain.maxBlocksPerTick;
    while (index < capped.length && budget-- > 0) {
      const step = capped[index++];
      let block;
      try {
        block = dimension.getBlock(step);
      } catch {
        continue; // unloaded
      }
      if (isProtected(block)) continue;
      try {
        saved.push({ x: step.x, y: step.y, z: step.z, permutation: block.permutation });
        block.setPermutation(BlockPermutation.resolve(step.type));
      } catch {
        saved.pop();
      }
    }
    if (index < capped.length) system.runTimeout(writeChunk, 1);
    else if (durationTicks > 0) system.runTimeout(() => restore(dimension, saved), durationTicks);
  };
  writeChunk();
  return saved;
}

function restore(dimension, saved) {
  let index = 0;
  const step = () => {
    let budget = CONFIG.terrain.maxBlocksPerTick;
    while (index < saved.length && budget-- > 0) {
      const entry = saved[index++];
      try {
        dimension.getBlock(entry).setPermutation(entry.permutation);
      } catch {
        /* chunk unloaded, or the block was replaced by something else meanwhile */
      }
    }
    if (index < saved.length) system.runTimeout(step, 1);
  };
  step();
}

/**
 * Highest non-air block at (x, z) within `span` blocks of `fromY`.
 * Returns the y of the block itself, or null when nothing is found.
 */
export function surfaceY(dimension, x, z, fromY, span = 8) {
  const top = Math.floor(fromY + span);
  const bottom = Math.floor(fromY - span);
  for (let y = top; y >= bottom; y--) {
    try {
      const b = dimension.getBlock({ x, y, z });
      if (!b) continue;
      if (!b.isAir && !b.isLiquid) return y;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Walks the disc of radius `radius` around `center` and calls
 * `fn(x, surfaceY, z, distance)` for each column that has a surface.
 */
export function forEachSurface(dimension, center, radius, fn) {
  const cx = Math.floor(center.x);
  const cz = Math.floor(center.z);
  const r = Math.ceil(radius);
  for (let dx = -r; dx <= r; dx++) {
    for (let dz = -r; dz <= r; dz++) {
      const d = Math.hypot(dx, dz);
      if (d > radius) continue;
      const x = cx + dx;
      const z = cz + dz;
      const y = surfaceY(dimension, x, z, center.y);
      if (y === null) continue;
      fn(x, y, z, d);
    }
  }
}

/**
 * Turns the surface of a disc into `type` for a while.  Used by Neraka (lava), Sangkar Es
 * (ice), Rawa Beracun (mud) and friends.
 */
export function fieldOf(dimension, center, radius, type, durationTicks, { skipRadius = 0 } = {}) {
  const plan = [];
  forEachSurface(dimension, center, radius, (x, y, z, d) => {
    if (d < skipRadius) return;
    plan.push({ x, y, z, type });
  });
  return applyTemporary(dimension, plan, durationTicks);
}

/**
 * A hollow box around the caster so they survive their own lava field.
 * 3 wide, 4 tall, centred on the player's feet.
 */
export function cageAround(player, type, durationTicks) {
  const dim = player.dimension;
  const bx = Math.floor(player.location.x);
  const by = Math.floor(player.location.y);
  const bz = Math.floor(player.location.z);
  const plan = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dy = -1; dy <= 3; dy++) {
        const shell =
          dx === -1 || dx === 1 || dz === -1 || dz === 1 || dy === -1 || dy === 3;
        if (!shell) continue;
        plan.push({ x: bx + dx, y: by + dy, z: bz + dz, type });
      }
    }
  }
  // hollow the inside out first so the player is never suffocated by their own cage
  const inside = [];
  for (let dy = 0; dy <= 2; dy++) inside.push({ x: bx, y: by + dy, z: bz, type: "minecraft:air" });
  return applyTemporary(dim, inside.concat(plan), durationTicks);
}

/**
 * The "scorched earth" pass: this is what makes flame skills leave dry, cracked ground.
 * Permanent by design - grass burns away, water boils off, snow and ice melt.
 */
const DRY_MAP = new Map([
  ["minecraft:grass_block", "minecraft:dirt"],
  ["minecraft:grass", "minecraft:dirt"],
  ["minecraft:podzol", "minecraft:dirt"],
  ["minecraft:mycelium", "minecraft:dirt"],
  ["minecraft:moss_block", "minecraft:dirt"],
  ["minecraft:dirt_with_roots", "minecraft:dirt"],
  ["minecraft:rooted_dirt", "minecraft:dirt"],
  ["minecraft:dirt", "minecraft:coarse_dirt"],
  ["minecraft:farmland", "minecraft:coarse_dirt"],
  ["minecraft:mud", "minecraft:coarse_dirt"],
  ["minecraft:clay", "minecraft:coarse_dirt"],
  ["minecraft:snow", "minecraft:air"],
  ["minecraft:snow_layer", "minecraft:air"],
  ["minecraft:powder_snow", "minecraft:air"],
  ["minecraft:ice", "minecraft:air"],
  ["minecraft:packed_ice", "minecraft:water"],
  ["minecraft:blue_ice", "minecraft:water"],
  ["minecraft:water", "minecraft:air"],
  ["minecraft:flowing_water", "minecraft:air"],
  ["minecraft:tallgrass", "minecraft:air"],
  ["minecraft:short_grass", "minecraft:air"],
  ["minecraft:double_plant", "minecraft:air"],
  ["minecraft:fern", "minecraft:air"],
  ["minecraft:large_fern", "minecraft:air"],
  ["minecraft:seagrass", "minecraft:air"],
  ["minecraft:lily_pad", "minecraft:air"],
  ["minecraft:waterlily", "minecraft:air"],
]);

export function scorchEarth(dimension, center, radius) {
  const plan = [];
  forEachSurface(dimension, center, radius, (x, y, z) => {
    let block;
    try {
      block = dimension.getBlock({ x, y, z });
    } catch {
      return;
    }
    const to = block && DRY_MAP.get(block.typeId);
    if (to) plan.push({ x, y, z, type: to });
  });
  applyTemporary(dimension, plan, 0);
  return plan.length;
}

/** Generic surface conversion table pass, for the ice / nature / sand equivalents. */
export function convertSurface(dimension, center, radius, map) {
  const plan = [];
  forEachSurface(dimension, center, radius, (x, y, z) => {
    let block;
    try {
      block = dimension.getBlock({ x, y, z });
    } catch {
      return;
    }
    if (!block) return;
    const to = map[block.typeId] ?? map["*"];
    if (to) plan.push({ x, y, z, type: to });
  });
  applyTemporary(dimension, plan, 0);
  return plan.length;
}

/** True when the block at `loc` will not stop a dashing player. */
export function passable(dimension, loc) {
  try {
    const b = dimension.getBlock(loc);
    if (!b) return false;
    return b.isAir || b.isLiquid;
  } catch {
    return false;
  }
}
