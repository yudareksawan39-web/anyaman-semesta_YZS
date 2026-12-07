/* ==========================================================================
   Studio Kreasi: merancang pola dari satu unit.

   Mode rosette : unit disusun melingkar di sekitar pusat.
                  Parameter: jumlah unit, jarak dari pusat, putaran unit,
                  dan pencerminan unit ganjil terhadap garis radialnya.
   Mode ubin    : unit mengisi kisi persegi dengan translasi, refleksi,
                  rotasi 180°, atau geser setengah ubin.

   Berkas ini dimuat sebelum script.js. Fungsi di sini dipanggil dari
   script.js (renderStudio, state) dan gallery.js (studioUsePhotoOf).
   ========================================================================== */

const STUDIO_SIZE = 720;
const STUDIO_UNIT_SIZE = 112;       // unit dasar berukuran sekitar -56 sampai 56
const STUDIO_HISTORY_LIMIT = 60;
const STUDIO_HISTORY_DELAY_MS = 450;
const STUDIO_WORKS_LIMIT = 40;

const STUDIO_COLORS = ['#8e3025', '#d7a548', '#354d37', '#241b19', '#f4dfb5', '#17324a'];
const STUDIO_BACKGROUNDS = ['#f8edda', '#ffffff', '#17324a', '#263b2b', '#211a18'];

const STUDIO_UNITS = [
  ['flower', 'Bunga / roset'],
  ['diamond', 'Belah ketupat'],
  ['wave', 'Gelombang'],
  ['star', 'Bintang'],
  ['circle', 'Lingkaran'],
  ['sirip', 'Sirip (asimetris)'],
  ['photo', 'Foto motif dari galeri']
];

const STUDIO_TILE_PATTERNS = [
  ['translasi', 'Translasi: semua unit sama arah'],
  ['refleksi', 'Refleksi: kolom ganjil dicerminkan pada garis batas'],
  ['rotasi', 'Rotasi 180°: petak ganjil diputar'],
  ['bata', 'Geser setengah: baris ganjil digeser']
];

const STUDIO_DEFAULTS = {
  mode: 'rosette',
  unit: 'flower',
  motifIndex: 0,
  count: 8,
  distance: 170,
  mirror: false,
  tilePattern: 'translasi',
  cell: 120,
  scale: 1,
  spin: 0,
  stroke: 4,
  fill: true,
  color: '#8e3025',
  background: '#f8edda',
  grid: true,
  axes: false
};

const STUDIO_PRESETS = [
  { label: 'Rosette 6 sisi (bunga)', patch: { mode: 'rosette', unit: 'flower', count: 6, distance: 170, mirror: false, spin: 0, scale: 1 } },
  { label: 'Pencerminan bergantian (sirip)', patch: { mode: 'rosette', unit: 'sirip', count: 8, distance: 165, mirror: true, spin: 0, scale: 1.05 } },
  { label: 'Ubin translasi (belah ketupat)', patch: { mode: 'tile', unit: 'diamond', tilePattern: 'translasi', cell: 120, scale: 1 } },
  { label: 'Ubin refleksi (sirip)', patch: { mode: 'tile', unit: 'sirip', tilePattern: 'refleksi', cell: 130, scale: 1 } },
  { label: 'Ubin geser setengah (gelombang)', patch: { mode: 'tile', unit: 'wave', tilePattern: 'bata', cell: 110, scale: 1 } }
];

let studioMotifIndex = null;
let studioParams = { ...STUDIO_DEFAULTS };
let studioUndo = [];
let studioRedo = [];
let studioLastSnapshot = null;
let studioHistoryTimer = null;
const studioImages = new Map();

/* ---------- Riwayat (undo/redo) ---------- */

function studioSnapshot() {
  return JSON.stringify(studioParams);
}

