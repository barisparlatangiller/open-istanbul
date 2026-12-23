#!/usr/bin/env python3
"""Renders the 30-day series from the built app: python3 scripts/render/days.py OUT [still|thumb|video] [days, e.g. 1,2,9]. Needs a running preview and playwright."""
import base64, json, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path(__file__).parents[2]; OUT = Path(sys.argv[1]); KIND = sys.argv[2]; D = json.loads((R / "public/data/galata/days.json").read_text()); ids = [int(x) for x in sys.argv[3].split(",")] if len(sys.argv) > 3 else [d["id"] for d in D]
import os; BASE = os.environ.get("BASE", "http://127.0.0.1:4173"); W, H = (1000, 625) if KIND == "thumb" else (1080, 1350); FPS = 24; Q = "ultra" if KIND != "video" else "high"
F = [("Serif", "/usr/share/texmf/fonts/opentype/public/tex-gyre/texgyrepagella-regular.otf"), ("Sans", "/usr/share/fonts/opentype/inter/Inter-Medium.otf")]
JS = """async(fonts)=>{for(const[n,b]of fonts){const f=new FontFace('R'+n,Uint8Array.from(atob(b),c=>c.charCodeAt(0)));await f.load();document.fonts.add(f)}
window.__comp=(d,plain)=>{const G=window.__galata,src=G.renderer.domElement,W=innerWidth,H=innerHeight,c=window.__cv??=Object.assign(document.createElement('canvas'),{width:W,height:H}),x=c.getContext('2d');x.drawImage(src,0,0,W,H);if(plain)return c.toDataURL('image/jpeg',.86);
const g=x.createLinearGradient(0,0,0,330);g.addColorStop(0,'rgba(18,22,26,.86)');g.addColorStop(.55,'rgba(18,22,26,.5)');g.addColorStop(1,'rgba(18,22,26,0)');x.fillStyle=g;x.fillRect(0,0,W,330);const b=x.createLinearGradient(0,H-210,0,H);b.addColorStop(0,'rgba(18,22,26,0)');b.addColorStop(1,'rgba(18,22,26,.88)');x.fillStyle=b;x.fillRect(0,H-210,W,210);
x.textBaseline='alphabetic';x.fillStyle='#f0b184';x.font='30px RSans';x.fillText('Day '+d.id+' / 30',56,84);x.fillStyle='#f7f3ec';x.font='68px RSerif';const words=(d.hook||d.en[0]).split(' ');let y=158;const wrap=m=>{const o=[];let l='';for(const w of words){const t=l?l+' '+w:w;if(l&&x.measureText(t).width>m){o.push(l);l=w}else l=t}o.push(l);return o};let m=W-112,ls=wrap(m);while(m>300&&wrap(m-12).length===ls.length)m-=12;ls=wrap(m);for(const l of ls){x.fillText(l,56,y);y+=74}y-=74;
const st=G.tour.stamp(false);if(st){x.font='84px RSerif';x.textAlign='right';x.fillText(st,W-56,H-92);x.textAlign='left'}
const L=G.tour.legend(false);let ly=H-92;x.font='28px RSans';if(L&&!Array.isArray(L)){const q=x.createLinearGradient(56,0,516,0);L.ramp.forEach((s,i)=>q.addColorStop(i/(L.ramp.length-1),s));x.fillStyle=q;x.fillRect(56,ly-54,460,16);x.fillStyle='#f7f3ec';x.fillText(L.lo,56,ly);x.textAlign='right';x.fillText(L.hi+' of sun',516,ly);x.textAlign='left'}else if(L&&!st){let lx=56;for(const q of L){x.fillStyle=q.c;x.fillRect(lx,ly-22,24,24);x.strokeStyle='rgba(255,255,255,.75)';x.lineWidth=2;x.strokeRect(lx,ly-22,24,24);x.fillStyle='#f7f3ec';x.fillText(q.l,lx+36,ly);lx+=36+x.measureText(q.l).width+34}}
x.font='20px RSans';x.fillStyle='rgba(247,243,236,.86)';x.fillText('Galata 3D, model view. © OpenStreetMap contributors, Overture Maps, Copernicus DEM (DLR/Airbus)',56,H-36);return c.toDataURL('image/jpeg',.92)}}"""
PLAY = """async(a)=>{const[d,video,plain]=a,G=window.__galata;G.tour.video=video;G.days.open(d.id);const e=Date.now();while(Date.now()-e<90000){await new Promise(r=>setTimeout(r,100));G.step(.0001,1);G.city.update(G.state.x,G.state.y,20);if(!G.state.busy&&Date.now()-e>1500&&G.tour.ready)break}document.querySelectorAll('#ui,#days,#lab').forEach(q=>q.style.visibility='hidden')}"""
def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--ignore-certificate-errors"]); g = b.new_context(viewport=dict(width=W, height=H)).new_page(); g.on("pageerror", lambda e: print("ERR", e))
        g.goto(f"{BASE}/?q={Q}&lang=en&manual&nolock&shot"); g.wait_for_function("window.__galata", timeout=240000); g.evaluate(JS, [(n, base64.b64encode(Path(f).read_bytes()).decode()) for n, f in F])
        for d in D:
            if d["id"] not in ids: continue
            t = time.time(); n = f"{d['id']:02d}"; g.evaluate(PLAY, [d, KIND == "video", False]); save = lambda f, q: Path(f).write_bytes(base64.b64decode(q.split(",")[1]))
            if KIND != "video":
                k = (3.2 if d["anim"].get("keys") else d["T"] * (.43 if d["anim"].get("clip") else .62 if d["anim"].get("doy") else .97 if d["anim"].get("sea") else .5)); g.evaluate("(k)=>{const G=window.__galata,n=Math.round(k/.05);G.tour.video=true;G.step(.05,n);G.step(.0001,1,true)}", k); save(OUT / f"{n}.jpg", g.evaluate("([d,p])=>window.__comp(d,p)", [d, KIND == "thumb"]))
            else:
                N = int(d["T"] * FPS); ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(OUT / f"{n}.mp4")], stdin=subprocess.PIPE)
                for i in range(N): ff.stdin.write(base64.b64decode(g.evaluate("([d,s])=>{window.__galata.step(s,1,true);return window.__comp(d,false)}", [d, 1 / FPS if i else 1e-4]).split(",")[1]))
                ff.stdin.close(); ff.wait()
            print(n, d["en"][0], round(time.time() - t, 1), "s", flush=True)
        b.close()
main()
