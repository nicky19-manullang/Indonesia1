"""Bersihkan 15 CSV BPS/Bapanas (P0 dan PoU, 2021-2025) menjadi 3 tabel rapi.

Letakkan file ini di  <root-proyek>/notebooks/clean_data.py
Letakkan 15 CSV mentah di <root-proyek>/data/raw/
Hasil ditulis ke       <root-proyek>/data/clean/
Jalankan dari mana saja:  python notebooks/clean_data.py
"""
import csv, io, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'data', 'raw')
OUT = os.path.join(ROOT, 'data', 'clean')
YEARS = [2021, 2022, 2023, 2024, 2025]
CANON = {'D I YOGYAKARTA': 'DI YOGYAKARTA', 'KEPULAUAN RIAU': 'KEP. RIAU'}

os.makedirs(OUT, exist_ok=True)


def classify(filename):
    """Kenali jenis file dari namanya, tahan terhadap spasi/koma/underscore."""
    n = re.sub(r'[^a-z0-9]+', ' ', filename.lower())
    m = re.findall(r'\b(20\d\d)\b', n)
    if not filename.lower().endswith('.csv') or not m:
        return None
    year = int(m[-1])
    if 'penduduk miskin' in n:
        return 'p0', year
    if 'prevalensi' in n and 'kabupaten kota' in n:
        return 'pou_kab', year
    if 'prevalensi' in n:
        return 'pou_prov', year
    return None


files = {}
for fn in os.listdir(RAW):
    c = classify(fn)
    if c:
        files[c] = os.path.join(RAW, fn)
missing = [(k, y) for k in ('p0', 'pou_kab', 'pou_prov') for y in YEARS if (k, y) not in files]
if missing:
    sys.exit(f'File belum lengkap di {RAW}. Kurang: {missing}')


def read(path):
    with open(path, encoding='utf-8-sig', newline='') as f:
        return list(csv.reader(f))[3:]  # 3 baris pertama = judul


def val(s):
    s = s.strip()
    return None if s in ('', '-') else float(s)


def norm(n):
    return re.sub(r'\s+', ' ', n.strip().lower())


# --- P0: baris provinsi = huruf kapital semua; kab/kota di bawahnya
p0, order = {}, []
for y in YEARS:
    cur, seq = None, []
    for name, v in read(files[('p0', y)]):
        name = CANON.get(name.strip(), name.strip())
        if name == name.upper() and not name.startswith('KOTA'):
            cur = name
            seq.append((cur, None, val(v)))
        else:
            seq.append((cur, name, val(v)))
    if y == YEARS[0]:
        order = [(p, r) for p, r, _ in seq]
    elif [(p, r) for p, r, _ in seq] != order:
        sys.exit(f'Urutan daerah P0 tahun {y} berbeda dari 2021, periksa file.')
    for p, r, v in seq:
        p0.setdefault((p, r), {})[y] = v

prov_names = [p for p, r in order if r is None]
regions = [(p, r) for p, r in order if r is not None]

# --- PoU kab/kota: urutan sama dengan P0 (tanpa baris provinsi)
pou, mism = {}, []
for y in YEARS:
    d = read(files[('pou_kab', y)])
    if len(d) != len(regions):
        sys.exit(f'Jumlah baris PoU kab/kota {y} = {len(d)}, seharusnya {len(regions)}.')
    for (p, r), (n, v) in zip(regions, d):
        if norm(n) != norm(r):
            mism.append((y, r, n))
        pou.setdefault((p, r), {})[y] = val(v)
if mism:
    sys.exit(f'Nama tidak cocok antara P0 dan PoU: {mism[:5]}')

# --- PoU provinsi + nasional
pprov = {}
for y in YEARS:
    for n, v in read(files[('pou_prov', y)]):
        pprov.setdefault(n.strip(), {})[y] = val(v)


def num(x):
    return '' if x is None else x


rid = {k: f'R{i:03d}' for i, k in enumerate(regions, 1)}

with open(os.path.join(OUT, 'regions.csv'), 'w', newline='', encoding='utf-8') as fo:
    w = csv.writer(fo)
    w.writerow(['region_id', 'name', 'type', 'province'])
    for p, r in regions:
        w.writerow([rid[(p, r)], r, 'Kota' if r.startswith('Kota ') else 'Kabupaten', p])

with open(os.path.join(OUT, 'indicators_region_year.csv'), 'w', newline='', encoding='utf-8') as fo:
    w = csv.writer(fo)
    w.writerow(['region_id', 'name', 'province', 'year', 'p0', 'pou'])
    for p, r in regions:
        for y in YEARS:
            w.writerow([rid[(p, r)], r, p, y, num(p0[(p, r)][y]), num(pou[(p, r)][y])])

with open(os.path.join(OUT, 'province_year.csv'), 'w', newline='', encoding='utf-8') as fo:
    w = csv.writer(fo)
    w.writerow(['province', 'year', 'p0_province', 'pou_province'])
    for p in prov_names:
        for y in YEARS:
            w.writerow([p, y, num(p0[(p, None)][y]), num(pprov.get(p, {}).get(y))])
    for y in YEARS:
        w.writerow(['INDONESIA', y, '', num(pprov['INDONESIA'][y])])

print('SELESAI')
print('  provinsi:', len(prov_names), '| kab/kota:', len(regions))
print('  baris indikator:', len(regions) * len(YEARS))
print('  hasil di:', OUT)