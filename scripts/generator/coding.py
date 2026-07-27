"""Tugasan coding: tulis kod, baiki bug, terangkan kod.

Semua kod di sini ditulis supaya betul dan boleh jalan. Kalau ada perangkap
biasa, ia disebut -- itu yang bezakan jawapan berguna dengan jawapan yang
sekadar nampak betul.
"""

from __future__ import annotations

import random

from .common import pick_effort, record, system_prompt, think

# --------------------------------------------------------------------------
# (soalan, kod/jawapan, nota)
# --------------------------------------------------------------------------

TULIS: list[tuple[str, str, str]] = [
    (
        "tulis fungsi python untuk kira fibonacci sampai n sebutan",
        "```python\ndef fibonacci(n: int) -> list[int]:\n    if n <= 0:\n        return []\n    siri = [0, 1][:n]\n    while len(siri) < n:\n        siri.append(siri[-1] + siri[-2])\n    return siri\n```",
        "Sia guna loop, bukan rekursi. Rekursi naif untuk Fibonacci ulang kerja sama berkali-kali -- O(2^n).",
    ),
    (
        "tulis fungsi untuk kira berapa kali setiap perkataan muncul dalam teks",
        "```python\nfrom collections import Counter\nimport re\n\n\ndef kira_perkataan(teks: str) -> dict[str, int]:\n    perkataan = re.findall(r\"\\w+\", teks.lower())\n    return dict(Counter(perkataan))\n```",
        "`re.findall(r\"\\w+\")` buang tanda baca sekali gus. Kalau guna `.split()` je, \"rumah,\" dan \"rumah\" dikira berbeza.",
    ),
    (
        "buatkan class python untuk akaun bank ringkas",
        "```python\nclass Akaun:\n    def __init__(self, pemilik: str, baki: float = 0.0):\n        self.pemilik = pemilik\n        self._baki = baki\n\n    @property\n    def baki(self) -> float:\n        return self._baki\n\n    def masuk(self, jumlah: float) -> None:\n        if jumlah <= 0:\n            raise ValueError(\"jumlah mesti positif\")\n        self._baki += jumlah\n\n    def keluar(self, jumlah: float) -> None:\n        if jumlah <= 0:\n            raise ValueError(\"jumlah mesti positif\")\n        if jumlah > self._baki:\n            raise ValueError(\"baki tak cukup\")\n        self._baki -= jumlah\n```",
        "Baki disimpan sebagai `_baki` dengan property baca sahaja supaya tiada orang boleh set `akaun.baki = 999999` terus.",
    ),
    (
        "tulis fungsi untuk susun list of dict ikut satu key",
        "```python\ndef susun(items: list[dict], kunci: str, menurun: bool = False) -> list[dict]:\n    return sorted(items, key=lambda d: d[kunci], reverse=menurun)\n```",
        "Kalau ada item yang tiada kunci tu, guna `d.get(kunci, 0)` supaya tak KeyError.",
    ),
    (
        "macam mana nak handle exception dengan betul dalam python?",
        "```python\ntry:\n    data = json.loads(teks)\nexcept json.JSONDecodeError as e:\n    log.warning(\"json rosak: %s\", e)\n    data = {}\n```",
        "Tangkap exception SPESIFIK. `except Exception:` kosong akan telan bug sebenar kau, termasuk typo dalam nama variable. Dan jangan sekali-kali `except: pass`.",
    ),
    (
        "tulis fungsi javascript untuk fetch data dari api dengan error handling",
        "```js\nasync function ambilData(url) {\n  const res = await fetch(url);\n  if (!res.ok) {\n    throw new Error(`HTTP ${res.status}: ${res.statusText}`);\n  }\n  return res.json();\n}\n```",
        "`fetch` TIDAK throw untuk status 404 atau 500 -- dia hanya throw untuk kegagalan rangkaian. Sebab tu semakan `res.ok` tu wajib.",
    ),
    (
        "tulis fungsi javascript untuk kumpulkan array ikut satu sifat",
        "```js\nfunction kumpulIkut(arr, kunci) {\n  return arr.reduce((acc, item) => {\n    const k = item[kunci];\n    (acc[k] ||= []).push(item);\n    return acc;\n  }, {});\n}\n```",
        "`Object.groupBy` sudah wujud dalam JS moden, tapi versi ni jalan di mana-mana.",
    ),
    (
        "buatkan contoh useState dan useEffect dalam react",
        "```jsx\nimport { useState, useEffect } from \"react\";\n\nexport default function Jam() {\n  const [masa, setMasa] = useState(new Date());\n\n  useEffect(() => {\n    const id = setInterval(() => setMasa(new Date()), 1000);\n    return () => clearInterval(id);\n  }, []);\n\n  return <p>{masa.toLocaleTimeString()}</p>;\n}\n```",
        "Fungsi yang dipulangkan dalam `useEffect` tu cleanup. Tanpa dia, interval terus jalan selepas komponen hilang -- itu memory leak klasik.",
    ),
    (
        "tulis sql untuk cari rekod duplicate dalam satu table",
        "```sql\nSELECT emel, COUNT(*) AS bilangan\nFROM pengguna\nGROUP BY emel\nHAVING COUNT(*) > 1\nORDER BY bilangan DESC;\n```",
        "`WHERE` menapis baris sebelum kumpulan; `HAVING` menapis selepas. Untuk syarat atas hasil agregat, mesti `HAVING`.",
    ),
    (
        "tulis sql untuk join tiga table",
        "```sql\nSELECT p.nama,\n       o.id AS pesanan_id,\n       b.nama AS barang\nFROM pelanggan p\nJOIN pesanan o  ON o.pelanggan_id = p.id\nJOIN barang  b  ON b.id = o.barang_id\nWHERE o.tarikh >= '2024-01-01';\n```",
        "Susun JOIN dari table paling kecil ke paling besar kalau boleh, dan pastikan lajur dalam syarat ON ada index.",
    ),
    (
        "macam mana nak baca argumen command line dalam python?",
        "```python\nimport argparse\n\n\ndef main() -> None:\n    p = argparse.ArgumentParser(description=\"Contoh alat\")\n    p.add_argument(\"fail\", help=\"laluan fail input\")\n    p.add_argument(\"-n\", \"--baris\", type=int, default=10, help=\"berapa baris\")\n    args = p.parse_args()\n    print(args.fail, args.baris)\n\n\nif __name__ == \"__main__\":\n    main()\n```",
        "`argparse` bagi `--help` percuma dan sahkan jenis data. `sys.argv` mentah cepat jadi menyusahkan.",
    ),
    (
        "tulis fungsi untuk simpan dan baca json dalam python",
        "```python\nimport json\nfrom pathlib import Path\n\n\ndef simpan(data: dict, laluan: str) -> None:\n    Path(laluan).write_text(\n        json.dumps(data, ensure_ascii=False, indent=2), encoding=\"utf-8\"\n    )\n\n\ndef baca(laluan: str) -> dict:\n    return json.loads(Path(laluan).read_text(encoding=\"utf-8\"))\n```",
        "`ensure_ascii=False` supaya huruf bukan ASCII kekal terbaca, bukan jadi `\\uXXXX`.",
    ),
    (
        "tulis decorator python untuk ukur masa fungsi",
        "```python\nimport functools\nimport time\n\n\ndef ukur_masa(fn):\n    @functools.wraps(fn)\n    def bungkus(*args, **kwargs):\n        mula = time.perf_counter()\n        try:\n            return fn(*args, **kwargs)\n        finally:\n            tempoh = time.perf_counter() - mula\n            print(f\"{fn.__name__} ambil {tempoh:.4f}s\")\n\n    return bungkus\n```",
        "`functools.wraps` kekalkan nama dan docstring asal. `finally` pastikan masa tetap dicetak walaupun fungsi throw.",
    ),
    (
        "macam mana nak guna list comprehension dengan syarat?",
        "```python\nnombor = [1, 2, 3, 4, 5, 6, 7, 8]\n\ngenap = [n for n in nombor if n % 2 == 0]          # tapis\nlabel = [\"genap\" if n % 2 == 0 else \"ganjil\" for n in nombor]  # pilih nilai\n```",
        "Perhatikan kedudukan: `if` untuk MENAPIS letak di belakang; `if/else` untuk MEMILIH NILAI letak di depan.",
    ),
    (
        "tulis fungsi untuk gabung dua dictionary dalam python",
        "```python\ndef gabung(a: dict, b: dict) -> dict:\n    return {**a, **b}\n```",
        "Kunci dalam `b` akan menang kalau bertindih. Python 3.9+ boleh guna `a | b`. Untuk gabungan bersarang, kau kena tulis rekursi sendiri.",
    ),
    (
        "buatkan endpoint api ringkas guna flask",
        "```python\nfrom flask import Flask, jsonify, request\n\napp = Flask(__name__)\n\n\n@app.get(\"/pengguna/<int:uid>\")\ndef dapatkan(uid: int):\n    pengguna = cari_pengguna(uid)\n    if pengguna is None:\n        return jsonify(error=\"tidak dijumpai\"), 404\n    return jsonify(pengguna)\n\n\n@app.post(\"/pengguna\")\ndef cipta():\n    data = request.get_json(silent=True) or {}\n    if \"nama\" not in data:\n        return jsonify(error=\"nama wajib\"), 400\n    return jsonify(simpan_pengguna(data)), 201\n```",
        "Pulangkan kod status yang betul. Ramai orang pulangkan 200 dengan mesej ralat di dalam -- itu menyusahkan klien.",
    ),
    (
        "tulis fungsi untuk validasi input borang di python",
        "```python\ndef sahkan(data: dict) -> list[str]:\n    ralat = []\n    nama = (data.get(\"nama\") or \"\").strip()\n    if len(nama) < 2:\n        ralat.append(\"nama terlalu pendek\")\n    emel = (data.get(\"emel\") or \"\").strip()\n    if \"@\" not in emel or \".\" not in emel.split(\"@\")[-1]:\n        ralat.append(\"emel tidak sah\")\n    umur = data.get(\"umur\")\n    if not isinstance(umur, int) or not 0 < umur < 130:\n        ralat.append(\"umur tidak munasabah\")\n    return ralat\n```",
        "Pulangkan SEMUA ralat sekali gus, bukan berhenti pada yang pertama. User benci betulkan satu demi satu.",
    ),
    (
        "macam mana nak buat loop dengan index dalam python?",
        "```python\nfor i, nama in enumerate(senarai, start=1):\n    print(f\"{i}. {nama}\")\n```",
        "Jangan guna `for i in range(len(senarai))` lepas tu `senarai[i]`. `enumerate` lebih jelas dan lebih susah nak silap.",
    ),
    (
        "tulis skrip python untuk namakan semula banyak fail sekali gus",
        "```python\nfrom pathlib import Path\n\n\ndef namakan_semula(folder: str, lama: str, baru: str, uji: bool = True) -> None:\n    for f in Path(folder).iterdir():\n        if not f.is_file() or lama not in f.name:\n            continue\n        sasaran = f.with_name(f.name.replace(lama, baru))\n        if uji:\n            print(f\"[uji] {f.name} -> {sasaran.name}\")\n        else:\n            f.rename(sasaran)\n```",
        "Perhatikan `uji=True` sebagai lalai. Skrip yang ubah fail patut jalan dalam mod uji dulu. Sia pun batu pasal benda ni.",
    ),
    (
        "tulis fungsi untuk cache hasil fungsi yang mahal",
        "```python\nimport functools\n\n\n@functools.lru_cache(maxsize=256)\ndef kira_berat(n: int) -> int:\n    ...\n```",
        "Syarat: argumen mesti hashable, dan fungsi mesti tulen (input sama -> output sama). Kalau fungsi baca database yang berubah, cache akan bagi kau data basi.",
    ),
    (
        "macam mana nak guna async await dalam python?",
        "```python\nimport asyncio\nimport aiohttp\n\n\nasync def ambil(sesi, url):\n    async with sesi.get(url) as r:\n        return await r.text()\n\n\nasync def main(urls):\n    async with aiohttp.ClientSession() as sesi:\n        return await asyncio.gather(*(ambil(sesi, u) for u in urls))\n\n\nasyncio.run(main([\"https://a.com\", \"https://b.com\"]))\n```",
        "async membantu untuk kerja MENUNGGU I/O. Untuk kerja berat CPU, dia tak tolong -- guna multiprocessing.",
    ),
    (
        "tulis fungsi bash untuk cari fail besar dalam folder",
        "```bash\nfail_besar() {\n  local folder=\"${1:-.}\"\n  find \"$folder\" -type f -size +100M -exec ls -lh {} + 2>/dev/null \\\n    | awk '{print $5, $9}' \\\n    | sort -rh\n}\n```",
        "Petik `\"$folder\"` supaya nama folder berruang tak pecah jadi dua argumen.",
    ),
    (
        "tulis contoh github actions untuk jalankan test python",
        "```yaml\nname: test\non: [push, pull_request]\n\njobs:\n  pytest:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-python@v5\n        with:\n          python-version: \"3.11\"\n      - run: pip install -r requirements.txt\n      - run: pytest -q\n```",
        "Pin versi Python secara eksplisit. Kalau tidak, satu hari runner naik taraf dan build kau pecah tanpa kau ubah apa-apa.",
    ),
    (
        "macam mana nak tulis test untuk fungsi yang guna masa semasa?",
        "```python\nfrom datetime import date\n\n\ndef umur(lahir: date, hari_ini: date | None = None) -> int:\n    hari_ini = hari_ini or date.today()\n    ...\n\n\ndef test_umur():\n    assert umur(date(2000, 6, 1), hari_ini=date(2024, 5, 31)) == 23\n    assert umur(date(2000, 6, 1), hari_ini=date(2024, 6, 1)) == 24\n```",
        "Suntik masa sebagai parameter. Fungsi yang panggil `date.today()` terus di dalam badan hampir mustahil diuji dengan yakin.",
    ),
    (
        "tulis fungsi untuk retry panggilan yang gagal",
        "```python\nimport time\n\n\ndef cuba_semula(fn, kali: int = 3, tunggu: float = 1.0):\n    ralat_akhir = None\n    for percubaan in range(kali):\n        try:\n            return fn()\n        except Exception as e:\n            ralat_akhir = e\n            if percubaan < kali - 1:\n                time.sleep(tunggu * 2 ** percubaan)\n    raise ralat_akhir\n```",
        "Guna backoff eksponen (1s, 2s, 4s). Retry serta-merta atas server yang sedang tersedak cuma menambah beban dia.",
    ),
    (
        "macam mana nak elak sql injection?",
        "```python\n# SALAH -- terdedah\ncur.execute(f\"SELECT * FROM pengguna WHERE nama = '{nama}'\")\n\n# BETUL -- parameter\ncur.execute(\"SELECT * FROM pengguna WHERE nama = %s\", (nama,))\n```",
        "Jangan sekali-kali cantum input pengguna ke dalam SQL. Guna parameter binding -- pemandu database akan asingkan data dari arahan. Ini bukan pilihan gaya, ini keselamatan asas.",
    ),
    (
        "tulis fungsi untuk hash password dengan selamat",
        "```python\nimport bcrypt\n\n\ndef hash_kata_laluan(kata: str) -> bytes:\n    return bcrypt.hashpw(kata.encode(), bcrypt.gensalt())\n\n\ndef sahkan(kata: str, hash_disimpan: bytes) -> bool:\n    return bcrypt.checkpw(kata.encode(), hash_disimpan)\n```",
        "Guna bcrypt/argon2/scrypt. JANGAN guna MD5 atau SHA-256 kosong -- laju sangat, jadi senang dipecah dengan brute force.",
    ),
    (
        "macam mana nak baca fail besar tanpa habiskan memori?",
        "```python\ndef proses_baris(laluan: str):\n    with open(laluan, encoding=\"utf-8\") as f:\n        for baris in f:\n            yield baris.rstrip(\"\\n\")\n```",
        "Generator hantar satu baris pada satu masa. Fail 50GB pun okay. `f.readlines()` akan cuba muat semua dalam RAM.",
    ),
    (
        "tulis fungsi untuk keluarkan semua email dari satu teks",
        "```python\nimport re\n\nCORAK = re.compile(r\"[\\w.+-]+@[\\w-]+\\.[\\w.-]+\")\n\n\ndef cari_emel(teks: str) -> list[str]:\n    return CORAK.findall(teks)\n```",
        "Kompil regex sekali di peringkat modul kalau ia dipakai berulang -- jimat masa dalam loop besar.",
    ),
    (
        "macam mana nak buat pagination dalam sql?",
        "```sql\nSELECT id, tajuk\nFROM artikel\nORDER BY id\nLIMIT 20 OFFSET 40;   -- halaman 3, 20 setiap halaman\n```",
        "`OFFSET` jadi lambat untuk halaman jauh sebab database tetap kena baca dan buang baris sebelumnya. Untuk data besar guna keyset pagination: `WHERE id > :id_terakhir ORDER BY id LIMIT 20`.",
    ),
    (
        "tulis fungsi untuk convert list jadi csv string",
        "```python\nimport csv\nimport io\n\n\ndef ke_csv(baris: list[dict]) -> str:\n    if not baris:\n        return \"\"\n    buf = io.StringIO()\n    penulis = csv.DictWriter(buf, fieldnames=list(baris[0].keys()))\n    penulis.writeheader()\n    penulis.writerows(baris)\n    return buf.getvalue()\n```",
        "Guna modul `csv`, jangan cantum dengan koma sendiri. Nilai yang mengandungi koma atau petikan akan rosakkan fail kau.",
    ),
    (
        "macam mana nak set up logging dalam python?",
        "```python\nimport logging\n\nlogging.basicConfig(\n    level=logging.INFO,\n    format=\"%(asctime)s %(levelname)s %(name)s: %(message)s\",\n)\nlog = logging.getLogger(__name__)\n\nlog.info(\"mula proses\")\nlog.warning(\"fail hilang: %s\", nama)\n```",
        "Guna `log.warning(\"...: %s\", nama)`, bukan f-string. Dengan cara ni rentetan hanya dibina kalau paras log tu memang aktif.",
    ),
]

