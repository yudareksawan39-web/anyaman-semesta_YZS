# Anyaman Semesta — Versi 11

Aplikasi belajar interaktif berbasis web yang menjadikan motif tekstil dan ragam hias Sulawesi Selatan sebagai pintu masuk ke matematika: simetri, refleksi, rotasi, translasi, dan dilatasi. Aplikasi ini dijalankan di VS Code melalui Live Server.

## Isi aplikasi

- **Ruang Belajar**: enam bab materi dari buku Anyaman Semesta, dengan aktivitas dan rujukan.
- **Galeri Motif**: sembilan motif Sulawesi Selatan dengan gambar dari web, cerita budaya, dan pertanyaan matematika.
- **Studio Kreasi**: merancang pola dari satu unit dalam dua mode (rosette dan ubin), dengan analisis transformasinya.
- **Game**: kuis, pasangan istilah, tebak transformasi, pengubinan, dan urutan langkah GeoGebra.
- **Glosarium**, **Referensi**, dan **Tentang Aplikasi**.

## Menjalankan di VS Code

1. Ekstrak file ZIP ke folder yang mudah ditemukan.
2. Buka folder tersebut di VS Code.
3. Pasang ekstensi **Live Server**, lalu klik kanan `index.html` dan pilih **Open with Live Server**.

Jalankan melalui Live Server, bukan dengan membuka `index.html` langsung. Gambar galeri dimuat dari internet.

## Galeri Motif: gambar dari web

Setiap motif menampilkan gambar dari dua sumber web:

1. **Foto kurasi** (`curated-photos.js`). Gambar yang sudah diperiksa, dengan sumber dan tautan halaman asalnya. Saat ini berisi gambar motif dari **iWareBatik** untuk Paqbarre Allo, Aksara Lontara, La Galigo, dan Tongkonan, serta beberapa gambar terkait.
2. **Wikimedia Commons**. Aplikasi mencari berkas gambar berdasarkan nama motif. Setiap hasil diberi label:
   - **cocok**: judul berkasnya memuat kata khas motif (misalnya "tedong" untuk Pa’tedong).
   - **terkait**: gambar dengan tema yang sama (misalnya ukiran Toraja), tetapi bukan motif itu secara khusus.

Gambar utama ditentukan dengan urutan: foto kurasi yang cocok, lalu hasil Commons yang cocok, lalu foto terkait. Di bawah foto utama ada deretan thumbnail. Klik thumbnail untuk memilih foto lain; pilihan Anda disimpan di perangkat.

Di bagian atas galeri ada status yang menyebutkan berapa motif sudah bergambar. Jika Wikimedia Commons tidak dapat dihubungi, status akan menjelaskannya. Jika suatu gambar gagal dimuat, aplikasi otomatis mencoba kandidat berikutnya. Tombol **Coba lagi** mengulang pencarian untuk motif tersebut.

### Menambahkan foto sendiri

Buka `curated-photos.js` dan tambahkan entri pada kunci dengan nama motif yang sama persis (termasuk tanda kutip seperti `Pa’tedong`):

- `url`: alamat gambar langsung (klik kanan gambar, lalu **Salin alamat gambar**), atau
- `commonsFile`: judul berkas di Wikimedia Commons, misalnya `"File:Nama berkas.jpg"`. Aplikasi mengambil alamat gambar dan lisensinya sendiri.
- `pageUrl`, `title`, `license`, `author`, `sumber`, dan `match` (`"cocok"` atau `"terkait"`).

Tambahkan hanya gambar yang izinnya jelas.

### Catatan hak cipta

- Situs iWareBatik menyatakan bahwa gambarnya boleh dipakai dengan merujuk ke situs asal. Aplikasi menampilkan sumber dan tautan halaman asal untuk setiap gambar iWareBatik. Pertahankan atribusi ini.
- Setiap berkas Commons memiliki lisensinya sendiri. Lisensi dan pencipta ditampilkan di bawah foto. Periksa halaman sumbernya sebelum menerbitkan atau mengutip.
- Pencocokan judul tidak membuktikan keaslian budaya suatu gambar. Periksa keterangan motif dengan sumber budayanya.
- Sebelum aplikasi dibagikan luas atau dibungkus menjadi APK, pastikan setiap gambar memiliki izin yang jelas.

## Studio Kreasi

**Mode rosette** menyusun unit secara melingkar di sekitar pusat. Parameter yang tersedia:
- jumlah unit dan jarak dari pusat;
- putaran unit sendiri (berbeda dari putaran seluruh pola);
- pencerminan unit ganjil terhadap garis radialnya, yang menghasilkan pola bergantian.

Analisis menjelaskan sudut antarunit (360° dibagi jumlah unit) dan jenis simetri yang terbentuk.

