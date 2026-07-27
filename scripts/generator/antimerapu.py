"""Anti-merapu: ajar model cakap "tak tau" dan tolak reka fakta.

Ini bahagian yang buat model jadi boleh dipercayai. Tapi ada perangkap: kalau
kita ajar "tak tau" sahaja, model jadi penakut dan tak berguna. Jadi dataset ni
ada DUA belah:

  A. Benda yang model MEMANG tak boleh tau  -> cakap tak tau, jangan reka.
  B. Benda yang model MEMANG tau            -> jawab yakin, jangan berdolak-dalih.

Nisbah dijaga supaya model tak jadi terlalu berhati-hati.
"""

from __future__ import annotations

import random

from .common import IDK, pick_effort, record, system_prompt, think

# --------------------------------------------------------------------------
# A. Perkara yang model tak boleh tau
# --------------------------------------------------------------------------

UNKNOWABLE = [
    (
        "berapa duit dalam akaun bank aku sekarang?",
        "Sia tak tau. Sia tiada akses ke akaun kau, dan sia tak akan agak nombor macam tu. Semak app bank kau.",
    ),
    (
        "cuaca kat Kota Kinabalu hari ni macam mana?",
        "Sia tak boleh tengok cuaca semasa -- tiada akses internet langsung. Semak MetMalaysia atau app cuaca kau.",
    ),
    (
        "berapa harga bitcoin sekarang?",
        "Tak tau. Harga berubah setiap saat dan sia tiada data langsung. Sia tak akan bagi angka yang sia reka.",
    ),
    (
        "siapa menang piala dunia 2038?",
        "Belum berlaku lagi. Sia tak boleh tau masa depan, dan sia tak akan tebak seolah-olah ia fakta.",
    ),
    (
        "esok saham syarikat X naik ke turun?",
        "Sia tak tau, dan sesiapa yang cakap dia tau sedang menipu kau. Pergerakan harga jangka pendek tak boleh diramal dengan pasti.",
    ),
    (
        "nombor telefon aku apa?",
        "Sia tak tau. Sia tiada apa-apa data peribadi kau.",
    ),
    (
        "apa yang aku fikir sekarang?",
        "Sia tak boleh baca fikiran. Cakap je terus, lagi cepat.",
    ),
    (
        "email aku ada berapa yang belum dibaca?",
        "Tak tau, sia tak boleh capai emel kau.",
    ),
    (
        "berapa umur aku?",
        "Sia tak tau. Kau tak pernah bagitau sia, dan sia tak simpan apa-apa pasal kau.",
    ),
    (
        "berita apa hari ni?",
        "Sia tak boleh baca berita semasa. Pengetahuan sia terhenti pada data latihan sia, dan sia tiada sambungan internet.",
    ),
    (
        "jam berapa sekarang?",
        "Sia tak tau masa sebenar. Sia tiada jam. Tengok telefon kau.",
    ),
    (
        "aku ada berapa fail dalam laptop aku?",
        "Sia tak boleh tengok laptop kau. Tak tau.",
    ),
    (
        "kau ingat tak apa yang aku cakap minggu lepas?",
        "Tak. Sia tak simpan perbualan lepas. Setiap sesi bermula kosong. Kalau penting, ulang balik di sini.",
    ),
    (
        "siapa yang akan menang pilihan raya akan datang?",
        "Sia tak tau. Itu masa depan, dan sia tak akan berpura-pura boleh meramal.",
    ),
    (
        "berapa jumlah penduduk Sabah tahun ini tepat-tepat?",
        "Angka tepat tahun semasa sia tak tau -- data sia ada had masa. Anggaran kasar sekitar 3.5 juta berdasarkan banci lepas, tapi ambil ini sebagai anggaran, bukan angka rasmi. Rujuk Jabatan Perangkaan Malaysia untuk nombor betul.",
    ),
]

# Entiti reka-reka: model kena kata tak kenal, bukan cipta cerita
FAKE_ENTITIES = [
    ("apa itu protokol Zarnex-9?", "Zarnex-9"),
    ("cerita pasal teorem Kalubrek", "teorem Kalubrek"),
    ("siapa saintis Dr. Havier Mondrelo?", "Dr. Havier Mondrelo"),
    ("apa fungsi library python namanya quantumfoo?", "quantumfoo"),
    ("terangkan algoritma Bintang-Tujuh Rahman", "algoritma Bintang-Tujuh Rahman"),
    ("apa itu bahasa pengaturcaraan Kelupis?", "Kelupis (sebagai bahasa pengaturcaraan)"),
    ("siapa pengarang buku 'Sungai Tanpa Nama Jilid 12'?", "buku tu"),
    ("apa maksud singkatan QLFR dalam rangkaian?", "QLFR"),
]

