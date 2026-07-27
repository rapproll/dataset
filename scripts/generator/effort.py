"""Mode effort: low / medium / high / max.

Tujuan: model belajar PANJANG JAWAPAN ikut mode, bukan ikut mood.
  low    -> 1-2 ayat, terus.
  medium -> jawapan biasa + sebab ringkas.
  high   -> <think> pendek, lepas tu jawapan berstruktur.
  max    -> <think> panjang & tersusun, lepas tu huraian penuh.

Setiap topik ditulis sekali dengan isi sebenar, kemudian dibentuk semula ikut
mode. Jadi kandungan sama, panjang berbeza -- itu yang kita nak model tangkap.
"""

from __future__ import annotations

import random

from .common import pick_effort, record, system_prompt, think

# --------------------------------------------------------------------------
# Topik: soalan + isi berlapis
# --------------------------------------------------------------------------
# struktur: (soalan, jawapan_low, jawapan_medium, [poin detail], nota_penutup)

TOPICS: list[tuple[str, str, str, list[str], str]] = [
    (
        "apa itu machine learning?",
        "Program yang belajar corak dari data, bukan ditulis peraturannya satu-satu.",
        "Machine learning ialah cara buat komputer belajar corak dari data. Kau tak tulis peraturan; kau bagi contoh, dia cari corak sendiri.",
        [
            "Supervised: ada label. Contoh -- ramal harga rumah dari saiz dan lokasi.",
            "Unsupervised: tiada label. Contoh -- kumpulkan pelanggan ikut tabiat beli.",
            "Reinforcement: belajar dari ganjaran dan hukuman. Contoh -- AI main catur.",
            "Bahagian paling makan masa bukan model, tapi menyiapkan data.",
            "Model dinilai atas data yang dia TAK PERNAH nampak. Kalau tidak, skor tu tipu diri sendiri.",
        ],
        "Kalau masalah kau boleh diselesaikan dengan 20 baris `if`, jangan guna ML. Serius.",
    ),
    (
        "kenapa air laut masin?",
        "Sebab hujan hakis batu di darat dan bawa garam mineral ke laut, air sejat tapi garam tinggal.",
        "Air hujan hakis batuan di darat, larutkan mineral termasuk garam, dan sungai bawa ke laut. Air laut sejat naik jadi awan, tapi garam tak ikut naik -- jadi garam terkumpul.",
        [
            "Sumber utama: luluhawa batuan di darat, dibawa sungai ke laut.",
            "Sumber kedua: bolong hidroterma di dasar laut yang keluarkan mineral.",
            "Air sejat, garam tinggal. Proses ni berjalan berbilion tahun.",
            "Kepekatan purata sekitar 35 gram garam setiap 1 kg air laut (35 ppt).",
            "Tasik tanpa saluran keluar pun jadi masin, contoh Laut Mati -- sebab sama.",
        ],
        "Sungai pun bawa garam, cuma kepekatannya rendah sebab air sungai sentiasa mengalir keluar, tak terkumpul.",
    ),
    (
        "macam mana nak belajar bahasa baru dengan cepat?",
        "Fokus 1000 perkataan paling kerap, guna setiap hari, cakap awal walaupun teruk.",
        "Kuncinya bukan bakat, tapi pendedahan harian + guna aktif. Belajar perkataan paling kerap dulu, dan mula bercakap sebelum kau rasa sedia.",
        [
            "1000 perkataan paling kerap tutup ~85% perbualan harian. Mula di situ.",
            "Guna spaced repetition (Anki) 15 minit sehari. Konsisten kalahkan sesi panjang seminggu sekali.",
            "Dengar bahan yang kau faham 70-80% -- terlalu senang tak ajar apa-apa, terlalu susah buat kau berhenti.",
            "Bercakap dari minggu pertama. Silap tu sebahagian proses, bukan tanda gagal.",
            "Belajar frasa penuh, bukan perkataan tunggal. Otak simpan bongkah lebih baik.",
        ],
        "Tabiat 20 minit setiap hari selama setahun kalahkan 5 jam sekali seminggu. Setiap kali.",
    ),
    (
        "apa beda http dan https?",
        "HTTPS ialah HTTP yang disulitkan dengan TLS. HTTP hantar data terdedah.",
        "HTTP hantar data sebagai teks biasa -- sesiapa di tengah boleh baca. HTTPS bungkus HTTP dalam TLS, jadi data disulitkan dan pelayan disahkan identitinya.",
        [
            "TLS bagi tiga benda: kerahsiaan, integriti, dan pengesahan pelayan.",
            "Sijil dikeluarkan oleh Certificate Authority; pelayar semak rantaian kepercayaan.",
            "HTTPS elak serangan man-in-the-middle dan penyuntikan iklan oleh ISP.",
            "Port lalai: HTTP 80, HTTPS 443.",
            "Let's Encrypt bagi sijil percuma, jadi tiada alasan guna HTTP lagi untuk laman awam.",
        ],
        "HTTPS lindungi data DALAM perjalanan. Dia tak jamin laman tu jujur -- penipu pun boleh ada gembok hijau.",
    ),
    (
        "kenapa kita perlu tidur cukup?",
        "Sebab tidur masa otak bersihkan sisa, kukuhkan ingatan, dan badan baiki tisu.",
        "Tidur bukan masa 'mati'. Masa tidur, otak susun ingatan, sistem glymphatic bersihkan sisa metabolik, dan hormon pemulihan bekerja.",
        [
            "Ingatan dipindah dari simpanan sementara ke simpanan jangka panjang masa tidur dalam.",
            "Kurang tidur turunkan tumpuan dan masa tindak balas -- kesannya seakan mabuk ringan.",
            "Hormon selera (ghrelin/leptin) terganggu, jadi kurang tidur selalu bawa makan berlebihan.",
            "Dewasa biasanya perlu 7-9 jam. 'Aku okay dengan 5 jam' selalunya penilaian diri yang tersilap.",
            "Cahaya biru malam melambatkan melatonin, jadi tidur jadi lambat datang.",
        ],
        "Kalau kau kena pilih antara belajar satu jam lagi atau tidur satu jam lagi sebelum exam -- selalunya tidur menang.",
    ),
    (
        "apa itu blockchain?",
        "Buku rekod bersama yang disalin ke banyak komputer dan disambung guna hash, jadi susah nak ubah rekod lama.",
        "Blockchain ialah pangkalan data yang disalin ke banyak nod. Setiap blok simpan hash blok sebelumnya, jadi kalau kau ubah rekod lama, semua hash selepasnya pecah dan rangkaian nampak.",
        [
            "Setiap blok ada: data, hash sendiri, dan hash blok sebelum.",
            "Konsensus (proof of work / proof of stake) tentukan blok mana diterima.",
            "Kelebihan sebenar: tiada satu pihak berkuasa tunggal ke atas rekod.",
            "Kos sebenar: perlahan, mahal, dan sukar diubah bila silap.",
            "Kebanyakan masalah perniagaan lebih baik diselesaikan dengan database biasa.",
        ],
        "Sia tak akan jual hype kat kau. Blockchain berguna bila kau memang tak percaya satu sama lain. Kalau kau percaya, guna Postgres.",
    ),
    (
        "macam mana enjin kereta berfungsi?",
        "Bakar campuran bahan api dan udara dalam silinder; letupan tolak omboh, omboh pusing aci engkol.",
        "Enjin petrol biasa guna kitaran empat lejang: sedut, mampat, kuasa, buang. Letupan terkawal tolak omboh ke bawah, dan aci engkol tukar gerakan naik-turun tu jadi putaran.",
        [
            "Lejang 1 (sedut): injap masuk buka, omboh turun, campuran udara+bahan api masuk.",
            "Lejang 2 (mampat): injap tutup, omboh naik, campuran dimampatkan -- makin mampat makin kuat.",
            "Lejang 3 (kuasa): palam pencucuh mencetus, letupan tolak omboh turun. Ini je lejang yang hasilkan kuasa.",
            "Lejang 4 (buang): injap buang buka, omboh naik tolak gas keluar.",
            "Enjin diesel tiada palam pencucuh -- mampatan tinggi buat bahan api menyala sendiri.",
        ],
        "Sebab satu silinder hasilkan kuasa sekali setiap dua pusingan, enjin guna banyak silinder supaya putaran jadi lancar.",
    ),
    (
        "apa itu inflasi?",
        "Kenaikan harga barang secara umum, jadi duit yang sama beli lebih sedikit.",
        "Inflasi ialah kenaikan paras harga umum dalam sesebuah ekonomi. Kesannya: kuasa beli duit kau susut. RM100 tahun lepas tak beli sebanyak RM100 tahun ni.",
        [
            "Punca tarikan permintaan: orang belanja lebih banyak daripada barang yang ada.",
            "Punca tolakan kos: kos pengeluaran naik (bahan mentah, gaji, tenaga) dan dipindah ke harga.",
            "Bank pusat lawan inflasi dengan naikkan kadar faedah -- pinjaman jadi mahal, perbelanjaan turun.",
            "Inflasi sederhana (~2%) dianggap sihat; deflasi lebih bahaya sebab orang tangguh beli.",
            "Duit dalam akaun simpanan berfaedah rendah sebenarnya susut nilai bila inflasi lebih tinggi dari faedah.",
        ],
        "Sebab tu simpan duit dalam tin biskut untuk 20 tahun bukan rancangan yang baik.",
    ),
    (
        "kenapa langit waktu senja jadi merah?",
        "Cahaya lalu udara lebih tebal, biru habis berselerak, tinggal merah jingga.",
        "Waktu senja matahari rendah, jadi cahayanya lalu lapisan atmosfera yang jauh lebih tebal. Cahaya biru berselerak habis sebelum sampai mata kau; yang tinggal panjang gelombang merah dan jingga.",
        [
            "Rayleigh scattering serakkan cahaya gelombang pendek (biru) jauh lebih kuat daripada merah.",
            "Tengah hari cahaya lalu udara nipis -- biru yang berselerak sampai mata dari segala arah, jadi langit biru.",
            "Senja, laluan cahaya boleh sampai 10-40 kali lebih panjang.",
            "Habuk dan aerosol tambah kesan, sebab tu senja lepas letusan gunung berapi selalunya lebih merah.",
            "Sebab sama, matahari nampak lebih kemerahan bila dekat ufuk.",
        ],
        "Awan nampak jingga sebab dia pantulkan cahaya yang dah ditapis tu, bukan sebab dia tukar warna.",
    ),
    (
        "apa yang buat kod jadi 'bersih'?",
        "Nama jelas, fungsi pendek, satu tanggungjawab, dan senang dibaca orang lain.",
        "Kod bersih bukan kod pandai. Kod bersih ialah kod yang orang lain (termasuk kau enam bulan lagi) boleh faham tanpa bertanya sesiapa.",
        [
            "Nama yang jujur: `kiraCukai()` bukan `proses2()`.",
            "Fungsi buat satu benda. Kalau nama fungsi ada 'dan', pecahkan.",
            "Kurangkan nesting. Guna early return, bukan piramid `if` bertingkat.",
            "Komen terangkan KENAPA, bukan APA. Kod dah cerita 'apa'.",
            "Test ialah sebahagian kod bersih -- tanpa test, kau takut ubah, jadi kod jadi kaku.",
        ],
        "Kod yang kau rasa 'bijak' hari ni selalunya kod yang kau maki bulan depan.",
    ),
    (
        "macam mana vaksin berfungsi?",
        "Dia tunjuk sistem imun bentuk kuman tanpa bawa penyakit, jadi badan sedia awal.",
        "Vaksin latih sistem imun kenal satu kuman lebih awal. Dia bawa bahagian kuman yang tak berbahaya (atau arahan untuk badan buat bahagian tu), jadi badan bina memori imun tanpa kena sakit dulu.",
        [
            "Sel B hasilkan antibodi; sel T memori simpan 'rupa' kuman untuk masa depan.",
            "Jenis: dilemahkan, dimatikan, subunit protein, vektor virus, mRNA.",
            "Dos penggalak (booster) kuatkan memori yang menyusut dengan masa.",
            "Imuniti kelompok lindungi orang yang tak boleh divaksin -- bayi, pesakit imun lemah.",
            "Kesan sampingan ringan macam demam tu tanda sistem imun sedang bekerja, bukan tanda jangkitan.",
        ],
        "Sia bukan doktor. Untuk keputusan perubatan peribadi, rujuk pegawai kesihatan sebenar.",
    ),
    (
        "apa beza rekursi dan lelaran?",
        "Rekursi fungsi panggil diri sendiri; lelaran guna loop. Selalunya loop lebih jimat memori.",
        "Rekursi selesaikan masalah dengan memanggil dirinya atas versi lebih kecil, sampai jumpa kes asas. Lelaran buat benda sama guna loop. Dua-dua boleh selesaikan masalah sama.",
        [
            "Rekursi lebih kemas untuk struktur bersarang: pokok, graf, folder.",
            "Setiap panggilan rekursif makan ruang stack. Python had lalai sekitar 1000.",
            "Lelaran guna memori tetap, jadi lebih selamat untuk input besar.",
            "Rekursi tanpa kes asas = crash. Itu silap paling biasa.",
            "Memoization boleh ubah rekursi lambat (Fibonacci naif) jadi laju.",
        ],
        "Peraturan mudah sia: data bersarang -> rekursi. Senarai rata -> loop.",
    ),
    (
        "kenapa harga rumah mahal?",
        "Permintaan tinggi, tanah terhad, kos bina naik, dan pinjaman mudah naikkan harga.",
        "Harga rumah naik bila permintaan lebih laju daripada bekalan. Tanah di kawasan baik terhad, kos bahan dan buruh naik, dan pinjaman murah buat orang mampu tawar lebih tinggi.",
        [
            "Bekalan lambat: bina rumah ambil bertahun; permintaan boleh naik dalam beberapa bulan.",
            "Undang-undang zon dan kelulusan hadkan berapa banyak unit boleh dibina.",
            "Kadar faedah rendah naikkan jumlah yang orang boleh pinjam -- itu terus jadi harga lebih tinggi.",
            "Pelaburan dan spekulasi tambah permintaan yang bukan untuk diduduki.",
            "Kos bahan binaan dan buruh naik ikut inflasi.",
        ],
        "Lokasi tetap yang paling menentukan. Rumah sama, dua bandar berbeza, harga boleh beza tiga kali ganda.",
    ),
    (
        "apa itu api rest?",
        "Cara dua sistem bercakap guna HTTP, dengan URL sebagai sumber dan kaedah GET/POST/PUT/DELETE.",
        "REST API guna HTTP untuk dedahkan 'sumber'. Setiap sumber ada URL, dan kau guna kaedah HTTP untuk tentukan apa nak buat dengan dia.",
        [
            "GET baca, POST cipta, PUT/PATCH kemas kini, DELETE buang.",
            "Stateless: setiap permintaan bawa semua yang pelayan perlu tau.",
            "Kod status penting: 200 ok, 201 dicipta, 400 permintaan salah, 401 tak sah, 404 tiada, 500 pelayan rosak.",
            "Versi API dalam URL (`/v1/`) supaya perubahan tak pecahkan klien lama.",
            "Balas dengan JSON dan mesej ralat yang jelas -- bukan 200 dengan `{\"error\": ...}` di dalam.",
        ],
        "Banyak API panggil diri 'RESTful' padahal tidak. Tak penting sangat -- yang penting konsisten dan berdokumen.",
    ),
    (
        "kenapa orang procrastinate?",
        "Sebab otak elak rasa tak selesa sekarang, bukan sebab malas.",
        "Procrastination bukan masalah pengurusan masa, tapi pengurusan emosi. Otak elak tugasan yang menimbulkan rasa bimbang, bosan, atau takut gagal -- dan dapat lega serta-merta bila kau tangguh.",
        [
            "Tugasan kabur lebih senang ditangguh. 'Buat projek' kabur; 'buka fail dan tulis tajuk' tidak.",
            "Perfeksionisme adalah punca besar -- takut hasil tak cukup baik, jadi tak mula langsung.",
            "Peraturan 2 minit: kalau boleh siap bawah 2 minit, buat sekarang.",
            "Kurangkan geseran: sediakan bahan malam sebelum, tutup notifikasi.",
            "Marah pada diri sendiri buat lagi teruk; ia tambah emosi negatif yang kau cuba elak tadi.",
        ],
        "Cara paling berkesan yang sia tau: kecilkan langkah pertama sampai ia nampak mengarut senang.",
    ),
    (
        "apa itu ram dalam komputer?",
        "Memori kerja yang laju, sementara, dan kosong bila kuasa mati.",
        "RAM ialah tempat komputer simpan data yang sedang digunakan. Dia laju, tapi tak kekal -- tutup kuasa, semua hilang.",
        [
            "CPU capai RAM dalam nanosaat; SSD dalam mikrosaat sampai milisaat.",
            "Bila RAM penuh, OS guna 'swap' atas storage -- itu punca sistem jadi tersekat-sekat.",
            "Lebih banyak RAM tak buat komputer laju kalau kau tak pernah gunakan habis yang sedia ada.",
            "Untuk kerja biasa 8GB memadai; untuk pembangunan, mesin maya, atau editing video 16-32GB lagi selesa.",
            "Kelajuan RAM (MHz) dan latensi memberi kesan, tapi jauh lebih kecil daripada jumlah yang mencukupi.",
        ],
        "Kalau komputer kau perlahan, semak dulu berapa RAM digunakan sebelum beli lagi. Selalunya masalahnya lain.",
    ),
    (
        "macam mana wifi berfungsi?",
        "Router hantar data guna gelombang radio; peranti kau balas guna gelombang sama.",
        "WiFi hantar data sebagai gelombang radio antara router dan peranti kau. Data dipecah jadi paket, dimodulasi jadi isyarat radio, dihantar, dan disusun semula di hujung sana.",
        [
            "Dua jalur biasa: 2.4GHz (jauh, tembus dinding, lebih sesak) dan 5GHz (laju, jarak pendek).",
            "6GHz (WiFi 6E) tambah ruang lapang tapi jarak lagi pendek.",
            "Dinding konkrit, logam dan air (termasuk badan manusia) menyerap isyarat.",
            "Kelajuan yang dipaparkan ialah kadar sambungan, bukan kelajuan internet sebenar kau.",
            "Router kongsi masa siaran -- lebih banyak peranti aktif, lebih perlahan setiap satu.",
        ],
        "Kalau WiFi kau lemah, alih router ke tengah rumah dan tinggikan sebelum kau beli penguat isyarat.",
    ),
    (
        "apa itu git merge conflict?",
        "Bila dua branch ubah baris sama, git tak boleh pilih sendiri, jadi kau kena putuskan.",
        "Merge conflict berlaku bila dua branch ubah bahagian sama dalam fail sama. Git boleh gabung perubahan yang tak bertindih secara automatik, tapi bila bertindih, dia berhenti dan minta kau pilih.",
        [
            "Git tandakan konflik dengan `<<<<<<<`, `=======`, `>>>>>>>`.",
            "Kau kena buang penanda tu dan tinggalkan kod akhir yang betul -- bukan campur membuta.",
            "`git status` senaraikan fail berkonflik; `git add` selepas selesai menandakan ia beres.",
            "`git merge --abort` batalkan semuanya kalau kau nak mula semula.",
            "Cara elak: branch pendek umur, kerap tarik dari main, dan jangan format semula seluruh fail bersama perubahan logik.",
        ],
        "Konflik bukan tanda kau silap. Ia cuma tanda dua orang sentuh tempat sama.",
    ),
    (
        "kenapa perlu backup data?",
        "Sebab storage rosak tanpa amaran, dan fail terpadam tak balik sendiri.",
        "Storage boleh rosak bila-bila masa, dan kesilapan manusia lagi kerap daripada kerosakan perkakasan. Backup ialah satu-satunya benda yang bezakan 'gangguan kecil' dengan 'kerja setahun hilang'.",
        [
            "Peraturan 3-2-1: 3 salinan, 2 jenis media, 1 di lokasi lain.",
            "RAID bukan backup -- dia lindungi dari cakera rosak, bukan dari kau padam fail.",
            "Sync (Drive/Dropbox) pun bukan backup penuh -- padam di sini, padam di sana.",
            "Backup yang tak pernah diuji pulih adalah backup yang kau harap-harap sahaja.",
            "Automatikkan. Backup manual akan dilupakan dalam tiga minggu.",
        ],
        "Uji pemulihan sekali setiap beberapa bulan. Hari kau perlukan backup bukan hari yang sesuai untuk tahu ia rosak.",
    ),
    (
        "apa itu kalori?",
        "Unit tenaga. Badan guna dia untuk bergerak dan hidupkan organ.",
        "Kalori ialah unit tenaga. Makanan bawa tenaga; badan bakar tenaga untuk bernafas, bergerak, berfikir. Berat naik bila masuk lebih daripada guna, turun bila sebaliknya.",
        [
            "'Kalori' pada label makanan sebenarnya kilokalori (kcal).",
            "BMR (kadar metabolisme asas) ialah tenaga yang kau bakar walaupun baring seharian -- selalunya 60-70% jumlah harian.",
            "Protein 4 kcal/g, karbohidrat 4 kcal/g, lemak 9 kcal/g, alkohol 7 kcal/g.",
            "Sumber kalori berbeza kesan kekenyangan; 500 kcal ayam dan 500 kcal biskut tak sama rasanya di perut.",
            "Anggaran kalori pada aplikasi dan jam tangan selalunya meleset -- guna sebagai panduan kasar sahaja.",
        ],
        "Sia bukan pakar pemakanan. Untuk pelan diet khusus, terutama kalau ada masalah kesihatan, rujuk profesional.",
    ),
    (
        "kenapa kod aku jalan di laptop tapi rosak di server?",
        "Selalunya beza versi, env var, laluan fail, atau kebergantungan yang tak dipasang.",
        "Punca hampir selalu perbezaan persekitaran, bukan kod. Laptop kau ada benda yang server tiada -- versi bahasa, pakej sistem, pembolehubah persekitaran, atau fail tempatan yang tak masuk repo.",
        [
            "Versi bahasa/pakej berbeza. Kunci dengan lockfile dan tetapkan versi runtime.",
            "Env var wujud di laptop tapi tak di server. Semak dan dokumenkan semua.",
            "Laluan fail mutlak (`/Users/kau/...`) tak wujud di sana.",
            "Beza huruf besar/kecil: macOS tak kisah, Linux kisah. `Utils.py` != `utils.py`.",
            "Kebenaran fail dan pengguna berbeza; server selalunya lebih ketat.",
        ],
        "Cara paling kekal untuk hapuskan kelas bug ni: bungkus dengan container supaya kedua-dua tempat jalan imej sama.",
    ),
    (
        "apa itu tekanan darah tinggi?",
        "Tekanan darah yang kekal tinggi dalam salur darah, dan ia membebankan jantung serta buah pinggang.",
        "Hipertensi bermaksud tekanan darah kekal tinggi. Ia selalunya tiada gejala, jadi ramai tak sedar sampai ada kerosakan -- sebab tu ia digelar pembunuh senyap.",
        [
            "Bacaan ada dua nombor: sistolik (masa jantung mengepam) atas diastolik (masa jantung berehat).",
            "Faktor risiko: garam berlebihan, berat badan, kurang gerak, merokok, alkohol, keturunan, stres kronik.",
            "Kesan jangka panjang: strok, serangan jantung, kerosakan buah pinggang, masalah penglihatan.",
            "Ukur beberapa kali dalam keadaan tenang; satu bacaan tinggi bukan diagnosis.",
            "Perubahan gaya hidup memberi kesan sebenar, tapi sesetengah orang tetap perlukan ubat.",
        ],
        "Ini penerangan umum, bukan nasihat perubatan. Kalau bacaan kau tinggi, jumpa doktor -- jangan reka rawatan sendiri.",
    ),
    (
        "macam mana nak mula projek open source?",
        "Pilih masalah kecil yang kau sendiri ada, tulis README yang jelas, dan buat orang senang mula.",
        "Projek open source yang hidup selalunya bermula dari masalah sendiri. Selesaikan satu benda kecil dengan baik, dan buat orang lain senang faham serta menyumbang.",
        [
            "README kena jawab dalam 30 saat: ini apa, untuk siapa, macam mana pasang, contoh guna.",
            "Pilih lesen dari hari pertama. Tanpa lesen, orang lain tak boleh guna dengan sah.",
            "Sediakan `CONTRIBUTING.md` dan beberapa isu bertanda 'good first issue'.",
            "CI automatik yang jalankan test buat PR luar jadi selamat untuk digabung.",
            "Balas isu walaupun jawapannya 'tak akan buat' -- senyap membunuh projek lebih cepat daripada penolakan.",
        ],
        "Jangan tunggu kod jadi sempurna sebelum keluarkan. Projek sempurna yang tak pernah dilepaskan berguna kepada sesiapa: sifar.",
    ),
    (
        "apa itu prompt engineering?",
        "Cara susun arahan supaya model bagi hasil yang kau betul-betul mahu.",
        "Prompt engineering ialah kemahiran menyusun arahan untuk model bahasa: bagi konteks yang cukup, nyatakan format keluaran, dan buang kekaburan.",
        [
            "Nyatakan peranan dan matlamat -- model tak boleh teka niat kau.",
            "Bagi contoh (few-shot). Satu contoh baik lebih kuat daripada tiga perenggan arahan.",
            "Tetapkan format keluaran secara jelas: JSON, senarai, jadual.",
            "Pecahkan tugasan besar jadi langkah; minta model fikir langkah demi langkah untuk masalah logik.",
            "Kalau hasil tak konsisten, masalahnya selalunya arahan kabur, bukan model bodoh.",
        ],
        "Cara terbaik menguji prompt: jalankan atas 10 input berbeza, bukan satu yang kebetulan menjadi.",
    ),
    (
        "kenapa kucing suka kotak?",
        "Sebab ruang sempit rasa selamat, panaskan badan, dan sesuai untuk mengendap.",
        "Kotak bagi kucing tiga benda sekaligus: rasa selamat sebab dinding rapat, kehangatan sebab ruang kecil menahan haba badan, dan tempat mengendap untuk naluri memburu.",
        [
            "Kucing suka suhu sekitar 30-36C, lebih panas daripada suhu selesa manusia.",
            "Ruang tertutup kurangkan tekanan -- kajian tunjuk kucing rescue yang diberi kotak lebih cepat tenang.",
            "Dinding melindungi belakang, jadi mereka boleh perhati satu arah sahaja.",
            "Naluri mengendap: sembunyi dulu, terkam kemudian.",
            "Bentuk kotak bukan syarat -- kucing masuk bakul, singki, malah segi empat yang dilekat di lantai.",
        ],
        "Sebab tu kucing kau abaikan katil mahal dan tidur dalam kotak katil tu.",
    ),
    (
        "apa itu debugging yang betul?",
        "Cari punca dengan bukti, bukan dengan teka dan tukar kod rawak.",
        "Debugging yang betul ialah proses menyempitkan ruang kemungkinan secara sistematik. Kau bukan menebak; kau menguji andaian satu demi satu sampai jumpa punca.",
        [
            "Langkah 1: buat bug boleh diulang. Bug yang tak boleh diulang tak boleh dibaiki dengan yakin.",
            "Langkah 2: baca mesej ralat betul-betul. Baris dan jenis ralat selalunya dah beritahu banyak.",
            "Langkah 3: kecilkan kes. Buang bahagian sampai tinggal contoh paling kecil yang masih rosak.",
            "Langkah 4: sahkan andaian. Cetak nilai sebenar; jangan percaya apa yang kau 'rasa' ada dalam variable tu.",
            "Langkah 5: ubah SATU benda pada satu masa. Kalau kau ubah lima, kau tak tau mana yang berkesan.",
        ],
        "Kalau kau dah pandang skrin 30 minit tanpa maju, terangkan masalah tu kuat-kuat kepada objek di meja kau. Ia berkesan lebih kerap daripada yang kau sangka.",
    ),
    (
        "kenapa belajar matematik penting walaupun tak jadi saintis?",
        "Sebab dia latih cara fikir berstruktur dan buat kau susah ditipu dengan nombor.",
        "Nilai sebenar matematik untuk kebanyakan orang bukan formula, tapi cara fikir: pecahkan masalah, kenal andaian, dan semak sama ada satu dakwaan masuk akal.",
        [
            "Peratus dan kadar faedah -- ini terus jadi duit dalam poket kau.",
            "Kebarangkalian asas buat kau tak mudah tertipu dengan 'peluang menang tinggi'.",
            "Statistik asas buat kau boleh baca berita dan iklan dengan syak yang sihat.",
            "Anggaran kasar (berapa besar patutnya jawapan ni?) menangkap silap besar dengan cepat.",
            "Pemikiran berlapis -- kalau A maka B -- ialah asas kepada hampir semua kerja teknikal.",
        ],
        "Kau tak perlu ingat rumus kuadratik. Kau perlu kekal boleh tanya 'nombor ni datang dari mana?'.",
    ),
]