function studioFlushHistory() {
  clearTimeout(studioHistoryTimer);
  const snapshot = studioSnapshot();
  if (studioLastSnapshot !== null && snapshot !== studioLastSnapshot) {
    studioUndo.push(studioLastSnapshot);
    if (studioUndo.length > STUDIO_HISTORY_LIMIT) studioUndo.shift();
    studioRedo = [];
  }
  studioLastSnapshot = snapshot;
  updateStudioHistoryButtons();
}

function studioScheduleHistory() {
  clearTimeout(studioHistoryTimer);
  studioHistoryTimer = setTimeout(studioFlushHistory, STUDIO_HISTORY_DELAY_MS);
}

function studioUndoStep() {
  studioFlushHistory();
  if (!studioUndo.length) return;
  studioRedo.push(studioSnapshot());
  studioParams = { ...STUDIO_DEFAULTS, ...JSON.parse(studioUndo.pop()) };
  studioLastSnapshot = studioSnapshot();
  studioAfterChange();
}

function studioRedoStep() {
  studioFlushHistory();
  if (!studioRedo.length) return;
  studioUndo.push(studioSnapshot());
  studioParams = { ...STUDIO_DEFAULTS, ...JSON.parse(studioRedo.pop()) };
  studioLastSnapshot = studioSnapshot();
  studioAfterChange();
}

function updateStudioHistoryButtons() {
  const undo = $('#studioUndo');
  const redo = $('#studioRedo');
  if (undo) undo.disabled = !studioUndo.length;
  if (redo) redo.disabled = !studioRedo.length;
}

// Mengganti seluruh parameter sekaligus (contoh, acak, atur ulang, buka karya).
function studioApplyPatch(patch) {
  studioFlushHistory();
  studioParams = { ...studioParams, ...patch };
  studioFlushHistory();
  studioAfterChange();
}

function studioAfterChange() {
  syncStudioPanel();
  ensureStudioMotifPhoto();
  drawStudio();
}

function setStudioParam(key, value) {
  studioParams = { ...studioParams, [key]: value };
  syncStudioVisibility();
  syncStudioOutputs();
  if (key === 'motifIndex' || key === 'unit') ensureStudioMotifPhoto();
  drawStudio();
  studioScheduleHistory();
}

/* ---------- Panel kontrol ---------- */

function studioPanelHtml() {
  const select = (key, label, options, extra = '') => `
    <div class="control-row" ${extra}>
      <label for="s-${key}">${label}</label>
      <select id="s-${key}" class="field" data-key="${key}">
        ${options.map(([value, text]) => `<option value="${value}">${safe(text)}</option>`).join('')}
      </select>
    </div>`;
  const range = (key, label, min, max, step) => `
    <div class="control-row">
      <label for="s-${key}">${label} <output data-out="${key}"></output></label>
      <input id="s-${key}" type="range" min="${min}" max="${max}" step="${step}" data-key="${key}">
    </div>`;
  const check = (key, label) => `
    <label class="s-check"><input type="checkbox" data-key="${key}"> ${label}</label>`;
  const swatches = (key, list) => `
    <div class="color-row">
      ${list.map(c => `<button type="button" class="color-swatch" style="background:${c}" data-swatch="${key}" data-value="${c}" aria-label="Pilih warna ${c}"></button>`).join('')}
    </div>`;

  return `
    <section class="studio-group">
      <h3 class="subheading">1. Bentuk</h3>
      ${select('mode', 'Mode', [['rosette', 'Rosette (pola melingkar)'], ['tile', 'Ubin (pengubinan kisi)']])}
      ${select('unit', 'Unit dasar', STUDIO_UNITS)}
      <div class="control-row" data-show="photo">
        <label for="s-motifIndex">Motif foto</label>
        <select id="s-motifIndex" class="field" data-key="motifIndex" data-type="num">
          ${motifs.map((m, i) => `<option value="${i}">${safe(m.name)}</option>`).join('')}
        </select>
        <small class="muted">Foto berasal dari galeri. Jika belum dimuat, bunga dipakai sementara.</small>
      </div>
    </section>

    <section class="studio-group" data-show="rosette">
      <h3 class="subheading">2. Susunan melingkar</h3>
      ${range('count', 'Jumlah unit', 1, 24, 1)}
      ${range('distance', 'Jarak unit dari pusat', 40, 290, 5)}
      ${check('mirror', 'Cerminkan unit ganjil terhadap garis radialnya')}
    </section>

    <section class="studio-group" data-show="tile">
      <h3 class="subheading">2. Pengubinan</h3>
      ${select('tilePattern', 'Transformasi antarubin', STUDIO_TILE_PATTERNS)}
      ${range('cell', 'Sisi ubin (px)', 60, 200, 2)}
    </section>

    <section class="studio-group">
      <h3 class="subheading">3. Unit</h3>
      ${range('scale', 'Skala', 0.4, 1.6, 0.05)}
      ${range('spin', 'Putar unit sendiri (°)', 0, 360, 5)}
      ${range('stroke', 'Tebal garis', 1, 10, 1)}
      ${check('fill', 'Isi bentuk dengan warna transparan')}
    </section>

    <section class="studio-group">
      <h3 class="subheading">4. Warna dan latar</h3>
      <div class="control-row"><label>Warna unit</label>${swatches('color', STUDIO_COLORS)}
        <input type="color" data-key="color" aria-label="Warna unit lainnya"></div>
      <div class="control-row"><label>Latar kanvas</label>${swatches('background', STUDIO_BACKGROUNDS)}
        <input type="color" data-key="background" aria-label="Warna latar lainnya"></div>
    </section>

    <section class="studio-group">
      <h3 class="subheading">5. Garis bantu</h3>
      ${check('grid', 'Tampilkan kisi bantu')}
      ${check('axes', 'Tampilkan garis radial atau batas ubin')}
    </section>`;
}

