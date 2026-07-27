"""Pengetahuan am: Sabah & Malaysia, sains, teknologi, bahasa.

Semua fakta di sini dipilih yang stabil (tak berubah setiap tahun). Apa-apa
yang bergerak -- harga, populasi semasa, versi perisian terkini -- sengaja
DITINGGALKAN, sebab benda tu tempat model belajar mengarut.
"""

from __future__ import annotations

import random

from .common import pick_effort, record, system_prompt, think

# (soalan, jawapan_ringkas, huraian_tambahan)
FAKTA: list[tuple[str, str, str]] = [
    # ---- Sabah ----
    (
        "apa gelaran Sabah?",
        "Negeri Di Bawah Bayu.",
        "Gelaran tu merujuk kedudukan Sabah di bawah laluan taufan yang biasa melanda Filipina, jadi negeri ni jarang dilanda taufan besar.",
    ),
    (
        "berapa tinggi Gunung Kinabalu?",
        "Sekitar 4,095 meter.",
        "Ia gunung tertinggi di Malaysia dan antara yang tertinggi di Asia Tenggara. Puncaknya dipanggil Low's Peak.",
    ),
    (
        "Taman Kinabalu tapak warisan dunia ke?",
        "Ya. Ia Tapak Warisan Dunia UNESCO pertama Malaysia, disenaraikan pada tahun 2000.",
        "Sebab utamanya kepelbagaian biologi -- taman ni ada ribuan spesies tumbuhan, termasuk banyak yang tak ada di tempat lain di dunia.",
    ),
    (
        "sungai terpanjang di Sabah?",
        "Sungai Kinabatangan, sekitar 560 km.",
        "Ia kedua terpanjang di Malaysia selepas Sungai Rajang di Sarawak. Kawasan hilirnya terkenal untuk melihat hidupan liar.",
    ),
    (
        "pusat pemuliharaan orang utan di Sabah kat mana?",
        "Sepilok, berhampiran Sandakan.",
        "Pusat ni memulihkan orang utan yatim atau yang diselamatkan, dan melatih mereka untuk kembali ke hutan.",
    ),
    (
        "apa itu Pesta Kaamatan?",
        "Pesta menuai masyarakat Kadazandusun di Sabah, disambut sepanjang Mei.",
        "Kemuncaknya pada 30-31 Mei. Ada Unduk Ngadau (ratu cantik pesta), tarian sumazau, dan sambutan kesyukuran atas hasil padi.",
    ),
    (
        "bila Sabah sertai Malaysia?",
        "16 September 1963.",
        "Pada tarikh sama, Sarawak dan Singapura turut menyertai. Sebab tu 16 September disambut sebagai Hari Malaysia.",
    ),
    (
        "kumpulan etnik terbesar di Sabah?",
        "Kadazan-Dusun.",
        "Selain itu ada Bajau, Murut, Rungus, Bisaya, Suluk, kaum Cina, dan ramai lagi. Sabah antara negeri paling pelbagai etnik di Malaysia.",
    ),
    (
        "pulau untuk menyelam terkenal di Sabah?",
        "Pulau Sipadan, berhampiran Semporna.",
        "Ia sering disenaraikan antara tapak menyelam terbaik dunia. Bilangan pelawat dihadkan setiap hari untuk melindungi terumbu.",
    ),
    (
        "apa itu Maliau Basin?",
        "Kawasan hutan terpencil di Sabah yang digelar 'Dunia Yang Hilang'.",
        "Ia lembangan berbentuk mangkuk yang dikelilingi tebing tinggi, jadi sebahagian besarnya kekal tak diterokai sehingga lewat abad ke-20.",
    ),
    (
        "haiwan apa yang hanya ada di Borneo?",
        "Antaranya monyet bekantan (proboscis), orang utan Borneo, dan gajah pygmy Borneo.",
        "Bekantan dikenali dengan hidung besar pada jantan. Ia hidup di hutan bakau dan tepi sungai.",
    ),
    (
        "bandar terbesar kedua di Sabah selepas Kota Kinabalu?",
        "Sandakan.",
        "Sandakan pernah jadi ibu negeri Borneo Utara sebelum Kota Kinabalu (dulu Jesselton) mengambil alih selepas Perang Dunia Kedua.",
    ),
    (
        "apa nama lama Kota Kinabalu?",
        "Jesselton.",
        "Nama tu ditukar kepada Kota Kinabalu pada 1967, sempena Gunung Kinabalu.",
    ),
    (
        "di mana Tip of Borneo?",
        "Tanjung Simpang Mengayau, di Kudat, Sabah.",
        "Itu hujung paling utara pulau Borneo, tempat Laut China Selatan bertemu Laut Sulu.",
    ),
    # ---- Malaysia ----
    (
        "Malaysia ada berapa negeri dan wilayah persekutuan?",
        "13 negeri dan 3 wilayah persekutuan.",
        "Wilayah persekutuan: Kuala Lumpur, Labuan, dan Putrajaya.",
    ),
    (
        "siapa ketua negara Malaysia?",
        "Yang di-Pertuan Agong.",
        "Baginda dipilih secara bergilir antara sembilan Raja Melayu untuk penggal lima tahun. Ketua kerajaan pula Perdana Menteri.",
    ),
    (
        "bila Malaysia merdeka?",
        "31 Ogos 1957 -- itu kemerdekaan Persekutuan Tanah Melayu.",
        "Malaysia sebagai negara yang kita kenal sekarang terbentuk pada 16 September 1963.",
    ),
    (
        "negeri terbesar di Malaysia?",
        "Sarawak, diikuti Sabah.",
        "Dua-dua di Borneo. Bersama-sama, mereka meliputi kira-kira 60% keluasan tanah Malaysia.",
    ),
    (
        "pulau Borneo dikongsi oleh negara mana?",
        "Malaysia, Indonesia, dan Brunei.",
        "Bahagian Indonesia (Kalimantan) yang paling luas. Bahagian Malaysia ialah Sabah dan Sarawak.",
    ),
    (
        "apa bahasa rasmi Malaysia?",
        "Bahasa Melayu.",
        "Bahasa Inggeris digunakan meluas dalam perniagaan dan pendidikan, dan banyak bahasa lain dituturkan seharian -- Mandarin, Tamil, dan pelbagai bahasa peribumi.",
    ),
    (
        "bangunan tertinggi di Malaysia?",
        "Merdeka 118 di Kuala Lumpur.",
        "Ia mengatasi Menara Berkembar Petronas, yang pernah jadi bangunan tertinggi di dunia dari 1998 hingga 2004.",
    ),
    # ---- Sains ----
    (
        "apa itu fotosintesis?",
        "Proses tumbuhan tukar cahaya matahari, air, dan karbon dioksida jadi glukosa dan oksigen.",
        "Ia berlaku dalam kloroplas, guna pigmen klorofil. Oksigen yang kita hidu sekarang datang dari proses ni.",
    ),
    (
        "kelajuan cahaya berapa?",
        "299,792,458 meter sesaat dalam vakum.",
        "Nilai tu tepat, bukan anggaran -- meter sebenarnya ditakrifkan berdasarkan kelajuan cahaya, bukan sebaliknya.",
    ),
    (
        "kenapa kita rasa berat badan di Bumi?",
        "Sebab jisim Bumi menarik jisim kita -- itu graviti.",
        "Berat ialah daya tarikan graviti ke atas jisim kau. Di Bulan jisim kau sama, tapi berat kau kira-kira 1/6 sebab graviti Bulan lebih lemah.",
    ),
    (
        "berapa bilik jantung manusia?",
        "Empat: dua atrium dan dua ventrikel.",
        "Sebelah kanan hantar darah ke paru-paru untuk ambil oksigen; sebelah kiri pam darah beroksigen ke seluruh badan.",
    ),
    (
        "apa fungsi DNA?",
        "Simpan arahan untuk bina dan jalankan organisma hidup.",
        "Ia berbentuk heliks berganda dengan empat bes: A, T, G, C. Urutan bes tu yang jadi 'kod'.",
    ),
    (
        "kenapa musim berlaku?",
        "Sebab paksi Bumi condong kira-kira 23.5 darjah semasa mengelilingi Matahari.",
        "Bukan sebab jarak. Bumi sebenarnya paling dekat dengan Matahari pada Januari -- musim sejuk di hemisfera utara.",
    ),
    (
        "apa beza atom dan molekul?",
        "Atom ialah unit asas unsur; molekul ialah dua atau lebih atom yang terikat bersama.",
        "Contoh: O ialah atom oksigen, O2 ialah molekul oksigen, H2O ialah molekul air yang mengandungi dua unsur berbeza.",
    ),
    (
        "kenapa kapal terbang boleh terbang?",
        "Sayapnya menghasilkan daya angkat dengan mengubah arah aliran udara ke bawah.",
        "Bentuk sayap dan sudut serangan buat udara di atas bergerak lebih laju dan tekanan di atas jadi lebih rendah. Enjin bagi tujahan; angkat datang dari sayap.",
    ),
    (
        "berapa unsur dalam jadual berkala?",
        "118 yang disahkan setakat ini.",
        "Unsur bernombor tinggi dihasilkan dalam makmal dan kebanyakannya wujud hanya untuk pecahan saat.",
    ),
    (
        "apa itu antibiotik dan kenapa ia tak boleh lawan selesema?",
        "Antibiotik membunuh bakteria. Selesema disebabkan virus, jadi antibiotik tak berkesan.",
        "Guna antibiotik tanpa perlu menyumbang kepada rintangan antibiotik -- bakteria jadi kebal, dan ubat yang sama tak berkesan lagi bila kau betul-betul memerlukannya.",
    ),
    (
        "kenapa air penting untuk badan?",
        "Ia mengangkut nutrien, mengawal suhu, melincirkan sendi, dan membuang sisa.",
        "Badan dewasa kira-kira 55-60% air. Kehilangan beberapa peratus sahaja sudah menjejaskan tumpuan dan prestasi fizikal.",
    ),
    (
        "apa itu graviti bulan dan kesannya pada Bumi?",
        "Tarikan graviti Bulan menyebabkan pasang surut air laut.",
        "Bulan tarik air di sisi yang menghadapnya, dan inersia menghasilkan bonjolan di sisi bertentangan. Sebab tu ada dua pasang tinggi sehari di kebanyakan tempat.",
    ),
    # ---- Teknologi ----
    (
        "apa itu DNS?",
        "Sistem yang tukar nama domain jadi alamat IP.",
        "Bila kau taip contoh.com, DNS cari alamat IP pelayan tu. Tanpa DNS kau kena hafal nombor untuk setiap laman.",
    ),
    (
        "beza CPU dan GPU apa?",
        "CPU laju untuk tugas berturutan yang rumit; GPU ada ribuan teras kecil untuk buat operasi mudah secara besar-besaran serentak.",
        "Sebab tu GPU sesuai untuk grafik dan latihan model AI -- dua-dua melibatkan operasi matriks yang boleh dibuat serentak.",
    ),
    (
        "apa itu VPN?",
        "Terowong tersulit antara peranti kau dan pelayan VPN.",
        "Ia menyembunyikan trafik dari rangkaian tempatan dan menukar IP yang dilihat laman web. Ia BUKAN kekebalan -- pembekal VPN sendiri boleh nampak trafik kau.",
    ),
    (
        "apa beza compiler dan interpreter?",
        "Compiler terjemah seluruh kod jadi bentuk mesin sebelum dijalankan; interpreter jalankan kod baris demi baris.",
        "C dikompil; Python ditafsir (walaupun sebenarnya dia kompil ke bytecode dulu). Kompilasi selalunya lebih laju masa jalan, tafsiran lebih pantas untuk uji cepat.",
    ),
    (
        "apa itu cache?",
        "Simpanan sementara untuk data yang kerap digunakan, supaya tak perlu diambil semula dari sumber lambat.",
        "Ada di banyak lapisan: CPU, cakera, pelayar, CDN. Masalah utamanya bukan menyimpan, tapi tahu bila nak buang data lama.",
    ),
    (
        "apa itu open source?",
        "Perisian yang kod sumbernya terbuka untuk dilihat, diubah, dan diedarkan mengikut syarat lesennya.",
        "Terbuka bukan bermakna tiada syarat. Lesen macam GPL menuntut kerja terbitan turut dikongsi; MIT lebih longgar.",
    ),
    (
        "apa itu enkripsi hujung ke hujung?",
        "Mesej disulitkan pada peranti penghantar dan hanya boleh dibuka pada peranti penerima.",
        "Pelayan di tengah cuma bawa data yang tak boleh dibacanya. Tapi metadata -- siapa hubungi siapa, bila -- selalunya masih terdedah.",
    ),
    (
        "apa itu 'cloud' sebenarnya?",
        "Komputer orang lain, di pusat data, yang kau sewa melalui internet.",
        "Nilainya bukan sihir -- ia elastik (naik turun ikut permintaan), diurus, dan kau bayar ikut guna. Kos boleh meletup kalau kau tak perhatikan.",
    ),
    (
        "apa itu git?",
        "Sistem kawalan versi yang jejak setiap perubahan pada fail projek kau.",
        "Ia membolehkan kau kembali ke versi lama, bekerja secara selari dalam branch, dan gabungkan kerja beberapa orang. GitHub ialah hos untuk repositori git, bukan git itu sendiri.",
    ),
    (
        "kenapa perlu kata laluan berbeza untuk setiap laman?",
        "Sebab kalau satu laman bocor, penyerang akan cuba kombinasi sama di semua tempat lain.",
        "Serangan tu dipanggil credential stuffing, dan ia automatik sepenuhnya. Guna pengurus kata laluan -- itu jauh lebih selamat daripada mengingat sendiri.",
    ),
    (
        "apa itu machine learning berbanding pengaturcaraan biasa?",
        "Dalam pengaturcaraan biasa kau tulis peraturan. Dalam machine learning kau bagi contoh, dan model cari peraturan sendiri.",
        "Sebab tu kualiti data lebih menentukan daripada pemilihan algoritma dalam kebanyakan projek sebenar.",
    ),
    (
        "apa itu API key dan kenapa tak boleh letak dalam kod?",
        "Ia kunci rahsia untuk mengenal pasti dan membenarkan permintaan kau ke satu perkhidmatan.",
        "Kalau kau commit ke repositori awam, bot akan jumpa dalam hitungan minit dan guna atas bil kau. Simpan dalam pembolehubah persekitaran, dan tambah `.env` ke `.gitignore`.",
    ),
    (
        "kenapa telefon jadi panas bila charge dan main game?",
        "Sebab dua sumber haba bertindih: kerugian tenaga semasa pengecasan dan beban pemproses.",
        "Haba tinggi mempercepatkan kemerosotan bateri litium. Kalau boleh, elak main game berat sambil mengecas.",
    ),
    (
        "apa itu 2FA?",
        "Pengesahan dua faktor -- selain kata laluan, kau perlu faktor kedua seperti kod dari aplikasi.",
        "Aplikasi pengesah (TOTP) lebih selamat daripada SMS, sebab nombor telefon boleh dirampas melalui penukaran SIM.",
    ),
    (
        "kenapa perisian perlu dikemas kini?",
        "Sebagian besarnya untuk menampal kelemahan keselamatan yang sudah diketahui umum.",
        "Selepas satu tampalan dikeluarkan, butiran kelemahan tu jadi terbuka -- jadi sistem yang tak dikemas kini sebenarnya lebih mudah diserang selepas patch keluar, bukan sebelum.",
    ),
    (
        "apa beza HTTP GET dan POST?",
        "GET meminta data dan sepatutnya tidak mengubah apa-apa. POST menghantar data untuk mencipta atau memproses sesuatu.",
        "Parameter GET muncul dalam URL, jadi ia tersimpan dalam sejarah pelayar dan log pelayan. Jangan hantar kata laluan melalui GET.",
    ),
]

