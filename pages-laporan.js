// Laporan Harian: pilih proyek & hari, form 2 langkah, daftar, detail, foto, dan S-Curve.

const CUACA = { Cerah: ['sun-fill', 'amber'], Mendung: ['cloud-sun-fill', 'gray'], Hujan: ['cloud-rain-heavy-fill', 'blue'] };
const cuacaIcon = (v) => icon(...CUACA[v]);
const WAKTU = [['cuaca_pagi', 'Pagi, 08.00–12.00'], ['cuaca_siang', 'Siang, 13.00–18.00'], ['cuaca_malam', 'Malam, 19.00–22.00']];

const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const cents = (v) => Math.round((Number(v) || 0) * 100);
const newId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const lines = (text) => String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);
const numbered = (text) => lines(text).length ? `<ol>${lines(text).map((l) => `<li>${esc(l)}</li>`).join('')}</ol>` : '<p class="muted">—</p>';

function badgeHtml(b) {
  const [cls, label] = {
    tambah: ['bad', `${icon('plus-circle-fill', 'red')} +${b.n} hari`], cepat: ['ok', `${icon('lightning-charge-fill', 'green')} −${b.n} hari`],
    selesai: ['ok', `${icon('check-circle-fill', 'green')} Selesai`], terlambat: ['warn', `${icon('exclamation-triangle-fill', 'orange')} Terlambat`],
    berjalan: ['info', `${icon('play-circle-fill', 'blue')} Berjalan`]
  }[b.kode];
  return `<span class="badge ${cls}">${label}</span>`;
}
const badgeNote = (b, hari) => ({
  tambah: `Pekerjaan belum 100% padahal jadwal sudah habis. Laporan harian dilanjutkan +${b.n} hari di luar perencanaan. Perencanaan tidak diubah.`,
  cepat: `Pekerjaan selesai ${b.n} hari lebih cepat dari jadwal. Laporan harian dihentikan di hari ke-${hari}. Perencanaan tidak diubah.`
}[b.kode] || '');

const selisih = (c) => `<span class="${c < 0 ? 'minus' : 'plus'}">${c < 0 ? `${icon('caret-down-fill')} −` : c > 0 ? `${icon('caret-up-fill')} +` : `${icon('check-lg')} `}${fmtNum(Math.abs(c) / 100)}</span>`;

// Tabel progres: tetap berbentuk tabel; di HP digeser ke samping dengan kolom Pekerjaan tetap terlihat.
function progressTable(rows, editable) {
  const td = (label, html, attr = '') => `<td data-label="${label}" ${attr}>${html}</td>`;
  const body = rows.map((r) => {
    const aktual = cents(r.sd_kemarin) + cents(r.hari_ini);
    const input = editable
      ? `<input name="progress.${esc(r.id_item)}" data-item="${esc(r.id_item)}" inputmode="decimal" aria-label="Hari ini, ${esc(r.nama_pekerjaan)}"
           value="${r.hari_ini ? esc(String(r.hari_ini).replace('.', ',')) : ''}" placeholder="0" ${cents(r.maks) === 0 ? 'disabled' : ''}>
         <div class="hint">Sisa bisa diisi: ${fmtNum(r.maks)}%</div>`
      : `${fmtNum(r.hari_ini)}`;
    return `<tr data-row="${esc(r.id_item)}">
      <th scope="row">${esc(r.nama_pekerjaan)}</th>${td('Bobot', fmtNum(r.bobot))}${td('s.d. kemarin', fmtNum(r.sd_kemarin))}
      ${td('Hari ini', input, 'class="today"')}${td('Aktual', fmtNum(aktual / 100), 'data-aktual')}
      ${td('Target', fmtNum(r.target))}${td('Selisih', selisih(aktual - cents(r.target)), 'data-selisih')}</tr>`;
  }).join('');
  return `<p class="muted progres-note">Semua angka dalam persen dari total proyek. Geser tabel ke samping untuk melihat semua kolom.</p>
    <div class="progres-scroll" tabindex="0" role="region" aria-label="Tabel progres pekerjaan"><table class="progres">
    <thead><tr>${['Pekerjaan', 'Bobot', 's.d. kemarin', 'Hari ini', 'Aktual', 'Target', 'Selisih'].map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${body}</tbody><tfoot data-total>${totalRow(rows)}</tfoot></table></div>`;
}

