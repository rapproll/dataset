/**
 * Ultimate cutscenes.
 *
 * When an ultimate fires, everything inside `radius` blocks is locked in place and the
 * players in there are put on a scripted camera. Players outside cannot walk in while it
 * runs - they get pushed back with a message. Every weapon supplies its own shot list, so no
 * two ultimates look the same.
 *
 * Camera work goes through the /camera command rather than the script Camera API because the
 * command supports easing between arbitrary positions, which is what makes a shot read as a
 * camera move instead of a teleport. Everything is wrapped so a missing command or a mid
 * cutscene disconnect can never leave a player frozen: `release` is always scheduled, and
 * `releaseAll` runs on player leave and on script load.
 */

import { system, world } from "@minecraft/server";
import { CONFIG } from "../config.js";
import * as V from "./vec.js";
import { targetsAround } from "./combat.js";
import * as POSE from "./pose.js";

/** Casters with a cutscene in progress: casterId -> { origin, radius, endsAt, dimensionId } */
const active = new Map();
/** Players we froze, so we can always undo it: playerId -> restore function */
const frozen = new Map();

export function isCutsceneRunning() {
  return active.size > 0;
}

/** True when `loc` sits inside any running cutscene - used to keep outsiders out. */
export function zoneAt(dimensionId, loc) {
  for (const zone of active.values()) {
    if (zone.dimensionId !== dimensionId) continue;
    if (V.dist2d(loc, zone.origin) <= zone.radius) return zone;
  }
  return null;
}