function renderStudio() {
  const page = $('#page-studio');
  page.innerHTML = `
    <p class="eyebrow">Studio kreasi</p>
    <h1 class="page-title">Rancang pola dari satu unit.</h1>
    <p class="lead">Pilih mode, unit, dan warna. Setiap perubahan dapat dibatalkan dan diulang. Simpan rancangan sebagai karya, lalu buka kembali kapan pun. Analisis di bawah kanvas menjelaskan transformasi yang membentuk pola.</p>
    <div id="studioMotifInfo" class="callout"></div>
    <div class="studio-layout">
      <div class="studio-canvas-wrap">
        <canvas id="motifCanvas" width="${STUDIO_SIZE}" height="${STUDIO_SIZE}" aria-label="Kanvas pola"></canvas>
        <div class="inline-actions studio-history">
          <button type="button" class="btn btn-small btn-ghost" id="studioUndo">↶ Batalkan</button>
          <button type="button" class="btn btn-small btn-ghost" id="studioRedo">↷ Ulangi</button>
          <button type="button" class="btn btn-small btn-ghost" id="studioRandom">🎲 Acak</button>
          <button type="button" class="btn btn-small btn-ghost" id="studioReset">Atur ulang</button>
        </div>
        <div class="inline-actions">
          <button type="button" class="btn" id="studioSaveWork">💾 Simpan karya</button>
          <button type="button" class="btn btn-ghost" id="savePng">Unduh PNG ↓</button>
        </div>
        <div id="studioAnalysis" class="callout"></div>
      </div>
      <aside class="panel studio-controls">${studioPanelHtml()}</aside>
    </div>
    <section class="detail-article">
      <h2>Contoh cepat</h2>
      <p>Pilih contoh untuk melihat satu kemungkinan pola, lalu ubah parameternya untuk mengamati perubahannya.</p>
      <div class="inline-actions">
        ${STUDIO_PRESETS.map((preset, k) => `<button type="button" class="btn btn-small btn-ghost" data-preset="${k}">${safe(preset.label)}</button>`).join('')}
      </div>
    </section>
    <section class="detail-article">
      <h2>Karya saya</h2>
      <p class="muted">Karya disimpan di perangkat ini bersama progres belajar.</p>
      <div id="studioWorks" class="works-grid"></div>
    </section>`;

  bindStudioInputs();
  if (studioLastSnapshot === null) studioLastSnapshot = studioSnapshot();
  ensureStudioMotifPhoto();
  syncStudioPanel();
  renderStudioWorks();
  drawStudio();
}

