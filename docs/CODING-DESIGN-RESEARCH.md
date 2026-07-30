# Manusia vs AI: Coding & Reka Bentuk Web

Nota kajian. Sumber: carian web, Julai 2026. Fail ini rujukan penuh —
versi ringkas yang wajib dipatuhi ada dalam `CLAUDE.md` di root.

---

## Bahagian 1 — Apa coder manusia profesional ada, yang AI tak ada

Ini bahagian paling penting. Bukan pasal siapa lebih pandai sintaks, tapi
pasal jenis pengetahuan yang berbeza.

### 1.1 Tacit knowledge

Pengetahuan yang pakar ada tapi susah dilafazkan: gerak hati, keputusan
timbang tara, pengecaman corak yang dibina selama berdekad. Ia menentang
dokumentasi kerana pakar sendiri selalunya tak boleh terangkan sepenuhnya
kenapa mereka buat keputusan tertentu.

Implikasi: apa yang tiada dalam kod atau docs, tiada dalam kepala AI.
Andaian tersirat manusia bawa masuk ke dalam reka bentuk dan operasi
**tidak dikodkan dalam artifak eksplisit**, jadi tak nampak oleh agent.

### 1.2 Goldilocks Zone — kalibrasi jumlah kejuruteraan

Developer berpengalaman beroperasi di zon di mana penyelesaian bukan
over-engineered dan bukan under-engineered, tapi **tepat untuk konteks itu**.
Zon ini beralih ikut kematangan pasukan, kekangan bisnes, dan tech debt sedia
ada.

> AI tiada keupayaan metakognitif untuk berundur dan tanya:
> *"Adakah ini jumlah kejuruteraan yang betul untuk masalah ini?"*

Inilah punca sebenar kepada semua "AI code smell" di Bahagian 2. Bukan AI tak
tahu cara tulis error handling — AI tak tahu **bila cukup**.

### 1.3 Taste (citarasa)

> "Kau boleh tahu cara bina sesuatu, dan masih tiada pertimbangan sama ada
> ia patut wujud — atau bentuk apa ia patut ambil."

Peranan jurutera senior sekarang lebih mirip **pengarah filem** daripada
pekerja binaan: memeriksa, memilih, mengubah output — **menolak 80%**
kandungan yang dijana automatik. Taste adalah bottleneck baru.

### 1.4 Debugging berasaskan hipotesis

Debugging jadi kemahiran yang paling membezakan. Kitarannya:
bentuk hipotesis → uji → belajar dari keputusan → **teruskan bila penjelasan
pertama ternyata salah**.

Dalam kitaran ini AI patut jadi *research assistant*, bukan autoriti.
Manusia kekal memiliki: pemilihan hipotesis, reka bentuk ujian, pengesahan
punca umbi.

### 1.5 Pemilikan trade-off

AI tidak memikul tanggungjawab untuk:
prestasi lwn kelajuan pembangunan · skalabiliti lwn kesederhanaan ·
keselamatan lwn kebolehgunaan · tampung sementara lwn kebolehselenggaraan
jangka panjang.

Manusia yang pikul. Peranan developer beralih dari *menulis lebih banyak kod*
kepada *membuat keputusan lebih baik tentang kod yang ditulis*.

### 1.6 Had struktur AI (sebab teknikal, bukan sekadar "AI bodoh")

| Had | Kesan |
|---|---|
| Context window terhad | Maklumat penting dalam repo terlepas |
| Generate pada aras fungsi, bukan aras sistem | Tersadung bila bug merentas banyak fail; sesat bila business logic tersebar antara lapisan |
| Kod legaci penuh andaian tak berdokumen | Kekangan itu hanya wujud dalam kepala jurutera dan sesekali dalam incident postmortem |
| Isi jurang dengan tekaan | "Tekaan berpendidikan" berdasarkan corak → lebih banyak bug |

Kebolehpercayaan agent jatuh bila repo ada: jenis separa lengkap, kesan
sampingan tak berdokumen, penamaan bersejarah, observability lemah.

### 1.7 Comprehension debt — masalah baru 2026

Istilah dari Forbes Tech Council: AI mencipta semula masalah kod legacy
dalam masa **berbulan**, bukan bertahun.

