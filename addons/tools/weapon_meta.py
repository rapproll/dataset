"""Single source of truth for the weapon roster (shared by the asset builders)."""

NS = "gravesl"
ADDON_NAME = "grave sl by rap"

# id, display name, colour code, attack damage, element key, one-line lore
WEAPONS = [
    ("prahara_agni",   "Prahara Agni",   "6", 10, "fire",    "Bilah Sang Dewa Api"),
    ("wardenlier",     "Wardenlier",     "3", 15, "sculk",   "Sabit Sunyi Sang Penjaga"),
    ("kalabeku",       "Kalabeku",       "b",  9, "ice",     "Sabit Zaman Es"),
    ("guntur_wisesa",  "Guntur Wisesa",  "e", 12, "thunder", "Kehendak Sang Halilintar"),
    ("cahaya_nirwana", "Cahaya Nirwana", "f",  9, "holy",    "Pedang Penghakiman Suci"),
    ("bisa_halimun",   "Bisa Halimun",   "a",  8, "poison",  "Taring Kabut Beracun"),
    ("nadi_darah",     "Nadi Darah",     "c", 11, "blood",   "Sabit Pemanen Darah"),
    ("sumpah_firaun",  "Sumpah Firaun",  "g", 10, "sand",    "Bilah Kutukan Gurun"),
    ("amuk_rimba",     "Amuk Rimba",     "2",  9, "nature",  "Tombak Penjaga Rimba"),
    ("lorong_kosmos",  "Lorong Kosmos",  "d", 12, "cosmic",  "Pedang Pembelah Ruang"),
    ("murka_iblis",    "Murka Iblis",    "5", 13, "demon",   "Kapak Raja Iblis"),
]

# element -> (skill1, skill2, ultimate, mobility) display names, used for lang + docs
SKILL_NAMES = {
    "prahara_agni":   ("Narasi Sang Dewa Api", "Neraka", "Hantaman Raja Api", "Lonjakan Api"),
    "wardenlier":     ("Jerat Sculk", "Nyanyian Kegelapan", "Kiamat Sonik", "Gaung Kelam"),
    "kalabeku":       ("Badai Salju", "Sangkar Es", "Zaman Es", "Seluncur Beku"),
    "guntur_wisesa":  ("Rantai Halilintar", "Kubah Statis", "Amarah Langit", "Kilat Kedip"),
    "cahaya_nirwana": ("Penghakiman Suci", "Perisai Nirwana", "Fajar Terakhir", "Sayap Cahaya"),
    "bisa_halimun":   ("Wabah Hijau", "Rawa Beracun", "Kematian Perlahan", "Kabut Bisa"),
    "nadi_darah":     ("Sedotan Darah", "Lingkaran Sesajen", "Kutukan Merah", "Rembesan Darah"),
    "sumpah_firaun":  ("Badai Gurun", "Sarkofagus", "Amarah Firaun", "Pasir Fana"),
    "amuk_rimba":     ("Cengkeraman Akar", "Hutan Purba", "Kutukan Rimba", "Terjangan Akar"),
    "lorong_kosmos":  ("Hujan Meteor", "Singularitas", "Keruntuhan Bintang", "Lompatan Dimensi"),
    "murka_iblis":    ("Gerbang Neraka", "Perjanjian Iblis", "Kiamat Iblis", "Terkaman Iblis"),
}

# element accent colours (r, g, b) for generated UI art
ELEMENT_RGB = {
    "fire": (255, 138, 40),
    "sculk": (40, 220, 205),
    "ice": (150, 226, 255),
    "thunder": (255, 232, 110),
    "holy": (255, 248, 205),
    "poison": (140, 240, 90),
    "blood": (235, 55, 70),
    "sand": (240, 205, 120),
    "nature": (90, 220, 120),
    "cosmic": (200, 130, 255),
    "demon": (185, 90, 255),
}