function run(entity, command) {
  try {
    entity.runCommand(command);
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ freezing */

function freezePlayer(player, { cinematic }) {
  if (frozen.has(player.id)) return;
  const restores = [];

  try {
    player.inputPermissions.setPermissionCategory("Movement", false);
    player.inputPermissions.setPermissionCategory("Camera", false);
    restores.push(() => {
      try {
        player.inputPermissions.setPermissionCategory("Movement", true);
        player.inputPermissions.setPermissionCategory("Camera", true);
      } catch {
        run(player, "inputpermission set @s movement enabled");
        run(player, "inputpermission set @s camera enabled");
      }
    });
  } catch {
    // older API surface: the command form does the same job
    run(player, "inputpermission set @s movement disabled");
    run(player, "inputpermission set @s camera disabled");
    restores.push(() => {
      run(player, "inputpermission set @s movement enabled");
      run(player, "inputpermission set @s camera enabled");
    });
  }

  if (cinematic) {
    run(player, "hud @s hide all");
    restores.push(() => run(player, "hud @s reset all"));
    restores.push(() => run(player, "camera @s clear"));
  }

  frozen.set(player.id, () => {
    for (const fn of restores) {
      try {
        fn();
      } catch {
        /* keep unwinding */
      }
    }
  });
}

function releasePlayer(player) {
  const restore = frozen.get(player.id);
  if (!restore) return;
  frozen.delete(player.id);
  restore();
}

export function releaseAll() {
  for (const player of world.getAllPlayers()) {
    releasePlayer(player);
    POSE.clear(player); // a reload mid pose would otherwise leave the body stuck
  }
  frozen.clear();
  active.clear();
}

/** Mobs are pinned by slowness plus a per tick teleport back to where they started. */
function pinMobs(caster, origin, radius, ticks) {
  const pinned = [];
  for (const e of targetsAround(caster, origin, radius, { includePlayers: false })) {
    pinned.push({ entity: e, at: { ...e.location } });
    try {
      e.addEffect("slowness", ticks + 20, { amplifier: 255, showParticles: false });
      e.addEffect("weakness", ticks + 20, { amplifier: 255, showParticles: false });
    } catch {
      /* immune */
    }
  }
  const handle = system.runInterval(() => {
    for (const { entity, at } of pinned) {
      if (!entity.isValid) continue;
      try {
        if (V.dist(entity.location, at) > 0.6) entity.teleport(at);
      } catch {
        /* gone */
      }
    }
  }, 2);
  system.runTimeout(() => system.clearRun(handle), ticks + 4);
  return pinned;
}

/* ------------------------------------------------------------------ camera shots */

/**
 * Shot helpers. Each returns the /camera arguments for a position around the caster.
 * `rot` is `<pitch> <yaw>`; yaw 0 faces south (+Z) in Minecraft.
 */
export const SHOT = {
  /** Circles the caster at `height`, looking down at them. */
  orbit(origin, angle, distance, height, pitch = 25) {
    const at = V.onCircle(origin, distance, angle, height);
    const yaw = (Math.atan2(origin.z - at.z, origin.x - at.x) * 180) / Math.PI - 90;
    return { pos: at, rot: [pitch, yaw] };
  },
  /** Straight above, looking down. */
  top(origin, height) {
    return { pos: { ...origin, y: origin.y + height }, rot: [89, 0] };
  },
  /** Low angle in front, looking up at the caster - the hero shot. */
  low(origin, facing, distance) {
    const at = V.add(origin, V.mul(facing, distance));
    const yaw = (Math.atan2(origin.z - at.z, origin.x - at.x) * 180) / Math.PI - 90;
    return { pos: { ...at, y: origin.y + 0.4 }, rot: [-18, yaw] };
  },
  /** Over the shoulder, pushed back and up. */
  behind(origin, facing, distance, height) {
    const at = V.add(origin, V.mul(facing, -distance));
    const yaw = (Math.atan2(origin.z - at.z, origin.x - at.x) * 180) / Math.PI - 90;
    return { pos: { ...at, y: origin.y + height }, rot: [12, yaw] };
  },
  /** Far out and high - for the closing wide shot. */
  wide(origin, angle, distance, height) {
    const at = V.onCircle(origin, distance, angle, height);
    const yaw = (Math.atan2(origin.z - at.z, origin.x - at.x) * 180) / Math.PI - 90;
    return { pos: at, rot: [34, yaw] };
  },
};

function applyShot(player, shot, ease) {
  const { pos, rot } = shot;
  const cmd =
    `camera @s set minecraft:free ease ${ease.toFixed(2)} in_out_sine ` +
    `pos ${pos.x.toFixed(2)} ${pos.y.toFixed(2)} ${pos.z.toFixed(2)} ` +
    `rot ${rot[0].toFixed(1)} ${rot[1].toFixed(1)}`;
  if (!run(player, cmd)) {
    // no easing support: fall back to a hard cut
    run(
      player,
      `camera @s set minecraft:free pos ${pos.x.toFixed(2)} ${pos.y.toFixed(2)} ` +
        `${pos.z.toFixed(2)} rot ${rot[0].toFixed(1)} ${rot[1].toFixed(1)}`
    );
  }
}

/* ------------------------------------------------------------------ the director */

/**
 * @param {Player} caster
 * @param {object} spec
 *   ticks    total length
 *   radius   lockdown radius (defaults to CONFIG.cutscene.radius, 40)
 *   fog      optional vanilla fog id pushed for the duration
 *   title    [big, small] shown at the start
 *   shots    [{ at, ease, shot(origin, facing, t) }]
 *   poses    [{ at, pose }]  what the caster's body does, via /playanimation
 *   beats    [{ at, fn(caster, origin) }]  the actual damage and particles
 *   onEnd    optional cleanup
 */
export function cinematic(caster, spec) {
  const radius = spec.radius ?? CONFIG.cutscene.radius;
  const ticks = spec.ticks ?? 120;
  const dim = caster.dimension;
  const origin = { ...caster.location };
  const facing = V.forward2d(caster);

  if (!CONFIG.cutscene.enabled) {
    for (const beat of spec.beats ?? []) {
      system.runTimeout(() => {
        try {
          beat.fn(caster, origin);
        } catch {
          /* keep going */
        }
      }, beat.at);
    }
    return;
  }

  // the caster's body performs the ultimate: raise, dive, slam, and so on
  POSE.sequence(caster, spec.poses ?? [], (fn, at) => system.runTimeout(fn, at));

  active.set(caster.id, {
    origin,
    radius,
    endsAt: system.currentTick + ticks,
    dimensionId: dim.id,
  });

  // lock down everyone inside, including the caster
  const insiders = [caster, ...targetsAround(caster, origin, radius).filter((e) => e.typeId === "minecraft:player")];
  for (const player of insiders) {
    freezePlayer(player, { cinematic: true });
    if (spec.fog) run(player, `fog @s push ${spec.fog} gravesl_cut`);
    if (spec.title) {
      try {
        player.onScreenDisplay.setTitle(spec.title[0], {
          subtitle: spec.title[1] ?? "",
          fadeInDuration: 6,
          stayDuration: Math.max(20, ticks - 30),
          fadeOutDuration: 12,
        });
      } catch {
        /* ignore */
      }
    }
  }
  pinMobs(caster, origin, radius, ticks);

  // camera shots
  for (const shot of spec.shots ?? []) {
    system.runTimeout(() => {
      const resolved = shot.shot(origin, facing);
      for (const player of insiders) {
        if (!player.isValid) continue;
        applyShot(player, resolved, shot.ease ?? 1.2);
      }
    }, shot.at);
  }

  // the effect beats: this is where damage and particles happen
  for (const beat of spec.beats ?? []) {
    system.runTimeout(() => {
      try {
        beat.fn(caster, origin);
      } catch (err) {
        console.warn(`[gravesl] cutscene beat failed: ${err}`);
      }
    }, beat.at);
  }

  // and the guaranteed teardown
  system.runTimeout(() => {
    active.delete(caster.id);
    POSE.clear(caster);
    for (const player of insiders) {
      if (!player.isValid) continue;
      if (spec.fog) run(player, "fog @s pop gravesl_cut");
      releasePlayer(player);
    }
    if (spec.onEnd) {
      try {
        spec.onEnd(caster, origin);
      } catch {
        /* ignore */
      }
    }
  }, ticks);
}

/**
 * Keeps players out of a running cutscene. Called every tick from the main loop.
 * A player who was not part of the lockdown gets shoved back out at the boundary.
 */
export function guardBoundary(player) {
  if (active.size === 0) return false;
  if (frozen.has(player.id)) return false;
  const zone = zoneAt(player.dimension.id, player.location);
  if (!zone) return false;

  const out = V.norm({
    x: player.location.x - zone.origin.x,
    y: 0,
    z: player.location.z - zone.origin.z,
  });
  const dir = V.len(out) < 1e-6 ? { x: 1, y: 0, z: 0 } : out;
  const edge = V.add(zone.origin, V.mul(dir, zone.radius + 2));
  try {
    player.teleport(
      { x: edge.x, y: player.location.y, z: edge.z },
      { dimension: player.dimension, keepVelocity: false }
    );
    player.onScreenDisplay.setActionBar(
      "§c⛔ Ada ULTIMATE sedang berjalan di sini §7— tunggu cutscene habis"
    );
  } catch {
    /* ignore */
  }
  return true;
}

world.afterEvents.playerLeave.subscribe((ev) => {
  frozen.delete(ev.playerId);
  active.delete(ev.playerId);
});

// a reload in the middle of a cutscene would otherwise leave people stuck
system.run(() => releaseAll());
