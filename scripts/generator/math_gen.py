"""Soalan matematik yang dijana secara program.

Semua jawapan dikira oleh Python, jadi tiada risiko jawapan salah masuk dataset.
Nombor dipilih supaya hasilnya kemas (tiada perpuluhan berjela) melainkan memang
soalan tu pasal perpuluhan.

Setiap penjana pulangkan:
    (soalan, jawapan_ringkas, [langkah kerja], nota_atau_None)
"""

from __future__ import annotations

import math
import random
from fractions import Fraction

from .common import pick_effort, record, system_prompt, think

Item = tuple[str, str, list[str], str | None]

# --------------------------------------------------------------------------
# Penjana individu
# --------------------------------------------------------------------------


def g_tambah(rng: random.Random) -> Item:
    a, b = rng.randint(12, 9999), rng.randint(12, 9999)
    q = rng.choice([f"{a} + {b} berapa?", f"kira {a} + {b}", f"berapa jumlah {a} dan {b}?"])
    return (
        q,
        str(a + b),
        [f"{a} + {b}", f"= {a + b}"],
        None,
    )


def g_tolak(rng: random.Random) -> Item:
    a = rng.randint(200, 9999)
    b = rng.randint(12, a - 1)
    q = rng.choice([f"{a} - {b} berapa?", f"kira {a} tolak {b}", f"berapa beza antara {a} dan {b}?"])
    return (q, str(a - b), [f"{a} - {b}", f"= {a - b}"], None)


def g_darab(rng: random.Random) -> Item:
    a, b = rng.randint(11, 99), rng.randint(11, 99)
    q = rng.choice([f"{a} x {b} berapa?", f"kira {a} darab {b}", f"berapa {a} * {b}?"])
    pecah = f"{a} x {b} = {a} x {b - b % 10} + {a} x {b % 10}" if b % 10 else f"{a} x {b}"
    langkah = [pecah]
    if b % 10:
        langkah.append(f"= {a * (b - b % 10)} + {a * (b % 10)}")
    langkah.append(f"= {a * b}")
    return (q, str(a * b), langkah, None)


def g_bahagi(rng: random.Random) -> Item:
    b = rng.randint(3, 40)
    hasil = rng.randint(4, 200)
    a = b * hasil
    q = rng.choice([f"{a} / {b} berapa?", f"kira {a} bahagi {b}", f"berapa {a} ÷ {b}?"])
    return (q, str(hasil), [f"{a} ÷ {b}", f"= {hasil}"], None)


def g_peratus(rng: random.Random) -> Item:
    p = rng.choice([5, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75])
    n = rng.choice([40, 80, 120, 150, 200, 240, 300, 360, 400, 500, 800, 1200])
    hasil = n * p / 100
    hasil_s = f"{hasil:g}"
    q = rng.choice([f"{p}% daripada {n} berapa?", f"kira {p} peratus dari {n}", f"berapa {p}% x {n}?"])
    return (
        q,
        hasil_s,
        [f"{p}% = {p}/100 = {p / 100:g}", f"{p / 100:g} x {n} = {hasil_s}"],
        None,
    )


def g_diskaun(rng: random.Random) -> Item:
    harga = rng.choice([59, 89, 120, 150, 199, 250, 320, 480, 599, 750, 1200])
    p = rng.choice([10, 15, 20, 25, 30, 40, 50])
    potong = harga * p / 100
    akhir = harga - potong
    q = rng.choice(
        [
            f"baju harga RM{harga}, diskaun {p}%. berapa harga akhir?",
            f"kalau barang RM{harga} dapat diskaun {p}%, aku bayar berapa?",
            f"harga asal RM{harga}, potong {p}%. berapa jadinya?",
        ]
    )
    return (
        q,
        f"RM{akhir:,.2f}",
        [
            f"Diskaun = {p}% x RM{harga} = RM{potong:,.2f}",
            f"Harga akhir = RM{harga} - RM{potong:,.2f} = RM{akhir:,.2f}",
        ],
        "Jalan pintas: bayar (100-{p})% = {sisa}% je, jadi RM{harga} x {sisa_d} = RM{akhir:,.2f}".format(
            p=p, sisa=100 - p, sisa_d=(100 - p) / 100, harga=harga, akhir=akhir
        ),
    )


