#!/usr/bin/env python3
"""Bina dataset fine-tuning Volsline.

Guna:
    python scripts/build_dataset.py
    python scripts/build_dataset.py --total 12000 --seed 7

Keluaran (dalam data/):
    volsline_full.jsonl      semua contoh, sudah dikocok
    train.jsonl              92%
    valid.jsonl              8%
    by_category/*.jsonl      pecahan ikut kategori, untuk semakan mata
    stats.json               ringkasan taburan
"""

from __future__ import annotations

import argparse
import json
import random
from collections import Counter
from pathlib import Path

from generator import (
    antimerapu,
    batu,
    boundary,
    coding,
    conversation,
    effort,
    identity,
    knowledge,
    math_gen,
    reasoning,
)
from generator.common import dedup

# Berat setiap kategori. Jumlahnya 1.0.
# Identiti dan batu diberi bahagian besar sebab itu yang jadikan model ni
# Volsline, bukan model generik.
CAMPURAN = {
    "identity": (identity, 0.13),
    "batu": (batu, 0.17),
    "effort": (effort, 0.14),
    "antimerapu": (antimerapu, 0.13),
    "math": (math_gen, 0.14),
    "coding": (coding, 0.13),
    "reasoning": (reasoning, 0.07),
    "knowledge": (knowledge, 0.10),
    "boundary": (boundary, 0.05),
    "conversation": (conversation, 0.04),
}


def tulis_jsonl(laluan: Path, rekod: list[dict]) -> None:
    laluan.parent.mkdir(parents=True, exist_ok=True)
    with laluan.open("w", encoding="utf-8") as f:
        for r in rekod:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")


def main() -> None:
    p = argparse.ArgumentParser(description="Bina dataset Volsline")
    p.add_argument("--total", type=int, default=9000, help="sasaran jumlah contoh")
    p.add_argument("--seed", type=int, default=1337, help="benih rawak untuk hasil boleh diulang")
    p.add_argument("--out", type=Path, default=Path("data"), help="folder keluaran")
    p.add_argument("--valid-ratio", type=float, default=0.08)
    args = p.parse_args()

    rng = random.Random(args.seed)
    semua: list[dict] = []

    print(f"Sasaran: {args.total} contoh (seed {args.seed})\n")
    for nama, (modul, berat) in CAMPURAN.items():
        kuota = max(1, int(args.total * berat))
        rekod = modul.generate(rng, kuota)
        rekod = dedup(rekod)
        semua.extend(rekod)
        print(f"  {nama:<14} {len(rekod):>6}")

    sebelum = len(semua)
    semua = dedup(semua)
    print(f"\nBuang pendua: {sebelum - len(semua)}")

    rng.shuffle(semua)

    # Pisah train/valid. Kocok dulu supaya setiap kategori wujud dalam dua-dua.
    n_valid = max(1, int(len(semua) * args.valid_ratio))
    valid, train = semua[:n_valid], semua[n_valid:]

    out = args.out
    tulis_jsonl(out / "volsline_full.jsonl", semua)
    tulis_jsonl(out / "train.jsonl", train)
    tulis_jsonl(out / "valid.jsonl", valid)

    # Pecahan ikut kategori utama
    ikut_kategori: dict[str, list[dict]] = {}
    for r in semua:
        utama = r["category"].split(".")[0]
        ikut_kategori.setdefault(utama, []).append(r)
    for nama, rekod in ikut_kategori.items():
        tulis_jsonl(out / "by_category" / f"{nama}.jsonl", rekod)

    # Statistik
    kira_kategori = Counter(r["category"] for r in semua)
    kira_effort = Counter(r["effort"] for r in semua)
    kira_lang = Counter(r.get("lang", "ms") for r in semua)
    giliran = Counter(len(r["messages"]) for r in semua)
    aksara = sum(
        len(m["content"]) for r in semua for m in r["messages"] if m["role"] == "assistant"
    )
    guna_think = sum(
        1 for r in semua if any("<think>" in m["content"] for m in r["messages"] if m["role"] == "assistant")
    )

    stats = {
        "jumlah": len(semua),
        "train": len(train),
        "valid": len(valid),
        "seed": args.seed,
        "kategori": dict(sorted(kira_kategori.items())),
        "kategori_utama": {k: len(v) for k, v in sorted(ikut_kategori.items())},
        "effort": dict(sorted(kira_effort.items())),
        "bahasa": dict(sorted(kira_lang.items())),
        "bilangan_mesej": dict(sorted(giliran.items())),
        "contoh_dengan_think": guna_think,
        "purata_aksara_jawapan": round(aksara / max(1, len(semua))),
    }
    (out / "stats.json").write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"\nJumlah akhir : {len(semua)}")
    print(f"Train        : {len(train)}")
    print(f"Valid        : {len(valid)}")
    print(f"Ada <think>  : {guna_think}")
    print(f"Effort       : {dict(sorted(kira_effort.items()))}")
    print(f"\nDitulis ke {out}/")


if __name__ == "__main__":
    main()
