// Beranda: dashboard ringkas (satu panggilan 'dashboard.summary') + daftar "Proyek terakhir" (halaman server).
// Grafik digambar dengan HTML/SVG biasa, tanpa pustaka grafik, supaya halaman cepat dibuka di HP.

const STATUS_PROYEK = {
  selesai: { label: 'Selesai', badge: 'ok', icon: 'check-circle-fill', color: 'green' },
  berjalan: { label: 'Berjalan sesuai rencana', badge: 'info', icon: 'play-circle-fill', color: 'blue' },
  terlambat: { label: 'Terlambat', badge: 'bad', icon: 'exclamation-triangle-fill', color: 'red' },
  belum: { label: 'Belum mulai', badge: 'warn', icon: 'hourglass-split', color: 'amber' }
};

const tglPendek = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1].slice(2)}` : '—';
};
const tglHari = (iso) => (/^\d{4}-\d{2}-(\d{2})/.exec(iso || '') || [])[1] || '';

const statCard = (tone, ico, value, label, sub = '') => `<div class="pas pas-${tone}">
  <i class="bi bi-${ico}" aria-hidden="true"></i><strong>${value}</strong><span>${esc(label)}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;

function workloadChart(rows) {
  if (!rows.length) return '<p class="muted">Belum ada proyek yang sedang berjalan.</p>';
  return `<div class="legend"><span><i class="dot dot-target"></i> Target</span><span><i class="dot dot-aktual"></i> Aktual</span></div>` +
    rows.map((r) => `<a class="wl" href="#/perencanaan/${encodeURIComponent(r.id)}">
      <div class="wl-name">${esc(r.judul_proyek)}</div>
      <div class="wl-bar" title="Target ${fmtNum(r.target)}%"><i class="t" style="width:${Math.min(r.target, 100)}%"></i><b>${fmtNum(r.target)}%</b></div>
      <div class="wl-bar" title="Aktual ${fmtNum(r.aktual)}%"><i class="a ${r.aktual < r.target ? 'low' : ''}" style="width:${Math.min(r.aktual, 100)}%"></i><b>${fmtNum(r.aktual)}%</b></div></a>`).join('');
}

function dailyChart(days) {
  const max = Math.max(1, ...days.map((d) => d.n));
  const w = 24, gap = 6, h = 90;
  const bars = days.map((d, i) => {
    const bh = Math.round((d.n / max) * h);
    return `<g><rect x="${i * (w + gap)}" y="${h - bh}" width="${w}" height="${Math.max(bh, d.n ? 2 : 0)}" rx="4" class="col"><title>${fmtDate(d.t)}: ${d.n} laporan</title></rect>
      ${d.n ? `<text x="${i * (w + gap) + w / 2}" y="${h - bh - 4}" text-anchor="middle" class="num">${d.n}</text>` : ''}
      <text x="${i * (w + gap) + w / 2}" y="${h + 14}" text-anchor="middle" class="lbl">${tglHari(d.t)}</text></g>`;
  }).join('');
  const total = days.reduce((s, d) => s + d.n, 0);
  return `<div class="muted">${total} laporan dalam ${days.length} hari terakhir</div>
    <svg class="daily" viewBox="0 0 ${days.length * (w + gap)} ${h + 20}" width="100%" role="img" aria-label="Jumlah laporan per hari">${bars}</svg>`;
}

