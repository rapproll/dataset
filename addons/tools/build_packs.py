#!/usr/bin/env python3
"""Generates the parts of `grave sl by rap` that are pure boilerplate or generated art:
manifests, the 11 item definitions, lang files, the HUD skill-button art, the cooldown
glyph sheet and the pack icons."""

import json
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from weapon_meta import ADDON_NAME, ELEMENT_RGB, NS, SKILL_NAMES, WEAPONS  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ADDON = os.path.abspath(os.path.join(HERE, "..", "grave_sl_by_rap"))
BP = os.path.join(ADDON, "BP")
RP = os.path.join(ADDON, "RP")

VERSION = [1, 0, 0]
MIN_ENGINE = [1, 21, 80]

UUIDS = {
    "bp_header": "6b1f5a90-3c74-4a2e-9d18-7f0a2c4b8e11",
    "bp_data": "6b1f5a90-3c74-4a2e-9d18-7f0a2c4b8e12",
    "bp_script": "6b1f5a90-3c74-4a2e-9d18-7f0a2c4b8e13",
    "rp_header": "6b1f5a90-3c74-4a2e-9d18-7f0a2c4b8e21",
    "rp_res": "6b1f5a90-3c74-4a2e-9d18-7f0a2c4b8e22",
}


# --------------------------------------------------------------------------- manifests
def manifests():
    bp = {
        "format_version": 2,
        "header": {
            "name": "pack.name",
            "description": "pack.description",
            "uuid": UUIDS["bp_header"],
            "version": VERSION,
            "min_engine_version": MIN_ENGINE,
        },
        "modules": [
            {
                "type": "data",
                "uuid": UUIDS["bp_data"],
                "version": VERSION,
            },
            {
                "type": "script",
                "language": "javascript",
                "uuid": UUIDS["bp_script"],
                "version": VERSION,
                "entry": "scripts/main.js",
            },
        ],
        "dependencies": [
            {"uuid": UUIDS["rp_header"], "version": VERSION},
            {"module_name": "@minecraft/server", "version": "2.0.0"},
        ],
        "metadata": {
            "authors": ["rap"],
            "product_type": "addon",
        },
    }
    rp = {
        "format_version": 2,
        "header": {
            "name": "pack.name",
            "description": "pack.description",
            "uuid": UUIDS["rp_header"],
            "version": VERSION,
            "min_engine_version": MIN_ENGINE,
        },
        "modules": [
            {
                "type": "resources",
                "uuid": UUIDS["rp_res"],
                "version": VERSION,
            }
        ],
        "dependencies": [{"uuid": UUIDS["bp_header"], "version": VERSION}],
        "metadata": {"authors": ["rap"], "product_type": "addon"},
    }
    write_json(os.path.join(BP, "manifest.json"), bp)
    write_json(os.path.join(RP, "manifest.json"), rp)


# --------------------------------------------------------------------------- items
def items():
    for wid, name, colour, damage, element, lore in WEAPONS:
        item = {
            "format_version": "1.21.10",
            "minecraft:item": {
                "description": {
                    "identifier": "%s:%s" % (NS, wid),
                    "menu_category": {
                        # creative-only: the item lives in the creative menu and has no recipe
                        "category": "equipment",
                        "group": "minecraft:itemGroup.name.sword",
                    },
                },
                "components": {
                    # the 1.21 schema wants a `textures` map here; the older `texture` string is
                    # rejected outright, which leaves the item with no icon at all
                    "minecraft:icon": {"textures": {"default": "%s_%s" % (NS, wid)}},
                    "minecraft:display_name": {"value": "§%s§l%s" % (colour, name)},
                    "minecraft:max_stack_size": 1,
                    "minecraft:hand_equipped": True,
                    "minecraft:allow_off_hand": False,
                    "minecraft:glint": True,
                    # no minecraft:durability component at all -> the weapon never wears out
                    "minecraft:damage": damage,
                    "minecraft:enchantable": {"value": 20, "slot": "sword"},
                    "minecraft:tags": {
                        "tags": ["minecraft:is_sword", "%s:legend" % NS, "%s:%s" % (NS, wid)]
                    },
                },
            },
        }
        write_json(os.path.join(BP, "items", wid + ".json"), item)


# --------------------------------------------------------------------------- lang
def lang():
    head = [
        "pack.name=§6Grave SL §fby §crap",
        "pack.description=§e11 senjata legendaris §7| §cPERINGATAN: particle spam berat",
    ]
    lines = list(head)
    for wid, name, colour, damage, element, lore in WEAPONS:
        s1, s2, ult, mob = SKILL_NAMES[wid]
        lines += [
            "item.%s:%s=§%s§l%s" % (NS, wid, colour, name),
            "item.%s:%s.name=§%s§l%s" % (NS, wid, colour, name),
            "%s.weapon.%s.lore=%s" % (NS, wid, lore),
            "%s.weapon.%s.skill1=%s" % (NS, wid, s1),
            "%s.weapon.%s.skill2=%s" % (NS, wid, s2),
            "%s.weapon.%s.ultimate=%s" % (NS, wid, ult),
            "%s.weapon.%s.mobility=%s" % (NS, wid, mob),
        ]
    for pack in (BP, RP):
        d = os.path.join(pack, "texts")
        os.makedirs(d, exist_ok=True)
        for loc in ("en_US", "id_ID"):
            with open(os.path.join(d, loc + ".lang"), "w", encoding="utf-8") as fh:
                fh.write("\n".join(lines) + "\n")
        write_json(os.path.join(d, "languages.json"), ["en_US", "id_ID"])


