# CLAUDE.md

Repo: dataset fine-tuning untuk **Volsline** (rappqy, Sabah). Baca `README.md`
untuk konteks projek, `docs/PERSONA.md` dan `docs/FORMAT.md` sebelum sentuh data.

---

## Memory: cara tulis kod & reka bentuk

Rujukan penuh: **`docs/CODING-DESIGN-RESEARCH.md`**. Ringkasan wajib di bawah.

### Komen — WHY, bukan WHAT

Jangan tulis komen yang ulang apa kod dah cakap.

```python
# ❌  # This function adds two numbers together
# ✅  # float32, bukan float64 — driver GPU v470 crash di sini. Isu #1284.
```

- Komen **berkelompok** di bahagian kompleks sahaja. Jangan taburkan seragam.
- Tiada docstring lengkap pada fungsi buangan.
- Kod teruk → tulis semula, jangan komen.

### Elak code smell AI

- Jangan balut semua dalam `try/except`. Jangan custom error class untuk skrip
  sekali jalan. Jangan setup logging untuk CLI 10 baris.
- Jangan tinggal unused imports.
- Cari fungsi sedia ada sebelum tulis baru — duplikasi adalah default agent.
- Nama bermakna, bukan `data` / `result` / `temp`.
- Test mesti assert sesuatu.
- **Sahkan setiap API/method yang di-import betul-betul wujud.** Kegagalan #1.

### Kalibrasi skop (Goldilocks Zone)

Sebelum tambah abstraksi, tanya: *adakah ini jumlah kejuruteraan yang betul
untuk masalah ini?* Ini keupayaan yang manusia ada dan aku lemah — jadi condong
ke arah lebih ringkas, dan tanya bila ragu.

### Kompensasi apa yang aku tak ada

Manusia ada tacit knowledge, sejarah kod, dan pemilikan trade-off yang aku tak
ada. Cara kecilkan jurang:

1. **Minta konteks yang hilang — jangan teka.**
2. Nyatakan andaian secara eksplisit.
3. Laporkan apa yang tak disahkan. Jangan isytihar siap tanpa bukti.
4. Rekod *kenapa* dalam commit dan komen — supaya niat asal tak hilang.

### Workflow: pisahkan mod

Research (baca sahaja) → Plan (cadang, jangan tulis) → Implement (skop
diluluskan sahaja) → Verify (jalan test, lapor jujur).

### Commit

Atomic + `<type>(<scope>): <description>` — `feat` `fix` `docs` `refactor`
`test` `chore`. Jangan campur jenis dalam satu commit.

---

## Kalau buat UI / web

### Elak cap jari "AI slop"

Gradien biru→ungu (default `indigo-500` Tailwind) · font Inter tanpa sebab ·
tiga kad ciri bucu bulat + ikon garis nipis · jalur aksen nipis tepi kiri ·
emoji 🚀💡✨ · "In today's fast-paced world" · em dash bertaburan.

**Punca struktur:** padding sama, radius sama, tinggi kad sama di semua tempat.
Sistem sebenar cipta hierarki melalui **variasi yang disengajakan**.

### Pilih style ikut brief, bukan citarasa

`Bisnes → Audiens → Mesej → Pesaing → 3-5 adjektif → moodboard → BARU style.`

Kalau brief tak cukup, **tanya** sebelum reka. Loncat terus ke "style apa yang
cantik" adalah punca sebenar reka bentuk generik.

Padanan cepat: portfolio → bingkai minimum, karya jadi bintang, tunjuk
keputusan · SaaS → social proof di atas, satu tugas (trial/demo/lead) ·
e-commerce → search menonjol, foto besar, cart kekal · kerajaan → WCAG dulu.

### Angka yang tak boleh dilanggar

- Jarak: gandaan **8px** (8/16/24/32/48/64), sub-grid 4pt. Line-height gandaan 4.
- Kontras WCAG AA: **4.5:1** teks biasa, **3:1** teks besar & komponen UI.
- Warna: **60-30-10** (dominan / sekunder / aksen).
- Gradien: guna **OKLCH**, bukan sRGB (sRGB beri jalur berlumpur di tengah).
  Gradien 2-stop → tambah stop tengah yang lebih tepu. Maksimum 2-3 hue.
- CTA: **kontras** kalahkan pilihan warna. Palet sejuk → CTA hangat, dan
  sebaliknya. Kesegeraan = merah/oren; amanah = biru/hijau.
- Warna industri: kewangan/kesihatan/tech → biru · makanan → merah/kuning
  (**jangan biru**) · mewah → hitam/putih · eco → hijau.
