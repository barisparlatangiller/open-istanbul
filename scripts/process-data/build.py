"""Turn raw open data into the compact, chunked format the web app loads.

Local frame: transverse Mercator centred on the city origin, metres, +x east, +y north.
Every guessed value is tagged as such in the output (hs = height source, est = estimated).
"""
import collections, datetime, gzip, json, math, pathlib, re, sys
import numpy as np, rasterio
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage as nd
from shapely import STRtree, make_valid
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely import transform as _tf
from shapely.ops import unary_union

ROOT = pathlib.Path(__file__).resolve().parents[2]
city = json.loads((ROOT / "cities" / f"{sys.argv[1] if len(sys.argv) > 1 else 'galata'}.json").read_text())
RAW, OUT = ROOT / "data/raw", ROOT / "public/data" / city["id"]
(OUT / "chunks").mkdir(parents=True, exist_ok=True)
O, G = city["origin"], city["grid"]
PROJ = f"+proj=tmerc +lat_0={O['lat']} +lon_0={O['lon']} +k=1 +ellps=WGS84"
fwd = Transformer.from_crs("EPSG:4326", PROJ, always_xy=True).transform
inv = Transformer.from_crs(PROJ, "EPSG:4326", always_xy=True).transform
C, NX, NY = G["chunk"], G["nx"], G["ny"]
X0, Y0 = G["minX"], G["minY"]; X1, Y1 = X0 + C * NX, Y0 + C * NY
CORE = box(X0, Y0, X1, Y1)
wx0, wy0 = fwd(*city["wideBbox"][:2]); wx1, wy1 = fwd(*city["wideBbox"][2:])
WIDE = box(wx0 + 60, wy0 + 60, wx1 - 60, wy1 - 60)
Q = collections.OrderedDict()  # quality report
rng = np.random.default_rng(1348)
r1 = lambda v: round(float(v), 1); r2 = lambda v: round(float(v), 2)

def feats(t):
    for f in json.loads((RAW / f"{t}.geojson").read_text())["features"]:
        g = _tf(shape(f["geometry"]), fwd, interleaved=False)
        yield f["id"], f["properties"], g
def name(p): return (p.get("names") or {}).get("primary")
def polys(g):
    if g.is_empty: return []
    if g.geom_type == "Polygon": return [g]
    return [q for q in getattr(g, "geoms", []) for q in polys(q)]
def src(p):
    s = (p.get("sources") or [{}])[0]; return s.get("dataset"), s.get("record_id"), s.get("update_time")

# ---------------------------------------------------------------- water & land
water = unary_union([make_valid(g).intersection(WIDE.buffer(200)) for _, p, g in feats("water")
                     if g.geom_type != "Point" and p.get("subtype") in ("ocean", "physical") and p.get("class") in ("ocean", "bay", "strait")])
water = unary_union(polys(water))
land = WIDE.buffer(200).difference(water)

# ---------------------------------------------------------------- buildings
blds, raw_n, bad, tiny = [], 0, 0, 0
KIND = {"mosque": "mosque", "church": "church", "synagogue": "church", "train_station": "public", "government": "public",
        "school": "public", "university": "public", "hospital": "public", "industrial": "industrial", "warehouse": "industrial",
        "shed": "shed", "roof": "shed", "hotel": "hotel", "apartments": "apartments"}
for i, p, g in feats("building"):
    if not g.intersects(WIDE): continue
    raw_n += 1
    if p.get("is_underground"): continue
    if not g.is_valid: bad += 1; g = make_valid(g)
    ps = polys(g)
    if not ps: continue
    g = max(ps, key=lambda q: q.area)
    if g.area < 12: tiny += 1; continue
    ds, rid, upd = src(p)
    blds.append(dict(id=i, g=g, h=p.get("height"), fl=p.get("num_floors"), kind=KIND.get(p.get("class"), "generic"), cls=p.get("class"),
                     name=name(p), ds=ds, rid=rid, upd=(upd or "")[:10], roof=p.get("roof_shape")))
# duplicates: a machine-detected footprint mostly covered by an OSM one
tree = STRtree([b["g"] for b in blds]); drop = set()
for k, b in enumerate(blds):
    for j in tree.query(b["g"]):
        if j == k or j in drop: continue
        o = blds[j]
        if o["g"].area < b["g"].area: continue
        if b["g"].intersection(o["g"]).area > 0.6 * b["g"].area and (o["ds"] == "OpenStreetMap" or b["ds"] != "OpenStreetMap") and k != j and not (abs(o["g"].area - b["g"].area) < .01 and j > k):
            drop.add(k); break
