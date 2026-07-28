#!/usr/bin/env python3
"""Generates the custom particle textures and definitions.

Every particle here is greyscale and tinted at runtime from Molang variables the script
passes to `dimension.spawnParticle`, so one file serves all eleven elements:

    variable.color.r / .g / .b   accent colour
    variable.size                billboard size in blocks
    variable.dir.x / .y / .z     launch direction (velocity particles only)
    variable.speed               launch speed
    variable.life                particle lifetime in seconds
"""

import json
import math
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RP = os.path.abspath(os.path.join(HERE, "..", "grave_sl_by_rap", "RP"))
TEX_DIR = os.path.join(RP, "textures/gravesl/particles")
PART_DIR = os.path.join(RP, "particles")

COLOR = ["v.color.r", "v.color.g", "v.color.b"]
FADE_OUT = "1.0 - (v.particle_age / v.particle_lifetime)"
FADE_IN_OUT = "math.sin((v.particle_age / v.particle_lifetime) * 180.0)"


# ------------------------------------------------------------------ textures
def tex_orb(size=32):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = im.load()
    c = (size - 1) / 2.0
    for y in range(size):
        for x in range(size):
            d = math.hypot(x - c, y - c) / (size / 2.0)
            a = max(0.0, 1.0 - d) ** 1.7
            px[x, y] = (255, 255, 255, int(255 * a))
    return im


def tex_spark(size=32):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = im.load()
    c = (size - 1) / 2.0
    for y in range(size):
        for x in range(size):
            dx, dy = abs(x - c) / c, abs(y - c) / c
            arm = max(0.0, 1.0 - dx * 4.5) * max(0.0, 1.0 - dy) + \
                max(0.0, 1.0 - dy * 4.5) * max(0.0, 1.0 - dx)
            core = max(0.0, 1.0 - math.hypot(x - c, y - c) / (size * 0.16)) ** 1.2
            a = min(1.0, arm * 0.85 + core)
            px[x, y] = (255, 255, 255, int(255 * a))
    return im


def tex_dust(size=16):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = im.load()
    c = (size - 1) / 2.0
    for y in range(size):
        for x in range(size):
            d = max(abs(x - c), abs(y - c)) / (size / 2.0)
            a = max(0.0, 1.0 - d) ** 0.7
            px[x, y] = (255, 255, 255, int(235 * a))
    return im


def tex_flash(size=64):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = im.load()
    c = (size - 1) / 2.0
    for y in range(size):
        for x in range(size):
            dx, dy = x - c, y - c
            r = math.hypot(dx, dy) / (size / 2.0)
            ang = math.atan2(dy, dx)
            rays = 0.55 + 0.45 * abs(math.cos(ang * 8))
            a = max(0.0, 1.0 - r / rays) ** 1.6
            a = min(1.0, a + max(0.0, 1.0 - r * 5.0))
            px[x, y] = (255, 255, 255, int(255 * a))
    return im


def tex_rune(size=32):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = im.load()
    c = (size - 1) / 2.0
    for y in range(size):
        for x in range(size):
            dx, dy = (x - c) / c, (y - c) / c
            ang = math.atan2(dy, dx)
            # hexagon distance field
            hexr = math.cos(math.pi / 6) / max(1e-6, math.cos(((ang % (math.pi / 3)) - math.pi / 6)))
            r = math.hypot(dx, dy)
            edge = abs(r - hexr * 0.85)
            a = max(0.0, 1.0 - edge * 7.0)
            px[x, y] = (255, 255, 255, int(255 * min(1.0, a)))
    return im


TEXTURES = {
    "orb": tex_orb,
    "spark": tex_spark,
    "dust": tex_dust,
    "flash": tex_flash,
    "rune": tex_rune,
}


# ------------------------------------------------------------------ definitions
def particle(identifier, texture, tex_px, comps, material="particles_alpha"):
    return {
        "format_version": "1.10.0",
        "particle_effect": {
            "description": {
                "identifier": identifier,
                "basic_render_parameters": {
                    "material": material,
                    "texture": "textures/gravesl/particles/%s" % texture,
                },
            },
            "components": comps,
        },
    }


def billboard(tex_px, size=("v.size", "v.size"), mode="rotate_xyz"):
    return {
        "minecraft:particle_appearance_billboard": {
            "size": list(size),
            "facing_camera_mode": mode,
            "uv": {
                "texture_width": tex_px,
                "texture_height": tex_px,
                "uv": [0, 0],
                "uv_size": [tex_px, tex_px],
            },
        }
    }


def tint(alpha_expr, extra=None):
    color = COLOR + [alpha_expr]
    return {"minecraft:particle_appearance_tinting": {"color": color}}


