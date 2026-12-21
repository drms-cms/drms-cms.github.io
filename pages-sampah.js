// Pulihkan Data: proyek dan laporan harian yang dihapus bisa dikembalikan beserta fotonya.

const stampHapus = (s) => `${fmtDate(s.slice(0, 10))} ${s.slice(11, 16)}`;
const catatanDrive = (r) => (r.peringatan ? ' Sebagian folder foto belum dipindah. Periksa di Lainnya > Drive.' : '');

async function pulihkanLaporan(ids) {
  try {
    let r;
    try { r = await api('sampah.laporan.pulih', { ids }); }
    catch (err) {
      if (err.code !== 'CONFLICT') throw err;
      const hari = String(err.field || '').split(',').filter(Boolean).map(fmtDate).join(', ');
      if (!await confirmSheet('Ganti laporan yang sudah ada?',
        `Hari ${hari} sudah ada isinya. Ganti dengan data laporan yang lama? Laporan yang sekarang ada dipindah ke sampah, jadi masih bisa dipulihkan lagi.`, 'Ya, ganti')) return false;
      r = await api('sampah.laporan.pulih', { ids, ganti: true });
    }
    toast(`${r.dipulihkan} laporan dipulihkan.${catatanDrive(r)}`);
    return true;
  } catch (err) { toast(err.message); return false; }
}

async function pulihkanProyek(id, judul, opsi) {
  const semua = opsi.semua === true;
  if (!await confirmSheet(`Pulihkan perencanaan ${judul}?`,
    semua ? 'Perencanaan, dokumen, kelengkapan, semua laporan harian, dan fotonya dikembalikan.'
      : `Perencanaan dan ${opsi.ids.length} laporan terpilih dikembalikan. Laporan lain tetap di sampah.`, 'Ya, Pulihkan')) return false;
  try {
    const r = await api('sampah.proyek.pulih', { id, ...opsi });
    toast(`Proyek dipulihkan dengan ${r.laporan} laporan.${catatanDrive(r)}`);
    return true;
  } catch (err) { toast(err.message); return false; }
}

App.route(/^\/sampah$/, 'Pulihkan Data', 'data', (view) => {
  const bisaProyek = can('perencanaan.hapus'), bisaLaporan = can('laporan.hapus');
  let tab = bisaProyek ? 'proyek' : 'laporan';
  view.innerHTML = `<div class="info-box">${icon('recycle', 'green')} Yang dihapus tidak hilang. Pulihkan di sini, lengkap dengan foto.</div>
    ${bisaProyek && bisaLaporan ? `<div class="tabs" role="tablist">
      <button type="button" role="tab" data-tab="proyek">Proyek dihapus</button>
      <button type="button" role="tab" data-tab="laporan">Laporan harian dihapus</button></div>` : ''}
    <div data-body></div>`;
  const body = $('[data-body]', view);

  function show() {
    $$('[data-tab]', view).forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
    tab === 'proyek' ? proyekTab(body) : laporanTab(body);
  }
  view.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (b && b.dataset.tab !== tab) { tab = b.dataset.tab; show(); }
  });
  show();
}, { guard: () => can('perencanaan.hapus') || can('laporan.hapus') });

function proyekTab(box) {
  listView(box, {
    action: 'sampah.proyek',
    placeholder: 'Cari judul proyek atau instansi…',
    empty: ['Tidak ada proyek yang dihapus.', 'Proyek yang Anda hapus dari Perencanaan muncul di sini.'],
    card: (p) => `<div class="card">
      <h3>${esc(p.judul_proyek)}</h3><div class="muted">${esc(p.nama_instansi)}</div>
      <div class="muted">Mulai ${fmtDate(p.tanggal_mulai_kerja)} · ${p.total_durasi} hari</div>
      <div class="muted">${p.jumlah_laporan} laporan harian · ${p.jumlah_foto} foto</div>
      <div class="muted">Dihapus ${stampHapus(p.dihapus_pada)}${p.dihapus_oleh ? ` oleh ${esc(p.dihapus_oleh)}` : ''}</div>
      <div class="actions">
        <a class="btn alt" href="#/sampah/${encodeURIComponent(p.id)}">Detail</a>
        <button type="button" class="btn" data-id="${esc(p.id)}">${icon('arrow-counterclockwise')} Pulihkan semua</button>
      </div></div>`,
    onClick: async (btn, p, load) => { if (await pulihkanProyek(p.id, p.judul_proyek, { semua: true })) load(); }
  });
}

