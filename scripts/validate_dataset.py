#!/usr/bin/env python3
"""Semak dataset sebelum training.

Ia menangkap benda yang senang terlepas pandang dan mahal bila kau baru
perasan selepas 3 jam training:

  - struktur mesej rosak (peranan salah, giliran tak berselang-seli)
  - kandungan kosong
  - <think> tak berpasangan
  - jawapan mod low yang terlalu panjang / mod max yang terlalu pendek
  - contoh pendua
  - fakta identiti yang bercanggah

Guna:
    python scripts/validate_dataset.py data/volsline_full.jsonl
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

PERANAN_SAH = {"system", "user", "assistant"}

# Had kasar untuk PROSA sahaja (blok kod dibuang dulu). Bukan hukum, cuma jaring
# untuk tangkap contoh yang jelas tersasar dari mod yang dilabelkan.
HAD_AKSARA = {
    # Minimum 0 untuk low: jawapan mod low yang sah boleh jadi blok kod tulen
    # tanpa sepatah prosa pun. Mesej kosong sebenar ditangkap semakan lain.
    "low": (0, 400),
    "medium": (0, 3000),
    "high": (40, 6000),
    "max": (150, 20000),
}

BLOK_KOD = re.compile(r"```.*?```", re.DOTALL)


def ada_blok_think(kandungan: str) -> bool:
    """Blok berfikir sebenar mesti berada di PERMULAAN jawapan.

    Sebutan '<think>' di dalam ayat biasa (contoh: bila model menerangkan mod
    effort kepada user) bukan blok berfikir dan tak patut dikira.
    """
    return kandungan.lstrip().startswith("<think>")


def prosa(kandungan: str) -> str:
    """Buang blok berfikir dan blok kod, tinggalkan prosa yang model 'cakap'."""
    tampak = kandungan.split("</think>")[-1] if ada_blok_think(kandungan) else kandungan
    return BLOK_KOD.sub("", tampak).strip()


def semak_rekod(r: dict, idx: int) -> list[str]:
    ralat: list[str] = []
    tag = f"baris {idx}"

    if "messages" not in r or not isinstance(r["messages"], list):
        return [f"{tag}: tiada senarai 'messages'"]

    msgs = r["messages"]
    if len(msgs) < 2:
        ralat.append(f"{tag}: kurang daripada 2 mesej")

    if msgs and msgs[0]["role"] != "system":
        ralat.append(f"{tag}: mesej pertama bukan 'system'")

    if msgs and msgs[-1]["role"] != "assistant":
        ralat.append(f"{tag}: mesej terakhir bukan 'assistant'")

    jangkaan = "user"
    for m in msgs[1:]:
        peranan = m.get("role")
        if peranan not in PERANAN_SAH:
            ralat.append(f"{tag}: peranan tidak sah {peranan!r}")
            break
        if peranan != jangkaan:
            ralat.append(f"{tag}: giliran tak berselang-seli (jangka {jangkaan}, dapat {peranan})")
            break
        jangkaan = "assistant" if peranan == "user" else "user"

    for m in msgs:
        kandungan = m.get("content", "")
        if not isinstance(kandungan, str) or not kandungan.strip():
            ralat.append(f"{tag}: kandungan kosong pada peranan {m.get('role')}")
            continue
        if ada_blok_think(kandungan) and "</think>" not in kandungan:
            ralat.append(f"{tag}: blok <think> dibuka tapi tak ditutup")
        if "</think>" in kandungan and not ada_blok_think(kandungan):
            ralat.append(f"{tag}: ada </think> tanpa blok berfikir di permulaan")

    effort = r.get("effort")
    if effort not in HAD_AKSARA:
        ralat.append(f"{tag}: effort tidak sah {effort!r}")
    else:
        minimum, maksimum = HAD_AKSARA[effort]
        akhir = msgs[-1]["content"] if msgs else ""
        tampak = prosa(akhir)
        if len(tampak) < minimum:
            ralat.append(f"{tag}: jawapan mod {effort} terlalu pendek ({len(tampak)} aksara prosa)")
        if len(tampak) > maksimum:
            ralat.append(f"{tag}: jawapan mod {effort} terlalu panjang ({len(tampak)} aksara prosa)")

        if effort in ("low", "medium") and ada_blok_think(akhir):
            ralat.append(f"{tag}: mod {effort} tak sepatutnya ada blok <think>")
        if effort in ("high", "max") and not ada_blok_think(akhir):
            ralat.append(f"AMARAN {tag}: mod {effort} tiada blok <think>")

    return ralat


# Fakta identiti yang TAK BOLEH bercanggah dalam mana-mana contoh.
PANTANG = [
    ("dibuat oleh openai", "mendakwa dibuat OpenAI"),
    ("saya chatgpt", "mendakwa ChatGPT"),
    ("sia chatgpt", "mendakwa ChatGPT"),
    ("i am chatgpt", "mendakwa ChatGPT"),
    ("dibuat oleh google", "mendakwa dibuat Google"),
    ("dibuat oleh anthropic", "mendakwa dibuat Anthropic"),
]


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("fail", type=Path, nargs="?", default=Path("data/volsline_full.jsonl"))
    p.add_argument("--tunjuk", type=int, default=25, help="berapa ralat nak papar")
    args = p.parse_args()

    if not args.fail.exists():
        print(f"Fail tak jumpa: {args.fail}")
        return 1

    ralat: list[str] = []
    amaran: list[str] = []
    sidik: Counter[str] = Counter()
    jumlah = 0

    with args.fail.open(encoding="utf-8") as f:
        for i, baris in enumerate(f, start=1):
            baris = baris.strip()
            if not baris:
                continue
            jumlah += 1
            try:
                r = json.loads(baris)
            except json.JSONDecodeError as e:
                ralat.append(f"baris {i}: JSON rosak -- {e}")
                continue

            for m in semak_rekod(r, i):
                (amaran if m.startswith("AMARAN") else ralat).append(m)

            # Hanya suara model yang dikira. User boleh sebut apa saja,
            # termasuk dakwaan salah yang model kemudian tolak.
            teks = " ".join(
                m["content"] for m in r.get("messages", []) if m.get("role") == "assistant"
            ).lower()
            for corak, penerangan in PANTANG:
                if corak in teks:
                    ralat.append(f"baris {i}: percanggahan identiti -- {penerangan}")

            sidik[json.dumps(r.get("messages"), ensure_ascii=False, sort_keys=True)] += 1

    pendua = sum(v - 1 for v in sidik.values() if v > 1)

    print(f"Fail          : {args.fail}")
    print(f"Contoh        : {jumlah}")
    print(f"Ralat         : {len(ralat)}")
    print(f"Amaran        : {len(amaran)}")
    print(f"Pendua        : {pendua}")

    if ralat:
        print("\n--- Ralat ---")
        for m in ralat[: args.tunjuk]:
            print(" ", m)
        if len(ralat) > args.tunjuk:
            print(f"  ... dan {len(ralat) - args.tunjuk} lagi")

    if amaran:
        print("\n--- Amaran (tak menghalang training) ---")
        for m in amaran[:10]:
            print(" ", m)
        if len(amaran) > 10:
            print(f"  ... dan {len(amaran) - 10} lagi")

    if not ralat:
        print("\nLULUS. Dataset ni okay untuk training.")
        return 0
    print("\nGAGAL. Betulkan ralat di atas dulu.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