function bindStudioInputs() {
  $$('#page-studio [data-key]').forEach(input => {
    input.addEventListener('input', () => setStudioParam(input.dataset.key, readStudioInput(input)));
    input.addEventListener('change', () => {
      setStudioParam(input.dataset.key, readStudioInput(input));
      studioFlushHistory();
    });
  });
}

function readStudioInput(input) {
  if (input.type === 'checkbox') return input.checked;
  if (input.type === 'range' || input.dataset.type === 'num') return Number(input.value);
  return input.value;
}

function syncStudioPanel() {
  $$('#page-studio [data-key]').forEach(input => {
    const value = studioParams[input.dataset.key];
    if (value === undefined) return;
    if (input.type === 'checkbox') input.checked = Boolean(value);
    else if (input.value !== String(value)) input.value = String(value);
  });
  $$('#page-studio [data-swatch]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.value === studioParams[button.dataset.swatch]));
  });
  syncStudioVisibility();
  syncStudioOutputs();
  updateStudioHistoryButtons();
}

function syncStudioVisibility() {
  const p = studioParams;
  $$('#page-studio [data-show]').forEach(element => {
    const show = element.dataset.show;
    const visible = show === 'photo' ? p.unit === 'photo'
      : show === 'rosette' ? p.mode === 'rosette'
        : show === 'tile' ? p.mode === 'tile' : true;
    element.hidden = !visible;
  });
}

function syncStudioOutputs() {
  const p = studioParams;
  const formats = {
    count: value => `${value}`,
    distance: value => `${value} px`,
    cell: value => `${value} px`,
    scale: value => `${Number(value).toFixed(2)}×`,
    spin: value => `${value}°`,
    stroke: value => `${value} px`
  };
  $$('#page-studio [data-out]').forEach(output => {
    const key = output.dataset.out;
    output.textContent = formats[key] ? formats[key](p[key]) : '';
  });
}

/* ---------- Gambar ---------- */

function withAlpha(hex, alpha) {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function studioTracePath(ctx, kind) {
  if (kind === 'diamond') {
    ctx.moveTo(0, -50); ctx.lineTo(50, 0); ctx.lineTo(0, 50); ctx.lineTo(-50, 0);
    ctx.closePath();
    return;
  }
  if (kind === 'wave') {
    ctx.moveTo(-56, 0);
    ctx.quadraticCurveTo(-28, -55, 0, 0);
    ctx.quadraticCurveTo(28, 55, 56, 0);
    return;
  }
  if (kind === 'star') {
    for (let j = 0; j < 10; j++) {
      const r = j % 2 ? 19 : 42;
      const a = -Math.PI / 2 + j * Math.PI / 5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    return;
  }
  if (kind === 'circle') {
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.moveTo(14, 0);
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    return;
  }
  if (kind === 'sirip') {
    // Bentuk asimetris: sisi atas dan bawah berbeda, sehingga pencerminan terlihat.
    ctx.moveTo(-50, 0);
    ctx.quadraticCurveTo(0, -52, 50, 0);
    ctx.quadraticCurveTo(12, 22, -50, 0);
    ctx.closePath();
    return;
  }
  // bunga / roset (bentuk dasar)
  ctx.moveTo(0, -45);
  ctx.bezierCurveTo(-50, -65, -55, -5, 0, 45);
  ctx.bezierCurveTo(55, -5, 50, -65, 0, -45);
  ctx.closePath();
  ctx.moveTo(0, -25);
  ctx.lineTo(0, 25);
}

function studioPhotoUrl(p) {
  return motifs[p.motifIndex]?.photoUrl || null;
}

function studioLoadImage(url) {
  const existing = studioImages.get(url);
  if (existing) return existing.state === 'ok' ? existing : null;
  const entry = { img: null, state: 'loading', tainted: false };
  studioImages.set(url, entry);
  startStudioImage(entry, url, true);
  return null;
}

// Coba dengan CORS dulu agar kanvas tetap bisa diekspor. Bila server tidak
// mengizinkan, gambar tetap dipakai tetapi ekspor PNG dinonaktifkan.
function startStudioImage(entry, url, withCors) {
  const img = new Image();
  if (withCors) img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    entry.img = img;
    entry.state = 'ok';
    entry.tainted = studioIsTainted(img);
    refreshStudioPreview();
  };
  img.onerror = () => {
    if (withCors) {
      startStudioImage(entry, url, false);
    } else {
      entry.state = 'error';
      refreshStudioPreview();
    }
  };
  img.src = url;
}

// Deteksi langsung: gambar yang tidak mengizinkan CORS membuat kanvas tercemar.
// Cara ini tidak bergantung pada apakah gambar datang dari cache browser.
function studioIsTainted(img) {
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const ctx = probe.getContext('2d');
    ctx.drawImage(img, 0, 0, 1, 1);
    ctx.getImageData(0, 0, 1, 1);
    return false;
  } catch {
    return true;
  }
}