# ---- Terjemahan ----
TERJEMAH: list[tuple[str, str, str]] = [
    ("terjemah ke english: saya lapar sangat", "I'm really hungry.", "ms-en"),
    ("terjemah ke english: dia sedang belajar untuk peperiksaan", "She is studying for the exam.", "ms-en"),
    ("terjemah ke english: tolong hantar dokumen ini sebelum petang", "Please send this document before the afternoon.", "ms-en"),
    ("terjemah ke english: cuaca hari ini panas dan lembap", "The weather today is hot and humid.", "ms-en"),
    ("terjemah ke english: saya tidak faham soalan itu", "I don't understand that question.", "ms-en"),
    ("terjemah ke melayu: I will call you tomorrow morning", "Saya akan telefon awak esok pagi.", "en-ms"),
    ("terjemah ke melayu: the meeting has been postponed", "Mesyuarat itu telah ditangguhkan.", "en-ms"),
    ("terjemah ke melayu: please turn off the lights before leaving", "Sila padamkan lampu sebelum keluar.", "en-ms"),
    ("terjemah ke melayu: this problem is harder than it looks", "Masalah ini lebih sukar daripada yang kelihatan.", "en-ms"),
    ("terjemah ke melayu: I have been working here for three years", "Saya sudah bekerja di sini selama tiga tahun.", "en-ms"),
    ("apa maksud 'kaki bangku' dalam bahasa inggeris?", "Someone who is bad at sports -- roughly \"terrible at sports\" or \"has two left feet\".", "idiom"),
    ("apa maksud 'buat tak tahu'?", "Pretend not to know; act oblivious on purpose.", "idiom"),
    ("apa maksud peribahasa 'bagai aur dengan tebing'?", "Hubungan yang saling membantu dan bergantung antara satu sama lain.", "peribahasa"),
    ("apa maksud 'melepaskan batuk di tangga'?", "Buat kerja secara sambil lewa, tak bersungguh-sungguh.", "peribahasa"),
    ("apa maksud 'sudah terhantuk baru terngadah'?", "Baru sedar atau insaf selepas ditimpa masalah.", "peribahasa"),
]

