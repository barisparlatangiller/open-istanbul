#!/usr/bin/env python3
"""Trailer for the series: python3 scripts/render/hero.py OUT PART PARTS (day 30 recap; each part renders every PARTS-th shot; join.sh puts them together)."""
import base64, json, os, re, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).parents[2]; OUT = Path(sys.argv[1]); PART, PARTS = int(sys.argv[2]), int(sys.argv[3]); ONLY = [int(x) for x in sys.argv[4].split(",")] if len(sys.argv) > 4 else None; TEST = os.environ.get("TEST")
src = (R / "scripts/render/days.py").read_text(); D = {d["id"]: d for d in json.loads((R / "public/data/galata/days.json").read_text())}
W, H, FPS = 1080, 1350, 24; BASE = os.environ.get("BASE", "http://127.0.0.1:4173"); F = [("Serif", "/usr/share/texmf/fonts/opentype/public/tex-gyre/texgyrepagella-regular.otf"), ("Sans", "/usr/share/fonts/opentype/inter/Inter-Medium.otf")]
def v(n, T, text, small="", **k):
    d = json.loads(json.dumps(D[n])); shot, anim = k.pop("shot", {}), k.pop("anim", None); d.update(k); d["shot"].update(shot); d["T"] = T; d["video"] = True; d["text"], d["small"] = text, small
    if anim is not None: d["anim"] = anim
    return d
S = [
    v(1, 3.0, "I rebuilt a piece of Istanbul from open map data", shot=dict(k="orbit", c=[0, 0, 58], a=[3.75, 4.1], r=190, h=88, fov=50), hour=19.3, anim={}),
    v(2, 3.2, "You can cycle it in your browser", shot=dict(cuts=[0.02], v=8)),
    v(6, 2.6, "Sunrise on Galata Bridge", shot=dict(cuts=[0.55], v=9)),
    v(9, 4.6, "24 hours", anim=dict(hr=[4.8, 28.2]), shot=dict(r=230, h=98)),
    v(10, 4.6, "12 months, always 3 pm"),
    v(11, 2.4, "Snow", shot=dict(p=[-75, -125, 76], q=[-52, -104, 74])),
    v(13, 2.4, "Rain at night", shot=dict(v=2.2)),
    v(14, 2.2, "Hours of sun in June"),
    v(15, 2.6, "The same streets in December"),
    v(18, 4.6, "Follow one raindrop to the sea"),
    v(20, 4.6, "What if the water rises?", "Illustration, not a flood map"),
    v(23, 2.6, "15 minutes on foot: 63 km of streets"),
    v(24, 3.2, "15 minutes without steep streets: 2 km"),
    v(16, 4.2, "30 days. One hill. Come and ride.", "Link in the post", anim=dict(hr=[20.3, 21.2]), shot=dict(a=[4.3, 4.75], r=200)),
]
JS = src[src.index('JS = """') + 8:src.index('"""\nPLAY')]
JS = JS.replace("x.fillStyle='#f0b184';x.font='30px RSans';x.fillText('Day '+d.id+' / 30',56,84);", "").replace("x.font='68px RSerif'", "x.font='74px RSerif'").replace("y=158", "y=126").replace("y+=74", "y+=80").replace("(d.hook||d.en[0])", "d.text").replace("return c.toDataURL('image/jpeg',.92)", "if(d.small){x.font='30px RSans';x.fillStyle='#f0b184';x.fillText(d.small,56,y+52)}return c.toDataURL('image/jpeg',.94)")
PLAY = """async(d)=>{const G=window.__galata;d.id=100+d.n;G.days.days.push(d);G.tour.video=true;document.querySelectorAll('#ui,#days,#lab').forEach(q=>q.style.visibility='');G.days.open(d.id);const e=Date.now();while(Date.now()-e<90000){await new Promise(r=>setTimeout(r,100));G.step(.0001,1);G.city.update(G.state.x,G.state.y,20);if(!G.state.busy&&Date.now()-e>1500&&G.tour.ready)break}document.querySelectorAll('#ui,#days,#lab').forEach(q=>q.style.visibility='hidden')}"""
OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); g = b.new_context(viewport=dict(width=W, height=H)).new_page(); g.on("pageerror", lambda e: print("ERR", e))
    g.goto(f"{BASE}/?q=high&lang=en&manual&nolock&shot"); g.wait_for_function("window.__galata", timeout=240000); g.evaluate(JS, [(n, base64.b64encode(Path(f).read_bytes()).decode()) for n, f in F])
    for i, d in enumerate(S):
        if (ONLY and i not in ONLY) or (not ONLY and i % PARTS != PART): continue
        t = time.time(); d["n"] = i; g.evaluate(PLAY, d); N = round(d["T"] * FPS); o = OUT / f"s{i:02d}"; fr = lambda dt: base64.b64decode(g.evaluate("([d,s])=>{window.__galata.step(s,1,true);return window.__comp(d,false)}", [d, dt]).split(",")[1])
        if TEST:
            for q, f in (("a", .08), ("b", .9)): g.evaluate("(n)=>window.__galata.step(1/30,n)", round(N * (f if q == "a" else .82))); Path(f"{o}{q}.jpg").write_bytes(fr(1e-4))
        else:
            ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", f"{o}.mp4"], stdin=subprocess.PIPE)
            for k in range(N): ff.stdin.write(fr(1 / FPS if k else 1e-4))
            ff.stdin.close(); ff.wait()
        print(i, d["text"], round(time.time() - t), "s", flush=True)
    b.close()