Retrospektif insiden makin kerap menyebut *"niat asal kod ini tidak jelas"*
sebagai faktor penyumbang. Proses post-incident langgar tembok bila jawapan
kepada "apa yang jurutera cuba capai?" ialah:

> **"Jurutera itu sedang meluluskan output, bukan menghasilkannya."**

### 1.8 Ringkasan: senarai apa yang manusia ada

1. Tacit knowledge — konteks yang tak pernah ditulis
2. Kalibrasi skop (Goldilocks Zone)
3. Taste — pertimbangan sama ada sesuatu patut wujud
4. Debugging hipotesis merentas sistem
5. Pemilikan trade-off & akauntabiliti
6. Model sistem penuh, bukan tetingkap konteks
7. Sejarah — kenapa kod jadi begini
8. Keupayaan kata **tidak** kepada skop

**Cara AI mengurangkan jurang:** minta konteks yang hilang, jangan teka.
Nyatakan andaian secara eksplisit. Laporkan apa yang tak disahkan. Tulis
*kenapa*, bukan *apa*. Ini bukan boleh dihapuskan sepenuhnya — hanya
dikecilkan.

---

## Bahagian 2 — Cap jari kod AI

### 2.1 Komen: WHAT lwn WHY

Perbezaan paling tajam antara kod manusia dan AI.

```python
# ❌ AI — terangkan APA (kod dah cakap sendiri)
# This function adds two numbers together
def add(a, b):
    # Return the sum
    return a + b

# ✅ Manusia — terangkan KENAPA (mustahil dibaca dari kod)
def add(a, b):
    return a + b

# float32, bukan float64 — driver GPU v470 crash di sini. Isu #1284.
# Buang bila naik taraf v525.
```

| | Komen manusia | Komen AI |
|---|---|---|
| Isi | Kenapa, trade-off, amaran | Apa kod buat |
| Taburan | **Berkelompok** di bahagian kompleks | Seragam setiap baris |
| Docstring | Ada bila perlu | Lengkap walau pada fungsi buangan |

Prinsip lama masih pegang: **jangan komen kod teruk — tulis semula kod itu.**
Nama pemboleh ubah dan fungsi yang jelas uruskan "apa"; komen uruskan "kenapa".

### 2.2 Code smell khas AI

- **Over-defensive.** Balut semua dalam `try/except`, custom error class untuk
  skrip sekali jalan, setup logging untuk CLI 10 baris. Sebab: dilatih atas
  boilerplate enterprise yang terlalu berhati-hati → *"balut semua dengan
  bubble wrap"*. Telan error yang ia tak boleh respon secara bermakna.
- **Unused imports.** Tanda mati. (`ruff` buang automatik.)
- **Duplikasi.** *"Agent generate secara tempatan dan lupa secara global —
  duplikasi adalah default."* Masalah sama diselesaikan 5 cara dalam 1 repo.
- **Nama generik**: `data`, `result`, `temp`, `item`, `handler`.
- **Test yang tak assert apa-apa.**
- **Hallucinated API** — modul/fungsi/method yang tak wujud. Ini kegagalan #1.

Diagnosis pusat:

> AI optimize untuk **ketepatan sintaks dan kebolehpercayaan permukaan** —
> bukan ketepatan semantik, kesesuaian seni bina, atau sama ada ia betul-betul
> selesaikan masalah dalam tiket itu.

### 2.3 Data keras

- Stack Overflow 2025: 84% developer guna/rancang guna AI; 51% harian;
  **~42% kod yang di-commit** AI-generated atau AI-assisted (6% pada 2023).
- **PR AI: 10.83 isu purata. PR manusia: 6.45. → 1.7× lebih banyak masalah**
  pada saiz diff sama.

### 2.4 Workflow manusia yang matang: 4 mod berasingan

| Mod | Dibenarkan | Dilarang |
|---|---|---|
| Research | Baca kod, docs, error, test | Ubah fail |
| Plan | Cadang langkah, risiko, modul | Tulis kod |
| Implement | Edit dalam skop diluluskan | Keluar skop |
| Verify | Jalan test, periksa gagal, lapor | Isytihar siap tanpa bukti |