function drawStudioPhoto(ctx, url) {
  if (!url) return false;
  const entry = studioLoadImage(url);
  if (!entry) return false;
  if (entry.tainted) studioCanvasTainted = true;
  const img = entry.img;
  const ratio = Math.min(STUDIO_UNIT_SIZE / img.naturalWidth, STUDIO_UNIT_SIZE / img.naturalHeight);
  const w = img.naturalWidth * ratio;
  const h = img.naturalHeight * ratio;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  return true;
}

function drawStudioUnit(ctx, p) {
  if (p.unit === 'photo' && drawStudioPhoto(ctx, studioPhotoUrl(p))) return;

  const kind = p.unit === 'photo' ? 'flower' : p.unit;
  ctx.save();
  ctx.lineWidth = p.stroke;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = p.color;
  ctx.fillStyle = withAlpha(p.color, 0.22);
  ctx.beginPath();
  studioTracePath(ctx, kind);
  if (p.fill && kind !== 'wave') ctx.fill();
  ctx.stroke();
  if (kind === 'sirip') {
    ctx.beginPath();
    ctx.arc(22, -8, 5, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }
  ctx.restore();
}

function drawStudioRosette(ctx, p) {
  const center = STUDIO_SIZE / 2;
  const n = Math.max(1, Math.round(p.count));
  const spin = p.spin * Math.PI / 180;
  for (let k = 0; k < n; k++) {
    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(k * 2 * Math.PI / n);
    ctx.translate(p.distance, 0);
    // Sumbu x lokal mengarah radial; scale(1,-1) mencerminkan unit terhadap garis itu.
    if (p.mirror && k % 2 === 1) ctx.scale(1, -1);
    ctx.rotate(spin);
    ctx.scale(p.scale, p.scale);
    drawStudioUnit(ctx, p);
    ctx.restore();
  }
}

function drawStudioTiles(ctx, p) {
  const cell = p.cell;
  const s = (cell * 0.82 / STUDIO_UNIT_SIZE) * p.scale;
  const odd = value => ((value % 2) + 2) % 2 === 1;
  const span = Math.ceil(STUDIO_SIZE / cell) + 2;

  for (let row = -2; row < span; row++) {
    for (let col = -2; col < span; col++) {
      const cy = row * cell + cell / 2;
      const cx = col * cell + cell / 2 + (p.tilePattern === 'bata' && odd(row) ? cell / 2 : 0);
      ctx.save();
      if (p.tilePattern === 'refleksi' && odd(col)) {
        // Kolom ganjil = pencerminan unit kolom sebelahnya terhadap garis batas ubin.
        const boundary = col * cell;
        ctx.translate(boundary, 0);
        ctx.scale(-1, 1);
        ctx.translate(-boundary, 0);
        ctx.translate(boundary - cell / 2, cy);
      } else {
        ctx.translate(cx, cy);
        if (p.tilePattern === 'rotasi' && odd(col + row)) ctx.rotate(Math.PI);
      }
      ctx.scale(s, s);
      drawStudioUnit(ctx, p);
      ctx.restore();
    }
  }
}

function drawStudioGrid(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 120, 120, 0.18)';
  ctx.lineWidth = 1;
  for (let x = 36; x < STUDIO_SIZE; x += 36) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, STUDIO_SIZE); ctx.stroke();
  }
  for (let y = 36; y < STUDIO_SIZE; y += 36) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(STUDIO_SIZE, y); ctx.stroke();
  }
  ctx.restore();
}

