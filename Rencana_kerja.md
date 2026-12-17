# Rencana Kerja: Peta Kerentanan Pangan dan Kemiskinan

Dari kondisi sekarang sampai deploy dan berkas pengumpulan. Estimasi jam adalah perkiraan kasar untuk satu orang yang dibantu AI; sesuaikan dengan tim.

## Status saat ini
- [x] PRD, data bersih (514 kab/kota x 2021-2025), skema + seed Supabase, koneksi React ke Supabase terbukti jalan
- [x] GeoJSON geoBoundaries terunduh (519 fitur, hanya `shapeName`), belum dipetakan ke 514 daerah
- [x] Peta dashboard: 514/514 daerah telah dipasangkan; GeoJSON untuk browser 2,77 MB, alias nama dicatat di skrip dan tabel pemetaan
- [x] Dashboard MVP: ringkasan, peta, pencarian + zoom ke wilayah, filter, indeks berbobot, kuadran, ranking Top/Bottom 10, profil tren dan rekomendasi kontekstual, korelasi, insight, serta metodologi
- [x] Dashboard mencoba membaca Supabase dan kembali ke snapshot lokal bila layanan tidak tersedia
- [ ] Notebook acuan angka, QA responsif/manual, deploy, dan berkas pengumpulan masih perlu diselesaikan

## Tahap 0. Keputusan awal (paralel, 15 menit)
Hal yang tidak bisa kita tentukan sendiri:
- [ ] **Hubungi contact person**: apakah masih bisa submit (batas di guidebook 16 Des 23.59 WIB sudah lewat), dan apakah subtema "Sosial dan Kependudukan" boleh untuk tema pangan + kemiskinan.
- [ ] Tetapkan **nama tim, kampus, anggota (2-3 orang, kampus sama), dosen pembimbing**. Dosen perlu tanda tangan surat orisinalitas, jadi hubungi paling awal.

## Tahap 1. Peta siap pakai (1-2 jam)
Output: `data/clean/geo_mapping.csv` (shapeID ke region_id) dan `public/geo/kabkota.geojson` yang sudah membawa `region_id`.
- [x] Lampirkan `kabkota.geojson` agar dicocokkan dengan 514 daerah
- [x] Putuskan manual nama yang berbeda ejaan: `Karang Asem` → `Karangasem`, `Mahakam Hulu` → `Mahakam Ulu`
- [x] Sisipkan `region_id` ke setiap fitur, cek: 514 daerah semua punya bentuk di peta
- [x] Cek ukuran file (hasil untuk dashboard 2,77 MB)

Selesai bila: tidak ada daerah di data tanpa bentuk di peta, dan sebaliknya.

## Tahap 2. Notebook analisis, acuan angka (2-3 jam)
Output: `notebooks/analisis.ipynb` + `notebooks/hasil_acuan.json`.
- [ ] Indeks prioritas (min-max per tahun, bobot 0,5/0,5), bucket P75/P25
- [ ] Kuadran (garis pemisah median nasional, opsi rata-rata)
- [ ] Korelasi Pearson dan Spearman per tahun
- [ ] Perubahan 2021 ke 2025 per daerah; daftar daerah membaik/memburuk
- [ ] Kandidat insight (minimal 3) dan rekomendasi (minimal 2) yang **semua angkanya berasal dari output notebook**
- [ ] Simpan angka acuan (top 10, jumlah per kuadran, korelasi) ke JSON untuk dicocokkan dengan dashboard

Selesai bila: setiap angka yang akan tampil di dashboard bisa ditelusuri ke sel notebook.

## Tahap 3. Fondasi frontend (2-3 jam)
Output: aplikasi React dengan layout, routing, dan data dari Supabase.
- [ ] Struktur halaman: Beranda, Eksplorasi, Profil Daerah, Insight, Metodologi
- [ ] `useRegionData` (TanStack Query) membaca `v_region_year` dan `province_year`
- [ ] Modul hitung `src/utils` (normalisasi, indeks, kuadran, korelasi) sebagai fungsi murni
- [ ] Uji fungsi hitung terhadap `hasil_acuan.json` (angkanya harus sama)
- [ ] State global: tahun, provinsi, bobot, indikator terpilih
- [ ] Tema visual, palet buta-warna aman (skala sekuensial), bahasa Indonesia

## Tahap 4. Fitur inti (6-8 jam)
Urutan sesuai nilai bagi juri:
- [x] **F1 Peta choropleth**: indikator P0 / PoU / Indeks, tooltip nilai + peringkat
- [x] **F2 Filter** tahun (2021-2025) dan provinsi
- [x] **F3 Slider bobot** indeks, peta dan ranking ikut berubah seketika
- [x] **F4 Scatter 4 kuadran**: klik titik membuka profil daerah
- [x] **F5 Ranking** Top/Bottom 10 menurut indikator terpilih
- [x] **F6 Profil daerah**: tren 2021-2025 dibandingkan dengan rata-rata provinsi dan PoU nasional; nilai agregat yang kosong tetap kosong

