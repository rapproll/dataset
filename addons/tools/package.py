#!/usr/bin/env python3
"""Zips the two packs into a single installable `.mcaddon`.

A .mcaddon is a plain zip holding one folder per pack, each with its own manifest, which is
why tapping the file imports the behaviour pack and the resource pack together.
"""

import os
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, ".."))
ADDON = os.path.join(ROOT, "grave_sl_by_rap")
OUT = os.path.join(ROOT, "dist", "grave sl by rap.mcaddon")

# folder name inside the archive -> source folder
PACKS = {
    "grave_sl_by_rap_BP": os.path.join(ADDON, "BP"),
    "grave_sl_by_rap_RP": os.path.join(ADDON, "RP"),
}

SKIP_NAMES = {".DS_Store", "Thumbs.db"}


def main():
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    counts = {}
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for arc_root, src in PACKS.items():
            n = 0
            for dirpath, dirnames, filenames in os.walk(src):
                dirnames[:] = [d for d in dirnames if d != "node_modules"]
                for name in sorted(filenames):
                    if name in SKIP_NAMES:
                        continue
                    full = os.path.join(dirpath, name)
                    rel = os.path.relpath(full, src)
                    zf.write(full, os.path.join(arc_root, rel).replace(os.sep, "/"))
                    n += 1
            counts[arc_root] = n

    size = os.path.getsize(OUT)
    for pack, n in counts.items():
        print("  %-24s %3d files" % (pack, n))
    print("\n%s  (%.1f KB)" % (OUT, size / 1024))

    # a .mcaddon that does not contain exactly two manifests will not import cleanly
    with zipfile.ZipFile(OUT) as zf:
        manifests = [n for n in zf.namelist() if n.endswith("manifest.json")]
    if len(manifests) != 2:
        print("ERROR: expected 2 manifests, found %d: %s" % (len(manifests), manifests))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
