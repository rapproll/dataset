#!/usr/bin/env python3
"""
Blades Of Majestica (Java resource pack)  ->  Minecraft Bedrock addon assets.

For every weapon in ROSTER this script produces:
  * RP/models/entity/<id>.geo.json      voxel geometry converted from the Java item model
  * RP/attachables/<id>.attachable.json first/third person held rendering
  * RP/textures/gravesl/weapons/<id>.png   the source sheet (used by the geometry UVs)
  * RP/textures/gravesl/weapons/<id>_icon.png  a flat front view rebuilt from the model,
                                               used as the inventory icon
and it rewrites RP/textures/item_texture.json.

Conversion notes
----------------
Java item models live in a 0..16 space whose origin is a block corner, and their face UVs
are also expressed in 0..16 regardless of the real texture size.  Bedrock geometry uses
`origin` (minimum corner) + `size`, pixel UVs, and puts the bone pivot wherever we say.

Axes
----
Java *block/item* models use absolute world axes.  Bedrock geometry uses the same axes an
entity model does, and an entity model is drawn with a 180 degree yaw flip relative to the
world - you can see it in the player skeleton, whose rightArm sits at x=-5 in both editions.
So Bedrock X and Z both point the opposite way to a Java item model:

    origin = [ center_x - to.x , from.y - grip_y , center_z - to.z ]
    size   = to - from

That is a 180 degree rotation, not a mirror, so the weapon keeps its handedness - but the
faces swap in pairs (north<->south, east<->west) and rotations about X and Z change sign.
Getting this wrong is what makes a converted weapon sit backwards in the hand.

    uv     = [u1 * tex/16, v1 * tex/16]          (per face)
    uv_size= [(u2-u1) * tex/16, (v2-v1) * tex/16]  (negative flips, which Bedrock honours)

`grip_y` drops the model so that y=0 sits roughly where the hand grips it, which lets the
attachable animation stay simple (rotate + scale only).
"""

import json
import os
import shutil
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ADDON = os.path.abspath(os.path.join(HERE, "..", "grave_sl_by_rap"))
REF = sys.argv[1] if len(sys.argv) > 1 else "/tmp/blades_ref"
JAVA_MODELS = os.path.join(REF, "assets/minecraft/models/item")
JAVA_TEX = os.path.join(REF, "assets/minecraft/textures")

NS = "gravesl"
FACES = ["north", "south", "east", "west", "up", "down"]

# X and Z flip between a Java item model and Bedrock geometry, so each face lands on the
# opposite side of the cube.
FACE_SWAP = {
    "north": "south",
    "south": "north",
    "east": "west",
    "west": "east",
    "up": "up",
    "down": "down",
}

# Cube-less copy of the player skeleton.  Bedrock feeds the holder's animated transforms into
# attachable bones with these names, which is what makes the weapon follow the arm.
PLAYER_SKELETON = [
    {"name": "root", "pivot": [0, 0, 0]},
    {"name": "waist", "parent": "root", "pivot": [0, 12, 0]},
    {"name": "body", "parent": "waist", "pivot": [0, 24, 0]},
    {"name": "head", "parent": "body", "pivot": [0, 24, 0]},
    {"name": "leftArm", "parent": "body", "pivot": [5, 22, 0]},
    {"name": "leftItem", "parent": "leftArm", "pivot": [6, 15, 1]},
    {"name": "rightArm", "parent": "body", "pivot": [-5, 22, 0]},
    {"name": "rightItem", "parent": "rightArm", "pivot": [-6, 15, 1]},
    {"name": "leftLeg", "parent": "root", "pivot": [1.9, 12, 0]},
    {"name": "rightLeg", "parent": "root", "pivot": [-1.9, 12, 0]},
]

# rightItem's pivot: putting the weapon bone here anchors the grip to the hand in every pose.
HAND = [-6, 15, 1]

