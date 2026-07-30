# grave sl by rap

Addon Minecraft **Bedrock**: 11 senjata legendaris 3D, model dikonversi dari resource pack Java
*Blades Of Majestica*. Setiap senjata punya 6 bagian: **damage, basic attack area, mobility,
skill 1, skill 2, ultimate** — dan setiap ultimate punya **cutscene sendiri-sendiri**.

> ## ⚠️ PERINGATAN
> Addon ini **memakai particle spamming berat**. Kalau device kamu kurang tahan, **jangan
> dipaksa**. Turunkan dulu:
> ```
> /gravesl:fx 2
> ```
> `0` = penuh · `1` = sedang · `2` = rendah · `3` = minimum

---

## Cara pakai

1. Pasang `grave sl by rap.mcaddon`.
2. Aktifkan **Behavior Pack** + **Resource Pack** di world.
3. Nyalakan **Beta APIs** di *Experiments*.
4. Ambil senjata: creative inventory (tab *Equipment*) atau `/gravesl:give wardenlier`.

Butuh Minecraft Bedrock **1.21.80+**.

> **Kalau kamu pakai addon lain yang juga mengubah `hud_screen.json`** (misal pack rank/HUD
> custom), taruh resource pack ini **di atas** pack itu. Kalau tidak, tombol skill bisa
> tertimpa dan hilang.

### Senjata tidak bisa di-craft
Tidak ada satu pun file recipe di dalam pack. Senjata hanya dari creative atau `/gravesl:give`.

---

## Kontrol — dua channel, dua-duanya hidup

### 1. Kombinasi tangan (gratis, jalan di semua device)

| Skill | Cara |
| --- | --- |
| **Skill 1** | klik kanan / tap use |
| **Skill 2** | jongkok + klik kanan |
| **Ultimate** | lompat + klik kanan, atau **lihat ke atas** + klik kanan |
| **Mobility** | jongkok lalu lompat |

### 2. Tiga tombol HUD di kiri layar

JSON UI cuma boleh menghantar aksi yang **`hud_screen` sendiri route**. `use`, `jump` dan
`sneak` itu kontrol sentuh sisi engine, bukan JSON UI — jadi tombol **tidak bisa** menghantar
aksi itu (sebab itu tombol versi sebelumnya diam saja). Satu-satunya aksi yang dirutekan
*dan* boleh dibaca script ialah **pemilihan slot hotbar**.

Jadi tiap tombol memilih slot 7 / 8 / 9, script membacanya sebagai tekanan, lalu
**mengembalikan senjata ke tangan pada tick yang sama**.

- Tidak ada item yang dipindah, ditukar, atau hilang. Item di slot 7/8/9 tetap di situ dan
  tetap boleh dipakai.
- Satu-satunya kesan: **selagi senjata Grave SL di tangan**, tekan hotbar 7/8/9 = skill,
  bukan tukar slot. Simpan senjata dulu, tiga slot itu normal semula.
- Tak mahu langsung? `CONFIG.buttonChannel.enabled = false` — kombinasi tangan tetap jalan.

Arah dash mengikuti input: maju/tanpa input → **depan**, lihat atas → **atas**, lihat bawah →
**bawah**, tekan mundur → **belakang**, kiri/kanan → **samping**.

Wardenlier mobility-nya beda: **shift 2× cepat**.

---

## Cutscene ultimate

Setiap ultimate mengunci area **radius 40 block**:

- semua **player di dalam** dibekukan (movement + camera dimatikan), HUD disembunyikan,
  kamera dipindah ke shot yang sudah diatur, fog diganti sesuai elemen;
- semua **mob di dalam** dipaku di tempat;
- **player dari luar tidak bisa masuk** — mereka didorong balik ke tepi radius dengan pesan
  "Ada ULTIMATE sedang berjalan di sini";
- setelah selesai, semuanya dikembalikan. Kalau ada yang tersangkut: `/gravesl:unfreeze`.

Badan player ikut beraksi. Bedrock tak punya API script untuk menganimasi player, tapi
`/playanimation` boleh: dia menghantar permintaan animasi terus ke client, dan client mencari
namanya dalam animasi yang dimuat dari resource pack. Pose kami ada di
`RP/animations/gravesl_player.animation.json` dan menggerakkan bone player asli
(`body`, `head`, `leftarm`, `rightarm`, `leftleg`, `rightleg`): **raise, dive, slam, channel,
roar, reap, point, cross, float, kneel, spin, grip**.

Sebelas cutscene-nya beda semua — sudut kamera, jumlah shot, fog, pose badan, dan urutan
kejadiannya:

