#!/usr/bin/env python3
"""Cross-checks every identifier the packs reference against the files that define them.

Catches the failure modes that only show up as a silently invisible item in game:
a missing icon key, an attachable pointing at a geometry that is not there, a weapon with
no ability, a particle id the scripts spawn but the pack never defines.
"""

import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ADDON = os.path.abspath(os.path.join(HERE, "..", "grave_sl_by_rap"))
BP = os.path.join(ADDON, "BP")
RP = os.path.join(ADDON, "RP")

sys.path.insert(0, HERE)
from weapon_meta import WEAPONS  # noqa: E402

# Particle ids known to exist in Bedrock. Anything the scripts spawn has to be in here, so a
# typo shows up in CI instead of as a silently missing effect in game.
VANILLA_PARTICLES = {
    "minecraft:basic_flame_particle",
    "minecraft:basic_smoke_particle",
    "minecraft:basic_crit_particle",
    "minecraft:critical_hit_emitter",
    "minecraft:campfire_smoke_particle",
    "minecraft:huge_explosion_emitter",
    "minecraft:large_explosion",
    "minecraft:lava_particle",
    "minecraft:mobflame_single",
    "minecraft:snowflake_particle",
    "minecraft:ice_evaporation_emitter",
    "minecraft:electric_spark_particle",
    "minecraft:sculk_soul_particle",
    "minecraft:sculk_charge_pop_particle",
    "minecraft:soul_particle",
    "minecraft:sonic_explosion",
    "minecraft:totem_particle",
    "minecraft:heart_particle",
    "minecraft:villager_happy",
    "minecraft:villager_angry",
    "minecraft:endrod",
    "minecraft:enchanting_table_particle",
    "minecraft:portal_reverse_particle",
    "minecraft:dragon_breath_fire",
    "minecraft:redstone_ore_dust_particle",
    "minecraft:water_splash_particle",
}

problems = []
notes = []


def load(path):
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    # vanilla-style UI files allow // comments; strip them before parsing
    text = re.sub(r"^\s*//.*$", "", text, flags=re.M)
    return json.loads(text)


def check_json_parses():
    for root, _dirs, files in os.walk(ADDON):
        for name in files:
            if not name.endswith(".json"):
                continue
            path = os.path.join(root, name)
            try:
                load(path)
            except Exception as exc:
                problems.append("bad JSON: %s (%s)" % (os.path.relpath(path, ADDON), exc))


def check_items():
    tex = load(os.path.join(RP, "textures/item_texture.json"))["texture_data"]
    ids = set()
    for wid, name, colour, damage, element, lore in WEAPONS:
        path = os.path.join(BP, "items", wid + ".json")
        if not os.path.exists(path):
            problems.append("missing item file for %s" % wid)
            continue
        item = load(path)["minecraft:item"]
        ident = item["description"]["identifier"]
        ids.add(ident)
        comps = item["components"]

        if "minecraft:durability" in comps:
            problems.append("%s has a durability component; it must be unbreakable" % wid)
        if comps.get("minecraft:damage") != damage:
            problems.append("%s damage is %s, expected %s" % (wid, comps.get("minecraft:damage"), damage))
        if damage < 6:
            problems.append("%s damage %d is below the legendary floor of 6" % (wid, damage))
        icon = comps["minecraft:icon"]["textures"]["default"]
        if icon not in tex:
            problems.append("%s icon key %s is not in item_texture.json" % (wid, icon))
        else:
            rel = tex[icon]["textures"] + ".png"
            if not os.path.exists(os.path.join(RP, rel)):
                problems.append("%s icon texture missing: %s" % (wid, rel))
        if "menu_category" not in item["description"]:
            problems.append("%s has no menu_category, so it will not show in creative" % wid)
    return ids


def check_no_recipes():
    for root, _dirs, files in os.walk(BP):
        for name in files:
            if "recipe" in name.lower() or "recipes" in root.lower():
                problems.append("recipe file present, weapons must be creative only: %s" % name)