# id                 java model                java texture                     grip fraction
ROSTER = [
    ("prahara_agni",  "pheonixgrace",             "pheonix_grace",              0.16),
    ("wardenlier",    "sculkscythe",              "sculk_scythe",               0.18),
    ("kalabeku",      "frostscythe",              "frostscythe",                0.18),
    ("guntur_wisesa", "sentinels_will",           "sentinels_will",             0.14),
    ("cahaya_nirwana", "divine_justice",          "divine_justice",             0.14),
    ("bisa_halimun",  "aciddemon",                "aciddemon",                  0.14),
    ("nadi_darah",    "crescentrose",             "crescent_rose",              0.20),
    ("sumpah_firaun", "pharaohs_treasure",        "bladeofanubis",              0.16),
    ("amuk_rimba",    "forest_guardian_glaive",   "forest_guardian_glaive",     0.18),
    ("lorong_kosmos", "mythicblade",              "mythic_blade",               0.14),
    ("murka_iblis",   "demonlordsgreataxe",       "demonlordgreataxe",          0.18),
]


def load_java(model_name):
    with open(os.path.join(JAVA_MODELS, model_name + ".json")) as fh:
        return json.load(fh)


def bounds(elements):
    lo = [1e9] * 3
    hi = [-1e9] * 3
    for el in elements:
        for i in range(3):
            lo[i] = min(lo[i], el["from"][i], el["to"][i])
            hi[i] = max(hi[i], el["from"][i], el["to"][i])
    return lo, hi


def convert_geometry(weapon_id, model, tex_w, tex_h, grip_frac):
    """Java elements -> a single-bone Bedrock geometry."""
    elements = model["elements"]
    lo, hi = bounds(elements)
    height = hi[1] - lo[1]
    grip_y = lo[1] + grip_frac * height
    cx = (lo[0] + hi[0]) / 2.0
    cz = (lo[2] + hi[2]) / 2.0
    sx, sy = tex_w / 16.0, tex_h / 16.0

    cubes = []
    dropped_faces = 0
    for el in elements:
        f, t = el["from"], el["to"]
        size = [round(t[i] - f[i], 5) for i in range(3)]
        if min(size) <= 0:
            # Bedrock will not render a zero-thickness cube; give it a sliver instead.
            size = [s if s > 0 else 0.01 for s in size]
        cube = {
            # X and Z are flipped: the minimum corner in Bedrock space comes from `to`
            "origin": [round(cx - t[0], 5), round(f[1] - grip_y, 5), round(cz - t[2], 5)],
            "size": size,
        }
        uv = {}
        for face in FACES:
            data = el.get("faces", {}).get(face)
            if not data or "uv" not in data:
                continue
            if data.get("rotation"):
                dropped_faces += 1  # Bedrock per-face UV has no rotation field
            u1, v1, u2, v2 = data["uv"]
            uv[FACE_SWAP[face]] = {
                "uv": [round(u1 * sx, 4), round(v1 * sy, 4)],
                "uv_size": [round((u2 - u1) * sx, 4), round((v2 - v1) * sy, 4)],
            }
        if uv:
            cube["uv"] = uv
        rot = el.get("rotation")
        if rot and rot.get("angle"):
            o = rot["origin"]
            cube["pivot"] = [round(cx - o[0], 5), round(o[1] - grip_y, 5), round(cz - o[2], 5)]
            axis = {"x": 0, "y": 1, "z": 2}[rot["axis"]]
            r = [0, 0, 0]
            # the 180 degree yaw flip conjugates the rotation: X and Z change sign, Y does not
            r[axis] = rot["angle"] * (1 if axis == 1 else -1)
            cube["rotation"] = r
        cubes.append(cube)

    # The weapon bone hangs off `rightItem` of a copy of the player skeleton, so the holder's
    # own animations drive it (Bedrock matches these bones by name).  Because the bone's
    # animated position equals rightItem's pivot, the grip stays glued to the hand in every
    # pose, and the animation's rotation happens around the grip itself.
    bones = [{"name": "weapon", "parent": "rightItem", "pivot": [0, 0, 0], "cubes": cubes}]
    bones += PLAYER_SKELETON

    geo = {
        "format_version": "1.16.0",
        "minecraft:geometry": [
            {
                "description": {
                    "identifier": "geometry.%s.%s" % (NS, weapon_id),
                    "texture_width": tex_w,
                    "texture_height": tex_h,
                    "visible_bounds_width": 8,
                    "visible_bounds_height": 8,
                    "visible_bounds_offset": [0, 1, 0],
                },
                "bones": bones,
            }
        ],
    }
    return geo, height, dropped_faces


