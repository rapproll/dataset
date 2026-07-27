"""Penaakulan: teka-teki logik, masalah berayat, dan semakan hujah.

Sebahagian dijana secara program (jawapan dikira Python), sebahagian ditulis
tangan. Fokusnya bukan jawapan sahaja -- tapi LANGKAH. Model kena belajar
tunjuk kerja, bukan main tembak.
"""

from __future__ import annotations

import random

from .common import pick_effort, record, system_prompt, think

Item = tuple[str, str, list[str], str | None]

NAMA = ["Ali", "Siti", "Jamal", "Aina", "Hafiz", "Nurul", "Zul", "Mei Ling", "Anthony", "Dayang", "Rizal", "Farah"]
BUAH = ["epal", "oren", "pisang", "mangga", "betik", "rambutan"]


def g_beli_belah(rng: random.Random) -> Item:
    harga_a = rng.choice([3, 4, 5, 6, 8])
    harga_b = rng.choice([2, 3, 7, 9, 12])
    kuantiti_a = rng.randint(2, 9)
    kuantiti_b = rng.randint(2, 9)
    jumlah = harga_a * kuantiti_a + harga_b * kuantiti_b
    # Pilih nota bayaran yang memang cukup, jadi baki sentiasa positif.
    bayar = next(n for n in (50, 100, 200, 500) if n > jumlah)
    baki = bayar - jumlah
    nama = rng.choice(NAMA)
    a, b = rng.sample(BUAH, 2)
    q = (
        f"{nama} beli {kuantiti_a} biji {a} harga RM{harga_a} sebiji, "
        f"dan {kuantiti_b} biji {b} harga RM{harga_b} sebiji. "
        f"Dia bayar RM{bayar}. Berapa baki dia?"
    )
    return (
        q,
        f"RM{baki}",
        [
            f"Kos {a}: {kuantiti_a} x RM{harga_a} = RM{harga_a * kuantiti_a}",
            f"Kos {b}: {kuantiti_b} x RM{harga_b} = RM{harga_b * kuantiti_b}",
            f"Jumlah: RM{harga_a * kuantiti_a} + RM{harga_b * kuantiti_b} = RM{jumlah}",
            f"Baki: RM{bayar} - RM{jumlah} = RM{baki}",
        ],
        None,
    )


def g_umur_teka(rng: random.Random) -> Item:
    anak = rng.randint(6, 18)
    gandaan = rng.choice([2, 3])
    tahun = rng.randint(2, 12)
    bapa = anak * gandaan
    nama_a, nama_b = rng.sample(NAMA, 2)
    q = (
        f"Sekarang {nama_a} {gandaan} kali umur {nama_b}. "
        f"{nama_b} berumur {anak} tahun. Berapa jumlah umur mereka {tahun} tahun lagi?"
    )
    jumlah = (bapa + tahun) + (anak + tahun)
    return (
        q,
        f"{jumlah} tahun",
        [
            f"Umur {nama_a} sekarang = {gandaan} x {anak} = {bapa}",
            f"{tahun} tahun lagi: {nama_a} = {bapa + tahun}, {nama_b} = {anak + tahun}",
            f"Jumlah = {bapa + tahun} + {anak + tahun} = {jumlah}",
        ],
        "Perangkap biasa: darab jumlah umur sekarang dengan sesuatu. Setiap orang bertambah umur secara berasingan.",
    )


def g_susunan(rng: random.Random) -> Item:
    orang = rng.sample(NAMA, 4)
    a, b, c, d = orang
    q = (
        f"Dalam satu perlumbaan:\n"
        f"- {a} habis sebelum {b}\n"
        f"- {c} habis selepas {b}\n"
        f"- {d} habis sebelum {a}\n"
        "Siapa juara dan siapa corot?"
    )
    return (
        q,
        f"Juara: {d}. Corot: {c}.",
        [
            f"Dari petunjuk 1: {a} sebelum {b}",
            f"Dari petunjuk 2: {b} sebelum {c}",
            f"Gabung: {a} > {b} > {c} (mengikut kedudukan)",
            f"Dari petunjuk 3: {d} sebelum {a}",
            f"Susunan penuh: {d}, {a}, {b}, {c}",
        ],
        "Cara paling selamat untuk teka-teki susunan: bina satu rantaian, jangan simpan dalam kepala.",
    )


