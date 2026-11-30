---
name: JC PORTAL
description: Sistem desain operasional real-time untuk tim marketplace, desain, studio foto, gudang, dan HRD.
colors:
  brand-primary: "#dc2626"
  brand-hover: "#b91c1c"
  brand-soft: "#fef2f2"
  brand-tint: "#fee2e2"
  brand-deep: "#7f1d1d"
  sidebar-navy: "#141416"
  surface-canvas: "#f7f7f8"
  surface-card: "#ffffff"
  border-subtle: "#e2e2e4"
  text-primary: "#141416"
  text-secondary: "#4b4b4f"
  text-muted: "#666666"
  status-urgent: "#b91c1c"
  status-urgent-bg: "#fef2f2"
  status-success: "#059669"
  status-success-bg: "#ecfdf5"
  status-warning: "#d97706"
  status-warning-bg: "#fffbeb"
  status-warehouse: "#333336"
  status-warehouse-bg: "#efefef"
  status-revision: "#52525b"
  status-revision-bg: "#f4f4f5"
  dark-canvas: "#0c0c0e"
  dark-sidebar: "#0d0d0f"
  dark-card: "#161619"
  dark-elevated: "#1f1f23"
  dark-border: "#2b2b30"
  dark-text-primary: "#f4f4f6"
  dark-text-muted: "#a1a4ad"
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

Palet korporat **Merah — Putih — Abu — Hitam** memadukan aksen merah korporat yang tegas sebagai suara aksi primer dengan netral abu-hitam matte yang bersih serta warna status fungsional untuk pemindaian cepat.

### Primary
- **Corporate Red** (`#dc2626`): Tombol aksi utama, item navigasi aktif, tautan interaktif, dan cincin fokus keyboard.
- **Deep Crimson** (`#b91c1c`): State hover tombol primer dan penekanan aktif.
- **Blush Wash** (`#fef2f2`) & **Red Tint** (`#fee2e2`): Latar highlight seleksi teks, badge role, dan permukaan aktif ringan.

### Secondary
- **Approved Emerald** (`#059669`) & **Emerald Mist** (`#ecfdf5`): Status `Selesai`, `ACC (Ya)`, `Kembali ke Gudang`, dan indikator koneksi **`Realtime Live`**.
- **Pending Amber** (`#d97706`) & **Amber Mist** (`#fffbeb`): Peringatan default password, status `Pending`, dan antrean `Menunggu ACC`.
- **Urgent Crimson** (`#b91c1c`) & **Blush Tint** (`#fef2f2`): Penanda mutlak untuk order **URGENT** dan aksi hapus/batal.

### Neutral
- **Matte Black** (`#141416`): Latar sidebar navigasi, header tabel, dan teks utama ber-kontras tinggi.
- **Canvas Gray** (`#f7f7f8`): Latar halaman utama agar kartu putih terpisah jelas tanpa bayangan berat.
- **Pure Paper** (`#ffffff`): Permukaan kartu, tabel, input, dan dialog modal.
- **Hairline Gray** (`#e2e2e4`): Garis pemisah struktural 1px antar kartu, baris tabel, dan border input.
- **Ink Secondary** (`#4b4b4f`) & **Ink Muted** (`#666666`): Teks keterangan sekunder dan metadata (rasio kontras ≥ 5,74:1 di atas putih).

### Corporate Dark Mode (`html.dark`)
- **Obsidian Canvas** (`#0c0c0e`) & **Matte Sidebar** (`#0d0d0f`): Latar kerja gelap netral tanpa semburat biru.
- **Carbon Card** (`#161619`) & **Elevated Charcoal** (`#1f1f23`): Permukaan kartu, modal, dan panel bertingkat dengan border `#2b2b30` / `#3a3a42`.
- **Dark Ink Primary** (`#f4f4f6`), **Secondary** (`#d4d4d8`), **Muted** (`#a1a4ad`): Teks ber-kontras tinggi (≥ 6,5:1 di atas Carbon).
- **Theme Persistence & Print Safety:** Inisialisasi anti-FOUC sebelum first paint (membaca `localStorage.jc_portal_theme` atau OS `prefers-color-scheme`), toggle `#btn-theme-toggle` di header, dan fallback otomatis kertas putih pada `@media print`.

### Named Rules
**The Corporate Palette Rule.** Seluruh aksen primer menggunakan merah korporat `brand-*` (`#dc2626`), permukaan memakai netral abu-hitam murni (`#141416`, `#f7f7f8`, `#ffffff` pada Light Mode; `#0c0c0e`, `#161619`, `#1f1f23` pada Dark Mode), dan tidak ada sisa warna biru/indigo mentah.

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

**The Contrast Floor Rule.** Teks terlemah di atas permukaan terang tidak boleh lebih pudar dari `#666666` (`text-slate-500`, ≥ 5,74:1 WCAG AA), teks terlemah di atas permukaan gelap tidak lebih pudar dari `#a1a4ad` (`--dark-text-muted`), dan tidak ada teks di bawah `11px`.

## Layout

