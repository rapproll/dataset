/**
 * A stand-in for @minecraft/server, just complete enough to execute every ability body.
 *
 * The point is to catch what static checks cannot: typos in property names, abilities that
 * call a helper that does not exist, particle spawns with malformed arguments, scheduled
 * callbacks that throw on the second tick.  Every call is recorded so the harness can assert
 * that a skill actually did something.
 */

export const log = {
  particles: [],
  sounds: [],
  damage: [],
  effects: [],
  blocks: [],
  teleports: [],
  lightning: [],
  explosions: [],
  commands: [],
  actionBars: [],
  messages: [],
  knockbacks: [],
  warnings: [],
  permissions: [],
};

export function resetLog() {
  for (const key of Object.keys(log)) log[key].length = 0;
}

export const EquipmentSlot = { Mainhand: "Mainhand", Offhand: "Offhand" };
export const EntityDamageCause = {
  entityAttack: "entityAttack",
  magic: "magic",
  fire: "fire",
};
export const InputButton = { Jump: "Jump", Sneak: "Sneak" };
export const ButtonState = { Pressed: "Pressed", Released: "Released" };
export const GameMode = { survival: "survival", creative: "creative" };
export const EntityComponentTypes = { Equippable: "minecraft:equippable" };

export class MolangVariableMap {
  constructor() {
    this.values = {};
  }
  setColorRGB(name, color) {
    if (typeof color.red !== "number" || typeof color.green !== "number" || typeof color.blue !== "number") {
      throw new Error(`setColorRGB(${name}) got a malformed colour: ${JSON.stringify(color)}`);
    }
    this.values[name] = color;
  }
  setFloat(name, value) {
    if (typeof value !== "number" || Number.isNaN(value)) {
      throw new Error(`setFloat(${name}) got ${value}`);
    }
    this.values[name] = value;
  }
  setVector3(name, vec) {
    if (!vec || [vec.x, vec.y, vec.z].some((v) => typeof v !== "number" || Number.isNaN(v))) {
      throw new Error(`setVector3(${name}) got ${JSON.stringify(vec)}`);
    }
    this.values[name] = vec;
  }
}

export class BlockPermutation {
  constructor(type) {
    this.type = type;
  }
  static resolve(type) {
    if (typeof type !== "string" || !type.startsWith("minecraft:")) {
      throw new Error(`BlockPermutation.resolve got a bad type: ${type}`);
    }
    return new BlockPermutation(type);
  }
}

function assertVec(where, loc) {
  if (!loc || [loc.x, loc.y, loc.z].some((v) => typeof v !== "number" || Number.isNaN(v))) {
    throw new Error(`${where} got a bad location: ${JSON.stringify(loc)}`);
  }
}

class Block {
  constructor(dim, loc) {
    this.dimension = dim;
    this.location = loc;
    this.typeId = loc.y < 64 ? "minecraft:grass_block" : "minecraft:air";
    this.isAir = loc.y >= 64;
    this.isLiquid = false;
    this.permutation = new BlockPermutation(this.typeId);
  }
  setPermutation(perm) {
    log.blocks.push({ ...this.location, type: perm.type });
    this.permutation = perm;
  }
  setType(type) {
    this.setPermutation(BlockPermutation.resolve(type));
  }
}