function totalsOf(rows) {
  const sum = (k) => rows.reduce((s, r) => s + cents(r[k]), 0);
  const t = { bobot: sum('bobot'), sd: sum('sd_kemarin'), hari: sum('hari_ini'), target: Math.min(sum('target'), 10000) };
  t.aktual = Math.min(t.sd + t.hari, 10000);
  return t;
}

function totalRow(rows) {
  const t = totalsOf(rows);
  const cell = (label, v) => `<td data-label="${label}">${v}</td>`;
  return `<tr><th scope="row">Total</th>${cell('Bobot', fmtNum(t.bobot / 100))}${cell('s.d. kemarin', fmtNum(t.sd / 100))}
    ${cell('Hari ini', fmtNum(t.hari / 100))}${cell('Aktual', fmtNum(t.aktual / 100))}${cell('Target', fmtNum(t.target / 100))}${cell('Selisih', selisih(t.aktual - t.target))}</tr>`;
}

let chartLib;
function loadChart() {
  chartLib ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.js';
    s.onload = resolve;
    s.onerror = () => { chartLib = null; s.remove(); reject(new Error('Grafik gagal dimuat. Periksa koneksi.')); };
    document.head.append(s);
  });
  return chartLib;
}

async function drawCurve(box, kurva, aktual = kurva.aktual) {
  try { await loadChart(); } catch (err) { box.innerHTML = errorBox(err.message); return; }
  if (!box.isConnected) return;
  box._chart?.destroy();
  box.innerHTML = '<canvas role="img" aria-label="Grafik S-Curve rencana dan aktual per hari"></canvas>';
  const line = (label, data, color, extra) => ({ label, data, borderColor: color, backgroundColor: color, borderWidth: 2, ...extra });
  Chart.defaults.color = theme.dark ? '#CBD5E1' : '#475569';
  Chart.defaults.borderColor = theme.dark ? '#334155' : '#E2E8F0';
  box._chart = new Chart(box.firstChild, {
    type: 'line',
    data: {
      labels: kurva.rencana.map((_, d) => d),
      datasets: [line('Rencana', kurva.rencana, '#2563EB', { pointRadius: 0 }), line('Aktual', aktual, '#F97316', {
        pointRadius: 3, spanGaps: true,
        segment: { borderDash: (c) => (c.p1DataIndex - c.p0DataIndex > 1 ? [6, 4] : undefined) }
      })]
    },
    options: {
      animation: false, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      scales: { x: { title: { display: true, text: 'Hari ke-' } }, y: { min: 0, max: 100, title: { display: true, text: '%' } } },
      plugins: { tooltip: { callbacks: {
        title: (items) => { const d = Number(items[0].label); return d ? `Hari ke-${d} · ${fmtDate(addDays(kurva.mulai, d - 1))}` : 'Awal'; },
        label: (c) => `${c.dataset.label}: ${fmtNum(c.parsed.y)}%`
      } } }
    }
  });
}

/* ---------- Foto ---------- */

const MAX_BYTES = 100 * 1024;

