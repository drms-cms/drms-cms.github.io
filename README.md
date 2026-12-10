# Laporan Harian Proyek — Revisi 2

## Upgrade
1. Apps Script: ganti Code, Db, Master, Perencanaan, Dokumen, Laporan, Foto (.gs). Tambahkan **Pengaturan.gs**.
2. Jalankan `setup` sekali lagi (menambah kolom baru, data lama tetap).
3. Deploy → Manage deployments → Edit → Version: **New version**.
4. GitHub: ganti index.html, app.css, core.js, pages-umum.js, pages-perencanaan.js, pages-dokumen.js, pages-laporan.js.

Tidak berubah: Auth.gs, Setup.gs, config.js.

## Setelah upgrade
- Lainnya → Pengaturan: isi nomor WhatsApp admin, pesan bantuan, dan aturan backdate/nextdate.

## Pasang baru
Tempel semua file .gs, jalankan `setup` (catat password di Execution log), deploy sebagai Web app
(Execute as: Me, access: Anyone), salin URL ke config.js, lalu unggah file web ke GitHub Pages.
