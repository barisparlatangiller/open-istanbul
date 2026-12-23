import * as THREE from 'three';
import type { Manifest, Mode, Poi, Road } from './core/types';
import { Geo, clamp, lerp, wrap } from './core/geo';
import { fetchBin, fetchJson } from './core/loader';
import { Heightfield } from './terrain/heightfield';
import { CollisionWorld } from './physics/world';
import { Bicycle, Flyer, noInput, Walker, type Input } from './player/controllers';
import { Atmosphere } from './lighting/atmosphere';
import { facadeTextures, groundTextures } from './buildings/textures';
import { facadeMaterial, shared } from './buildings/material';
import { PropFactory } from './environment/props';
import { City } from './world/city';
import { buildBackdrop, buildStructures } from './world/structures';
import { Water } from './water/water';
import { Traffic } from './vehicles/traffic';
import { bicycleModel } from './vehicles/models';
import { Life } from './environment/life';
import { Post } from './lighting/post';
import { Soundscape } from './audio/audio';
import { MiniMap } from './map/minimap';
import { liveWeather, Precipitation, PRESETS_WX, wxU, type Wx } from './weather/weather';
import { BINS, DT, LEVELS, simulate as quakeRun, type QuakeRun } from './sim/quake';
import { Lab } from './ui/lab';
import { Loading, MONTH_DAY, UI, type Settings } from './ui/ui';
import { AutoQuality, FrameStats, PRESETS, type Level } from './performance/quality';