def g_purata(rng: random.Random) -> Item:
    n = rng.randint(4, 7)
    nums = [rng.randint(10, 100) for _ in range(n)]
    jumlah = sum(nums)
    purata = jumlah / n
    senarai = ", ".join(str(x) for x in nums)
    q = rng.choice([f"berapa purata bagi {senarai}?", f"kira min: {senarai}", f"purata nombor ni berapa: {senarai}"])
    return (
        q,
        f"{purata:g}",
        [f"Jumlah = {' + '.join(str(x) for x in nums)} = {jumlah}", f"Purata = {jumlah} ÷ {n} = {purata:g}"],
        None,
    )


def g_laju(rng: random.Random) -> Item:
    laju = rng.choice([40, 50, 60, 70, 80, 90, 100, 110, 120])
    jam = rng.choice([Fraction(1, 2), Fraction(3, 4), Fraction(1), Fraction(3, 2), Fraction(2), Fraction(5, 2), Fraction(3)])
    jarak = laju * jam
    jam_s = f"{float(jam):g}"
    q = rng.choice(
        [
            f"kereta bergerak {laju} km/j selama {jam_s} jam. berapa jarak?",
            f"kalau laju {laju} km/j dan masa {jam_s} jam, jarak berapa?",
        ]
    )
    return (
        q,
        f"{float(jarak):g} km",
        [f"Jarak = laju x masa", f"= {laju} x {jam_s}", f"= {float(jarak):g} km"],
        None,
    )


def g_masa_perjalanan(rng: random.Random) -> Item:
    laju = rng.choice([40, 50, 60, 80, 100])
    jam = rng.choice([2, 3, 4, 5])
    jarak = laju * jam
    q = rng.choice(
        [
            f"jarak {jarak} km, laju {laju} km/j. berapa jam sampai?",
            f"kalau aku pandu {jarak} km pada {laju} km/j, berapa lama?",
        ]
    )
    return (
        q,
        f"{jam} jam",
        [f"Masa = jarak ÷ laju", f"= {jarak} ÷ {laju}", f"= {jam} jam"],
        None,
    )


def g_luas_segiempat(rng: random.Random) -> Item:
    p, l = rng.randint(3, 40), rng.randint(3, 40)
    q = rng.choice(
        [
            f"luas segi empat tepat panjang {p} m lebar {l} m berapa?",
            f"kira luas segiempat {p}m x {l}m",
        ]
    )
    return (
        q,
        f"{p * l} m persegi",
        [f"Luas = panjang x lebar", f"= {p} x {l} = {p * l} m persegi"],
        f"Perimeter pula 2({p}+{l}) = {2 * (p + l)} m, kalau kau perlukan.",
    )


def g_luas_bulatan(rng: random.Random) -> Item:
    r = rng.randint(2, 30)
    luas = math.pi * r * r
    q = rng.choice([f"luas bulatan jejari {r} cm berapa?", f"kira luas bulatan dengan r = {r} cm"])
    return (
        q,
        f"kira-kira {luas:.2f} cm persegi",
        [f"Luas = pi x r^2", f"= pi x {r}^2 = {r * r}pi", f"= {luas:.2f} cm persegi"],
        f"Lilitan = 2 x pi x {r} = {2 * math.pi * r:.2f} cm.",
    )


def g_luas_segitiga(rng: random.Random) -> Item:
    tapak = rng.choice([4, 6, 8, 10, 12, 14, 16, 20])
    tinggi = rng.choice([3, 5, 7, 9, 11, 15])
    luas = tapak * tinggi / 2
    q = f"segitiga tapak {tapak} cm tinggi {tinggi} cm. luas berapa?"
    return (
        q,
        f"{luas:g} cm persegi",
        ["Luas = 1/2 x tapak x tinggi", f"= 1/2 x {tapak} x {tinggi}", f"= {luas:g} cm persegi"],
        None,
    )


def g_gcd_lcm(rng: random.Random) -> Item:
    a, b = rng.randint(6, 90), rng.randint(6, 90)
    g = math.gcd(a, b)
    l = a * b // g
    if rng.random() < 0.5:
        q = f"cari GCD (faktor sepunya terbesar) bagi {a} dan {b}"
        return (q, str(g), [f"GCD({a}, {b}) = {g}"], f"LCM dia pula = {a}x{b}/{g} = {l}.")
    q = f"cari LCM (gandaan sepunya terkecil) bagi {a} dan {b}"
    return (q, str(l), [f"GCD({a}, {b}) = {g}", f"LCM = ({a} x {b}) ÷ {g} = {l}"], None)


