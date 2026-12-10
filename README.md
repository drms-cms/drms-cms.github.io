# Laporan Harian Proyek — Fase 1

## 1. Backend (Google Apps Script)
1. Buka proyek Apps Script Anda (atau Spreadsheet baru → Ekstensi → Apps Script).
2. Buat 7 file skrip dan tempel isinya: Code, Db, Auth, Master, Perencanaan, Dokumen, Setup (.gs).
3. Pilih fungsi `setup` → Run → izinkan akses.
4. Buka Execution log, catat password awal `superadmin`. Password hanya tampil sekali.
5. Deploy. Execute as: **Me**. Who has access: **Anyone**.
   - Agar URL di PRD tetap dipakai: Deploy → Manage deployments → Edit → Version: **New version**.
   - Bila membuat deployment baru: salin URL `/exec` ke `config.js`.

## 2. Frontend (GitHub Pages)
1. Unggah ke root repo: index.html, app.css, config.js, core.js, pages-umum.js, pages-perencanaan.js, pages-dokumen.js.
2. Settings → Pages → Deploy from a branch → `main` / root.

## 3. Setelah online
1. Masuk sebagai `superadmin`, ganti password di Lainnya → Manajemen User.
2. Isi Lainnya → Profil Perusahaan.

Setiap mengubah file .gs, buat **New version** pada deployment.
