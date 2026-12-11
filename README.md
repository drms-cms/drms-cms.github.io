# Laporan Harian Proyek — Revisi 4 (Fase 3)

## Upgrade dari Revisi 3
1. Apps Script: ganti **Code.gs**. Tambah file baru **Kelengkapan.gs**.
2. Deploy -> Manage deployments -> Edit -> Version: **New version**. (Tidak perlu menjalankan setup lagi.)
3. GitHub: ganti **index.html, app.css, core.js, pages-umum.js, pages-dokumen.js, pages-laporan.js**.
   Tambah **pages-kelengkapan.js** dan **pages-cetak.js**.

Tidak berubah: semua .gs lain, config.js, pages-perencanaan.js, pages-drive.js, penghubung-drive.txt.

## Isi Fase 3
- Data -> Kelengkapan Proyek: personel, alat kerja, barang habis pakai.
- Data -> Cetak Laporan, dan tombol "Cetak / unduh" di detail laporan: PDF atau Excel.
- Lainnya -> Template Laporan (Superadmin): logo kiri/kanan, kertas, arah, margin, warna judul tabel.
- Lainnya -> Mode gelap (per perangkat).
Tanda tangan basah di kertas: nama pelaksana dan pengawas diambil dari Kelengkapan Dokumen.
