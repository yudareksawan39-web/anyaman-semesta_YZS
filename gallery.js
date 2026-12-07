/* ==========================================================================
   Galeri Motif: gambar nyata dari web untuk setiap motif.

   Sumber kandidat (urutan tampil):
   1. Foto kurasi dari curated-photos.js (sudah diberi sumber dan lisensi).
   2. Wikimedia Commons: hasil pencarian untuk setiap motif.
   Setiap kandidat diberi label "cocok" (judulnya memuat kata khas motif) atau
   "terkait" (gambar dengan tema yang sama, bukan motif itu secara khusus).
   Pengguna dapat memilih foto lain dari deretan kecil di bawah foto utama.

   Berkas ini dimuat sebelum script.js dan studio.js. Hanya definisi yang
   dijalankan saat berkas dimuat; nilai dari script.js dibaca saat fungsi dipanggil.
   ========================================================================== */

const GALLERY_DAY_MS = 24 * 60 * 60 * 1000;
const GALLERY_CACHE_KEY = 'anyamanSemesta_fotoWeb_v2';
const GALLERY_PICK_KEY = 'anyamanSemesta_fotoPilihan_v2';
const GALLERY_CACHE_DAYS_FOUND = 30;
const GALLERY_CACHE_DAYS_NONE = 1;
const GALLERY_MAX_PARALLEL = 3;
const GALLERY_MAX_CANDIDATES = 10;

const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
const COMMONS_IMAGEINFO = 'prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=900';
const COMMONS_EXCLUDED_TITLE = /(logo|map|diagram|icon|flag|coat of arms|poster|book cover|signature)/i;
const COMMONS_IMAGE_MIME = /^image\/(jpeg|png|webp|gif)$/;

// "cocok": dicari dengan frasa, dan hanya diterima jika judulnya memuat kata khas motif.
// "terkait": dicari dengan tema umum, selalu diberi label terkait.
const GALLERY_SEARCH = {
  'Paqbarre Allo': { cocok: ['Paqbarre Allo', 'Pa’barre Allo'], terkait: ['Toraja carving sun', 'Toraja ukiran matahari'] },
  'Aksara Lontara': { cocok: ['Aksara Lontara', 'Lontara script'], terkait: ['Lontara manuscript', 'Bugis script'] },
  'La Galigo': { cocok: ['La Galigo'], terkait: ['Bugis epic manuscript'] },
  'Tongkonan': { cocok: ['Tongkonan'], terkait: ['Toraja traditional house'] },
  'Pa’tedong': { cocok: ['tedong Toraja', 'Pa’tedong'], terkait: ['Toraja buffalo', 'Toraja carving buffalo'] },
  'Motif Pa’kapu’ Baka': { cocok: ['Pa’kapu’ Baka', 'kapu baka'], terkait: ['Toraja carving', 'Toraja wood carving'] },
  'Pa’sulan Treng': { cocok: ['Pa’sulan Treng', 'sulan treng'], terkait: ['Toraja carving', 'Toraja wood carving'] },
  'Tenun Sutra Bugis–Makassar': { cocok: ['tenun Bugis', 'Bugis silk weaving'], terkait: ['Makassar weaving', 'Sulawesi Selatan tenun'] },
  'Tenun Sutra Mandar': { cocok: ['tenun Mandar', 'Mandar silk'], terkait: ['Mandar weaving'] }
};

const PHOTO_STATE_BADGE = {
  loading: 'Mencari foto…',
  missing: 'Foto belum ditemukan',
  error: 'Gagal memuat foto'
};

const galleryCache = galleryRead(GALLERY_CACHE_KEY, {});
const galleryPicks = galleryRead(GALLERY_PICK_KEY, {});
const galleryRequests = new Map();   // indeks motif -> Promise permintaan yang sedang berjalan
const galleryBadUrls = new Set();    // URL gambar yang gagal dimuat pada sesi ini
const galleryJobs = { active: 0, waiting: [] };

/* ---------- Penyimpanan lokal ---------- */

function galleryRead(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

function galleryWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Penyimpanan penuh atau diblokir: cache hanya membantu, tidak wajib.
  }
}

function galleryCacheFresh(entry) {
  const days = entry.photos?.length ? GALLERY_CACHE_DAYS_FOUND : GALLERY_CACHE_DAYS_NONE;
  return Date.now() - entry.at < days * GALLERY_DAY_MS;
}