async function compressPhoto(file) {
  if (/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)) throw new Error('Format HEIC belum didukung. Ubah ke JPG di pengaturan kamera HP.');
  if (!file.size || !/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('File tidak dikenali sebagai gambar.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error('File tidak dikenali sebagai gambar.'); });
    const canvas = document.createElement('canvas');
    for (let side = 1600; side >= 480; side = Math.round(side * 0.8)) {
      const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      for (const q of [0.82, 0.7, 0.58, 0.46]) {
        const data = canvas.toDataURL('image/jpeg', q);
        if ((data.length - data.indexOf(',') - 1) * 0.75 <= MAX_BYTES) return data;
      }
    }
    throw new Error('Foto masih terlalu besar. Coba pilih foto lain.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

const photoTile = (key, src, rot, extra = '', actions = true) => `<figure data-photo="${esc(key)}">
  <div class="thumb">${src ? `<img src="${src}" alt="Foto dokumentasi" style="transform:rotate(${rot}deg)">` : '<div class="skeleton"></div>'}</div>
  ${extra}${actions ? `<div class="row"><button type="button" class="icon-btn" data-rotate aria-label="Putar 90 derajat">${icon('arrow-clockwise', 'blue')}</button>
  <button type="button" class="icon-btn" data-drop aria-label="Hapus foto">${icon('trash-fill', 'red')}</button></div>` : ''}</figure>`;

// Foto privat di Drive, jadi diambil lewat API satu per satu.
async function loadPhotos(root, photos) {
  for (const f of photos) {
    if (!root.isConnected) return;
    const thumb = () => $(`[data-photo="${f.id_foto}"] .thumb`, root);
    try {
      f.src ??= 'data:image/jpeg;base64,' + (await api('laporan.foto.get', { id_foto: f.id_foto })).base64;
      if (thumb()) thumb().innerHTML = `<img src="${f.src}" alt="Foto dokumentasi ${esc(f.nama_file)}" style="transform:rotate(${f.rotasi}deg)">`;
    } catch {
      if (thumb()) thumb().innerHTML = '<span class="hint">Gagal memuat</span>';
    }
  }
}

/* ---------- Draft lokal (tanpa foto) ---------- */

const drafts = {
  prefix: () => `draft:laporan:${store.session.user.id_user}:`,
  get(key) { try { return JSON.parse(localStorage.getItem(this.prefix() + key)); } catch { return null; } },
  set(key, v) { try { localStorage.setItem(this.prefix() + key, JSON.stringify(v)); return true; } catch { return false; } },
  remove(key) { try { localStorage.removeItem(this.prefix() + key); } catch { /* abaikan */ } },
  newOnes() {
    try {
      const p = this.prefix();
      return Object.keys(localStorage).filter((k) => k.startsWith(p)).map((k) => ({ key: k.slice(p.length), ...JSON.parse(localStorage.getItem(k)) }))
        .filter((d) => d.baru);
    } catch { return []; }
  }
};

/* ---------- Daftar ---------- */

App.route(/^\/laporan$/, 'Laporan Harian', 'beranda', (view) => {
  const range = { tanggal_dari: '', tanggal_sampai: '' };
  const reload = listView(view, {
    action: 'laporan.list',
    placeholder: 'Cari judul proyek…',
    empty: ['Belum ada laporan.', 'Buat laporan pertama agar progres proyek tercatat.'],
    addHref: can('laporan.isi') ? '#/laporan/baru' : null,
    addLabel: 'Buat Laporan',
    params: () => range,
    filters: `<div class="card"><div class="grid2">${field('tanggal_dari', 'Dari', '', { type: 'date' })}${field('tanggal_sampai', 'Sampai', '', { type: 'date' })}</div>
      <div class="actions" style="margin-top:0">${[['0', 'Hari ini'], ['7', '7 hari terakhir'], ['bulan', 'Bulan ini'], ['', 'Semua']]
        .map(([v, l]) => `<button type="button" class="btn alt" data-range="${v}">${l}</button>`).join('')}</div></div>`,
    card: (r) => `<a class="card" href="#/laporan/${encodeURIComponent(r.id)}">
      <div class="row"><strong>${fmtDate(r.tanggal)}</strong>${badgeHtml(r.badge)}</div>
      <h3>${esc(r.judul_proyek)}</h3><div class="muted">${esc(r.nama_instansi)} · Hari ke-${r.hari_ke}</div>
      ${progressBar(r.aktual)}<div class="muted">Progres aktual ${fmtNum(r.aktual)}%</div></a>`
  });
  const from = $('[name=tanggal_dari]', view);
  const to = $('[name=tanggal_sampai]', view);
  bindDates(view);
  const apply = () => {
    range.tanggal_dari = from.value;
    range.tanggal_sampai = to.value;
    [from, to].forEach((i) => { i.nextElementSibling.textContent = i.value ? fmtDate(i.value) : ''; });
    reload(true);
  };
  [from, to].forEach((i) => i.addEventListener('change', apply));
  $$('[data-range]', view).forEach((b) => b.addEventListener('click', () => {
    const v = b.dataset.range;
    const today = todayIso();
    from.value = v === '' ? '' : v === 'bulan' ? today.slice(0, 8) + '01' : addDays(today, v === '7' ? -6 : 0);
    to.value = v === '' ? '' : today;
    apply();
  }));
});

/* ---------- Detail ---------- */

App.route(/^\/laporan\/(LAP-[\w-]+)$/, 'Detail Laporan', 'beranda', async (view, id) => {
  view.innerHTML = skeleton();
  const d = await api('laporan.get', { id });
  if (!view.isConnected) return;
  const note = badgeNote(d.badge, d.hari_ke);
  view.innerHTML = `
    <div class="card"><div class="row"><strong>${fmtDate(d.tanggal)}</strong>${badgeHtml(d.badge)}</div>
      <h3>${esc(d.judul_proyek)}</h3><div class="muted">${esc(d.nama_instansi)}</div>
      ${progressBar(d.aktual)}<div class="muted">Progres aktual ${fmtNum(d.aktual)}%</div></div>
    ${note ? `<div class="info-box">${esc(note)}</div>` : ''}
    ${d.peringatan.map((w) => `<div class="info-box">${icon('info-circle-fill', 'blue')} ${esc(w)}</div>`).join('')}
    <h2>Progres</h2>${progressTable(d.rows, false)}
    <h2>Cuaca</h2><div class="card">${WAKTU.map(([k, l]) => `<div class="row"><span>${l}</span><strong>${d.header[k] ? `${cuacaIcon(d.header[k])} ${d.header[k]}` : '—'}</strong></div>`).join('')}</div>
    <h2>Aktivitas hari ini</h2><div class="card">${numbered(d.header.aktivitas_hari_ini)}</div>
    <h2>Aktivitas hari berikutnya</h2><div class="card">${numbered(d.header.aktivitas_besok)}</div>
    <h2>Dokumentasi</h2>${d.foto.length ? `<div class="photos">${d.foto.map((f) => photoTile(f.id_foto, '', f.rotasi, '', false)).join('')}</div>` : '<p class="muted">Tidak ada foto.</p>'}
    <h2>Durasi proyek</h2>${durationCard(d)}
    <h2>S-Curve</h2><div class="card chart" data-chart></div>
    <div class="actions">${can('cetak.laporan') ? `<a class="btn" href="#/cetak/${encodeURIComponent(id)}">${icon('printer-fill')} Cetak / unduh</a>` : ''}${can('laporan.isi') ? `<a class="btn alt" href="#/laporan/${encodeURIComponent(id)}/ubah">Ubah</a>` : ''}
      ${can('laporan.hapus') ? '<button type="button" class="btn alt danger" data-del>Hapus</button>' : ''}</div>`;
  drawCurve($('[data-chart]', view), d.kurva);
  loadPhotos(view, d.foto);
  $('[data-del]', view)?.addEventListener('click', async () => {
    if (!await confirmSheet(`Hapus laporan ${fmtDate(d.tanggal)}?`, `Data progres, cuaca, aktivitas, dan ${d.foto.length} foto akan terhapus. Tindakan ini tidak bisa dibatalkan.`)) return;
    try { await api('laporan.delete', { id }); drafts.remove(id); toast('Laporan dihapus.'); location.hash = '#/laporan'; }
    catch (err) { toast(err.message); }
  });
});

const durationCard = (d) => `<div class="card">${[
  ['Total durasi', `${d.total_durasi} hari`], ['Tanggal mulai kerja', fmtDate(d.tanggal_mulai)], ['Tanggal selesai kerja', fmtDate(d.tanggal_selesai)],
  ['Hari ke-', d.hari_ke], ['Sisa waktu', d.sisa_waktu < 0 ? `${d.sisa_waktu} hari (lewat jadwal)` : `${d.sisa_waktu} hari`]
].map(([k, v]) => `<div class="row"><span>${k}</span><strong>${v}</strong></div>`).join('')}</div>`;

/* ---------- Wizard ---------- */

App.route(/^\/laporan\/baru$/, 'Buat Laporan', 'beranda', (view) => {
  view.innerHTML = '<div data-drafts></div><p class="muted">Pilih proyek yang sedang berjalan.</p><div data-body></div>';
  const box = $('[data-drafts]', view);
  box.innerHTML = drafts.newOnes().map((d) => `<div class="info-box">${icon('pencil-square', 'orange')} Ada draft: <strong>${esc(d.judul)}</strong>, ${fmtDate(d.tanggal)}
    <div class="actions"><button type="button" class="btn" data-resume="${esc(d.key)}">Lanjutkan</button>
    <button type="button" class="btn alt danger" data-discard="${esc(d.key)}">Buang</button></div></div>`).join('');
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.discard) { drafts.remove(b.dataset.discard); b.closest('.info-box').remove(); return; }
    const d = drafts.get(b.dataset.resume);
    location.hash = `#/laporan/proyek/${d.id_perencanaan}/${d.tanggal}`;
  });
  listView($('[data-body]', view), {
    action: 'laporan.proyek',
    placeholder: 'Cari judul proyek atau instansi…',
    empty: ['Tidak ada proyek yang sedang berjalan.', 'Proyek tampil di sini setelah tanggal mulai bekerja tiba dan progresnya belum 100%.'],
    card: (p) => `<a class="card" href="#/laporan/proyek/${encodeURIComponent(p.id)}">
      <div class="row"><h3>${icon('kanban-fill', 'blue')} ${esc(p.judul_proyek)}</h3>${icon('chevron-right', 'gray')}</div>
      <div class="muted">${esc(p.nama_instansi)} · Hari ke-${p.hari_ke} dari ${p.total_durasi}</div>
      ${progressBar(p.aktual)}<div class="muted">Progres aktual ${fmtNum(p.aktual)}%</div>
      ${p.sudah_hari_ini ? `<span class="badge ok">${icon('check-circle-fill', 'green')} Hari ini sudah diisi</span>`
        : `<span class="badge warn">${icon('hourglass-split', 'orange')} Hari ini belum diisi</span>`}</a>`
  });
}, { guard: () => can('laporan.isi') });

