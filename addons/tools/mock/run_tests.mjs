/**
 * Executes every weapon ability against the mock API.
 *
 * The important assertion is the one that was missing the first time round: **every ability
 * has to deal real damage to real targets**, not just spray particles.
 *
 * Run with tools/mock/run_tests.sh
 */

import {
  log,
  resetLog,
  system,
  world,
  Entity,
  Player,
  overworldDimension,
  registeredCommands,
} from "@minecraft/server";

const { WEAPONS } = await import("../../grave_sl_by_rap/BP/scripts/weapons.js");
const CD = await import("../../grave_sl_by_rap/BP/scripts/lib/cooldown.js");
const HUD = await import("../../grave_sl_by_rap/BP/scripts/lib/hud.js");
const FX = await import("../../grave_sl_by_rap/BP/scripts/lib/fx.js");
const { dashDirection } = await import("../../grave_sl_by_rap/BP/scripts/lib/mobility.js");
const CUT = await import("../../grave_sl_by_rap/BP/scripts/lib/cutscene.js");

let failures = 0;
const rows = [];

function fail(msg) {
  failures++;
  console.log("  x " + msg);
}

function makeWorld() {
  overworldDimension.entities.length = 0;
  const player = new Player(overworldDimension, { x: 0, y: 70, z: 0 });
  overworldDimension.entities.push(player);
  const mobs = [
    new Entity("minecraft:zombie", overworldDimension, { x: 2, y: 70, z: 1 }),
    new Entity("minecraft:skeleton", overworldDimension, { x: -3, y: 70, z: 4 }),
    new Entity("minecraft:creeper", overworldDimension, { x: 7, y: 70, z: -2 }),
    new Entity("minecraft:spider", overworldDimension, { x: 0, y: 70, z: 9 }),
    new Entity("minecraft:cow", overworldDimension, { x: 1, y: 70, z: -1 }),
    new Entity("minecraft:enderman", overworldDimension, { x: 11, y: 70, z: 3 }),
    new Entity("minecraft:blaze", overworldDimension, { x: -14, y: 70, z: -6 }),
  ];
  // mobs need enough health to survive a full ultimate so later beats still see targets
  for (const m of mobs) {
    m.health = 4000;
    m.maxHealth = 4000;
  }
  overworldDimension.entities.push(...mobs);
  return { player, mobs };
}

function settle(budget = 800) {
  let spun = 0;
  while (system.pending > 0 && spun < budget) {
    system.advance(1);
    spun++;
  }
  return spun;
}

function totalDamage() {
  return log.damage.reduce((a, d) => a + d.amount, 0);
}

/** Abilities that are buffs / repositioning by design and are allowed to deal no damage. */
const NO_DAMAGE_OK = new Set(["cahaya_nirwana.skill2", "wardenlier.skill2"]);

for (const [id, weapon] of Object.entries(WEAPONS)) {
  for (const ability of ["basic", "mobility", "skill1", "skill2", "ultimate"]) {
    const { player, mobs } = makeWorld();
    resetLog();
    const before = system.currentTick;
    try {
      if (ability === "basic") weapon[ability](player, mobs[0]);
      else weapon[ability](player);
      settle();
    } catch (err) {
      fail(`${id}.${ability} threw: ${err.message}\n     ${(err.stack || "").split("\n")[1] ?? ""}`);
      continue;
    }

    if (log.particles.length === 0) fail(`${id}.${ability} spawned no particles`);

    // the regression that mattered: a skill that does nothing to anyone
    const dmg = totalDamage();
    const hitTargets = new Set(log.damage.filter((d) => d.target !== "minecraft:player").map((d) => d.target));
    if (!NO_DAMAGE_OK.has(`${id}.${ability}`)) {
      if (dmg <= 0) fail(`${id}.${ability} dealt NO damage at all`);
      else if (hitTargets.size === 0) fail(`${id}.${ability} only damaged the caster`);
    }

    // particles must be real vanilla ids, and none may be a leftover custom one
    const custom = log.particles.filter((p) => p.id.startsWith("gravesl:"));
    if (custom.length) fail(`${id}.${ability} still spawns custom particles (${custom[0].id})`);
    const molang = log.particles.filter((p) => p.vars);
    if (molang.length) fail(`${id}.${ability} passes Molang variables, which Bedrock rejected`);

    rows.push(
      `${id}.${ability}`.padEnd(28) +
        `part=${String(log.particles.length).padStart(5)}  ` +
        `dmg=${String(Math.round(dmg)).padStart(5)}  ` +
        `targets=${String(hitTargets.size).padStart(2)}  ` +
        `fx=${String(log.effects.length).padStart(4)}  ` +
        `blk=${String(log.blocks.length).padStart(4)}  ` +
        `tick=${system.currentTick - before}`
    );
  }
}

