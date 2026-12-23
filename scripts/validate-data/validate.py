"""Automatic data quality gate. Fails when the processed data is broken; prints a short report."""
import gzip, json, math, pathlib, sys
from shapely.geometry import Polygon
ROOT = pathlib.Path(__file__).resolve().parents[2]; D = ROOT / "public/data" / (sys.argv[1] if len(sys.argv) > 1 else "galata")
m = json.loads((D / "manifest.json").read_text()); g = m["grid"]; bad = []; n = inv = nohs = 0; hs = {}
if len(gzip.decompress((D / "terrain.bin").read_bytes())) != g["tnx"] * g["tny"] * 2: bad.append("terrain size")
for cy in range(g["ny"]):
    for cx in range(g["nx"]):
        c = json.loads((D / f"chunks/{cx}_{cy}.json").read_text())
        if len(gzip.decompress((D / f"chunks/{cx}_{cy}.bin").read_bytes())) != g["splat"] ** 2 * 6: bad.append(f"surface map {cx}_{cy}")
        for b in c["b"]:
            n += 1; hs[b["hs"]] = hs.get(b["hs"], 0) + 1; p = Polygon(b["p"][0])
            if not p.is_valid or p.area < 4: inv += 1
            if not 1 <= b["h"] <= 120 or not math.isfinite(b["b"]): bad.append(f"height {b['i']}")
            if b["hs"] not in "mfe" or not b["i"]: nohs += 1
if inv > n * .01: bad.append(f"{inv} invalid footprints")
if nohs: bad.append(f"{nohs} buildings without provenance")
for a in m["quality"]["terrain_anchors"]:
    if abs(a["after"] - a["z"]) > 1.5: bad.append(f"anchor {a['name']} off by {a['after'] - a['z']:.1f} m")
size = sum(f.stat().st_size for f in D.rglob("*") if f.is_file()) / 1e6
rep = {"buildings": n, "invalid_footprints": inv, "height_source": hs, "size_mb": round(size, 2), "problems": bad}
(ROOT / "docs/reports/data-quality.json").write_text(json.dumps(rep | m["quality"], ensure_ascii=False, indent=1)); print(json.dumps(rep, indent=1)); sys.exit(bool(bad))