function timelineTable(rows, today) {
  if (!rows.length) return '<div class="card empty"><strong>Tidak ada proyek untuk status ini.</strong><p>Pilih status lain.</p></div>';
  const t0 = Math.min(...rows.map((r) => Date.parse(r.mulai)));
  const t1 = Math.max(...rows.map((r) => Date.parse(r.akhir || r.mulai)));
  const span = Math.max(t1 - t0, 86400000);
  const pos = (iso) => Math.min(Math.max((Date.parse(iso) - t0) / span * 100, 0), 100);
  const now = Date.parse(today) >= t0 && Date.parse(today) <= t1 ? pos(today) : null;
  return `<div class="scroll-x"><table class="tl"><thead><tr><th scope="col">Proyek</th><th scope="col">Mulai</th><th scope="col">Akhir</th><th scope="col">Status</th><th scope="col">Rentang waktu</th></tr></thead><tbody>
    ${rows.map((r) => {
      const st = STATUS_PROYEK[r.status];
      const left = pos(r.mulai), width = Math.max(pos(r.akhir || r.mulai) - left, 2);
      return `<tr><th scope="row"><a href="#/perencanaan/${encodeURIComponent(r.id)}">${esc(r.judul_proyek)}</a></th>
        <td>${tglPendek(r.mulai)}</td><td>${tglPendek(r.akhir)}</td>
        <td><span class="badge ${st.badge}">${esc(r.status === 'berjalan' ? 'Berjalan' : st.label)}</span></td>
        <td><div class="gantt">${now === null ? '' : `<u style="left:${now}%"></u>`}<i class="g-${r.status}" style="left:${left}%;width:${width}%"><b style="width:${Math.min(r.progres_aktual, 100)}%"></b></i></div></td></tr>`;
    }).join('')}</tbody></table></div>
    <p class="muted">Garis tegak = hari ini. Warna isi = progres aktual.</p>`;
}

const proyekCard = (p) => {
  const st = STATUS_PROYEK[p.status];
  return `<a class="card" href="#/perencanaan/${encodeURIComponent(p.id)}">
    <div class="row"><h3>${esc(p.judul_proyek)}</h3><span class="badge ${st.badge}">${esc(p.status === 'berjalan' ? 'Berjalan' : st.label)}</span></div>
    <div class="muted">${esc(p.nama_instansi)}${p.mulai ? ` · Mulai ${fmtDate(p.mulai)}` : ''}</div>
    ${progressBar(p.progres_aktual)}<div class="muted">Aktual ${fmtNum(p.progres_aktual)}% · Target ${fmtNum(p.progres_rencana)}%</div></a>`;
};