def g_linear(rng: random.Random) -> Item:
    a = rng.randint(2, 12)
    x = rng.randint(-12, 20)
    b = rng.randint(-30, 30)
    c = a * x + b
    tanda = "+" if b >= 0 else "-"
    q = f"selesaikan untuk x: {a}x {tanda} {abs(b)} = {c}"
    return (
        q,
        f"x = {x}",
        [
            f"{a}x {tanda} {abs(b)} = {c}",
            f"{a}x = {c} {'-' if b >= 0 else '+'} {abs(b)} = {c - b}",
            f"x = {c - b} ÷ {a} = {x}",
        ],
        None,
    )


def g_sistem(rng: random.Random) -> Item:
    x, y = rng.randint(-8, 12), rng.randint(-8, 12)
    a1, b1 = rng.randint(1, 6), rng.randint(1, 6)
    a2, b2 = rng.randint(1, 6), rng.randint(1, 6)
    while a1 * b2 - a2 * b1 == 0:
        a2, b2 = rng.randint(1, 6), rng.randint(1, 6)
    c1, c2 = a1 * x + b1 * y, a2 * x + b2 * y
    q = f"selesaikan sistem ni:\n{a1}x + {b1}y = {c1}\n{a2}x + {b2}y = {c2}"
    det = a1 * b2 - a2 * b1
    return (
        q,
        f"x = {x}, y = {y}",
        [
            "Guna kaedah penghapusan.",
            f"Darab persamaan 1 dengan {b2}: {a1 * b2}x + {b1 * b2}y = {c1 * b2}",
            f"Darab persamaan 2 dengan {b1}: {a2 * b1}x + {b1 * b2}y = {c2 * b1}",
            f"Tolak: {det}x = {c1 * b2 - c2 * b1}, jadi x = {x}",
            f"Gantikan balik: y = {y}",
        ],
        "Semak: masukkan balik dua-dua nilai dalam persamaan asal. Kalau tak padan, kau silap di suatu tempat.",
    )


def g_faedah_mudah(rng: random.Random) -> Item:
    pokok = rng.choice([1000, 2000, 2500, 5000, 8000, 10000])
    kadar = rng.choice([3, 4, 5, 6, 8, 10])
    tahun = rng.choice([2, 3, 4, 5])
    faedah = pokok * kadar * tahun / 100
    q = f"simpan RM{pokok} pada faedah mudah {kadar}% setahun untuk {tahun} tahun. berapa faedah?"
    return (
        q,
        f"RM{faedah:,.2f}",
        [
            "Faedah mudah = P x r x t",
            f"= {pokok} x {kadar / 100:g} x {tahun}",
            f"= RM{faedah:,.2f}",
        ],
        f"Jumlah akhir = RM{pokok} + RM{faedah:,.2f} = RM{pokok + faedah:,.2f}.",
    )


def g_faedah_kompaun(rng: random.Random) -> Item:
    pokok = rng.choice([1000, 2000, 5000, 10000])
    kadar = rng.choice([3, 5, 6, 8, 10])
    tahun = rng.choice([2, 3, 4, 5])
    akhir = pokok * (1 + kadar / 100) ** tahun
    q = f"RM{pokok} dilabur pada {kadar}% kompaun setahun selama {tahun} tahun. berapa nilai akhir?"
    return (
        q,
        f"kira-kira RM{akhir:,.2f}",
        [
            "A = P(1 + r)^t",
            f"= {pokok} x (1 + {kadar / 100:g})^{tahun}",
            f"= {pokok} x {(1 + kadar / 100) ** tahun:.6f}",
            f"= RM{akhir:,.2f}",
        ],
        f"Faedah yang diperoleh = RM{akhir - pokok:,.2f}. Beza dengan faedah mudah "
        f"(RM{pokok * kadar * tahun / 100:,.2f}) datang dari faedah atas faedah.",
    )