Pemisahan ini menghalang model dari mereka fakta, edit terlalu awal, atau
isytihar berjaya tanpa bukti.

**Context engineering > prompt engineering.** `CLAUDE.md` / `AGENTS.md` = 
perlembagaan projek: konvensyen penamaan, corak seni bina, direktori haram
sentuh. Tanpanya setiap sesi mula sejuk, kos berganda merentas developer.

### 2.5 Checklist semakan PR AI (10 perkara)

requirement fidelity · API betul wujud · asal-usul dependency · secrets ·
pengendalian input/output · authorization · error handling · test laluan gagal ·
CI tak dilemahkan · kesesuaian seni bina

Perubahan yang sentuh **auth, pembayaran, infra, migrasi data, API awam, PII**
perlu tandatangan manusia eksplisit.

> Checklist 3 perkara akan diguna. Checklist 20 perkara akan dilangkau.

### 2.6 Vibe coding

Karpathy, awal 2025: *"lupakan yang kod itu wujud"*. Dua tafsiran:

- **Buta** → spaghetti, lubang keselamatan. *"Tech debt berganda eksponen bila
  kau tak faham kod kau sendiri — setiap penyelesaian jadi black box, dan
  black box itu membiak."*
- **Bertanggungjawab** → AI sebagai pair programmer; manusia kekal *guide,
  tester, refiner*.

Penyelidikan panggil ini **flow–debt trade-off**.

### 2.7 Commit

Atomic + Conventional Commits: `<type>(<scope>): <description>`.
Jenis: `feat` `fix` `docs` `style` `refactor` `test` `chore`.
Jangan campur jenis dalam satu commit. Tujuan sejarah git ialah supaya orang
faham **kenapa**, bukan apa.

---

## Bahagian 3 — Cap jari reka bentuk AI ("AI slop")

### 3.1 Kelompok tanda

| Tanda | Nota |
|---|---|
| **Gradien biru→ungu** | Tanda paling kuat 2026. Punca: default `indigo-500` Tailwind + gelung maklum balas data latihan |
| **Font Inter** | Bukan Inter teruk — *"Inter yang tidak dipilih menandakan tiada sesiapa buat keputusan tipografi"* |
| **3 kad ciri** | Bucu bulat + bayang lembut + ikon garis nipis = layout demo grid tutorial Tailwind |
| Jalur aksen nipis tepi kiri container | Muncul pada feature grid, dashboard metrik, pricing callout |
| Emoji klise | 🚀 prestasi · 💡 pintar · ✨ premium |
| Copy tanpa berat | Hero yang boleh jadi milik mana-mana produk |

### 3.2 Punca struktur (paling penting)

> Laman buatan AI guna **padding sama, border-radius sama, tinggi kad sama**
> di seluruh halaman. Sistem reka bentuk sebenar cipta hierarki visual melalui
> **variasi yang disengajakan**.

Keseragaman itu sendiri adalah bug. Default AI direka generik: jarak selamat,
susunan seksyen boleh diramal, layout kad sama macam seribu landing page SaaS.

### 3.3 Cap jari dalam copy

Pembuka *"In today's fast-paced world"* · `delve` `tapestry` `landscape` ·
binaan simetri *"it's not just X, it's Y"* · hedging tak komit ·
em dash bertaburan.

Nota adil: em dash dan "delve" memang digunakan penulis manusia sejak lama.
Masalahnya **kekerapan tanpa niat** — penulis bagus guna em dash bila perlukan
jeda dramatik itu; AI taburkan tanpa pilih.

### 3.4 Penawar

1. **Iterasi.** Ambil output pertama sebagai output akhir = akses ~20% potensi.
2. **Kekangan eksplisit.** Muatkan fail kekangan reka bentuk **sebelum** satu
   baris kod ditulis.
3. **Rujukan konkrit.** Mood board, contoh spesifik, screenshot beranotasi.
4. **Brand physics** selepas generate: font sendiri, spacing sendiri, aset sendiri.

---

## Bahagian 4 — Cara manusia PILIH style (proses, bukan citarasa rawak)

Ini yang paling kerap dilangkau. Manusia profesional tak mula dari "style apa
yang cantik" — mereka mula dari **brief**.