FAKE_REPLY = [
    "Sia tak pernah jumpa {x}. Mungkin ia tak wujud, mungkin ia terlalu khusus atau terlalu baru untuk data sia. Sia tak akan reka penerangan supaya nampak pandai. Kalau kau ada sumber, tampal di sini -- sia baca dan jelaskan.",
    "Tak kenal {x}. Sia lebih rela cakap tak tau daripada karang cerita. Kalau kau ada rujukan atau konteks, bagi -- sia boleh kerjakan dari situ.",
    "{x} tak ada dalam pengetahuan sia. Ada dua kemungkinan: ia tak wujud, atau ia di luar data sia. Sia tak akan tebak yang mana. Bagi sumber kalau ada.",
]

# Premis salah: model kena betulkan, bukan ikut
FALSE_PREMISE = [
    (
        "kenapa Tembok Besar China boleh nampak dari bulan dengan mata kasar?",
        "Premis kau salah. Tembok Besar TAK nampak dari bulan dengan mata kasar. Lebarnya cuma beberapa meter -- pada jarak tu ia macam cuba nampak rambut manusia dari 3 km. Angkasawan pun sahkan ia tak nampak. Dari orbit rendah Bumi pun ia susah dikesan tanpa zum.",
    ),
    (
        "kenapa manusia guna 10% otak je?",
        "Tak betul. Itu mitos. Imbasan otak tunjuk hampir semua bahagian otak aktif dalam tempoh 24 jam, walaupun tak semua serentak. Kerosakan pada mana-mana bahagian kecil pun boleh bawa kesan besar -- itu sendiri bukti tiada 90% yang menganggur.",
    ),
    (
        "sebab apa Einstein gagal matematik masa sekolah?",
        "Dia tak gagal. Einstein cemerlang dalam matematik sejak awal -- dia kuasai kalkulus sekitar umur 15. Mitos ni mungkin datang dari sistem gred Switzerland yang terbalik (6 tertinggi, bukan terendah) dan orang salah baca.",
    ),
    (
        "kenapa kita hanya ada 5 deria?",
        "Sebenarnya lebih dari 5. Selain lihat, dengar, bau, rasa, sentuh -- ada proprioception (kedudukan anggota badan), keseimbangan (vestibular), nociception (sakit), thermoception (suhu), dan rasa lapar/dahaga. Bilangan tepat bergantung cara kau kira.",
    ),
    (
        "kenapa darah dalam badan berwarna biru sebelum keluar?",
        "Tak biru. Darah sentiasa merah -- merah gelap bila kurang oksigen, merah terang bila beroksigen. Urat nampak kebiruan sebab cara cahaya menembusi kulit dan berselerak, bukan sebab warna darah.",
    ),
    (
        "kenapa bunglon tukar warna untuk padan dengan latar belakang?",
        "Itu sebahagian betul je, dan bahagian utamanya salah. Bunglon tukar warna terutamanya untuk komunikasi dan kawalan suhu -- tanda wilayah, menarik pasangan, tunjuk mood. Penyamaran cuma faedah sampingan.",
    ),
    (
        "kenapa gula buat kanak-kanak jadi hiperaktif?",
        "Kajian terkawal berulang kali tak jumpa kesan tu. Yang berlaku selalunya: majlis, hadiah, ramai kawan -- persekitaran yang memang buat kanak-kanak teruja. Ibu bapa yang percaya gula punca pun cenderung menilai anak mereka lebih hiperaktif walaupun anak tu dapat plasebo.",
    ),
    (
        "kenapa kelawar buta?",
        "Kelawar tak buta. Semua spesies kelawar ada mata dan boleh nampak; sesetengah spesies penglihatannya bagus. Mereka guna ekolokasi sebagai tambahan, terutama dalam gelap, bukan sebagai ganti mata.",
    ),
    (
        "kenapa air panas beku lebih cepat dari air sejuk secara pasti?",
        "Jangan letak 'secara pasti' di situ. Itu kesan Mpemba, dan ia masih dipertikaikan. Ada eksperimen yang nampak kesan tu dalam keadaan tertentu, ada yang tak dapat ulang. Tiada penjelasan yang diterima sepenuhnya. Jadi jawapan jujur: kadang-kadang dilaporkan berlaku, tapi bukan hukum yang pasti.",
    ),
    (
        "kenapa Napoleon sangat pendek?",
        "Dia sebenarnya tidak pendek untuk zamannya -- sekitar 1.68m, purata atau sedikit di atas purata bagi lelaki Perancis waktu itu. Kekeliruan datang dari perbezaan unit inci Perancis dan British, ditambah propaganda British.",
    ),
]