| Senjata | Cutscene |
| --- | --- |
| Prahara Agni | hero shot rendah → naik pilar api → top-down → hantaman + 8 baris pilar api |
| Wardenlier | naik terbang dua tangan ke atas → menggantung dalam gelap → **terjun laju ke bawah** → hentaman, kamera bergegar kuat, lalu tanah sekeliling **meletup sonic boom ke atas** ring demi ring |
| Kalabeku | top-down saat dunia membeku → wide shot saat gletser meledak |
| Guntur Wisesa | kamera tinggi di atas, 16 petir turun, lalu satu petir raksasa |
| Cahaya Nirwana | kamera naik dari tanah ke langit mengikuti pilar cahaya |
| Bisa Halimun | orbit merayap pelan sambil kabut wabah menutup |
| Nadi Darah | kamera mendorong masuk rendah, geyser darah per target |
| Sumpah Firaun | 4 obelisk naik, kamera orbit di antaranya, badai pasir |
| Amuk Rimba | dari pucuk pohon melihat ke bawah saat akar meledak |
| Lorong Kosmos | kamera ditarik jauh untuk supernova, semua melayang lalu dihantam |
| Murka Iblis | over-the-shoulder → rendah saat gerbang neraka terbuka |

Matikan lewat `CONFIG.cutscene.enabled = false` (skill tetap jalan, cuma tanpa kamera & lockdown).

---

## Skill — variasi mekanik, bukan cuma ganti warna

Tidak ada dua senjata yang pakai mekanik sama:

| Mekanik | Dipakai oleh |
| --- | --- |
| pulse aura (damage tick di sekeliling) | Prahara Agni S1 |
| terrain field (ubah tanah + zona damage) | Prahara Agni S2, Bisa Halimun S2 |
| blink strike (teleport ke tiap target) | Wardenlier S1 |
| reflect dome (serap lalu balas) | Wardenlier S2 |
| travelling wave (dinding menyapu ke depan) | Kalabeku S1 |
| freeze trap (kurung tiap target dalam block) | Kalabeku S2, Sumpah Firaun S2 |
| chain (lompat target ke target) | Guntur Wisesa S1 |
| turrets (menara diam yang menembak) | Guntur Wisesa S2, Amuk Rimba S2 |
| mark + detonate (tandai dulu, meledak nanti) | Cahaya Nirwana S1 |
| ward (buff diri + sekutu) | Cahaya Nirwana S2 |
| creeping ring (front yang melebar) | Bisa Halimun S1 |
| drain beam (execute + heal) | Nadi Darah S1 |
| pact (buff dibayar darah) | Nadi Darah S2, Murka Iblis S2 |
| barrage (hujan hantaman) | Sumpah Firaun S1, Lorong Kosmos S1 |
| root snare (paku + damage over time) | Amuk Rimba S1 |
| vortex (tarik lalu meledak) | Lorong Kosmos S2 |
| pierce beam (garis tembus) | Murka Iblis S1 |

---

## Daftar senjata

![11 senjata dan damage-nya](dist/roster.png)

Semua unbreakable (tidak ada component `minecraft:durability` sama sekali).

| # | Senjata | DMG | Mobility | Skill 1 | Skill 2 | Ultimate |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Prahara Agni** (api) | **10** | Lonjakan Api | Narasi Sang Dewa Api | Neraka | Hantaman Raja Api |
| 2 | **Wardenlier** (sculk) | **15** | Gaung Kelam | Sambaran Sunyi | Perisai Kegelapan | Kiamat Sonik |
| 3 | **Kalabeku** (es) | 9 | Seluncur Beku | Ombak Gletser | Sangkar Es | Zaman Es |
| 4 | **Guntur Wisesa** (petir) | 12 | Kilat Kedip | Rantai Halilintar | Menara Statis | Amarah Langit |
| 5 | **Cahaya Nirwana** (suci) | 9 | Sayap Cahaya | Cap Penghakiman | Perisai Nirwana | Fajar Terakhir |
| 6 | **Bisa Halimun** (racun) | 8 | Kabut Bisa | Wabah Merambat | Rawa Beracun | Kematian Perlahan |
| 7 | **Nadi Darah** (darah) | 11 | Rembesan Darah | Sedotan Darah | Lingkaran Sesajen | Kutukan Merah |
| 8 | **Sumpah Firaun** (gurun) | 10 | Pasir Fana | Hujan Sarkofagus | Sarkofagus | Amarah Firaun |
| 9 | **Amuk Rimba** (alam) | 9 | Terjangan Akar | Cengkeraman Akar | Totem Rimba | Kutukan Rimba |
| 10 | **Lorong Kosmos** (kosmik) | 12 | Lompatan Dimensi | Hujan Meteor | Singularitas | Keruntuhan Bintang |
| 11 | **Murka Iblis** (iblis) | 13 | Terkaman Iblis | Sinar Neraka | Perjanjian Iblis | Kiamat Iblis |