/* ---------- Teks dan pencocokan ---------- */

const galleryPlain = (value = '') => String(value)
  .replace(/<[^>]*>/g, '')
  .replace(/&quot;/g, '"')
  .replace(/&#039;/g, "'")
  .replace(/&amp;/g, '&')
  .trim();

const galleryNorm = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const galleryNormTitle = (value = '') => galleryNorm(String(value).replace(/^File:/, ''));

function galleryKeyWords(alias) {
  return galleryNorm(alias)
    .split(' ')
    .filter(word => word.length > 2 && !['dan', 'the', 'of', 'motif', 'batik'].includes(word));
}

// Judul harus memuat hampir semua kata khas agar foto yang hanya mirip tidak ikut terpakai.
function galleryNeeded(count) {
  return count <= 2 ? count : count - 1;
}

function googleImagesUrl(m) {
  return 'https://www.google.com/search?tbm=isch&q=' +
    encodeURIComponent(`${m.name} batik Indonesia ${m.region || ''}`);
}

/* ---------- Wikimedia Commons ---------- */

async function galleryJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function galleryCandidate(page, match, sumber = 'Wikimedia Commons') {
  const info = page?.imageinfo?.[0];
  if (!info || !COMMONS_IMAGE_MIME.test(info.mime || '')) return null;
  const meta = info.extmetadata || {};
  return {
    source: 'commons',
    sumber,
    match,
    url: info.thumburl || info.url,
    pageUrl: info.descriptionurl || '',
    title: String(page.title || '').replace(/^File:/, ''),
    license: galleryPlain(meta.LicenseShortName?.value) || 'Periksa lisensi di halaman sumber',
    author: galleryPlain(meta.Artist?.value)
  };
}

async function commonsSearch(query, match) {
  const url = `${COMMONS_API}?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}` +
    `&gsrnamespace=6&gsrlimit=12&${COMMONS_IMAGEINFO}&format=json&origin=*`;
  const data = await galleryJson(url);
  return Object.values(data.query?.pages || {})
    .map(page => galleryCandidate(page, match))
    .filter(candidate => candidate && !COMMONS_EXCLUDED_TITLE.test(candidate.title));
}

async function commonsCandidatesFor(m) {
  const plan = GALLERY_SEARCH[m.name] || { cocok: [m.name], terkait: [] };
  const found = new Map();
  const add = candidate => {
    const current = found.get(candidate.title);
    if (!current || (candidate.match === 'cocok' && current.match !== 'cocok')) {
      found.set(candidate.title, candidate);
    }
  };

  for (const alias of plan.cocok) {
    const words = galleryKeyWords(alias);
    const needed = galleryNeeded(words.length);
    for (const candidate of await commonsSearch(`"${alias}"`, 'cocok')) {
      const title = galleryNorm(candidate.title);
      if (words.filter(word => title.includes(word)).length >= needed) {
        add({ ...candidate, match: 'cocok' });
      }
    }
  }

  for (const query of plan.terkait) {
    for (const candidate of await commonsSearch(query, 'terkait')) {
      add({ ...candidate, match: 'terkait' });
    }
  }
  return [...found.values()];
}

// Berkas kurasi yang ditulis sebagai judul File: di Commons.
async function commonsByTitles(entries) {
  if (!entries.length) return [];
  const titles = entries.map(entry => entry.commonsFile).join('|');
  const url = `${COMMONS_API}?action=query&titles=${encodeURIComponent(titles)}&${COMMONS_IMAGEINFO}&format=json&origin=*`;
  const data = await galleryJson(url);
  return Object.values(data.query?.pages || {})
    .map(page => {
      const entry = entries.find(item => galleryNormTitle(item.commonsFile) === galleryNormTitle(page.title));
      return galleryCandidate(page, entry?.match || 'terkait', entry?.sumber || 'Wikimedia Commons');
    })
    .filter(Boolean);
}

/* ---------- Pengumpulan dan urutan kandidat ---------- */

function galleryRank(candidate) {
  return (candidate.match === 'cocok' ? 0 : 2) + (candidate.source === 'curated' ? 0 : 1);
}

async function collectGalleryCandidates(m) {
  const curated = (window.ANYAMAN_FOTO_KURASI?.[m.name] || []).filter(Boolean);

  const direct = curated
    .filter(entry => entry.url)
    .map(entry => ({
      source: 'curated',
      sumber: entry.sumber || 'Foto kurasi',
      match: entry.match || 'cocok',
      url: entry.url,
      pageUrl: entry.pageUrl || '',
      title: entry.title || m.name,
      license: entry.license || 'Periksa lisensi di halaman sumber',
      author: entry.author || ''
    }));

  let webError = false;
  let fromTitles = [];
  try {
    fromTitles = (await commonsByTitles(curated.filter(entry => entry.commonsFile)))
      .map(candidate => ({ ...candidate, source: 'curated' }));
  } catch {
    webError = true;
  }

  let search = [];
  const cached = galleryCache[m.name];
  if (cached && galleryCacheFresh(cached)) {
    search = cached.photos;
  } else {
    try {
      search = await commonsCandidatesFor(m);
      galleryCache[m.name] = { at: Date.now(), photos: search };
      galleryWrite(GALLERY_CACHE_KEY, galleryCache);
    } catch {
      webError = true;
    }
  }

  const seen = new Set();
  const list = [...direct, ...fromTitles, ...search]
    .filter(candidate => candidate.url && !galleryBadUrls.has(candidate.url))
    .sort((a, b) => galleryRank(a) - galleryRank(b))
    .filter(candidate => {
      if (seen.has(candidate.url)) return false;
      seen.add(candidate.url);
      return true;
    })
    .slice(0, GALLERY_MAX_CANDIDATES);

  return { list, webError };
}

/* ---------- Status foto dan antrean ---------- */

function galleryRunJob(task) {
  return new Promise((resolve, reject) => {
    const start = () => {
      galleryJobs.active++;
      Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          galleryJobs.active--;
          const next = galleryJobs.waiting.shift();
          if (next) next();
        });
    };
    if (galleryJobs.active < GALLERY_MAX_PARALLEL) start();
    else galleryJobs.waiting.push(start);
  });
}