def g_nisbah(rng: random.Random) -> Item:
    a, b = rng.randint(2, 9), rng.randint(2, 9)
    unit = rng.choice([6, 8, 10, 12, 15, 20])
    jumlah = (a + b) * unit
    q = f"duit RM{jumlah} dibahagi ikut nisbah {a}:{b}. berapa setiap bahagian?"
    return (
        q,
        f"RM{a * unit} dan RM{b * unit}",
        [
            f"Jumlah bahagian = {a} + {b} = {a + b}",
            f"Satu bahagian = RM{jumlah} ÷ {a + b} = RM{unit}",
            f"Bahagian pertama = {a} x RM{unit} = RM{a * unit}",
            f"Bahagian kedua = {b} x RM{unit} = RM{b * unit}",
        ],
        f"Semak: RM{a * unit} + RM{b * unit} = RM{jumlah}. Padan.",
    )


def g_perubahan_peratus(rng: random.Random) -> Item:
    lama = rng.choice([40, 50, 60, 80, 120, 150, 200, 250])
    naik = rng.choice([True, False])
    p = rng.choice([10, 20, 25, 50])
    baru = lama * (1 + p / 100) if naik else lama * (1 - p / 100)
    q = f"harga naik dari RM{lama} ke RM{baru:g}. berapa peratus perubahan?" if naik else (
        f"harga turun dari RM{lama} ke RM{baru:g}. berapa peratus perubahan?"
    )
    arah = "kenaikan" if naik else "penurunan"
    return (
        q,
        f"{p}% {arah}",
        [
            f"Beza = |{baru:g} - {lama}| = {abs(baru - lama):g}",
            f"Peratus = {abs(baru - lama):g} ÷ {lama} x 100",
            f"= {p}% ({arah})",
        ],
        "Ingat: peratus perubahan sentiasa dibahagi dengan nilai ASAL, bukan nilai baru.",
    )


def g_kebarangkalian_dadu(rng: random.Random) -> Item:
    jenis = rng.choice(["genap", "lebih besar dari 4", "nombor perdana", "6", "kurang dari 3"])
    peta = {
        "genap": [2, 4, 6],
        "lebih besar dari 4": [5, 6],
        "nombor perdana": [2, 3, 5],
        "6": [6],
        "kurang dari 3": [1, 2],
    }
    baik = peta[jenis]
    pecahan = Fraction(len(baik), 6)
    q = f"lambung sebiji dadu adil. berapa kebarangkalian dapat {jenis}?"
    return (
        q,
        f"{pecahan} (kira-kira {float(pecahan) * 100:.1f}%)",
        [
            f"Hasil yang mungkin: 6",
            f"Hasil yang memenuhi syarat: {', '.join(str(x) for x in baik)} -> {len(baik)}",
            f"P = {len(baik)}/6 = {pecahan}",
        ],
        None,
    )


def g_kebarangkalian_kad(rng: random.Random) -> Item:
    pilihan = [
        ("kad hati", 13),
        ("kad muka (J, Q, K)", 12),
        ("Ace", 4),
        ("kad merah", 26),
        ("kad hitam bernombor 2-10", 18),
    ]
    nama, kira = rng.choice(pilihan)
    pecahan = Fraction(kira, 52)
    q = f"cabut satu kad dari 52 kad. berapa kebarangkalian dapat {nama}?"
    return (
        q,
        f"{pecahan} (kira-kira {float(pecahan) * 100:.1f}%)",
        [f"Bilangan {nama} = {kira}", f"Jumlah kad = 52", f"P = {kira}/52 = {pecahan}"],
        None,
    )


def g_jujukan(rng: random.Random) -> Item:
    if rng.random() < 0.5:
        mula = rng.randint(1, 20)
        beza = rng.randint(2, 12)
        siri = [mula + i * beza for i in range(5)]
        seterusnya = mula + 5 * beza
        q = f"apa nombor seterusnya: {', '.join(str(x) for x in siri)}, ?"
        return (
            q,
            str(seterusnya),
            [f"Beza antara sebutan tetap: {beza}", f"Sebutan seterusnya = {siri[-1]} + {beza} = {seterusnya}"],
            f"Ini jujukan aritmetik. Sebutan ke-n = {mula} + (n-1) x {beza}.",
        )
    mula = rng.randint(1, 5)
    nisbah = rng.randint(2, 4)
    siri = [mula * nisbah**i for i in range(5)]
    seterusnya = mula * nisbah**5
    q = f"apa nombor seterusnya: {', '.join(str(x) for x in siri)}, ?"
    return (
        q,
        str(seterusnya),
        [f"Setiap sebutan didarab {nisbah}", f"Sebutan seterusnya = {siri[-1]} x {nisbah} = {seterusnya}"],
        f"Ini jujukan geometri dengan nisbah sepunya {nisbah}.",
    )