Selesai bila: syarat minimal guidebook terpenuhi (3+ visualisasi, 1+ interaktivitas).

## Tahap 5. Insight, rekomendasi, metodologi (2-3 jam)
- [x] **F7** panel insight dan rekomendasi dihitung dari data (bukan teks tulisan tangan)
- [x] **F8** halaman Metodologi dan Sumber, wajib memuat:
  - definisi P0 dan PoU, rumus indeks, alasan bobot default
  - caveat: PoU adalah estimasi survei; nilai ekstrem di Papua apa adanya dari sumber; provinsi Papua baru kosong 2021-2023
  - sumber data (BPS/Bapanas), atribusi geoBoundaries (CC BY 4.0)
  - **pernyataan penggunaan AI** (alat dan tujuan, sesuai Lampiran 2)
- [ ] Opsional bila waktu ada: pencarian daerah, bandingkan 2 daerah, ekspor CSV

## Tahap 6. QA (2-3 jam)
- [ ] Angka dashboard = angka notebook (top 10, jumlah per kuadran, korelasi)
- [ ] Uji di HP dan laptop; layout tidak pecah
- [ ] Performa: peta termuat cepat, slider tidak patah-patah
- [ ] Tidak ada error di Console (F12)
- [ ] Uji skenario juri: buka tautan di jendela incognito tanpa login
- [ ] Keamanan: `.env.local` tidak ikut ter-commit; kunci hanya `anon`; tabel hanya bisa dibaca

## Tahap 7. Deploy (1-2 jam)
- [ ] Push ke repo GitHub (publik, untuk source code)
- [ ] Deploy ke Vercel atau Netlify; isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di pengaturan environment
- [ ] Tambah aturan SPA fallback (agar tautan langsung ke halaman tidak 404)
- [ ] Uji tautan publik di incognito dan di HP
- [ ] Supabase gratis bisa dijeda saat tidak aktif; pastikan project tetap aktif sampai pengumuman pemenang

## Tahap 8. Berkas pengumpulan (3-4 jam, bisa mulai paralel sejak Tahap 5)
Penamaan file persis: `NamaTim` dan `NamaKampus` tanpa spasi.
- [ ] `DASHBOARD_NamaTim_NamaKampus.pdf` berisi tautan dashboard
- [ ] `RINGKASAN_NamaTim_NamaKampus.pdf`: maks 3 halaman, A4, Times New Roman 12 pt, spasi 1,5. Memuat judul, nama tim, kampus, masalah, data, metode, visualisasi utama, insight, rekomendasi, tools, deklarasi AI. (Tiga halaman dengan spasi 1,5 itu ketat, jadi tulis ringkas.)
- [ ] `ORISINALITAS_NamaTim_NamaKampus.pdf`: ditandatangani ketua tim dan dosen pembimbing
- [ ] Dataset atau tautan sumber, source code (repo)
- [ ] Video demo (tautan aktif, dapat diakses tanpa izin)
- [ ] KTM atau surat aktif kuliah seluruh anggota (satu PDF), bukti follow tiga akun Instagram panitia
- [ ] Tabel AI Assistance Disclosure (Lampiran 2)
- [ ] Centang Lampiran 3 (daftar periksa), lalu submit lewat formulir panitia

## Tahap 9. Jika lolos final
Format 13 menit: presentasi masalah-data-insight 5 menit, demo 3 menit, tanya jawab 5 menit.
- [ ] Skrip presentasi + alur demo yang dilatih sampai pas 3 menit
- [ ] Siapkan jawaban untuk pertanyaan sulit: kenapa bobot 0,5/0,5, keterbatasan PoU, mengapa kuadran memakai median, kenapa tidak ada data 2026
- [ ] Ikut technical meeting dan uji layar-berbagi di Zoom

## Jalur kritis dan risiko
| Risiko | Dampak | Cara jaga |
|--------|--------|-----------|
| Batas pengumpulan sudah lewat | Karya tidak diproses | Tahap 0, tanya panitia hari ini |
| Pencocokan nama peta ke data gagal | Peta kosong atau salah | Tahap 1: pencocokan terverifikasi, ambigu diputuskan manual |
| Angka dashboard beda dari notebook | Kredibilitas analisis (20%) turun | Notebook jadi acuan, uji otomatis di Tahap 3 dan 6 |
| Insight ditulis tanpa dasar data | Melanggar aturan AI/data lomba | Teks insight dihitung dari data |
| Tanda tangan dosen terlambat | Berkas tidak lengkap | Hubungi dosen di Tahap 0 |
| Supabase dijeda atau tautan mati | Juri tak bisa membuka | Cek tautan sebelum dan sesudah pengumpulan |

## Perkiraan total
Sekitar 20-28 jam kerja efektif. Jalur tercepat: Tahap 0-1 hari ini, Tahap 2-3 berikutnya, Tahap 4-5 inti, lalu QA, deploy, dan berkas.