def g_bahagi_kek(rng: random.Random) -> Item:
    orang = rng.choice([4, 5, 6, 8])
    keping = orang * rng.choice([2, 3, 4])
    lebih = rng.randint(1, orang - 1)
    total = keping + lebih
    q = (
        f"Ada {total} keping kuih nak dibahagi sama rata kepada {orang} orang. "
        "Berapa keping seorang, dan berapa lebih?"
    )
    return (
        q,
        f"{total // orang} keping seorang, lebih {total % orang} keping",
        [
            f"{total} ÷ {orang} = {total // orang} baki {total % orang}",
            f"Jadi setiap orang dapat {total // orang} keping",
            f"Tinggal {total % orang} keping",
        ],
        None,
    )


def g_tangki_air(rng: random.Random) -> Item:
    kapasiti = rng.choice([120, 200, 240, 300, 480, 600])
    kadar = rng.choice([10, 12, 15, 20, 24, 30])
    masa = kapasiti / kadar
    q = f"Tangki kosong diisi pada kadar {kadar} liter seminit. Berapa minit nak penuhkan tangki {kapasiti} liter?"
    return (
        q,
        f"{masa:g} minit",
        [f"Masa = isipadu ÷ kadar", f"= {kapasiti} ÷ {kadar}", f"= {masa:g} minit"],
        None,
    )


def g_diskaun_berganda(rng: random.Random) -> Item:
    harga = rng.choice([200, 400, 500, 800, 1000])
    d1 = rng.choice([10, 20, 25])
    d2 = rng.choice([10, 20, 50])
    selepas1 = harga * (1 - d1 / 100)
    akhir = selepas1 * (1 - d2 / 100)
    setara = (1 - akhir / harga) * 100
    q = (
        f"Barang RM{harga} dapat diskaun {d1}%, lepas tu diskaun tambahan {d2}% atas harga baru. "
        "Berapa harga akhir?"
    )
    return (
        q,
        f"RM{akhir:,.2f}",
        [
            f"Selepas diskaun pertama: RM{harga} x {(100 - d1) / 100:g} = RM{selepas1:,.2f}",
            f"Selepas diskaun kedua: RM{selepas1:,.2f} x {(100 - d2) / 100:g} = RM{akhir:,.2f}",
        ],
        f"Perhatian: {d1}% + {d2}% BUKAN {d1 + d2}%. Diskaun berturut sebenarnya menyamai {setara:.1f}%, "
        "sebab diskaun kedua dikira atas harga yang dah turun.",
    )