/* ---------------------------------------------------------------- metadata */

for (const [id, w] of Object.entries(WEAPONS)) {
  if (w.damage < 6) fail(`${id} damage ${w.damage} is below 6`);
  if (w.damage > 15) fail(`${id} damage ${w.damage} is above 15`);
  if (!FX.PALETTE[w.element]) fail(`${id} element "${w.element}" has no particle palette`);
  for (const key of ["mobility", "skill1", "skill2", "ultimate"]) {
    if (!w.names[key]) fail(`${id} has no display name for ${key}`);
    if (!w.cooldowns[key]) fail(`${id} has no cooldown for ${key}`);
  }
}

// skill names must be distinct across the set, otherwise the kit reads as samey
{
  const seen = new Map();
  for (const [id, w] of Object.entries(WEAPONS)) {
    for (const key of ["mobility", "skill1", "skill2", "ultimate"]) {
      const name = w.names[key];
      if (seen.has(name)) fail(`duplicate skill name "${name}" (${id} and ${seen.get(name)})`);
      seen.set(name, id);
    }
  }
}

/* ---------------------------------------------------------------- Wardenlier */

const warden = WEAPONS.wardenlier;
if (warden.damage !== Math.max(...Object.values(WEAPONS).map((w) => w.damage))) {
  fail("wardenlier is not the highest damage weapon");
}
if (warden.mobilityTrigger !== "doubleSneak") fail("wardenlier does not use the double shift trigger");
if (warden.hitCombo !== 3) fail("wardenlier hit combo is not 3");

{
  const { player, mobs } = makeWorld();
  resetLog();
  warden.onComboHit(player, mobs[0]);
  settle();
  if (log.lightning.length === 0) fail("wardenlier combo did not call lightning");
  const blind = log.effects.find((e) => e.type === "blindness");
  if (!blind) fail("wardenlier combo did not blind the target");
  else if (blind.ticks !== 60) fail(`wardenlier combo blindness is ${blind.ticks} ticks, expected 60`);
}

{
  const { player } = makeWorld();
  resetLog();
  warden.mobility(player);
  settle();
  const blinds = log.effects.filter((e) => e.type === "blindness" && e.ticks === 200);
  if (blinds.length < 4) fail(`Gaung Kelam blinded ${blinds.length} targets for 10s, expected 4+`);
  if (!log.effects.some((e) => e.target === "minecraft:enderman")) {
    fail("Gaung Kelam missed the target at 11 blocks (radius should be 13)");
  }
}

/* ---------------------------------------------------------------- Prahara Agni spec */

{
  const { player } = makeWorld();
  resetLog();
  WEAPONS.prahara_agni.skill1(player);
  settle();
  if (!log.damage.some((d) => d.amount === 1)) {
    fail("Narasi Sang Dewa Api never dealt its 0.5 heart pulse");
  }
  if (!new Set(log.damage.map((d) => d.target)).has("minecraft:spider")) {
    fail("Narasi Sang Dewa Api did not reach 9 blocks out");
  }
}

{
  const { player } = makeWorld();
  resetLog();
  WEAPONS.prahara_agni.skill2(player);
  settle(900);
  const lava = log.blocks.filter((b) => b.type === "minecraft:lava");
  const glass = log.blocks.filter((b) => b.type === "minecraft:glass");
  if (lava.length < 100) fail(`Neraka placed ${lava.length} lava blocks, expected a 10 block field`);
  if (glass.length < 20) fail(`Neraka placed ${glass.length} glass blocks, expected a full cage`);
  if (!log.effects.some((e) => e.type === "fire_resistance")) fail("Neraka did not protect the caster");
}

/* ---------------------------------------------------------------- cutscenes */

