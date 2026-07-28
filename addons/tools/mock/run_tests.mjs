/**
 * Executes every weapon ability against the mock API and asserts each one actually does
 * something.  Run with:
 *
 *   node --experimental-import-meta-resolve tools/mock/run_tests.mjs
 *
 * (the harness sets up a node_modules shim for @minecraft/server first, see run_tests.sh)
 */

import { log, resetLog, system, world, Entity, Player, overworldDimension } from "@minecraft/server";

const { WEAPONS } = await import("../../grave_sl_by_rap/BP/scripts/weapons.js");
const CD = await import("../../grave_sl_by_rap/BP/scripts/lib/cooldown.js");
const HUD = await import("../../grave_sl_by_rap/BP/scripts/lib/hud.js");
const { dashDirection } = await import("../../grave_sl_by_rap/BP/scripts/lib/mobility.js");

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
  // a spread of victims: close, mid, far, plus one friendly and one undead
  const mobs = [
    new Entity("minecraft:zombie", overworldDimension, { x: 2, y: 70, z: 1 }),
    new Entity("minecraft:skeleton", overworldDimension, { x: -3, y: 70, z: 4 }),
    new Entity("minecraft:creeper", overworldDimension, { x: 7, y: 70, z: -2 }),
    new Entity("minecraft:spider", overworldDimension, { x: 0, y: 70, z: 9 }),
    new Entity("minecraft:cow", overworldDimension, { x: 1, y: 70, z: -1 }),
    new Entity("minecraft:enderman", overworldDimension, { x: 11, y: 70, z: 3 }),
  ];
  overworldDimension.entities.push(...mobs);
  return { player, mobs };
}

function activity() {
  return (
    log.particles.length +
    log.damage.length +
    log.effects.length +
    log.blocks.length +
    log.teleports.length +
    log.lightning.length +
    log.explosions.length +
    log.knockbacks.length
  );
}

/** Drain everything a skill scheduled, so late ticks get executed too. */
function settle(budget = 400) {
  let spun = 0;
  while (system.pending > 0 && spun < budget) {
    system.advance(1);
    spun++;
  }
  return spun;
}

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
    const acts = activity();
    if (acts === 0) fail(`${id}.${ability} produced no observable effect`);
    if (log.particles.length === 0) fail(`${id}.${ability} spawned no particles`);

    // every particle we spawn must carry a colour, otherwise it renders black
    const uncoloured = log.particles.filter(
      (p) => p.id.startsWith("gravesl:") && (!p.vars || !p.vars.color)
    );
    if (uncoloured.length) fail(`${id}.${ability} spawned ${uncoloured.length} untinted particles`);

    rows.push(
      `${id}.${ability}`.padEnd(30) +
        `particles=${String(log.particles.length).padStart(5)}  ` +
        `dmg=${String(log.damage.length).padStart(3)}  ` +
        `fx=${String(log.effects.length).padStart(3)}  ` +
        `blocks=${String(log.blocks.length).padStart(4)}  ` +
        `ticks=${system.currentTick - before}`
    );
  }
}

/* ---------------------------------------------------------------- unit level checks */

// damage floor: this is a legendary set, nothing may drop below 6
for (const [id, w] of Object.entries(WEAPONS)) {
  if (w.damage < 6) fail(`${id} damage ${w.damage} is below 6`);
  if (w.damage > 15) fail(`${id} damage ${w.damage} is above 15`);
  for (const key of ["mobility", "skill1", "skill2", "ultimate"]) {
    if (!w.names[key]) fail(`${id} has no display name for ${key}`);
    if (!w.cooldowns[key]) fail(`${id} has no cooldown for ${key}`);
  }
  if (!Array.isArray(w.color) || w.color.length !== 3) fail(`${id} has no rgb colour triple`);
}

// Wardenlier is the strongest of the set and owns the double shift trigger
const warden = WEAPONS.wardenlier;
if (warden.damage !== Math.max(...Object.values(WEAPONS).map((w) => w.damage))) {
  fail("wardenlier is not the highest damage weapon");
}
if (warden.mobilityTrigger !== "doubleSneak") fail("wardenlier does not use the double shift trigger");
if (warden.hitCombo !== 3) fail("wardenlier hit combo is not 3");