function laporanTab(box) {
  listView(box, {
    action: 'sampah.laporan',
    placeholder: 'Cari judul proyek atau instansi…',
    empty: ['Tidak ada laporan harian yang dihapus.', 'Laporan yang Anda hapus per hari muncul di sini, dikelompokkan per proyek.'],
    card: (g) => `<div class="card" data-grup="${esc(g.id)}">
      <h3>${esc(g.judul_proyek)}</h3><div class="muted">${esc(g.nama_instansi)}</div>
      <div class="sampah-list">${g.laporan.map((l) => `<div class="sampah-row">
        <label><input type="checkbox" data-act data-id="${esc(g.id)}" data-lap="${esc(l.id_laporan)}" aria-label="Pilih laporan ${esc(l.tanggal)}">
          <span><strong>Hari ke-${l.hari_ke}</strong> · ${fmtDate(l.tanggal)}
            <span class="muted block">${l.jumlah_foto} foto · dihapus ${stampHapus(l.dihapus_pada)}${l.dihapus_oleh ? ` oleh ${esc(l.dihapus_oleh)}` : ''}</span>
            ${l.hari_terisi ? `<span class="badge warn">${icon('exclamation-triangle-fill', 'orange')} Hari ini sudah terisi</span>` : ''}</span></label>
        <button type="button" class="btn alt" data-id="${esc(g.id)}" data-one="${esc(l.id_laporan)}">Pulihkan</button></div>`).join('')}</div>
      <div class="actions"><button type="button" class="btn" data-id="${esc(g.id)}" data-sel disabled>Pulihkan terpilih</button></div></div>`,
    onClick: async (btn, g, load) => {
      const card = btn.closest('[data-grup]');
      const picked = () => $$('input[data-lap]:checked', card).map((c) => c.dataset.lap);
      if (btn.matches('input[data-lap]')) {
        const n = picked().length;
        const sel = $('[data-sel]', card);
        sel.disabled = !n;
        sel.textContent = n ? `Pulihkan terpilih (${n})` : 'Pulihkan terpilih';
        return;
      }
      const ids = btn.matches('[data-one]') ? [btn.dataset.one] : picked();
      if (ids.length && await pulihkanLaporan(ids)) load();
    }
  });
}

App.route(/^\/sampah\/([\w-]+)$/, 'Detail Proyek Dihapus', 'data', async (view, id) => {
  view.innerHTML = skeleton();
  const [{ header: h, items, laporan }, logo] = await Promise.all([api('sampah.proyek.get', { id }), getLogo()]);
  if (!view.isConnected) return;
  view.innerHTML = `<div class="info-box">${icon('trash3-fill', 'red')} Proyek ini ada di sampah sejak ${stampHapus(h.dihapus_pada)}${h.dihapus_oleh ? ` (${esc(h.dihapus_oleh)})` : ''}.</div>
    ${planTable({ judul: h.judul_proyek, instansi: h.nama_instansi, mulai: h.tanggal_mulai_kerja, logo,
      items: items.map((i) => ({ nama: i.nama_pekerjaan, bobot: i.bobot, hari: i.mulai_hari_ke, durasi: i.durasi_hari })) })}
    <h2>Laporan harian (${laporan.length})</h2>
    ${laporan.length ? `<div class="card">
      <label class="sampah-all"><input type="checkbox" data-all> <strong>Pilih semua</strong></label>
      <div class="sampah-list">${laporan.map((l) => `<div class="sampah-row"><label><input type="checkbox" data-lap="${esc(l.id_laporan)}" aria-label="Pilih laporan ${esc(l.tanggal)}">
        <span><strong>Hari ke-${l.hari_ke}</strong> · ${fmtDate(l.tanggal)}<span class="muted block">${l.jumlah_foto} foto</span></span></label></div>`).join('')}</div></div>
      <p class="hint">Laporan yang tidak dipilih tetap di sampah dan bisa dipulihkan nanti dari Pulihkan Data, tab Laporan harian dihapus.</p>`
      : '<p class="muted">Proyek ini belum punya laporan harian.</p>'}
    <div class="actions">
      <button type="button" class="btn" data-semua>${icon('arrow-counterclockwise')} Pulihkan semua</button>
      ${laporan.length ? '<button type="button" class="btn alt" data-pilih disabled>Pulihkan terpilih</button>' : ''}
      <a class="btn alt" href="#/sampah">Kembali</a></div>`;
  const picked = () => $$('input[data-lap]:checked', view).map((c) => c.dataset.lap);
  const sync = () => {
    const n = picked().length, b = $('[data-pilih]', view);
    if (b) { b.disabled = !n; b.textContent = n ? `Pulihkan terpilih (${n})` : 'Pulihkan terpilih'; }
    const all = $('[data-all]', view);
    if (all) all.checked = n === laporan.length;
  };
  view.addEventListener('change', (e) => {
    if (e.target.matches('[data-all]')) $$('input[data-lap]', view).forEach((c) => { c.checked = e.target.checked; });
    sync();
  });
  view.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || (!b.matches('[data-semua]') && !b.matches('[data-pilih]'))) return;
    b.disabled = true;
    const ok = await pulihkanProyek(id, h.judul_proyek, b.matches('[data-semua]') ? { semua: true } : { ids: picked() });
    if (ok) location.hash = `#/perencanaan/${encodeURIComponent(id)}`; else b.disabled = false;
  });
}, { guard: () => can('perencanaan.hapus') });
