// Manajemen Perencanaan: daftar, detail, dan form.

const addDays = (iso, n) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

async function deleteProject(id, judul) {
  if (!await confirmSheet(`Hapus perencanaan ${judul}?`, 'Tindakan ini tidak bisa dibatalkan.')) return false;
  try { await api('perencanaan.delete', { id }); toast('Perencanaan dihapus.'); return true; }
  catch (err) { toast(err.message); return false; }
}

App.route(/^\/perencanaan$/, 'Perencanaan', 'perencanaan', (view) => {
  listView(view, {
    action: 'perencanaan.list',
    placeholder: 'Cari judul proyek atau instansi…',
    empty: ['Belum ada perencanaan.', 'Mulai dengan menambahkan proyek pertama Anda.'],
    addHref: canEdit() ? '#/perencanaan/baru' : null,
    addLabel: 'Tambah Perencanaan',
    card: (p) => `<div class="card">
      <h3>${esc(p.judul_proyek)}</h3><div class="muted">${esc(p.nama_instansi)}</div>
      <div class="muted">Mulai ${fmtDate(p.tanggal_mulai_kerja)} · ${p.total_durasi} hari</div>
      ${progressBar(p.progres_rencana)}<div class="muted">Progres rencana ${fmtNum(p.progres_rencana)}%</div>
      <div class="actions">
        <a class="btn alt" href="#/perencanaan/${encodeURIComponent(p.id)}">Detail</a>
        ${canEdit() ? `<a class="btn alt" href="#/perencanaan/${encodeURIComponent(p.id)}/ubah">Ubah</a>` : ''}
        ${isSA() ? `<button type="button" class="btn alt danger" data-id="${esc(p.id)}">Hapus</button>` : ''}
      </div></div>`,
    onClick: async (btn, p, load) => { if (await deleteProject(p.id, p.judul_proyek)) load(); }
  });
});

App.route(/^\/perencanaan\/baru$/, 'Tambah Perencanaan', 'perencanaan', (view) => projectForm(view, null), { guard: canEdit });

App.route(/^\/perencanaan\/([\w-]+)\/ubah$/, 'Ubah Perencanaan', 'perencanaan', async (view, id) => {
  view.innerHTML = skeleton();
  const data = await api('perencanaan.get', { id });
  if (view.isConnected) projectForm(view, data);
}, { guard: canEdit });

App.route(/^\/perencanaan\/([\w-]+)$/, 'Detail Perencanaan', 'perencanaan', async (view, id) => {
  view.innerHTML = skeleton();
  const { header: h, items } = await api('perencanaan.get', { id });
  view.innerHTML = `
    <div class="card"><h3>${esc(h.judul_proyek)}</h3><div>${esc(h.nama_instansi)}</div>
      ${h.deskripsi_pekerjaan ? `<p style="white-space:pre-wrap">${esc(h.deskripsi_pekerjaan)}</p>` : ''}
      <div class="muted">Mulai ${fmtDate(h.tanggal_mulai_kerja)} · ${h.total_durasi} hari</div>
      ${progressBar(h.progres_rencana)}<div class="muted">Progres rencana ${fmtNum(h.progres_rencana)}%</div></div>
    <h2>Pekerjaan</h2>
    ${items.map((i, n) => `<div class="card"><h3>${n + 1}. ${esc(i.nama_pekerjaan)}</h3>
      <div>Bobot ${fmtNum(i.bobot)}% · ${i.durasi_hari} hari</div>
      <div class="muted">${fmtDate(i.tanggal_mulai_item)} – ${fmtDate(addDays(i.tanggal_mulai_item, i.durasi_hari - 1))}</div></div>`).join('')}
    <div class="actions">
      ${canEdit() ? `<a class="btn" href="#/perencanaan/${encodeURIComponent(id)}/ubah">Ubah</a>` : ''}
      ${isSA() ? '<button type="button" class="btn alt danger" data-del>Hapus</button>' : ''}</div>`;
  $('[data-del]', view)?.addEventListener('click', async () => {
    if (await deleteProject(id, h.judul_proyek)) location.hash = '#/perencanaan';
  });
});

