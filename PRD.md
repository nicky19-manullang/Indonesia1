# PRD: Peta Kerentanan Pangan dan Kemiskinan

**Kompetisi:** AI & Coding Dashboard Challenge, Festival & Expo Sains Data Nasional 2026 (UIN Raden Intan Lampung)
**Tema:** Data for Better Future: From Data to Insight, From Insight to Solution
**Subtema:** Sosial dan Kependudukan (kesejahteraan). Perlu dikonfirmasi ke contact person karena tidak ada subtema "Pangan".
**Status dokumen:** Draft v0.1

---

## 1. Deskripsi Produk

**Judul:** Peta Kerentanan Pangan dan Kemiskinan: Di Mana Bantuan Pangan Harus Didahulukan?

Dashboard web interaktif yang menggabungkan dua indikator BPS, yaitu **Persentase Penduduk Miskin (P0)** dan **Prevalensi Ketidakcukupan Konsumsi Pangan (PoU)** per kabupaten/kota periode 2021-2025. Keduanya dipadukan menjadi **Indeks Prioritas Intervensi Pangan** dengan bobot yang dapat diubah pengguna (juri) lewat slider.

### Latar belakang dan urgensi
- Kemiskinan dan kerentanan pangan sering dibahas terpisah, padahal keduanya tidak selalu beririsan.
- Rata-rata PoU nasional 2025 sebesar 7,89% (sumber: BPS/Bapanas, perlu diverifikasi ulang pada data final), tetapi variasi antardaerah sangat lebar.
- Daerah yang kemiskinannya rendah tetapi PoU-nya tinggi berisiko luput dari program bantuan karena hanya dilihat dari angka kemiskinan.

### Pertanyaan analisis (Tujuan)
1. Daerah mana yang PoU-nya tinggi sekaligus kemiskinannya tinggi?
2. Apakah daerah miskin selalu rentan pangan, atau ada pengecualian?
3. Daerah mana yang perlu intervensi pangan lebih dulu?
4. Bagaimana tren kedua indikator 2021-2025, dan daerah mana yang membaik atau memburuk?

### Pengguna sasaran
- Juri lomba (utama): perlu bisa memakai tanpa login dan melihat insight dengan cepat.
- Pembuat kebijakan daerah, Bapanas, Dinas Sosial, dan peneliti sebagai persona penggunaan nyata.

---

## 2. Data

| # | Dataset | Level | Periode | Sumber |
|---|---------|-------|---------|--------|
| 1 | Persentase Penduduk Miskin (P0) menurut Kabupaten/Kota (persen) | Kab/Kota | 2021-2025 | BPS |
| 2 | Prevalensi Ketidakcukupan Konsumsi Pangan (persen) per Kabupaten/Kota | Kab/Kota | 2021-2025 | BPS/Bapanas |
| 3 | Prevalensi Ketidakcukupan Konsumsi Pangan (persen) | Provinsi/Nasional (asumsi, **perlu dikonfirmasi**) | 2021-2025 | BPS/Bapanas |
| 4 | GeoJSON batas kabupaten/kota | Kab/Kota | n/a | Sumber terbuka (perlu dicari, cantumkan lisensi) |

### Aturan data (sesuai guidebook)
- Sumber dicantumkan dan dapat diverifikasi; tidak ada data fiktif atau sintetik tanpa label eksplisit.
- Tidak ada data pribadi; semua data agregat wilayah.
- Tidak ada manipulasi data. Baris yang kosong ditampilkan sebagai "tidak tersedia", bukan diisi.
- PoU adalah **estimasi berbasis survei**, bukan hitungan langsung. Wajib dijelaskan di halaman Metodologi dan ringkasan PDF.

### Risiko data
- **Pencocokan nama/kode wilayah** antar tabel dan GeoJSON (Kota vs Kabupaten, pemekaran wilayah, pemekaran provinsi Papua). Gunakan kode BPS sebagai kunci, bukan nama.
- **Cakupan tidak sama** antar tahun (daerah baru, data kosong). Hanya daerah dengan data lengkap di kedua indikator yang masuk indeks pada tahun tersebut.
- **Perubahan metodologi** BPS antar tahun, jika ada, harus dicatat.

---

## 3. Metodologi Analisis

### 3.1 Indeks Prioritas
1. Normalisasi min-max per tahun untuk P0 dan PoU: `x_norm = (x - min) / (max - min)`.
2. `Indeks = w_poU * PoU_norm + w_P0 * P0_norm`, dengan `w_poU + w_P0 = 1` (default 0,5 / 0,5, dapat diubah lewat slider).
3. Peringkat dihitung dari indeks; tampilkan Top 10 dan bucket prioritas (Tinggi / Sedang / Rendah berdasarkan persentil, misalnya P75 dan P25).