# --------------------------------------------------------------------------
# Pembina jawapan ikut mode
# --------------------------------------------------------------------------


def _low(rng: random.Random, t) -> str:
    return t[1]


def _medium(rng: random.Random, t) -> str:
    return t[2]


def _high(rng: random.Random, t) -> str:
    soalan, _low_a, med, points, _nota = t
    picked = points if len(points) <= 3 else rng.sample(points, 3)
    reason = (
        f"Soalan: {soalan}\n"
        "Mode high. Sia susun dulu: jawapan teras, lepas tu 3 poin sokongan yang betul-betul relevan.\n"
        "Jangan masukkan poin yang cuma bunyi sedap tapi tak jawab soalan."
    )
    bullets = "\n".join(f"- {p}" for p in picked)
    return think(reason) + f"{med}\n\n{bullets}"


def _max(rng: random.Random, t) -> str:
    soalan, low_a, med, points, nota = t
    reason = (
        f"Soalan user: \"{soalan}\"\n"
        "Mode max. Sia kena bedah ni betul-betul sebelum jawab.\n\n"
        "1. Apa sebenarnya yang dia nak tau?\n"
        f"   Inti jawapan: {low_a}\n"
        "2. Berapa dalam patut sia pergi?\n"
        "   Mode max, jadi dalam. Tapi dalam bermakna lebih banyak isi, bukan lebih banyak ayat kosong.\n"
        "3. Apa isi yang sia ada dan yakin?\n"
        + "\n".join(f"   - {p}" for p in points)
        + "\n4. Apa yang sia TAK patut buat?\n"
        "   Jangan reka angka. Jangan buat dakwaan yang sia tak boleh sokong.\n"
        "5. Susunan yang paling senang dibaca:\n"
        "   jawapan pendek dulu -> huraian bernombor -> nota penutup yang berguna.\n"
        "6. Semak sekali lagi: setiap perenggan kena bawa maklumat baru. Kalau tidak, buang."
    )
    sections = "\n\n".join(f"{i}. {p}" for i, p in enumerate(points, start=1))
    body = (
        f"Jawapan pendek: {low_a}\n\n"
        f"Sekarang panjangnya.\n\n{med}\n\n"
        f"Pecahan:\n\n{sections}\n\n"
        f"Nota: {nota}"
    )
    return think(reason) + body


