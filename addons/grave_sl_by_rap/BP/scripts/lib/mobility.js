/**
 * Directional dash used by every weapon's mobility skill.
 *
 * The dash is driven by short teleports rather than knockback: that keeps it identical in all
 * six directions (forward, back, up, down and both sides) and stops walls from launching the
 * player through them.
 */

import { ButtonState, InputButton, system } from "@minecraft/server";
import { CONFIG } from "../config.js";
import * as V from "./vec.js";
import { passable } from "./terrain.js";
import { effect } from "./combat.js";

/**
 * Works out where the player wants to go.
 * Looking far up or down wins; otherwise the movement keys pick forward / back / strafe;
 * with no input at all it dashes along the view.
 *
 * @returns {{dir: {x,y,z}, label: string}}
 */
export function dashDirection(player) {
  const view = player.getViewDirection();
  const flat = V.forward2d(player);
  let pitch = 0;
  try {
    pitch = player.getRotation().x; // negative looks up in Bedrock
  } catch {
    /* keep 0 */
  }

  if (pitch <= -45) {
    return { dir: V.norm({ x: flat.x * 0.35, y: 1, z: flat.z * 0.35 }), label: "ATAS" };
  }
  if (pitch >= 45) {
    return { dir: V.norm({ x: flat.x * 0.35, y: -1, z: flat.z * 0.35 }), label: "BAWAH" };
  }

  let move = null;
  try {
    move = player.inputInfo.getMovementVector(); // x = strafe, y = forward
  } catch {
    /* older client / no input info: fall through to the view direction */
  }

  if (move) {
    if (move.y < -0.35) {
      return { dir: V.mul(flat, -1), label: "BELAKANG" };
    }
    if (Math.abs(move.x) > 0.55 && Math.abs(move.y) < 0.35) {
      const side = V.right2d(flat);
      return { dir: V.mul(side, Math.sign(move.x)), label: move.x > 0 ? "KANAN" : "KIRI" };
    }
  }

  return { dir: V.norm({ x: view.x, y: Math.max(-0.25, Math.min(0.3, view.y)), z: view.z }), label: "DEPAN" };
}

/**
 * @param {Player} player
 * @param {{x,y,z}} dir unit vector
 * @param {(loc, step) => void} onStep called each tick with the player's new position
 * @param {{ticks?:number, speed?:number}} opts
 */
export function dash(player, dir, onStep, opts = {}) {
  const ticks = opts.ticks ?? CONFIG.dash.ticks;
  const speed = opts.speed ?? CONFIG.dash.speedPerTick;
  const dim = player.dimension;
  let step = 0;

  // an upward dash always ends in a fall, so soften the landing
  if (dir.y > 0.4) effect(player, "slow_falling", 90, 0, false);

  const handle = system.runInterval(() => {
    if (!player.isValid || step >= ticks) {
      system.clearRun(handle);
      return;
    }
    const from = player.location;
    const next = V.add(from, V.mul(dir, speed));
    // feet and head both have to be clear, otherwise stop against the wall
    const feetClear = passable(dim, { x: next.x, y: next.y + 0.1, z: next.z });
    const headClear = passable(dim, { x: next.x, y: next.y + 1.6, z: next.z });
    if (!feetClear || !headClear) {
      system.clearRun(handle);
      return;
    }
    try {
      player.teleport(next, { dimension: dim, keepVelocity: false });
    } catch {
      system.clearRun(handle);
      return;
    }
    if (onStep) {
      try {
        onStep(player.location, step);
      } catch {
        /* effects must never break the dash */
      }
    }
    step++;
  }, 1);
}

/**
 * Detects the two mobility triggers.
 *
 *   sneak + jump    the universal trigger (hold shift, then jump)
 *   double sneak    two quick taps of shift - Wardenlier's trigger
 *
 * Called once per tick per player with that player's persistent state bag.
 */
export function readMobilityInput(player, state) {
  const sneaking = player.isSneaking === true;
  const tick = system.currentTick;

  let jumpPressed = false;
  try {
    // Bedrock 1.21.70+ exposes real button state; fall back to a velocity test below.
    jumpPressed = player.inputInfo.getButtonState(InputButton.Jump) === ButtonState.Pressed;
  } catch {
    const vy = player.getVelocity().y;
    jumpPressed = state.wasOnGround === true && vy > 0.08;
  }

  const result = { sneakJump: false, doubleSneak: false, jumpPressed };

  if (sneaking && jumpPressed && !state.jumpLatch) {
    result.sneakJump = true;
    state.jumpLatch = true;
  }
  if (!jumpPressed) state.jumpLatch = false;

  // rising edge of sneak
  if (sneaking && !state.wasSneaking) {
    if (state.lastSneakTick && tick - state.lastSneakTick <= CONFIG.dash.doubleSneakWindow) {
      result.doubleSneak = true;
      state.lastSneakTick = 0;
    } else {
      state.lastSneakTick = tick;
    }
  }

  state.wasSneaking = sneaking;
  state.wasOnGround = player.isOnGround === true;
  return result;
}
