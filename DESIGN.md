---
name: JC PORTAL
description: Sistem desain operasional real-time untuk tim marketplace, desain, studio foto, gudang, dan HRD.
colors:
  brand-primary: "#4f46e5"
  brand-hover: "#4338ca"
  brand-soft: "#eef2ff"
  brand-tint: "#e0e7ff"
  brand-deep: "#1e1b4b"
  sidebar-navy: "#0f172a"
  surface-canvas: "#f8fafc"
  surface-card: "#ffffff"
  border-subtle: "#e2e8f0"
  text-primary: "#0f172a"
  text-secondary: "#475569"
  text-muted: "#64748b"
  status-urgent: "#e11d48"
  status-urgent-bg: "#fff1f2"
  status-success: "#059669"
  status-success-bg: "#ecfdf5"
  status-warning: "#d97706"
  status-warning-bg: "#fffbeb"
  status-warehouse: "#0d9488"
  status-warehouse-bg: "#f0fdfa"
  status-revision: "#7e22ce"
  status-revision-bg: "#faf5ff"
typography:
  headline:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 800
    lineHeight: 1.35
  body:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.04em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  pill: "9999px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.brand-primary}"
    textColor: "{colors.surface-card}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.brand-hover}"
  button-warehouse:
    backgroundColor: "{colors.status-warehouse}"
    textColor: "{colors.surface-card}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
  card-surface:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.lg}"
    padding: "20px"
  input-field:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
  badge-urgent:
    backgroundColor: "{colors.status-urgent}"
    textColor: "{colors.surface-card}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
---

# Design System: JC PORTAL

## Overview

**Creative North Star: "The Precision Dispatch Desk"**

JC PORTAL adalah ruang kerja operasional berkecepatan tinggi untuk tim marketplace, desainer, studio foto, gudang, dan HRD. Kepadatan antarmuka ditata seperti meja kontrol dispatch modern: sidebar gelap yang tenang menjadi jangkar navigasi, sementara area kerja terang berlatar bersih menjaga keterbacaan angka, tenggat waktu, dan badge status dalam satu lirikan — baik di monitor kantor maupun satu tangan di layar HP gudang.

Ekspresi merek hadir lewat ketajaman hierarki, konsistensi warna semantik status, dan respons instan real-time — bukan lewat dekorasi berlebihan. Setiap batas, warna status, dan interaksi mengarahkan perhatian staf langsung ke pekerjaan yang butuh tindakan sekarang (order URGENT, pengajuan menunggu ACC, atau barang yang sudah siap diambil).

**Key Characteristics:**
- Jangkar navigasi gelap yang stabil di sisi kiri dengan kanvas kerja terang ber kontras tinggi.
- Warna status fungsional yang tegas dan konsisten lintas modul (`URGENT` merah rose, `ACC/Selesai` hijau emerald, `Menunggu/Pending` kuning amber, `Gudang/Peminjaman` teal, `Revisi` ungu).
- Numerik tabular untuk seluruh angka KPI, tanggal, jam 24H WIB, dan laporan cetak resmi.
- Desain mobile-first yang ramah jempol di HP (anti-zoom 16px, safe-area iOS, kartu mobile tanpa geser horizontal).

## Colors

Palet ini memadukan aksen indigo elektrik sebagai suara aksi primer dengan netral slate yang dingin serta spektrum warna status fungsional untuk pemindaian cepat.

### Primary
- **Electric Indigo** (`#4f46e5`): Tombol aksi utama, item navigasi aktif, tautan interaktif, dan cincin fokus keyboard.
- **Deep Indigo** (`#4338ca`): State hover tombol primer dan penekanan aktif.
- **Indigo Wash** (`#eef2ff`) & **Indigo Tint** (`#e0e7ff`): Latar highlight seleksi teks, badge role, dan permukaan aktif ringan.

### Secondary
- **Warehouse Teal** (`#0d9488`) & **Teal Mist** (`#f0fdfa`): Identitas khusus modul **Peminjaman Produk**, panel persetujuan pimpinan, dan penanda waktu pinjam.
- **Urgent Crimson** (`#e11d48`) & **Crimson Tint** (`#fff1f2`): Penanda mutlak untuk order **URGENT**, aksi hapus/batal, dan kontrol Super Admin Webmaster.
- **Approved Emerald** (`#059669`) & **Emerald Mist** (`#ecfdf5`): Status `Selesai`, `ACC (Ya)`, `Kembali ke Gudang`, dan indikator koneksi **`Realtime Live`**.
- **Pending Amber** (`#d97706`) & **Amber Mist** (`#fffbeb`): Peringatan default password, status `Pending`, dan antrean `Menunggu ACC`.
- **Revision Violet** (`#7e22ce`) & **Violet Mist** (`#faf5ff`): Badge revisi desain dan sub-tab **Evaluasi Staff Desain**.