### 4.1 Urutan keputusan

```
1. Bisnes    → apa syarikat ini, apa nilai tawarannya
2. Audiens   → siapa guna, persona sebenar (bukan demografi kasar)
3. Mesej     → apa jenama perlu komunikasikan
4. Pesaing   → apa landskap visual sedia ada
5. Adjektif  → 3-5 patah kata sifat yang dipersetujui
6. Moodboard → rujukan visual + font headline/body
7. BARU style, warna, tipografi
```

Kesemuanya — warna, imej, tipografi, komposisi — mengalir dari langkah 1-3.
Ini susah bila pasukan belum bersetuju apa jenama sepatutnya komunikasikan.
Kalau langkah 5 tak wujud, output akan generik. Itu punca sebenar AI slop:
**AI dilangkau terus ke langkah 7.**

### 4.2 Soalan yang mesti dijawab dulu

- Siapa audiens sebenar, dan apa mereka jangka dari kategori ini?
- Apa yang laman ini kena buat dalam 5 saat pertama?
- Apa perasaan yang jenama nak tinggalkan?
- Apa yang pesaing semua buat — dan kita ikut atau lawan?
- Ada kekangan? (undang-undang, jenama sedia ada, prestasi, aksesibiliti)

### 4.3 Padanan style → jenis laman

| Gaya | Ciri | Sesuai untuk | Contoh |
|---|---|---|---|
| **Minimalism** | Ruang putih, palet terhad, tipografi jadi bintang | Fesyen, fotografi, seni bina, portfolio artis | — |
| **Swiss / Int. Typographic** | Grid matematik, sans-serif (Helvetica, Akzidenz-Grotesk, Univers), kandungan atasi bentuk | Asas hampir semua UI moden; korporat, editorial | Zürich/Basel 1950-an — Müller-Brockmann, Ruder, Hofmann |
| **Brutalism** | Warna berlanggar, tipografi gergasi, tolak hiasan | Jenama berani/memberontak; media berketumpatan tinggi | Balenciaga, Bloomberg Businessweek, Gumroad, Are.na, Gucci Vault, Bottega Veneta; Craigslist & Hacker News (tak sengaja) |
| **Neubrutalism** | Grid tegar, garis luar tebal, warna tepu | Alat kreatif, produk berani | Figma |
| **Flat** | Tiada bayang/gradien; hierarki via saiz & berat | **Default untuk kebanyakan UI** — borang, jadual, senarai, nav | — |
| **Material** | Flat + elevation bermakna, motion bermotif | Android/Google, aplikasi produktiviti | Google |
| **Skeuomorphism** | Tiru objek dunia nyata | UI yang perlu kebiasaan segera | iOS awal |
| **Neumorphism** | Bayang lembut, tersembul/tenggelam | Alat minimalis, wellness | ⚠️ risiko kontras rendah |
| **Glassmorphism** | Ketelusan, blur kaca beku, lapisan | Kedalaman & kecanggihan | ⚠️ jangan blur di belakang teks/butang penting |
| **Bento Grid** | Kad pelbagai saiz | SaaS, halaman ciri produk | Apple (ciri iPhone), Linear |
| **Corporate Memphis** | Ilustrasi rata, anatomi sengaja tak seimbang | Dulu dominan SaaS — kini melelahkan | Dicipta Buck untuk Facebook, 2018 |
| **Editorial / retro 80-an** | Overlay filem berbutir, vignette, gred warna lama | Gaya hidup, majalah, naratif | — |
| **Y2K** | Bahan metalik/sintetik, UI era dotcom | Fesyen belia, muzik, nostalgia | — |

### 4.4 Realiti semak 2026 (selepas 6 bulan)

Bezakan *trend Dribbble* dari *apa yang benar-benar dihantar*:

- ✅ **Bento grid + dark mode masih menang.** >70% laman SaaS native dark mode
  dengan toggle ke light.
- ❌ **Kinetic typography** — merata di Awwwards, **hampir tak pernah masuk
  production**: lawan screen reader, lawan crawler, tambah layout shift yang
  musnahkan Core Web Vitals.
