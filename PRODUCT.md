# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Tim Operasional & Kreatif Internal (±27 akun aktif):**
  - **Admin Marketplace (`ADMIN_MP`):** membuat order desain untuk 7 toko resmi, menandai order **URGENT**, mengajukan revisi terstruktur, dan memberi **ACC** hasil desain.
  - **Staff Desain (`DESIGNER`):** mengerjakan antrean order Job Tracker (update PIC, status, link hasil), memesan jadwal Studio Foto, dan mengajukan Peminjaman Produk gudang untuk sesi foto katalog.
  - **Admin Gudang (`ADMIN_GUDANG`):** mengelola status fisik **Peminjaman Produk** (`Booking` → `Disiapkan` → `Sudah Siap` → `Diambil` → `Selesai!`) dan mencentang **ACC Admin Gudang** saat barang kembali; antarmukanya dibatasi hanya ke Dashboard Utama (Pengumuman & Loker) dan Peminjaman Produk.
  - **Kapten Tim & Kepala Divisi (`KAPTEN_TIM`, `KEPALA_MP`, `KEPALA_DM`, `KEPALA_BRANDING`, `KEPALA_DESAIN`, `KEPALA_KONTEN`):** memantau progres, memberi persetujuan **ACC (`Ya`/`Cancel`) Peminjaman Produk** dari Dashboard Utama maupun modul, melihat evaluasi kinerja Staff Desain, membuat pengumuman/PK, serta booking meeting/studio sesuai wewenang divisi.
  - **HRD (`HRD`):** mempublikasikan pengumuman resmi HRD, mengelola Info Lowongan Pekerjaan & referral WA HRD, dan booking Ruang Meeting.
  - **Webmaster (`WEBMASTER`) & Web Admin (`WEB_ADMIN`):** mengelola whitelist user, role, nomor WA, reset password default, pusat histori lintas modul, dan cetak laporan evaluasi/operasional.
  - **Guest / Tamu (`GUEST`):** akses *read-only* tanpa password, dibatasi hanya ke Papan Pengumuman resmi HRD dan Info Lowongan Pekerjaan.

## Product Purpose

**JC PORTAL** adalah pusat operasional real-time satu pintu untuk tim marketplace, kreatif/desain, studio foto, gudang, dan HRD. Portal ini menggantikan pelacakan manual berbasis spreadsheet yang lambat dan rentan terlewat dengan sinkronisasi lintas perangkat (< 1 detik) di PC kantor maupun HP (PWA).

Ukuran sukses utama dalam pemakaian harian:
1. **Nol order desain terlewat atau telat**, dengan antrean **URGENT** yang selalu menonjol dan mudah dipantau.
2. **Pelacakan peminjaman & pengembalian produk gudang yang transparan**, lengkap dengan persetujuan berjenjang Kapten Tim/Kepala Divisi dan stempel waktu pengembalian otomatis dari Admin Gudang.
3. **Evaluasi performa & kecepatan kerja Staff Desain yang objektif** berbasis data historis dan siap cetak (PDF/print).
4. **Koordinasi satu pintu** untuk jadwal Studio Foto, jadwal Ruang Meeting (bebas bentrok), katalog Product Knowledge, pengumuman kantor, dan info lowongan kerja.

## Positioning

Satu portal operasional real-time dengan matriks hak akses granular (13 role RBAC yang ditegakkan hingga level database) untuk bisnis multi-toko aksesoris/komponen otomotif & motor trail (7 toko resmi), yang dirancang sejak awal berbagi fondasi database dan identitas nomor WhatsApp dengan asisten AI internal **JC Helper** (tanya-jawab spek/SOP, chat-to-action, morning briefing, dan approval pimpinan via WhatsApp tanpa membuka browser).

## Operating Context

- **Perangkat & Lingkungan:** Digunakan harian di **PC/laptop kantor** dan **HP Android/iPhone** (terpasang sebagai PWA di Home Screen), termasuk dari area kerja studio foto dan gudang.
- **Alur Kerja Utama:**
  - *Job Tracker V.2.0:* Admin MP input order (multi-toko, deadline, link bahan, flag URGENT) → Staff Desain ambil PIC & ubah status (`Antrean` → `Pending` → `Selesai` dengan pencatatan jam 24H) → order `Selesai` terkunci *read-only* kecuali Revisi terstruktur & ACC Admin → Kepala Divisi/Webmaster memantau & mencetak Evaluasi Desainer.
  - *Peminjaman Produk:* Staf ajukan pinjam (waktu 24H otomatis) → muncul di Dashboard Kapten Tim/Kepala Divisi untuk ACC (`Ya`/`Cancel`) → Admin Gudang proses status (`Booking` s/d `Selesai!`) → saat `Selesai!` & dicentang ACC Admin Gudang, waktu kembali tercatat otomatis dan baris terkunci permanen.
  - *Studio & Meeting:* Booking berbasis tanggal & slot jam dengan pencegahan bentrok otomatis.
  - *Keamanan Akun:* Login wajib email + password 8 karakter kombinasi huruf & angka untuk seluruh akun non-Guest (default awal `12345678` dengan pengingat wajib ganti yang muncul terus sampai diubah).
- **Ekspansi Terdekat (Fase 4–5):** **JC Helper** via WhatsApp yang mengenali role pengirim dari nomor WA di tabel `users_role` untuk Tanya-Jawab Instan (Product Knowledge/FAQ/SOP), Chat-to-Action, Morning Briefing pagi, dan Approval Cepat pimpinan.