def base(life="v.life", instant=1):
    return {
        "minecraft:emitter_local_space": {"position": False, "rotation": False, "velocity": False},
        "minecraft:emitter_rate_instant": {"num_particles": instant},
        "minecraft:emitter_lifetime_once": {"active_time": 0.05},
        "minecraft:particle_lifetime_expression": {"max_lifetime": life},
    }


def defs():
    out = {}

    # rising ember / soul mote -- the general purpose aura particle
    c = {}
    c.update(base())
    c.update(
        {
            "minecraft:emitter_shape_point": {"offset": [0, 0, 0], "direction": ["v.dir.x", "v.dir.y", "v.dir.z"]},
            "minecraft:particle_initial_speed": "v.speed",
            "minecraft:particle_motion_dynamic": {
                "linear_acceleration": [0, "v.gravity", 0],
                "linear_drag_coefficient": 1.4,
            },
        }
    )
    c.update(billboard(32))
    c.update(tint(FADE_OUT))
    c["minecraft:particle_appearance_lighting"] = {}
    out["gravesl:aura"] = particle("gravesl:aura", "orb", 32, c)

    # fast directional spark, used for slashes, chains and impacts
    c = {}
    c.update(base(instant=1))
    c.update(
        {
            "minecraft:emitter_shape_point": {"offset": [0, 0, 0], "direction": ["v.dir.x", "v.dir.y", "v.dir.z"]},
            "minecraft:particle_initial_speed": "v.speed",
            "minecraft:particle_motion_dynamic": {
                "linear_acceleration": [0, "v.gravity", 0],
                "linear_drag_coefficient": 3.5,
            },
        }
    )
    c.update(billboard(32, mode="direction_x"))
    c.update(tint(FADE_OUT))
    out["gravesl:spark"] = particle("gravesl:spark", "spark", 32, c)

    # near static dust, cheap enough to place in long rings
    c = {}
    c.update(base())
    c.update(
        {
            "minecraft:emitter_shape_point": {"offset": [0, 0, 0], "direction": [0, 0, 0]},
            "minecraft:particle_initial_speed": "v.speed",
            "minecraft:particle_motion_dynamic": {
                "linear_acceleration": [0, "v.gravity", 0],
                "linear_drag_coefficient": 2.5,
            },
        }
    )
    c.update(billboard(16))
    c.update(tint(FADE_IN_OUT))
    out["gravesl:dust"] = particle("gravesl:dust", "dust", 16, c)

    # single bright flash for skill activation and impact points
    c = {}
    c.update(base(life="v.life"))
    c.update(
        {
            "minecraft:emitter_shape_point": {"offset": [0, 0, 0], "direction": [0, 0, 0]},
            "minecraft:particle_initial_speed": 0,
        }
    )
    c.update(
        billboard(
            64,
            size=[
                "v.size * (0.35 + 1.35 * (v.particle_age / v.particle_lifetime))",
                "v.size * (0.35 + 1.35 * (v.particle_age / v.particle_lifetime))",
            ],
            mode="lookat_xyz",
        )
    )
    c.update(tint(FADE_OUT))
    out["gravesl:flash"] = particle("gravesl:flash", "flash", 64, c)

    # slow spinning rune, used for ritual circles and domes
    c = {}
    c.update(base(life="v.life"))
    c.update(
        {
            "minecraft:emitter_shape_point": {"offset": [0, 0, 0], "direction": [0, 0, 0]},
            "minecraft:particle_initial_speed": 0,
        }
    )
    c.update(billboard(32, mode="rotate_y"))
    c["minecraft:particle_appearance_billboard"]["size"] = ["v.size", "v.size"]
    c.update(tint(FADE_IN_OUT))
    out["gravesl:rune"] = particle("gravesl:rune", "rune", 32, c)

    # ground scorch mark: flat, camera independent, lies on the floor
    c = {}
    c.update(base(life="v.life"))
    c.update(
        {
            "minecraft:emitter_shape_point": {"offset": [0, 0, 0], "direction": [0, 1, 0]},
            "minecraft:particle_initial_speed": 0,
        }
    )
    c.update(billboard(32, mode="emitter_transform_xz"))
    c.update(tint(FADE_IN_OUT))
    out["gravesl:scorch"] = particle("gravesl:scorch", "orb", 32, c)

    return out


def main():
    os.makedirs(TEX_DIR, exist_ok=True)
    os.makedirs(PART_DIR, exist_ok=True)
    for name, fn in TEXTURES.items():
        fn().save(os.path.join(TEX_DIR, name + ".png"))
    for ident, data in defs().items():
        fname = ident.split(":")[1] + ".particle.json"
        with open(os.path.join(PART_DIR, fname), "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2)
    print("%d particle textures, %d particle definitions" % (len(TEXTURES), len(defs())))


if __name__ == "__main__":
    main()