- **App Shell:** Sidebar kiri tetap selebar `272px` (`w-[272px]`) pada layar `lg` (≥ 1024px) yang berubah menjadi laci geser (*off-canvas drawer*) di mobile/tablet, berdampingan dengan area konten utama (`max-w-7xl` / `1280px` terpusat).
- **Sticky Header:** Tinggi fleksibel minimal `56px` mobile / `64px` desktop (`min-h-14 sm:min-h-16`) dengan kompensasi `env(safe-area-inset-top)` untuk PWA iPhone, dilengkapi tombol toggle tema terang/gelap (`#btn-theme-toggle`).
- **Spacing Rhythm:** Padding konten `16px` di mobile (`p-4`) dan `32px` di desktop (`p-8`), jarak antar-seksi `24px` (`space-y-6`), grid kartu KPI 2 kolom di mobile hingga 4–5 kolom di desktop.
- **Responsive Data Display:** Modul padat aksi di HP (**Peminjaman Produk**, **Antrean Job Tracker**, **Rekap Sisa Cuti**, dan **Audit Log Chat WA**) menggunakan **tampilan kartu bertumpuk** di layar `< md` (`< 768px`) dan tabel penuh di `≥ md`; tabel lainnya dibungkus `overflow-x-auto`.
- **Print Layout (`@media print`):** Sidebar, header, modal, dan toast disembunyikan otomatis; kop laporan resmi dan tabel ber-border tajam selalu ditampilkan di atas kertas putih bersih meski Dark Mode aktif.

## Elevation & Depth

JC PORTAL menggunakan pendekatan **struktural berbasis border + lapisan tonal** sebagai dasar, dengan bayangan lembut minimalis hanya untuk mengangkat kartu interaktif, tombol primer, dan dialog modal.

### Shadow Vocabulary
- **Card Rest** (`box-shadow: 0 1px 2px 0 rgba(20, 20, 22, 0.05)`): Pemisah halus di atas kanvas `#f7f7f8`.
- **Card Hover / Action** (`box-shadow: 0 4px 12px -2px rgba(20, 20, 22, 0.08)`): Respon elevasi saat kartu navigasi diarahkan kursor.
- **Modal Dialog** (`box-shadow: 0 20px 25px -5px rgba(20, 20, 22, 0.18)`): Fokus terisolasi di atas backdrop `rgba(10, 10, 11, 0.55)` dengan `backdrop-filter: blur(4px)`.

## Shapes

- **Kartu & Panel Utama:** Sudut membulat ramah namun profesional (`16px` / `rounded-2xl`) dengan garis tepi 1px `#e2e2e4` (Light) atau `#2b2b30` (Dark).
- **Tombol & Field Input:** Sudut sedang (`12px` / `rounded-xl` untuk kontrol utama; `8px` / `rounded-lg` untuk kontrol inline di dalam tabel).
- **Badge Status & Pill Header:** Kapsul penuh (`9999px` / `rounded-full`) untuk penanda status cepat (`URGENT`, `Realtime Live`, counter sidebar).

## Components

### Buttons
- **Shape:** Sudut `12px` (`rounded-xl`) untuk aksi utama, `8px` (`rounded-lg`) untuk aksi inline, dan kapsul (`9999px`) untuk kontrol header.
- **Primary:** Latar `#dc2626` (Corporate Red), teks putih `#ffffff`, font `700`, padding `10px 16px`, hover `#b91c1c`.
- **Warehouse Accent:** Latar `#333336` (Matte Charcoal) / `#0d9488` untuk status gudang, teks putih, hover gelap.
- **Focus & Touch:** Cincin fokus keyboard `2px solid #dc2626` (`outline-offset: 2px`) pada `:focus-visible`; target sentuh minimal `36×36px` pada layar sentuh (`pointer: coarse`).

### Cards / Containers
- **Corner Style:** `16px` radius (`rounded-2xl`), latar `#ffffff` (Dark: `#161619`), border 1px `#e2e2e4` (Dark: `#2b2b30`), bayangan halus `shadow-sm`.
- **Interactive Quick Card:** Menggunakan elemen `<button type="button">` penuh agar aksesibel via keyboard, dengan pergeseran border ke `#dc2626` / `#fca5a5` saat hover.

### Inputs / Fields
- **Style:** Latar `#ffffff` atau `#f7f7f8` (Dark: `#1b1b1f`), border 1px `#e2e2e4` (Dark: `#3a3a42`), sudut `12px`, `caret-color: #dc2626`, ukuran teks `16px` di mobile (`< 640px`) dan `14px` di desktop.
- **Focus:** Ring merah korporat 2px (`#ef4444`) tanpa pergeseran layout.
- **Accessibility:** Setiap field terhubung melalui `<label for>` atau `aria-label`, dan grup checkbox menggunakan `<fieldset>` + `<legend>`.

### Navigation
- **Sidebar Desktop/Mobile:** Latar `#141416` (Dark: `#0d0d0f`), item default `#cccccc`, hover latar `#222224` + teks putih, aktif latar `#dc2626` + teks putih.
- **Sub-tabs:** Bar tab horizontal dengan pill aktif `#141416` / `#dc2626` untuk perpindahan cepat tanpa scroll panjang (Bagian 3 & 4 Job Tracker).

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