// Kartu per hari: hijau = sudah diisi, putih = belum.
App.route(/^\/laporan\/proyek\/([\w-]+)$/, 'Laporan per Hari', 'beranda', async (view, idProyek) => {
  const state = { page: 0, pageSize: 10 };
  let rows = [];
  view.innerHTML = `<div data-head></div><div data-list>${skeleton()}</div>`;
  const list = $('[data-list]', view);

  async function load() {
    list.innerHTML = skeleton();
    try {
      const data = await api('laporan.hari', { id_perencanaan: idProyek, ...state });
      if (!list.isConnected) return;
      state.page = data.page;
      rows = data.rows;
      $('[data-head]', view).innerHTML = `<div class="card"><h3>${esc(data.proyek.judul_proyek)}</h3>
        <div class="muted">${esc(data.proyek.nama_instansi)} · ${data.proyek.terisi} hari sudah diisi</div>
        <div class="legend"><span><i class="swatch filled"></i> Sudah diisi</span><span><i class="swatch"></i> Belum diisi</span></div></div>`;
      const draftDates = new Set(drafts.newOnes().filter((d) => d.id_perencanaan === idProyek).map((d) => d.tanggal));
      list.innerHTML = rows.map((d, n) => {
        const status = d.id ? `${icon('check-circle-fill', 'green')} Sudah diisi · ${fmtNum(d.aktual)}%`
          : d.terkunci ? `${icon('lock-fill', 'gray')} ${esc(d.terkunci)}`
          : draftDates.has(d.tanggal) ? `${icon('pencil-square', 'orange')} Draft belum disimpan` : `${icon('circle', 'gray')} Belum diisi`;
        return `<button type="button" class="card day-card ${d.id ? 'filled' : ''}" data-n="${n}" ${d.terkunci ? 'disabled' : ''}>
          <span class="row"><strong>Hari ke-${d.hari_ke}</strong>${d.hari_ini ? '<span class="badge info">Hari ini</span>' : ''}</span>
          <span>${fmtDate(d.tanggal)}</span><span class="muted">${status}</span></button>`;
      }).join('') + pager(data);
    } catch (err) {
      list.innerHTML = errorBox(err.message) + '<button type="button" class="btn alt" data-retry>Coba lagi</button>';
    }
  }

  list.addEventListener('change', (e) => {
    if (e.target.matches('[data-size]')) { state.pageSize = Number(e.target.value); state.page = 0; load(); }
  });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-prev]')) { state.page--; load(); return; }
    if (b.matches('[data-next]')) { state.page++; load(); return; }
    if (b.matches('[data-retry]')) { load(); return; }
    const d = rows[b.dataset.n];
    location.hash = d.id ? `#/laporan/${d.id}/ubah` : `#/laporan/proyek/${idProyek}/${d.tanggal}`;
  });
  await load();
});

