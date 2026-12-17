"""Build the small, checked dashboard dataset from the cleaned CSV files."""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        return list(csv.DictReader(source))


regions = read_csv(ROOT / "data/clean/regions.csv")
indicators = read_csv(ROOT / "data/clean/indicators_region_year.csv")
province_year = read_csv(ROOT / "data/clean/province_year.csv")

payload = {
    "regions": [
        {"region_id": row["region_id"], "name": row["name"], "type": row["type"], "province": row["province"]}
        for row in regions
    ],
    "indicators": [
        {
            "region_id": row["region_id"],
            "name": row["name"],
            "province": row["province"],
            "year": int(row["year"]),
            "p0": float(row["p0"]) if row["p0"] else None,
            "pou": float(row["pou"]) if row["pou"] else None,
        }
        for row in indicators
    ],
    "province_year": [
        {
            "province": row["province"],
            "year": int(row["year"]),
            "p0_province": float(row["p0_province"]) if row["p0_province"] else None,
            "pou_province": float(row["pou_province"]) if row["pou_province"] else None,
        }
        for row in province_year
    ],
}

output = ROOT / "src/data/dashboard.json"
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"Wrote {len(regions)} regions and {len(indicators)} region-year rows to {output}")