def g_tukar_unit(rng: random.Random) -> Item:
    kes = rng.choice(["km_m", "kg_g", "jam_minit", "c_f", "f_c", "m_cm", "l_ml"])
    if kes == "km_m":
        v = rng.choice([1.5, 2, 3.2, 4, 7.5, 12, 25])
        return (f"{v:g} km berapa meter?", f"{v * 1000:g} m", [f"1 km = 1000 m", f"{v:g} x 1000 = {v * 1000:g} m"], None)
    if kes == "kg_g":
        v = rng.choice([0.5, 1.2, 2, 3.5, 8, 15])
        return (f"{v:g} kg berapa gram?", f"{v * 1000:g} g", ["1 kg = 1000 g", f"{v:g} x 1000 = {v * 1000:g} g"], None)
    if kes == "jam_minit":
        v = rng.choice([1.5, 2, 2.25, 3, 4.5, 6])
        return (f"{v:g} jam berapa minit?", f"{v * 60:g} minit", ["1 jam = 60 minit", f"{v:g} x 60 = {v * 60:g} minit"], None)
    if kes == "c_f":
        c = rng.choice([-10, 0, 15, 20, 25, 30, 37, 40, 100])
        f = c * 9 / 5 + 32
        return (
            f"{c} darjah Celsius berapa Fahrenheit?",
            f"{f:g}F",
            ["F = C x 9/5 + 32", f"= {c} x 1.8 + 32", f"= {f:g}F"],
            None,
        )
    if kes == "f_c":
        f = rng.choice([32, 50, 68, 86, 98.6, 212])
        c = (f - 32) * 5 / 9
        return (
            f"{f:g} darjah Fahrenheit berapa Celsius?",
            f"{c:.1f}C",
            ["C = (F - 32) x 5/9", f"= ({f:g} - 32) x 5/9", f"= {c:.1f}C"],
            None,
        )
    if kes == "m_cm":
        v = rng.choice([0.75, 1.2, 2.5, 3, 8.4])
        return (f"{v:g} meter berapa cm?", f"{v * 100:g} cm", ["1 m = 100 cm", f"{v:g} x 100 = {v * 100:g} cm"], None)
    v = rng.choice([0.5, 1.25, 2, 3.5, 5])
    return (f"{v:g} liter berapa ml?", f"{v * 1000:g} ml", ["1 L = 1000 ml", f"{v:g} x 1000 = {v * 1000:g} ml"], None)


def g_kerja_bersama(rng: random.Random) -> Item:
    a = rng.choice([2, 3, 4, 6])
    b = rng.choice([3, 4, 6, 12])
    while b == a:
        b = rng.choice([3, 4, 6, 12])
    kadar = Fraction(1, a) + Fraction(1, b)
    masa = 1 / kadar
    q = (
        f"Ali siapkan satu kerja dalam {a} jam, Abu dalam {b} jam. "
        "kalau buat sama-sama, berapa jam siap?"
    )
    return (
        q,
        f"{masa} jam (kira-kira {float(masa):.2f} jam)",
        [
            f"Kadar Ali = 1/{a} kerja sejam",
            f"Kadar Abu = 1/{b} kerja sejam",
            f"Kadar bersama = 1/{a} + 1/{b} = {kadar}",
            f"Masa = 1 ÷ {kadar} = {masa} jam",
        ],
        "Kesilapan biasa: purata masa mereka. Itu salah -- yang boleh ditambah ialah KADAR, bukan masa.",
    )


def g_umur(rng: random.Random) -> Item:
    anak = rng.randint(5, 20)
    gandaan = rng.choice([2, 3, 4])
    bapa = anak * gandaan
    tahun = rng.randint(3, 15)
    q = (
        f"umur bapa sekarang {bapa} tahun, anak {anak} tahun. "
        f"berapa umur mereka {tahun} tahun lagi?"
    )
    return (
        q,
        f"Bapa {bapa + tahun}, anak {anak + tahun}",
        [
            f"Bapa: {bapa} + {tahun} = {bapa + tahun}",
            f"Anak: {anak} + {tahun} = {anak + tahun}",
        ],
        f"Perhatian: beza umur kekal {bapa - anak} tahun selama-lamanya. Yang berubah ialah nisbah.",
    )