for (const [id, w] of Object.entries(WEAPONS)) {
  const { player } = makeWorld();
  resetLog();
  w.ultimate(player);
  settle(900);

  // the lockdown: movement disabled then re-enabled, camera set then cleared
  const off = log.permissions.filter((p) => p.cat === "Movement" && p.on === false);
  const on = log.permissions.filter((p) => p.cat === "Movement" && p.on === true);
  if (!off.length) fail(`${id}.ultimate never froze anyone (no cutscene lockdown)`);
  if (!on.length) fail(`${id}.ultimate never unfroze - players would be stuck`);

  const cams = log.commands.filter((c) => c.startsWith("camera @s set"));
  if (cams.length < 3) fail(`${id}.ultimate only issued ${cams.length} camera shots, expected 3+`);
  if (!log.commands.some((c) => c === "camera @s clear")) {
    fail(`${id}.ultimate never cleared the camera`);
  }
  if (!log.commands.some((c) => c.startsWith("hud @s hide"))) {
    fail(`${id}.ultimate did not hide the HUD for the cutscene`);
  }
  if (!log.commands.some((c) => c.startsWith("fog @s push"))) {
    fail(`${id}.ultimate has no fog, every ultimate should set its own mood`);
  }
  if (!log.messages.some((m) => m.title)) fail(`${id}.ultimate showed no title card`);
}

// no two ultimates may use the same camera choreography
{
  const signatures = new Map();
  for (const [id, w] of Object.entries(WEAPONS)) {
    const { player } = makeWorld();
    resetLog();
    w.ultimate(player);
    settle(900);
    const fog = log.commands.find((c) => c.startsWith("fog @s push")) ?? "";
    const shots = log.commands.filter((c) => c.startsWith("camera @s set")).length;
    const sig = `${fog}|${shots}|${log.commands.filter((c) => c.startsWith("camerashake")).length}`;
    if (signatures.has(sig)) {
      fail(`${id}.ultimate has the same cutscene signature as ${signatures.get(sig)}`);
    }
    signatures.set(sig, id);
  }
  CUT.releaseAll();
}

// the boundary guard has to shove back a player who was NOT part of the lockdown.
// Someone already inside when the ultimate starts is a spectator instead, and stays frozen.
{
  const { player } = makeWorld();
  const outsider = new Player(overworldDimension, { x: 200, y: 70, z: 0 }); // well outside r=40
  overworldDimension.entities.push(outsider);
  resetLog();
  WEAPONS.prahara_agni.ultimate(player);
  system.advance(5);

  if (log.permissions.some((p) => p.player === outsider.id)) {
    fail("cutscene froze a player who was outside the radius");
  }

  outsider.location = { x: 5, y: 70, z: 5 }; // now they try to walk in
  const before = log.teleports.length;
  const pushed = CUT.guardBoundary(outsider);
  if (!pushed) fail("guardBoundary let an outsider stand inside a running cutscene");
  if (log.teleports.length === before) fail("guardBoundary did not move the outsider out");
  const landed = log.teleports.at(-1).loc;
  if (Math.hypot(landed.x, landed.z) < 40) {
    fail(`guardBoundary dropped the outsider at ${Math.hypot(landed.x, landed.z).toFixed(1)} blocks, still inside`);
  }
  settle(900);
  CUT.releaseAll();
}

/* ---------------------------------------------------------------- poses + sounds */

// every ultimate has to animate the caster's body, not just move the camera
{
  const POSES = JSON.parse(
    (await import("node:fs")).readFileSync(
      "grave_sl_by_rap/RP/animations/gravesl_player.animation.json",
      "utf8"
    )
  ).animations;
  const seen = new Map();
  for (const [id, w] of Object.entries(WEAPONS)) {
    const { player } = makeWorld();
    resetLog();
    w.ultimate(player);
    settle(900);
    const plays = log.commands.filter((c) => c.startsWith("playanimation"));
    if (plays.length < 3) {
      fail(`${id}.ultimate played ${plays.length} body animations, expected 3+`);
    }
    for (const cmd of plays) {
      const anim = cmd.split(" ")[2];
      if (anim.startsWith("animation.gravesl.") && !POSES[anim]) {
        fail(`${id}.ultimate plays undefined animation ${anim}`);
      }
    }
    // the body must be handed back to vanilla at the end
    if (!plays.some((c) => c.includes('"1"'))) {
      fail(`${id}.ultimate never cleared the pose - the player would stay stuck`);
    }
    const sig = plays
      .map((c) => c.split(" ")[2])
      .filter((a) => a.startsWith("animation.gravesl."))
      .join(">");
    if (seen.has(sig)) fail(`${id}.ultimate uses the same pose sequence as ${seen.get(sig)}`);
    seen.set(sig, id);
    CUT.releaseAll();
  }
}