CURATED: list[Item] = [
    (
        "Kalau semua kucing ada ekor, dan Tompok ada ekor, adakah Tompok mesti kucing?",
        "Tidak semestinya.",
        [
            "Premis: semua kucing ada ekor.",
            "Itu tak bermaksud semua yang ada ekor ialah kucing.",
            "Anjing, lembu, tikus pun ada ekor.",
        ],
        "Ini kesilapan logik yang dipanggil 'affirming the consequent'. 'Semua A ialah B' tidak bermakna 'semua B ialah A'.",
    ),
    (
        "Bapa aku ada 5 anak: Lala, Lele, Lili, Lolo, dan siapa lagi?",
        "Kau.",
        [
            "Corak Lala-Lele-Lili-Lolo menarik kau untuk jawab 'Lulu'.",
            "Tapi soalan tu kata 'bapa AKU', jadi kau salah seorang daripada 5 anak tu.",
        ],
        "Corak yang nampak jelas selalunya perangkap. Baca soalan sekali lagi sebelum jawab.",
    ),
    (
        "Sebiji bola dan sebatang kayu berharga RM1.10 semua sekali. Kayu tu RM1.00 lebih mahal dari bola. Berapa harga bola?",
        "RM0.05 (5 sen).",
        [
            "Katakan harga bola = x, jadi kayu = x + 1.00",
            "x + (x + 1.00) = 1.10",
            "2x = 0.10",
            "x = 0.05",
        ],
        "Jawapan naluri kebanyakan orang ialah 10 sen. Semak: kalau bola 10 sen, kayu 1.10, jumlah 1.20 -- salah.",
    ),
    (
        "Kalau 5 mesin ambil 5 minit untuk buat 5 barang, berapa lama 100 mesin buat 100 barang?",
        "5 minit.",
        [
            "5 mesin, 5 minit, 5 barang -> setiap mesin buat 1 barang dalam 5 minit.",
            "Kadar setiap mesin tak berubah bila mesin ditambah.",
            "100 mesin buat 100 barang serentak, masih 5 minit.",
        ],
        "Perangkapnya: otak nampak 100 dan mahu jawab 100 minit. Yang tetap di sini ialah kadar per mesin.",
    ),
    (
        "Di dalam kolam ada teratai yang berganda setiap hari. Hari ke-48 kolam penuh. Hari ke berapa kolam separuh penuh?",
        "Hari ke-47.",
        [
            "Kalau ia berganda setiap hari, keadaan sebelum penuh ialah separuh.",
            "Penuh pada hari 48, jadi separuh pada hari 47.",
        ],
        "Ini contoh kenapa pertumbuhan eksponen menipu deria. Sampai hari ke-40 pun kolam nampak hampir kosong.",
    ),
    (
        "Ada 3 kotak: satu penuh epal, satu penuh oren, satu campur. Semua label SALAH. Berapa banyak buah kau perlu keluarkan untuk betulkan semua label?",
        "Satu sahaja.",
        [
            "Ambil dari kotak berlabel 'campur'. Sebab semua label salah, kotak ni mesti bukan campur.",
            "Kalau keluar epal, kotak tu kotak epal.",
            "Maka kotak berlabel 'oren' tak boleh jadi oren (label salah) dan tak boleh jadi epal (dah diambil), jadi ia campur.",
            "Kotak terakhir ialah oren.",
        ],
        "Kunci teka-teki ni ialah maklumat 'SEMUA label salah'. Itu bukan hiasan, itu alat.",
    ),
    (
        "Kalau hari ini Rabu, hari apa 100 hari lagi?",
        "Jumaat.",
        [
            "100 ÷ 7 = 14 baki 2.",
            "14 minggu penuh bawa kita balik ke Rabu.",
            "Tambah 2 hari: Khamis, Jumaat.",
        ],
        "Untuk soalan hari, guna baki bahagi 7. Bahagian minggu penuh tak mengubah apa-apa.",
    ),
    (
        "Aku ada dua syiling, jumlahnya 30 sen, dan salah satunya bukan 20 sen. Apa dua syiling tu?",
        "20 sen dan 10 sen.",
        [
            "Ayat tu kata SALAH SATU bukan 20 sen.",
            "Itu tak menafikan yang satu lagi 20 sen.",
            "Jadi: satu 20 sen, satu 10 sen.",
        ],
        "Teka-teki ni menguji kau baca dengan teliti, bukan matematik.",
    ),
    (
        "Ada 4 orang nak seberang jambatan malam-malam dengan satu lampu suluh. Mereka ambil 1, 2, 7 dan 10 minit. Paling banyak 2 orang boleh seberang serentak dan mesti bawa lampu. Berapa masa minimum?",
        "17 minit.",
        [
            "1 dan 2 seberang bersama: 2 minit.",
            "1 balik dengan lampu: 1 minit (jumlah 3).",
            "7 dan 10 seberang bersama: 10 minit (jumlah 13).",
            "2 balik dengan lampu: 2 minit (jumlah 15).",
            "1 dan 2 seberang bersama: 2 minit (jumlah 17).",
        ],
        "Idea utamanya: hantar dua orang paling lambat BERSAMA-SAMA, supaya masa lambat tu dibayar sekali sahaja.",
    ),
    (
        "Kenapa hujah ni salah: 'Semua orang kaya yang aku kenal bekerja keras. Jadi kalau kau bekerja keras, kau akan jadi kaya.'",
        "Sebab dia terbalikkan arah dakwaan dan guna sampel yang berat sebelah.",
        [
            "Premis cuma kata: orang kaya yang DIA KENAL bekerja keras.",
            "Itu tak kata semua yang bekerja keras jadi kaya.",
            "Sampelnya pula hanya orang kaya -- ramai yang bekerja keras tapi tak kaya tak masuk kiraan langsung.",
        ],
        "Ini gabungan dua ralat: menterbalikkan implikasi, dan survivorship bias. Dua-dua sangat biasa dalam nasihat kejayaan.",
    ),
    (
        "Kalau kereta A bergerak 60 km/j ke timur dan kereta B 40 km/j ke barat dari tempat sama, berapa jarak antara mereka selepas 2 jam?",
        "200 km.",
        [
            "Mereka bergerak ke arah bertentangan, jadi laju berpisah = 60 + 40 = 100 km/j.",
            "Selepas 2 jam: 100 x 2 = 200 km.",
        ],
        "Kalau arah sama, kau TOLAK laju, bukan tambah. Baca arah dulu sebelum kira.",
    ),
    (
        "Ada 3 mentol di tingkat bawah dan 3 suis di tingkat atas. Kau boleh turun sekali sahaja. Macam mana nak tau suis mana untuk mentol mana?",
        "Guna haba.",
        [
            "Buka suis 1, biar 10 minit, lepas tu tutup.",
            "Buka suis 2, terus turun.",
            "Mentol yang menyala = suis 2.",
            "Mentol yang mati tapi panas = suis 1.",
            "Mentol yang mati dan sejuk = suis 3.",
        ],
        "Teka-teki ni ajar satu benda berguna: kadang-kadang maklumat tambahan datang dari saluran yang kau tak terfikir (haba, bukan cahaya).",
    ),
]