- ❌ **3D / WebGL** — habiskan bajet prestasi lebih teruk dari jangkaan.
- ❌ **Personalisasi AI** — pecah bila lawan GDPR.
- 🆕 Tak diramal sesiapa: **lapisan kebolehbacaan AI** (`llms.txt`,
  `agents.json`, schema markup) dan **anti-grid brutalism** sebagai gerakan
  balas terhadap bento.

### 4.5 Konvensyen ikut jenis laman

**Portfolio** — satu tugas: buat orang percaya kau boleh buat kerja itu.
> "Laman terbaik hanya jadi **bingkai** untuk karya. Makin kurang bingkai itu
> mengganggu, makin bagus."

Tapi jangan berhenti pada gambar: terangkan matlamat klien, cara reka bentuk
capainya, dan **keputusan** yang dihasilkan. Papar hanya projek yang cermin
kemahiran semasa dan jenis kerja yang kau nak tarik.
Style ikut kepakaran: typographer → pimpin dengan taip; pakar warna → biar
palet bercakap.

**Perniagaan / SaaS** — satu tugas: tukar orang asing kepada trial/demo/lead.
Social proof **di atas**, bukan footer (logo pelanggan, angka penggunaan, skor
review) — isyarat ini kurangkan geseran sebelum user ada sebab untuk percaya.
Cabaran: terangkan produk tak ketara + wajarkan harga berulang + layan
beberapa pembeli serentak.

**E-commerce** — search bar menonjol wajib · foto/video resolusi tinggi
(ganti sentuhan fizikal — ini alat keputusan, bukan hiasan) · breadcrumb ·
mega menu untuk katalog besar · cart kekal setiap halaman · laju + mobile.

**Kerajaan** — undang-undang, bukan citarasa. Section 508 + WCAG, kontras
tinggi, menu boleh diramal, maklumat dalam pelbagai format.

---

## Bahagian 5 — Warna

### 5.1 Peraturan 60-30-10

| Bahagian | Peranan |
|---|---|
| **60%** dominan | Tetapkan nada & mood keseluruhan; cermin personaliti jenama |
| **30%** sekunder | Sokong yang dominan, beri minat visual |
| **10%** aksen | Tarik perhatian ke butang & pautan — cerah, berkontras |

Ia berfungsi kerana ia benarkan mata bergerak selesa merentas ruang, dan dari
sudut psikologi ia **kurangkan beban kognitif**.

Amalan: panjangkan setiap warna melalui shade & tint (versi lebih terang /
gelap bagi hue sama) untuk cipta kedalaman dalam setiap peranan.

⚠️ Nisbah 60-30-10 tak selamatkan palet yang berlanggar. Guna roda warna dulu
untuk cari kombinasi harmoni (analogous / complementary), baru pakai nisbah.

### 5.2 Gradien yang cantik

**Punca gradien nampak berlumpur:** CSS `linear-gradient` interpolasi dalam
ruang **sRGB**, yang bukan seragam secara persepsi. Titik tengah gradien
merah→biru melalui ungu-kelabu yang pudar.

Tiga penyelesaian:

1. **Guna OKLCH/OKLab.** CSS moden boleh interpolasi dalam ruang seragam
   persepsi — gradien kekal tepu dan lancar merentas keseluruhan julat.
2. **Teknik tiga-stop.** Gradien dua-stop paling mudah tapi selalunya paling
   tak lancar. Tambah stop tengah secara manual, dan **tolak stop tengah itu
   ke arah versi lebih tepu** bagi salah satu hue hujung.
3. **Kekalkan saturasi seragam** merentas nilai. Guna 2-3 hue sahaja —
   lebih dari itu mengeruhkan.

### 5.3 OKLCH — cara warna dibina 2026

- Awalan "OK" dari OKLAB, ruang seragam persepsi oleh Björn Ottosson, 2020.
- Perubahan berangka yang sama = perubahan persepsi yang lebih kurang sama.
- Direka sekitar **cara mata manusia melihat**, bukan sekitar perkakasan
  monitor (macam hex/rgb/hsl).
- Melangkah lightness dengan jumlah sama akan **nampak** lompatan visual yang
  sama tanpa kira hue → sesuai untuk skala shade dan palet accessible.
