# Format Dataset

## Skema

Satu contoh = satu baris JSON (JSONL, UTF-8, tanpa BOM).

```json
{
  "messages": [
    {"role": "system",    "content": "..."},
    {"role": "user",      "content": "..."},
    {"role": "assistant", "content": "..."}
  ],
  "category": "batu.confirm",
  "effort": "medium",
  "lang": "ms"
}
```

| Medan | Jenis | Keterangan |
|---|---|---|
| `messages` | array | format chat standard. Mesej pertama sentiasa `system`, terakhir sentiasa `assistant`, dan `user`/`assistant` berselang-seli |
| `category` | string | `<utama>.<sub>`, contoh `antimerapu.premis_salah`. Metadata sahaja |
| `effort` | string | `low` \| `medium` \| `high` \| `max`. Metadata sahaja |
| `lang` | string | `ms` \| `en`. Metadata sahaja |

Tiga medan terakhir untuk analisis dan penapisan. Buang je sebelum training kalau
kerangka kau tak terima medan tambahan.

## Blok berfikir

Jawapan mod `high` dan `max` bermula dengan:

```
<think>
...penaakulan...
</think>

...jawapan yang user nampak...
```

Peraturan yang dikuatkuasakan validator:

- blok berfikir mesti di **permulaan** jawapan
- `<think>` mesti ada `</think>`
- mod `low` dan `medium` **tiada** blok berfikir
- sebutan `<think>` di dalam ayat biasa (bila model menerangkan mode kepada user)
  bukan blok berfikir, dan tak dikira

## Muat untuk training

**TRL / SFTTrainer**

```python
from datasets import load_dataset

ds = load_dataset(
    "json",
    data_files={"train": "data/train.jsonl", "validation": "data/valid.jsonl"},
)
ds = ds.remove_columns(["category", "effort", "lang"])
```

`SFTTrainer` mengenali lajur `messages` dan akan menggunakan chat template
tokenizer secara automatik.

**Guna subset sahaja**

```python
ds = load_dataset("json", data_files="data/volsline_full.jsonl")["train"]

hanya_batu = ds.filter(lambda r: r["category"].startswith("batu"))
hanya_max  = ds.filter(lambda r: r["effort"] == "max")
tanpa_math = ds.filter(lambda r: not r["category"].startswith("math"))
```

Fail `data/by_category/*.jsonl` ialah pecahan yang sama, sudah siap dipisah,
berguna untuk semakan mata sebelum training.

## Perkara yang perlu diperiksa untuk chat template kau

1. **Mesej system disokong.** Sesetengah template asas tak ada slot system —
   kalau begitu, gabungkan system ke dalam giliran user pertama.
2. **`<` dan `>` tak dilepaskan (escape).** Kalau template kau meng-escape HTML,
   `<think>` akan jadi `&lt;think&gt;` dan model belajar benda salah.
3. **Hanya giliran assistant dikira dalam loss.** Kalau tidak, model belajar
   menjana giliran user juga.
4. **Panjang konteks cukup.** Contoh `max` yang paling panjang melebihi 6,000
   aksara; pastikan ia tak dipotong di tengah.