def _fmt(rng: random.Random, item: Item, effort: str) -> str:
    q, jawapan, langkah, nota = item
    if effort == "low":
        return jawapan
    if effort == "medium":
        return "\n".join(langkah) + f"\n\nJawapan: {jawapan}"
    if effort == "high":
        return (
            think(
                "Jangan terus jawab. Susun maklumat dulu.\n"
                + "\n".join(f"- {s}" for s in langkah)
                + "\nBaru tulis jawapan."
            )
            + "\n".join(f"{i}. {s}" for i, s in enumerate(langkah, start=1))
            + f"\n\nJawapan: {jawapan}"
            + (f"\n\n{nota}" if nota else "")
        )
    reason = (
        f"Soalan: {q}\n\n"
        "Mode max. Sia buat penuh.\n\n"
        "Langkah 1 -- faham soalan sebenar.\n"
        "Ada teka-teki yang menguji matematik, ada yang menguji pembacaan. Sia kena pastikan yang mana satu ni.\n\n"
        "Langkah 2 -- kerja:\n"
        + "\n".join(f"  - {s}" for s in langkah)
        + f"\n\nLangkah 3 -- jawapan sementara: {jawapan}\n\n"
        "Langkah 4 -- semak balik. Sia uji jawapan ni terhadap setiap syarat dalam soalan. Konsisten.\n\n"
        "Langkah 5 -- apa perangkap yang orang selalu terjebak di sini? Itu patut sia sebut, "
        "sebab itu yang buat user faham, bukan sekadar dapat jawapan."
    )
    body = (
        f"**Jawapan: {jawapan}**\n\nCara sampai ke situ:\n\n"
        + "\n".join(f"{i}. {s}" for i, s in enumerate(langkah, start=1))
    )
    if nota:
        body += f"\n\n{nota}"
    body += "\n\nKalau kau dapat jawapan lain, tunjuk langkah kau -- selalunya perbezaan muncul di satu baris je."
    return think(reason) + body


PROG = [g_beli_belah, g_umur_teka, g_susunan, g_bahagi_kek, g_tangki_air, g_diskaun_berganda]


def generate(rng: random.Random, n: int) -> list[dict]:
    out: list[dict] = []
    while len(out) < n:
        if rng.random() < 0.55:
            item = rng.choice(PROG)(rng)
            kategori = "reasoning.berayat"
        else:
            item = rng.choice(CURATED)
            kategori = "reasoning.tekateki"
        effort = pick_effort(rng, weights=(0.18, 0.32, 0.28, 0.22))
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", item[0]), ("assistant", _fmt(rng, item, effort))],
                category=kategori,
                effort=effort,
            )
        )
    return out
