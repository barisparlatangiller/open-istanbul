#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Scenario ground motion for Galata with the real OpenQuake hazard library (openquake.hazardlib).

Runs offline. The web app only reads the JSON files this script writes; no OpenQuake code is shipped to the browser.
  python engines/openquake/run_scenarios.py            # needs engines/openquake/requirements.txt
"""
import base64, datetime, hashlib, json, platform, subprocess, sys
from pathlib import Path
import numpy as np
from openquake.baselib import __version__ as OQ
from openquake.hazardlib import const
from openquake.hazardlib.contexts import ContextMaker
from openquake.hazardlib.correlation import JB2009CorrelationModel
from openquake.hazardlib.geo import Point
from openquake.hazardlib.geo.surface import PlanarSurface
from openquake.hazardlib.geo.surface.multi import MultiSurface
from openquake.hazardlib.gsim import get_available_gsims
from openquake.hazardlib.gsim.afshari_stewart_2016 import AfshariStewart2016
from openquake.hazardlib.imt import from_string
from openquake.hazardlib.site import Site, SiteCollection
from openquake.hazardlib.source.rupture import BaseRupture

HERE = Path(__file__).parent; ROOT = HERE.parents[1]; OUT = ROOT / "public/data/galata/scenarios"
CFG = json.loads((HERE / "scenarios.json").read_text()); MAN = json.loads((ROOT / "public/data/galata/manifest.json").read_text())
IMTS = ["PGA", "PGV", "SA(0.3)", "SA(1.0)"]; PERIODS = [.05, .075, .1, .15, .2, .25, .3, .4, .5, .75, 1, 1.5, 2, 3, 4]
GS = {g["id"]: get_available_gsims()[g["id"]]() for g in CFG["gsims"]}
STEP = 100.0  # m between grid points


def grid():
    g = MAN["grid"]; nx = int(g["nx"] * g["chunk"] / STEP) + 1; ny = int(g["ny"] * g["chunk"] / STEP) + 1
    xs = g["minX"] + STEP * np.arange(nx); ys = g["minY"] + STEP * np.arange(ny); o = MAN["origin"]
    f = np.radians(o["lat"]); w = np.sqrt(1 - .00669437999 * np.sin(f) ** 2); kx = np.radians(6378137 / w * np.cos(f)); ky = np.radians(6378137 * (1 - .00669437999) / w ** 3)
    X, Y = np.meshgrid(xs, ys); return nx, ny, o["lon"] + X.ravel() / kx, o["lat"] + Y.ravel() / ky


def rupture(s):
    P = []
    for (a, b), (c, d) in zip(s["trace"], s["trace"][1:]):
        t, u = s["top"], s["bottom"]; A, B = Point(a, b, t), Point(c, d, t)
        P.append(PlanarSurface(A.azimuth(B), 90., A, B, Point(c, d, u), Point(a, b, u)))
    return BaseRupture(s["mag"], 180., const.TRT.ACTIVE_SHALLOW_CRUST, Point(*s["hypo"]), P[0] if len(P) == 1 else MultiSurface(P))


def mean_std(rup, sites, imts, gsims):
    """-> mean, total, tau, phi with shape (gsim, imt, site); natural log of g or cm/s (s for duration)."""
    cm = ContextMaker(const.TRT.ACTIVE_SHALLOW_CRUST, gsims, dict(imtls={i: [0.1] for i in imts}, mags=[f"{rup.mag:.2f}"], investigation_time=1))
    rup.occurrence_rate = 1.0; rup.rup_id = 0; rup.src_id = 0; rup.weight = None; rup.multiplicity = 1
    ctxs = list(cm.get_ctxs([rup], sites)); R = cm.get_mean_stds(ctxs)
    # OpenQuake orders the measures itself, so look every one up by name instead of trusting our order
    at = {str(k): i for i, k in enumerate(cm.imtls)}; ix = [at[str(from_string(i))] for i in imts]; assert R.shape[1:] == (len(gsims), len(at), len(sites)) and [str(i) for i in cm.imts] == list(at)
    order = np.argsort(ctxs[0].sids); return R[:, :, ix][..., order], ctxs[0]


def sites(lon, lat, vs):
    return SiteCollection([Site(Point(float(a), float(b)), vs30=float(vs), z1pt0=z1(vs), z2pt5=z25(vs), vs30measured=False) for a, b in zip(lon, lat)])


def z1(v):  # m, Chiou & Youngs (2014) California centring
    return float(np.exp(-7.15 / 4 * np.log((v ** 4 + 571 ** 4) / (1360 ** 4 + 571 ** 4))))
def z25(v):  # km, Campbell & Bozorgnia (2014)
    return float(np.exp(7.089 - 1.144 * np.log(v)))


def respond(a, T, dt, z=.05):
    """Peak pseudo-acceleration of a damped oscillator, Newmark average acceleration, all periods at once."""
    w = 2 * np.pi / np.asarray(T); k = w * w; c = 2 * z * w; K = k + 2 * c / dt + 4 / dt ** 2; d = np.zeros_like(w); v = np.zeros_like(w); q = np.full_like(w, -a[0]); m = np.zeros_like(w)
    for g in a[1:]:
        n = (-g + 4 / dt ** 2 * d + 4 / dt * v + q + c * (2 / dt * d + v)) / K; v1 = 2 / dt * (n - d) - v; q = 4 / dt ** 2 * (n - d) - 4 / dt * v - q; d, v = n, v1; m = np.maximum(m, np.abs(n))
    return m * k


def artificial(T, SA, pga, d595, seed, dt=.01, iters=40):
    """Artificial accelerogram whose 5% response spectrum follows the median scenario spectrum (SIMQKE-type iteration). g units."""
    r = np.random.default_rng(seed); dur = float(np.clip(1.9 * d595 + 8, 24, 70)); n = int(dur / dt); t = np.arange(n) * dt; rise = min(6, .18 * dur); hold = rise + .75 * d595
    env = np.where(t < rise, (t / rise) ** 2, np.where(t < hold, 1, np.exp(-2.6 * (t - hold) / (dur - hold)))); env[-100:] *= np.linspace(1, 0, 100)
    f = np.geomspace(.15, 40, 260); ph = r.uniform(0, 2 * np.pi, f.size); S = np.sin(2 * np.pi * np.outer(t, f) + ph) * env[:, None]; tgt = np.exp(np.interp(np.log(1 / f), np.log(np.r_[.02, T]), np.log(np.r_[pga, SA]))); A = tgt * np.sqrt(np.gradient(np.log(f))) * .5
    for _ in range(iters):
        a = S @ A; A *= np.clip(tgt / respond(a, 1 / f, dt), .6, 1.6) ** .6
    a = S @ A; got = respond(a, np.asarray(T), dt); return a, got / SA, float(abs(a).max() / pga)


def main():
    OUT.mkdir(parents=True, exist_ok=True); nx, ny, lon, lat = grid(); ref = CFG["site"]; index = []
    raw = {f.name: hashlib.sha256(f.read_bytes()).hexdigest()[:16] for f in (HERE / "scenarios.json", ROOT / "public/data/galata/manifest.json")}
    try: commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    except OSError: commit = "unknown"
    names = list(GS); gs = [GS[n] for n in names]; it = int(np.argmin(np.hypot(lon - ref['lon'], (lat - ref['lat']) * 1.32)))  # grid point nearest the tower
    for s in CFG["scenarios"]:
        rup = rupture(s); res = {}; dist = {}
        for vs in CFG["vs30"]:
            tower = sites([ref["lon"]], [ref["lat"]], vs); area = sites(lon, lat, vs)
            (M, SIG, TAU, PHI), _ = mean_std(rup, area, IMTS, gs); (Mt, Sg, _, _), ctx = mean_std(rup, tower, IMTS + [f"SA({float(p)})" for p in PERIODS], gs)
            (Md, Sd, _, _), _ = mean_std(rup, tower, ["RSD595"], [AfshariStewart2016()]); d595 = float(np.exp(Md[0, 0, 0]))
            dist = {k: round(float(np.ravel(ctx[k])[0]), 2) for k in ("rjb", "rrup")}
            rng = np.random.default_rng(CFG["seed"]); N = CFG["samples"]; pick = np.arange(N) % len(gs); out = {}; keep = [0, 1, 2, 3, 4, 5]
            eB = rng.standard_normal(N); eW = rng.standard_normal((len(lon), N))
            for j, imt in enumerate(IMTS):
                L = JB2009CorrelationModel(vs30_clustering=False).get_lower_triangle_correlation_matrix(area, from_string("SA(1.0)" if imt == "PGV" else imt)); W = np.asarray(L) @ eW
                S = M[pick, j, :].T + TAU[pick, j, :].T * eB + PHI[pick, j, :].T * W; med = np.exp(M[:, j, :].mean(0)); lo, hi = np.exp(np.percentile(S, [16, 84], axis=1)); assert np.isfinite(S).all()
                nd = 1 if imt == "PGV" else 4
                out[imt] = dict(unit="cm/s" if imt == "PGV" else "g", median=np.round(med, nd).tolist(), p16=np.round(lo, nd).tolist(), p84=np.round(hi, nd).tolist(), samples=[np.round(np.exp(S[:, k]), nd).tolist() for k in keep],
                                tower=dict(median=round(float(np.exp(Mt[:, j, 0].mean())), 4), p16=round(float(lo[it]), 4), p84=round(float(hi[it]), 4), models={n: round(float(np.exp(Mt[i, j, 0])), 4) for i, n in enumerate(names)}, sigma={n: round(float(Sg[i, j, 0]), 3) for i, n in enumerate(names)}))
            sa = np.exp(Mt[:, len(IMTS):, 0].mean(0)); pga = out["PGA"]["tower"]["median"]; a, fx, px = artificial(PERIODS, sa, pga, d595, CFG["seed"]); b, fy, py = artificial(PERIODS, sa, pga, d595, CFG["seed"] + 1); sc = max(abs(a).max(), abs(b).max()) / 32767
            pack = lambda q: base64.b64encode(np.round(q / sc).astype("<i2").tobytes()).decode()
            res[str(vs)] = dict(imt=out, spectrum=dict(T=PERIODS, sa=np.round(sa, 4).tolist(), fit=np.round((fx + fy) / 2, 3).tolist(), pga_fit=round((px + py) / 2, 3)), d595=round(d595, 1), motion=dict(dt=.01, scale=sc, x=pack(a), y=pack(b)))
            print(s["id"], vs, dist, "PGA %.3f [%.3f-%.3f] g" % (pga, out["PGA"]["tower"]["p16"], out["PGA"]["tower"]["p84"]), "PGV %.1f" % out["PGV"]["tower"]["median"], "D %.0f s" % d595, "fit %.2f-%.2f" % (min(np.r_[fx, fy]), max(np.r_[fx, fy])), "pga fit %.2f %.2f" % (px, py))
        now = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")
        man = dict(run_id=f"{s['id']}-{hashlib.sha256(json.dumps([s, CFG['seed'], CFG['samples'], OQ]).encode()).hexdigest()[:10]}", scenario_id=s["id"], timestamp=now, geographic_extent=[round(float(v), 5) for v in (lon.min(), lat.min(), lon.max(), lat.max())], model_name="OpenQuake hazardlib scenario ground motion, 5 equally weighted models", model_version=f"openquake.hazardlib {OQ}; adapter {CFG['model_version']}", code_commit=commit, input_data_versions=raw,
                   model_parameters=dict(magnitude_mw=s["mag"], hypocentre_lon_lat_depth_km=s["hypo"], rupture_trace_lon_lat=s["trace"], rupture_top_km=s["top"], rupture_bottom_km=s["bottom"], dip_deg=90, rake_deg=180, mechanism="right-lateral strike-slip", tectonic_region="Active Shallow Crust", ground_motion_models=[g["cite"] for g in CFG["gsims"]], model_weights="equal", spatial_correlation="Jayaram & Baker (2009), no Vs30 clustering; PGV uses the 1 s model; measures share the same random numbers", site_model="uniform Vs30, one of 360, 500, 760 m/s (assumption, not measured)", distances_to_tower_km=dist, geometry_source=CFG["geometry_source"]),
                   random_seed=CFG["seed"], sample_count=CFG["samples"], computational_environment=f"Python {platform.python_version()}, numpy {np.__version__}, {platform.system()} {platform.machine()}", output_artifacts=[f"scenarios/{s['id']}.json"], scientific_validation_status="Software checks only (see VALIDATION.md). Not reviewed by an earthquake engineer or seismologist.",
                   uncertainty_description="16th-84th percentile of all samples: differences between the five models, between earthquakes and within one earthquake.", known_limitations=["Hypothetical scenario, not a prediction and not a probability", "Uniform ground class: real soil differences in Galata and Karaköy are not included", "No rupture directivity, basin or topographic effects", "Fault geometry is simplified to vertical planes", "Animated shaking is an artificial accelerogram fitted to the median spectrum, not a record"])
        (OUT / f"{s['id']}.json").write_text(json.dumps(dict(schema="galata-scenario/1", kind="computed", id=s["id"], mag=s["mag"], tr=s["tr"], en=s["en"], why_tr=s["why_tr"], why_en=s["why_en"], grid=dict(nx=nx, ny=ny, step=STEP, x0=MAN["grid"]["minX"], y0=MAN["grid"]["minY"]), vs30=res, manifest=man), ensure_ascii=False, separators=(",", ":")))
        index.append(dict(id=s["id"], mag=s["mag"], tr=s["tr"], en=s["en"], rrup=dist["rrup"]))
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False))


if __name__ == "__main__": main()