### Neutral
- **Dispatch Navy** (`#0f172a`): Latar sidebar navigasi, header tabel, dan teks utama ber-kontras tinggi.
- **Canvas Slate** (`#f8fafc`): Latar halaman utama agar kartu putih terpisah jelas tanpa bayangan berat.
- **Pure Paper** (`#ffffff`): Permukaan kartu, tabel, input, dan dialog modal.
- **Hairline Slate** (`#e2e8f0`): Garis pemisah struktural 1px antar kartu, baris tabel, dan border input.
- **Ink Secondary** (`#475569`) & **Ink Muted** (`#64748b`): Teks keterangan sekunder dan metadata (rasio kontras ≥ 4,76:1 di atas putih).

### Named Rules
**The Semantic Signal Rule.** Warna merah (`#e11d48`), hijau (`#059669`), kuning (`#d97706`), dan ungu (`#7e22ce`) hanya digunakan untuk menyatakan status operasional atau bahaya — tidak pernah dipakai sekadar hiasan.

**The Single Primary Token Rule.** Seluruh elemen aksen primer menggunakan token `brand-*` (`#4f46e5`), bukan campuran acak `indigo-*` mentah.

## Typography

**Display & Headline Font:** Inter (fallback `system-ui, -apple-system, sans-serif`)
**Body Font:** Inter (fallback `system-ui, -apple-system, sans-serif`)
**Numeric Treatment:** `font-variant-numeric: tabular-nums` pada seluruh tabel, kartu KPI, dan stempel jam 24H.

**Character:** Sans-serif geometris-humanis yang sangat tajam pada ukuran kecil (12–14px) untuk antarmuka data padat, tabel operasional, dan laporan cetak A4.

### Hierarchy
- **Headline** (700, 15px mobile / 20px desktop, line-height 1.25): Satu-satunya `<h1>` halaman (`#page-title`) di top header sticky; satu baris `truncate` agar tidak pernah terpotong di layar HP.
- **Title** (800, 14–16px, line-height 1.35): Judul kartu modul, modal dialog, dan bagian utama Job Tracker.
- **Body** (400–500, 13–14px, line-height 1.5): Brief produk, catatan revisi, deskripsi pengumuman, dan isi tabel.
- **Label** (700, 11–12px, uppercase, tracking `0.04em`): Header kolom tabel, label KPI, dan label input formulir.

### Named Rules
**The Mobile 16px Input Rule.** Seluruh `<input>`, `<select>`, dan `<textarea>` wajib berukuran `16px` pada layar `< 640px` agar Safari iOS tidak melakukan auto-zoom saat mengetik.

**The Contrast Floor Rule.** Teks terlemah di atas permukaan terang tidak boleh lebih pudar dari `#64748b` (`text-slate-500`, ≥ 4,5:1 WCAG AA), dan tidak ada teks di bawah `11px`.

## Layout

- **App Shell:** Sidebar kiri tetap selebar `272px` (`w-[272px]`) pada layar `lg` (≥ 1024px) yang berubah menjadi laci geser (*off-canvas drawer*) di mobile/tablet, berdampingan dengan area konten utama (`max-w-7xl` / `1280px` terpusat).
- **Sticky Header:** Tinggi fleksibel minimal `56px` mobile / `64px` desktop (`min-h-14 sm:min-h-16`) dengan kompensasi `env(safe-area-inset-top)` untuk PWA iPhone.
- **Spacing Rhythm:** Padding konten `16px` di mobile (`p-4`) dan `32px` di desktop (`p-8`), jarak antar-seksi `24px` (`space-y-6`), grid kartu KPI 2 kolom di mobile hingga 4–5 kolom di desktop.
- **Responsive Data Display:** Modul padat aksi di HP (**Peminjaman Produk** dan **Antrean Job Tracker**) menggunakan **tampilan kartu bertumpuk** di layar `< md` (`< 768px`) dan tabel penuh di `≥ md`; tabel lainnya dibungkus `overflow-x-auto`.
- **Print Layout (`@media print`):** Sidebar, header, modal, dan toast disembunyikan otomatis; kop laporan resmi dan tabel ber-border tajam ditampilkan siap cetak PDF/A4.

## Elevation & Depth

JC PORTAL menggunakan pendekatan **struktural berbasis border + lapisan tonal** sebagai dasar, dengan bayangan lembut minimalis hanya untuk mengangkat kartu interaktif, tombol primer, dan dialog modal.

