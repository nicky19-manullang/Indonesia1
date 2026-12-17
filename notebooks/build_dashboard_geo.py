"""Attach verified region IDs and simplify geoBoundaries for browser display."""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ALIASES = {"karang asem": "karangasem", "mahakam hulu": "mahakam ulu"}
TOLERANCE = 0.006


def read_regions():
    with (ROOT / "data/clean/regions.csv").open(encoding="utf-8-sig", newline="") as source:
        return list(csv.DictReader(source))


def canonical(value):
    value = value.strip().lower()
    return ALIASES.get(value, value)


def distance_sq(point, start, end):
    dx, dy = end[0] - start[0], end[1] - start[1]
    if dx == 0 and dy == 0:
        return (point[0] - start[0]) ** 2 + (point[1] - start[1]) ** 2
    t = max(0, min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / (dx * dx + dy * dy)))
    return (point[0] - (start[0] + t * dx)) ** 2 + (point[1] - (start[1] + t * dy)) ** 2


def simplify_open(points, tolerance_sq):
    if len(points) <= 2:
        return points
    largest, split = 0, 0
    for index in range(1, len(points) - 1):
        distance = distance_sq(points[index], points[0], points[-1])
        if distance > largest:
            largest, split = distance, index
    if largest <= tolerance_sq:
        return [points[0], points[-1]]
    left = simplify_open(points[: split + 1], tolerance_sq)
    right = simplify_open(points[split:], tolerance_sq)
    return left[:-1] + right


def simplify_ring(ring):
    if len(ring) <= 5:
        return ring
    points = ring[:-1]
    farthest = max(range(1, len(points)), key=lambda index: distance_sq(points[index], points[0], points[0]))
    tolerance_sq = TOLERANCE * TOLERANCE
    first = simplify_open(points[: farthest + 1], tolerance_sq)
    second = simplify_open(points[farthest:] + [points[0]], tolerance_sq)
    result = first[:-1] + second[:-1]
    if result[0] != result[-1]:
        result.append(result[0])
    return result if len(result) >= 4 else ring


def simplify_geometry(geometry):
    kind, coordinates = geometry["type"], geometry["coordinates"]
    if kind == "Polygon":
        geometry["coordinates"] = [simplify_ring(ring) for ring in coordinates]
    elif kind == "MultiPolygon":
        geometry["coordinates"] = [[simplify_ring(ring) for ring in polygon] for polygon in coordinates]
    return geometry


regions = read_regions()
by_name = {canonical(row["name"]): row for row in regions}
source = ROOT / "public/geo/kabkota.geojson"
geojson = json.loads(source.read_text(encoding="utf-8"))
features, mapping, matched = [], [], set()
for feature in geojson["features"]:
    properties = feature.get("properties") or {}
    region = by_name.get(canonical(properties.get("shapeName", "")))
    if region is None:
        continue
    if region["region_id"] in matched:
        raise ValueError(f"Duplicate geometry for {region['name']} ({region['region_id']})")
    matched.add(region["region_id"])
    properties["region_id"] = region["region_id"]
    feature["geometry"] = simplify_geometry(feature["geometry"])
    features.append(feature)
    mapping.append({"shapeID": properties.get("shapeID", ""), "shapeName": properties.get("shapeName", ""), "region_id": region["region_id"], "region_name": region["name"]})

missing = [row["name"] for row in regions if row["region_id"] not in matched]
if missing:
    raise ValueError("Missing region geometries: " + ", ".join(missing))

output = ROOT / "public/geo/kabkota-simplified.geojson"
output.write_text(json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
with (ROOT / "data/clean/geo_mapping.csv").open("w", encoding="utf-8-sig", newline="") as target:
    writer = csv.DictWriter(target, fieldnames=["shapeID", "shapeName", "region_id", "region_name"])
    writer.writeheader()
    writer.writerows(mapping)
print(f"Mapped {len(features)}/{len(regions)} regions; output is {output.stat().st_size / 1_000_000:.2f} MB")