def check_attachables(item_ids):
    geos = {}
    for name in os.listdir(os.path.join(RP, "models/entity")):
        data = load(os.path.join(RP, "models/entity", name))
        for geo in data["minecraft:geometry"]:
            desc = geo["description"]
            geos[desc["identifier"]] = geo
            bones = {b["name"] for b in geo["bones"]}
            if "weapon" not in bones:
                problems.append("%s has no 'weapon' bone" % name)
            if "rightItem" not in bones:
                problems.append("%s is missing the rightItem bone it parents to" % name)
            cubes = sum(len(b.get("cubes", [])) for b in geo["bones"])
            if cubes == 0:
                problems.append("%s has no cubes" % name)
            notes.append("%-34s %4d cubes" % (desc["identifier"], cubes))

    anims = load(os.path.join(RP, "animations/gravesl_weapons.animation.json"))["animations"]

    seen_ids = set()
    for name in os.listdir(os.path.join(RP, "attachables")):
        att = load(os.path.join(RP, "attachables", name))["minecraft:attachable"]["description"]
        seen_ids.add(att["identifier"])
        if att["identifier"] not in item_ids:
            problems.append("attachable %s does not match any item" % att["identifier"])
        geo = att["geometry"]["default"]
        if geo not in geos:
            problems.append("attachable %s points at missing geometry %s" % (name, geo))
        for anim in att["animations"].values():
            if anim not in anims:
                problems.append("attachable %s references missing animation %s" % (name, anim))
        for key, rel in att["textures"].items():
            if rel.startswith("textures/gravesl") and not os.path.exists(
                os.path.join(RP, rel + ".png")
            ):
                problems.append("attachable %s texture missing: %s" % (name, rel))
    for ident in item_ids - seen_ids:
        problems.append("item %s has no attachable, it will render as a flat sprite" % ident)


def check_particles():
    """The pack ships no particle files any more: every effect uses a vanilla particle id.

    Bedrock rejected the Molang vector variables the custom definitions relied on
    (`unable to find member variable .x`), so the whole custom particle layer was removed.
    This check makes sure it stays removed and that the ids the scripts spawn are real.
    """
    if os.path.isdir(os.path.join(RP, "particles")):
        problems.append("RP/particles exists again; effects must use vanilla particle ids only")

    src_dir = os.path.join(BP, "scripts")
    used = set()
    for root, _dirs, files in os.walk(src_dir):
        for name in files:
            if not name.endswith(".js"):
                continue
            src = open(os.path.join(root, name), encoding="utf-8").read()
            used.update(re.findall(r'"(minecraft:[a-z_0-9]+(?:particle|emitter|explosion))"', src))
            # `gravesl:` also prefixes item ids and command names, so only flag the ones
            # actually handed to a particle spawn
            leftovers = set(re.findall(r'(?:spawnParticle|FX\.p)\(\s*\w+,\s*"(gravesl:[a-z_]+)"', src))
            for bad in sorted(leftovers):
                problems.append("script still spawns removed custom particle %s" % bad)

    unknown = sorted(used - VANILLA_PARTICLES)
    for ident in unknown:
        problems.append("particle id not in the known vanilla list: %s" % ident)
    notes.append("vanilla particle ids referenced: %d" % len(used))


def check_weapons_script():
    src = open(os.path.join(BP, "scripts/weapons.js"), encoding="utf-8").read()
    for wid, name, colour, damage, element, lore in WEAPONS:
        block = re.search(r"\n  %s: \{(.*?)\n  \},\n" % wid, src, re.S)
        if not block:
            problems.append("weapons.js has no entry for %s" % wid)
            continue
        body = block.group(1)
        for ability in ("basic", "mobility", "skill1", "skill2", "ultimate"):
            if not re.search(r"\n    %s\(player" % ability, body):
                problems.append("%s is missing its %s() implementation" % (wid, ability))
        if ("damage: %d," % damage) not in body:
            problems.append("%s damage in weapons.js does not match the item (%d)" % (wid, damage))


def check_manifests():
    bp = load(os.path.join(BP, "manifest.json"))
    rp = load(os.path.join(RP, "manifest.json"))
    uuids = [bp["header"]["uuid"], rp["header"]["uuid"]] + [
        m["uuid"] for m in bp["modules"] + rp["modules"]
    ]
    if len(set(uuids)) != len(uuids):
        problems.append("duplicate UUIDs across manifests")
    script = [m for m in bp["modules"] if m["type"] == "script"]
    if not script:
        problems.append("behaviour pack has no script module")
    elif not os.path.exists(os.path.join(BP, script[0]["entry"])):
        problems.append("script entry point %s does not exist" % script[0]["entry"])
    deps = {d.get("module_name") for d in bp.get("dependencies", [])}
    if "@minecraft/server" not in deps:
        problems.append("behaviour pack does not depend on @minecraft/server")
    if not any(d.get("uuid") == rp["header"]["uuid"] for d in bp.get("dependencies", [])):
        problems.append("behaviour pack does not depend on the resource pack")


def panel_def_base(buttons):
    for key in buttons:
        if key.startswith("skill_button@"):
            return key
    return ""