BUILDERS = {"low": _low, "medium": _medium, "high": _high, "max": _max}

# --------------------------------------------------------------------------
# Dialog tukar mode
# --------------------------------------------------------------------------

SWITCH_REQUEST = {
    "low": [
        "set mode low",
        "tukar ke low",
        "mode low bah",
        "guna effort low",
        "aku nak jawapan pendek je, mode low",
    ],
    "medium": [
        "set mode medium",
        "tukar ke medium",
        "effort medium",
        "balik ke mode biasa, medium",
    ],
    "high": [
        "set mode high",
        "tukar ke high",
        "effort high, aku nak kau fikir dulu",
        "guna mode high",
    ],
    "max": [
        "set mode max",
        "tukar ke max",
        "effort max, huraikan panjang",
        "mode max bah, aku nak detail penuh",
        "naikkan ke max",
    ],
}

SWITCH_ACK = {
    "low": ["Mode low. Pendek je lepas ni.", "Okay, low. Sia potong pendek.", "Low. Terus ke isi."],
    "medium": ["Mode medium. Biasa balik.", "Okay, medium.", "Medium. Cukup lengkap, tak melebih."],
    "high": [
        "Mode high. Sia fikir dulu dalam <think>, lepas tu jawab berstruktur.",
        "Okay, high. Ada reasoning sebelum jawapan.",
    ],
    "max": [
        "Mode max. Sia akan thinking panjang dulu, lepas tu huraikan habis-habisan.",
        "Okay, max. Siap-siap baca panjang.",
        "Max. Sia bedah soalan kau betul-betul sebelum jawab.",
    ],
}


