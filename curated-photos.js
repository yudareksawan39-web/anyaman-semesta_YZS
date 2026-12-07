/* ==========================================================================
   Foto kurasi untuk Galeri Motif.

   Entri di bawah diambil dari halaman iWareBatik dan Wikimedia Commons yang
   diperiksa pada 7 Desember 2026. Situs iWareBatik menyatakan bahwa gambarnya
   boleh dipakai dengan merujuk ke situs asal; karena itu setiap foto
   mencantumkan sumber dan tautan halaman asalnya. Pertahankan atribusi ini.

   Format entri:
   - url        : alamat gambar langsung (klik kanan > Salin alamat gambar)
   - commonsFile: judul berkas di Wikimedia Commons, misalnya "File:Contoh.jpg";
                  aplikasi mengambil alamat gambar dan lisensinya sendiri
   - pageUrl    : halaman sumber
   - title      : keterangan singkat yang ditampilkan di bawah foto
   - license    : lisensi atau ketentuan pemakaian
   - author     : pencipta foto, jika ada
   - sumber     : nama sumber yang tampil pada label foto
   - match      : "cocok" (foto motif itu) atau "terkait" (tema yang sama)

   Kunci harus sama persis dengan nama motif di script.js, termasuk tanda kutip
   seperti Pa’tedong. Tambahkan foto sendiri hanya jika izinnya jelas.
   ========================================================================== */

const IWAREBATIK_LICENSE = 'Hak cipta iWareBatik; boleh dipakai dengan rujukan ke situs asal';
const IWAREBATIK_CARVING_IMAGE = 'https://www.iwarebatik.org/wp-content/uploads/2020/01/ukiran-simbol-harapan-dan-doa-orang-toraja_102448_1140.jpg';
const IWAREBATIK_ARYADUTA_IMAGE = 'https://www.iwarebatik.org/wp-content/uploads/2020/01/salah-seorang-karyawan-hotel-aryaduta_20151110_111545.jpg';
const IWAREBATIK_TORAJA_HOUSE = 'https://www.iwarebatik.org/wp-content/uploads/2020/01/1280px-Traditional_Toraja_House-1.jpg';

window.ANYAMAN_FOTO_KURASI = {
  'Paqbarre Allo': [
    {
      sumber: 'iWareBatik',
      url: 'https://www.iwarebatik.org/wp-content/uploads/2020/01/1-1.png',
      pageUrl: 'https://www.iwarebatik.org/paqbarre-allo-eng/',
      title: 'Paqbarre Allo (motif iWareBatik)',
      license: IWAREBATIK_LICENSE,
      match: 'cocok'
    }
  ],
  'Aksara Lontara': [
    {
      sumber: 'iWareBatik',
      url: 'https://www.iwarebatik.org/wp-content/uploads/2020/01/2-1.png',
      pageUrl: 'https://www.iwarebatik.org/lontara-eng/',
      title: 'Lontara (motif iWareBatik)',
      license: IWAREBATIK_LICENSE,
      match: 'cocok'
    },
    {
      sumber: 'iWareBatik',
      url: IWAREBATIK_ARYADUTA_IMAGE,
      pageUrl: 'https://www.iwarebatik.org/south-sulawesi/',
      title: 'Pameran batik lontara di Makassar (hotel Aryaduta)',
      license: IWAREBATIK_LICENSE,
      author: 'Foto: Tribunnews',
      match: 'terkait'
    }
  ],
  'La Galigo': [
    {
      sumber: 'iWareBatik',
      url: 'https://www.iwarebatik.org/wp-content/uploads/2020/01/4-1.png',
      pageUrl: 'https://www.iwarebatik.org/la-galigo-eng/',
      title: 'La Galigo (motif iWareBatik)',
      license: IWAREBATIK_LICENSE,
      match: 'cocok'
    }
  ],
  'Tongkonan': [
    {
      sumber: 'iWareBatik',
      url: 'https://www.iwarebatik.org/wp-content/uploads/2020/01/3-1.png',
      pageUrl: 'https://www.iwarebatik.org/tongkonan-eng/',
      title: 'Tongkonan (motif iWareBatik)',
      license: IWAREBATIK_LICENSE,
      match: 'cocok'
    },
    {
      sumber: 'iWareBatik',
      url: IWAREBATIK_TORAJA_HOUSE,
      pageUrl: 'https://www.iwarebatik.org/south-sulawesi/',
      title: 'Rumah adat Toraja (Tongkonan)',
      license: IWAREBATIK_LICENSE,
      match: 'terkait'
    },
    {
      sumber: 'Wikimedia Commons',
      commonsFile: "File:Kete' Kesu' Toraja.jpg",
      title: 'Kampung adat Kete Kesu, Toraja',
      match: 'terkait'
    }
  ],
  'Pa’tedong': [
    {
      sumber: 'iWareBatik',
      url: IWAREBATIK_CARVING_IMAGE,
      pageUrl: 'https://www.iwarebatik.org/south-sulawesi/',
      title: 'Ukiran Toraja sebagai inspirasi motif batik dan tenun',
      license: IWAREBATIK_LICENSE,
      match: 'terkait'
    }
  ],
  'Motif Pa’kapu’ Baka': [
    {
      sumber: 'iWareBatik',
      url: IWAREBATIK_CARVING_IMAGE,
      pageUrl: 'https://www.iwarebatik.org/south-sulawesi/',
      title: 'Ukiran Toraja sebagai inspirasi motif batik dan tenun',
      license: IWAREBATIK_LICENSE,
      match: 'terkait'
    }
  ],
  'Pa’sulan Treng': [
    {
      sumber: 'iWareBatik',
      url: IWAREBATIK_CARVING_IMAGE,
      pageUrl: 'https://www.iwarebatik.org/south-sulawesi/',
      title: 'Ukiran Toraja sebagai inspirasi motif batik dan tenun',
      license: IWAREBATIK_LICENSE,
      match: 'terkait'
    }
  ],
  'Tenun Sutra Bugis–Makassar': [
    {
      sumber: 'iWareBatik',
      url: IWAREBATIK_ARYADUTA_IMAGE,
      pageUrl: 'https://www.iwarebatik.org/south-sulawesi/',
      title: 'Pameran batik lontara di Makassar (hotel Aryaduta)',
      license: IWAREBATIK_LICENSE,
      author: 'Foto: Tribunnews',
      match: 'terkait'
    }
  ]
};