class Dimension {
  constructor(id) {
    this.id = id;
    this.entities = [];
  }
  spawnParticle(id, loc, vars) {
    if (typeof id !== "string" || !id.includes(":")) throw new Error(`bad particle id ${id}`);
    assertVec(`spawnParticle(${id})`, loc);
    log.particles.push({ id, loc, vars: vars ? vars.values : null });
  }
  playSound(id, loc, opts) {
    assertVec(`playSound(${id})`, loc);
    log.sounds.push({ id, loc, opts });
  }
  getEntities(query) {
    assertVec("getEntities", query.location);
    return this.entities.filter((e) => {
      const d = Math.hypot(
        e.location.x - query.location.x,
        e.location.y - query.location.y,
        e.location.z - query.location.z
      );
      return d <= (query.maxDistance ?? 1e9);
    });
  }
  getBlock(loc) {
    assertVec("getBlock", loc);
    return new Block(this, { x: Math.floor(loc.x), y: Math.floor(loc.y), z: Math.floor(loc.z) });
  }
  spawnEntity(type, loc) {
    assertVec(`spawnEntity(${type})`, loc);
    if (type === "minecraft:lightning_bolt") log.lightning.push(loc);
    return new Entity(type, this, loc);
  }
  createExplosion(loc, radius, opts) {
    assertVec("createExplosion", loc);
    if (typeof radius !== "number") throw new Error("createExplosion radius must be a number");
    log.explosions.push({ loc, radius, opts });
  }
}

export class Entity {
  constructor(typeId, dimension, location) {
    this.typeId = typeId;
    this.dimension = dimension;
    this.location = { ...location };
    this.id = `${typeId}#${Math.random().toString(36).slice(2, 8)}`;
    this.isValid = true;
    this.health = 20;
    this.maxHealth = 20;
  }
  getVelocity() {
    return { x: 0, y: 0, z: 0 };
  }
  getViewDirection() {
    return { x: 0, y: 0, z: 1 };
  }
  getRotation() {
    return { x: 0, y: 0 };
  }
  applyDamage(amount, opts) {
    if (typeof amount !== "number" || Number.isNaN(amount) || amount < 0) {
      throw new Error(`applyDamage got ${amount}`);
    }
    log.damage.push({ target: this.typeId, amount, cause: opts?.cause });
    this.health = Math.max(0, this.health - amount);
    return true;
  }
  addEffect(type, ticks, opts) {
    if (typeof type !== "string") throw new Error(`addEffect got ${type}`);
    if (typeof ticks !== "number" || ticks < 1 || Number.isNaN(ticks)) {
      throw new Error(`addEffect(${type}) duration ${ticks}`);
    }
    if (opts && typeof opts.amplifier === "number" && (opts.amplifier < 0 || opts.amplifier > 255)) {
      throw new Error(`addEffect(${type}) amplifier ${opts.amplifier}`);
    }
    log.effects.push({ target: this.typeId, type, ticks, amplifier: opts?.amplifier ?? 0 });
  }
  setOnFire(seconds) {
    if (typeof seconds !== "number" || seconds < 1) throw new Error(`setOnFire ${seconds}`);
    return true;
  }
  applyKnockback(a, b) {
    if (typeof a !== "object" || typeof a.x !== "number" || typeof a.z !== "number") {
      throw new Error("applyKnockback expects ({x,z}, vertical)");
    }
    if (typeof b !== "number") throw new Error("applyKnockback vertical must be a number");
    log.knockbacks.push({ target: this.typeId, h: a, v: b });
  }
  getComponent(name) {
    if (name === "minecraft:health") {
      return {
        currentValue: this.health,
        effectiveMax: this.maxHealth,
        setCurrentValue: (v) => {
          if (typeof v !== "number" || Number.isNaN(v)) throw new Error(`setCurrentValue ${v}`);
          this.health = v;
        },
      };
    }
    return undefined;
  }
  teleport(loc, opts) {
    assertVec("teleport", loc);
    log.teleports.push({ loc, opts });
    this.location = { ...loc };
    return true;
  }
  runCommand(cmd) {
    if (typeof cmd !== "string" || !cmd.length) throw new Error("runCommand needs a string");
    log.commands.push(cmd);
    return { successCount: 1 };
  }
}