### 3.2 Kuadran
Scatter PoU (sumbu Y) vs P0 (sumbu X) dengan garis pemisah pada **median nasional** (opsi: rata-rata nasional, dapat dipilih pengguna):
- **Q1 Kritis:** P0 tinggi, PoU tinggi
- **Q2 Rawan Tersembunyi:** P0 rendah, PoU tinggi (temuan utama)
- **Q3 Relatif Aman:** keduanya rendah
- **Q4 Miskin tapi Cukup Pangan:** P0 tinggi, PoU rendah

### 3.3 Statistik pendukung
- Korelasi Pearson dan Spearman antara P0 dan PoU per tahun.
- Perubahan 2021 ke 2025 (selisih poin persentase) per daerah.
- Perhitungan dilakukan dan diverifikasi di notebook Python (pandas/scipy); hasil ditampilkan di dashboard dan hasilnya harus konsisten dengan notebook.

---

## 4. Fitur

### 4.1 Wajib (MVP)
| ID | Fitur | Keterangan |
|----|-------|------------|
| F1 | **Peta choropleth** | Warna per kab/kota; pilihan indikator: P0, PoU, atau Indeks Prioritas. Tooltip nilai dan peringkat. |
| F2 | **Filter tahun dan wilayah** | Dropdown tahun (2021-2025) dan filter provinsi. Interaktivitas utama untuk syarat minimal. |
| F3 | **Slider bobot indeks** | Mengubah bobot PoU vs P0; peta dan ranking langsung ter-update. |
| F4 | **Scatter 4 kuadran** | PoU vs P0, titik diklik untuk membuka profil daerah; ada pilihan garis pemisah (median/rata-rata). |
| F5 | **Ranking Top 10 / Bottom 10** | Bar chart horizontal berdasarkan indikator terpilih. |
| F6 | **Profil daerah** | Line chart tren 2021-2025 P0 dan PoU, dibandingkan dengan rata-rata provinsi dan nasional, plus kartu ringkasan indeks dan kuadran. |
| F7 | **Insight dan rekomendasi** | Panel berisi minimal 3 insight dan 2 rekomendasi yang **dihitung dari data** (bukan teks asal tulis); angka dalam teks diambil dari hasil query. |
| F8 | **Halaman Metodologi dan Sumber** | Definisi indikator, rumus indeks, caveat PoU, sumber data, pernyataan penggunaan AI. |

### 4.2 Tambahan (jika waktu cukup)
| ID | Fitur | Keterangan |
|----|-------|------------|
| F9 | Pencarian daerah | Autocomplete nama kab/kota. |
| F10 | Perbandingan 2 daerah | Side by side tren dan indeks. |
| F11 | Ekspor | Unduh tabel hasil (CSV) dan gambar chart. |
| F12 | Peta perubahan | Choropleth selisih 2021 ke 2025. |

### 4.3 Di luar cakupan
Prediksi/forecasting, login pengguna, input data oleh pengguna, data tingkat desa/kecamatan.

---

## 5. Halaman dan Alur

1. **Beranda/Ringkasan:** judul, masalah singkat, KPI nasional (rata-rata P0, PoU, jumlah daerah di kuadran kritis), peta utama.
2. **Eksplorasi:** scatter kuadran + ranking + slider bobot.
3. **Profil Daerah:** tren dan perbandingan.
4. **Insight dan Rekomendasi.**
5. **Metodologi dan Sumber.**

Desain: responsif (juri bisa membuka di laptop atau HP), kontras warna aman bagi buta warna (skala sekuensial), bahasa Indonesia, label sumber di setiap chart.

---

## 6. Arsitektur dan Teknologi

| Lapisan | Pilihan |
|---------|---------|
| Frontend | React + Vite + TypeScript |
| Peta | react-leaflet + GeoJSON (atau MapLibre) |
| Chart | Recharts atau Apache ECharts |
| State/data fetching | TanStack Query + state lokal untuk slider/filter |
| Database | **Supabase (PostgreSQL)** |
| Akses data | `@supabase/supabase-js`, kunci `anon` dengan RLS read-only |
| Hosting | Vercel atau Netlify (tautan publik tanpa izin) |
| Preprocessing | Python (pandas) di Google Colab/notebook, hasil di-seed ke Supabase |

**Catatan desain:** karena jumlah baris kecil (~500 daerah x 5 tahun), perhitungan indeks dan kuadran dilakukan **di sisi klien** agar slider responsif. Supabase berfungsi sebagai penyimpanan terstruktur dan sumber data tunggal. GeoJSON boleh disajikan sebagai file statis (lebih cepat) atau Supabase Storage.

### Skema database (Supabase / Postgres)

