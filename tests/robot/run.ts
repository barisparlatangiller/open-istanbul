/**
 * Robot cyclist. Rides the real road graph with the same physics as the game, headless, and reports where it gets stuck,
 * hits walls, leaves the ground or cannot pass. Usage: npm run test:robot [-- routes]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { loadWorld } from '../helpers';
import { Bicycle, noInput } from '../../src/player/controllers';
import { Geo, wrap } from '../../src/core/geo';
import { inside } from '../../src/physics/world';
import { parkedAlong } from '../../src/vehicles/parked';
import type { P2 } from '../../src/core/types';
const { m, w, roads, chunks } = loadWorld(); let parked = 0; for (const r of roads) for (const c of parkedAlong(r, w)) { w.addBox(c.x, c.y, c.h, 2.05, 0.88, w.h.at(c.x, c.y) + 1.5); parked++; }
const geo = new Geo(m.origin), N = Number(process.argv[2]) || 120; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const inBuilding = (x: number, y: number) => { const g = m.grid, cx = Math.floor((x - g.minX) / g.chunk), cy = Math.floor((y - g.minY) / g.chunk); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = chunks[`${cx + i}_${cy + j}`]; if (!c) continue; const px = x - g.minX - (cx + i) * g.chunk, py = y - g.minY - (cy + j) * g.chunk; for (const b of c.b) if (Math.abs(b.p[0][0][0] - px) < 90 && Math.abs(b.p[0][0][1] - py) < 90 && inside(b.p[0], px, py)) return b; } return null; };
// graph: road vertices merged on a 0.5 m grid
const id = new Map<string, number>(), P: P2[] = [], adj: { to: number; d: number; e: number }[][] = [], edges: { a: number; b: number; w: number; c: string; n: string | null; ok?: boolean }[] = [];
const node = (p: P2) => { const k = `${Math.round(p[0] * 2)}_${Math.round(p[1] * 2)}`; let i = id.get(k); if (i === undefined) { i = P.length; id.set(k, i); P.push(p); adj.push([]); } return i; };
let blocked = 0, blockedLen = 0, total = 0; const blockedAt: { lon: number; lat: number; road: string | null; type: string }[] = [];
for (const r of roads) for (let i = 0; i + 1 < r.p.length; i++) {
  const a = node(r.p[i]), b = node(r.p[i + 1]); if (a === b) continue; const d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); total += d; let ok = true, hx = 0, hy = 0;
  for (let q = 0; q <= Math.ceil(d) && ok; q++) { const t = Math.min(d, q); const x = P[a][0] + ((P[b][0] - P[a][0]) * t) / d, y = P[a][1] + ((P[b][1] - P[a][1]) * t) / d; if (w.layer(3, x, y) > -0.3 || inBuilding(x, y)) { ok = false; hx = x; hy = y; } }
  if (!ok) { blocked++; blockedLen += d; const [lon, lat] = geo.toLonLat(hx, hy); blockedAt.push({ lon: +lon.toFixed(6), lat: +lat.toFixed(6), road: r.n, type: r.c }); continue; } if (r.c === 'steps') continue; const edge = (p: P2) => p[0] < m.grid.minX + 5 || p[1] < m.grid.minY + 5 || p[0] > m.grid.minX + m.grid.nx * m.grid.chunk - 5 || p[1] > m.grid.minY + m.grid.ny * m.grid.chunk - 5; if (edge(P[a]) || edge(P[b])) continue;
  const e = edges.length; edges.push({ a, b, w: r.w, c: r.c, n: r.n }); adj[a].push({ to: b, d, e }); adj[b].push({ to: a, d, e });
}
// largest connected part
const comp = new Int32Array(P.length).fill(-1); let bestC = 0, bestN = 0, cn = 0; for (let i = 0; i < P.length; i++) if (comp[i] < 0 && adj[i].length) { const q = [i]; comp[i] = cn; let n = 0; while (q.length) { const u = q.pop()!; n++; for (const v of adj[u]) if (comp[v.to] < 0) { comp[v.to] = cn; q.push(v.to); } } if (n > bestN) { bestN = n; bestC = cn; } cn++; }
const main = [...P.keys()].filter((i) => comp[i] === bestC);
function route(s: number, g: number): { p: number[]; e: number[] } | null { const D = new Map([[s, 0]]), from = new Map<number, [number, number]>(), open: [number, number][] = [[0, s]]; while (open.length) { let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i; const [, u] = open.splice(k, 1)[0]; if (u === g) { const p = [g], e: number[] = []; let c = g; while (c !== s) { const [q, x] = from.get(c)!; p.push(q); e.push(x); c = q; } return { p: p.reverse(), e: e.reverse() }; } for (const v of adj[u]) { const nd = D.get(u)! + v.d; if (nd < (D.get(v.to) ?? 1e9)) { D.set(v.to, nd); from.set(v.to, [u, v.e]); open.push([nd + Math.hypot(P[v.to][0] - P[g][0], P[v.to][1] - P[g][1]), v.to]); } } } return null; }
const bike = new Bicycle(w), visited = new Set<number>(), problems: { kind: string; lon: number; lat: number; road: string | null }[] = []; let dist = 0, okR = 0, bad = 0, hits = 0, under = 0, inB = 0, simT = 0, maxV = 0; const t0 = performance.now(), dt = 1 / 120;
for (let k = 0; k < N; k++) {
  const near = (x: number, y: number) => main.reduce((a, b) => (Math.hypot(P[a][0] - x, P[a][1] - y) < Math.hypot(P[b][0] - x, P[b][1] - y) ? a : b)); const g = m.grid, s = near(g.minX + rnd() * g.nx * g.chunk, g.minY + rnd() * g.ny * g.chunk), e = main[Math.floor(rnd() * main.length)], r = route(s, e); if (!r || r.p.length < 3) continue;
  const path = r.p.map((i) => P[i]); bike.place(path[0][0], path[0][1], Math.atan2(path[1][1] - path[0][1], path[1][0] - path[0][0])); let i = 1, still = 0, rec = 0, fail = '', back = 0; const D0 = bike.dist;
  for (let t = 0; t < 1500; t += dt) {
    simT += dt; const b = bike.body; while (i < path.length && Math.hypot(path[i][0] - b.x, path[i][1] - b.y) < 1.3 + Math.abs(bike.v) * 0.22) { visited.add(r.e[i - 1]); i++; } if (i >= path.length) break;
    const a = wrap(Math.atan2(path[i][1] - b.y, path[i][0] - b.x) - bike.heading), inp = noInput(), next = i + 1 < path.length ? Math.abs(wrap(Math.atan2(path[i + 1][1] - path[i][1], path[i + 1][0] - path[i][0]) - Math.atan2(path[i][1] - b.y, path[i][0] - b.x))) : 1.5, lim = Math.min(Math.abs(a) > 0.7 ? 1.3 : 6, 1.6 + Math.hypot(path[i][0] - b.x, path[i][1] - b.y) * 0.45 + (1.6 - Math.min(1.6, next)) * 2.6);
    if (back > 0) { back -= dt; inp.f = -1; inp.s = Math.sign(a) * 0.9; } else { inp.s = -Math.max(-1, Math.min(1, a * 2.4)); inp.f = bike.v < lim ? 1 : bike.v > lim + 0.8 ? -1 : 0; if (bike.v < 0.2 && inp.f < 0) inp.f = 1; inp.fast = w.surface(b.x, b.y, b.deck) === 'steps'; }
    bike.update(dt, inp); maxV = Math.max(maxV, bike.v); if (bike.crash > 1) hits++; still = Math.abs(bike.v) < 0.25 ? still + dt : 0; if (still > 1.6 && back <= 0) { if (rec++ > 5) { fail = 'stuck'; break; } back = 1.5; still = 0; }
    if (!Number.isFinite(b.x + b.z) || b.z < w.h.at(b.x, b.y) - 0.3) { under++; fail = 'under-ground'; break; }
    if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) { if (inBuilding(b.x, b.y)) { inB++; fail = 'inside-building'; break; } if (!b.deck && w.isWater(b.x, b.y)) { fail = 'in-water'; break; } }
  }
  if (!fail && i < path.length) fail = 'timeout'; dist += bike.dist - D0; if (fail) { bad++; const [lon, lat] = geo.toLonLat(bike.body.x, bike.body.y); problems.push({ kind: fail, lon: +lon.toFixed(6), lat: +lat.toFixed(6), road: w.nearestRoad(bike.body.x, bike.body.y, true)?.r.n ?? null }); } else okR++;
}
const seenLen = [...visited].reduce((a, e) => a + Math.hypot(P[edges[e].a][0] - P[edges[e].b][0], P[edges[e].a][1] - P[edges[e].b][1]), 0), wall = (performance.now() - t0) / 1000;
const rep = { date: new Date().toISOString().slice(0, 10), parkedCars: parked, routes: okR + bad, passed: okR, failed: bad, distanceKm: +(dist / 1000).toFixed(1), simulatedMinutes: +(simT / 60).toFixed(0), roadsVisitedPercent: +((100 * seenLen) / total).toFixed(1), hardWallHits: hits, underGround: under, insideBuilding: inB, topSpeedKmh: +(maxV * 3.6).toFixed(1), physicsStepMicroseconds: +((wall * 1e6) / (simT / dt)).toFixed(1), memoryMB: Math.round(process.memoryUsage().heapUsed / 1e6), networkKm: +(total / 1000).toFixed(1), blockedSegments: blocked, blockedPercent: +((100 * blockedLen) / total).toFixed(1), problems, blockedAt: blockedAt.slice(0, 60) };
mkdirSync('docs/reports', { recursive: true }); writeFileSync('docs/reports/robot-cyclist.json', JSON.stringify(rep, null, 1)); console.log(JSON.stringify({ ...rep, blockedAt: undefined }, null, 1)); if (under || inB || bad / (okR + bad) > 0.05) process.exitCode = 1;