def g_kuasa_dua(rng: random.Random) -> Item:
    n = rng.randint(11, 40)
    q = rng.choice([f"{n} kuasa dua berapa?", f"kira {n}^2"])
    return (q, str(n * n), [f"{n}^2 = {n} x {n} = {n * n}"], None)


def g_punca_kuasa(rng: random.Random) -> Item:
    n = rng.randint(4, 40)
    q = f"punca kuasa dua bagi {n * n} berapa?"
    return (q, str(n), [f"{n} x {n} = {n * n}", f"jadi punca kuasa dua {n * n} = {n}"], None)


GENERATORS = [
    g_tambah,
    g_tolak,
    g_darab,
    g_bahagi,
    g_peratus,
    g_diskaun,
    g_purata,
    g_laju,
    g_masa_perjalanan,
    g_luas_segiempat,
    g_luas_bulatan,
    g_luas_segitiga,
    g_gcd_lcm,
    g_linear,
    g_sistem,
    g_faedah_mudah,
    g_faedah_kompaun,
    g_nisbah,
    g_perubahan_peratus,
    g_kebarangkalian_dadu,
    g_kebarangkalian_kad,
    g_jujukan,
    g_tukar_unit,
    g_kerja_bersama,
    g_umur,
    g_kuasa_dua,
    g_punca_kuasa,
]


# --------------------------------------------------------------------------
# Susun jawapan ikut mode
# --------------------------------------------------------------------------


def _format(rng: random.Random, item: Item, effort: str) -> str:
    q, jawapan, langkah, nota = item

    if effort == "low":
        return jawapan

    if effort == "medium":
        kerja = "\n".join(langkah)
        return f"{kerja}\n\nJawapan: {jawapan}"

    if effort == "high":
        reason = "Kira langkah demi langkah, jangan lompat.\n" + "\n".join(langkah) + "\nSemak sekali lagi sebelum tulis."
        kerja = "\n".join(f"{i}. {s}" for i, s in enumerate(langkah, start=1))
        body = f"{kerja}\n\nJawapan: {jawapan}"
        if nota:
            body += f"\n\n{nota}"
        return think(reason) + body

    reason = (
        f"Soalan: {q}\n"
        "Mode max. Sia buat penuh: faham dulu, kira, lepas tu semak balik.\n\n"
        "Langkah kerja:\n"
        + "\n".join(f"  {i}. {s}" for i, s in enumerate(langkah, start=1))
        + f"\n\nJawapan sementara: {jawapan}\n"
        "Semak semula: sia ulang kiraan dari awal secara mental. Nombor konsisten.\n"
        "Anggaran kasar pun kena munasabah -- kalau jawapan jauh dari anggaran, mesti ada silap. "
        "Di sini tiada percanggahan.\n"
        "Sia juga akan tambah nota berguna supaya user faham CARA, bukan hafal jawapan."
    )
    kerja = "\n".join(f"{i}. {s}" for i, s in enumerate(langkah, start=1))
    body = f"**Jawapan: {jawapan}**\n\nCara kira:\n\n{kerja}"
    if nota:
        body += f"\n\nNota: {nota}"
    body += (
        "\n\nSemakan: sia kira dua kali dan dapat nombor sama. "
        "Kalau kau dapat lain, tunjuk kerja kau -- senang nak cari di mana tersasar."
    )
    return think(reason) + body


def generate(rng: random.Random, n: int) -> list[dict]:
    out: list[dict] = []
    while len(out) < n:
        gen = rng.choice(GENERATORS)
        item = gen(rng)
        # Kiraan dua langkah tak berbaloi dilabel 'max' -- thinking panjang
        # untuk '3131 / 31' mengajar model membazir token.
        if len(item[2]) <= 2:
            effort = rng.choice(("low", "low", "medium"))
        else:
            effort = pick_effort(rng, weights=(0.22, 0.33, 0.26, 0.19))
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", item[0]), ("assistant", _format(rng, item, effort))],
                category=f"math.{gen.__name__[2:]}",
                effort=effort,
            )
        )
    return out