// each weapon must be recognisable by ear
{
  const sets = new Map();
  for (const [id, w] of Object.entries(WEAPONS)) {
    for (const key of ["cast", "hit", "ult", "impact", "special"]) {
      if (!w.sounds?.[key]) fail(`${id} has no ${key} sound`);
    }
    const sig = [w.sounds.cast, w.sounds.hit, w.sounds.ult].join("|");
    if (sets.has(sig)) fail(`${id} has the same core sound set as ${sets.get(sig)}`);
    sets.set(sig, id);
  }
  // Wardenlier's combo: wither cry together with the bolt, per spec
  const { player, mobs } = makeWorld();
  resetLog();
  WEAPONS.wardenlier.onComboHit(player, mobs[0]);
  settle();
  const ids = log.sounds.map((s) => s.id);
  if (!ids.some((i) => i.startsWith("mob.wither"))) {
    fail("wardenlier combo does not play a wither sound");
  }
  if (!ids.some((i) => i.includes("thunder") || i.includes("lightning"))) {
    fail("wardenlier combo does not play a thunder sound");
  }
  if (!log.lightning.length) fail("wardenlier combo did not strike lightning alongside it");
}

// the ultimate should announce itself with the weapon's own ultimate sound
{
  for (const [id, w] of Object.entries(WEAPONS)) {
    const { player } = makeWorld();
    resetLog();
    w.ultimate(player);
    settle(60);
    if (!log.sounds.some((s) => s.id === w.sounds.ult)) {
      fail(`${id}.ultimate does not play its own ult sound (${w.sounds.ult})`);
    }
    CUT.releaseAll();
  }
}

/* ---------------------------------------------------------------- triggers */

{
  const { player } = makeWorld();
  const cases = [
    ["DEPAN", { pitch: 0, move: { x: 0, y: 1 } }],
    ["ATAS", { pitch: -60, move: { x: 0, y: 1 } }],
    ["BAWAH", { pitch: 60, move: { x: 0, y: 1 } }],
    ["BELAKANG", { pitch: 0, move: { x: 0, y: -1 } }],
  ];
  for (const [expected, setup] of cases) {
    player.getRotation = () => ({ x: setup.pitch, y: 0 });
    player.inputInfo.getMovementVector = () => setup.move;
    const got = dashDirection(player).label;
    if (got !== expected) fail(`dashDirection expected ${expected}, got ${got}`);
  }
  player.inputInfo.getMovementVector = () => {
    throw new Error("unsupported");
  };
  player.getRotation = () => ({ x: 0, y: 0 });
  if (dashDirection(player).label !== "DEPAN") fail("dashDirection broke without inputInfo");
}

/* the hand combos: use, sneak+use, look-up+use */
{
  const main = await import("../../grave_sl_by_rap/BP/scripts/main.js");
  const { player } = makeWorld();
  overworldDimension.entities.push(player);

  const held = { typeId: "gravesl:prahara_agni" };
  player.getComponent = (name) => {
    if (name === "minecraft:equippable") return { getEquipment: () => held };
    if (name === "minecraft:inventory") {
      return { container: { getItem: (slot) => (slot === 0 ? held : undefined) } };
    }
    if (name === "minecraft:health") {
      return { currentValue: 20, effectiveMax: 20, setCurrentValue: () => {} };
    }
    return undefined;
  };

  if (!world._itemUse) fail("main.js did not subscribe to itemUse");

  const cases = [
    ["skill1", { sneak: false, pitch: 0 }],
    ["skill2", { sneak: true, pitch: 0 }],
    ["ultimate", { sneak: false, pitch: -70 }],
  ];
  for (const [expected, setup] of cases) {
    player.isSneaking = setup.sneak;
    player.getRotation = () => ({ x: setup.pitch, y: 0 });
    resetLog();
    CD.clear(player);
    system.advance(20); // clear the use debounce
    world._itemUse({ source: player, itemStack: held });
    settle(60);
    const bars = log.actionBars.join(" ");
    const w = WEAPONS.prahara_agni;
    if (!bars.includes(w.names[expected].split(" ")[0])) {
      fail(`use channel: ${expected} not triggered (actionbar: ${bars.slice(0, 90)})`);
    }
    CUT.releaseAll();
  }
  if (typeof main.fire !== "function") fail("main.js does not export fire() for the debug command");
}