# --------------------------------------------------------------------------- generated art
def rounded_rect(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def icon_skill1(d, s, rgb):
    """orbiting orbs -> the 'ring of fire around you' family of skills"""
    cx = cy = s / 2
    d.ellipse([cx - s * 0.30, cy - s * 0.30, cx + s * 0.30, cy + s * 0.30],
              outline=rgb + (230,), width=max(2, s // 22))
    for i in range(6):
        a = i * math.pi / 3
        ox, oy = cx + math.cos(a) * s * 0.30, cy + math.sin(a) * s * 0.30
        r = s * 0.085
        d.ellipse([ox - r, oy - r, ox + r, oy + r], fill=rgb + (255,))
    r = s * 0.10
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, 235))


def icon_skill2(d, s, rgb):
    """a field/arena laid on the ground -> terrain skills"""
    for i in range(4):
        y = s * (0.30 + i * 0.135)
        half = s * (0.13 + i * 0.075)
        d.polygon(
            [(s / 2 - half, y), (s / 2 + half, y + s * 0.055), (s / 2 + half, y + s * 0.10),
             (s / 2 - half, y + s * 0.045)],
            fill=rgb + (255 - i * 30,),
        )
    d.polygon([(s / 2, s * 0.10), (s * 0.60, s * 0.27), (s / 2, s * 0.24), (s * 0.40, s * 0.27)],
              fill=(255, 255, 255, 230))


def icon_ultimate(d, s, rgb):
    """impact star -> the slam/nova ultimates"""
    cx = cy = s / 2
    pts = []
    for i in range(16):
        a = i * math.pi / 8 - math.pi / 2
        rad = s * (0.44 if i % 2 == 0 else 0.17)
        pts.append((cx + math.cos(a) * rad, cy + math.sin(a) * rad))
    d.polygon(pts, fill=rgb + (255,))
    r = s * 0.13
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 255, 255, 240))


def icon_mobility(d, s, rgb):
    """double chevron -> dash"""
    for k, alpha in ((0.0, 160), (0.20, 255)):
        d.polygon(
            [(s * (0.22 + k), s * 0.20), (s * (0.60 + k), s * 0.50), (s * (0.22 + k), s * 0.80),
             (s * (0.34 + k), s * 0.50)],
            fill=rgb + (alpha,),
        )


ICON_DRAWERS = {
    "skill1": icon_skill1,
    "skill2": icon_skill2,
    "ultimate": icon_ultimate,
    "mobility": icon_mobility,
}