function sourceLabel(candidate) {
  return candidate.sumber || (candidate.source === 'commons' ? 'Wikimedia Commons' : 'Foto kurasi');
}

// Memilih foto utama dari daftar kandidat, lalu memperbarui semua tampilan motif itu.
function applyGalleryPhotos(i, preferUrl) {
  const m = motifs[i];
  const list = m.photos || [];
  if (list.length) {
    let index = list.findIndex(candidate => candidate.url === preferUrl);
    if (index < 0) index = 0;
    m.photoIndex = index;
    m.photo = list[index];
    m.photoUrl = list[index].url; // dibaca oleh Studio Kreasi
    m.photoState = 'found';
  } else {
    m.photoIndex = 0;
    m.photo = null;
    m.photoUrl = null;
    m.photoState = m.webError ? 'error' : 'missing';
  }
  repaintMotif(i);
}

function repaintMotif(i) {
  paintMotifCard(i);
  paintMotifModal(i);
  updateGalleryStatus();
  refreshStudioPreview();
}

function requestMotifPhotos(i, { force = false } = {}) {
  const m = motifs[i];
  if (!m) return Promise.resolve();

  if (force) {
    delete galleryCache[m.name];
    galleryWrite(GALLERY_CACHE_KEY, galleryCache);
    galleryRequests.delete(i);
    galleryBadUrls.clear();
  }

  if (!galleryRequests.has(i)) {
    m.photoState = 'loading';
    repaintMotif(i);
    const request = galleryRunJob(() => resolveGalleryPhotos(i)).catch(() => {
      galleryRequests.delete(i);
      m.photoState = 'error';
      repaintMotif(i);
    });
    galleryRequests.set(i, request);
  }
  return galleryRequests.get(i);
}

async function resolveGalleryPhotos(i) {
  const m = motifs[i];
  const { list, webError } = await collectGalleryCandidates(m);
  m.photos = list;
  m.webError = webError;
  applyGalleryPhotos(i, galleryPicks[m.name]);
}

function dropGalleryPhoto(i, url) {
  const m = motifs[i];
  if (!m || !url) return;
  galleryBadUrls.add(url);
  m.photos = (m.photos || []).filter(candidate => candidate.url !== url);
  if (galleryPicks[m.name] === url) {
    delete galleryPicks[m.name];
    galleryWrite(GALLERY_PICK_KEY, galleryPicks);
  }
  const current = m.photo && m.photo.url !== url ? m.photo.url : undefined;
  applyGalleryPhotos(i, current);
}