**Wardenlier** paling kuat: DMG 15, mobility double-shift → sonic boom + blindness 10 detik
radius 13, dan setiap **3 hit** memanggil petir + blind 3 detik.

---

## Debug

| Command | Fungsi |
| --- | --- |
| `/gravesl:help` | panduan kontrol lengkap |
| `/gravesl:diag` | laporan: senjata dipegang, cooldown, particle id yang ditolak versi ini, error skill terakhir, API yang terdeteksi |
| `/gravesl:fx <0-3>` | level particle |
| `/gravesl:cast <ability>` | paksa jalankan skill tanpa cooldown (`mobility`/`skill1`/`skill2`/`ultimate`) |
| `/gravesl:give <id>` | ambil senjata |
| `/gravesl:unfreeze` | lepas semua orang dari cutscene + pose kalau tersangkut |

`/gravesl:diag` sengaja melaporkan **particle id yang ditolak** — kalau ada efek yang tidak
muncul di versi Minecraft tertentu, command ini menyebut id persisnya.

Tidak ada **custom command enum** di addon ini. Enum dibagi satu server berdasarkan nama, jadi
dua pack yang mendeklarasikan enum sama dengan namespace beda akan saling menjatuhkan — itu
persis error `Namespace 'gy' does not match existing namespace 'kiw'` dari pack lain.

---

## Posisi bacaan cooldown

Bacaan cooldown lewat actionbar, dan `RP/ui/hud_screen.json` memindahkannya ke **kanan atas**,
sebelah butang menu/chat, supaya tidak menghalang pandangan:

```json
"gravesl_hud_settings": {
  "$gravesl_hud_anchor|default": "top_right",
  "$gravesl_hud_offset|default": [ -6, 26 ]
}
```

## Mengatur posisi & ukuran tombol

Edit **`RP/ui/gravesl_buttons.json`**, blok `"settings"` paling atas:

```json
"settings": {
  "$gravesl_size|default": [ 36, 36 ],
  "$gravesl_alpha|default": 1.0,
  "$gravesl_layer|default": 30,
  "$gravesl_anchor|default": "left_middle",
  "$gravesl_skill1_xy|default": [ 6, -46 ],
  "$gravesl_skill2_xy|default": [ 6, 0 ],
  "$gravesl_ultimate_xy|default": [ 6, 46 ]
}
```

| Variabel | Fungsi |
| --- | --- |
| `$gravesl_size` | **scale** tombol `[lebar, tinggi]` |
| `$gravesl_*_xy` | posisi **x, y** tiap tombol |
| `$gravesl_layer` | **z** / urutan tumpuk |
| `$gravesl_alpha` | transparansi 0.0–1.0 |
| `$gravesl_anchor` | `left_middle`, `bottom_left`, `center`, dll. |

Butang memakai base vanilla `common_buttons.light_content_button` — itu yang membawa semua
plumbing input, dan ikon kami masuk lewat `$button_content`.

Sengaja **tidak** memakai `ui/_global_variables.json` — file itu bisa menimpa versi vanilla dan
merusak seluruh UI game.

---

## Particle

Semua efek memakai **particle bawaan Minecraft**. Versi pertama memakai particle custom yang
diwarnai lewat Molang variable; Bedrock menolak variable vector-nya
(`unable to find member variable .x`), jadi seluruh lapisan particle custom dibuang. Tiap
elemen punya palette-nya sendiri di `BP/scripts/lib/fx.js`:

```js
fire:  { mote: "minecraft:basic_flame_particle", spark: "minecraft:lava_particle", ... }
sculk: { mote: "minecraft:sculk_soul_particle",  spark: "minecraft:sculk_charge_pop_particle", ... }
```

---

## Sound

Tiap senjata punya set sound sendiri (`sounds` di `weapons.js`), jadi boleh dikenal dengan
telinga saja:

