#!/usr/bin/env python3
"""Bridges, underpasses and short joints that build.py leaves out of roads.json (they are not painted on the ground).
Without them the walking network falls into separate pieces. -> public/data/galata/links.json, same fields as roads.json plus k: bridge | tunnel | joint"""
import json, sys
from pathlib import Path
import pyproj
from shapely.geometry import box, shape
from shapely.ops import substring, transform
ROOT = Path(__file__).parents[2]; CFG = json.loads((ROOT / "cities/galata.json").read_text()); o = CFG["origin"]; g = CFG["grid"]
fwd = pyproj.Transformer.from_crs(4326, f"+proj=tmerc +lat_0={o['lat']} +lon_0={o['lon']} +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m", always_xy=True).transform
m = json.loads((ROOT / "public/data/galata/manifest.json").read_text())["grid"]; PAD = box(m["minX"], m["minY"], m["minX"] + m["nx"] * m["chunk"], m["minY"] + m["ny"] * m["chunk"]).buffer(30)
W = {"primary": 9.5, "secondary": 8.5, "tertiary": 7, "footway": 2.6, "steps": 3, "path": 2, "cycleway": 2.4}; CARS = {"motorway", "trunk", "primary", "secondary"}; out = []
def parts(q): return [q] if q.geom_type == "LineString" else [x for x in getattr(q, "geoms", []) if x.geom_type == "LineString"]
for f in json.loads((ROOT / "data/raw/segment.geojson").read_text())["features"]:
    p = f["properties"]
    if p["subtype"] != "road": continue
    l = transform(fwd, shape(f["geometry"]))
    if l.geom_type != "LineString" or not l.intersects(PAD): continue
    lv = p.get("level_rules") or []; low = bool(lv and not lv[0]["between"] and lv[0]["value"] < 0); cut = []
    for r in p.get("road_flags") or []:
        for k in ("tunnel", "bridge"):
            if f"is_{k}" in (r.get("values") or []): a, b = r["between"] or (0, 1); cut.append((a, b, k))
    if low: cut = [(0, 1, "tunnel")]
    else:
        t, keep = 0, []
        for a, b, _ in sorted(cut): keep += [(t, a)] if a > t else []; t = max(t, b)
        keep += [(t, 1)] if t < 1 else []
        cut += [(a, b, "joint") for a, b in keep for q in parts(substring(l, a, b, normalized=True).intersection(PAD)) if q.length < 1]
    for a, b, k in cut:
        if k == "tunnel" and p["class"] in CARS: continue
        for q in parts(substring(l, a, b, normalized=True).intersection(PAD)): out.append(dict(p=[[round(x, 1), round(y, 1)] for x, y in q.coords], c=p["class"], w=W.get(p["class"], 4), s="a", n=(p.get("names") or {}).get("primary"), k=k))
(ROOT / "public/data/galata/links.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":"))); import collections; print(collections.Counter((q["k"], q["c"]) for q in out))
