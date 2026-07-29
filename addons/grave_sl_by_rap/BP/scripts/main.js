/**
 * grave sl by rap - entry point.
 *
 * How a HUD button becomes a skill
 * --------------------------------
 * JSON UI cannot call a script. What it *can* do is send the game's own input actions, and a
 * script can observe those. So each custom button sends `button.use` together with a
 * different modifier, and the script reads the combination:
 *
 *   button 1   use                          ->  skill 1
 *   button 2   sneak + use                  ->  skill 2
 *   button 3   jump + use                   ->  ultimate
 *
 * Nothing touches the inventory, which matters on a server where players need all nine
 * hotbar slots. The same combinations work by hand: right click, shift + right click, and
 * jump + right click (or look up + right click, for anyone who cannot do both at once).
 *
 * `CONFIG.hotbarFallback` re-enables the old slot 7/8/9 channel if a future version ever
 * breaks the button mappings.
 */

import { EquipmentSlot, system, world } from "@minecraft/server";
import { CONFIG } from "./config.js";
import * as CD from "./lib/cooldown.js";
import * as HUD from "./lib/hud.js";
import * as FX from "./lib/fx.js";
import { readMobilityInput } from "./lib/mobility.js";
import { guardBoundary, releaseAll } from "./lib/cutscene.js";
import { registerCommands, stats, note } from "./lib/debug.js";
import { WEAPONS, passiveAura, weaponFor } from "./weapons.js";

const states = new Map();

function stateOf(player) {
  let st = states.get(player.id);
  if (!st) {
    st = {
      lastSlot: player.selectedSlotIndex,
      homeSlot: null,
      wasSneaking: false,
      wasOnGround: true,
      jumpLatch: false,
      lastSneakTick: 0,
      lastJumpTick: -100,
      lastUseTick: -100,
      mobilityLockUntil: 0,
      warned: false,
      hitCount: 0,
      lastHitTick: 0,
      lastBasicTick: 0,
    };
    states.set(player.id, st);
  }
  return st;
}

export function heldWeapon(player) {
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

/** Runs an ability if it is off cooldown, otherwise reports the wait. */
export function fire(player, weapon, ability, { ignoreCooldown = false } = {}) {
  const fn = weapon[ability];
  if (typeof fn !== "function") return false;
  const key = CD.abilityKey(weapon.id, ability);
  const left = CD.remaining(player, key);
  if (left > 0 && !ignoreCooldown) {
    HUD.notReady(player, weapon.names[ability] ?? ability, left);
    return false;
  }
  if (!ignoreCooldown) {
    CD.start(player, key, weapon.cooldowns[ability] ?? CONFIG.cooldowns[ability]);
  }
  stateOf(player).mobilityLockUntil = system.currentTick + CONFIG.triggers.mobilityLockoutTicks;
  stats.casts.set(`${weapon.id}/${ability}`, (stats.casts.get(`${weapon.id}/${ability}`) ?? 0) + 1);
  try {
    fn(player);
    note(`${player.name} cast ${weapon.id}.${ability}`);
    return true;
  } catch (err) {
    stats.errors.push(`${weapon.id}.${ability}: ${err}`);
    HUD.say(player, "§cSkill gagal — cek /gravesl:diag");
    console.warn(`[gravesl] ${weapon.id}.${ability} failed: ${err}\n${err?.stack ?? ""}`);
    return false;
  }
}

/** Decides which skill a `use` action means, from the modifiers held at that moment. */
function abilityForUse(player, st) {
  const tick = system.currentTick;
  if (player.isSneaking === true) return "skill2";
  if (tick - st.lastJumpTick <= CONFIG.triggers.jumpLatchTicks) return "ultimate";
  let pitch = 0;
  try {
    pitch = player.getRotation().x;
  } catch {
    /* keep 0 */
  }
  if (pitch <= CONFIG.triggers.lookUpPitch) return "ultimate";
  return "skill1";
}

function onUse(player) {
  const weapon = heldWeapon(player);
  if (!weapon) return;
  const st = stateOf(player);
  const tick = system.currentTick;
  if (tick - st.lastUseTick < CONFIG.triggers.useCooldownTicks) return;
  st.lastUseTick = tick;
  stats.uses++;
  fire(player, weapon, abilityForUse(player, st));
}

world.afterEvents.itemUse.subscribe((ev) => {
  if (!ev.source || ev.source.typeId !== "minecraft:player") return;
  onUse(ev.source);
});

// aiming at a block routes the interaction here instead of to itemUse
try {
  world.afterEvents.playerInteractWithBlock.subscribe((ev) => {
    if (!ev.player) return;
    if (ev.itemStack && !ev.itemStack.typeId.startsWith("gravesl:")) return;
    onUse(ev.player);
  });
} catch {
  note("playerInteractWithBlock unavailable on this version");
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

  if (weapon.hitCombo && weapon.onComboHit) {
    if (tick - st.lastHitTick > 100) st.hitCount = 0;
    st.lastHitTick = tick;
    if (++st.hitCount >= weapon.hitCombo) {
      st.hitCount = 0;
      try {
        weapon.onComboHit(player, target);
      } catch (err) {
        stats.errors.push(`${weapon.id}.onComboHit: ${err}`);
        console.warn(`[gravesl] ${weapon.id}.onComboHit failed: ${err}`);
      }
    }
  }

  try {
    weapon.basic(player, target);
  } catch (err) {
    stats.errors.push(`${weapon.id}.basic: ${err}`);
    console.warn(`[gravesl] ${weapon.id}.basic failed: ${err}`);
  }
});