| Senjata | cast | hit | ultimate | signature |
| --- | --- | --- | --- | --- |
| Prahara Agni | `mob.blaze.shoot` | `fire.ignite` | `mob.ghast.scream` | `mob.blaze.breathe` |
| **Wardenlier** | `mob.warden.roar` | `block.sculk_catalyst.bloom` | `mob.warden.sonic_boom` | **`mob.wither.ambient`** (combo 3 hit, bareng petir) |
| Kalabeku | `random.glass` | `dig.glass` | `mob.snowgolem.shoot` | `random.glass` |
| Guntur Wisesa | `ambient.weather.thunder` | `random.orb` | `item.trident.thunder` | `ambient.weather.thunder` |
| Cahaya Nirwana | `beacon.activate` | `random.orb` | **`random.totem`** | `random.levelup` |
| Bisa Halimun | `mob.slime.attack` | `mob.slime.attack` | `mob.slime.big` | `mob.slime.big` |
| Nadi Darah | `mob.wither.shoot` | `random.anvil_land` | `mob.wither.death` | `mob.wither.ambient` |
| Sumpah Firaun | `mob.husk.ambient` | `dig.sand` | `mob.wither.spawn` | `dig.sand` |
| Amuk Rimba | `block.sweet_berry_bush.break` | `dig.grass` | `mob.ravager.roar` | `dig.grass` |
| Lorong Kosmos | `mob.endermen.portal` | `random.orb` | `mob.enderdragon.growl` | `portal.travel` |
| Murka Iblis | `mob.ghast.scream` | `mob.blaze.hit` | `mob.wither.death` | `mob.wither.spawn` |

## Struktur

```
grave_sl_by_rap/
├─ BP/
│  ├─ items/*.json            11 item, tanpa durability, creative-only
│  ├─ scripts/
│  │  ├─ main.js              trigger use+modifier, event, loop utama
│  │  ├─ config.js            semua angka yang bisa diubah
│  │  ├─ weapons.js           11 senjata × 5 ability + 11 cutscene
│  │  └─ lib/                 vec, fx, combat, terrain, cooldown, mobility, hud,
│  │                          cutscene, debug
│  └─ texts/
└─ RP/
   ├─ attachables/*.json      render 3D di tangan
   ├─ models/entity/*.geo.json  geometry hasil konversi
   ├─ animations/             pose pegangan per senjata
   ├─ ui/                     tombol skill custom + modifikasi hud_screen
   ├─ font/glyph_E1.png       ikon skill + ring cooldown di HUD
   └─ textures/
```

### Tools

```bash
python3 tools/convert_models.py <folder resource pack Java>   # model + ikon + attachable
python3 tools/build_packs.py                                  # manifest, item, lang, UI art
python3 tools/validate.py                                     # cek semua referensi silang
./tools/mock/run_tests.sh                                     # jalankan 55 ability di mock API
python3 tools/package.py                                      # bikin .mcaddon
```

`tools/mock/` berisi tiruan `@minecraft/server`. Test-nya memastikan setiap ability
**benar-benar memberi damage ke target**, tiap cutscene membekukan lalu melepas pemain, tiap
ultimate punya koreografi kamera yang unik, dan tidak ada particle custom yang tersisa.

### Konversi model Java → Bedrock

Java item model pakai sumbu dunia absolut. Bedrock geometry pakai sumbu entity, dan entity
digambar dengan flip yaw 180° terhadap dunia — kelihatan dari skeleton player yang `rightArm`-nya
ada di x=-5 di kedua edisi. Jadi **X dan Z Bedrock berlawanan arah** dengan Java item model:

```
origin  = [ center_x - to.x , from.y - grip_y , center_z - to.z ]
size    = to - from
faces   : north↔south, east↔west
rotasi  : sudut X dan Z ganti tanda, Y tetap
uv      = [ u1 * tex/16, v1 * tex/16 ]
uv_size = [ (u2-u1) * tex/16, (v2-v1) * tex/16 ]   (negatif = mirror)
```

Itu rotasi 180°, bukan mirror, jadi handedness senjata tetap. **Salah di bagian ini persis yang
bikin senjata kelihatan terbalik di tangan** — versi pertama tidak melakukan flip ini.

Bone `weapon` di-parent ke `rightItem` dari salinan skeleton player, dan animasinya memakai
`position: [-6, 15, 1]` — persis pivot `rightItem` — sehingga pegangan menempel di tangan pada
semua pose dan rotasi berputar di titik pegangan.

#### Kalau posisi di tangan masih belum pas

Semuanya diatur di `RP/animations/gravesl_weapons.animation.json`, bagian `bones.weapon`:

| Gejala | Ubah |
| --- | --- |
| bilah condong ke belakang (first person cuma nampak pegangan) | `rotation` X **naikkan** (sekarang 48 / 72) |
| bilah terlalu ke depan / menusuk tanah | `rotation` X turunkan |
| mata bilah menghadap salah arah | `rotation` Y: `90` → `-90` |
| pegangan tidak di telapak tangan | `position`, mulai dari `[-6, 15, 1]` |
| terlalu besar / kecil | `scale` |
| bilah terbalik ke bawah | `rotation` Z: `0` → `180` |

---

Model 3D asal: resource pack Java **Blades Of Majestica**.
