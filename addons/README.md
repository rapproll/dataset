# grave sl by rap

Addon Minecraft **Bedrock**: 11 senjata legendaris 3D, model diambil & dikonversi dari resource
pack Java *Blades Of Majestica*. Setiap senjata punya 6 bagian lengkap: **damage, basic attack
area, mobility, skill 1, skill 2, ultimate**.

> ## ⚠️ PERINGATAN
> Addon ini **100% memakai particle spamming**. Satu skill bisa mengeluarkan ribuan particle.
> Kalau device kamu kurang tahan, **jangan dipaksa**. Turunkan levelnya dulu:
> ```
> /scoreboard players set @s gravesl_fx 2
> ```
> `0` = penuh · `1` = sedang · `2` = rendah · `3` = minimum

---

## Cara pakai

1. Pasang `grave sl by rap.mcaddon` (tap file-nya, Minecraft akan import BP + RP sekaligus).
2. Aktifkan **Behavior Pack** + **Resource Pack** di world.
3. Nyalakan **Beta APIs** di *Experiments* (dibutuhkan untuk `@minecraft/server`).
4. Ambil senjata dari **creative inventory** → tab *Equipment* → grup pedang.

Butuh Minecraft Bedrock **1.21.80+**.

### Senjata tidak bisa di-craft
Sengaja: tidak ada satu pun file recipe di dalam pack. Senjata **hanya** bisa didapat dari
creative inventory atau `/give`.

---

## Kontrol

### 3 tombol skill di layar (custom HUD button)

| Tombol | Skill | Setara keyboard |
| --- | --- | --- |
| ikon orbit (kiri atas) | **Skill 1** | pilih slot hotbar **7** |
| ikon lava | **Skill 2** | pilih slot hotbar **8** |
| ikon bintang | **Ultimate** | pilih slot hotbar **9** |

JSON UI tidak bisa memanggil script secara langsung, jadi tombolnya bekerja begini: tombol
menyuruh game memilih slot hotbar 7/8/9, script mendeteksi perpindahan itu sebagai sinyal,
menjalankan skill, lalu **langsung mengembalikan slot ke senjata kamu**. Di layar rasanya
tombolnya benar-benar menjalankan skill. Efek sampingnya bagus: di keyboard, tekan **7/8/9**
juga jalan.

> **Simpan senjata di slot hotbar 1–6.** Kalau senjatanya ada di slot 7/8/9, sinyalnya tidak
> terbaca karena slot-nya tidak berubah.

### Mobility
- Semua senjata: **jongkok (shift) lalu lompat**.
- **Wardenlier**: **shift 2× cepat** (double shift) — lihat tabel di bawah.

Arah dash mengikuti input kamu:

| Input | Arah |
| --- | --- |
| jalan maju / tanpa input | **depan** |
| lihat ke atas (> 45°) | **atas** |
| lihat ke bawah (> 45°) | **bawah** |
| tekan mundur (S) | **belakang** |
| tekan kiri/kanan (A/D) | **samping** |

### Basic attack
Tinggal serang seperti biasa — setiap senjata **selalu kena area**, bukan cuma target yang
dipukul, plus efek elemen masing-masing dan tanah di sekitarnya ikut berubah (kering / beku /
bersculk / berpasir, tergantung elemen).

---

## Mengatur posisi & ukuran tombol

Edit **`RP/ui/gravesl_buttons.json`**, blok `"settings"` paling atas:

```json
"settings": {
  "$gravesl_size|default": [ 34, 34 ],
  "$gravesl_alpha|default": 1.0,
  "$gravesl_layer|default": 30,
  "$gravesl_anchor|default": "right_middle",
  "$gravesl_skill1_xy|default": [ -6, -44 ],
  "$gravesl_skill2_xy|default": [ -6, 0 ],
  "$gravesl_ultimate_xy|default": [ -6, 44 ]
}
```

| Variabel | Fungsi |
| --- | --- |
| `$gravesl_size` | **scale** tombol `[lebar, tinggi]` dalam pixel UI |
| `$gravesl_*_xy` | posisi **x, y** tiap tombol (relatif ke anchor) |
| `$gravesl_layer` | **z** / urutan tumpuk (naikkan kalau ketutup HUD lain) |
| `$gravesl_alpha` | transparansi 0.0–1.0 |
| `$gravesl_anchor` | titik jangkar: `right_middle`, `bottom_right`, `center`, dll. |

Sengaja **tidak** memakai `ui/_global_variables.json`, karena file itu bisa menimpa versi
vanilla dan merusak seluruh UI game.

---

## Daftar senjata

![11 senjata dan damage-nya](dist/roster.png)

Semua unbreakable (tidak ada component `minecraft:durability` sama sekali).