/* ------------------------------------------------------------------ main loop */

system.runInterval(() => {
  const tick = system.currentTick;
  for (const player of world.getAllPlayers()) {
    const st = stateOf(player);

    // nobody walks into a running ultimate
    if (guardBoundary(player)) continue;

    const weapon = heldWeapon(player);
    const input = readMobilityInput(player, st);
    if (input.jumpPressed) st.lastJumpTick = tick;

    if (weapon) {
      // Remember where the weapon lives, but never let a trigger slot become the home slot -
      // otherwise a weapon parked in 7/8/9 would make the button channel compare a slot
      // against itself and silently do nothing.
      if (!CONFIG.buttonChannel.slots[player.selectedSlotIndex]) {
        st.homeSlot = player.selectedSlotIndex;
      }

      if (CONFIG.showWarning && !st.warned) {
        st.warned = true;
        HUD.warn(player);
      }

      if (tick >= st.mobilityLockUntil) {
        const trigger = weapon.mobilityTrigger ?? "sneakJump";
        if (input[trigger]) fire(player, weapon, "mobility");
        else if (trigger !== "sneakJump" && input.sneakJump) fire(player, weapon, "mobility");
      }

      if (tick % CONFIG.hud.refreshTicks === 0) HUD.render(player, weapon);
      if (tick % CONFIG.passiveAuraTicks === 0) {
        try {
          passiveAura(player, weapon, tick);
        } catch {
          /* cosmetic only */
        }
      }
    }

    /* HUD button channel: a slot change into 7/8/9 while holding a weapon is a button press */
    if (CONFIG.buttonChannel.enabled) {
      const slot = player.selectedSlotIndex;
      if (slot !== st.lastSlot) {
        const ability = CONFIG.buttonChannel.slots[slot];
        const home = st.homeSlot;
        const homeWeapon = ability && home !== null && home !== slot ? weaponInSlot(player, home) : null;
        if (homeWeapon) {
          try {
            player.selectedSlotIndex = home; // hand the weapon back the same tick
          } catch {
            /* ignore */
          }
          stats.buttonPresses++;
          fire(player, homeWeapon, ability);
          st.lastSlot = home;
          continue;
        }
        st.lastSlot = slot;
      }
    }
  }
}, 1);

/* ------------------------------------------------------------------ housekeeping */

world.afterEvents.playerLeave.subscribe((ev) => states.delete(ev.playerId));

world.afterEvents.playerSpawn.subscribe((ev) => {
  if (!ev.initialSpawn) return;
  stateOf(ev.player).warned = false;
});

registerCommands({ heldWeapon, fire, stateOf, weapons: WEAPONS });

system.run(() => {
  releaseAll(); // a reload mid cutscene must not leave anyone frozen
  console.warn(
    `[gravesl] grave sl by rap loaded - ${Object.keys(WEAPONS).length} weapons, ` +
      `${FX.allParticleIds().length} vanilla particle ids, cutscene radius ${CONFIG.cutscene.radius}`
  );
});