const params = new URLSearchParams(location.search), CITY = (params.get('city') ?? 'galata').replace(/[^a-z0-9-]/g, ''), BASE = `${import.meta.env.BASE_URL}data/${CITY}`;
async function main() {
  const canvas = document.getElementById('view') as HTMLCanvasElement, loading = new Loading(params.get('lang') === 'en' || (!params.get('lang') && !navigator.language.startsWith('tr')) ? 'en' : 'tr');
  if (!document.createElement('canvas').getContext('webgl2')) { loading.fail('noGl'); return; }
  let bytes = 0; const mb = () => `${(bytes / 1e6).toFixed(1)} MB`; loading.set('l0', 0.02);
  const cb = (n: number) => { bytes += n; loading.set('l0', Math.min(0.2, 0.02 + bytes / 8e6), mb()); };
  const [m, terr, roads, bdT, bd, pois] = await Promise.all([fetchJson<Manifest>(`${BASE}/manifest.json`, cb), fetchBin(`${BASE}/terrain.bin`, cb), fetchJson<Road[]>(`${BASE}/roads.json`, cb), fetchBin(`${BASE}/backdrop-terrain.bin`, cb), fetchBin(`${BASE}/backdrop.bin`, cb), fetchJson<Poi[]>(`${BASE}/pois.json`, cb)]);
  const geo = new Geo(m.origin), hf = new Heightfield(m.grid, new Uint16Array(terr)), world = new CollisionWorld(m, hf, roads);

  const sound = new Soundscape(), mobile = matchMedia('(pointer:coarse)').matches, auto = new AutoQuality(mobile), stats = new FrameStats();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('shot') }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, 0.08, 9000); camera.layers.enable(1); const atm = new Atmosphere(scene, renderer, m.origin);

  let playing = false, paused = false, mode: Mode = 'walk', yaw = 0, pitch = 0, view = 0, preset = PRESETS.high, time = 0, crashT = 0; let lastSafe = { x: 0, y: 0, h: 0 };
  const walker = new Walker(world), bike = new Bicycle(world), flyer = new Flyer(world); 
  const ui = new UI(m, pois, { playDay: () => (dayPlay = 0), quakeStop: () => playRun(null, 1), quakePause: () => { if (quake && qT >= quake.dur) qT = 0; else qPause = !qPause; showQuake(); }, quakeSeek: (t) => { qT = t; qPause = true; stepQuake(0); showQuake(); }, quakeSpeed: (k) => (qSpeed = k), lab: () => { if (lab.isOpen) lab.close(); else { document.exitPointerLock?.(); void lab.open(); } }, start: (k, sp) => start(k, sp), mode: (k) => setMode(k), resume, pause, menu: () => { playing = paused = false; lab.close(); playRun(null, 1); ui.show(null); ui.enter(false); document.exitPointerLock?.(); }, change: (s) => apply(s), data: (on) => (shared.uData.value = on ? 1 : 0), map: () => toggleMap() });
  const level = (): Level => (ui.s.quality === 'auto' ? auto.level : ui.s.quality);

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), TS = PRESETS[level()].tex, ftex = await facadeTextures(TS, aniso, (f) => loading.set('l1', 0.2 + f * 0.25)), gtex = await groundTextures(TS === 512 ? 1024 : 512, aniso);
  const facade = facadeMaterial(ftex); const props = new PropFactory(world, facade); const city = new City(BASE, m, world, facade, gtex, props); scene.add(city.group);
  const backdrop = buildBackdrop(m, new Int16Array(bd), new Int16Array(bdT), facade, shared.uNight); scene.add(backdrop, buildStructures(m, world, facade)); const water = new Water(atm, 16000, 16000); scene.add(water.mesh); const traffic = new Traffic(m, world); scene.add(traffic.group);
  const bikeM = bicycleModel(); bikeM.group.visible = false; scene.add(bikeM.group);

  const life = new Life(world, roads, shared.uNight, (x, y) => !!city.buildingAt(x, y)); scene.add(life.group); const post = new Post(renderer);
  const ready = (x: number, y: number) => world.loaded.has(world.chunkId(x, y));

  function size() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(preset.pr < 1 ? preset.pr : Math.min(preset.pr, Math.max(1, devicePixelRatio))); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); const p = renderer.getDrawingBufferSize(new THREE.Vector2()); water.resize(p.x, p.y); if (preset.post) post.size(p.x, p.y); }
  function setLevel(l: Level) { preset = PRESETS[l]; city.near = preset.near; city.props = preset.props; city.view = preset.view; atm.setShadow(preset.shadow); water.setReflection(preset.reflect); life.setCount(preset.people, preset.cars); post.enabled = preset.post; backdrop.children.forEach((o) => { if (o instanceof THREE.InstancedMesh) { o.userData.n ??= o.count; o.count = Math.ceil(o.userData.n * preset.backdrop); } }); size(); }
  const wx: Wx = { ...PRESETS_WX.partly }; let wxGoal: Wx = PRESETS_WX.partly, wxName = '', dayPlay = -1, sky = 1, month = -1; const fall = new Precipitation(); scene.add(fall.group);
  let hour = -1, lvl: Level | '' = '';
  function light() { atm.baseFog = preset.fog; atm.set(hour, MONTH_DAY[month], wx.cloud, wx.fog, wx.snow, time); water.setFog(atm.fog.density); shared.uNight.value = Math.max(atm.night, wx.cloud > 0.9 ? 0.12 * (wx.cloud - 0.9) * 10 : 0); city.night = atm.night; props.setNight(atm.night); traffic.glow.emissiveIntensity = atm.night * 1.4; wxU.uWx.value.set(wx.wet, wx.snow, wx.cloud < 0.9 ? Math.min(1, wx.cloud * 1.7) * (1 - atm.night) : 0, 0); wxU.uWind.value = wx.wind; }
  function apply(s: Settings) {
    if (s.hour !== hour || s.month !== month) { hour = s.hour; if (s.month !== month) { month = s.month; props.setSeason(MONTH_DAY[month]); } sky = 1; }
    if (s.weather !== wxName) { wxName = s.weather; if (s.weather === 'live') { wxGoal = PRESETS_WX.partly; liveWeather(m.origin.lat, m.origin.lon).then((l) => { if (ui.s.weather !== 'live') return; wxGoal = l.wx; ui.setNote(`${ui.t('liveNow')} ${l.at}: ${Math.round(l.temp)} °C, ${ui.t(('w_' + l.name) as 'w_clear').toLocaleLowerCase(ui.s.lang)}`); }).catch(() => ui.setNote(ui.t('liveFail'))); } else wxGoal = PRESETS_WX[s.weather] ?? PRESETS_WX.partly; }
    if (level() !== lvl) setLevel((lvl = level())); sound.volume = s.volume; sound.muted = s.muted; sound.apply(); }
  apply(ui.s); Object.assign(wx, wxGoal); light(); addEventListener('resize', size);

  const pos = () => (mode === 'walk' ? walker.body : mode === 'bike' ? bike.body : flyer), heading = () => (mode === 'bike' ? bike.heading : yaw);
  /** Nearest road point that is open to the sky, not water and wide enough to stand on. */
  function safe(x: number, y: number) { let best: { x: number; y: number; h: number; d: number } | null = null; for (const r of roads) { if (r.w < 2 || r.c === 'steps') continue; for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0.5; t < L || t === 0.5; t += 4) { const k = Math.min(1, t / (L || 1)), X = a[0] + (b[0] - a[0]) * k, Y = a[1] + (b[1] - a[1]) * k, d = Math.hypot(X - x, Y - y); if (best && d >= best.d) continue; if (city.buildingAt(X, Y) || world.isWater(X, Y)) continue; const q = { x: X, y: Y, z: hf.at(X, Y), r: 0.5, deck: null }; world.resolve(q); if (Math.hypot(q.x - X, q.y - Y) > 0.05) continue; best = { x: X, y: Y, h: Math.atan2(b[1] - a[1], b[0] - a[0]), d }; } } } return best; }
  function place(x: number, y: number, h: number) { walker.place(x, y); bike.place(x, y, h); yaw = h; pitch = 0; lastSafe = { x, y, h }; snap = true; }
  let snap = true; const lampL = Array.from({ length: mobile ? 0 : 6 }, () => { const l = new THREE.PointLight(0xffc27a, 0, 26, 1.6); scene.add(l); return l; });
  function start(k: Mode, sp: string) { const s = m.spawns.find((q) => q.id === sp) ?? m.spawns[0]; place(s.x, s.y, s.h); flyer.x = s.x - Math.cos(s.h) * 190; flyer.y = s.y - Math.sin(s.h) * 190; flyer.z = 125; flyer.vx = flyer.vy = flyer.vz = 0; playing = true; paused = false; mode = k; view = 0; ui.enter(true); ui.setMode(k); if (k === 'fly') pitch = -0.42; if (k === 'bike') { const r = safe(s.x, s.y); if (r && r.d < 25 && s.id !== 'bridge') { const f = Math.cos(wrap(r.h - s.h)) >= 0 ? r.h : wrap(r.h + Math.PI); place(r.x, r.y, f); } } sound.start(); canvas.focus(); lock(); if (!mapReady) { mapReady = true; setTimeout(() => void minimap.init(s.x, s.y), 1200); } }
  function setMode(k: Mode) { if (k === mode) return; const p = pos(), h = heading(); if (k === 'fly') { flyer.x = p.x - Math.cos(h) * 12; flyer.y = p.y - Math.sin(h) * 12; flyer.z = Math.max(p.z + 14, hf.at(p.x, p.y) + 14); flyer.vx = flyer.vy = flyer.vz = 0; yaw = h; pitch = -0.25; } else if (mode === 'fly') { const s = safe(clamp(p.x, m.grid.minX + 5, m.grid.minX + m.grid.nx * 200 - 5), clamp(p.y, m.grid.minY + 5, m.grid.minY + m.grid.ny * 200 - 5)); if (s) place(s.x, s.y, k === 'bike' ? s.h : h); } else { const dz = p.z; if (k === 'bike') { bike.place(p.x, p.y, h); bike.body.z = dz; } else { walker.place(p.x, p.y); walker.body.z = dz; yaw = h; pitch = 0; } } mode = k; view = 0; snap = true; ui.setMode(k); canvas.focus(); }
  function reset() { const p = pos(), s = safe(p.x, p.y) ?? lastSafe; if (mode === 'fly') { pitch = -0.4; return; } place(s.x, s.y, s.h); }
  function pause() { if (!playing || paused) return; paused = true; document.exitPointerLock?.(); ui.show('pause'); }
  function resume() { const was = paused; paused = false; if (ui.panel) { ui.panel = null; ui.root.querySelector<HTMLElement>('.panel')!.hidden = true; } if (was && playing) { canvas.focus(); lock(); } }
  const minimap = new MiniMap(ui.root.querySelector('.mapbox .m')!, geo, (x, y) => { const s = safe(x, y); toggleMap(); if (mode === 'fly') { flyer.x = x; flyer.y = y; flyer.z = Math.max(90, hf.at(x, y) + 60); snap = true; } else if (s) place(s.x, s.y, s.h); }); let mapReady = false;
  function toggleMap() { const b = minimap.toggle(); if (b) document.exitPointerLock?.(); else if (playing) lock(); }

  // input
  const keys = new Set<string>(), touch = { x: 0, y: 0, fast: false, brake: false }; let hold = false, jump = false;
  function lock() { if (mobile || lab.isOpen || params.has('nolock')) return; try { const p = canvas.requestPointerLock?.() as any; p?.catch?.(() => {}); } catch { /* drag still works */ } }
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).matches?.('input,select')) return; if (!playing) return; if (e.code === 'Escape') { if (minimap.big) toggleMap(); else if (paused) resume(); else pause(); return; } if (paused) return; keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.repeat) return;
    switch (e.code) { case 'Space': jump = true; break; case 'KeyM': toggleMap(); break; case 'KeyC': view = (view + 1) % 2; snap = true; break; case 'KeyR': reset(); break; case 'KeyE': ui.togglePoi(); break; case 'KeyI': { const d = new THREE.Vector3(); camera.getWorldDirection(d); ui.building(city.pick(camera.position, d)); break; } case 'Digit1': setMode('walk'); break; case 'Digit2': setMode('bike'); break; case 'Digit3': setMode('fly'); break; case 'KeyN': ui.toggleMute(); break; }
  });
  window.addEventListener('keyup', (e: KeyboardEvent) => keys.delete(e.code)); addEventListener('blur', () => keys.clear()); document.addEventListener('visibilitychange', () => document.hidden && keys.clear());
  let wasLocked = false; document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === canvas; if (wasLocked && !l && playing && !paused && !minimap.big && !ui.panel && !lab.isOpen) pause(); wasLocked = l; });
  let tap = { x: 0, y: 0, t: 0 }; let look = -1, lx = 0, ly = 0; const turn = (dx: number, dy: number, k: number) => { yaw = wrap(yaw - dx * k * ui.s.sens); pitch = clamp(pitch - dy * k * ui.s.sens, -1.45, 1.45); hold = true; };
  canvas.addEventListener('pointerdown', (e) => { if (!playing || paused) return; if (e.pointerType === 'mouse' && document.pointerLockElement !== canvas) lock(); look = e.pointerId; lx = e.clientX; ly = e.clientY; tap = { x: lx, y: ly, t: performance.now() }; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
  canvas.addEventListener('pointermove', (e) => { if (!playing || paused) return; if (document.pointerLockElement === canvas) turn(e.movementX, e.movementY, 0.0022); else if (e.pointerId === look) { turn(e.clientX - lx, e.clientY - ly, 0.0045); lx = e.clientX; ly = e.clientY; } }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if ((e as PointerEvent).pointerId === look) look = -1; });
  canvas.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' || !playing || paused || performance.now() - tap.t > 260 || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 9) return; const d = new THREE.Vector3((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5).unproject(camera).sub(camera.position).normalize(), b = city.pick(camera.position, d); if (b) ui.building(b); }); // tap a building on touch screens
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  ui.root.addEventListener('pointerdown', (e) => { const el = e.target as HTMLElement, js = el.closest<HTMLElement>('.js'), b = el.closest<HTMLElement>('[data-t]'); if (js) { js.setPointerCapture(e.pointerId); const mv = (q: PointerEvent) => { const r = js.getBoundingClientRect(), x = clamp((q.clientX - r.left - r.width / 2) / (r.width / 2), -1, 1), y = clamp((q.clientY - r.top - r.height / 2) / (r.height / 2), -1, 1); touch.x = Math.abs(x) < 0.12 ? 0 : x; touch.y = Math.abs(y) < 0.12 ? 0 : y; (js.firstElementChild as HTMLElement).style.transform = `translate(${x * 38}px,${y * 38}px)`; }; mv(e); js.onpointermove = mv; js.onpointerup = js.onpointercancel = () => { touch.x = touch.y = 0; (js.firstElementChild as HTMLElement).style.transform = ''; js.onpointermove = null; }; } if (b) { const k = b.dataset.t as 'fast' | 'brake'; touch[k] = true; b.setPointerCapture(e.pointerId); b.onpointerup = b.onpointercancel = () => (touch[k] = false); } });
  function read(): Input { const i = noInput(), k = (...c: string[]) => c.some((x) => keys.has(x)); i.f = clamp((k('KeyW') ? 1 : 0) - (k('KeyS') ? 1 : 0) - touch.y, -1, 1); i.s = clamp((k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0) + touch.x, -1, 1); i.fast = k('ShiftLeft', 'ShiftRight') || touch.fast; i.brake = touch.brake; i.up = (k('Space') ? 1 : 0) - (k('KeyX', 'ControlLeft') ? 1 : 0); i.action = mode === 'walk' ? jump : k('Space'); jump = false; return i; }

  // camera rig
  const cam = new THREE.Vector3(), tgt = new THREE.Vector3(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y); let camYaw = 0, bobT = 0, zs = 0;
  function rig(dt: number) {
    if (keys.size) { const a = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0), b = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0); if (a || b) { yaw = wrap(yaw + a * dt * 1.8); pitch = clamp(pitch + b * dt * 1.2, -1.45, 1.45); hold = true; } }
    bikeM.group.visible = mode === 'bike'; let fov = 68;
    if (mode === 'walk') { const b = walker.body; if (snap) zs = b.z; zs = lerp(zs, b.z, 1 - Math.exp(-dt * 16)); bobT += walker.speed * dt; const bob = ui.s.bob && walker.grounded ? Math.sin(bobT * 4.4) * 0.028 * Math.min(1, walker.speed / 2) : 0; cam.copy(V(b.x, b.y, zs + 1.68 + bob)); tgt.copy(cam).add(V(Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch))); fov = view ? 38 : 68; }
    else if (mode === 'fly') { cam.copy(V(flyer.x, flyer.y, flyer.z)); tgt.copy(cam).add(V(Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch))); fov = view ? 40 : 64; }
    else {
      const b = bike.body, G = bikeM.group; if (snap) { zs = b.z; camYaw = bike.heading; yaw = bike.heading; pitch = -0.1; } zs = lerp(zs, b.z, 1 - Math.exp(-dt * 18)); G.position.copy(V(b.x, b.y, zs)); G.rotation.set(bike.lean, bike.heading, bike.pitch, 'YZX'); bikeM.update(bike.dist * Math.sign(bike.v || 1), bike.crank * 1.6, bike.steer);
      if (!hold && Math.abs(bike.v) > 0.6) { yaw = wrap(yaw + wrap(bike.heading - yaw) * (1 - Math.exp(-dt * 2.6))); pitch = lerp(pitch, -0.1, 1 - Math.exp(-dt * 1.5)); } camYaw = yaw; const sp = Math.abs(bike.v); fov = 66 + Math.min(12, sp * 0.8); const shake = ui.s.bob && bike.surface === 'stone' ? Math.sin(time * 47) * 0.004 * Math.min(1, sp / 5) : 0;
      if (view === 1) { bikeM.rider.visible = false; cam.copy(V(b.x - Math.cos(bike.heading) * 0.12, b.y - Math.sin(bike.heading) * 0.12, zs + 1.56 + shake)); tgt.copy(cam).add(V(Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch))); }
      else { bikeM.rider.visible = true; const D = 4.1 + sp * 0.07, cx = -Math.cos(camYaw), cy = -Math.sin(camYaw), d = Math.max(0.9, Math.min(D, world.ray(b.x, b.y, cx, cy, D + 0.4, zs + 1.5) - 0.35)), hh = 1.75 - pitch * 2.6; const X = b.x + cx * d, Y = b.y + cy * d, want = V(X, Y, Math.max(world.ground(X, Y, zs + 2).z + 0.45, zs + hh + shake)); if (snap) cam.copy(want); else { cam.x = want.x; cam.z = want.z; cam.y = lerp(cam.y, want.y, 1 - Math.exp(-dt * 9)); } tgt.copy(V(b.x + Math.cos(camYaw) * 1.5, b.y + Math.sin(camYaw) * 1.5, zs + 1.25)); }
    }
    camera.position.copy(cam); camera.up.set(0, 1, 0); camera.lookAt(tgt); if (mode === 'bike' && view === 1) camera.rotateZ(-bike.lean * 0.5); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = snap ? fov : lerp(camera.fov, fov, 1 - Math.exp(-dt * 6)); camera.updateProjectionMatrix(); } snap = false;
  }
  function cinematic(t: number) { const a = t * 0.035 + 3.75, R = 300 + Math.sin(t * 0.05) * 50; camera.position.copy(V(Math.cos(a) * R, Math.sin(a) * R, 104 + Math.sin(t * 0.07) * 14)); camera.lookAt(V(-Math.sin(a) * 42, Math.cos(a) * 42, 58)); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); } bikeM.group.visible = false; }
  let quake: QuakeRun | null = null, qT = 0, qB = 1, qPause = false, qSpeed = 1, qCam = false; const shake = new THREE.Vector3(); let rumble = 0;
  const showQuake = () => ui.quakeBox(quake, qT, qB, qPause, qSpeed);
  function playRun(r: QuakeRun | null, boost: number, cam = false) { quake = r; qT = 0; qB = boost; qPause = false; qCam = cam; for (const v of shared.uQ.value) v.set(0, 0); shared.uQc.value = 0; life.shaking = false; rumble = 0; shake.set(0, 0, 0); if (r) { const m = Math.max(...r.peak) || 1; shared.uQp.value = r.peak.map((p) => p / m); } showQuake(); }
  const startQuake = (l: number, boost: number, cam = false) => playRun(l < 0 ? null : quakeRun(LEVELS[l].pga), boost, cam);
  function stepQuake(dt: number) {
    if (!quake) return; const was = qT; if (!qPause) qT += dt * qSpeed; const n = quake.ax.length, f = Math.min(n - 1.001, qT / DT), i = Math.floor(f), k = f - i, on = qT < quake.dur, L = (a: Float32Array) => a[i] + (a[i + 1] - a[i]) * k; for (let b = 1; b < BINS; b++) shared.uQ.value[b].set(on ? L(quake.ux[b]) * qB : 0, on ? L(quake.uy[b]) * qB : 0);
    let e = 0; for (let j = Math.max(0, i - 50); j < Math.min(n, i + 50); j++) e = Math.max(e, Math.abs(quake.ax[j])); const env = on && !qPause ? e / (quake.pga * 9.81) : 0; rumble = env * quake.pga; life.shaking = on && e / (quake.pga * 9.81) > 0.12; const c = qCam ? 0.012 : 0; shake.set(L(quake.ax) * c, Math.sin(qT * 31) * rumble * c * 2, L(quake.ay) * c).multiplyScalar(on && !qPause ? 1 : 0); shared.uQc.value = lab.layer === 'none' ? Math.min(1, Math.max(0, (qT - quake.dur * 0.8) / 4)) : 0; if (Math.floor(was * 8) !== Math.floor(qT * 8)) showQuake();
  }
  const lab = new Lab(BASE, m, roads, renderer.capabilities.maxTextureSize, { lang: () => ui.s.lang, play: (r, b, c) => playRun(r, b, c), heights: (on) => (shared.uData.value = on ? 1 : 0), pos: () => { const p = pos(); return { x: p.x, y: p.y }; }, street: (x, y) => { const n = world.nearestRoad(x, y, true); return n && n.d < 60 ? n.r.n! : (world.hood(x, y) ?? ''); }, ground: (x, y) => { const t = hf.at(x, y); return t < 1.2 ? world.ground(x, y, 60).z : t; }, closed: () => { if (playing) canvas.focus(); } });
  const coastD = (x: number, y: number) => { let d = 1e9; for (const c of m.coast) for (let i = 0; i < c.length; i++) d = Math.min(d, (c[i][0] - x) ** 2 + (c[i][1] - y) ** 2); return Math.sqrt(d); };

  let acc = 0, hudT = 0, cityT = 0, coast = 0; const STEP = 1 / 120;
  function simulate(dt: number) {
    acc = Math.min(acc + dt, 0.12); const i = read(); if (i.f || i.s) if (mode === 'bike' && look < 0 && document.pointerLockElement !== canvas) hold = false;
    while (acc >= STEP) { acc -= STEP; if (mode === 'walk') walker.update(STEP, yaw, i); else if (mode === 'bike') { bike.update(STEP, i); if (bike.crash > 2.5) crashT = 0.35; } else flyer.update(STEP, yaw, pitch, i); i.action = mode === 'walk' ? false : i.action; }
    if (mode !== 'fly') { const b = pos() as typeof walker.body; if ((!b.deck && world.isWater(b.x, b.y)) || b.z < hf.at(b.x, b.y) - 2 || !Number.isFinite(b.x)) place(lastSafe.x, lastSafe.y, lastSafe.h); else if (Math.hypot(b.x - lastSafe.x, b.y - lastSafe.y) > 12 && !city.buildingAt(b.x, b.y)) lastSafe = { x: b.x, y: b.y, h: heading() }; }
    return i;
  }
  let holdT = 0;
  function frame(dt: number, render = true) {
    time += dt; if (hold) { holdT = 1.6; hold = false; } holdT -= dt; if (holdT > 0) hold = true; let i: Input | null = null; if (playing && !paused) { i = simulate(dt); rig(dt); } else if (!playing) cinematic(time); if (holdT > 0) hold = false; crashT = Math.max(0, crashT - dt); if (crashT > 0) camera.position.y += Math.sin(time * 60) * 0.03 * crashT;
    { let ch = false; const k = 1 - Math.exp(-dt * 0.9); for (const q of Object.keys(wx) as (keyof Wx)[]) if (Math.abs(wx[q] - wxGoal[q]) > 0.004) { wx[q] += (wxGoal[q] - wx[q]) * (q === 'snow' || q === 'wet' ? k * 0.5 : k); ch = true; } if (dayPlay >= 0) { dayPlay += dt; hour = (ui.s.hour + dayPlay * 0.55) % 24; if (dayPlay > 24 / 0.55) { dayPlay = -1; hour = ui.s.hour; } ch = true; } if (ch || sky > 0) { light(); sky -= dt; } wxU.uWxT.value = time; }
    if (!paused) stepQuake(dt); if (quake && mode !== 'fly') camera.position.add(shake);
    const cp = camera.position, X = cp.x, Y = -cp.z, alt = cp.y - hf.at(X, Y); cityT -= dt; if (cityT < 0) { cityT = 0.12; city.update(X, Y, alt); coast = coastD(X, Y); water.setVisibleHint(coast < 260 || alt > 20); if (atm.night > 0.05 && alt < 60) { const near = city.lampsNear(X, Y, lampL.length); lampL.forEach((l, k) => { const q = near[k]; l.intensity = q ? 34 * atm.night : 0; if (q) l.position.set(q[0], hf.at(q[0], q[1]) + 4.1, -q[1]); }); } else for (const l of lampL) l.intensity = 0; } if (!paused) { traffic.update(dt, time); const q = pos(); life.update(dt, X, Y, alt, playing ? q.x : 1e6, playing ? q.y : 1e6, atm.night, ready); const th = mode === 'bike' && view === 0 ? bike.body : null, mo = life.mouths.slice(); if (playing && mode === 'walk') mo.unshift({ p: V(walker.body.x + Math.cos(yaw) * 0.35, walker.body.y + Math.sin(yaw) * 0.35, walker.body.z + 1.5), d: V(Math.cos(yaw), Math.sin(yaw), 0) }); if (th) mo.unshift({ p: V(th.x + Math.cos(bike.heading) * 0.3, th.y + Math.sin(bike.heading) * 0.3, th.z + 1.64), d: V(Math.cos(bike.heading), Math.sin(bike.heading), 0) }); fall.update(dt, camera.position, wx, atm.fog.color, renderer.getPixelRatio(), mo); }
    const far = clamp(alt / 90, 0, 1), ext = lerp(preset.ext, 620, far), fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() > 0.01) fwd.normalize(); atm.follow(new THREE.Vector3(X, hf.at(X, Y), cp.z).addScaledVector(fwd, ext * 0.55), ext, time);
    hudT -= dt; if (playing && hudT < 0) { hudT = 0.2; const p = pos(), n = world.nearestRoad(p.x, p.y, true), dk = world.deckAt(p.x, p.y, p.z + 1), sp = (mode === 'walk' ? walker.speed : mode === 'bike' ? Math.abs(bike.v) : flyer.speed) * 3.6; ui.hud(dk && mode !== 'fly' ? dk.d.name : n && n.d < 24 ? n.r.n! : '', world.hood(p.x, p.y) ?? '', sp, p.z, `${stats.fps.toFixed(0)} FPS, ${stats.p95.toFixed(0)} ms p95, ${(renderer.info.render.triangles / 1e6).toFixed(1)}M tri, ${renderer.info.render.calls} draw, ${lvl}`); if (mode !== 'fly') { let id: string | null = null, bd2 = 1e9; for (const q of pois) { const [a, b] = geo.toLocal(q.lon, q.lat), d = Math.hypot(a - p.x, b - p.y); if (d < q.r && d < bd2) { bd2 = d; id = q.id; } } ui.nearPoi(id); } else ui.nearPoi(null); }
    if (playing) { const p = pos(); minimap.update(p.x, p.y, heading(), performance.now()); sound.update(dt, { mode, speed: mode === 'walk' ? walker.speed : mode === 'bike' ? Math.abs(bike.v) : flyer.speed, alt, coast, moving: walker.speed > 0.3 && walker.grounded, pedalling: !!i && i.f > 0, stone: mode === 'bike' ? bike.surface === 'stone' : world.surface(p.x, p.y, null) !== 'grass', ferry: traffic.nearFerry(p.x, p.y), night: atm.night, quake: rumble }); }
    if (render) { renderer.info.reset(); post.render(scene, camera, atm.night, { dir: atm.uniforms.uSun.value, col: atm.uniforms.uSunCol.value, k: atm.uniforms.uSun.value.y > -0.02 ? 0.5 * (1 - wx.cloud) * (1 - Math.min(1, atm.uniforms.uSun.value.y * 1.4)) : 0 }); }
  }

  await city.ensure(0, 0, params.has('fast') ? 120 : 420, (d, a) => loading.set('l2', 0.45 + (d / a) * 0.5, `${d} / ${a}`), (n) => { bytes += n; }); loading.set('l3', 0.97, mb()); cinematic(0); frame(0.016); await new Promise((r) => requestAnimationFrame(r));
  const t0 = performance.now(); let last = t0; let manual = params.has('manual');
  function loop(now: number) { requestAnimationFrame(loop); if (manual) return; const dt = Math.min(0.25, (now - last) / 1000); last = now; stats.push(dt); if (ui.s.quality === 'auto' && playing && !paused && !document.hidden) { const l = auto.frame(dt); if (l) setLevel((lvl = l)); } frame(Math.min(dt, 0.1)); }
  loading.done(); document.body.dataset.ready = String(Math.round(performance.now())); requestAnimationFrame(loop);
  // Hooks for the automated tests; read-only for users.
  (window as any).__galata = { m, world, city, walker, bike, flyer, camera, renderer, scene, ui, geo, stats, start, setMode, place, safe, get state() { const p = pos(); return { mode, playing, paused, x: p.x, y: p.y, z: p.z, yaw, pitch, v: bike.v, view, level: lvl, ...city.stats, ...life.stats }; }, look: (y: number, p: number) => { yaw = y; pitch = p; holdT = 99; }, step: (dt: number, n = 1, render = false) => { for (let k = 0; k < n; k++) frame(dt, render && k === n - 1); }, manual: (v: boolean) => (manual = v), setTime: (h: number, w?: string, mo?: number) => { ui.s.hour = h; if (w) ui.s.weather = w as Settings['weather']; if (mo) ui.s.month = mo - 1; apply(ui.s); Object.assign(wx, wxGoal); light(); }, wx, post, life, startQuake, lab, shared, quakeState: () => ({ t: qT, paused: qPause, speed: qSpeed, shake: shake.length() }), bytes: () => bytes };
}
main().catch((e) => { console.error(e); new Loading(navigator.language.startsWith('tr') ? 'tr' : 'en').fail('fail'); });
