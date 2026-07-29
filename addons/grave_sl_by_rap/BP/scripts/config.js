/**
 * grave sl by rap - tunables.
 *
 * Cooldowns and durations are in ticks (20 ticks = 1 second).
 */

export const CONFIG = {
  /**
   * How skills are triggered. There are two independent channels and both are on.
   *
   * 1. HAND COMBOS - cost nothing at all, work on every device:
   *      skill 1    use                                  (tap use / right click)
   *      skill 2    sneak + use
   *      ultimate   jump + use, or look up (pitch <= -55) + use
   *      mobility   sneak + jump
   *
   * 2. HUD BUTTONS - the three on-screen buttons.
   *    JSON UI can only send actions that hud_screen itself routes, and the hotbar slot
   *    selection is the only one of those a script can observe: `use`, `jump` and `sneak`
   *    are engine-side touch controls, not JSON UI, so a button cannot send them.
   *    So each button selects a hotbar slot and the script reads that as a press, then hands
   *    the weapon straight back the same tick.
   *
   *    Nothing is ever moved, swapped or lost - items stay in slots 7/8/9 and stay usable.
   *    The only effect is that while a Grave SL weapon is in hand, tapping hotbar 7/8/9
   *    fires a skill instead of switching. Put the weapon away and they behave normally.
   *    Set `buttonChannel.enabled` to false to give those three keys back unconditionally;
   *    the hand combos above keep working.
   */
  triggers: {
    lookUpPitch: -55,
    jumpLatchTicks: 6,
    useCooldownTicks: 4, // debounce, touch controls can fire use twice
    mobilityLockoutTicks: 6, // stops a skill cast from also firing the dash
  },
  buttonChannel: {
    enabled: true,
    slots: { 6: "skill1", 7: "skill2", 8: "ultimate" }, // hotbar keys 7, 8, 9
  },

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