def button_art():
    """One 128px button face per skill, plus a pressed variant, plus a cooldown veil."""
    out = os.path.join(RP, "textures/gravesl/ui")
    os.makedirs(out, exist_ok=True)
    s = 128
    palette = {
        "skill1": (255, 150, 60),
        "skill2": (255, 90, 70),
        "ultimate": (255, 214, 90),
        "mobility": (110, 230, 255),
    }
    for key, rgb in palette.items():
        for state, bg, ring in (
            ("", (14, 14, 20, 205), rgb + (235,)),
            ("_pressed", (48, 40, 26, 235), (255, 255, 255, 250)),
        ):
            im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
            d = ImageDraw.Draw(im)
            rounded_rect(d, [2, 2, s - 3, s - 3], s // 6, fill=bg,
                         outline=ring, width=max(3, s // 26))
            rounded_rect(d, [9, 9, s - 10, s - 10], s // 8,
                         outline=(255, 255, 255, 40), width=2)
            inner = Image.new("RGBA", (s, s), (0, 0, 0, 0))
            ICON_DRAWERS[key](ImageDraw.Draw(inner), s, rgb)
            im.alpha_composite(inner)
            im.save(os.path.join(out, "btn_%s%s.png" % (key, state)))

    # translucent dark veil used as the "on cooldown" overlay
    veil = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    rounded_rect(ImageDraw.Draw(veil), [2, 2, s - 3, s - 3], s // 6, fill=(4, 4, 8, 150))
    veil.save(os.path.join(out, "btn_cooldown_veil.png"))

    # small panel background for the cooldown readout
    panel = Image.new("RGBA", (256, 64), (0, 0, 0, 0))
    rounded_rect(ImageDraw.Draw(panel), [0, 0, 255, 63], 12, fill=(8, 8, 14, 170),
                 outline=(255, 255, 255, 45), width=2)
    panel.save(os.path.join(out, "panel_bg.png"))


def glyph_sheet():
    """font/glyph_E1.png -> characters U+E100..U+E1FF, 16x16 grid.

    Row 0 : E100 skill1, E101 skill2, E102 ultimate, E103 mobility, E104 ready pip,
            E105 locked pip
    Row 1 : E110..E11A -> an 11 step cooldown ring (empty .. full)
    """
    cell = 32
    sheet = Image.new("RGBA", (cell * 16, cell * 16), (0, 0, 0, 0))

    def put(index, painter):
        tile = Image.new("RGBA", (cell, cell), (0, 0, 0, 0))
        painter(ImageDraw.Draw(tile), cell)
        # glyphs sit on the text baseline; nudge down a touch so they line up with letters
        sheet.alpha_composite(tile, ((index % 16) * cell, (index // 16) * cell))

    put(0x00, lambda d, s: icon_skill1(d, s, (255, 150, 60)))
    put(0x01, lambda d, s: icon_skill2(d, s, (255, 90, 70)))
    put(0x02, lambda d, s: icon_ultimate(d, s, (255, 214, 90)))
    put(0x03, lambda d, s: icon_mobility(d, s, (110, 230, 255)))

    def ready_pip(d, s):
        d.ellipse([s * 0.22, s * 0.22, s * 0.78, s * 0.78], fill=(120, 255, 140, 255))

    def locked_pip(d, s):
        d.ellipse([s * 0.22, s * 0.22, s * 0.78, s * 0.78], fill=(90, 90, 100, 255))

    put(0x04, ready_pip)
    put(0x05, locked_pip)

    for step in range(11):
        frac = step / 10.0

        def ring(d, s, frac=frac):
            box = [s * 0.14, s * 0.14, s * 0.86, s * 0.86]
            d.ellipse(box, outline=(70, 70, 80, 220), width=max(2, s // 11))
            if frac > 0:
                d.arc(box, start=-90, end=-90 + 360 * frac,
                      fill=(255, 224, 120, 255), width=max(2, s // 11))

        put(0x10 + step, ring)

    out = os.path.join(RP, "font")
    os.makedirs(out, exist_ok=True)
    sheet.save(os.path.join(out, "glyph_E1.png"))


def roster_preview():
    """Contact sheet of all eleven weapons for the README. Not shipped inside the packs."""
    cell, cols, label_h = 176, 6, 30
    rows = (len(WEAPONS) + cols - 1) // cols
    sheet = Image.new("RGBA", (cell * cols, (cell + label_h) * rows), (20, 20, 28, 255))
    d = ImageDraw.Draw(sheet)
    for i, (wid, name, colour, damage, element, lore) in enumerate(WEAPONS):
        cx, cy = (i % cols) * cell, (i // cols) * (cell + label_h)
        icon = Image.open(
            os.path.join(RP, "textures/gravesl/weapons", wid + "_icon.png")
        ).convert("RGBA")
        icon = icon.resize((cell - 16, cell - 16), Image.NEAREST)
        sheet.alpha_composite(icon, (cx + 8, cy + 4))
        accent = ELEMENT_RGB.get(element, (255, 235, 190))
        d.text((cx + 8, cy + cell + 2), name, fill=accent + (255,))
        d.text((cx + 8, cy + cell + 14), "DMG %d" % damage, fill=(180, 180, 200, 255))
    out = os.path.abspath(os.path.join(ADDON, "..", "dist"))
    os.makedirs(out, exist_ok=True)
    sheet.save(os.path.join(out, "roster.png"))


def pack_icons():
    """A shared 256px pack icon: the main weapon over a dark ember background."""
    s = 256
    im = Image.new("RGBA", (s, s), (0, 0, 0, 255))
    d = ImageDraw.Draw(im)
    for y in range(s):
        t = y / (s - 1)
        d.line([(0, y), (s, y)], fill=(int(18 + 60 * t), int(10 + 14 * t), int(26 - 8 * t), 255))
    for i in range(52):
        a = i * 2 * math.pi / 52
        r0, r1 = s * 0.30, s * 0.30 + (s * 0.16 if i % 2 else s * 0.10)
        d.line(
            [
                (s / 2 + math.cos(a) * r0, s / 2 + math.sin(a) * r0),
                (s / 2 + math.cos(a) * r1, s / 2 + math.sin(a) * r1),
            ],
            fill=(255, 140, 40, 110),
            width=2,
        )
    blade = Image.open(
        os.path.join(RP, "textures/gravesl/weapons/prahara_agni_icon.png")
    ).convert("RGBA")
    blade = blade.resize((int(s * 0.92), int(s * 0.92)), Image.NEAREST)
    im.alpha_composite(blade, ((s - blade.width) // 2, (s - blade.height) // 2))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, s - 1, s - 1], outline=(255, 170, 60, 220), width=4)
    for pack in (BP, RP):
        im.save(os.path.join(pack, "pack_icon.png"))


# --------------------------------------------------------------------------- helpers
def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2, ensure_ascii=False)


def main():
    manifests()
    items()
    lang()
    button_art()
    glyph_sheet()
    pack_icons()
    roster_preview()
    print(
        "manifests, %d items, lang, ui art, glyphs, pack icons and roster preview written"
        % len(WEAPONS)
    )


if __name__ == "__main__":
    main()