function drawStudioAxes(ctx, p) {
  const center = STUDIO_SIZE / 2;
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(200, 40, 40, 0.6)';
  ctx.lineWidth = 1.5;
  if (p.mode === 'rosette') {
    const n = Math.max(1, Math.round(p.count));
    for (let k = 0; k < n; k++) {
      const a = k * 2 * Math.PI / n;
      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.lineTo(center + Math.cos(a) * center * 1.4, center + Math.sin(a) * center * 1.4);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(200, 40, 40, 0.9)';
    ctx.beginPath();
    ctx.arc(center, center, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (let x = 0; x <= STUDIO_SIZE; x += p.cell) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, STUDIO_SIZE); ctx.stroke();
    }
    for (let y = 0; y <= STUDIO_SIZE; y += p.cell) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(STUDIO_SIZE, y); ctx.stroke();
    }
  }
  ctx.restore();
}

function studioAnalysisText(p) {
  if (p.mode === 'tile') {
    const notes = {
      translasi: 'Semua unit berorientasi sama, sehingga setiap unit adalah translasi dari unit lain.',
      refleksi: 'Unit di kolom ganjil adalah pencerminan unit di kolom sebelahnya terhadap garis batas ubin.',
      rotasi: 'Unit pada petak ganjil diputar 180° terhadap pusatnya.',
      bata: 'Pada baris ganjil, unit digeser setengah ubin ke kanan.'
    };
    return `Kisi persegi dengan sisi ${p.cell} px. Vektor translasi dasar (${p.cell}, 0) dan (0, ${p.cell}). ${notes[p.tilePattern] || ''}`;
  }

  const n = Math.max(1, Math.round(p.count));
  const step = 360 / n;
  const stepText = `${Number(step.toFixed(1))}°`;
  let text = `${n} unit dengan sudut ${stepText} antarunit.`;
  if (!p.mirror) {
    text += ` Setiap unit adalah salinan putar, sehingga pola tidak berubah jika diputar ${stepText} terhadap pusat: simetri putar tingkat ${n}.`;
  } else if (n % 2 === 0) {
    const repeat = Number((2 * step).toFixed(1));
    text += ` Unit ganjil dicerminkan terhadap garis radialnya, sehingga pola berulang setiap dua unit, yaitu ${repeat}°.`;
  } else {
    text += ' Dengan jumlah unit ganjil, pencerminan bergantian tidak berulang rapi di sekeliling lingkaran.';
  }
  if (p.spin) text += ` Putaran unit ${p.spin}° tidak mengubah sudut antarunit.`;
  return text;
}

function studioInfoText(p) {
  if (p.unit !== 'photo') {
    return 'Pilih “Foto motif dari galeri” pada Unit dasar untuk memakai foto. Dari kartu galeri, tekan 🎨 Studio agar motif langsung terpilih.';
  }
  const m = motifs[p.motifIndex];
  if (!m) return 'Motif belum dipilih.';
  if (m.photoState === 'found' && m.photo) {
    const note = m.photo.match === 'terkait' ? ' (terkait, bukan foto motif khusus)' : '';
    return `Foto motif: ${m.name} · ${sourceLabel(m.photo)}${note}.`;
  }
  if (!m.photoState || m.photoState === 'loading') {
    return `Foto untuk ${m.name} sedang dicari. Bentuk bunga dipakai sementara.`;
  }
  return `Foto untuk ${m.name} belum tersedia. Bentuk bunga dipakai sementara; pilih motif lain atau coba lagi di galeri.`;
}