App.route(/^\/beranda$/, 'Beranda', 'beranda', async (view) => {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(new Date()));
  const greet = hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam';
  // Kerangka tampil seketika; angka dashboard dan daftar proyek dimuat paralel.
  view.innerHTML = `
    <div class="card"><h3>Selamat ${greet}, ${esc(store.session.user.nama_lengkap)}</h3><div class="muted" data-tgl>&nbsp;</div>
      ${can('laporan.isi') ? `<a class="btn block" href="#/laporan/baru" style="margin-top:12px">${icon('plus-lg')} Buat Laporan Harian</a>` : ''}</div>
    <div data-dash>${skeleton()}</div>
    <h2>Proyek terakhir</h2>
    <div data-last></div>`;

  const lastBox = $('[data-last]', view);
  const filter = { mode: '', tanggal: '' };
  const reload = listView(lastBox, {
    action: 'dashboard.proyek',
    placeholder: 'Cari nama proyek atau instansi…',
    empty: ['Belum ada perencanaan.', 'Proyek yang dibuat akan tampil di sini.'],
    params: () => ({ mode: filter.tanggal ? filter.mode : '', tanggal: filter.tanggal }),
    filters: `<div class="card"><div class="grid2">
      <div class="field"><label for="f-mode">Mulai kerja</label><select id="f-mode" data-mode>
        <option value="">Semua</option><option value="hari">Per hari</option><option value="bulan">Per bulan</option><option value="tahun">Per tahun</option></select></div>
      <div class="field" data-pick hidden><label for="f-pick">Pilih</label><input id="f-pick" data-pick-input></div></div></div>`,
    card: proyekCard
  });
  const mode = $('[data-mode]', lastBox), pickWrap = $('[data-pick]', lastBox), pick = $('[data-pick-input]', lastBox);
  const TYPES = { hari: ['date', ''], bulan: ['month', ''], tahun: ['number', 'min="2000" max="2100" step="1" inputmode="numeric" placeholder="2026"'] };
  mode.addEventListener('change', () => {
    filter.mode = mode.value;
    filter.tanggal = '';
    pickWrap.hidden = !mode.value;
    if (mode.value) {
      pick.type = TYPES[mode.value][0];
      pick.value = mode.value === 'tahun' ? String(new Date().getFullYear()) : '';
      if (pick.value) filter.tanggal = pick.value;
      pick.min = pick.max = '';
      if (mode.value === 'tahun') { pick.min = 2000; pick.max = 2100; pick.placeholder = '2026'; }
    }
    reload(true);
  });
  let timer;
  pick.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const ok = { hari: /^\d{4}-\d{2}-\d{2}$/, bulan: /^\d{4}-\d{2}$/, tahun: /^\d{4}$/ }[filter.mode];
      const v = pick.value.trim();
      const next = ok && ok.test(v) ? v : '';
      if (next === filter.tanggal) return;
      filter.tanggal = next;
      reload(true);
    }, 300);
  });

  let d;
  try { d = await api('dashboard.summary'); } catch (err) { $('[data-dash]', view).innerHTML = errorBox(err.message) + '<button type="button" class="btn alt" onclick="App.render()">Coba lagi</button>'; return; }
  if (!view.isConnected) return;
  $('[data-tgl]', view).textContent = fmtDate(d.tanggal);
  const dash = $('[data-dash]', view);
  dash.innerHTML = `
    <div class="pas-grid">
      ${statCard('blue', 'kanban-fill', d.proyek_aktif, 'Proyek aktif', `dari ${d.proyek_total} proyek`)}
      ${statCard('green', 'check2-circle', `${fmtNum(d.rata_progres)}%`, 'Rata-rata progres', `${d.proyek_selesai} proyek selesai`)}
      ${statCard('amber', 'journal-check', d.proyek_aktif ? `${d.sudah_lapor}/${d.proyek_aktif}` : '—', 'Laporan hari ini', d.proyek_aktif && d.sudah_lapor < d.proyek_aktif ? `${d.proyek_aktif - d.sudah_lapor} belum diisi` : d.proyek_aktif ? 'semua sudah' : '')}
      ${statCard('red', 'exclamation-triangle-fill', d.proyek_terlambat, 'Proyek terlambat', d.proyek_terlambat ? 'perlu perhatian' : 'tidak ada')}
    </div>
    <h2>Status proyek</h2>
    <div class="status-grid">${Object.entries(STATUS_PROYEK).map(([k, s]) => `<button type="button" class="status-card" data-status="${k}">
      ${icon(s.icon, s.color)}<strong>${d.status[k]}</strong><span>${esc(s.label)}</span></button>`).join('')}</div>
    <div class="card"><h3>Progres vs target (proyek aktif)</h3>${workloadChart(d.beban)}</div>
    <div class="card"><h3>Laporan per hari</h3>${dailyChart(d.harian)}</div>
    <div class="card"><div class="row"><h3>Jadwal proyek</h3>
      <select data-tl-status aria-label="Saring status"><option value="">Semua status</option>${Object.entries(STATUS_PROYEK).map(([k, s]) => `<option value="${k}">${esc(s.label)}</option>`).join('')}</select></div>
      <div data-tl></div></div>
    <p style="text-align:center"><a href="#/laporan">Lihat semua laporan</a></p>`;
  const sel = $('[data-tl-status]', dash);
  const draw = () => { $('[data-tl]', dash).innerHTML = timelineTable(d.timeline.filter((r) => !sel.value || r.status === sel.value), d.tanggal); };
  sel.addEventListener('change', draw);
  dash.addEventListener('click', (e) => {
    const b = e.target.closest('[data-status]');
    if (!b) return;
    sel.value = sel.value === b.dataset.status ? '' : b.dataset.status;
    draw();
    $('[data-tl]', dash).scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  draw();
});