export class Player extends Entity {
  constructor(dimension, location) {
    super("minecraft:player", dimension, location);
    this.selectedSlotIndex = 0;
    this.isSneaking = false;
    this.isOnGround = true;
    this.onScreenDisplay = {
      setActionBar: (t) => {
        if (typeof t !== "string") throw new Error("setActionBar needs a string");
        log.actionBars.push(t);
      },
      setTitle: (t, o) => log.messages.push({ title: t, opts: o }),
    };
    this.inputInfo = {
      getButtonState: () => ButtonState.Released,
      getMovementVector: () => ({ x: 0, y: 0 }),
    };
    this.permissions = { Movement: true, Camera: true };
    this.inputPermissions = {
      setPermissionCategory: (cat, on) => {
        if (typeof cat !== "string") throw new Error("permission category must be a string");
        this.permissions[cat] = on;
        log.permissions.push({ player: this.id, cat, on });
      },
      isPermissionCategoryEnabled: (cat) => this.permissions[cat] !== false,
    };
  }
  sendMessage(text) {
    if (typeof text !== "string") throw new Error("sendMessage needs a string");
    log.messages.push({ text });
  }
  playSound(id, opts) {
    log.sounds.push({ id, opts });
  }
}

/* ------------------------------------------------------------------ scheduler */

const overworld = new Dimension("minecraft:overworld");

class Scheduler {
  constructor() {
    this.currentTick = 0;
    this.timeouts = []; // { at, fn }
    this.intervals = new Map(); // handle -> { every, next, fn }
    this.nextHandle = 1;
  }
  runTimeout(fn, ticks) {
    const handle = this.nextHandle++;
    this.timeouts.push({ at: this.currentTick + Math.max(0, ticks | 0), fn, handle });
    return handle;
  }
  runInterval(fn, ticks) {
    const handle = this.nextHandle++;
    const every = Math.max(1, ticks | 0);
    this.intervals.set(handle, { every, next: this.currentTick + every, fn });
    return handle;
  }
  run(fn) {
    return this.runTimeout(fn, 0);
  }
  clearRun(handle) {
    this.intervals.delete(handle);
    this.timeouts = this.timeouts.filter((t) => t.handle !== handle);
  }
  /** Advances the clock, running everything that is due. Throws propagate to the harness. */
  advance(ticks) {
    for (let i = 0; i < ticks; i++) {
      this.currentTick++;
      const due = this.timeouts.filter((t) => t.at <= this.currentTick);
      this.timeouts = this.timeouts.filter((t) => t.at > this.currentTick);
      for (const t of due) t.fn();
      for (const [, iv] of this.intervals) {
        if (iv.next <= this.currentTick) {
          iv.next = this.currentTick + iv.every;
          iv.fn();
        }
      }
    }
  }
  get pending() {
    return this.timeouts.length + this.intervals.size;
  }
}

export const system = new Scheduler();

export const registeredCommands = new Map();
system.beforeEvents = {
  startup: {
    subscribe: (fn) =>
      fn({
        customCommandRegistry: {
          registerCommand: (def, handler) => {
            if (!def.name.includes(":")) throw new Error(`command ${def.name} needs a namespace`);
            if (def.enums) throw new Error("custom command enums are not allowed");
            registeredCommands.set(def.name, { def, handler });
          },
        },
      }),
  },
};

const objectives = new Map();

export const world = {
  scoreboard: {
    getObjective: (id) => objectives.get(id),
    addObjective: (id, display) => {
      const obj = { id, display, scores: new Map(), getScore: (p) => obj.scores.get(p.id) };
      objectives.set(id, obj);
      return obj;
    },
  },
  getDimension: () => overworld,
  getAllPlayers: () => overworld.entities.filter((e) => e instanceof Player),
  afterEvents: {
    entityHitEntity: { subscribe: (fn) => (world._hit = fn) },
    playerLeave: { subscribe: (fn) => (world._leave = fn) },
    playerSpawn: { subscribe: (fn) => (world._spawn = fn) },
    itemUse: { subscribe: (fn) => (world._itemUse = fn) },
    playerInteractWithBlock: { subscribe: (fn) => (world._interact = fn) },
  },
  beforeEvents: {},
};

export const overworldDimension = overworld;

export const console_ = console;