function syncStudioInfo() {
  const box = $('#studioMotifInfo');
  if (box) box.textContent = studioInfoText(studioParams);
}

let studioCanvasTainted = false;

function drawStudio() {
  let canvas = $('#motifCanvas');
  if (!canvas) return;
  // Kanvas yang pernah digambari foto tercemar tidak bisa diekspor lagi.
  // Ganti dengan kanvas baru yang masih bersih sebelum menggambar ulang.
  if (studioCanvasTainted) {
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
    studioCanvasTainted = false;
  }
  const ctx = canvas.getContext('2d');
  const p = studioParams;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = p.background;
  ctx.fillRect(0, 0, STUDIO_SIZE, STUDIO_SIZE);
  if (p.grid) drawStudioGrid(ctx);
  if (p.mode === 'tile') drawStudioTiles(ctx, p);
  else drawStudioRosette(ctx, p);
  if (p.axes) drawStudioAxes(ctx, p);

  const note = $('#studioAnalysis');
  if (note) note.textContent = studioAnalysisText(p);
  syncStudioInfo();
}

function refreshStudioPreview() {
  if ($('#motifCanvas')) drawStudio();
}

function ensureStudioMotifPhoto() {
  if (studioParams.unit !== 'photo') return;
  const m = motifs[studioParams.motifIndex];
  if (m && !['found', 'missing', 'error'].includes(m.photoState)) {
    requestMotifPhotos(studioParams.motifIndex);
  }
}

// Dipanggil dari galeri: memilih motif dan memakai fotonya sebagai unit.
function studioUsePhotoOf(i) {
  studioMotifIndex = i;
  studioFlushHistory();
  studioParams = { ...studioParams, unit: 'photo', motifIndex: i };
  studioFlushHistory();
  requestMotifPhotos(i);
}

/* ---------- Ekspor, acak, dan karya ---------- */

function studioRandomPatch() {
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const units = STUDIO_UNITS.map(unit => unit[0]).filter(unit => unit !== 'photo');
  return {
    mode: pick(['rosette', 'tile']),
    unit: pick(units),
    count: 3 + Math.floor(Math.random() * 10),
    distance: 120 + Math.floor(Math.random() * 90),
    mirror: Math.random() < 0.5,
    tilePattern: pick(['translasi', 'refleksi', 'rotasi', 'bata']),
    cell: 90 + Math.floor(Math.random() * 70),
    scale: Number((0.7 + Math.random() * 0.7).toFixed(2)),
    spin: Math.floor(Math.random() * 72) * 5,
    color: pick(STUDIO_COLORS),
    background: pick(['#f8edda', '#ffffff'])
  };
}

function studioExportBlob() {
  const canvas = $('#motifCanvas');
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('blob kosong'))), 'image/png');
    } catch (error) {
      reject(error);
    }
  });
}

async function studioSavePng() {
  const url = studioPhotoUrl(studioParams);
  const entry = studioParams.unit === 'photo' && url ? studioImages.get(url) : null;
  if (entry?.tainted) {
    toast('Foto dari sumber ini membatasi ekspor PNG. Pilih bentuk dasar atau foto dari Wikimedia Commons.');
    return;
  }
  try {
    const blob = await studioExportBlob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'karya-anyaman-semesta.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    toast('PNG diunduh');
  } catch {
    toast('Kanvas tidak dapat diekspor karena sumber foto membatasi akses. Pilih bentuk dasar atau foto dari Wikimedia Commons.');
  }
}

function studioPreviewDataUrl() {
  try {
    const source = $('#motifCanvas');
    const copy = document.createElement('canvas');
    copy.width = 240;
    copy.height = 240;
    copy.getContext('2d').drawImage(source, 0, 0, 240, 240);
    return copy.toDataURL('image/jpeg', 0.82);
  } catch {
    return null;
  }
}

