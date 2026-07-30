/**
 * The on-screen readout that sits with the custom skill buttons.
 *
 * Icons come from RP/font/glyph_E1.png, which Minecraft loads automatically for the
 * U+E100..U+E1FF range, so each ability gets a real icon plus a filling cooldown ring
 * instead of plain text.
 */

import { CONFIG } from "../config.js";
import * as CD from "./cooldown.js";

const GLYPH = {
  skill1: "",
  skill2: "",
  ultimate: "",
  mobility: "",
  ready: "",
  locked: "",
};

/** 11 ring stages:  empty ..  full. */
function ring(fraction) {
  const step = Math.max(0, Math.min(10, Math.round(fraction * 10)));
  return String.fromCharCode(0xe110 + step);
}

function segment(player, weapon, ability, label) {
  const key = CD.abilityKey(weapon.id, ability);
  const left = CD.remaining(player, key);
  if (left === 0) {
    return `§a${GLYPH[ability]}${GLYPH.ready}§r`;
  }
  const total = weapon.cooldowns[ability] ?? CONFIG.cooldowns[ability];
  const seconds = Math.ceil(left / 20);
  return `§7${GLYPH[ability]}${ring(1 - left / total)}§c${seconds}§r`;
}

export function render(player, weapon) {
  if (!CONFIG.hud.enabled) return;
  const line1 = `§${weapon.colour}§l${weapon.name}§r §8| §7${weapon.lore}`;
  const line2 = [
    segment(player, weapon, "mobility"),
    segment(player, weapon, "skill1"),
    segment(player, weapon, "skill2"),
    segment(player, weapon, "ultimate"),
  ].join("  §8·§r  ");
  try {
    player.onScreenDisplay.setActionBar(`${line1}\n${line2}`);
  } catch {
    /* screen not ready */
  }
}

export function say(player, text) {
  try {
    player.onScreenDisplay.setActionBar(text);
  } catch {
    /* ignore */
  }
}

/** Feedback when a button is pressed but the ability is still cooling down. */
export function notReady(player, abilityName, ticksLeft) {
  say(player, `§c${abilityName} §7belum siap §8(§f${Math.ceil(ticksLeft / 20)}s§8)`);
  try {
    player.playSound("note.bass", { volume: 0.5, pitch: 0.7 });
  } catch {
    /* ignore */
  }
}

export function cast(player, weapon, abilityName) {
  try {
    player.onScreenDisplay.setActionBar(
      `§${weapon.colour}§l${abilityName}§r §8— §7${weapon.name}`
    );
  } catch {
    /* ignore */
  }
}

/** Shown once, the first time a player holds any legendary weapon. */
export function warn(player) {
  try {
    player.onScreenDisplay.setTitle("§c§lPERINGATAN", {
      subtitle: "§eAddon ini 100% particle spamming",
      fadeInDuration: 5,
      stayDuration: 60,
      fadeOutDuration: 20,
    });
  } catch {
    /* ignore */
  }
  const lines = [
    "§8§m                                                      ",
    "§6§lGRAVE SL §fby §crap",
    "§c⚠ Addon ini memakai PARTICLE SPAMMING berat.",
    "§7  Kalau device kamu kurang tahan, §fjangan dipaksa§7.",
    "§7  Turunkan efek: §f/gravesl:fx 2",
    "§7  (§f0§7 = penuh, §f1§7 = sedang, §f2§7 = rendah, §f3§7 = minimum)",
    "§8§m                                                      ",
    "§b Skill 1  §7tombol 1 di layar §8/ §fklik kanan",
    "§b Skill 2  §7tombol 2 di layar §8/ §fjongkok + klik kanan",
    "§b Ultimate §7tombol 3 di layar §8/ §flompat + klik kanan",
    "§b Mobility §7§fjongkok lalu lompat §8(Wardenlier: §fshift 2x cepat§8)",
    "§7 Hotbar tidak dipakai sama sekali — inventori kamu tetap penuh.",
    "§7 Panduan lengkap: §f/gravesl:help",
    "§8§m                                                      ",
  ];
  try {
    player.sendMessage(lines.join("\n"));
  } catch {
    /* ignore */
  }
}
