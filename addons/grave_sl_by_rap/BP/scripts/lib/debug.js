/**
 * Debug surface: `/gravesl:*` custom commands plus the counters they report.
 *
 * No custom command *enums* are declared anywhere here. Enums are shared across the whole
 * server by name, so two packs that declare the same enum in different namespaces knock each
 * other out - exactly the `Namespace 'gy' does not match existing namespace 'kiw'` failure.
 * String parameters avoid the problem entirely.
 *
 * Command handlers run in a read-only phase, so anything that touches the world is deferred
 * with `system.run`.
 */

import { system, world } from "@minecraft/server";
import { CONFIG } from "../config.js";
import * as CD from "./cooldown.js";
import * as FX from "./fx.js";
import { releaseAll, isCutsceneRunning } from "./cutscene.js";

export const stats = {
  casts: new Map(),
  errors: [],
  uses: 0,
  buttonPresses: 0,
  notes: [],
};

export function note(text) {
  if (!CONFIG.debug) return;
  stats.notes.push(`${system.currentTick}: ${text}`);
  if (stats.notes.length > 40) stats.notes.shift();
}

const ABILITIES = ["mobility", "skill1", "skill2", "ultimate"];

function ok(message) {
  return { status: 0, message };
}

function bad(message) {
  return { status: 1, message };
}

/**
 * @param {object} api  { heldWeapon, fire, stateOf, weapons }
 */
export function registerCommands(api) {
  let registry = null;
  try {
    system.beforeEvents.startup.subscribe((init) => {
      registry = init.customCommandRegistry;
      try {
        define(registry, api);
        console.warn("[gravesl] custom commands registered: help, diag, fx, cast, give, unfreeze");
      } catch (err) {
        console.warn(`[gravesl] could not register custom commands: ${err}`);
      }
    });
  } catch {
    console.warn("[gravesl] custom command API unavailable; use the in-game HUD only");
  }
}

function define(registry, api) {
  const anyone = 0; // CommandPermissionLevel.Any

  registry.registerCommand(
    {
      name: "gravesl:help",
      description: "Cara pakai senjata Grave SL",
      permissionLevel: anyone,
      mandatoryParameters: [],
      optionalParameters: [],
    },
    (origin) => {
      const player = origin.sourceEntity;
      if (player) system.run(() => sendHelp(player));
      return ok("§6Grave SL §7— panduan dikirim ke chat");
    }
  );

  registry.registerCommand(
    {
      name: "gravesl:diag",
      description: "Laporan debug: particle gagal, skill yang pernah jalan, error",
      permissionLevel: anyone,
      mandatoryParameters: [],
      optionalParameters: [],
    },
    (origin) => {
      const player = origin.sourceEntity;
      const report = buildReport(api, player);
      if (player) system.run(() => player.sendMessage(report));
      console.warn(`[gravesl] diag\n${report}`);
      return ok("§6Grave SL §7— laporan diag dikirim ke chat + content log");
    }
  );

  registry.registerCommand(
    {
      name: "gravesl:fx",
      description: "Level particle: 0 penuh, 1 sedang, 2 rendah, 3 minimum",
      permissionLevel: anyone,
      mandatoryParameters: [{ type: 1, name: "level" }], // 1 = Integer
      optionalParameters: [],
    },
    (origin, level) => {
      const player = origin.sourceEntity;
      if (!player) return bad("§cJalankan sebagai pemain");
      const n = Math.max(0, Math.min(3, Number(level) | 0));
      FX.setFxLevel(player.id, n);
      const label = ["penuh", "sedang", "rendah", "minimum"][n];
      return ok(`§6Grave SL §7— level particle: §f${n} §7(${label})`);
    }
  );

  registry.registerCommand(
    {
      name: "gravesl:cast",
      description: "Paksa jalankan skill senjata yang dipegang (mobility/skill1/skill2/ultimate)",
      permissionLevel: anyone,
      mandatoryParameters: [{ type: 3, name: "ability" }], // 3 = String
      optionalParameters: [],
    },
    (origin, ability) => {
      const player = origin.sourceEntity;
      if (!player) return bad("§cJalankan sebagai pemain");
      const key = String(ability).toLowerCase();
      if (!ABILITIES.includes(key)) {
        return bad(`§cAbility tidak dikenal. Pilih: §f${ABILITIES.join(", ")}`);
      }
      const weapon = api.heldWeapon(player);
      if (!weapon) return bad("§cPegang dulu senjata Grave SL");
      system.run(() => api.fire(player, weapon, key, { ignoreCooldown: true }));
      return ok(`§6Grave SL §7— §f${weapon.name} §7→ §b${key}`);
    }
  );

  registry.registerCommand(
    {
      name: "gravesl:give",
      description: "Ambil senjata Grave SL (id, contoh: wardenlier)",
      permissionLevel: anyone,
      mandatoryParameters: [{ type: 3, name: "weapon" }],
      optionalParameters: [],
    },
    (origin, weaponId) => {
      const player = origin.sourceEntity;
      if (!player) return bad("§cJalankan sebagai pemain");
      const id = String(weaponId).toLowerCase().replace("gravesl:", "");
      if (!api.weapons[id]) {
        return bad(`§cTidak ada. Pilihan: §f${Object.keys(api.weapons).join(", ")}`);
      }
      system.run(() => {
        try {
          player.runCommand(`give @s gravesl:${id} 1`);
        } catch (err) {
          console.warn(`[gravesl] give failed: ${err}`);
        }
      });
      return ok(`§6Grave SL §7— §f${api.weapons[id].name}`);
    }
  );

  registry.registerCommand(
    {
      name: "gravesl:unfreeze",
      description: "Lepas semua pemain dari cutscene kalau ada yang tersangkut",
      permissionLevel: anyone,
      mandatoryParameters: [],
      optionalParameters: [],
    },
    () => {
      system.run(() => releaseAll());
      return ok("§6Grave SL §7— semua pemain dilepas dari cutscene");
    }
  );
}