/* the HUD button channel: selecting slot 7/8/9 fires a skill and hands the weapon back */
{
  const { player } = makeWorld();
  overworldDimension.entities.push(player);
  // faithful to the real game: the main hand only holds the weapon while slot 0 is selected
  const held = { typeId: "gravesl:prahara_agni" };
  player.getComponent = (name) => {
    if (name === "minecraft:equippable") {
      return { getEquipment: () => (player.selectedSlotIndex === 0 ? held : undefined) };
    }
    if (name === "minecraft:inventory") {
      return { container: { getItem: (slot) => (slot === 0 ? held : undefined) } };
    }
    if (name === "minecraft:health") {
      return { currentValue: 20, effectiveMax: 20, setCurrentValue: () => {} };
    }
    return undefined;
  };
  player.isSneaking = false;
  player.getRotation = () => ({ x: 0, y: 0 });

  for (const [slot, expected] of [[6, "skill1"], [7, "skill2"], [8, "ultimate"]]) {
    resetLog();
    CD.clear(player);
    player.selectedSlotIndex = 0;
    system.advance(3); // let the loop record slot 0 as the weapon slot
    player.selectedSlotIndex = slot; // the button press
    system.advance(2);
    settle(80);
    if (player.selectedSlotIndex !== 0) {
      fail(`button channel: weapon not handed back, slot is ${player.selectedSlotIndex}`);
    }
    const bars = log.actionBars.join(" ");
    if (!bars.includes(WEAPONS.prahara_agni.names[expected].split(" ")[0])) {
      fail(`button channel: slot ${slot + 1} did not fire ${expected}`);
    }
    CUT.releaseAll();
  }
}

/* ---------------------------------------------------------------- debug commands */

{
  if (registeredCommands.size === 0) fail("no custom commands were registered");
  for (const want of [
    "gravesl:help",
    "gravesl:diag",
    "gravesl:fx",
    "gravesl:cast",
    "gravesl:give",
    "gravesl:unfreeze",
  ]) {
    if (!registeredCommands.has(want)) fail(`missing command ${want}`);
  }
  // diag must run without throwing and mention the things a player needs
  const { player } = makeWorld();
  player.getComponent = (name) =>
    name === "minecraft:equippable" ? { getEquipment: () => ({ typeId: "gravesl:wardenlier" }) } : undefined;
  resetLog();
  const diag = registeredCommands.get("gravesl:diag");
  const res = diag.handler({ sourceEntity: player });
  settle(20);
  if (!res || typeof res.message !== "string") fail("gravesl:diag returned no message");
  const body = log.messages.map((m) => m.text ?? "").join("\n");
  if (!body.includes("Wardenlier")) fail("diag does not report the held weapon");
  if (!/particle/i.test(body)) fail("diag does not report particle health");
}

/* ---------------------------------------------------------------- cooldowns + HUD */

{
  const { player } = makeWorld();
  const key = CD.abilityKey("prahara_agni", "ultimate");
  CD.start(player, key, 900);
  if (CD.isReady(player, key)) fail("cooldown did not start");
  system.advance(900);
  if (!CD.isReady(player, key)) fail("cooldown never expired");
}

{
  const { player } = makeWorld();
  resetLog();
  HUD.render(player, WEAPONS.wardenlier);
  const text = log.actionBars.at(-1) ?? "";
  if (!text.includes("Wardenlier")) fail("HUD does not show the weapon name");
  for (const code of [0xe100, 0xe101, 0xe102, 0xe103]) {
    if (!text.includes(String.fromCharCode(code))) {
      fail(`HUD is missing glyph U+${code.toString(16).toUpperCase()}`);
    }
  }
}

{
  const { player } = makeWorld();
  resetLog();
  HUD.warn(player);
  const body = log.messages.map((m) => m.text ?? m.title ?? "").join("\n");
  if (!/particle/i.test(body)) fail("warning does not mention particle spam");
  if (!body.includes("gravesl:fx")) fail("warning does not explain how to lower the effects");
}

/* ---------------------------------------------------------------- report */

console.log(rows.join("\n"));
console.log();
const badIds = [...FX.spawnFailures.keys()];
if (badIds.length) fail(`particles the mock rejected: ${badIds.join(", ")}`);
if (failures) {
  console.log(`FAILED: ${failures} problem(s)`);
  process.exit(1);
}
console.log(`all checks passed (${rows.length} abilities exercised)`);
