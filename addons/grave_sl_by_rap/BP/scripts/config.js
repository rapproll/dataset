/**
 * grave sl by rap - tunables.
 *
 * Cooldowns and durations are in ticks (20 ticks = 1 second).
 */

export const CONFIG = {
  /**
   * How skills are triggered.
   *
   * The default channel costs nothing from the inventory: the three HUD buttons send the
   * game's own `use` action, each with a different modifier held at the same time, and the
   * script reads that combination.
   *
   *   skill 1    use                     (tap / right click)
   *   skill 2    sneak + use
   *   ultimate   jump + use, or look up (pitch <= -55) + use
   *   mobility   sneak + jump
   *
   * If the buttons ever stop reaching the script on a future version, flip `hotbarFallback`
   * on: selecting hotbar slot 7/8/9 then fires skill 1/2/ultimate and the script hands the
   * weapon straight back. Off by default because it takes over three hotbar keys.
   */
  triggers: {
    lookUpPitch: -55,
    jumpLatchTicks: 6, // a button press sends jump and use in the same frame
    useCooldownTicks: 4, // debounce, touch controls can fire use twice
    mobilityLockoutTicks: 6, // stops a button's jump from also firing the dash
  },
  hotbarFallback: false,
  hotbarSlots: { 6: "skill1", 7: "skill2", 8: "ultimate" },

  /** Default cooldowns, in ticks. Individual weapons override them. */
  cooldowns: {
    mobility: 100, // 5s
    skill1: 240, // 12s
    skill2: 400, // 20s
    ultimate: 900, // 45s
  },

  /** Ultimate cutscenes. */
  cutscene: {
    enabled: true,
    radius: 40, // everything inside is locked down, outsiders cannot walk in
    minPlayersFreeze: 0,
  },

  /**
   * Global particle multiplier. Level 0 is the full show this addon was designed around.
   * Change it in game with `/gravesl:fx 2`.
   */
  particleDensity: 1.0,
  fxLevelMultiplier: [1.0, 0.6, 0.32, 0.15],

  /** Basic (left click) attack: every weapon hits an area, not just the target. */
  basicAttack: {
    radius: 3.6,
    splashFactor: 0.45,
    cooldownTicks: 8,
  },

  /** How long terrain skills keep their blocks before the original blocks come back. */
  terrain: {
    maxBlocksPerTick: 220,
    lavaDuration: 240,
    cageDuration: 240,
    hardBlockLimit: 6000,
  },

  /** Mobility dash. */
  dash: {
    ticks: 7,
    speedPerTick: 0.92,
    doubleSneakWindow: 12,
  },

  /** How often the idle glow around a held weapon is drawn. Raise it to calm things down. */
  passiveAuraTicks: 4,

  /** HUD readout above the hotbar. */
  hud: {
    enabled: true,
    refreshTicks: 5,
  },

  /** Show the performance warning the first time a player holds a legendary weapon. */
  showWarning: true,

  /** Extra logging to the content log, readable with /gravesl:diag. */
  debug: true,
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
