/**
 * Player body animation during cutscenes.
 *
 * Bedrock has no script API for animating a player, but `/playanimation` does exactly that:
 * it sends an animation request straight to the client, and the client resolves the name
 * against the animations loaded from the resource pack. Our poses live in
 * RP/animations/gravesl_player.animation.json and drive the vanilla player bones
 * (body, head, leftarm, rightarm, leftleg, rightleg).
 *
 * Syntax:
 *   /playanimation <target> <animation> [next_state] [blend_out] [stop_expression] [controller]
 *
 * A stop expression of "0" never fires, so the pose holds until we replace it. Clearing works
 * by overwriting the same controller with a do-nothing animation whose stop expression is "1",
 * which immediately transitions to the non-existent state `none` and hands the body back to
 * vanilla. Animation controllers cannot be deleted, only overwritten - hence the fixed
 * controller name.
 */

const CONTROLLER = "gravesl_pose";
const NEUTRAL = "animation.player.attack.positions"; // exists, animates nothing useful

export const POSE = {
  raise: "animation.gravesl.pose.raise", // both arms overhead
  dive: "animation.gravesl.pose.dive", // pitched forward, arms swept back
  slam: "animation.gravesl.pose.slam", // arms hammer down
  channel: "animation.gravesl.pose.channel", // arms forward, casting
  roar: "animation.gravesl.pose.roar", // arms wide, head back
  reap: "animation.gravesl.pose.reap", // big scythe sweep
  point: "animation.gravesl.pose.point", // one arm thrust forward
  cross: "animation.gravesl.pose.cross", // arms crossed, guarding
  float: "animation.gravesl.pose.float", // hovering, arms out
  kneel: "animation.gravesl.pose.kneel", // down on one knee
  spin: "animation.gravesl.pose.spin", // whole body spinning
  grip: "animation.gravesl.pose.grip", // weapon hauled back over the shoulder
};

function run(entity, command) {
  try {
    entity.runCommand(command);
    return true;
  } catch {
    return false;
  }
}

/**
 * Holds `pose` on the player until `clear` or another `play` replaces it.
 * @param {number} blend seconds to blend out of the previous pose
 */
export function play(player, pose, blend = 0.15) {
  const anim = POSE[pose] ?? pose;
  return run(player, `playanimation @s ${anim} none ${blend} "0" ${CONTROLLER}`);
}

/** Hands the body back to the vanilla animations. */
export function clear(player) {
  return run(player, `playanimation @s ${NEUTRAL} none 0.2 "1" ${CONTROLLER}`);
}

/**
 * Plays a sequence: [{ at: ticksFromNow, pose }]. Returns nothing; the caller is expected to
 * call `clear` when the cutscene ends (cinematic() already does).
 */
export function sequence(player, steps, schedule) {
  for (const step of steps) {
    schedule(() => {
      if (player.isValid) play(player, step.pose, step.blend ?? 0.15);
    }, step.at);
  }
}
