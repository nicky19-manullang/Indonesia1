"""Ubah 3 CSV bersih (data/clean) menjadi 3 file SQL seed di supabase/.

Jalankan setelah clean_data.py:   python notebooks/make_seed.py
Hasil: supabase/seed_1_regions.sql, seed_2_indicators.sql, seed_3_province_year.sql
"""
import csv, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLEAN = os.path.join(ROOT, 'data', 'clean')
OUT = os.path.join(ROOT, 'supabase')
os.makedirs(OUT, exist_ok=True)
CHUNK = 500


def q(s):
    return "'" + s.replace("'", "''") + "'"


def n(s):
    return 'null' if s.strip() == '' else str(float(s))


def write(fname, table, cols, rows):
    path = os.path.join(OUT, fname)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'-- Seed {table}: {len(rows)} baris. Jalankan setelah schema.sql.\n')
        for i in range(0, len(rows), CHUNK):
            part = rows[i:i + CHUNK]
            f.write(f'insert into {table} ({", ".join(cols)}) values\n')
            f.write(',\n'.join('  (' + ', '.join(r) + ')' for r in part))
            f.write(';\n\n')
    print(f'{fname}: {len(rows)} baris')


def load(name):
    with open(os.path.join(CLEAN, name), encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


regions = load('regions.csv')
write('seed_1_regions.sql', 'regions', ['region_id', 'name', 'type', 'province'],
      [[q(r['region_id']), q(r['name']), q(r['type']), q(r['province'])] for r in regions])

ind = load('indicators_region_year.csv')
write('seed_2_indicators.sql', 'indicators', ['region_id', 'year', 'p0', 'pou'],
      [[q(r['region_id']), r['year'], n(r['p0']), n(r['pou'])] for r in ind])

prov = load('province_year.csv')
write('seed_3_province_year.sql', 'province_year', ['province', 'year', 'p0_province', 'pou_province'],
      [[q(r['province']), r['year'], n(r['p0_province']), n(r['pou_province'])] for r in prov])