**Mode ubin** mengisi kisi persegi dengan transformasi berikut:
- **Translasi**: semua unit sama arah.
- **Refleksi**: kolom ganjil adalah pencerminan kolom sebelahnya terhadap garis batas ubin.
- **Rotasi 180°**: petak ganjil diputar 180° terhadap pusatnya.
- **Geser setengah**: baris ganjil digeser setengah ubin.

Analisis menampilkan vektor translasi dasar, misalnya (130, 0) dan (0, 130).

Unit dasar dapat berupa bunga, belah ketupat, gelombang, bintang, lingkaran, sirip (asimetris, sehingga pencerminan terlihat jelas), atau foto motif dari galeri.

Fitur lainnya:
- **Batalkan dan Ulangi** untuk setiap perubahan parameter.
- **Acak** untuk menghasilkan kombinasi baru.
- **Contoh cepat** untuk memulai dari pola yang sudah disiapkan.
- **Garis bantu**: kisi, garis radial, dan batas ubin.
- **Simpan karya**: menyimpan rancangan beserta pratinjaunya. Karya dapat dibuka kembali atau dihapus dari daftar **Karya saya**.
- **Unduh PNG**. Jika unit berasal dari gambar yang tidak mengizinkan akses lintas-situs, ekspor PNG dinonaktifkan dan aplikasi menjelaskan alasannya.

## Perbaikan pada Versi 11

- Galeri menampilkan gambar dari web untuk motif yang memiliki sumbernya. Sebelumnya pencocokan terlalu ketat sehingga hampir semua kartu kosong.
- Setiap kandidat gambar diberi label cocok atau terkait, dan pengguna dapat memilih gambar lain.
- Status pemuatan galeri menjelaskan jumlah motif yang sudah bergambar dan penyebab gambar yang belum tampil.
- Slider putar pada Studio sebelumnya tidak mengubah gambar. Sekarang berfungsi.
- Studio ditulis ulang dengan mode ubin, pencerminan yang benar, undo/redo, karya tersimpan, dan ekspor PNG.
- Kanvas yang pernah menampilkan gambar tanpa izin lintas-situs sekarang diganti sebelum digambar ulang, sehingga ekspor PNG tidak ikut gagal untuk gambar lain.
- Gambar yang tidak mengizinkan akses lintas-situs terdeteksi langsung, bukan dari perkiraan.

## Struktur proyek

```
index.html            halaman utama
style.css             tampilan
script.js             materi, game, glosarium, referensi, tentang, dan navigasi
gallery.js            galeri motif, kandidat gambar, dan pemilih foto
studio.js             Studio Kreasi (rosette, ubin, undo, karya, ekspor)
curated-photos.js     foto kurasi (iWareBatik dan Commons, serta tambahan sendiri)
manifest.webmanifest  pengaturan web app
assets/               logo, sampul, ikon, dan musik
```

## Pengujian

- Sintaks `script.js`, `gallery.js`, `studio.js`, dan `curated-photos.js` diperiksa dengan `node --check`.
- Aplikasi diuji di Chromium dengan 48 pemeriksaan, meliputi:
  - galeri dengan gambar dari kurasi dan Commons, label cocok dan terkait, pemilihan thumbnail, dan modal;
  - gambar yang rusak beralih ke kandidat berikutnya;
  - kondisi offline dengan status yang jelas dan tombol Coba lagi;
  - Studio: parameter, mode ubin, undo/redo, contoh, acak, simpan dan buka karya, persistensi setelah muat ulang, dan ekspor PNG;
  - deteksi gambar lintas-situs tanpa izin, memakai server kedua di port terpisah.
- Respons Wikimedia dalam pengujian disimulasikan karena lingkungan pengujian tidak memiliki akses internet. Gambar motif iWareBatik dalam pengujian juga diganti dengan berkas lokal. Pemeriksaan ini tidak membuktikan bahwa tautan langsung di internet masih aktif.

## Batasan

- Hanya empat motif yang memiliki gambar khusus dari iWareBatik. Motif lain bergantung pada hasil Commons, yang bisa jadi hanya menghasilkan gambar terkait atau tidak ada sama sekali. Tambahkan foto kurasi untuk motif tersebut.
- Google Images tidak memiliki jalur resmi yang tersedia untuk pengembang baru. Tombol **Google Images** tetap disediakan untuk pencarian manual.
- Belum diuji di perangkat Android.

## Langkah berikutnya

Setelah gambar dan Studio diuji dengan koneksi internet, aplikasi dapat dibungkus menjadi APK dengan Capacitor atau WebView Android. Jika ingin galeri tetap berfungsi tanpa internet, unduh gambar yang izinnya jelas dan simpan di folder `assets/`.