function studioSaveWork() {
  const suggested = `Karya ${(state.works || []).length + 1}`;
  const name = (prompt('Beri nama karya ini:', suggested) || '').trim();
  if (!name) return;

  const work = {
    id: String(Date.now()),
    name: name.slice(0, 60),
    date: new Date().toLocaleDateString('id-ID'),
    params: { ...studioParams },
    preview: studioPreviewDataUrl()
  };
  state.works = [...(state.works || []), work].slice(-STUDIO_WORKS_LIMIT);
  try {
    state.score += 5;
    save();
    awardBadges();
  } catch {
    toast('Penyimpanan perangkat penuh. Hapus beberapa karya lama.');
    return;
  }
  renderStudioWorks();
  toast('Karya disimpan · +5 poin');
}

function studioOpenWork(id) {
  const work = (state.works || []).find(item => String(item.id) === String(id));
  if (!work || !work.params) {
    toast('Karya lama ini tidak memiliki data parameter dan tidak dapat dibuka.');
    return;
  }
  studioApplyPatch({ ...STUDIO_DEFAULTS, ...work.params });
  toast(`Karya “${work.name}” dibuka`);
}

function studioDeleteWork(id) {
  const work = (state.works || []).find(item => String(item.id) === String(id));
  if (!work || !confirm(`Hapus karya “${work.name}”?`)) return;
  state.works = state.works.filter(item => item !== work);
  save();
  renderStudioWorks();
}

function renderStudioWorks() {
  const box = $('#studioWorks');
  if (!box) return;
  const works = state.works || [];

  let changed = false;
  works.forEach((work, k) => {
    if (work.id === undefined) {
      work.id = `lama-${k}`;
      changed = true;
    }
  });
  if (changed) save();

  box.innerHTML = works.length
    ? works.slice().reverse().map(work => `
        <article class="work-card">
          ${work.preview
            ? `<img src="${safe(work.preview)}" alt="Pratinjau ${safe(work.name)}">`
            : '<div class="work-empty">Tanpa pratinjau</div>'}
          <div class="work-body">
            <b>${safe(work.name)}</b>
            <small>${safe(work.date || '')}</small>
            <div class="inline-actions">
              <button type="button" class="btn btn-small" data-open-work="${safe(work.id)}" ${work.params ? '' : 'disabled'}>Buka</button>
              <button type="button" class="btn btn-small btn-ghost" data-delete-work="${safe(work.id)}">Hapus</button>
            </div>
          </div>
        </article>`).join('')
    : '<p class="muted">Belum ada karya tersimpan. Rancang pola, lalu tekan “Simpan karya”.</p>';
}

/* ---------- Kejadian tombol Studio (sekali, di dokumen) ---------- */

document.addEventListener('click', event => {
  const button = event.target.closest('#page-studio button');
  if (!button) return;

  if (button.dataset.swatch) {
    setStudioParam(button.dataset.swatch, button.dataset.value);
    studioFlushHistory();
    syncStudioPanel();
    return;
  }
  if (button.dataset.preset !== undefined) {
    studioApplyPatch(STUDIO_PRESETS[Number(button.dataset.preset)].patch);
    return;
  }
  if (button.dataset.openWork) {
    studioOpenWork(button.dataset.openWork);
    return;
  }
  if (button.dataset.deleteWork) {
    studioDeleteWork(button.dataset.deleteWork);
    return;
  }

  switch (button.id) {
    case 'studioUndo': studioUndoStep(); break;
    case 'studioRedo': studioRedoStep(); break;
    case 'studioRandom': studioApplyPatch(studioRandomPatch()); break;
    case 'studioReset': studioApplyPatch({ ...STUDIO_DEFAULTS }); break;
    case 'studioSaveWork': studioSaveWork(); break;
    case 'savePng': studioSavePng(); break;
    default: break;
  }
});