def check_ui():
    defs = load(os.path.join(RP, "ui/_ui_defs.json"))["ui_defs"]
    for rel in defs:
        if not os.path.exists(os.path.join(RP, rel)):
            problems.append("_ui_defs lists a missing file: %s" % rel)
    buttons = load(os.path.join(RP, "ui/gravesl_buttons.json"))
    panel = buttons["skill_panel@gravesl_ui.settings"]

    # each button sends `use` plus a modifier; the script reads the combination, so the
    # inventory is never touched
    # hud_screen only routes the actions vanilla itself uses there, and hotbar slot selection
    # is the only one of those a script can observe - `use`/`jump`/`sneak` are engine side
    # touch controls, not JSON UI, so a button cannot send them.
    expected = ["button.slot_7", "button.slot_8", "button.slot_9"]
    got = []
    for ctrl in panel["controls"]:
        spec = list(ctrl.values())[0]
        got.append(spec["$button_action"])
        if not os.path.exists(os.path.join(RP, spec["$face_texture"] + ".png")):
            problems.append("button texture missing: %s" % spec["$face_texture"])
    if got != expected:
        problems.append("button actions %s, expected %s" % (got, expected))
    base = panel_def_base(buttons)
    if "light_content_button" not in base:
        problems.append("skill_button must extend common_buttons.light_content_button: %s" % base)

    # buttons must sit on the left, per the request
    anchor = panel.get("$gravesl_anchor|default") or buttons["settings"]["$gravesl_anchor|default"]
    if "left" not in anchor:
        problems.append("skill buttons are anchored %s, they should be on the left" % anchor)
    for key in ("$gravesl_skill1_xy", "$gravesl_skill2_xy", "$gravesl_ultimate_xy"):
        if buttons["settings"][key + "|default"][0] < 0:
            problems.append("%s has a negative x, which pushes it off the left edge" % key)

    # and the script has to actually read the use action
    main = open(os.path.join(BP, "scripts/main.js"), encoding="utf-8").read()
    if "afterEvents.itemUse" not in main:
        problems.append("main.js does not subscribe to itemUse, so the buttons do nothing")
    for ability in ("skill1", "skill2", "ultimate"):
        if '"%s"' % ability not in main:
            problems.append("main.js never resolves a use into %s" % ability)
    cfg = open(os.path.join(BP, "scripts/config.js"), encoding="utf-8").read()
    for slot, ability in ((6, "skill1"), (7, "skill2"), (8, "ultimate")):
        if not re.search(r"%d:\s*\"%s\"" % (slot, ability), cfg):
            problems.append("config buttonChannel is missing %d -> %s" % (slot, ability))

    # the readout has to sit out of the way, top right next to the menu buttons
    hud = load(os.path.join(RP, "ui/hud_screen.json"))
    bar = next((v for k, v in hud.items() if k.startswith("hud_actionbar_text")), None)
    if not bar:
        problems.append("hud_screen.json does not reposition hud_actionbar_text")
    elif "top_right" not in str(bar.get("$gravesl_hud_anchor|default", hud.get("gravesl_hud_settings", {}).get("$gravesl_hud_anchor|default", ""))):
        problems.append("the cooldown readout is not anchored top_right")

    if os.path.exists(os.path.join(RP, "ui/_global_variables.json")):
        problems.append(
            "ui/_global_variables.json would override the vanilla file; keep settings in "
            "gravesl_buttons.json instead"
        )


def check_glyphs():
    path = os.path.join(RP, "font/glyph_E1.png")
    if not os.path.exists(path):
        problems.append("font/glyph_E1.png missing, HUD icons would render as boxes")
        return
    from PIL import Image

    with Image.open(path) as im:
        if im.size[0] != im.size[1] or im.size[0] % 16:
            problems.append("glyph_E1.png must be a square 16x16 grid, got %s" % (im.size,))

    hud = open(os.path.join(BP, "scripts/lib/hud.js"), encoding="utf-8").read()
    for code in re.findall(r"\\u(e1[0-9a-f]{2})", hud, re.I):
        index = int(code, 16) - 0xE100
        if not 0 <= index < 256:
            problems.append("hud.js uses \\u%s which is outside glyph_E1" % code)


def main():
    check_json_parses()
    ids = check_items()
    check_no_recipes()
    check_attachables(ids)
    check_particles()
    check_weapons_script()
    check_manifests()
    check_ui()
    check_glyphs()

    for line in notes:
        print("  " + line)
    print()
    if problems:
        print("FAILED (%d)" % len(problems))
        for p in problems:
            print("  x " + p)
        return 1
    print("all checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