{
  // the three hit combo has to produce lightning plus a 3 second blindness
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
  // the double shift mobility must blind everything within 13 blocks for 10 seconds
  const { player } = makeWorld();
  resetLog();
  warden.mobility(player);
  settle();
  const blinds = log.effects.filter((e) => e.type === "blindness" && e.ticks === 200);
  if (blinds.length < 4) fail(`Gaung Kelam blinded ${blinds.length} targets for 10s, expected 4+`);
  const far = log.effects.find((e) => e.target === "minecraft:enderman");
  if (!far) fail("Gaung Kelam missed the target at 11 blocks (radius should be 13)");
}

{
  // Narasi Sang Dewa Api: half a heart per pulse, out to 10 blocks
  const { player } = makeWorld();
  resetLog();
  WEAPONS.prahara_agni.skill1(player);
  settle();
  const half = log.damage.filter((d) => d.amount === 1);
  if (half.length === 0) fail("Narasi Sang Dewa Api never dealt its 0.5 heart pulse");
  const reached = new Set(log.damage.map((d) => d.target));
  if (!reached.has("minecraft:spider")) fail("Narasi Sang Dewa Api did not reach 9 blocks out");
}

{
  // Neraka: a lava field plus a glass box around the caster
  const { player } = makeWorld();
  resetLog();
  WEAPONS.prahara_agni.skill2(player);
  settle(600);
  const lava = log.blocks.filter((b) => b.type === "minecraft:lava");
  const glass = log.blocks.filter((b) => b.type === "minecraft:glass");
  if (lava.length < 100) fail(`Neraka placed ${lava.length} lava blocks, expected a 10 block field`);
  if (glass.length < 20) fail(`Neraka placed ${glass.length} glass blocks, expected a full cage`);
  const fireRes = log.effects.find((e) => e.type === "fire_resistance");
  if (!fireRes) fail("Neraka did not protect the caster");
}

{
  // Hantaman Raja Api: leap then slam, so we expect upward teleports then an explosion
  const { player } = makeWorld();
  resetLog();
  WEAPONS.prahara_agni.ultimate(player);
  settle(600);
  const rose = log.teleports.some((t, i) => i > 0 && t.loc.y > log.teleports[0].loc.y);
  if (!rose) fail("Hantaman Raja Api did not leap");
  if (log.explosions.length === 0) fail("Hantaman Raja Api did not land an impact");
}

{
  // mobility direction resolution: all four requested directions must be reachable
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
  // and it must still work on a client with no inputInfo at all
  player.inputInfo.getMovementVector = () => {
    throw new Error("unsupported");
  };
  player.getRotation = () => ({ x: 0, y: 0 });
  if (dashDirection(player).label !== "DEPAN") fail("dashDirection broke without inputInfo");
}

{
  // cooldowns must gate a second cast
  const { player } = makeWorld();
  const key = CD.abilityKey("prahara_agni", "ultimate");
  CD.start(player, key, 900);
  if (CD.isReady(player, key)) fail("cooldown did not start");
  if (CD.remaining(player, key) !== 900) fail("cooldown remaining is wrong");
  system.advance(900);
  if (!CD.isReady(player, key)) fail("cooldown never expired");
}

{
  // HUD readout: one icon per ability plus the weapon name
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
  if (text.split("\n").length !== 2) fail("HUD should be two lines");
}

{
  // the performance warning has to actually mention the particle spam and the fx switch
  const { player } = makeWorld();
  resetLog();
  HUD.warn(player);
  const body = log.messages.map((m) => m.text ?? m.title ?? "").join("\n");
  if (!/particle/i.test(body)) fail("warning does not mention particle spam");
  if (!body.includes("gravesl_fx")) fail("warning does not explain how to lower the effects");
}

console.log(rows.join("\n"));
console.log();
if (failures) {
  console.log(`FAILED: ${failures} problem(s)`);
  process.exit(1);
}
console.log(`all ability smoke tests passed (${rows.length} abilities exercised)`);