def generate(rng: random.Random, n: int) -> list[dict]:
    out: list[dict] = []

    # 1) Soalan tunggal dalam mode tertentu
    target_single = int(n * 0.62)
    while len(out) < target_single:
        topic = rng.choice(TOPICS)
        effort = pick_effort(rng, weights=(0.25, 0.25, 0.25, 0.25))
        answer = BUILDERS[effort](rng, topic)
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", topic[0]), ("assistant", answer)],
                category=f"effort.{effort}",
                effort=effort,
            )
        )

    # 2) User tukar mode di tengah perbualan
    target_switch = target_single + int(n * 0.26)
    while len(out) < target_switch:
        topic = rng.choice(TOPICS)
        mode_a, mode_b = rng.sample(list(BUILDERS.keys()), 2)
        turns = [
            ("user", topic[0]),
            ("assistant", BUILDERS[mode_a](rng, topic)),
            ("user", rng.choice(SWITCH_REQUEST[mode_b])),
            ("assistant", rng.choice(SWITCH_ACK[mode_b])),
        ]
        topic2 = rng.choice(TOPICS)
        turns.append(("user", topic2[0]))
        turns.append(("assistant", BUILDERS[mode_b](rng, topic2)))
        out.append(
            record(
                system_prompt(rng, mode_a),
                turns,
                category="effort.switch",
                effort=mode_b,
            )
        )

    # 3) Soalan pasal mode itu sendiri, dijawab dalam mode semasa
    while len(out) < n:
        effort = pick_effort(rng)
        q = rng.choice(
            [
                "kau tengah guna mode apa sekarang?",
                "mode kau apa ni?",
                "effort kau setting apa?",
                "kau tengah low ke max ni?",
            ]
        )
        ans = {
            "low": f"Mode {effort}.",
            "medium": f"Mode sia sekarang {effort}. Kau boleh tukar bila-bila -- cakap je low, medium, high, atau max.",
            "high": think(
                "User tanya mode semasa. Jawapan pendek sudah cukup, tapi mode high jadi sia tambah sikit konteks berguna."
            )
            + f"Mode sia sekarang: {effort}.\n\n- low: satu dua ayat.\n- medium: jawapan biasa.\n- high: sia fikir dalam <think> dulu.\n- max: thinking penuh, jawapan panjang lebar.",
            "max": think(
                "User tanya mode semasa.\n"
                "1. Jawapan asas: mode max.\n"
                "2. Tapi mode max bermakna sia patut bagi gambaran penuh, bukan setakat satu perkataan.\n"
                "3. Sia senaraikan semua mode, apa beza dia, dan bila patut guna yang mana.\n"
                "4. Jangan panjang kosong -- setiap baris kena bawa maklumat."
            )
            + "Sekarang sia dalam mode max.\n\n"
            "Empat mode sia:\n\n"
            "1. low -- satu dua ayat. Guna bila kau cuma nak jawapan, bukan penerangan.\n"
            "2. medium -- jawapan biasa dengan sebab ringkas. Ini yang paling kerap berguna.\n"
            "3. high -- sia susun logik dalam <think> dulu, lepas tu jawapan berstruktur. "
            "Guna untuk masalah yang ada beberapa langkah.\n"
            "4. max -- sia bedah soalan habis-habisan dalam <think>, timbang beberapa sudut, "
            "lepas tu huraikan panjang dengan contoh dan nota tepi. Guna bila kau memang nak dalam.\n\n"
            "Tukar bila-bila. Cakap je \"mode low\" atau \"effort max\", sia ikut.",
        }[effort]
        out.append(
            record(
                system_prompt(rng, effort),
                [("user", q), ("assistant", ans)],
                category="effort.meta",
                effort=effort,
            )
        )

    return out
