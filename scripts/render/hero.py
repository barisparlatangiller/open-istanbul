#!/usr/bin/env python3
"""Day 1: a year on a bicycle: python3 scripts/render/hero.py OUT PART PARTS (each part renders every PARTS-th shot; join.sh puts them together)."""
import base64, json, os, re, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).parents[2]; OUT = Path(sys.argv[1]); PART, PARTS = int(sys.argv[2]), int(sys.argv[3]); ONLY = [int(x) for x in sys.argv[4].split(",")] if len(sys.argv) > 4 else None; TEST = os.environ.get("TEST")
src = (R / "scripts/render/days.py").read_text(); D = {d["id"]: d for d in json.loads((R / "public/data/galata/days.json").read_text())}
W, H, FPS = 1080, 1350, 30; BASE = os.environ.get("BASE", "http://127.0.0.1:4173"); F = [("Serif", "/usr/share/texmf/fonts/opentype/public/tex-gyre/texgyrepagella-regular.otf"), ("Sans", "/usr/share/fonts/opentype/inter/Inter-Medium.otf")]
def v(n, T, text, small="", **k):
    d = json.loads(json.dumps(D[n])); shot, anim = k.pop("shot", {}), k.pop("anim", None); d.update(k); d["shot"].update(shot); d["T"] = T; d["video"] = True; d["text"], d["small"] = text, small; d["hook"] = None
    if anim is not None: d["anim"] = anim
    return d
RIDE = lambda a, b, vv, c: dict(k="ride", a=a, b=b, v=vv, view=0, how="short", cuts=[c])
S = [
    v(1, 7.0, "What if you could cycle through a whole year in 20 seconds?", shot=RIDE([-205, -855], [44, -389], 11, .6), t0=0, show=3.0),
    v(1, 5.0, "", shot=RIDE([70, -7], [30, 300], 6, .12), t0=7.0),
    v(1, 5.4, "", shot=RIDE([27, -18], [85, -375], 7, .02), t0=12.0),
    v(1, 6.6, "Istanbul, rebuilt from open data. Ride it yourself.", "Link in the post", shot=dict(k="orbit", c=[0, 0, 55], r=205, h=90, a=[4.05, 4.5], fov=50), t0=17.4, late=1.6),
]
JS = src[src.index('JS = """') + 8:src.index('"""\nPLAY')]
JS = JS.replace("x.fillStyle='#f0b184';x.font='30px RSans';x.fillText('Day '+d.id+' / 30',56,84);", "").replace("x.font='68px RSerif'", "x.font='74px RSerif'").replace("y=158", "y=126").replace("y+=74", "y+=80").replace("(d.hook||d.en[0])", "d.text").replace("return c.toDataURL('image/jpeg',.92)", "if(d.small){x.globalAlpha=al;x.font='30px RSans';x.fillStyle='#f0b184';x.fillText(d.small,56,y+52);x.globalAlpha=1}return c.toDataURL('image/jpeg',.94)")
AL = "const T=G.tour.t,al=d.show?Math.max(0,Math.min(1,(d.show-T)/.35)):d.late?Math.max(0,Math.min(1,(T-d.late)/.5)):d.text?1:0;x.globalAlpha=al;"
JS = JS.replace("const g=x.createLinear", AL + "const g=x.createLinear").replace("x.fillRect(0,0,W,330);", "x.fillRect(0,0,W,330);x.globalAlpha=1;").replace("x.textBaseline='alphabetic';", "x.textBaseline='alphabetic';x.globalAlpha=al;").replace("const st=G.tour", "x.globalAlpha=1;const st=G.tour")
PLAY = """async(d)=>{const G=window.__galata;d.id=100+d.n;G.days.days.push(d);G.tour.video=true;document.querySelectorAll('#ui,#days,#lab').forEach(q=>q.style.visibility='');G.days.open(d.id);const e=Date.now();while(Date.now()-e<90000){await new Promise(r=>setTimeout(r,100));G.step(.0001,1);G.city.update(G.state.x,G.state.y,20);if(!G.state.busy&&Date.now()-e>1500&&G.tour.ready)break}document.querySelectorAll('#ui,#days,#lab').forEach(q=>q.style.visibility='hidden')}"""
OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]); g = b.new_context(viewport=dict(width=W, height=H)).new_page(); g.on("pageerror", lambda e: print("ERR", e))
    g.goto(f"{BASE}/?q=high&lang=en&manual&nolock&shot"); g.wait_for_function("window.__galata", timeout=240000); g.evaluate(JS, [(n, base64.b64encode(Path(f).read_bytes()).decode()) for n, f in F])
    for i, d in enumerate(S):
        if (ONLY and i not in ONLY) or (not ONLY and i % PARTS != PART): continue
        t = time.time(); d["n"] = i; g.evaluate(PLAY, d); N = round(d["T"] * FPS); o = OUT / f"s{i:02d}"; fr = lambda dt: base64.b64decode(g.evaluate("([d,s])=>{window.__galata.step(s,1,true);return window.__comp(d,false)}", [d, dt]).split(",")[1])
        if TEST:
            for q, f in (("a", .05), ("b", .5), ("c", .95)): g.evaluate("(n)=>window.__galata.step(1/30,n)", round(N * (.05 if q == "a" else .45))); Path(f"{o}{q}.jpg").write_bytes(fr(1e-4))
        else:
            ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", f"{o}.mp4"], stdin=subprocess.PIPE)
            for k in range(N): ff.stdin.write(fr(1 / FPS if k else 1e-4))
            ff.stdin.close(); ff.wait()
        print(i, d["text"], round(time.time() - t), "s", flush=True)
    b.close()