def render_icon(model, tex_path, out_path, size=128):
    """Rebuild a flat front view of the voxel model so the inventory icon looks assembled."""
    sheet = Image.open(tex_path).convert("RGBA")
    tw, th = sheet.size
    ppu = size / 16.0  # pixels per model unit
    # models are not confined to 0..16, so size the working canvas to the real bounds
    lo, hi = bounds(model["elements"])
    work = Image.new(
        "RGBA",
        (
            max(1, int(round((hi[0] - lo[0]) * ppu)) + 2),
            max(1, int(round((hi[1] - lo[1]) * ppu)) + 2),
        ),
        (0, 0, 0, 0),
    )

    # back to front so nearer slices win
    for el in sorted(model["elements"], key=lambda e: min(e["from"][2], e["to"][2])):
        face = el.get("faces", {}).get("south") or el.get("faces", {}).get("north")
        if not face or "uv" not in face:
            continue
        u1, v1, u2, v2 = face["uv"]
        px1, py1 = u1 / 16.0 * tw, v1 / 16.0 * th
        px2, py2 = u2 / 16.0 * tw, v2 / 16.0 * th
        box = (
            int(round(min(px1, px2))),
            int(round(min(py1, py2))),
            max(int(round(max(px1, px2))), int(round(min(px1, px2))) + 1),
            max(int(round(max(py1, py2))), int(round(min(py1, py2))) + 1),
        )
        piece = sheet.crop(box)
        if px1 > px2:
            piece = piece.transpose(Image.FLIP_LEFT_RIGHT)
        if py1 > py2:
            piece = piece.transpose(Image.FLIP_TOP_BOTTOM)

        x0 = min(el["from"][0], el["to"][0])
        x1 = max(el["from"][0], el["to"][0])
        y0 = min(el["from"][1], el["to"][1])
        y1 = max(el["from"][1], el["to"][1])
        dx = max(1, int(round((x1 - x0) * ppu)))
        dy = max(1, int(round((y1 - y0) * ppu)))
        piece = piece.resize((dx, dy), Image.NEAREST)
        # model +y is up, image +y is down
        work.alpha_composite(
            piece,
            (int(round((x0 - lo[0]) * ppu)), int(round((hi[1] - y1) * ppu))),
        )

    # trim + re-fit so every icon fills the slot evenly
    canvas = work
    bbox = canvas.getbbox()
    if bbox:
        crop = canvas.crop(bbox)
        pad = size - 8
        scale = min(pad / crop.width, pad / crop.height)
        crop = crop.resize(
            (max(1, int(crop.width * scale)), max(1, int(crop.height * scale))), Image.NEAREST
        )
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        canvas.alpha_composite(crop, ((size - crop.width) // 2, (size - crop.height) // 2))
    canvas.save(out_path)


def attachable(weapon_id):
    return {
        "format_version": "1.10.0",
        "minecraft:attachable": {
            "description": {
                "identifier": "%s:%s" % (NS, weapon_id),
                "materials": {
                    "default": "entity_alphatest",
                    "enchanted": "entity_alphatest_glint",
                },
                "textures": {
                    "default": "textures/gravesl/weapons/%s" % weapon_id,
                    "enchanted": "textures/misc/enchanted_item_glint",
                },
                "geometry": {"default": "geometry.%s.%s" % (NS, weapon_id)},
                "animations": {
                    "hold_first_person": "animation.%s.%s.hold_first_person" % (NS, weapon_id),
                    "hold_third_person": "animation.%s.%s.hold_third_person" % (NS, weapon_id),
                },
                "scripts": {
                    "animate": [
                        {"hold_first_person": "c.is_first_person"},
                        {"hold_third_person": "!c.is_first_person"},
                    ]
                },
                "render_controllers": ["controller.render.item_default"],
            }
        },
    }


# Hold pose. Position == rightItem's pivot, so the grip sits in the hand and the rotation
# pivots around the grip itself.
#
# The blade runs along +Y in model space. Bedrock's arm bones swing forward on NEGATIVE X
# (see animation.player.holding, which uses "-this * 0.5 - 18.0" on rightarm), which means a
# child bone's +Y tips forward on POSITIVE X. The first build used -22 and the weapon leaned
# backwards over the shoulder - in first person only the grip stayed on screen. Tilting
# forward instead lays the blade diagonally across the view, the way vanilla holds items.
POSE_THIRD_PERSON = [48, 90, 0]
POSE_FIRST_PERSON = [72, 90, 0]


def hold_animations(weapon_id, scale):
    return {
        "animation.%s.%s.hold_third_person" % (NS, weapon_id): {
            "loop": True,
            "bones": {
                "weapon": {
                    "position": HAND,
                    "rotation": POSE_THIRD_PERSON,
                    "scale": round(scale, 3),
                }
            },
        },
        "animation.%s.%s.hold_first_person" % (NS, weapon_id): {
            "loop": True,
            "bones": {
                "weapon": {
                    "position": HAND,
                    "rotation": POSE_FIRST_PERSON,
                    "scale": round(scale * 0.62, 3),
                }
            },
        },
    }


def main():
    tex_entries = {}
    animations = {}
    lines = []
    for weapon_id, model_name, tex_name, grip in ROSTER:
        model = load_java(model_name)
        src_tex = os.path.join(JAVA_TEX, "item", tex_name + ".png")
        with Image.open(src_tex) as im:
            tw, th = im.size

        # texture used by the geometry UVs
        dst_tex = os.path.join(ADDON, "RP/textures/gravesl/weapons", weapon_id + ".png")
        shutil.copyfile(src_tex, dst_tex)

        geo, height, dropped = convert_geometry(weapon_id, model, tw, th, grip)
        with open(os.path.join(ADDON, "RP/models/entity", weapon_id + ".geo.json"), "w") as fh:
            json.dump(geo, fh, indent=2)

        icon_path = os.path.join(ADDON, "RP/textures/gravesl/weapons", weapon_id + "_icon.png")
        render_icon(model, src_tex, icon_path)

        # normalise blade length: aim for roughly 22 model units in hand
        scale = round(min(2.2, max(0.85, 22.0 / max(height, 1e-3))), 3)
        with open(
            os.path.join(ADDON, "RP/attachables", weapon_id + ".attachable.json"), "w"
        ) as fh:
            json.dump(attachable(weapon_id), fh, indent=2)
        animations.update(hold_animations(weapon_id, scale))

        tex_entries["%s_%s" % (NS, weapon_id)] = {
            "textures": "textures/gravesl/weapons/%s_icon" % weapon_id
        }
        lines.append(
            "%-14s %-26s cubes=%-4d height=%5.2f scale=%.2f%s"
            % (
                weapon_id,
                model_name,
                len(model["elements"]),
                height,
                scale,
                "  (uv-rot faces: %d)" % dropped if dropped else "",
            )
        )

    with open(
        os.path.join(ADDON, "RP/animations/gravesl_weapons.animation.json"), "w"
    ) as fh:
        json.dump({"format_version": "1.8.0", "animations": animations}, fh, indent=2)

    item_texture = {
        "resource_pack_name": "grave_sl_by_rap",
        "texture_name": "atlas.items",
        "texture_data": tex_entries,
    }
    with open(os.path.join(ADDON, "RP/textures/item_texture.json"), "w") as fh:
        json.dump(item_texture, fh, indent=2)

    print("\n".join(lines))
    print("\n%d weapons converted" % len(ROSTER))


if __name__ == "__main__":
    main()
