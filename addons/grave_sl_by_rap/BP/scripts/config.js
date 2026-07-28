/**
 * grave sl by rap - tunables.
 *
 * Everything a player might reasonably want to change lives here.  Cooldowns are in ticks
 * (20 ticks = 1 second).
 */

export const CONFIG = {
  /**
   * Custom HUD buttons cannot talk to scripts directly, so each button asks the game to
   * select a hotbar slot and the script reads that as a signal, then puts the weapon back.
   * Slot index 6/7/8 are the hotbar keys 7/8/9.
   *
   * Keep your weapon in hotbar slots 1-6 and these three slots act purely as skill buttons.
   */
  triggerSlots: {
    6: "skill1",
    7: "skill2",
    8: "ultimate",
  },

  /** Default cooldowns, in ticks. Individual weapons may override them. */
  cooldowns: {
    mobility: 100, // 5s
    skill1: 240, // 12s
    skill2: 400, // 20s
    ultimate: 900, // 45s
  },

  /**
   * Global particle multiplier. 1 = the full show this addon was designed around.
   * A player can lower it in game without editing files:
   *   /scoreboard objectives add gravesl_fx dummy
   *   /scoreboard players set @s gravesl_fx 2      (0 = full, 1 = medium, 2 = low, 3 = minimum)
   */
  particleDensity: 1.0,
  fxLevelMultiplier: [1.0, 0.6, 0.32, 0.15],
  fxObjective: "gravesl_fx",

  /** Basic (left click) attack: every weapon hits an area, not just the target. */
  basicAttack: {
    radius: 3.6,
    splashFactor: 0.45, // fraction of the weapon's damage dealt to everything else nearby
    cooldownTicks: 8,
  },

  /** How long terrain skills keep their blocks before the original blocks come back. */
  terrain: {
    maxBlocksPerTick: 220, // spread big edits over several ticks so the server keeps up
    lavaDuration: 240, // 12s
    cageDuration: 240,
    hardBlockLimit: 6000, // safety net, never edit more than this in one cast
  },

  /** Mobility dash. */
  dash: {
    ticks: 7,
    speedPerTick: 0.92,
    doubleSneakWindow: 12, // ticks allowed between the two shifts of a double shift
  },

  /** How often the idle glow around a held weapon is drawn. Raise it to calm things down. */
  passiveAuraTicks: 3,

  /** HUD readout above the hotbar. */
  hud: {
    enabled: true,
    refreshTicks: 5,
  },

  /** Show the performance warning the first time a player holds a legendary weapon. */
  showWarning: true,
};

/** Entity types the skills should never target. */
export const IGNORED_TYPES = [
  "minecraft:item",
  "minecraft:xp_orb",
  "minecraft:arrow",
  "minecraft:thrown_trident",
  "minecraft:fishing_hook",
  "minecraft:lightning_bolt",
  "minecraft:area_effect_cloud",
  "minecraft:eye_of_ender_signal",
  "minecraft:ender_crystal",
  "minecraft:painting",
  "minecraft:armor_stand",
  "minecraft:leash_knot",
  "minecraft:boat",
  "minecraft:chest_boat",
  "minecraft:minecart",
  "minecraft:tnt",
  "minecraft:fireball",
  "minecraft:small_fireball",
  "minecraft:snowball",
  "minecraft:egg",
  "minecraft:splash_potion",
  "minecraft:lingering_potion",
  "minecraft:shulker_bullet",
  "minecraft:dragon_fireball",
  "minecraft:wind_charge_projectile",
];