function sendHelp(player) {
  const lines = [
    "§8§m                                                      ",
    "§6§lGRAVE SL §fby §crap §8| §7panduan",
    "",
    "§b§lSKILL §7(pegang senjata dulu)",
    "§f  Skill 1   §7tekan tombol 1, atau §fklik kanan / tap use",
    "§f  Skill 2   §7tekan tombol 2, atau §fjongkok + klik kanan",
    "§f  Ultimate  §7tekan tombol 3, atau §flompat + klik kanan",
    "§7            §7(atau §flihat ke atas + klik kanan§7)",
    "§f  Mobility  §7§fjongkok lalu lompat",
    "§7            §7Wardenlier: §fshift 2x cepat",
    "",
    "§b§lULTIMATE = CUTSCENE",
    `§7  Radius §f${CONFIG.cutscene.radius} block§7 dibekukan. Yang di luar tak boleh masuk.`,
    "§7  Tiap senjata cutscene-nya beda.",
    "",
    "§b§lPERFORMA",
    "§c  ⚠ Addon ini particle spamming berat.",
    "§7  Turunkan: §f/gravesl:fx 2 §7(0 penuh … 3 minimum)",
    "",
    "§b§lDEBUG",
    "§f  /gravesl:diag §7laporan lengkap",
    "§f  /gravesl:cast ultimate §7uji skill tanpa cooldown",
    "§f  /gravesl:give wardenlier §7ambil senjata",
    "§f  /gravesl:unfreeze §7kalau tersangkut cutscene",
    "§8§m                                                      ",
  ];
  try {
    player.sendMessage(lines.join("\n"));
  } catch {
    /* ignore */
  }
}

function buildReport(api, player) {
  const out = ["§8§m                                                      ", "§6§lGRAVE SL DIAG"];

  const weapon = player ? api.heldWeapon(player) : null;
  out.push(`§7Senjata dipegang: §f${weapon ? weapon.name : "(tidak ada)"}`);
  if (weapon && player) {
    for (const ability of ABILITIES) {
      const left = CD.remaining(player, CD.abilityKey(weapon.id, ability));
      out.push(
        `§7  ${ability.padEnd(9)} §f${weapon.names[ability]} §8— ` +
          (left ? `§ccooldown ${Math.ceil(left / 20)}s` : "§asiap")
      );
    }
  }

  out.push(`§7Level particle: §f${player ? FX.getFxLevel(player.id) : 0}`);
  out.push(`§7Cutscene aktif: §f${isCutsceneRunning() ? "ya" : "tidak"}`);
  out.push(`§7Aksi 'use' terdeteksi: §f${stats.uses}`);
  out.push(`§7Tombol HUD ditekan: §f${stats.buttonPresses}`);
  out.push(`§7Channel tombol: §f${CONFIG.buttonChannel.enabled ? "ON (slot 7/8/9)" : "off"}`);

  const casts = [...stats.casts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  out.push(casts.length ? `§7Skill terbanyak: §f${casts.map(([k, v]) => `${k}=${v}`).join("  ")}`
    : "§7Belum ada skill yang pernah jalan §8(tekan tombol / klik kanan)");

  const failed = [...FX.spawnFailures.entries()].sort((a, b) => b[1] - a[1]);
  if (failed.length) {
    out.push("§cParticle id ditolak versi ini:");
    for (const [id, n] of failed.slice(0, 10)) out.push(`§c  ${id} §8x${n}`);
  } else {
    out.push("§aSemua particle id diterima");
  }

  const spawned = [...FX.spawnCounts.values()].reduce((a, b) => a + b, 0);
  out.push(`§7Particle berhasil dispawn: §f${spawned}`);

  if (stats.errors.length) {
    out.push("§cError terakhir:");
    for (const e of stats.errors.slice(-5)) out.push(`§c  ${e}`);
  } else {
    out.push("§aTidak ada error skill");
  }

  const api2 = detectApis();
  out.push(`§7API terdeteksi: §f${api2.join(", ")}`);
  out.push("§8§m                                                      ");
  return out.join("\n");
}

/** Reports which optional APIs this Minecraft build actually exposes. */
function detectApis() {
  const found = [];
  const players = world.getAllPlayers();
  const p = players[0];
  if (!p) return ["(tidak ada pemain)"];
  const probe = (label, fn) => {
    try {
      fn();
      found.push(`§a${label}`);
    } catch {
      found.push(`§c${label}`);
    }
  };
  probe("inputInfo", () => p.inputInfo.getMovementVector());
  probe("inputPermissions", () => p.inputPermissions.setPermissionCategory("Movement", true));
  probe("camera", () => p.runCommand("camera @s clear"));
  probe("hud", () => p.runCommand("hud @s reset all"));
  probe("camerashake", () => p.runCommand("camerashake add @s 0.01 0.05 positional"));
  return found;
}