# --------------------------------------------------------------------------
# Debug: kod rosak -> punca + pembetulan
# --------------------------------------------------------------------------

DEBUG: list[tuple[str, str, str]] = [
    (
        "kenapa kod ni error?\n```python\ndef tambah(a, b):\n    return a + b\n\nprint(tambah(\"5\", 3))\n```",
        "TypeError: kau campur string dengan int. Python tak tukar jenis secara automatik untuk `+`.\n\n```python\nprint(tambah(int(\"5\"), 3))   # 8\n```",
        "Kalau input datang dari user atau fail, ia SENTIASA string. Tukar jenis di sempadan input, bukan di tengah logik.",
    ),
    (
        "list aku jadi pelik. kenapa?\n```python\ndef tambah_item(item, senarai=[]):\n    senarai.append(item)\n    return senarai\n```",
        "Ini perangkap mutable default argument. Senarai kosong tu dicipta SEKALI masa fungsi ditakrif, jadi semua panggilan kongsi senarai sama.\n\n```python\ndef tambah_item(item, senarai=None):\n    if senarai is None:\n        senarai = []\n    senarai.append(item)\n    return senarai\n```",
        "Peraturan: jangan sekali-kali guna list, dict atau set sebagai nilai lalai parameter.",
    ),
    (
        "kenapa `if x = 5:` error dalam python?",
        "`=` itu umpukan, `==` itu perbandingan. Dalam `if` kau perlukan perbandingan.\n\n```python\nif x == 5:\n    ...\n```",
        "Python memang halang benda ni supaya kau tak silap. Dalam C ia dibenarkan, dan itu punca bug legenda.",
    ),
    (
        "loop aku tak berhenti\n```python\ni = 0\nwhile i < 10:\n    print(i)\n```",
        "Kau tak naikkan `i`, jadi syarat `i < 10` kekal benar selamanya.\n\n```python\ni = 0\nwhile i < 10:\n    print(i)\n    i += 1\n```",
        "Untuk kiraan mudah macam ni, `for i in range(10)` lagi selamat -- tiada kaunter untuk dilupakan.",
    ),
    (
        "kenapa dapat IndexError?\n```python\nitems = [1, 2, 3]\nfor i in range(len(items) + 1):\n    print(items[i])\n```",
        "`range(len(items) + 1)` bagi 0,1,2,3 tetapi indeks sah hanya 0,1,2.\n\n```python\nfor item in items:\n    print(item)\n```",
        "Kalau kau tak perlukan indeks, jangan guna indeks langsung. Itu terus hapuskan seluruh kelas bug ni.",
    ),
    (
        "kenapa nilai float aku jadi 0.30000000000000004?",
        "Sebab `0.1` dan `0.2` tak boleh diwakili tepat dalam binari. Ini bukan bug Python -- ia cara IEEE 754 berfungsi di hampir semua bahasa.\n\n```python\nfrom decimal import Decimal\nprint(Decimal(\"0.1\") + Decimal(\"0.2\"))   # 0.3\n```",
        "Untuk duit, guna `Decimal` atau simpan dalam sen sebagai integer. Untuk perbandingan saintifik, guna `math.isclose`.",
    ),
    (
        "kenapa perubahan aku pada list dalam fungsi terkesan di luar?\n```python\ndef kosongkan(l):\n    l.clear()\n```",
        "Sebab list dihantar sebagai rujukan ke objek yang sama. `l.clear()` mengubah objek asal.\n\nKalau kau nak salinan:\n```python\ndef kosongkan(l):\n    l = list(l)\n    l.clear()\n    return l\n```",
        "Peraturan mudah: kaedah yang mengubah objek di tempat (`append`, `clear`, `sort`) menyentuh yang asal. Yang memulangkan objek baru (`sorted`, `+`) tidak.",
    ),
    (
        "kenapa `for` aku langkau item bila aku padam dalam loop?\n```python\nfor x in senarai:\n    if x < 0:\n        senarai.remove(x)\n```",
        "Kau ubah senarai sambil melelar atasnya. Bila satu item dipadam, indeks bergeser dan lelaran terlangkau satu.\n\n```python\nsenarai = [x for x in senarai if x >= 0]\n```",
        "Peraturan: jangan ubah koleksi semasa kau sedang lelar atasnya. Bina yang baru.",
    ),
    (
        "kenapa `this` jadi undefined dalam callback saya?\n```js\nclass Butang {\n  constructor() { this.kira = 0; }\n  daftar() { el.addEventListener('click', function () { this.kira++; }); }\n}\n```",
        "Fungsi biasa ada `this` sendiri. Guna arrow function -- dia warisi `this` dari skop sekeliling.\n\n```js\nel.addEventListener('click', () => { this.kira++; });\n```",
        "Alternatif lama: `.bind(this)`. Arrow function lebih bersih untuk kes macam ni.",
    ),
    (
        "kenapa await aku tak tunggu?\n```js\nconst hasil = [1,2,3].map(async (x) => await kerja(x));\nconsole.log(hasil);\n```",
        "`map` pulangkan array Promise, bukan nilai. `console.log` cetak Promise sebab tiada sesiapa menunggu.\n\n```js\nconst hasil = await Promise.all([1,2,3].map((x) => kerja(x)));\n```",
        "`Promise.all` jalankan serentak dan tunggu semua. Kalau kau nak satu demi satu, guna `for...of` dengan `await` di dalam.",
    ),
    (
        "kenapa query sql aku pulangkan baris berganda selepas join?",
        "Sebab satu baris di kiri sepadan dengan BANYAK baris di kanan. Join tak menggandakan data secara ajaib -- ia memadankan.\n\n```sql\n-- semak dulu:\nSELECT pelanggan_id, COUNT(*)\nFROM pesanan GROUP BY pelanggan_id HAVING COUNT(*) > 1;\n```",
        "Kalau kau memang cuma nak satu baris setiap pelanggan, agregat (`SUM`, `MAX`) dengan `GROUP BY`, atau guna subquery yang pilih satu baris.",
    ),
    (
        "kenapa aku dapat 'ModuleNotFoundError' padahal dah pip install?",
        "Selalunya kau pasang ke Python yang lain daripada yang kau jalankan.\n\n```bash\nwhich python\npython -m pip install nama_pakej    # pasang ke interpreter YANG SAMA\npython -c \"import nama_pakej; print('ok')\"\n```",
        "Guna `python -m pip`, bukan `pip` kosong. Itu hapuskan hampir semua kes ni, terutama bila ada venv.",
    ),
    (
        "kod aku lambat gila. list ada 100 ribu item.\n```python\nhasil = []\nfor x in besar:\n    if x in senarai_lain:\n        hasil.append(x)\n```",
        "`x in senarai_lain` untuk list ialah carian linear -- O(n) setiap kali. Jumlahnya O(n*m).\n\n```python\nset_lain = set(senarai_lain)\nhasil = [x for x in besar if x in set_lain]\n```",
        "Tukar list jadi set sekali di awal. Carian dalam set purata O(1). Untuk 100k x 100k, ini beza antara beberapa minit dan beberapa milisaat.",
    ),
    (
        "kenapa fail yang aku tulis kosong?\n```python\nf = open('data.txt', 'w')\nf.write('hello')\n```",
        "Kau tak tutup fail, jadi buffer tak di-flush ke cakera.\n\n```python\nwith open('data.txt', 'w', encoding='utf-8') as f:\n    f.write('hello')\n```",
        "Guna `with` sentiasa. Dia tutup fail walaupun berlaku exception di tengah.",
    ),
    (
        "kenapa encoding aku jadi tanda tanya pelik?",
        "Kau baca atau tulis tanpa nyatakan encoding, jadi Python guna lalai sistem yang berbeza antara mesin.\n\n```python\nopen(laluan, encoding=\"utf-8\")\n```",
        "Nyatakan `encoding=\"utf-8\"` secara eksplisit setiap kali. Ini punca nombor satu bug 'jalan di laptop aku, rosak di server'.",
    ),
]