function pickGalleryPhoto(i, k) {
  const m = motifs[i];
  const candidate = m.photos?.[k];
  if (!candidate) return;
  galleryPicks[m.name] = candidate.url;
  galleryWrite(GALLERY_PICK_KEY, galleryPicks);
  applyGalleryPhotos(i, candidate.url);
}

function updateGalleryStatus() {
  const box = document.getElementById('galleryStatus');
  if (!box) return;
  const found = motifs.filter(m => m.photoState === 'found').length;
  const pending = motifs.filter(m => !m.photoState || m.photoState === 'loading').length;
  const failed = motifs.filter(m => m.photoState === 'error').length;
  const offline = motifs.some(m => m.webError);

  const parts = [`Gambar sudah tampil untuk ${found} dari ${motifs.length} motif`];
  if (pending) parts.push(`${pending} masih dicari`);
  if (failed) parts.push(`${failed} gagal dimuat (tekan “Coba lagi” di kartu)`);
  let text = parts.join(' · ') + '.';
  if (offline) {
    text += ' Wikimedia Commons belum dapat dihubungi; periksa koneksi internet. Foto kurasi tetap tampil.';
  }
  box.textContent = text;
}

/* ---------- Tampilan kartu dan modal ---------- */

function badgeText(m) {
  if (m.photoState === 'found' && m.photo) {
    return sourceLabel(m.photo) + (m.photo.match === 'terkait' ? ' · terkait' : '');
  }
  return PHOTO_STATE_BADGE[m.photoState] || PHOTO_STATE_BADGE.loading;
}

function mediaStateClass(m) {
  if (m.photoState === 'found') return '';
  if (m.photoState === 'error') return 'photo-unavailable is-error';
  if (m.photoState === 'missing') return 'photo-unavailable';
  return 'photo-loading';
}

function mediaHtml(m, i, context) {
  if (m.photoState !== 'found' || !m.photo) return '';
  const p = m.photo;
  const attribute = context === 'modal' ? 'data-modal-img' : 'data-motif-img';
  const className = context === 'modal' ? 'motif-modal-image' : '';
  return `<img ${attribute}="${i}" class="${className}" src="${safe(p.url)}" ` +
    `alt="Foto ${safe(m.name)}: ${safe(p.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
}

function modalMediaHtml(m, i) {
  if (m.photoState === 'found') return mediaHtml(m, i, 'modal');
  if (m.photoState === 'error') {
    return `<div class="photo-placeholder"><div>Foto belum dapat dimuat.<br>` +
      `<button type="button" class="btn btn-small" data-retry-photo="${i}">Coba lagi</button></div></div>`;
  }
  const text = m.photoState === 'missing'
    ? 'Belum ada foto yang cocok. Gunakan Google Images untuk mencari sendiri.'
    : 'Mencari foto…';
  return `<div class="photo-placeholder">${text}</div>`;
}

function creditHtml(m, i) {
  if (m.photoState === 'found' && m.photo) {
    const p = m.photo;
    const title = p.pageUrl
      ? `<a href="${safe(p.pageUrl)}" target="_blank" rel="noopener">${safe(p.title)}</a>`
      : safe(p.title);
    const note = p.match === 'terkait'
      ? '<br>Foto terkait: menggambarkan tema yang sama, bukan motif ini secara khusus.'
      : '';
    return `Foto: ${title} · ${safe(sourceLabel(p))} · ${safe(p.license)}` +
      `${p.author ? ' · ' + safe(p.author) : ''}${note}`;
  }
  if (m.photoState === 'missing') {
    return 'Belum ada foto yang cocok secara otomatis. Gunakan Google Images untuk mencari, lalu periksa lisensinya.';
  }
  if (m.photoState === 'error') {
    return `Foto belum dapat dimuat. <button type="button" class="btn-link" data-retry-photo="${i}">Coba lagi</button>`;
  }
  return 'Mencari foto…';
}

function stripHtml(m, i) {
  const list = (m.photos || []).slice(0, GALLERY_MAX_CANDIDATES);
  if (list.length < 2) return '';
  return list.map((candidate, k) => {
    const pressed = k === m.photoIndex ? 'true' : 'false';
    const kind = candidate.match === 'cocok' ? 'cocok' : 'terkait';
    return `<button type="button" class="photo-thumb" data-pick-photo="${i}" data-pick-index="${k}" ` +
      `aria-pressed="${pressed}" title="${safe(candidate.title)} (${kind})">` +
      `<img data-thumb-of="${i}" src="${safe(candidate.url)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`;
  }).join('');
}