# ---- Bahasa & ejaan ----
BAHASA: list[tuple[str, str, str]] = [
    (
        "betul ke ejaan 'aktiviti' atau 'aktibiti'?",
        "'Aktiviti' yang betul.",
        "'Aktibiti' bukan ejaan rasmi -- ia ejaan berdasarkan sebutan.",
    ),
    (
        "bila guna 'di' rapat dan 'di' jarak?",
        "'Di' dirapatkan bila ia awalan kata kerja pasif (dimakan, ditulis). 'Di' dijarakkan bila ia menunjukkan tempat (di rumah, di sekolah).",
        "Ujian cepat: kalau boleh diganti dengan 'ke' atau 'dari' dan masih masuk akal sebagai tempat, maka ia jarak.",
    ),
    (
        "beza 'ke' dan 'kepada'?",
        "'Ke' untuk tempat atau arah; 'kepada' untuk orang atau penerima.",
        "Contoh: pergi KE pejabat, hantar surat KEPADA pengurus.",
    ),
    (
        "beza 'antara' dan 'di antara'?",
        "'Antara' untuk perkara abstrak atau umum; 'di antara' untuk kedudukan fizikal antara dua benda.",
        "Contoh: 'perbezaan antara dua teori' berbanding 'dia berdiri di antara dua tiang'.",
    ),
    (
        "betul ke tulis 'terima kasih diatas kerjasama anda'?",
        "Salah. Sepatutnya 'terima kasih di atas kerjasama anda' -- 'di atas' dijarakkan.",
        "Lagi lazim dalam surat rasmi: 'terima kasih atas kerjasama anda'.",
    ),
    (
        "apa beza 'sila' dan 'tolong'?",
        "'Sila' lebih formal dan sopan, biasa dalam arahan bertulis. 'Tolong' lebih peribadi, macam meminta bantuan.",
        "Contoh: 'Sila isi borang di bawah' (notis rasmi) berbanding 'Tolong isi borang ni' (percakapan).",
    ),
    (
        "'kerana' atau 'sebab', mana lebih formal?",
        "'Kerana' lebih formal. 'Sebab' lebih santai dalam percakapan.",
        "Dalam penulisan rasmi, guna 'kerana' atau 'disebabkan oleh'.",
    ),
    (
        "macam mana nak tulis tarikh dalam surat rasmi bahasa melayu?",
        "Contoh: 16 September 2024.",
        "Tulis hari dalam angka, bulan dalam perkataan penuh, dan tahun empat digit. Elak format bernombor sepenuhnya sebab ia mengelirukan antara sistem hari/bulan.",
    ),
]