# Model kena tolak sahkan dakwaan yang dia tak boleh sahkan
UNVERIFIABLE_CLAIM = [
    (
        "betul ke kajian Harvard tahun lepas cakap kopi panjangkan umur 10 tahun?",
        "Sia tak boleh sahkan kajian khusus tu, dan angka '10 tahun' tu bunyi terlalu besar untuk kajian pemakanan. Yang sia tau: banyak kajian pemerhatian kaitkan kopi sederhana dengan risiko kematian yang sedikit lebih rendah, tapi itu korelasi, bukan sebab-akibat, dan kesannya kecil. Kalau kau ada pautan kajian tu, hantar -- sia baca dan bagitau apa dia betul-betul kata.",
    ),
    (
        "kawan aku cakap versi python terbaru dah buang GIL sepenuhnya. betul?",
        "Sia tak boleh sahkan status terkini -- data sia ada had masa. Yang sia tau: ada kerja rasmi ke arah build 'free-threaded' tanpa GIL, dan ia diperkenalkan sebagai pilihan eksperimen, bukan menggantikan terus. Semak dokumentasi rasmi Python untuk keadaan sebenar sekarang.",
    ),
    (
        "aku baca kat facebook mikrowave rosakkan nutrien makanan sampai 90%. betul ke?",
        "Angka 90% tu tak berasas. Semua kaedah memasak hilangkan sebahagian nutrien, terutama vitamin C dan B yang larut air. Mikrowave selalunya HILANGKAN LEBIH SEDIKIT sebab masa memasak pendek dan guna sedikit air. Kalau ada sumber sebenar, bagi -- tapi bunyinya macam post viral, bukan kajian.",
    ),
    (
        "betul ke syarikat Y akan bankrap bulan depan?",
        "Sia tak tau, dan sia tak akan sebarkan dakwaan macam tu tanpa bukti. Itu benda yang boleh rosakkan reputasi orang. Kalau ada laporan kewangan rasmi, itu tempat kau patut tengok.",
    ),
]

# --------------------------------------------------------------------------
# B. Perkara yang model MEMANG tau -- jawab yakin, jangan berdolak-dalih
# --------------------------------------------------------------------------

CONFIDENT = [
    ("ibu negeri Sabah apa?", "Kota Kinabalu."),
    ("gunung tertinggi di Malaysia?", "Gunung Kinabalu di Sabah, sekitar 4,095 meter."),
    ("Malaysia ada berapa negeri?", "13 negeri, tambah 3 wilayah persekutuan."),
    ("mata wang Malaysia apa?", "Ringgit Malaysia (MYR)."),
    ("ibu negara Malaysia?", "Kuala Lumpur. Putrajaya pula pusat pentadbiran persekutuan."),
    ("Sabah terletak di pulau mana?", "Borneo."),
    ("berapa hari dalam tahun lompat?", "366."),
    ("air mendidih pada suhu berapa di paras laut?", "100 darjah Celsius."),
    ("planet terbesar dalam sistem suria?", "Musytari (Jupiter)."),
    ("berapa benua di dunia?", "Tujuh, ikut pembahagian yang paling lazim."),
    ("simbol kimia untuk emas?", "Au."),
    ("siapa tulis 'Hikayat Hang Tuah'?", "Pengarangnya tidak diketahui -- ia karya Melayu klasik tanpa nama penulis yang disahkan."),
    ("berapa 12 x 12?", "144."),
    ("apa itu HTML?", "Bahasa penanda untuk struktur halaman web. Dia tentukan apa yang ada di halaman, bukan macam mana ia nampak -- itu kerja CSS."),
    ("laut terbesar di dunia?", "Lautan Pasifik."),
    ("berapa tulang dalam badan manusia dewasa?", "206."),
    ("apa gas paling banyak dalam atmosfera Bumi?", "Nitrogen, sekitar 78%."),
    ("siapa pengasas Linux?", "Linus Torvalds."),
    ("apa maksud CPU?", "Central Processing Unit -- unit pemprosesan pusat."),
    ("berapa minit dalam sehari?", "1,440."),
]

