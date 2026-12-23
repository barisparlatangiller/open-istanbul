/**
 * Walking network for "how far can I get" questions. Pure maths, no graphics.
 * Speeds follow Tobler's hiking function (1993) on the terrain model; stairs use a fixed assumed speed.
 */
import type { P2, Road } from '../core/types';
export interface Edge { a: number; b: number; len: number; slope: number; steps: boolean; w: number; r: number }
export interface Graph { nodes: P2[]; edges: Edge[]; adj: number[][]; main: Uint8Array }
export interface Rules { access: 'all' | 'nosteps' | 'gentle'; pace: number; minWidth: number }
export const STEP_SPEED = 0.5, GENTLE = 0.08;
export const tobler = (slope: number) => (6 * Math.exp(-3.5 * Math.abs(slope + 0.05))) / 3.6;
export function buildGraph(roads: Road[], z: (x: number, y: number) => number, seg = 20): Graph {
  const id = new Map<string, number>(), nodes: P2[] = [], zs: number[] = [], edges: Edge[] = [], node = (x: number, y: number) => { const k = `${Math.round(x * 2)},${Math.round(y * 2)}`; let i = id.get(k); if (i === undefined) { i = nodes.length; id.set(k, i); nodes.push([x, y]); zs.push(z(x, y)); } return i; };
  roads.forEach((r, ri) => { for (let i = 0; i + 1 < r.p.length; i++) { const [x0, y0] = r.p[i], [x1, y1] = r.p[i + 1], L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(L / seg)); let a = node(x0, y0); for (let k = 1; k <= n; k++) { const b = node(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n); if (b === a) continue; edges.push({ a, b, len: L / n, slope: (zs[b] - zs[a]) / (L / n), steps: r.c === 'steps', w: r.w, r: ri }); a = b; } } });
  const adj: number[][] = nodes.map(() => []); edges.forEach((e, i) => { adj[e.a].push(i); adj[e.b].push(i); });
  const seen = new Int32Array(nodes.length).fill(-1), size: number[] = []; for (let s = 0; s < nodes.length; s++) { if (seen[s] >= 0) continue; const c = size.length, st = [s]; seen[s] = c; let n = 0; while (st.length) { const q = st.pop()!; n++; for (const i of adj[q]) { const o = edges[i].a === q ? edges[i].b : edges[i].a; if (seen[o] < 0) { seen[o] = c; st.push(o); } } } size.push(n); }
  const big = size.indexOf(Math.max(...size)); return { nodes, edges, adj, main: Uint8Array.from(seen, (c) => (c === big ? 1 : 0)) };
}
export const open = (e: Edge, r: Rules) => e.w >= r.minWidth && !(e.steps && r.access !== 'all') && !(r.access === 'gentle' && Math.abs(e.slope) > GENTLE);
export function nearestNode(g: Graph, x: number, y: number, r?: Rules): number { let b = -1, d = 1e18; g.nodes.forEach((p, i) => { if (!g.main[i]) return; const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < d && (!r || g.adj[i].some((k) => open(g.edges[k], r)))) { d = q; b = i; } }); return b; }
/** Dijkstra with a binary heap. Seconds from the start to every node; Infinity where it cannot be reached. */
export function times(g: Graph, start: number, r: Rules): Float64Array {
  const t = new Float64Array(g.nodes.length).fill(Infinity), h: [number, number][] = []; const push = (v: [number, number]) => { let i = h.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const pop = () => { const o = h[0], l = h.pop()!; if (h.length) { h[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[i][0] <= h[c][0]) break; [h[c], h[i]] = [h[i], h[c]]; i = c; } } return o; };
  if (start < 0) return t; t[start] = 0; push([0, start]);
  while (h.length) { const [d, n] = pop(); if (d > t[n]) continue; for (const i of g.adj[n]) { const e = g.edges[i]; if (!open(e, r)) continue; const f = e.a === n, o = f ? e.b : e.a, v = (e.steps ? STEP_SPEED : tobler(f ? e.slope : -e.slope)) * r.pace, q = d + e.len / v; if (q < t[o]) { t[o] = q; push([q, o]); } } }
  return t;
}
/** Kilometres of street inside each time limit, plus the share that cannot be reached at all. */
export function reach(g: Graph, t: Float64Array, limits: number[], r: Rules) { const km = limits.map(() => 0); let all = 0, cut = 0, shut = 0; for (const e of g.edges) { if (!g.main[e.a]) continue; all += e.len; if (!open(e, r)) { shut += e.len; continue; } const w = Math.max(t[e.a], t[e.b]); if (!Number.isFinite(w)) cut += e.len; limits.forEach((l, i) => { if (w <= l) km[i] += e.len; }); } return { km: km.map((v) => v / 1000), all: all / 1000, cut: cut / 1000, shut: shut / 1000 }; }