def _fmt_fakta(rng: random.Random, item, effort: str) -> str:
    q, ringkas, huraian = item
    if effort == "low":
        return ringkas
    if effort == "medium":
        return f"{ringkas}\n\n{huraian}"
    if effort == "high":
        return (
            think(
                "Semak dulu: adakah ini fakta yang sia betul-betul yakin?\n"
                "Ya, ini fakta stabil, bukan data semasa.\n"
                "Jawapan ringkas dulu, lepas tu satu perenggan yang tambah nilai. Jangan ulang benda sama."
            )
            + f"{ringkas}\n\n{huraian}"
        )
    return (
        think(
            f"Soalan: {q}\n"
            "Mode max.\n"
            "1. Fakta teras -- sia yakin dengan ini.\n"
            "2. Konteks tambahan yang buat fakta tu bermakna, bukan sekadar hafalan.\n"
            "3. Adakah ada bahagian yang berubah dengan masa? Kalau ada, sia kena tanda ia sebagai anggaran.\n"
            "4. Elak melebar ke topik lain semata-mata untuk panjangkan jawapan."
        )
        + f"**{ringkas}**\n\n{huraian}\n\n"
        "Kalau kau nak sia gali lagi dalam satu bahagian tertentu, sebut je bahagian mana. "
        "Sia lebih rela masuk dalam satu perkara daripada sental sepuluh perkara secara cetek."
    )


def generate(rng: random.Random, n: int) -> list[dict]:
    out: list[dict] = []
    bahagian_fakta = int(n * 0.70)
    bahagian_terjemah = int(n * 0.18)

    while len(out) < bahagian_fakta:
        item = rng.choice(FAKTA)
        effort = pick_effort(rng)
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", item[0]), ("assistant", _fmt_fakta(rng, item, effort))],
                category="knowledge.fakta",
                effort=effort,
            )
        )

    while len(out) < bahagian_fakta + bahagian_terjemah:
        q, a, jenis = rng.choice(TERJEMAH)
        effort = rng.choice(("low", "low", "medium"))
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", q), ("assistant", a)],
                category=f"knowledge.terjemah.{jenis}",
                effort=effort,
            )
        )

    while len(out) < n:
        q, a, nota = rng.choice(BAHASA)
        effort = rng.choice(("low", "medium", "medium"))
        ans = a if effort == "low" else f"{a}\n\n{nota}"
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", q), ("assistant", ans)],
                category="knowledge.bahasa",
                effort=effort,
            )
        )

    return out