blds = [b for k, b in enumerate(blds) if k not in drop]
Q["buildings_raw_wide"], Q["invalid_geometries_repaired"], Q["tiny_dropped"], Q["duplicates_dropped"] = raw_n, bad, tiny, len(drop)

# ---------------------------------------------------------------- terrain: surface model -> estimated ground
STEP = 10
wnx, wny = int((wx1 - wx0) // STEP) + 1, int((wy1 - wy0) // STEP) + 1
gx, gy = np.meshgrid(wx0 + np.arange(wnx) * STEP, wy0 + np.arange(wny) * STEP)
lon, lat = inv(gx, gy)
def dem_read(f):
    with rasterio.open(RAW / f) as r:
        a = r.read(1).astype("f8"); t = r.transform
        c = (lon - t.c) / t.a - .5; l = (lat - t.f) / t.e - .5
        ok = (c > -1) & (c < r.width) & (l > -1) & (l < r.height)
        return np.where(ok, nd.map_coordinates(a, [np.clip(l, 0, r.height - 1), np.clip(c, 0, r.width - 1)], order=1), np.nan)
dsm = dem_read("dem.tif"); e = dem_read("demEast.tif"); dsm = np.where(np.isnan(dsm), e, dsm); dsm = np.nan_to_num(dsm)
def raster(gs, step, x0, y0, nx, ny, ss=1):
    im = Image.new("L", (nx * ss, ny * ss)); d = ImageDraw.Draw(im)
    f = lambda c: [((x - x0) / step * ss + ss * .5, (y - y0) / step * ss + ss * .5) for x, y in c]
    for g in gs:
        for q in polys(g):
            d.polygon(f(q.exterior.coords), fill=255)
            for h in q.interiors: d.polygon(f(h.coords), fill=0)
    a = np.asarray(im, "f8") / 255
    return a.reshape(ny, ss, nx, ss).mean((1, 3))
W = raster([water], STEP, wx0, wy0, wnx, wny, 2) > .5
B = raster([b["g"] for b in blds], STEP, wx0, wy0, wnx, wny, 4)
dens = nd.gaussian_filter(B, 3)
gauss = nd.gaussian_filter
opened = gauss(nd.grey_opening(np.where(W, 0, dsm), 9), 3)          # removes roofs narrower than ~90 m
ground = opened - 9.0 * dens                                         # dense blocks have no open pixel to find: subtract typical bias
shore = nd.distance_transform_edt(~W) * STEP
ground = np.maximum(ground, 0)
ramp = np.clip(shore / 70, 0, 1); ramp = ramp * ramp * (3 - 2 * ramp)
ground = 1.3 + ground * ramp
res = []
for a in city["elevationAnchors"]:                                   # published spot heights
    x, y = fwd(a["lon"], a["lat"]); z = nd.map_coordinates(ground, [[(y - wy0) / STEP], [(x - wx0) / STEP]], order=1)[0]
    res.append((x, y, a["z"] - z)); a["before"] = r1(z); a["rawDsm"] = r1(nd.map_coordinates(dsm, [[(y - wy0) / STEP], [(x - wx0) / STEP]], order=1)[0])
S = 170.
K = np.array([[math.exp(-((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) / 2 / S / S) for q in res] for p in res])
w = np.linalg.solve(K, [p[2] for p in res])
for (x, y, _), k in zip(res, w): ground += k * np.exp(-((gx - x) ** 2 + (gy - y) ** 2) / 2 / S / S) * ramp
ground = np.maximum(ground, 1.2)
idx = nd.distance_transform_edt(W, return_distances=False, return_indices=True)
ground = np.where(W, ground[tuple(idx)], ground); ground = gauss(ground, 1.2)
def zat(x, y): return nd.map_coordinates(ground, [np.atleast_1d((np.asarray(y) - wy0) / STEP), np.atleast_1d((np.asarray(x) - wx0) / STEP)], order=1, mode="nearest")
TS = G["terrainStep"]; tnx, tny = int((X1 - X0) / TS) + 1, int((Y1 - Y0) / TS) + 1
tx, ty = np.meshgrid(X0 + np.arange(tnx) * TS, Y0 + np.arange(tny) * TS)
T = nd.map_coordinates(ground, [(ty - wy0) / STEP, (tx - wx0) / STEP], order=3)
T = np.round(np.maximum(T, 1.1) * 100) / 100
def ground_at(x, y):
    """Exactly the triangle interpolation the renderer and physics use."""
    u = min(max((x - X0) / TS, 0), tnx - 1.0001); v = min(max((y - Y0) / TS, 0), tny - 1.0001); i, j = int(u), int(v); u -= i; v -= j
    a, b, c, d = T[j, i], T[j, i + 1], T[j + 1, i], T[j + 1, i + 1]
    return a + (b - a) * u + (d - b) * v if u >= v else a + (d - c) * u + (c - a) * v
T_i = np.round(T * 100).astype("<u2"); (OUT / "terrain.bin").write_bytes(gzip.compress(T_i.tobytes(), 9, mtime=0))
bs = 5; bt = np.where(W, -3, ground)[::bs, ::bs]
(OUT / "backdrop-terrain.bin").write_bytes(gzip.compress(np.round(bt * 10).astype("<i2").tobytes(), 9, mtime=0))
for a in city["elevationAnchors"]: a["after"] = r1(ground_at(*fwd(a["lon"], a["lat"])))
Q["terrain_anchors"] = city["elevationAnchors"]

# ---------------------------------------------------------------- heights
core = [b for b in blds if CORE.contains(b["g"].centroid)]
known = [(b["g"].centroid.x, b["g"].centroid.y, b["fl"]) for b in core if b["fl"] and 2 <= b["fl"] <= 9]
kx = np.array(known)
for b in blds:
    c = b["g"].centroid; A = b["g"].area; rnd = (int(re.sub(r"\D", "", b["id"])[:9] or 7) * 2654435761 % 2**32) / 2**32; b["rnd"] = rnd
    if b["h"]: b["hs"] = "measured"; b["fl"] = b["fl"] or max(1, round(b["h"] / 3.3))
    elif b["fl"]: b["hs"] = "floors"; b["h"] = b["fl"] * 3.3 + .6
    else:
        b["hs"] = "estimated"
        d2 = (kx[:, 0] - c.x) ** 2 + (kx[:, 1] - c.y) ** 2; ww = 1 / (d2 + 80 ** 2)
        f = (ww * kx[:, 2]).sum() / ww.sum() + (rnd - .5) * 2.4
        if A < 35: f = 1 + rnd
        elif A < 70: f = min(f, 3 + rnd)
        elif A > 2500: f = min(f, 4)
        if b["kind"] == "shed": f = 1
        if b["cls"] in ("house",): f = 3
        b["fl"] = max(1, int(round(f))); b["h"] = b["fl"] * 3.3 + .6
        if b["kind"] == "mosque": b["h"] = min(13, 5 + math.sqrt(A) * .33); b["fl"] = 2
        if b["kind"] == "church": b["h"] = min(16, 7 + math.sqrt(A) * .35); b["fl"] = 2
Q["core_buildings"] = len(core)
Q["core_height_source"] = dict(collections.Counter(b["hs"] for b in core)); Q["core_footprint_source"] = dict(collections.Counter(b["ds"] for b in core))

# ---------------------------------------------------------------- roads
DEF = {"primary": 9.5, "secondary": 8.5, "tertiary": 7, "residential": 6, "living_street": 5.5, "unclassified": 6, "service": 4.5, "pedestrian": 6,
       "footway": 2.6, "steps": 3, "path": 2, "cycleway": 2.4, "unknown": 4}
btree = STRtree([b["g"] for b in core]); bg = [b["g"] for b in core]
def flag_ranges(p, flag):
    out = []
    for r in (p.get("road_flags") or []) + (p.get("rail_flags") or []):
        if flag in (r.get("values") or []): out.append(tuple(r["between"] or (0, 1)))
    return out
def pieces(line, cuts):
    """Remove [a,b] ranges (fractions) from a line."""
    keep, t = [], 0
    for a, b in sorted(cuts):
        if a > t: keep.append((t, a))
        t = max(t, b)
    if t < 1: keep.append((t, 1))
    from shapely.ops import substring
    return [q for a, b in keep for q in [substring(line, a, b, normalized=True)] if q.geom_type == "LineString" and q.length > .5]
roads, trams, wsrc = [], [], collections.Counter()
PAD = CORE.buffer(30)
for i, p, g in feats("segment"):
    if g.geom_type != "LineString" or not g.intersects(PAD): continue
    lv = p.get("level_rules") or []; lvl = lv[0]["value"] if lv and not lv[0]["between"] else 0
    if p["subtype"] == "rail":
        if p["class"] == "tram":
            q = g.intersection(PAD)
            trams += [x for x in ([q] if q.geom_type == "LineString" else getattr(q, "geoms", [])) if x.geom_type == "LineString"]
        continue
    if p["subtype"] != "road": continue
    c = p["class"]; cuts = flag_ranges(p, "is_tunnel") + flag_ranges(p, "is_bridge")
    if lvl < 0: continue
    surf = (p.get("road_surface") or [{}])[0].get("value")
    for q in pieces(g, cuts):
        q = q.intersection(PAD)
        for ln in ([q] if q.geom_type == "LineString" else [x for x in getattr(q, "geoms", []) if x.geom_type == "LineString"]):
            if ln.length < 1: continue
            wd = DEF.get(c, 4); how = "class default"
            wr = p.get("width_rules")
            if wr and wr[0].get("value"): wd = float(wr[0]["value"]); how = "mapped"
            else:
                cl = []
                for t in np.linspace(.08, .92, max(3, int(ln.length // 8))):
                    pt = ln.interpolate(t, normalized=True); j = btree.query_nearest(pt, max_distance=12, all_matches=False)
                    if len(j): cl.append(bg[j[0]].distance(pt))
                    else: cl.append(12)
                m = float(np.percentile(cl, 35)) * 2 - .3
                if m < wd: wd = max(1.4, m); how = "clearance between buildings"
            wsrc[how] += 1
            stone = c in ("pedestrian", "living_street", "footway", "steps", "path") or surf == "paving_stones"
            roads.append(dict(id=i, l=ln, c=c, w=round(wd, 1), n=name(p), s="stone" if stone else "asphalt", hw=how, o=any(a.get("access_type") == "denied" and (a.get("when") or {}).get("heading") == "backward" for a in (p.get("access_restrictions") or []))))
Q["core_road_segments"], Q["road_width_source"] = len(roads), dict(wsrc)

# Footprints and street centrelines come from different surveys and sometimes touch. Trim walls back to 1 m from a
# centreline so mapped streets stay passable; buildings a street really runs through (> 4 m inside) are left alone.
lt = STRtree([r["l"] for r in roads]); trimmed = 0
for k, b in enumerate(core):
    near = [roads[j]["l"] for j in lt.query(b["g"].buffer(1.0)) if roads[j]["l"].distance(b["g"]) < 1.0]
    near = [l for l in near if l.intersection(b["g"]).length < 4]
    if not near: continue
    q = b["g"].difference(unary_union([l.buffer(1.0, quad_segs=2) for l in near])); ps = polys(q)
    if ps:
        q = max(ps, key=lambda t: t.area).simplify(.1)
        if q.geom_type == "Polygon" and q.is_valid and q.area > .8 * b["g"].area: b["g"] = q; trimmed += 1
bg = [b["g"] for b in core]; btree = STRtree(bg); Q["footprints_trimmed_for_streets"] = trimmed

# ---------------------------------------------------------------- bridges (footprints are mapped; deck levels are estimates)
decks = []
DECK = {b["match"]: (b["id"], b["z"], b["ramp"], b["walk"], b.get("name")) for b in city.get("bridges", [])}
for i, p, g in feats("infrastructure"):
    if p.get("subtype") == "bridge" and g.geom_type == "Polygon" and g.area > 3000 and name(p) in DECK and CORE.intersects(g):
        key, z, rp, walk, label = DECK[name(p)]
        rr = g.minimum_rotated_rectangle; c = list(rr.exterior.coords); e = sorted([(math.dist(c[k], c[k + 1]), k) for k in range(4)])
        k = e[0][1]; m = lambda k: ((c[k % 4][0] + c[(k + 1) % 4][0]) / 2, (c[k % 4][1] + c[(k + 1) % 4][1]) / 2)
        a, b = m(k), m(k + 2); a, b = (a, b) if a[1] < b[1] else (b, a); L = math.dist(a, b)
        ext = 0 if key == "metro" else 28
        ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        a = (a[0] - ux * ext, a[1] - uy * ext); b = (b[0] + ux * ext, b[1] + uy * ext)
        wd = g.area / L
        decks.append(dict(id=key, name=name(p) or label or "", a=[r2(a[0]), r2(a[1])], b=[r2(b[0]), r2(b[1])], w=r1(min(wd, e[0][0], 42)), z=z, ramp=rp, walk=walk,
                          za=r2(ground_at(*a)), zb=r2(ground_at(*b))))
deck_g = unary_union([LineString([d["a"], d["b"]]).buffer(d["w"] / 2, cap_style=2) for d in decks if d["walk"]])

# ---------------------------------------------------------------- surface maps (signed distance fields, 1 m)
PX = 1.0; M = 4
RNX, RNY = int((X1 - X0) / PX) + 2 * M, int((Y1 - Y0) / PX) + 2 * M; rx0, ry0 = X0 - M * PX, Y0 - M * PX
def sdf(gs):
    """Distance field measured on a 0.25 m raster, then averaged to 1 m texels: straight kerbs stay straight."""
    k = 4; hi = raster(gs, PX / k, rx0 - PX * .5 + PX / k / 2, ry0 - PX * .5 + PX / k / 2, RNX * k, RNY * k) > .5
    d = (nd.distance_transform_edt(hi).astype("f4") - nd.distance_transform_edt(~hi).astype("f4")) / k
    return np.clip(np.round(128 + d.reshape(RNY, k, RNX, k).mean((1, 3)) * 16), 0, 255).astype("u1")
solid = unary_union(bg)
road_poly = lambda sel: [r["l"].buffer(r["w"] / 2, cap_style=1) for r in roads if sel(r)]
asphalt, stone = road_poly(lambda r: r["s"] == "asphalt"), road_poly(lambda r: r["s"] == "stone")
green, plaza = [], []
for i, p, g in feats("land_use"):
    if g.geom_type == "Point" or not g.intersects(CORE): continue
    g = make_valid(g).intersection(PAD)
    if p.get("class") in ("grass", "park", "garden", "cemetery"): green.append((p["class"], g))
    if p.get("class") in ("pedestrian", "plaza"): plaza.append(g)
for i, p, g in feats("land"):
    if p.get("class") in ("forest", "scrub") and g.geom_type != "Point" and g.intersects(CORE): green.append((p["class"], make_valid(g).intersection(PAD)))
layers = [sdf(asphalt), sdf(stone + plaza), sdf([g for _, g in green]), sdf([water])]
ao = np.clip(nd.distance_transform_edt(raster(bg, PX, rx0, ry0, RNX, RNY, 2) < .5) * 24, 0, 255).astype("u1")
tr = sdf([t.buffer(1.5, cap_style=2) for t in trams]) if trams else np.zeros_like(ao)
layers += [ao, tr]
SP = int(C / PX) + 2 * M
for cy in range(NY):
    for cx in range(NX):
        y, x = int(cy * C / PX), int(cx * C / PX)
        st = np.stack([l[y:y + SP, x:x + SP] for l in layers], 0)
        (OUT / "chunks" / f"{cx}_{cy}.bin").write_bytes(gzip.compress(st.tobytes(), 9, mtime=0))

# ---------------------------------------------------------------- chunk content
chunks = collections.defaultdict(lambda: dict(b=[], trees=[], lamps=[], benches=[], bollards=[], steps=[], signs=[], cross=[], stops=[]))
def ck(x, y): return f"{min(max(int((x - X0) // C), 0), NX - 1)}_{min(max(int((y - Y0) // C), 0), NY - 1)}"
rtree = STRtree([r["l"] for r in roads]); street = [r for r in roads if r["c"] not in ("steps",)]
wtree = []
for k, b in enumerate(core):
    g = b["g"].simplify(.15); g = g if g.is_valid and g.geom_type == "Polygon" and g.area > 5 else b["g"]
    g = Polygon(g.exterior, [h for h in g.interiors if Polygon(h).area > 12])
    from shapely.geometry.polygon import orient
    g = orient(g); c = b["g"].centroid; key = ck(c.x, c.y); cx, cy = map(int, key.split("_")); ox, oy = X0 + cx * C, Y0 + cy * C
    gz = [ground_at(x, y) for x, y in g.exterior.coords]; inW = water.contains(c)
    if inW and any(LineString([q['a'], q['b']]).distance(c) < 25 for q in decks): continue
    rings, flags, zs = [], [], []
    for ring in [g.exterior, *g.interiors]:
        pts = list(ring.coords)[:-1]; fl = []
        for q in range(len(pts)):
            a, d = pts[q], pts[(q + 1) % len(pts)]; L = math.dist(a, d); f = 0
            if L > .4:
                nx_, ny_ = (d[1] - a[1]) / L, -(d[0] - a[0]) / L; m = ((a[0] + d[0]) / 2, (a[1] + d[1]) / 2)
                pr = Point(m[0] + nx_ * .8, m[1] + ny_ * .8)
                nb = [j for j in btree.query(pr) if j != k and bg[j].contains(pr)]
                if nb: f |= 1
                else:
                    far = Point(m[0] + nx_ * 3.5, m[1] + ny_ * 3.5); j = rtree.query_nearest(far, max_distance=9, all_matches=False)
                    if len(j) and L > 2:
                        f |= 2; wtree.append((k, a, d, (nx_, ny_), L))
            fl.append(f)
        zs.append([r1(ground_at(x, y)) for x, y in pts]); rings.append([[r1(x - ox), r1(y - oy)] for x, y in pts]); flags.append(fl)
    base = 1.2 if inW else (min(gz) + max(gz)) / 2 if max(gz) - min(gz) < 3 else max(gz) - 1.5
    b["base"] = base
    o = dict(i=b["rid"] or b["id"], p=rings, e=flags, z=zs, h=r1(b["h"]), f=int(b["fl"]), b=r1(base), g=r1(min(gz) if not inW else -1.5), k=b["kind"], hs=b["hs"][0], s=round(b["rnd"], 3), d=b["ds"][:1], u=b["upd"])
    if b["name"]: o["n"] = b["name"]
    if b["name"] in city.get("landmarks", {}): o["lm"] = city["landmarks"][b["name"]]
    chunks[key]["b"].append(o)

# steps, props
def along(l, d, off=0):
    L = l.length; n = int(L // d)
    for q in range(n + 1):
        s = min(L, d / 2 + q * d); a = l.interpolate(s); b2 = l.interpolate(min(L, s + .5)); b1 = l.interpolate(max(0, s - .5)); h = math.atan2(b2.y - b1.y, b2.x - b1.x)
        yield a.x - math.sin(h) * off, a.y + math.cos(h) * off, h
free = lambda x, y, m=.5: CORE.contains(Point(x, y)) and not water.contains(Point(x, y)) and not len([j for j in btree.query(Point(x, y).buffer(m)) if bg[j].distance(Point(x, y)) < m])
for r in roads:
    if r["c"] == "steps":
        c = r["l"].interpolate(.5, normalized=True); chunks[ck(c.x, c.y)]["steps"].append(dict(p=[[r2(x), r2(y)] for x, y in r["l"].coords], w=r["w"]))
mapped = collections.Counter()
INF = {"street_lamp": "lamps", "bench": "benches", "bollard": "bollards", "crossing": "cross", "bus_stop": "stops"}
for i, p, g in feats("infrastructure"):
    t = INF.get(p.get("class"))
    if t and g.geom_type == "Point" and CORE.contains(g):
        j = rtree.query_nearest(g, max_distance=15, all_matches=False); h = 0; wd = 6
        if len(j):
            l = roads[j[0]]["l"]; s = l.project(g); a, b2 = l.interpolate(max(0, s - 1)), l.interpolate(s + 1); h = math.atan2(b2.y - a.y, b2.x - a.x); wd = roads[j[0]]["w"]
            if t == "cross":
                cand = [q for q in rtree.query(g.buffer(4)) if roads[q]["s"] == "asphalt" and roads[q]["w"] > 5]
                if not cand: continue
                l = roads[cand[0]]["l"]; s = l.project(g); a, b2 = l.interpolate(max(0, s - 1)), l.interpolate(s + 1); h = math.atan2(b2.y - a.y, b2.x - a.x); wd = roads[cand[0]]["w"]
        chunks[ck(g.x, g.y)][t].append([r1(g.x), r1(g.y), r2(h), 0, r1(wd)]); mapped[t] += 1
for i, p, g in feats("land"):
    if p.get("class") == "tree" and CORE.contains(g): chunks[ck(g.x, g.y)]["trees"].append([r1(g.x), r1(g.y), r2(7 + rng.random() * 5), 0]); mapped["trees"] += 1
est = collections.Counter()
rsolid = unary_union([r["l"].buffer(r["w"] / 2 + .3) for r in roads if r["w"] > 3])
for cls, g in green:
    for q in polys(g):
        n = min(260, int(q.area / {"forest": 45, "cemetery": 55, "park": 95, "garden": 80}.get(cls, 170))); x0, y0, x1, y1 = q.bounds; put = []
        for _ in range(n * 6):
            if len(put) >= n: break
            x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
            if q.contains(Point(x, y)) and free(x, y, 1.6) and not rsolid.contains(Point(x, y)) and all((x - a) ** 2 + (y - b) ** 2 > 16 for a, b in put):
                put.append((x, y)); chunks[ck(x, y)]["trees"].append([r1(x), r1(y), r2(6 + rng.random() * 6), 1]); est["trees"] += 1
for r in roads:
    if r["c"] in ("primary", "secondary", "tertiary") or (r["c"] in ("residential", "living_street", "pedestrian") and r["w"] > 3.2):
        for q, (x, y, h) in enumerate(along(r["l"], 26, (r["w"] / 2 + .55) if r["c"] in ("primary", "secondary", "tertiary") else r["w"] / 2 - .35)):
            if free(x, y, .15): chunks[ck(x, y)]["lamps"].append([r1(x), r1(y), r2(h - math.pi / 2), 1, 0]); est["lamps"] += 1
        if r["c"] in ("secondary", "tertiary"):
            for x, y, h in along(r["l"], 17, -(r["w"] / 2 + 1.0)):
                if rng.random() < .35 and free(x, y, 1.2) and not rsolid.contains(Point(x, y)): chunks[ck(x, y)]["trees"].append([r1(x), r1(y), r2(5.5 + rng.random() * 3), 1]); est["trees"] += 1
Q["props_mapped"], Q["props_estimated"] = dict(mapped), dict(est)

# shop signs: real place names, snapped to the closest street front
wt = STRtree([LineString([a, d]) for _, a, d, _, _ in wtree]); used = collections.defaultdict(list); cand = []
SKIP = re.compile(r"(atm|cadde|sokak|street|mahalle|istanbul$|türkiye|turkey|köprü|bridge|iskele|metro|tramvay|durağ|otopark)", re.I)
for i, p, g in feats("place"):
    n = name(p); cf = p.get("confidence") or 0
    if n and cf >= .72 and CORE.contains(g) and 3 <= len(n) <= 26 and not SKIP.search(n) and p.get("operating_status") != "closed" and re.fullmatch(r"[\w\s&'’.\-+!|/]+", n) and re.search("[a-zA-ZçğışöüÇĞİŞÖÜ]{3}", n): cand.append((cf, n, g, p.get("basic_category")))
cand.sort(key=lambda t: -t[0]); seen = set(); ns = 0
for cf, n, g, cat in cand:
    if n.lower() in seen: continue
    opts = sorted(((LineString([wtree[j][1], wtree[j][2]]).distance(g), j) for j in wt.query(g.buffer(16)) if core[wtree[j][0]]["kind"] not in ("mosque", "church") and core[wtree[j][0]]["name"] not in city.get("landmarks", {})))
    for d, j in opts[:4]:
        k, a, e2, nn, L = wtree[j]
        if d > 16 or L < 3.2: continue
        wd = min(L - .6, 3.4, 1.0 + len(n) * .22); s = LineString([a, e2]).project(g); s = min(max(s, wd / 2 + .3), L - wd / 2 - .3)
        if any(abs(s - t) < (wd + v) / 2 + .3 for t, v in used[j]): continue
        used[j].append((s, wd)); x, y = a[0] + (e2[0] - a[0]) * s / L, a[1] + (e2[1] - a[1]) * s / L
        chunks[ck(x, y)]["signs"].append([r2(x + nn[0] * .22), r2(y + nn[1] * .22), r2(core[k]["base"] + 3.05 if core[k]["base"] + 3.05 - ground_at(x, y) > 2.3 else ground_at(x, y) + 2.7), r2(math.atan2(nn[1], nn[0])), r1(wd), n]); seen.add(n.lower()); ns += 1; break
Q["shop_signs"] = ns

for cy in range(NY):
    for cx in range(NX): (OUT / "chunks" / f"{cx}_{cy}.json").write_text(json.dumps(chunks[f"{cx}_{cy}"], ensure_ascii=False, separators=(",", ":")))

# ---------------------------------------------------------------- city-wide layers
coast = []
for q in polys(water.intersection(PAD)):
    for ring in [q.exterior, *q.interiors]:
        l = LineString(ring.coords).intersection(CORE.buffer(20))
        for x in ([l] if l.geom_type == "LineString" else getattr(l, "geoms", [])):
            if x.geom_type == "LineString" and x.length > 1: coast.append([[r1(a), r1(b)] for a, b in x.simplify(.2).coords])
hoods = []
for i, p, g in feats("division_area"):
    if p.get("subtype") in ("macrohood", "neighborhood") and g.intersects(CORE) and name(p):
        for q in polys(make_valid(g).intersection(CORE)): hoods.append(dict(n=name(p), a=round(q.area), p=[[round(a), round(b)] for a, b in q.simplify(3).exterior.coords]))
hoods.sort(key=lambda h: h["a"])
spawns = []
good = [r for r in roads if r["c"] in ("residential", "living_street", "pedestrian", "tertiary", "secondary", "footway", "primary") and r["w"] >= 2.4]
for s in city["spawns"]:
    x, y = fwd(s["lon"], s["lat"]); best = None
    dk = next((d for d in decks if d["id"] == "galata"), None)
    if s["id"] == "bridge" and dk:
        ux, uy = dk["b"][0] - dk["a"][0], dk["b"][1] - dk["a"][1]; L = math.hypot(ux, uy); best = (dk["b"][0] - ux / L * 30 + uy / L * 15, dk["b"][1] - uy / L * 30 - ux / L * 15)
    else:
        tgt = Point(fwd(*s["look"])); own = {j for j in btree.query(tgt.buffer(12)) if bg[j].distance(tgt) < 12}
        sees = lambda q: 30 < q.distance(tgt) < 160 and not [j for j in btree.query(LineString([q, tgt])) if j not in own and bg[j].intersects(LineString([q, tgt]))]
        for r in good:
            for t in np.linspace(0.05, .95, max(2, int(r["l"].length // 3))):
                q = r["l"].interpolate(t, normalized=True); d = math.dist((q.x, q.y), (x, y))
                if (best is None or d < best[2]) and free(q.x, q.y, 2.0) and CORE.contains(q) and (sees(q) or s['id'] == 'karakoy'): best = (q.x, q.y, d)
    lx, ly = fwd(*s["look"]); spawns.append(dict(id=s["id"], tr=s["tr"], en=s["en"], x=r1(best[0]), y=r1(best[1]), h=r2(math.atan2(ly - best[1], lx - best[0]))))
(OUT / "roads.json").write_text(json.dumps([dict(p=[[r1(x), r1(y)] for x, y in r["l"].coords], c=r["c"], w=r["w"], s=r["s"][0], n=r["n"], **({"o": 1} if r["o"] else {})) for r in roads], ensure_ascii=False, separators=(",", ":")))

# backdrop: every other building in the wide area as one oriented box; mosques keep their identity for the skyline
bd, mosques = [], []
for b in blds:
    c = b["g"].centroid
    if CORE.contains(c): continue
    if b["kind"] == "mosque" and b["g"].area > 250:
        rr = b["g"].minimum_rotated_rectangle; q = list(rr.exterior.coords); mosques.append([r1(c.x), r1(c.y), r1(zat(c.x, c.y)[0]), r1(math.sqrt(b["g"].area)), r2(math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0])), b["name"] or ""]); continue
    q = list(b["g"].minimum_rotated_rectangle.exterior.coords)
    if len(q) < 4: continue
    a1, a2 = math.dist(q[0], q[1]), math.dist(q[1], q[2]); f = math.sqrt(min(1, b["g"].area / max(a1 * a2, 1)))
    bd.append((c.x, c.y, zat(c.x, c.y)[0], a1 * f, a2 * f, math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]), b["h"]))
A = np.array(bd); A = np.round(A * [2, 2, 10, 10, 10, 1000, 10]).astype("<i2")
(OUT / "backdrop.bin").write_bytes(gzip.compress(A.T.copy().tobytes(), 9, mtime=0))
meta = json.loads((ROOT / "data/metadata/download.json").read_text())
man = dict(id=city["id"], name=city["name"], origin=O, proj=PROJ, grid=dict(G, tnx=tnx, tny=tny, splat=SP, splatPad=M),
           backdrop=dict(n=len(bd), x0=r1(wx0), y0=r1(wy0), step=STEP * bs, nx=bt.shape[1], ny=bt.shape[0], mosques=mosques),
           decks=decks, coast=coast, trams=[[[r1(x), r1(y)] for x, y in t.coords] for t in trams], hoods=hoods, spawns=spawns,
           data=dict(meta, built=datetime.date.today().isoformat()), quality=Q)
pf = ROOT / "cities" / f"{city['id']}.pois.json"; (OUT / "pois.json").write_text(json.dumps(json.loads(pf.read_text()) if pf.exists() else [], ensure_ascii=False, separators=(",", ":")))
(OUT / "manifest.json").write_text(json.dumps(man, ensure_ascii=False, separators=(",", ":")))
(ROOT / "data/metadata/quality.json").write_text(json.dumps(Q, ensure_ascii=False, indent=1))
print(json.dumps(Q, ensure_ascii=False, indent=1)); print("spawns", spawns); print("decks", decks); print("backdrop", len(bd), "mosques", len(mosques), "coast", len(coast), "tram", len(trams))