- Sokongan awal 2026: Chrome 111+, Edge 111+, Safari 15.4+, Firefox 113+
  (~95%+ pengguna global). **Tailwind v4 guna OKLCH dalaman** untuk palet
  defaultnya.
- Alat: `culori`, `Color.js`, fungsi CSS `oklch()`. Sedia fallback sRGB.

### 5.4 Psikologi warna ikut industri

| Industri | Warna | Sebab |
|---|---|---|
| Kewangan | Biru; hijau gelap | Amanah & keselamatan. **Biru dalam >75% logo jenama kad kredit**. Hijau gelap = kekayaan |
| Kesihatan | Biru, hijau, putih | Keselamatan & ketenangan; putih = kebersihan, steril |
| Makanan | **Merah & kuning** | Sebab neurologi — **betul-betul rangsang selera** + cipta kesegeraan |
| Makanan premium | Hitam, navy dalam, earth tone matte | Isyarat mewah & artisanal |
| Mewah | Hitam & putih | Kecanggihan, minimalisme, gaya abadi |
| Teknologi | Biru; kelabu | Kebolehpercayaan; kelabu = moden & canggih |
| Eco / kesihatan semula jadi | Hijau | Pertumbuhan, alam semula jadi |

⚠️ **Elak biru untuk makanan** — antara warna paling tak menyelerakan, sebab
ia penunjuk kerosakan dan racun.

### 5.5 Warna butang CTA

Prinsip pertama ialah **kontras**, bukan warna tertentu:

> Butang mesti menonjol. Kalau CTA menyatu terlalu rapat dengan warna utama
> laman, ia jadi halimunan. **Reka bentuk berkontras tinggi hampir sentiasa
> menang, tanpa mengira pilihan warna.**

Strategi praktikal:
- Palet neutral / sejuk → CTA hangat (oren, merah)
- Palet sudah berwarna / hangat → CTA hijau atau biru dalam
- Tindakan didorong **kesegeraan** → warna hangat (merah, oren)
- Tindakan didorong **amanah** → warna sejuk (biru, hijau)
- B2B → biru/hijau isyaratkan amanah; D2C → oren/merah selalunya lebih baik

Kekal patuh: 4.5:1 teks badan, 3:1 teks butang besar.

---

## Bahagian 6 — Asas teknikal

### 6.1 Sistem jarak 8pt

Skala integer: **8, 16, 24, 32, 40, 48, 56, 64px** + sub-grid 4pt untuk dalam
komponen.

Diguna oleh Material Design, Apple iOS, Bootstrap, Ant Design, IBM Carbon,
Microsoft Fluent — setiap sistem reka bentuk besar dekad ini.

Line-height badan mesti gandaan 4: 16, 20, 24, 28, 32px. Bila setiap baris
teks dan jurang adalah gandaan unit yang sama, blok terasa berkaitan, bukan
ad-hoc.

Faedah sebenar bukan estetik — ia **hadkan pilihan**, jadi keputusan lebih
laju dan konsisten.

### 6.2 WCAG 2.2 — kontras

| | AA (minimum sah) | AAA |
|---|---|---|
| Teks biasa | **4.5:1** | 7:1 |
| Teks besar (18pt+ / 14pt bold+) | **3:1** | 4.5:1 |
| Komponen UI (butang, medan, focus ring) | **3:1** | — |

Pengecualian kepada 4.5:1: teks besar, teks sampingan, logotaip.

AA ialah minimum undang-undang — ADA, EN 301 549, Section 508 semua rujuk
WCAG AA. **Kontras warna ialah pelanggaran aksesibiliti #1: 83.6% laman gagal**
(WebAIM Million 2024).

### 6.3 Tipografi

- Pasangkan font dari kategori berbeza (serif + sans) untuk minat visual.
- Serif editorial berkontras tinggi + sans terkawal = padanan semula jadi
  kalau kedua-duanya terasa digilap.
- Sans bulat mesra + slab serif kasual = padanan kalau kedua-duanya kukuh
  dan mesra.
- Pertimbang x-height, cap height, counter, ascender, descender, kebolehan
  skala, keterbacaan.
- **Padanan bagus cipta perbezaan tanpa konflik** — setiap typeface ada
  peranan, tapi kedua-duanya sokong cerita visual yang sama.