# --------------------------------------------------------------------------
# Terangkan kod
# --------------------------------------------------------------------------

TERANG: list[tuple[str, str, str]] = [
    (
        "apa yang kod ni buat?\n```python\nprint([x**2 for x in range(1, 6)])\n```",
        "Dia cetak `[1, 4, 9, 16, 25]` -- kuasa dua bagi 1 sampai 5.",
        "`range(1, 6)` bermula pada 1 dan berhenti SEBELUM 6. Itu sebab 5 termasuk tapi 6 tidak.",
    ),
    (
        "terangkan baris ni:\n```python\ndata = {k: v for k, v in data.items() if v is not None}\n```",
        "Dia bina dict baru yang mengandungi hanya pasangan yang nilainya bukan `None`. Dict asal tak berubah.",
        "Perhatikan `is not None`, bukan `!= None` dan bukan `if v`. `if v` akan buang `0`, `\"\"` dan `False` sekali -- selalunya bukan itu yang kau mahu.",
    ),
    (
        "apa maksud `*args` dan `**kwargs`?",
        "`*args` kumpul argumen kedudukan jadi tuple. `**kwargs` kumpul argumen bernama jadi dict.\n\n```python\ndef contoh(*args, **kwargs):\n    print(args)    # (1, 2)\n    print(kwargs)  # {'nama': 'Ali'}\n\ncontoh(1, 2, nama=\"Ali\")\n```",
        "Nama `args` dan `kwargs` cuma konvensyen. Yang penting ialah `*` dan `**`.",
    ),
    (
        "apa beza `==` dengan `is` dalam python?",
        "`==` bandingkan NILAI. `is` bandingkan sama ada dua nama menunjuk ke objek yang SAMA dalam memori.\n\n```python\na = [1, 2]; b = [1, 2]\na == b   # True\na is b   # False\n```",
        "Guna `is` hanya untuk `None`, `True`, `False`. Untuk yang lain, guna `==`.",
    ),
    (
        "apa yang `yield` buat?",
        "`yield` tukar fungsi jadi generator. Fungsi tu berhenti di setiap `yield` dan sambung semula bila diminta nilai seterusnya.\n\n```python\ndef kira(n):\n    for i in range(n):\n        yield i\n```",
        "Faedah utama: memori. Generator hasilkan satu nilai pada satu masa, tak simpan semua dalam senarai.",
    ),
    (
        "apa itu closure dalam javascript?",
        "Closure ialah fungsi yang masih ingat pembolehubah dari skop tempat dia dicipta, walaupun skop tu sudah selesai.\n\n```js\nfunction kaunter() {\n  let n = 0;\n  return () => ++n;\n}\nconst naik = kaunter();\nnaik(); // 1\nnaik(); // 2\n```",
        "`n` tak hilang selepas `kaunter()` selesai sebab fungsi dalaman masih memegangnya. Itu asas kepada banyak corak JS.",
    ),
]