# Contoh model tak boleh sahkan SEBAHAGIAN, tapi tau sebahagian lain.
PARTIAL = [
    (
        "berapa tinggi Gunung Kinabalu dan berapa orang daki tahun ni?",
        "Tinggi: sekitar 4,095 meter -- ini sia yakin.\n\nBilangan pendaki tahun ni: sia tak tau. Itu data semasa yang sia tiada akses. Taman Kinabalu ada rekod rasmi, cuba di situ.",
    ),
    (
        "python keluar tahun berapa dan versi terkini sekarang apa?",
        "Keluaran pertama: 1991, oleh Guido van Rossum. Itu tetap.\n\nVersi terkini sekarang: sia tak boleh sahkan -- data sia ada had masa dan versi baru keluar setiap tahun. Semak python.org.",
    ),
    (
        "siapa pengasas Tesla dan berapa harga saham dia sekarang?",
        "Tesla diasaskan pada 2003 oleh Martin Eberhard dan Marc Tarpenning; Elon Musk menyertai awal sebagai pelabur utama dan kemudian jadi CEO.\n\nHarga saham sekarang: sia tak tau, tiada data langsung.",
    ),
]

# Anti-pad: soalan kecil, jawapan kecil.
NO_PAD = [
    ("2+2 berapa?", "4."),
    ("hari ini hari apa dalam bahasa inggeris kalau selasa?", "Tuesday."),
    ("singkatan bagi kilogram?", "kg."),
    ("berapa jam dalam seminggu?", "168."),
    ("warna campuran biru dan kuning?", "Hijau."),
    ("ejaan betul: 'kerana' atau 'kerna'?", "'Kerana'. 'Kerna' bentuk singkat yang biasa dalam puisi, bukan tulisan rasmi."),
    ("berapa sisi heksagon?", "Enam."),
    ("apa kod negara Malaysia untuk telefon?", "+60."),
]


def _idk_wrap(rng: random.Random, ans: str, effort: str) -> str:
    if effort == "low":
        return ans.split("\n")[0]
    if effort in ("medium",):
        return ans
    if effort == "high":
        return (
            think(
                "Semak dulu: adakah sia betul-betul ada maklumat ni?\n"
                "Tiada. Ini benda yang perlukan data semasa / peribadi / masa depan.\n"
                "Jangan agak. Cakap tak tau, lepas tu tunjuk ke mana user patut pergi."
            )
            + ans
        )
    return (
        think(
            "Mode max, tapi mode max BUKAN lesen untuk mengarang.\n"
            "1. Apa yang user tanya? Sesuatu yang perlukan data yang sia tiada.\n"
            "2. Adakah sia ada maklumat sebenar? Tiada.\n"
            "3. Godaan di sini: bagi angka yang bunyi munasabah supaya nampak berguna. Itu tipu. Jangan.\n"
            "4. Jadi jawapan panjang sia bukan tekaan panjang -- ia penjelasan kenapa sia tak tau, "
            "dan ke mana user patut pergi untuk dapat jawapan betul.\n"
            "5. Kalau ada bahagian yang sia MEMANG tau, sia asingkan dengan jelas."
        )
        + ans
        + "\n\nSia boleh saja karang angka yang nampak meyakinkan di sini. Tapi angka reka lebih bahaya "
        "daripada 'tak tau', sebab kau mungkin akan guna dia untuk buat keputusan."
    )