function paintMotifCard(i) {
  const m = motifs[i];
  const media = $(`[data-motif-media="${i}"]`);
  if (!media) return; // kartu belum dirender

  media.className = `motif-image ${mediaStateClass(m)}`.trim();
  media.querySelectorAll('img').forEach(img => img.remove());
  media.insertAdjacentHTML('afterbegin', mediaHtml(m, i, 'card'));
  media.querySelector('.motif-badge').textContent = badgeText(m);
  const strip = $(`[data-photo-strip="${i}"]`);
  if (strip) strip.innerHTML = stripHtml(m, i);
  $(`[data-photo-credit="${i}"]`).innerHTML = creditHtml(m, i);
}

function paintMotifModal(i) {
  const m = motifs[i];
  const media = $(`#modalBody [data-modal-media="${i}"]`);
  if (!media) return; // modal untuk motif ini tidak sedang terbuka

  media.innerHTML = modalMediaHtml(m, i);
  const strip = $(`#modalBody [data-modal-strip="${i}"]`);
  if (strip) strip.innerHTML = stripHtml(m, i);
  const credit = $(`#modalBody [data-modal-credit="${i}"]`);
  if (credit) credit.innerHTML = creditHtml(m, i);
  const link = $(`#modalBody [data-modal-link="${i}"]`);
  if (link) {
    link.href = m.photo?.pageUrl || googleImagesUrl(m);
    link.textContent = m.photo?.pageUrl ? 'Buka halaman sumber foto ↗' : 'Cari di Google Images ↗';
  }
}

function motifCard(m, i) {
  return `<article class="motif-card" data-card-motif="${i}" tabindex="0" aria-label="Baca tentang ${safe(m.name)}">
    <div class="motif-image ${mediaStateClass(m)}" data-motif-media="${i}">${mediaHtml(m, i, 'card')}<span class="motif-badge">${safe(badgeText(m))}</span></div>
    <div class="photo-strip" data-photo-strip="${i}">${stripHtml(m, i)}</div>
    <div class="motif-card-body">
      <h3>${safe(m.name)}</h3>
      <p>${safe(m.description.slice(0, 130))}${m.description.length > 130 ? '…' : ''}</p>
      <div class="inline-actions">
        <a href="${safe(m.source)}" target="_blank" rel="noopener">Sumber & cerita ↗</a>
        <a href="${safe(googleImagesUrl(m))}" target="_blank" rel="noopener">Google Images ↗</a>
        <button type="button" class="btn btn-small" data-studio-motif="${i}">🎨 Studio</button>
      </div>
      <small class="photo-credit" data-photo-credit="${i}">${creditHtml(m, i)}</small>
    </div>
  </article>`;
}

function renderGallery() {
  const page = $('#page-galeri');
  page.innerHTML = `<p class="eyebrow">Galeri budaya Sulawesi Selatan</p>
    <h1 class="page-title">Setiap motif punya cerita.</h1>
    <p class="lead">Galeri ini berfokus pada motif tekstil dan ragam hias Sulawesi Selatan yang menjadi konteks pembelajaran buku Anyaman Semesta. Istilah <i>batik</i> digunakan secara luas sebagaimana dalam buku, mencakup motif kain yang ditenun maupun ragam hias yang dialihkan ke kain. Pilih <b>Studio</b> untuk mengeksplorasi bentuk dan transformasinya.</p>
    <p id="galleryStatus" class="gallery-status muted" aria-live="polite"></p>
    <div class="gallery-tools">
      <input id="gallerySearch" class="field" placeholder="Cari motif atau daerah…" aria-label="Cari galeri">
      <select id="galleryFilter" class="field" aria-label="Filter kategori">
        <option value="all">Semua motif</option>
        <option>Budaya lokal</option>
        <option>Aksara & identitas</option>
        <option>Sastra & cerita</option>
        <option>Arsitektur & ornamen</option>
        <option>Motif kerbau</option>
        <option>Anyaman & pola</option>
        <option>Pola garis</option>
      </select>
    </div>
    <div class="gallery-grid" id="galleryGrid">${motifs.map(motifCard).join('')}</div>
    <div class="source-note">
      <b>Tentang foto dan sumber:</b> Foto diambil dari foto kurasi (iWareBatik dan Wikimedia Commons) serta hasil pencarian di Wikimedia Commons. Setiap foto menampilkan sumber dan lisensinya. Label <b>terkait</b> berarti foto menggambarkan tema yang sama, bukan motif tersebut secara khusus. Pilih foto lain dari deretan kecil di bawah gambar. Pencocokan judul bukan bukti keaslian budaya, jadi periksa keterangan motif dengan sumbernya sebelum mengutip.
    </div>
    <div class="inline-actions">
      <a class="btn btn-ghost" href="https://www.iwarebatik.org/south-sulawesi/?lang=id" target="_blank" rel="noopener">Jelajahi sumber iWareBatik ↗</a>
    </div>`;

  $('#gallerySearch').oninput = filterGallery;
  $('#galleryFilter').onchange = filterGallery;

  motifs.forEach((m, i) => {
    if (!['found', 'missing', 'error'].includes(m.photoState)) requestMotifPhotos(i);
  });
  updateGalleryStatus();
}