| # | Senjata | DMG | Mobility | Skill 1 | Skill 2 | Ultimate |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | §6 **Prahara Agni** (api) | **10** | Lonjakan Api | Narasi Sang Dewa Api | Neraka | Hantaman Raja Api |
| 2 | **Wardenlier** (sculk) | **15** | Gaung Kelam | Jerat Sculk | Nyanyian Kegelapan | Kiamat Sonik |
| 3 | **Kalabeku** (es) | 9 | Seluncur Beku | Badai Salju | Sangkar Es | Zaman Es |
| 4 | **Guntur Wisesa** (petir) | 12 | Kilat Kedip | Rantai Halilintar | Kubah Statis | Amarah Langit |
| 5 | **Cahaya Nirwana** (suci) | 9 | Sayap Cahaya | Penghakiman Suci | Perisai Nirwana | Fajar Terakhir |
| 6 | **Bisa Halimun** (racun) | 8 | Kabut Bisa | Wabah Hijau | Rawa Beracun | Kematian Perlahan |
| 7 | **Nadi Darah** (darah) | 11 | Rembesan Darah | Sedotan Darah | Lingkaran Sesajen | Kutukan Merah |
| 8 | **Sumpah Firaun** (gurun) | 10 | Pasir Fana | Badai Gurun | Sarkofagus | Amarah Firaun |
| 9 | **Amuk Rimba** (alam) | 9 | Terjangan Akar | Cengkeraman Akar | Hutan Purba | Kutukan Rimba |
| 10 | **Lorong Kosmos** (kosmik) | 12 | Lompatan Dimensi | Hujan Meteor | Singularitas | Keruntuhan Bintang |
| 11 | **Murka Iblis** (iblis) | 13 | Terkaman Iblis | Gerbang Neraka | Perjanjian Iblis | Kiamat Iblis |

### Prahara Agni — senjata utama
- **Lonjakan Api** — dash 6 arah, meninggalkan jejak api dan melukai apa pun yang dilewati.
- **Narasi Sang Dewa Api** — 8 detik: bola api berputar di sekeliling **setiap entity dalam
  radius 10 block**, tiap pulse **0.5 heart** + terbakar. Halo api ikut berputar di sekitar
  pemegang.
- **Neraka** — permukaan radius 10 jadi **lava** 12 detik, pemegang berdiri di dalam **kotak
  kaca** + fire resistance. Setelah lava hilang, tanahnya jadi kering.
- **Hantaman Raja Api** — melompat, meluncur ke depan, lalu **menghantam**: ledakan api, 5
  gelombang nova, dan 8 pilar api merambat ke arah depan.

### Wardenlier — paling kuat
- **DMG 15**, tertinggi di seluruh set.
- **Gaung Kelam** (mobility, **shift 2× cepat**) — sonic boom di sekeliling, semua dalam
  **radius 13 block** kena **blindness 10 detik** + darkness + damage, lalu pemegang warp ke
  depan.
- **Combo 3 hit** — setiap 3 pukulan ke mob/player: **sambaran petir** + **blind 3 detik**.
- **Jerat Sculk** — radius 12 dijerat (slowness 5, weakness, mining fatigue), tanah jadi sculk.
- **Nyanyian Kegelapan** — kubah gelap radius 14: musuh blind + wither, pemegang dapat night
  vision, resistance, speed.
- **Kiamat Sonik** — 3 gelombang sonic (radius 6 / 11 / 16), damage sampai 22 per gelombang,
  tanah berubah jadi sculk.

---

## Struktur

```
grave_sl_by_rap/
├─ BP/                        behavior pack
│  ├─ items/*.json            11 item, tanpa durability, creative-only
│  ├─ scripts/
│  │  ├─ main.js              event + loop utama, channel tombol HUD
│  │  ├─ config.js            semua angka yang bisa diubah
│  │  ├─ weapons.js           11 senjata × 5 ability
│  │  └─ lib/                 vec, fx, combat, terrain, cooldown, mobility, hud
│  └─ texts/
└─ RP/                        resource pack
   ├─ attachables/*.json      render 3D di tangan (first + third person)
   ├─ models/entity/*.geo.json  geometry hasil konversi dari model Java
   ├─ animations/             pose pegangan per senjata
   ├─ particles/              6 particle custom, warnanya di-set dari script
   ├─ ui/                     tombol skill custom + modifikasi hud_screen
   ├─ font/glyph_E1.png       ikon skill + ring cooldown untuk HUD
   └─ textures/
```

### Tools (untuk build ulang)

```bash
python3 tools/convert_models.py <folder resource pack Java>   # model + ikon + attachable
python3 tools/build_particles.py                              # particle + texture-nya
python3 tools/build_packs.py                                  # manifest, item, lang, UI art
python3 tools/validate.py                                     # cek semua referensi silang
./tools/mock/run_tests.sh                                     # jalankan 55 ability di mock API
python3 tools/package.py                                      # bikin .mcaddon
```

`tools/mock/` berisi tiruan `@minecraft/server` yang cukup lengkap untuk mengeksekusi semua
ability — dipakai untuk menangkap error yang tidak kelihatan dari pengecekan statis.

### Konversi model Java → Bedrock

Model Java hidup di ruang 0..16 dengan UV juga dalam skala 0..16. Konversinya per element:

```
origin  = [ from.x - centerX, from.y - gripY, from.z - centerZ ]
size    = to - from
uv      = [ u1 * tex/16, v1 * tex/16 ]            (per face)
uv_size = [ (u2-u1) * tex/16, (v2-v1) * tex/16 ]  (negatif = mirror, didukung Bedrock)
```

`gripY` menurunkan model supaya y=0 jatuh di titik pegangan. Bone `weapon` di-parent ke
`rightItem` dari salinan skeleton player, dan animasinya memakai `position: [-6, 15, 1]` —
persis pivot `rightItem`, sehingga pegangan menempel di tangan pada **semua** pose dan rotasi
berputar di titik pegangan.

Kalau posisi/ukuran senjata di tangan mau digeser, cukup edit
`RP/animations/gravesl_weapons.animation.json`.

---

Model 3D asal: resource pack Java **Blades Of Majestica** (dikonversi ke format Bedrock).