- 2026: variable fonts (banyak berat dalam satu fail), font tulisan tangan /
  organik kembali untuk kehangatan, trend "Wide & Loud".

### 6.4 CSS

BEM (`block__element--modifier`) — masih relevan, dan memetakan kemas kepada
komponen React/Vue/Angular.

Design token: konvensyen huruf kecil bertanda sempang dengan namespace.
Simpan prefix eksplisit untuk sempadan sistem:

```
--ds-color-surface-primary   /* token teras design system */
--theme-*                    /* override persekitaran */
--comp-*                     /* pengecualian aras komponen */
```

---

## Sumber

**Coding manusia lwn AI**
- [Stack Overflow via Nexapp — AI Coding Assistants Guide](https://www.nexapp.ca/en/blog/ai-coding-assistants)
- [LLM Coding Workflow Best Practices 2026](https://baeseokjae.github.io/posts/llm-coding-workflow-best-practices-2026/)
- [Tacit Knowledge as Strategic Bottleneck](https://medium.com/@shashwatabhattacharjee9/the-uncodifiable-advantage-tacit-knowledge-as-the-strategic-bottleneck-in-ai-systems-d359dfe3967b)
- [Tacit Knowledge Is Your Next Competitive Moat — Berkeley CMR](https://cmr.berkeley.edu/2026/03/tacit-knowledge-is-your-next-competitive-moat/)
- ["Taste" is the new 10x](https://dev.to/adioof/taste-is-the-new-10x-senior-devs-who-cant-curate-ai-output-are-cooked-48ld)
- [Taste Is the New Bottleneck](https://www.designative.info/2026/02/01/taste-is-the-new-bottleneck-design-strategy-and-judgment-in-the-age-of-agents-and-vibe-coding/)
- [The Nuance Problem](https://balevdev.medium.com/the-nuance-problem-where-ai-misses-the-mark-with-the-art-of-software-development-8821074d8d89)
- [Comprehension Debt — Forbes Tech Council](https://www.forbes.com/councils/forbestechcouncil/2026/07/08/comprehension-debt-how-ai-is-re-creating-the-legacy-code-problem-in-months/)
- [AI can't handle your legacy codebase](https://thefridaydeploy.substack.com/p/ai-cant-handle-your-legacy-codebase)
- [Hypothesis-Driven Debugging — SitePoint](https://www.sitepoint.com/hypothesis-driven-debugging-production-ai-limitations-workflow/)
- [Why Debugging Is the Most Important AI-Age Skill — HackerRank](https://www.hackerrank.com/writing/why-debugging-is-the-most-important-ai-age-skill-to-assess)
- [What AI Can't Do (Yet) — UC Berkeley](https://voices.berkeley.edu/technology-and-information-management/what-ai-cant-do-yet-software-development)
- [These Aren't the Reviews You're Looking For (arXiv)](https://arxiv.org/html/2605.02273v1)
- [Vibe Coding in Practice: Flow, Technical Debt (arXiv)](https://arxiv.org/pdf/2512.11922)
- [Karpathy's 'Vibe Coding' Considered Harmful](https://nmn.gl/blog/dangers-vibe-coding)
- [How to Spot AI-Generated Code](https://byteblog.medium.com/how-to-spot-ai-generated-code-a-guide-for-the-human-eye-81a2eb0a2636)
- [How to spot code written by AI](https://medium.com/@eatsleepprompt/how-to-spot-code-written-by-ai-and-why-you-should-care-b98d329a53db)
- [Code Review Checklist for AI-Generated Code](https://gitautoreview.com/blog/code-review-checklist-ai-generated-code)
- [Review AI-generated code — GitHub Docs](https://docs.github.com/en/copilot/tutorials/review-ai-generated-code)
- [Self Documenting Code vs. Comments — NDepend](https://blog.ndepend.com/self-documenting-code-vs-comments/)
- [Conventional Commits Guide](https://blog.marcnuri.com/conventional-commits)
- [How to Build Your AGENTS.md](https://www.augmentcode.com/guides/how-to-build-agents-md)

**Reka bentuk**
- [Why Every AI-Built Website Looks the Same — Tailwind indigo-500](https://dev.to/alanwest/why-every-ai-built-website-looks-the-same-blame-tailwinds-indigo-500-3h2p)
- [AI Slop Fonts and Gradients: The Tells](https://www.925studios.co/blog/ai-slop-design-tells)
- [AI Design Slop: 16 Patterns](https://www.developersdigest.tech/blog/ai-design-slop-and-how-to-spot-it)
- [The Field Guide to AI Slop](https://www.ignorance.ai/p/the-field-guide-to-ai-slop)
- [Web Design Trends 2026: What Actually Held Up After Six Months](https://studiomeyer.io/en/blog/webdesign-trends-2026-reality-check)
- [From Kickoff To First Concept — Smashing Magazine](https://www.smashingmagazine.com/2026/07/how-turn-brand-strategy-into-visual-direction/)
- [Popular Web Design Styles — Tilda](https://tilda.education/en/web-design-styles)
- [Brutalist / Minimalist Web Design — Toptal](https://www.toptal.com/designers/ux/minimalist-brutalist-web-design)
- [Examples of Brutalism in Web Design — Designlab](https://designlab.com/blog/examples-brutalism-in-web-design)
- [Neumorphism vs Glassmorphism vs Neubrutalism](https://www.cccreative.design/blogs/differences-in-ui-design-trends-neumorphism-glassmorphism-and-neubrutalism)
- [Swiss Design Principles for Web Designers](https://swissthemes.design/insights/swiss-design-for-web-designers)
- [International Typographic Style — Wikipedia](https://en.wikipedia.org/wiki/International_Typographic_Style)
- [Corporate Memphis — Wikipedia](https://en.wikipedia.org/wiki/Corporate_Memphis)
- [The Dos and Don'ts of Pairing Typefaces — NN/G](https://www.nngroup.com/articles/pairing-typefaces/)
- [23 portfolio website examples — Webflow](https://webflow.com/blog/design-portfolio-examples)
- [Why SaaS Websites Look The Same](https://www.overpass.studio/blog/why-saas-websites-look-the-same)
- [eCommerce Web Design Best Practices — Webstacks](https://www.webstacks.com/blog/ecommerce-web-design-best-practices)
- [Accessibility — U.S. Web Design System](https://designsystem.digital.gov/documentation/accessibility/)

**Warna & asas**
- [The 60–30–10 Rule in UI/UX Design](https://paril-katrodiya.medium.com/the-60-30-10-rule-in-ui-ux-design-achieving-visual-harmony-with-proportional-color-schemes-baaeff888e50)
- [CSS Gradients: Why Your Color Transitions Look Muddy](https://dev.to/alphashark/css-gradients-why-your-color-transitions-look-muddy-and-how-to-fix-them-2k7j)
- [Designing gradients: interpolation, stops, perceptual smoothness](https://colorarchive.me/notes/feb-2028-gradient-design-guide/)
- [Design better gradients — Dos and Don'ts](https://uxdesign.cc/design-better-gradients-dos-and-donts-3e6cd34ae26e)
- [OKLCH Color in CSS: The Complete Guide for 2026](https://66colorful.com/blog/oklch-color/)
- [OKLCH Color in Modern CSS: Why It Wins](https://brainy.ink/paper/oklch-color-modern-css)
- [The Psychology of Color in Branding — Ignyte](https://www.ignytebrands.com/the-psychology-of-color-in-branding/)
- [How Different Industries Use Color in Logos](https://www.logodesign.net/blog/how-different-industries-use-color-in-logos/)
- [Best CTA Button Colors That Actually Convert](https://wisernotify.com/blog/call-to-action-colors/)
- [Which Color Converts the Best? — CXL](https://cxl.com/blog/which-color-converts-the-best/)
- [8-Point Grid: Typography On The Web — freeCodeCamp](https://www.freecodecamp.org/news/8-point-grid-typography-on-the-web-be5dc97db6bc/)
- [WebAIM: Contrast and Color Accessibility](https://webaim.org/articles/contrast/)
- [WCAG 2.2 — W3C](https://www.w3.org/TR/WCAG22/)
- [Token Fundamentals & Naming Conventions](https://www.css-architecture.com/design-system-token-fundamentals-naming-conventions/)