function projectForm(view, data) {
  const h = data?.header ?? {};
  const items = data
    ? data.items.map((i) => ({ ...i, bobot: String(i.bobot).replace('.', ','), durasi_hari: String(i.durasi_hari) }))
    : [{}];

  view.innerHTML = `<form><div data-error></div>
    <div class="card">
      ${field('judul_proyek', 'Judul proyek', h.judul_proyek, { attrs: 'maxlength="120"' })}
      ${field('nama_instansi', 'Nama instansi', h.nama_instansi)}
      ${field('deskripsi_pekerjaan', 'Deskripsi pekerjaan (opsional)', h.deskripsi_pekerjaan, { type: 'textarea' })}
      ${field('tanggal_mulai_kerja', 'Tanggal mulai bekerja', h.tanggal_mulai_kerja, { type: 'date', hint: 'Boleh diisi belakangan.' })}
      ${field('total_durasi', 'Total durasi (hari)', '', { attrs: 'readonly', hint: 'Dihitung otomatis dari daftar pekerjaan.' })}
    </div>
    <h2>Pekerjaan</h2>
    <div data-items></div>
    <button type="button" class="btn alt block" data-add>＋ Tambah Pekerjaan</button>
    <div class="sticky"><div style="flex-direction:column">
      <div class="total" data-total aria-live="polite"></div>
      <button type="submit" class="btn block">Simpan</button></div></div>
  </form>`;
  view.style.paddingBottom = '230px';
  const form = $('form', view);
  const box = $('[data-items]', form);

  function draw() {
    box.innerHTML = items.map((it, n) => `
      <fieldset class="card" data-row="${n}" style="border:0">
        <div class="row"><strong>Pekerjaan ${n + 1}</strong><div class="row">
          <button type="button" class="icon-btn" data-up aria-label="Naikkan pekerjaan ${n + 1}" ${n === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="icon-btn" data-down aria-label="Turunkan pekerjaan ${n + 1}" ${n === items.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="icon-btn" data-remove aria-label="Hapus pekerjaan ${n + 1}" ${items.length === 1 ? 'disabled' : ''}>✕</button></div></div>
        ${field(`items.${n}.nama_pekerjaan`, 'Nama pekerjaan', it.nama_pekerjaan, { attrs: 'data-k="nama_pekerjaan"' })}
        <div class="grid2">
          ${field(`items.${n}.bobot`, 'Bobot (%)', it.bobot, { attrs: 'data-k="bobot" inputmode="decimal"' })}
          ${field(`items.${n}.durasi_hari`, 'Durasi (hari)', it.durasi_hari, { attrs: 'data-k="durasi_hari" inputmode="numeric"' })}
        </div>
        ${field(`items.${n}.tanggal_mulai_item`, 'Tanggal mulai', it.tanggal_mulai_item, { type: 'date', attrs: 'data-k="tanggal_mulai_item"' })}
        <div class="muted" data-end></div>
      </fieldset>`).join('');
    bindDates(box);
    recalc();
  }

  function recalc() {
    let cents = 0;
    const ends = [];
    items.forEach((it, n) => {
      const b = parseNum(it.bobot);
      if (!Number.isNaN(b)) cents += Math.round(b * 100);
      const dur = parseNum(it.durasi_hari);
      let end = '';
      if (it.tanggal_mulai_item && Number.isInteger(dur) && dur >= 1 && dur <= 3650) {
        end = addDays(it.tanggal_mulai_item, dur - 1);
        ends.push(end);
      }
      $(`[data-row="${n}"] [data-end]`, box).textContent = end ? `Selesai: ${fmtDate(end)}` : '';
    });
    const starts = items.map((i) => i.tanggal_mulai_item).filter(Boolean).sort();
    const first = form.tanggal_mulai_kerja.value || starts[0];
    form.total_durasi.value = first && ends.length
      ? Math.round((Date.parse(ends.sort().at(-1)) - Date.parse(first)) / 86400000) + 1
      : '';
    const total = $('[data-total]', form);
    const ok = cents === 10000;
    total.textContent = `${ok ? '✅' : '⚠️'} Total bobot: ${fmtNum(cents / 100)}% dari 100%`;
    total.className = `total ${ok ? 'ok' : 'bad'}`;
  }

  form.addEventListener('input', (e) => {
    const key = e.target.dataset.k;
    if (key) items[e.target.closest('[data-row]').dataset.row][key] = e.target.value;
    recalc();
  });

  form.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.type === 'submit') return;
    if (btn.matches('[data-add]')) {
      items.push({ tanggal_mulai_item: form.tanggal_mulai_kerja.value });
      draw();
      box.lastElementChild.querySelector('input').focus();
      return;
    }
    const row = btn.closest('[data-row]');
    if (!row) return;
    const n = Number(row.dataset.row);
    if (btn.matches('[data-up]')) [items[n - 1], items[n]] = [items[n], items[n - 1]];
    else if (btn.matches('[data-down]')) [items[n + 1], items[n]] = [items[n], items[n + 1]];
    else if (btn.matches('[data-remove]')) items.splice(n, 1);
    draw();
  });

  bindForm(form, async () => {
    const parsed = items.map((it) => ({
      id_item: it.id_item,
      nama_pekerjaan: it.nama_pekerjaan ?? '',
      bobot: parseNum(it.bobot) || 0,
      durasi_hari: parseNum(it.durasi_hari) || 0,
      tanggal_mulai_item: it.tanggal_mulai_item ?? ''
    }));
    const low = parsed.findIndex((i) => i.bobot < 0.01);
    if (low >= 0) throw Object.assign(new Error('Bobot setiap pekerjaan minimal 0,01%.'), { field: `items.${low}.bobot` });
    const cents = parsed.reduce((s, i) => s + Math.round(i.bobot * 100), 0);
    if (cents !== 10000) throw new Error(`Total bobot harus tepat 100%. Saat ini ${fmtNum(cents / 100)}%.`);
    const res = await api('perencanaan.save', {
      id: h.id,
      header: {
        judul_proyek: form.judul_proyek.value, nama_instansi: form.nama_instansi.value,
        deskripsi_pekerjaan: form.deskripsi_pekerjaan.value, tanggal_mulai_kerja: form.tanggal_mulai_kerja.value
      },
      items: parsed
    });
    toast('Perencanaan disimpan.');
    location.hash = `#/perencanaan/${res.id}`;
  });

  bindDates($('.card', form));
  draw();
}
