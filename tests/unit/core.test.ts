import { beforeAll, describe, expect, it } from 'vitest';
import { loadWorld } from '../helpers';
import { Geo } from '../../src/core/geo';
import { Bicycle, noInput, Walker } from '../../src/player/controllers';
import { sunDirection } from '../../src/lighting/atmosphere';
import { MeshBuilder, addBuilding, triangulate } from '../../src/buildings/mesher';
import type { P2 } from '../../src/core/types';
let W: ReturnType<typeof loadWorld>; beforeAll(() => { W = loadWorld(); });
const run = (b: Bicycle, s: number, i = noInput()) => { for (let t = 0; t < s; t += 1 / 120) b.update(1 / 120, i); };
describe('coordinates', () => {
  it('round-trips WGS84 and local metres', () => { const g = new Geo({ lon: 28.9741, lat: 41.0256 }), [x, y] = g.toLocal(28.98, 41.03), [a, b] = g.toLonLat(x, y); expect(a).toBeCloseTo(28.98, 9); expect(b).toBeCloseTo(41.03, 9); expect(x).toBeCloseTo(496.2, 0); expect(y).toBeCloseTo(488.7, 0); });
});
describe('terrain', () => {
  it('matches the published ground level of the tower and Tünel square', () => { const g = new Geo(W.m.origin); expect(W.h.at(...g.toLocal(28.97415, 41.02564))).toBeCloseTo(35, 0); expect(Math.abs(W.h.at(...g.toLocal(28.9741, 41.0286)) - 64.5)).toBeLessThan(1.5); });
  it('drops from the tower to the Karaköy shore', () => { expect(W.h.at(0, 0) - W.h.at(110, -400)).toBeGreaterThan(28); });
  it('has no cliffs above 45 degrees', () => { let mx = 0; for (let j = 0; j < W.h.ny; j++) for (let i = 1; i < W.h.nx; i++) mx = Math.max(mx, Math.abs(W.h.node(i, j) - W.h.node(i - 1, j)) / W.h.step); expect(mx).toBeLessThan(1); });
});
describe('spawn points', () => { it('are dry, open and clear of walls', () => { for (const s of W.m.spawns) { const g = W.w.ground(s.x, s.y, 1e3), b = { x: s.x, y: s.y, z: g.z, r: 0.6, deck: g.deck }; expect(W.w.resolve(b), s.id).toBe(false); if (!g.deck) expect(W.w.isWater(s.x, s.y), s.id).toBe(false); } }); });
describe('collision', () => {
  it('never lets a walker cross a wall, whatever the direction', () => { const p = new Walker(W.w); for (const s of W.m.spawns) for (let k = 0; k < 16; k++) { p.place(s.x, s.y); const a = (k / 16) * Math.PI * 2, i = { ...noInput(), f: 1, fast: true }; for (let t = 0; t < 40; t += 1 / 60) { p.update(1 / 60, a, i); if (Math.round(t * 60) % 30 === 0) { const c = W.chunks[W.w.chunkId(p.body.x, p.body.y)]; const g = W.m.grid, [cx, cy] = W.w.chunkId(p.body.x, p.body.y).split('_').map(Number), x = p.body.x - g.minX - cx * g.chunk, y = p.body.y - g.minY - cy * g.chunk; for (const b of c.b) expect(ins(b.p[0], x, y) && !(b.p.length > 1 && b.p.slice(1).some((h) => ins(h, x, y)))).toBe(false); } } expect(p.body.deck || !W.w.isWater(p.body.x, p.body.y)).toBeTruthy(); } }, 60000);
  it('lets a walker cross Galata Bridge above the water', () => { const d = W.m.decks.find((q) => q.id === 'galata')!, p = new Walker(W.w), h = Math.atan2(d.a[1] - d.b[1], d.a[0] - d.b[0]), s = W.m.spawns.find((q) => q.id === 'bridge')!; p.place(s.x, s.y); let water = 0, top = 0; for (let t = 0; t < 100; t += 1 / 60) { p.update(1 / 60, h, { ...noInput(), f: 1, fast: true }); if (W.w.isWater(p.body.x, p.body.y)) water++; top = Math.max(top, p.body.z); } expect(water).toBeGreaterThan(1000); expect(top).toBeGreaterThan(6); expect(Math.hypot(p.body.x - d.a[0], p.body.y - d.a[1])).toBeLessThan(80); });
});
const ins = (p: P2[], x: number, y: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
describe('bicycle', () => {
  it('accelerates, brakes to a stop and stays put', () => { const b = new Bicycle(W.w), s = W.m.spawns.find((q) => q.id === 'bridge')!, d = W.m.decks.find((q) => q.id === 'galata')!; b.place(s.x, s.y, Math.atan2(d.a[1] - d.b[1], d.a[0] - d.b[0])); run(b, 30, { ...noInput(), f: 1 }); expect(b.v).toBeGreaterThan(5); expect(b.v).toBeLessThan(11); run(b, 4, { ...noInput(), f: 0, brake: true }); expect(b.v).toBe(0); });
  it('rolls downhill without pedalling and is slower uphill', () => { let best = { s: 0, x: 0, y: 0, h: 0 }; for (const r of W.roads) for (let i = 0; i + 1 < r.p.length; i++) { const [a, c] = [r.p[i], r.p[i + 1]], L = Math.hypot(a[0] - c[0], a[1] - c[1]); if (L < 30 || r.w < 4 || r.c === 'steps') continue; const s = (W.h.at(...a) - W.h.at(...c)) / L; if (s > best.s && s < 0.2) best = { s, x: a[0], y: a[1], h: Math.atan2(c[1] - a[1], c[0] - a[0]) }; } const d = new Bicycle(W.w); d.place(best.x, best.y, best.h); run(d, 3); expect(d.v).toBeGreaterThan(1.5); const u = new Bicycle(W.w); u.place(best.x + Math.cos(best.h) * 25, best.y + Math.sin(best.h) * 25, best.h + Math.PI); run(u, 3, { ...noInput(), f: 1 }); expect(u.v).toBeLessThan(d.v); });
});
describe('sun', () => { it('is high at summer noon, low at sunset and below the horizon at midnight', () => { expect(sunDirection(41, 29, 172, 13.1).y).toBeGreaterThan(0.94); expect(Math.abs(sunDirection(41, 29, 172, 20.6).y)).toBeLessThan(0.05); expect(sunDirection(41, 29, 172, 0.5).y).toBeLessThan(-0.3); const e = sunDirection(41, 29, 172, 20.4); expect(e.x).toBeLessThan(0); }); });
describe('building meshes', () => {
  it('are finite and match every footprint', () => { for (const id of ['5_4', '4_5', '0_0']) for (const b of W.chunks[id].b) { const m = new MeshBuilder(); addBuilding(m, b, 0, 0, true); const a = m.arrays(); expect(a.idx.length).toBeGreaterThan(11); expect(a.pos.every(Number.isFinite)).toBe(true); expect(Math.max(...a.idx)).toBeLessThan(a.pos.length / 3); } });
  it('triangulates courtyards to the right area', () => { const sq: P2[] = [[0, 0], [10, 0], [10, 10], [0, 10]], h: P2[] = [[3, 3], [3, 7], [7, 7], [7, 3]], { pts, tri } = triangulate([sq, h]); let A = 0; for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [pts[tri[i]], pts[tri[i + 1]], pts[tri[i + 2]]]; A += ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; } expect(A).toBeCloseTo(84, 5); });
});
