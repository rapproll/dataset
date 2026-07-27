# Training Volsline di Colab

Notebook siap pakai: [`notebooks/volsline_train_colab.ipynb`](../notebooks/volsline_train_colab.ipynb)

Buka di Colab → `Runtime` → `Change runtime type` → **T4 GPU** → jalankan cell ikut turutan.

---

## Sebelum mula: repo ni private

Tak payah download fail satu-satu — notebook clone sendiri dalam Colab. Tapi
`git clone` biasa akan **gagal** selagi repo ni private. Pilih satu:

| Cara | Buat apa | Bila guna |
|---|---|---|
| **A. Jadikan repo public** | GitHub → Settings → General → Danger Zone → Change visibility → Public. Biar `GH_TOKEN` kosong | paling senang; dataset ni tiada apa-apa rahsia |
| **B. Kekal private + token** | Buat PAT di github.com/settings/tokens (skop `repo`), isi dalam `GH_TOKEN` di cell 4 | kalau kau nak repo tetap tertutup |
| **C. Upload manual** | Set `MUAT_NAIK_MANUAL = True`, upload `train.jsonl` + `valid.jsonl` | kalau tak nak sentuh token langsung |

Cara A juga membolehkan kau buka notebook terus di Colab tanpa muat naik:

```
https://colab.research.google.com/github/rapproll/dataset/blob/claude/custom-ai-finetuning-dataset-p914e3/notebooks/volsline_train_colab.ipynb
```

Kalau repo kekal private, muat turun `notebooks/volsline_train_colab.ipynb` dari
GitHub dan upload ke Colab (`File` → `Upload notebook`) — sekali sahaja.

Nota: `default_branch` repo ni ialah `claude/custom-ai-finetuning-dataset-p914e3`
(itu satu-satunya branch setakat ni), dan cell 4 memang clone branch tu secara
eksplisit. Kalau kau merge ke `main` nanti, tukar `BRANCH` dalam cell 4.

---

## Pilih saiz model

Dataset ni kecil dan pendek (purata 181 token, maksimum ~1,020), jadi hampir semua
VRAM boleh dibelanjakan untuk **saiz model**, bukan panjang konteks. Itu bermakna
kau boleh pergi lebih besar daripada yang orang biasa sangka muat atas T4 percuma.

| GPU | VRAM | Saiz munasabah (QLoRA 4-bit) | Nota |
|---|---|---|---|
| T4 (Colab percuma) | 16 GB | **7B – 9B** | tempat terbaik. 8B guna ~7 GB, tinggal ruang lega |
| T4 (Colab percuma) | 16 GB | 14B | muat (~11 GB) tapi ketat dan ~2× lambat |
| L4 (Pro) | 24 GB | 14B selesa | |
| A100 (Pro+) | 40 GB | 14B laju, 32B boleh cuba | |

**Cadangan: 8B.** Itu "banyak dikit" yang betul-betul praktikal — jauh lebih pandai
daripada 3B, dan masih siap dalam satu sesi Colab percuma tanpa drama.

Pilihan model (semua pra-kuantisasi oleh Unsloth):

```
unsloth/Qwen3-8B-unsloth-bnb-4bit          <- disyorkan, BM/Indo kuat
unsloth/Qwen2.5-7B-Instruct-bnb-4bit       <- paling selamat, jarang ada isu
unsloth/llama-3-8b-Instruct-bnb-4bit
unsloth/gemma-2-9b-it-bnb-4bit
unsloth/Qwen3-14B-unsloth-bnb-4bit         <- kalau kau nak tolak had T4
```

