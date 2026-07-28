/**
 * grave sl by rap - entry point.
 *
 * How a HUD button becomes a skill
 * --------------------------------
 * JSON UI has no way to call a script, so each custom button asks the game to select a hotbar
 * slot (7, 8 or 9).  This loop notices the selection change, fires the matching ability, and
 * immediately puts the player back on the slot that holds their weapon - so on screen it just
 * looks like the button ran the skill.  Pressing 7/8/9 on a keyboard works exactly the same
 * way, which is what makes the skills usable without touch controls.
 */

import { EquipmentSlot, system, world } from "@minecraft/server";
import { CONFIG } from "./config.js";
import * as CD from "./lib/cooldown.js";
import * as HUD from "./lib/hud.js";
import { readMobilityInput } from "./lib/mobility.js";
import { WEAPONS, passiveAura, weaponFor } from "./weapons.js";

/** Per player scratch state. Rebuilt on demand, so a reload never leaves stale entries. */
const states = new Map();

function stateOf(player) {
  let st = states.get(player.id);
  if (!st) {
    st = {
      homeSlot: null, // last slot we saw holding a legendary weapon
      lastSlot: player.selectedSlotIndex,
      wasSneaking: false,
      wasOnGround: true,
      jumpLatch: false,
      lastSneakTick: 0,
      warned: false,
      hitCount: 0,
      lastHitTick: 0,
      lastBasicTick: 0,
    };
    states.set(player.id, st);
  }
  return st;
}

function heldWeapon(player) {
  try {
    const eq = player.getComponent("minecraft:equippable");
    const item = eq?.getEquipment(EquipmentSlot.Mainhand);
    return item ? weaponFor(item.typeId) : null;
  } catch {
    return null;
  }
}

function weaponInSlot(player, slot) {
  try {
    const inv = player.getComponent("minecraft:inventory");
    const item = inv?.container?.getItem(slot);
    return item ? weaponFor(item.typeId) : null;
  } catch {
    return null;
  }
}

/** Runs an ability if it is off cooldown, otherwise tells the player how long is left. */
function fire(player, weapon, ability) {
  const fn = weapon[ability];
  if (typeof fn !== "function") return;
  const key = CD.abilityKey(weapon.id, ability);
  const left = CD.remaining(player, key);
  if (left > 0) {
    HUD.notReady(player, weapon.names[ability] ?? ability, left);
    return;
  }
  CD.start(player, key, weapon.cooldowns[ability] ?? CONFIG.cooldowns[ability]);
  try {
    fn(player);
  } catch (err) {
    // a failed skill must never take the whole tick loop with it
    HUD.say(player, "§cSkill gagal dijalankan.");
    console.warn(`[gravesl] ${weapon.id}.${ability} failed: ${err}`);
  }
}

/* ------------------------------------------------------------------ basic attack */

world.afterEvents.entityHitEntity.subscribe((ev) => {
  const player = ev.damagingEntity;
  if (!player || player.typeId !== "minecraft:player") return;
  const weapon = heldWeapon(player);
  if (!weapon) return;

  const st = stateOf(player);
  const tick = system.currentTick;
  if (tick - st.lastBasicTick < CONFIG.basicAttack.cooldownTicks) return;
  st.lastBasicTick = tick;

  const target = ev.hitEntity;

  // hit combos (Wardenlier: every third hit calls down lightning)
  if (weapon.hitCombo && weapon.onComboHit) {
    if (tick - st.lastHitTick > 100) st.hitCount = 0; // combo lapses after 5s
    st.lastHitTick = tick;
    st.hitCount++;
    if (st.hitCount >= weapon.hitCombo) {
      st.hitCount = 0;
      try {
        weapon.onComboHit(player, target);
      } catch (err) {
        console.warn(`[gravesl] ${weapon.id}.onComboHit failed: ${err}`);
      }
    }
  }

  try {
    weapon.basic(player, target);
  } catch (err) {
    console.warn(`[gravesl] ${weapon.id}.basic failed: ${err}`);
  }
});

/* ------------------------------------------------------------------ main loop */

system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    const st = stateOf(player);
    const weapon = heldWeapon(player);

    if (weapon) {
      st.homeSlot = player.selectedSlotIndex;

      if (CONFIG.showWarning && !st.warned) {
        st.warned = true;
        HUD.warn(player);
      }

      const input = readMobilityInput(player, st);
      const trigger = weapon.mobilityTrigger ?? "sneakJump";
      if (input[trigger]) fire(player, weapon, "mobility");
      // the double shift weapons keep sneak+jump as a second way in
      else if (trigger !== "sneakJump" && input.sneakJump) fire(player, weapon, "mobility");
    } else {
      // still poll inputs so the double shift timer does not go stale
      readMobilityInput(player, st);
    }

    /* --- HUD button channel: a slot change into 7/8/9 is a skill press --- */
    const slot = player.selectedSlotIndex;
    if (slot !== st.lastSlot) {
      const ability = CONFIG.triggerSlots[slot];
      const home = st.homeSlot;
      if (ability && home !== null && home !== slot) {
        const homeWeapon = weaponInSlot(player, home);
        if (homeWeapon) {
          try {
            player.selectedSlotIndex = home; // hand the weapon straight back
          } catch {
            /* ignore */
          }
          fire(player, homeWeapon, ability);
          st.lastSlot = home;
          continue;
        }
      }
      st.lastSlot = slot;
    }

    if (weapon) {
      const tick = system.currentTick;
      if (tick % CONFIG.hud.refreshTicks === 0) HUD.render(player, weapon);
      if (tick % CONFIG.passiveAuraTicks === 0) {
        try {
          passiveAura(player, weapon, tick);
        } catch {
          /* cosmetic only */
        }
      }
    }
  }
}, 1);

/* ------------------------------------------------------------------ housekeeping */

world.afterEvents.playerLeave.subscribe((ev) => {
  states.delete(ev.playerId);
});

world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn) return;
  const st = stateOf(ev.player);
  st.warned = false;
});

// create the effects-level objective up front so /scoreboard players set just works
system.run(() => {
  try {
    if (!world.scoreboard.getObjective(CONFIG.fxObjective)) {
      world.scoreboard.addObjective(CONFIG.fxObjective, "Grave SL FX level");
    }
  } catch {
    /* objective already exists */
  }
  console.log(
    `[gravesl] grave sl by rap loaded - ${Object.keys(WEAPONS).length} legendary weapons`
  );
});