## Capabilities and Constraints

- **7 Toko Resmi Marketplace:** `Godwin`, `Sidji`, `Gudang Trail`, `JSH`, `JC`, `JSH Speedshop`, `Maxiclub`.
- **Arsitektur Produksi Aktif:** Web App statis + PWA di **Cloudflare Pages** (`webapp/`, live di `https://jc-portal-v1-0.pages.dev/`), endpoint Webmaster server-side `/api/admin-users` (Cloudflare Pages Function), serta **Supabase** (`ap-southeast-1`, PostgreSQL + Auth + RLS + Triggers + Realtime WebSocket + `pgvector` untuk fondasi JC Helper).
- **Aturan Bisnis yang Tidak Boleh Dilanggar:**
  - Order Job Tracker berstatus `Selesai` bersifat *read-only* (kecuali Revisi & ACC).
  - Form "Buat Order Baru" (Bagian 2 Job Tracker) disembunyikan bagi role `DESIGNER`.
  - Role `ADMIN_GUDANG` hanya melihat Dashboard Utama (Papan Pengumuman, Info Loker, dan kartu Peminjaman Produk) serta modul Peminjaman Produk; seluruh modul lain dan banner Urgent Job Tracker disembunyikan.
  - Role `GUEST` hanya melihat Papan Pengumuman buatan HRD dan Info Lowongan Kerja tanpa perlu login password.
  - Data peminjaman yang sudah `Selesai!` dan di-ACC Admin Gudang bersifat permanen (*read-only*, tidak bisa dihapus).
  - Format jam operasional menggunakan **24 jam (`HH:mm`) WIB (`Asia/Jakarta`)** dan format tanggal ringkas Indonesia.
- **Keputusan Terbuka (Belum Dikunci):**
  - Custom domain kantor (saat ini menggunakan `https://jc-portal-v1-0.pages.dev/`).
  - Nomor WhatsApp khusus kantor & provider gateway WA untuk aktivasi Fase 4–5 **JC Helper**.
  - Sumber dokumen SOP & FAQ internal untuk basis pengetahuan `jc_helper_docs`.

## Brand Commitments

- **Nama Produk Final:** **JC PORTAL** (portal web operasional) dan **JC Helper** (asisten AI WhatsApp pendamping).
- **Gaya Bahasa (Voice):** Bahasa Indonesia yang **ringkas, jelas, dan profesional santai** — langsung ke inti operasional harian tim kreatif, marketplace, dan gudang, tanpa bahasa birokratis bertele-tele.
- **Aset Aktif:** Ikon aplikasi PWA `JC PORTAL` di `webapp/icon.svg`, `webapp/icon-192.png`, `webapp/icon-512.png`, dan `webapp/apple-touch-icon.png`.

## Evidence on Hand

- **Web App Produksi & Kode Sumber:** `webapp/index.html`, `webapp/supabase-adapter.js`, `webapp/supabase-config.js`, `webapp/functions/api/admin-users.js`, `webapp/manifest.webmanifest`, `webapp/sw.js`.
- **Skema Database & Fondasi JC Helper:** `supabase/001_initial_schema.sql` (8 tabel JC Portal + 3 tabel JC Helper + RLS + triggers + Realtime).
- **Data Operasional Nyata (Tersinkron di Supabase):** 27 akun karyawan aktif, **1.457 order historis Job Tracker** (Januari – 27 November 2026), 3 data Peminjaman Produk, dan 1 Jadwal Studio.
- **Arsip Versi Legacy:** `portal_kantor_terpadu.html` dan `backend_google_apps_script.js` (versi Google Apps Script/Sheets sebelum migrasi).
- **Belum Tersedia (Jangan Difabrikasi):** Dokumen SOP/FAQ resmi untuk `jc_helper_docs`, katalog SKU lengkap di `product_knowledge`, dan logo perusahaan di luar ikon `JC PORTAL`.

## Product Principles

1. **Cepat Dipindai, Zero Delay:** Status, prioritas Urgent, dan aksi utama (ACC, ubah status, ambil PIC) harus langsung terbaca dalam hitungan detik di layar HP maupun PC tanpa menunggu refresh.
2. **Hak Akses Mengurangi Kebisingan:** Setiap role hanya melihat modul dan tombol yang memang menjadi pekerjaannya — keamanan dan fokus kerja ditegakkan serentak di UI maupun database.
3. **Jejak Audit & Waktu yang Jujur:** Jam mulai, jam selesai, log revisi, nama pemberi ACC, dan waktu pengembalian barang tercatat otomatis serta terkunci setelah final agar evaluasi dan pertanggungjawaban selalu objektif.
4. **Satu Data untuk Web & WhatsApp:** Setiap alur di JC PORTAL dirancang bersih dan terstruktur agar siap dijalankan sama persis oleh JC Helper lewat chat WhatsApp tanpa duplikasi aturan.
5. **Ramah Layar HP & Cetak Rapat:** Nyaman dioperasikan satu tangan di HP (PWA) di gudang/studio, sekaligus tetap rapi saat dicetak menjadi laporan resmi/PDF untuk rapat evaluasi.

## Accessibility & Inclusion

- Seluruh antarmuka wajib responsif dan bebas teks terpotong mulai dari lebar layar HP kecil (360px) hingga monitor desktop, dengan kontras ikon/teks yang jelas pada setiap status aktif maupun nonaktif serta kompatibel dengan mode cetak (`@media print`).
