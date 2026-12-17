# PanganLens

Dashboard eksplorasi data kemiskinan dan kerentanan pangan kabupaten/kota di Indonesia, 2021–2025.

## Jalankan secara lokal

```bash
npm install
npm run dev
```

Dashboard mencoba memuat `regions`, `indicators`, dan `province_year` dari Supabase jika `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` tersedia. Jika tidak tersedia atau jaringan/database gagal, dashboard otomatis memakai data bersih yang dibundel dari `data/clean/`. Supabase tidak wajib untuk menjalankan antarmuka.

## Fitur

- Peta choropleth untuk P0, PoU, dan indeks prioritas.
- Pencarian daerah yang menyorot dan membawa peta ke lokasi pilihan.
- Filter tahun dan provinsi, serta bobot indeks yang dapat diubah.
- Kuadran, Top 10/Bottom 10, korelasi Pearson dan Spearman, serta profil tren daerah.
- Deskripsi profil dan rekomendasi awal sesuai kuadran, dengan perubahan P0/PoU sejak 2021.
- Insight dan rekomendasi yang dihitung ulang dari filter terpilih.
- Metodologi, sumber indikator, lisensi geometri, dan deklarasi penggunaan AI.

## Memperbarui data

Letakkan CSV sumber terbaru di `data/raw/`, jalankan `python notebooks/clean_data.py`, kemudian bangun ulang data dashboard dengan:

```bash
python notebooks/build_dashboard_data.py
python notebooks/build_dashboard_geo.py
```

Pencocokan geometri memeriksa semua 514 kode daerah. Alias nama `Karang Asem` dan `Mahakam Hulu` dicatat eksplisit dalam skrip peta. File GeoJSON hasil untuk dashboard ditulis ke `public/geo/kabkota-simplified.geojson`; tabel auditnya ada di `data/clean/geo_mapping.csv`.

## Sumber dan atribusi

- Indikator P0 dan PoU: tabel statistik [BPS](https://www.bps.go.id/).
- Batas kabupaten/kota: [geoBoundaries](https://www.geoboundaries.org/), lisensi CC BY 4.0.
- Peta dasar: © OpenStreetMap contributors.

## Produksi

```bash
npm run build
npm run preview
```

Sajikan folder `dist/` sebagai situs statis. Pastikan hosting mengaktifkan fallback SPA bila menambahkan URL halaman langsung.