function filterGallery() {
  const query = $('#gallerySearch').value.trim().toLowerCase();
  const category = $('#galleryFilter').value;

  $$('[data-card-motif]').forEach(card => {
    const m = motifs[Number(card.dataset.cardMotif)];
    const haystack = [m.name, m.region, m.description, m.math, m.category].join(' ').toLowerCase();
    const visible = haystack.includes(query) && (category === 'all' || m.category === category);
    card.style.display = visible ? '' : 'none';
  });
}

function openStudioForMotif(i) {
  studioUsePhotoOf(i);
  go('studio');
}

function openMotif(i) {
  const m = motifs[i];
  if (!m) return;
  if (!['found', 'missing'].includes(m.photoState)) requestMotifPhotos(i);

  openModal(`
    <p class="eyebrow">${safe(m.region)} · ${safe(m.category)}</p>
    <h2 class="subheading">${safe(m.name)}</h2>
    <div class="motif-modal-photo-wrap" data-modal-media="${i}">${modalMediaHtml(m, i)}</div>
    <div class="photo-strip" data-modal-strip="${i}">${stripHtml(m, i)}</div>
    <p class="muted photo-credit" data-modal-credit="${i}">${creditHtml(m, i)}</p>
    <h3>🌿 Cerita budaya</h3>
    <p>${safe(m.description)}</p>
    <h3>🔷 Lihat dengan mata matematis</h3>
    <p>${safe(m.math || '')}</p>
    <div class="callout"><b>Coba jawab:</b><br>${safe(m.question || '')}
      <details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">Lihat pembahasan</summary><p>${safe(m.answer || '')}</p></details>
    </div>
    <div class="inline-actions">
      <a class="btn" data-modal-link="${i}" href="${safe(m.photo?.pageUrl || googleImagesUrl(m))}" target="_blank" rel="noopener">${m.photo?.pageUrl ? 'Buka halaman sumber foto ↗' : 'Cari di Google Images ↗'}</a>
      <button class="btn btn-ghost" data-open-studio="${i}">🎨 Edit pola di Studio</button>
    </div>`);

  $$('[data-open-studio]', $('#modalBody')).forEach(button => {
    button.onclick = () => {
      closeModal();
      openStudioForMotif(i);
    };
  });
}

/* ---------- Kejadian (delegasi di dokumen) ---------- */

document.addEventListener('click', event => {
  const pick = event.target.closest('[data-pick-photo]');
  if (pick) {
    event.preventDefault();
    pickGalleryPhoto(Number(pick.dataset.pickPhoto), Number(pick.dataset.pickIndex));
    return;
  }

  const studioButton = event.target.closest('[data-studio-motif]');
  if (studioButton) {
    event.preventDefault();
    openStudioForMotif(Number(studioButton.dataset.studioMotif));
    return;
  }

  const retry = event.target.closest('[data-retry-photo]');
  if (retry) {
    event.preventDefault();
    requestMotifPhotos(Number(retry.dataset.retryPhoto), { force: true });
    return;
  }

  const card = event.target.closest('[data-card-motif]');
  if (card && !event.target.closest('a, button')) {
    openMotif(Number(card.dataset.cardMotif));
  }
});

// Gambar yang gagal dimuat dibuang dari daftar, lalu kandidat berikutnya dipakai.
document.addEventListener('error', event => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  const attribute = img.dataset.motifImg ?? img.dataset.modalImg ?? img.dataset.thumbOf;
  if (attribute === undefined) return;
  dropGalleryPhoto(Number(attribute), img.getAttribute('src'));
}, true);