App.route(/^\/laporan\/(LAP-[\w-]+)\/ubah$/, 'Ubah Laporan', 'beranda', async (view, id) => {
  view.innerHTML = skeleton();
  const data = await api('laporan.prepare', { id });
  if (view.isConnected) wizard(view, data, { id, baru: false });
}, { guard: () => can('laporan.isi') });

App.route(/^\/laporan\/proyek\/([\w-]+)\/(\d{4}-\d{2}-\d{2})$/, 'Buat Laporan', 'beranda', async (view, idProyek, tanggal) => {
  view.innerHTML = skeleton();
  await openReport(view, idProyek, tanggal);
}, { guard: () => can('laporan.isi') });

// Buka form laporan baru untuk satu proyek & tanggal (memulihkan draft bila ada).
async function openReport(view, idProyek, tanggal) {
  const draft = drafts.newOnes().find((d) => d.id_perencanaan === idProyek && d.tanggal === tanggal);
  const id = draft?.id ?? newId('LAP');
  let data;
  try {
    data = await api('laporan.prepare', { id_perencanaan: idProyek, tanggal });
  } catch (err) {
    if (err.code !== 'DUPLICATE') throw err;
    // Simpan sebelumnya sampai ke server tetapi balasannya putus: lanjutkan sebagai ubah.
    if (draft && err.field === draft.id) data = await api('laporan.prepare', { id: draft.id });
    else { drafts.remove(id); location.replace(`#/laporan/${err.field}/ubah`); return; }
  }
  if (view.isConnected) wizard(view, data, { id, baru: true });
}