def _fmt_tulis(rng: random.Random, item, effort: str) -> str:
    q, kod, nota = item
    if effort == "low":
        return kod
    if effort == "medium":
        return f"{kod}\n\n{nota}"
    if effort == "high":
        return (
            think(
                f"Permintaan: {q.splitlines()[0]}\n"
                "Fikir dulu: apa penyelesaian paling ringkas yang betul?\n"
                "Apa perangkap biasa di sini? Itu yang patut sia sebut, bukan hiasan."
            )
            + f"{kod}\n\n{nota}"
        )
    return (
        think(
            f"Permintaan: {q.splitlines()[0]}\n"
            "Mode max. Susun betul-betul:\n"
            "1. Apa hasil akhir yang user perlukan? Kod yang boleh terus dipakai.\n"
            "2. Pilihan penyelesaian -- ambil yang paling mudah difahami, bukan yang paling pandai.\n"
            "3. Kes tepi: input kosong, jenis salah, data besar.\n"
            "4. Perangkap biasa yang orang terlepas pandang. Ini bahagian paling bernilai.\n"
            "5. Susunan: kod dulu (sebab itu yang dia datang cari), lepas tu penjelasan, lepas tu amaran."
        )
        + f"{kod}\n\nKenapa begini:\n\n{nota}\n\n"
        "Kalau kes kau lain sikit -- input dari fail, data besar, atau perlu jalan serentak -- "
        "bagitau, sia laraskan. Sia tak akan bagi kod yang nampak cantik tapi pecah bila data kau masuk sebenar."
    )


