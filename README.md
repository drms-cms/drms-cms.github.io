# Laporan Harian Proyek — Revisi 3

## Upgrade dari Revisi 2
1. Apps Script: ganti **Code.gs, Db.gs, Foto.gs, Pengaturan.gs**. Tambah file baru **Drive.gs**.
2. Jalankan `setup` sekali lagi dan **setujui izin baru** (menghubungi Drive tambahan).
3. Deploy → Manage deployments → Edit → Version: **New version**.
4. GitHub: ganti **index.html, app.css, core.js, pages-umum.js, pages-dokumen.js**. Tambah **pages-drive.js** dan **penghubung-drive.txt**.

Tidak berubah: Auth.gs, Setup.gs, Master.gs, Perencanaan.gs, Dokumen.gs, Laporan.gs, config.js, pages-perencanaan.js, pages-laporan.js.

## Setelah upgrade
- Lainnya → Manajemen Google Drive → **Rapikan folder foto** (menyatukan folder kembar yang sudah terlanjur dibuat).
- Menambah Drive baru: ikuti "Cara menambah Drive baru" di halaman yang sama.

## Pasang baru
Tempel semua file .gs, jalankan `setup` (catat password di Execution log), deploy sebagai Web app
(Execute as: Me, access: Anyone), salin URL ke config.js, lalu unggah file web ke GitHub Pages
(termasuk logo Logo-DRMS.png dan Logo-DRMS.webp).