```sql
create table provinces (
  code text primary key,          -- kode BPS provinsi
  name text not null
);

create table regions (
  code text primary key,          -- kode BPS kab/kota
  name text not null,
  type text check (type in ('Kabupaten','Kota')),
  province_code text references provinces(code)
);

create table poverty_rate (        -- Dataset 1 (P0, persen)
  region_code text references regions(code),
  year int check (year between 2021 and 2025),
  p0 numeric(5,2),
  primary key (region_code, year)
);

create table pou_region (          -- Dataset 2 (PoU kab/kota, persen)
  region_code text references regions(code),
  year int check (year between 2021 and 2025),
  pou numeric(5,2),
  primary key (region_code, year)
);

create table pou_province (        -- Dataset 3 (PoU level agregat, persen)
  province_code text references provinces(code),  -- atau 'ID' untuk nasional
  year int,
  pou numeric(5,2),
  primary key (province_code, year)
);

create table data_sources (
  id serial primary key,
  dataset text, publisher text, url text, accessed_on date, notes text
);

-- View gabungan untuk frontend
create view v_region_year as
select r.code, r.name, r.type, r.province_code, p.year, p.p0, q.pou
from regions r
join poverty_rate p on p.region_code = r.code
left join pou_region q on q.region_code = r.code and q.year = p.year;

-- RLS: baca publik, tanpa tulis
alter table regions enable row level security;
-- (ulangi untuk setiap tabel)
create policy "public read" on regions for select using (true);
```

---

## 7. Pemenuhan Persyaratan Guidebook

| Syarat | Pemenuhan |
|--------|-----------|
| Judul ringkas dan menggambarkan masalah | Poin 1 |
| Permasalahan (konteks, urgensi) | Poin 1, tampil di Beranda |
| Tujuan (pertanyaan analisis) | Poin 1, tampil di Beranda |
| Dataset (sumber, periode, jumlah data, variabel) | Poin 2, halaman Metodologi |
| Minimal 3 visualisasi | Choropleth, scatter kuadran, ranking bar, tren line (4) |
| Minimal 1 interaktivitas | Filter tahun/provinsi, slider bobot, klik titik |
| Minimal 3 insight | F7, dihitung dari data |
| Minimal 2 rekomendasi | F7, berbasis hasil kuadran/indeks |
| Sumber dicantumkan jelas | F8 dan footer tiap chart |
| Deklarasi AI | Halaman Metodologi dan ringkasan PDF (Lampiran 2 guidebook) |

### Kriteria penilaian dan fokus
Analisis data (20%): indeks, kuadran, korelasi. Kualitas data (15%): tabel resmi BPS, pencocokan kode wilayah, caveat PoU. Fungsi produk (15%), visualisasi (15%), insight dan rekomendasi (15%), relevansi masalah (10%), presentasi (10%).

---

## 8. Deliverables (sesuai ketentuan pengumpulan)

- [ ] Tautan dashboard publik (dibuka juri tanpa izin)
- [ ] `DASHBOARD_NamaTim_NamaKampus.pdf` berisi tautan
- [ ] `RINGKASAN_NamaTim_NamaKampus.pdf` (maks. 3 halaman, A4, Times New Roman 12pt, spasi 1,5, memuat judul, nama tim, kampus, masalah, data, metode, visualisasi utama, insight, rekomendasi, tools, deklarasi AI)
- [ ] Dataset atau tautan sumber
- [ ] Video demo (tautan aktif)
- [ ] Source code (repo)
- [ ] `ORISINALITAS_NamaTim_NamaKampus.pdf` (ditandatangani ketua tim dan dosen pembimbing)

---

## 9. Rencana Pengerjaan

| Tahap | Pekerjaan |
|-------|-----------|
| 1 | Rapikan dan validasi data 2021-2025 di notebook; cocokkan kode wilayah; cari GeoJSON |
| 2 | Buat skema Supabase, seed data, atur RLS |
| 3 | Scaffold React: layout, koneksi Supabase, peta + filter |
| 4 | Scatter kuadran, ranking, slider indeks, profil daerah |
| 5 | Insight/rekomendasi dinamis, halaman Metodologi |
| 6 | QA (konsistensi angka dengan notebook, uji di HP, uji tautan tanpa login), deploy |
| 7 | Video demo, ringkasan PDF, surat orisinalitas, pengumpulan |

> **Catatan jadwal:** guidebook menetapkan batas pengumpulan 16 Desember 2026 pukul 23.59 WIB. Konfirmasi ke contact person apakah masih ada kelonggaran sebelum scope dikunci.

---

## 10. Pertanyaan Terbuka

1. Dataset ke-3 (PoU) itu level provinsi, nasional, atau versi lain? Struktur dan tabel `pou_province` menunggu konfirmasi.
2. Apakah semua tabel berisi kode wilayah BPS, atau hanya nama?
3. Apakah ada nilai kosong di 2021-2025 dan bagaimana cakupan jumlah daerahnya per tahun?
4. Sumber GeoJSON kab/kota yang akan dipakai dan lisensinya.
5. Subtema final setelah konfirmasi panitia.
6. Nama tim dan kampus (untuk penamaan file).