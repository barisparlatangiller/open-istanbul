import { describe, expect, it } from 'vitest';
import type { Day } from '../../src/tour/tour';
import { buildGraph, nearestNode, route, times } from '../../src/sim/network';
import { below, drop, rasterise, runoff, sunHours, type Raster } from '../../src/sim/land';
import { sunVector } from '../../src/sim/sun';
import { json, loadWorld } from '../helpers';
const flat = (n: number, f: (i: number, j: number) => number): Raster => { const top = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) top[j * n + i] = f(i, j); return { nx: n, ny: n, step: 2, x0: 0, y0: 0, ground: new Float32Array(n * n), top, wet: new Uint8Array(n * n) }; };
describe('sun', () => {
  it('open ground gets the astronomical day length of Istanbul within half an hour', () => { const r = flat(30, () => 0); expect(Math.abs(sunHours(r, 41.03, 28.97, 172)[450] - 15.1)).toBeLessThan(0.6); expect(Math.abs(sunHours(r, 41.03, 28.97, 355)[450] - 9.25)).toBeLessThan(0.6); });
  it('a wall shades its north side, not its south side, for the length geometry demands', () => { const r = flat(60, (_, j) => (j === 30 ? 10 : 0)), s = sunHours(r, 41.03, 28.97, 80), mid = 30; expect(s[33 * 60 + mid]).toBeLessThan(s[27 * 60 + mid] - 3); const [, u, n] = sunVector(41.03, 28.97, 80, 13.07); expect((10 * Math.abs(n)) / u).toBeCloseTo(10 * Math.tan((41.03 * Math.PI) / 180), 0); });
});
describe('water', () => {
  it('rain on a slope reaches the sea and no area is lost', () => { const r = flat(40, (i, j) => i * 0.5 + Math.sin(j) * 0.1); for (let j = 0; j < 40; j++) r.wet[j * 40] = 1; const f = runoff(r); let sum = 0; for (let j = 0; j < 40; j++) sum += f.area[j * 40]; for (let k = 0; k < 1600; k++) if (f.to[k] < 0 && !r.wet[k]) sum += f.area[k]; expect(sum).toBeCloseTo(1600 * 4, -1); expect(drop(r, f.to, 60, 40).length).toBeGreaterThan(20); });
  it('a hollow behind a dyke stays dry', () => { const r = flat(20, () => 0); r.ground.fill(1); for (let j = 0; j < 20; j++) { r.wet[j * 20] = 1; r.ground[j * 20 + 5] = 9; } const b = below(r, 2); expect(b[10 * 20 + 3]).toBe(1); expect(b[10 * 20 + 9]).toBe(0); });
});
describe('30 days', () => {
  const D = json<(Day & { hook: string })[]>('days.json'), { m, h, w, roads, chunks } = loadWorld();
  it('30 complete entries, none about earthquakes', () => { expect(D.map((d) => d.id)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1)); for (const d of D) { for (const t of [...d.en, ...d.tr]) expect(t.length).toBeGreaterThan(5); expect(d.hook.endsWith('?')).toBe(true); expect(JSON.stringify(d)).not.toMatch(/earthquake|deprem|seismic/i); if (['sun', 'roofs', 'flow', 'water', 'cut', 'net', 'gentle', 'slope', 'uncertain'].includes(d.layer ?? '')) expect(d.note).toBeTruthy(); } });
  it('the numbers in the texts match the data', () => {
    const z = (x: number, y: number) => { const t = h.at(x, y); return t < 1.2 ? w.ground(x, y, 60).z : t; }, g = buildGraph([...roads, ...json<any[]>('links.json')], z), L = g.edges.filter((e) => g.main[e.a]).reduce((s, e) => s + e.len, 0); expect(Math.round(L / 1000)).toBe(87); expect(roads.filter((r) => r.c === 'steps').length).toBe(108); const n = nearestNode(g, 0, 0), t = times(g, n, { access: 'all', pace: 1, minWidth: 0 }); let km = 0; for (const e of g.edges) if (Math.max(t[e.a], t[e.b]) <= 900) km += e.len; expect(Math.round(km / 1000)).toBe(63); expect(route(g, nearestNode(g, 85, -375), n, (e) => e.len).length).toBeGreaterThan(10);
    const r = rasterise(m, chunks, (x, y) => h.at(x, y), (x, y) => w.isWater(x, y), 2), ha = (l: number) => below(r, l).reduce((s, v) => s + (v === 1 ? 4 : 0), 0) / 1e4; expect(ha(2)).toBeCloseTo(20.5, 0); expect(ha(3) - ha(2)).toBeCloseTo(11, 0); expect(drop(r, runoff(r).to, 0, -18).length * 2.2).toBeGreaterThan(650);
  }, 30000);
});