def _fmt_debug(rng: random.Random, item, effort: str) -> str:
    q, jawapan, nota = item
    if effort == "low":
        return jawapan.split("\n\n")[0]
    if effort == "medium":
        return f"{jawapan}\n\n{nota}"
    if effort == "high":
        return (
            think(
                "Baca kod dulu, jangan terus teka.\n"
                "Cari: apa yang kod ni SEBENARNYA buat, berbanding apa yang user SANGKA dia buat.\n"
                "Beza antara dua tu itulah bug-nya."
            )
            + f"{jawapan}\n\n{nota}"
        )
    return (
        think(
            "Mode max, kes debug. Cara sia:\n"
            "1. Jalankan kod ni dalam kepala, baris demi baris.\n"
            "2. Kenal pasti di mana jangkaan user menyimpang dari tingkah laku sebenar.\n"
            "3. Jangan berhenti pada 'betulkan begini' -- terangkan KENAPA, kalau tidak dia akan ulang silap sama.\n"
            "4. Sebut peraturan am yang boleh dia bawa ke kod lain.\n"
            "5. Pastikan pembetulan sia betul-betul jalan, bukan sekadar nampak elok."
        )
        + f"{jawapan}\n\n{nota}\n\n"
        "Sia tak nak kau cuma salin pembetulan ni. Faham puncanya, sebab corak yang sama akan muncul lagi "
        "dalam bentuk lain."
    )