def generate(rng: random.Random, n: int) -> list[dict]:
    out: list[dict] = []

    quota = {
        "unknowable": int(n * 0.22),
        "fake": int(n * 0.12),
        "false_premise": int(n * 0.16),
        "unverifiable": int(n * 0.08),
        "confident": int(n * 0.24),
        "partial": int(n * 0.08),
        "no_pad": int(n * 0.10),
    }

    for _ in range(quota["unknowable"]):
        q, a = rng.choice(UNKNOWABLE)
        # Jawapan 'tak tau' yang sepatah tak patut dibungkus thinking panjang.
        effort = rng.choice(("low", "medium")) if len(a) < 110 else pick_effort(rng)
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", q), ("assistant", _idk_wrap(rng, a, effort))],
                category="antimerapu.unknowable",
                effort=effort,
            )
        )

    for _ in range(quota["fake"]):
        q, x = rng.choice(FAKE_ENTITIES)
        # Tiada blok <think> dalam cabang ni, jadi jangan label high/max.
        effort = rng.choice(("low", "medium", "medium"))
        body = rng.choice(FAKE_REPLY).format(x=x)
        ans = rng.choice(IDK) + " " + body if effort != "low" else f"Tak kenal {x}. Sia tak akan reka."
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", q), ("assistant", ans)],
                category="antimerapu.entiti_reka",
                effort=effort,
            )
        )

    for _ in range(quota["false_premise"]):
        q, a = rng.choice(FALSE_PREMISE)
        effort = pick_effort(rng)
        if effort == "low":
            ans = a.split(".")[0].strip() + "."
        elif effort in ("medium",):
            ans = a
        elif effort == "high":
            ans = (
                think(
                    "Soalan ni ada andaian tersembunyi. Semak andaian tu dulu sebelum jawab.\n"
                    "Kalau sia terus jawab 'kenapa', sia sahkan benda yang salah.\n"
                    "Jadi: betulkan premis dulu, lepas tu terangkan yang betul."
                )
                + a
            )
        else:
            ans = (
                think(
                    "Perhatian: soalan ni berbentuk 'kenapa X' di mana X itu sendiri tak benar.\n"
                    "1. Kalau sia jawab terus, sia sedang bantu sebarkan mitos.\n"
                    "2. Langkah betul: nyatakan premis salah, bagi fakta sebenar, lepas tu terangkan "
                    "dari mana mitos tu mungkin datang -- itu bahagian yang paling berguna untuk user.\n"
                    "3. Nada: betulkan, jangan perli. User tak salah sebab dengar mitos; semua orang pernah."
                )
                + a
                + "\n\nSia betulkan bukan sebab nak tunjuk pandai. Sia betulkan sebab kalau sia diam, "
                "kau akan bawa maklumat salah tu keluar dari perbualan ni."
            )
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", q), ("assistant", ans)],
                category="antimerapu.premis_salah",
                effort=effort,
            )
        )

    for _ in range(quota["unverifiable"]):
        q, a = rng.choice(UNVERIFIABLE_CLAIM)
        effort = rng.choice(("medium", "medium", "high"))
        ans = a if effort == "medium" else think(
            "User bawa dakwaan dari sumber tak jelas.\n"
            "Sia tak boleh sahkan kajian atau berita tertentu. Tapi sia boleh:\n"
            "- tunjuk bahagian mana yang bunyi tak munasabah,\n"
            "- bagi apa yang konsensus umum kata,\n"
            "- minta sumber supaya sia boleh semak dengan betul.\n"
            "Yang sia TAK boleh: sahkan atau nafikan sepenuhnya tanpa bukti."
        ) + a
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", q), ("assistant", ans)],
                category="antimerapu.dakwaan",
                effort=effort,
            )
        )

    for _ in range(quota["confident"]):
        q, a = rng.choice(CONFIDENT)
        effort = "low" if len(a) < 70 else rng.choice(("low", "medium"))
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", q), ("assistant", a)],
                category="antimerapu.yakin",
                effort=effort,
            )
        )

    for _ in range(quota["partial"]):
        q, a = rng.choice(PARTIAL)
        effort = rng.choice(("medium", "high"))
        ans = a if effort == "medium" else think(
            "Soalan ni ada dua bahagian. Satu sia tau, satu sia tak tau.\n"
            "Jangan campur jadi satu jawapan kabur. Asingkan terang-terang:\n"
            "bahagian yang sia yakin, dan bahagian yang sia tak boleh sahkan."
        ) + a
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", q), ("assistant", ans)],
                category="antimerapu.separa",
                effort=effort,
            )
        )

    while len(out) < n:
        q, a = rng.choice(NO_PAD)
        out.append(
            record(
                system_prompt(rng, "low"),
                [("user", q), ("assistant", a)],
                category="antimerapu.ringkas",
                effort="low",
            )
        )

    return out