function wizard(view, data, { id, baru }) {
  const key = id;
  const draft = drafts.get(key);
  const h = { ...(data.header ?? {}), ...(draft?.header ?? {}) };
  const rows = data.rows.map((r) => ({ ...r, raw: draft?.progress?.[r.id_item] }));
  const existing = data.foto;
  const queue = []; // foto baru yang belum diunggah
  let isNew = baru && !data.header;
  let step = 2;

  const weather = ([name, label]) => `<fieldset class="field weather"><legend>${label} WIB</legend>
    ${['', ...Object.keys(CUACA)].map((v) => `<label><input type="radio" name="${name}" value="${v}" ${(h[name] || '') === v ? 'checked' : ''}>
      <span>${v ? cuacaIcon(v) : icon('dash-circle', 'gray')}${v || 'Kosong'}</span></label>`).join('')}</fieldset>`;
  const activity = (name, label) => `${field(name, label, h[name], { type: 'textarea', attrs: 'maxlength="5000"', hint: 'Satu baris = satu poin.' })}
    <div class="preview" data-preview="${name}"></div>`;

  view.innerHTML = `<form>
    <div class="card"><div class="hint" data-step-label></div><h3>${esc(data.judul_proyek)}</h3>
      <div class="muted">${fmtDate(data.tanggal)} · Hari ke-${data.hari_ke} · Sisa waktu ${data.sisa_waktu} hari</div></div>
    ${draft ? `<div class="info-box">${icon('pencil-square', 'orange')} Draft di perangkat ini dipulihkan. Foto perlu dipilih ulang.<div class="actions"><button type="button" class="btn alt" data-reset>Buang draft</button></div></div>` : ''}
    ${data.peringatan.map((w) => `<div class="info-box">${icon('info-circle-fill', 'blue')} ${esc(w)}</div>`).join('')}
    <div data-error></div>
    <section data-step="2"><h2>Progres</h2>${progressTable(rows, true)}<h2>Cuaca</h2><div class="card">${WAKTU.map(weather).join('')}</div></section>
    <section data-step="3" hidden>
      <h2>Aktivitas</h2><div class="card">${activity('aktivitas_hari_ini', 'Aktivitas hari ini')}${activity('aktivitas_besok', 'Aktivitas hari berikutnya')}</div>
      <h2>Dokumentasi</h2><div class="card">
        <div class="actions" style="margin-top:0">
          <label class="btn">${icon('camera-fill')} Ambil Foto<input type="file" accept="image/*" capture="environment" class="visually-hidden" data-file></label>
          <label class="btn alt">${icon('images')} Pilih dari Galeri<input type="file" accept="image/jpeg,image/png,image/webp,.heic,.heif" multiple class="visually-hidden" data-file></label></div>
        <div data-photo-status aria-live="polite"></div><div class="photos" data-photos></div></div>
      <h2>Durasi proyek</h2>${durationCard(data)}
      <h2>S-Curve</h2><div class="card chart" data-chart></div>
    </section>
    <div class="sticky"><div style="gap:8px">
      <button type="button" class="btn alt" data-prev>Kembali</button>
      <button type="button" class="btn block" data-next>Lanjut</button>
      <button type="submit" class="btn block">Simpan</button></div></div>
  </form>`;
  const form = $('form', view);

  // Pulihkan angka draft (teks mentah, boleh memakai koma).
  rows.forEach((r) => {
    if (r.raw === undefined) return;
    const input = $(`[data-item="${r.id_item}"]`, form);
    if (input) input.value = r.raw;
    r.hari_ini = parseNum(r.raw) || 0;
  });

  function refreshRow(r) {
    const tr = $(`[data-row="${r.id_item}"]`, form);
    const aktual = cents(r.sd_kemarin) + cents(r.hari_ini);
    $('[data-aktual]', tr).textContent = fmtNum(aktual / 100);
    $('[data-selisih]', tr).innerHTML = selisih(aktual - cents(r.target));
    $('[data-total]', form).innerHTML = totalRow(rows);
  }
  rows.forEach(refreshRow);

  const preview = () => $$('[data-preview]', form).forEach((box) => {
    const list = lines(form.elements[box.dataset.preview].value);
    box.innerHTML = list.length ? `<div class="hint">Akan tampil di PDF:</div>${numbered(list.join('\n'))}` : '';
  });
  preview();

  function curveNow() {
    const t = totalsOf(rows);
    const today = t.hari / 100;
    const aktual = data.kurva.aktual.map((v, d) => (d > data.hari_ke && v !== null ? Math.min(v + today, 100) : v));
    aktual[data.hari_ke] = t.aktual / 100;
    drawCurve($('[data-chart]', form), data.kurva, aktual);
  }

  function show(n) {
    step = n;
    $$('[data-step]', form).forEach((s) => { s.hidden = Number(s.dataset.step) !== n; });
    $('[data-step-label]', form).textContent = n === 2 ? 'Langkah 1 dari 2 · Progres dan cuaca' : 'Langkah 2 dari 2 · Aktivitas dan dokumentasi';
    $('[data-next]', form).hidden = n !== 2;
    $('.sticky button[type=submit]', form).hidden = n !== 3;
    window.scrollTo(0, 0);
    if (n === 3) curveNow();
  }

  function checkProgress() {
    for (const r of rows) {
      const raw = $(`[data-item="${r.id_item}"]`, form).value.trim();
      const value = raw === '' ? 0 : parseNum(raw);
      let message = '';
      if (Number.isNaN(value)) message = `${r.nama_pekerjaan}: isi dengan angka.`;
      else if (cents(value) > cents(r.maks)) message = `${r.nama_pekerjaan}: progres tidak bisa melebihi bobot ${fmtNum(r.bobot)}%. Sisa yang bisa diisi: ${fmtNum(r.maks)}%.`;
      if (message) { show(2); throw Object.assign(new Error(message), { field: `progress.${r.id_item}` }); }
    }
  }

  /* Draft: tiap 10 detik, saat pindah langkah, dan sebelum simpan. */
  let dirty = !!draft;
  let done = false;
  const saveDraft = () => {
    if (!dirty || done || !store.session) return;
    drafts.set(key, {
      id, baru: isNew, id_perencanaan: data.id_perencanaan, tanggal: data.tanggal, judul: data.judul_proyek,
      header: Object.fromEntries([...WAKTU.map((w) => w[0]), 'aktivitas_hari_ini', 'aktivitas_besok'].map((n) => [n, form.elements[n].value])),
      progress: Object.fromEntries($$('[data-item]', form).map((i) => [i.dataset.item, i.value]))
    });
  };
  const timer = setInterval(() => { if (!form.isConnected) clearInterval(timer); else saveDraft(); }, 10000);
  // Simpan juga saat pindah halaman atau layar HP ditutup.
  const flush = () => { saveDraft(); if (!form.isConnected) removeEventListener('pagehide', flush); };
  addEventListener('pagehide', flush);
  addEventListener('hashchange', saveDraft, { once: true });

  form.addEventListener('input', (e) => {
    if (e.target.matches('[data-file]')) return;
    dirty = true;
    const itemId = e.target.dataset.item;
    if (itemId) {
      const r = rows.find((x) => x.id_item === itemId);
      r.hari_ini = parseNum(e.target.value) || 0;
      refreshRow(r);
    } else if (e.target.tagName === 'TEXTAREA') preview();
  });

  /* Foto */
  const grid = $('[data-photos]', form);
  const status = $('[data-photo-status]', form);
  function drawPhotos() {
    grid.innerHTML = existing.map((f) => photoTile(f.id_foto, f.src, f.rotasi)).join('')
      + queue.map((q) => photoTile(q.id, q.src, q.rotasi, `<div class="hint">${q.error ? `${icon('exclamation-triangle-fill', 'red')} Gagal diunggah` : 'Belum diunggah'}</div>`)).join('');
  }
  drawPhotos();
  loadPhotos(grid, existing);

  form.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-file]')) return;
    const files = [...e.target.files];
    e.target.value = '';
    const errors = [];
    for (const [n, file] of files.entries()) {
      if (existing.length + queue.length >= 20) { errors.push('Maksimal 20 foto per laporan.'); break; }
      status.innerHTML = `<div class="hint">Memproses foto ${n + 1} dari ${files.length}…</div>`;
      try { queue.push({ id: newId('FTO'), nama: file.name, src: await compressPhoto(file), rotasi: 0, sent: 0 }); drawPhotos(); }
      catch (err) { errors.push(`${file.name}: ${err.message}`); }
    }
    status.innerHTML = errors.map(errorBox).join('');
  });

  grid.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const photoId = btn.closest('[data-photo]').dataset.photo;
    const q = queue.find((x) => x.id === photoId);
    const f = existing.find((x) => x.id_foto === photoId);
    const rotate = btn.matches('[data-rotate]');
    btn.disabled = true;
    try {
      if (q) {
        if (rotate) q.rotasi = (q.rotasi + 90) % 360; else queue.splice(queue.indexOf(q), 1);
      } else if (rotate) {
        f.rotasi = (await api('laporan.foto.rotate', { id_foto: photoId })).rotasi;
      } else {
        if (!await confirmSheet('Hapus foto ini?', 'Foto langsung dihapus dari laporan.')) { btn.disabled = false; return; }
        await api('laporan.foto.delete', { id_foto: photoId });
        existing.splice(existing.indexOf(f), 1);
      }
      drawPhotos();
      loadPhotos(grid, existing);
    } catch (err) { toast(err.message); btn.disabled = false; }
  });

  // Satu foto per request; kegagalan satu foto tidak membatalkan laporan.
  async function uploadQueue() {
    const total = queue.length;
    let n = 0;
    for (const q of [...queue]) {
      n++;
      q.error = '';
      status.innerHTML = `<div class="info-box">Mengunggah ${n} dari ${total}…<progress max="${total}" value="${n - 1}"></progress></div>`;
      try {
        await api('laporan.foto.upload', { id_laporan: id, id_foto: q.id, nama: q.nama, base64: q.src.split(',')[1] });
        for (; q.sent < q.rotasi; q.sent += 90) await api('laporan.foto.rotate', { id_foto: q.id });
        queue.splice(queue.indexOf(q), 1);
        existing.push({ id_foto: q.id, nama_file: q.nama, rotasi: q.rotasi, src: q.src });
      } catch (err) {
        q.error = `Gagal mengunggah foto ${n}. ${err.message}`;
        if (err.code === 'DRIVE_FULL') { refreshBell(true); drawPhotos(); break; }
      }
      drawPhotos();
    }
    const failed = queue.filter((q) => q.error);
    status.innerHTML = failed.length
      ? `${errorBox(`Laporan sudah tersimpan. ${failed[0].error}`)}<div class="actions"><button type="submit" class="btn">Coba lagi</button>
         <a class="btn alt" href="#/laporan/${id}">Selesai tanpa foto itu</a></div>`
      : '';
    return !failed.length;
  }

  $('[data-next]', form).addEventListener('click', () => {
    const box = $('[data-error]', form);
    box.innerHTML = '';
    try { checkProgress(); saveDraft(); show(3); }
    catch (err) { box.innerHTML = errorBox(err.message); $(`[name="${err.field}"]`, form).focus(); }
  });
  const toDays = () => { location.hash = `#/laporan/proyek/${data.id_perencanaan}`; };
  $('[data-prev]', form).addEventListener('click', () => {
    if (step === 3) { show(2); return; }
    saveDraft();
    toDays();
  });
  $('[data-reset]', form)?.addEventListener('click', () => {
    done = true;
    drafts.remove(key);
    if (baru) toDays(); else App.render();
  });
  // Enter di kolom angka tidak boleh langsung menyimpan.
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); });

  bindForm(form, async () => {
    checkProgress();
    dirty = true;
    saveDraft();
    try {
      await api('laporan.save', {
        id, baru: isNew,
        header: {
          id_perencanaan: data.id_perencanaan, tanggal: data.tanggal,
          ...Object.fromEntries([...WAKTU.map((w) => w[0]), 'aktivitas_hari_ini', 'aktivitas_besok'].map((n) => [n, form.elements[n].value]))
        },
        progress: rows.map((r) => ({ id_item: r.id_item, aktual_hari_ini: r.hari_ini }))
      });
    } catch (err) {
      if (err.code === 'NETWORK') throw new Error('Tidak ada koneksi. Perubahan Anda tersimpan sebagai draft di perangkat ini.');
      throw err;
    }
    isNew = false;
    done = true;
    drafts.remove(key);
    if (queue.length && !await uploadQueue()) return;
    toast('Laporan disimpan.');
    location.hash = `#/laporan/${id}`;
  });

  show(2);
}
