"""Download only the target area: Overture Maps layers + Copernicus DEM tiles."""
import datetime, json, pathlib, subprocess, sys, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]
city = json.loads((ROOT / "cities" / f"{sys.argv[1] if len(sys.argv) > 1 else 'galata'}.json").read_text())
RAW = ROOT / "data/raw"; RAW.mkdir(parents=True, exist_ok=True)
bbox = ",".join(map(str, city["wideBbox"]))
for t in ["building", "segment", "infrastructure", "land_use", "land", "water", "place", "division_area"]:
    print("overture", t, flush=True)
    subprocess.run(["overturemaps", "download", f"--bbox={bbox}", "-f", "geojson", f"--type={t}", "-o", str(RAW / f"{t}.geojson")],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for k in ["dem", "demEast"]:
    print("copernicus", k, flush=True)
    urllib.request.urlretrieve(city[k], RAW / f"{k}.tif")
rel = subprocess.run(["overturemaps", "releases", "latest"], capture_output=True, text=True).stdout.strip()
(ROOT / "data/metadata/download.json").write_text(json.dumps(
    {"overtureRelease": rel, "downloaded": datetime.date.today().isoformat(), "bbox": city["wideBbox"], "dem": "Copernicus DEM GLO-30"}, indent=1))