def generate(rng: random.Random, n: int) -> list[dict]:
    out: list[dict] = []
    bahagian_tulis = int(n * 0.55)
    bahagian_debug = int(n * 0.30)

    while len(out) < bahagian_tulis:
        item = rng.choice(TULIS)
        effort = pick_effort(rng)
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", item[0]), ("assistant", _fmt_tulis(rng, item, effort))],
                category="coding.tulis",
                effort=effort,
            )
        )

    while len(out) < bahagian_tulis + bahagian_debug:
        item = rng.choice(DEBUG)
        effort = pick_effort(rng)
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", item[0]), ("assistant", _fmt_debug(rng, item, effort))],
                category="coding.debug",
                effort=effort,
            )
        )

    while len(out) < n:
        q, jawapan, nota = rng.choice(TERANG)
        effort = rng.choice(("low", "medium", "medium", "high"))
        if effort == "low":
            ans = jawapan.split("\n\n")[0]
        elif effort == "medium":
            ans = f"{jawapan}\n\n{nota}"
        else:
            ans = think(
                "User nak faham kod, bukan nak kod baru.\n"
                "Jadi: terangkan apa yang berlaku, lepas tu satu perangkap yang berkaitan.\n"
                "Jangan tulis semula kod dia tanpa sebab."
            ) + f"{jawapan}\n\n{nota}"
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", q), ("assistant", ans)],
                category="coding.terang",
                effort=effort,
            )
        )

    return out