### Shadow Vocabulary
- **Card Rest** (`box-shadow: 0 1px 2px 0 rgba(15, 23, 42, 0.05)`): Pemisah halus di atas kanvas `#f8fafc`.
- **Card Hover / Action** (`box-shadow: 0 4px 12px -2px rgba(15, 23, 42, 0.08)`): Respon elevasi saat kartu navigasi diarahkan kursor.
- **Modal Dialog** (`box-shadow: 0 20px 25px -5px rgba(15, 23, 42, 0.15)`): Fokus terisolasi di atas backdrop `rgba(15, 23, 42, 0.5)` dengan `backdrop-filter: blur(4px)`.

## Shapes

- **Kartu & Panel Utama:** Sudut membulat ramah namun profesional (`16px` / `rounded-2xl`) dengan garis tepi 1px `#e2e8f0`.
- **Tombol & Field Input:** Sudut sedang (`12px` / `rounded-xl` untuk kontrol utama; `8px` / `rounded-lg` untuk kontrol inline di dalam tabel).
- **Badge Status & Pill Header:** Kapsul penuh (`9999px` / `rounded-full`) untuk penanda status cepat (`URGENT`, `Realtime Live`, counter sidebar).

## Components

### Buttons
- **Shape:** Sudut `12px` (`rounded-xl`) untuk aksi utama, `8px` (`rounded-lg`) untuk aksi inline, dan kapsul (`9999px`) untuk kontrol header.
- **Primary:** Latar `#4f46e5`, teks putih `#ffffff`, font `700`, padding `10px 16px`, hover `#4338ca`.
- **Warehouse Accent:** Latar `#0d9488`, teks putih, hover `#0f766e` khusus aksi Peminjaman Produk.
- **Focus & Touch:** Cincin fokus keyboard `2px solid #4f46e5` (`outline-offset: 2px`) pada `:focus-visible`; target sentuh minimal `36×36px` pada layar sentuh (`pointer: coarse`).

### Cards / Containers
- **Corner Style:** `16px` radius (`rounded-2xl`), latar `#ffffff`, border 1px `#e2e8f0`, bayangan halus `shadow-sm`.
- **Interactive Quick Card:** Menggunakan elemen `<button type="button">` penuh agar aksesibel via keyboard, dengan pergeseran border ke `#6366f1` saat hover.

### Inputs / Fields
- **Style:** Latar `#ffffff` atau `#f8fafc`, border 1px `#e2e8f0`, sudut `12px`, `caret-color: #4f46e5`, ukuran teks `16px` di mobile (`< 640px`) dan `14px` di desktop.
- **Focus:** Ring indigo 2px (`#6366f1`) tanpa pergeseran layout.
- **Accessibility:** Setiap field terhubung melalui `<label for>` atau `aria-label`, dan grup checkbox menggunakan `<fieldset>` + `<legend>`.

### Navigation
- **Sidebar Desktop/Mobile:** Latar `#0f172a`, item default `#cbd5e1`, hover latar `#1e293b` + teks putih, aktif latar `#4f46e5` + teks putih (atau `#e11d48` khusus Dashboard Webmaster).
- **Sub-tabs:** Bar tab horizontal dengan pill aktif `#0f172a` / `#7e22ce` untuk perpindahan cepat tanpa scroll panjang (Bagian 3 & 4 Job Tracker).

### Modals
- **Accessibility & Structure:** Wajib memiliki `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, dukungan tutup via tombol **`Escape`**, jebakan fokus `Tab`/`Shift+Tab`, dan pemulihan fokus saat ditutup.

## Do's and Don'ts

### Do:
- **Do** gunakan token CSS `:root` dan skala `brand-*` untuk setiap aksi primer agar konsisten di seluruh modul.
- **Do** gunakan format waktu 24H WIB (`HH:mm`) dengan `tabular-nums` pada seluruh tabel, badge waktu, dan laporan.
- **Do** sediakan tampilan kartu mobile (`< md`) untuk daftar operasional beraksi banyak agar tidak memaksa scroll horizontal di HP.
- **Do** hormati `@media (prefers-reduced-motion: reduce)` dan `env(safe-area-inset-*)` untuk kenyamanan PWA iOS & Android.

### Don't:
- **Don't** gunakan class Tailwind v4-only (`shadow-xs`, `backdrop-blur-xs`, `w-68`) selama proyek menggunakan Tailwind v3.
- **Don't** pakai teks abu-abu pudar (`#94a3b8` / `text-slate-400`) di atas permukaan putih/terang atau teks di bawah `11px`.
- **Don't** gunakan `<div onclick>` untuk kartu atau tombol navigasi; selalu gunakan `<button type="button">` semantik.
- **Don't** bundel data demo palsu (`@kantor.id`) di dalam HTML produksi.