Nama model di HuggingFace berubah dari masa ke masa. Kalau dapat `not found`,
semak [huggingface.co/unsloth](https://huggingface.co/unsloth).

Kenapa keluarga Qwen didahulukan: Bahasa Melayu dan Indonesia lebih kuat berbanding
Llama pada saiz yang sama. Sebab dataset ni hampir semuanya BM (8,967 daripada
9,122 contoh), itu penting.

---

## Tetapan yang dipakai, dan sebabnya

| Tetapan | Nilai | Sebab |
|---|---|---|
| `max_seq_length` | 1024 | contoh terpanjang ~1,020 token. 2048 cuma buang VRAM dan masa |
| LoRA `r` | 32 | cukup untuk 9k contoh. `r` besar atas data kecil = cepat overfit |
| `lora_alpha` | 32 | nisbah 1:1 dengan `r` |
| batch berkesan | 16 | 4 × 4 grad accum |
| `learning_rate` | 2e-4 | standard untuk QLoRA |
| epoch | 2 | 3 kalau model kurang "batu", 1 kalau dia batu untuk semua benda |
| `group_by_length` | True | panjang contoh tak sekata (181 purata vs 1,020 max) — ini potong padding banyak |
| `packing` | **False** | wajib. Packing bercanggah dengan masking giliran assistant |
| chat template | ChatML dipaksa | template asal Qwen3 ada pengendalian khas untuk blok thinking yang boleh rosakkan `<think>` kita |

**Anggaran masa** — T4 percuma, 8B, 2 epoch: kira-kira **1.5–2.5 jam**.
Jumlah token satu epoch ~1.5 juta. Tengok `it/s` selepas 20 langkah pertama untuk
anggaran sebenar kau.

---

## Tiga benda yang paling kerap rosak

**1. `<think>` hilang tanpa amaran.**
Sesetengah chat template meng-escape HTML (`<think>` → `&lt;think&gt;`), dan
template Qwen3 asal ada logik khas untuk blok thinking. Kalau ni berlaku, training
tetap jalan sampai habis dan kau baru perasan model tak pernah keluarkan `<think>`.
Cell 7 dalam notebook ada `assert` yang gagal dengan kuat kalau ni berlaku. Jangan
langkau.

**2. Model belajar jadi user.**
Tanpa `train_on_responses_only`, loss dikira atas giliran user juga, jadi model
akan mula reka soalan sendiri dan sembang dengan diri sendiri. Cell 8 cetak
bahagian yang betul-betul dilatih — patut jawapan assistant sahaja.

**3. Sesi Colab percuma mati.**
Checkpoint disimpan ke Google Drive setiap 100 langkah. Kalau putus: jalan semula
cell 1–8, lepas tu `trainer.train(resume_from_checkpoint=True)`.

### Mount Drive gagal (`ValueError: mount failed`)

Kerap berlaku di browser HP — dialog kebenaran Google tersekat. Cuba ikut turutan:

1. Benarkan **popup** dan **third-party cookies** untuk `colab.research.google.com`
2. Chrome HP: menu (⋮) → tandakan **Desktop site** → refresh → cuba semula
3. Masih gagal → set `GUNA_DRIVE = False` dalam cell 3

Tanpa Drive, training tetap jalan penuh; cuma output masuk `/content` dan hilang bila
sesi tamat. Cell 10 akan kesan keadaan ni sendiri, zip adapter, dan ingatkan kau ambil
ia sebelum sesi mati — atau push terus ke Hugging Face kalau `HF_TOKEN` diisi.
Untuk 8B / 2 epoch (~2 jam), satu sesi biasanya cukup.

---

## Menala perangai selepas training

Kalau model tak berkelakuan macam yang kau nak, **jangan terus tambah epoch**.
Laraskan campuran dataset dulu — berat setiap kategori ada dalam
`scripts/build_dataset.py`:

```python
CAMPURAN = {
    "identity":     (identity, 0.13),
    "batu":         (batu,     0.17),   # naikkan kalau kurang batu, turunkan kalau batu melampau
    "effort":       (effort,   0.14),   # naikkan kalau mode low/max tak jelas beza
    "antimerapu":   (antimerapu, 0.13), # naikkan kalau model reka fakta
    ...
}
```

Lepas tukar: `python scripts/build_dataset.py --total 9000` lepas tu
`python scripts/validate_dataset.py data/volsline_full.jsonl`, push, dan train semula.

| Gejala | Laras |
|---|---|
| batu untuk **semua** benda, termasuk soalan biasa | turunkan berat `batu`, atau turunkan ke 1 epoch |
| langsung tak batu | naikkan berat `batu`, atau naikkan ke 3 epoch |
| mode `low` pun jawab panjang | naikkan berat `effort` |
| reka fakta bila tak tau | naikkan berat `antimerapu` |
| lupa siapa pembuat dia | naikkan berat `identity` |

---

## Had yang perlu kau tau awal

9,122 contoh cukup untuk ajar **perangai** — identiti, sifat batu, mode effort, gaya
bahasa. Ia **tidak** cukup untuk ajar kepandaian; itu datang dari model asas.

Jadi kalau Volsline jawab dengan gaya betul tapi isinya cetek, penyelesaiannya bukan
tambah epoch atau tambah contoh sintetik. Penyelesaiannya tukar model asas yang lebih
besar atau lebih baik.
