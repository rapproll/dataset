/** Per player, per ability cooldown book-keeping. Times are in ticks. */

import { system } from "@minecraft/server";

const book = new Map(); // playerId -> { abilityKey: readyAtTick }

function keyFor(playerId) {
  let entry = book.get(playerId);
  if (!entry) {
    entry = {};
    book.set(playerId, entry);
  }
  return entry;
}

export function now() {
  return system.currentTick;
}

export function remaining(player, ability) {
  const readyAt = keyFor(player.id)[ability] ?? 0;
  return Math.max(0, readyAt - now());
}

export function isReady(player, ability) {
  return remaining(player, ability) === 0;
}

export function start(player, ability, ticks) {
  keyFor(player.id)[ability] = now() + ticks;
}

export function clear(player) {
  book.delete(player.id);
}

/** Cooldowns are stored per weapon+ability so switching weapons does not share timers. */
export function abilityKey(weaponId, ability) {
  return `${weaponId}/${ability}`;
}
