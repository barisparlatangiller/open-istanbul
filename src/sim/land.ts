/** Raster analyses on terrain plus buildings: sunshine, rainwater paths, land below a water level. Pure maths, no graphics. */
import type { ChunkData, Manifest, P2 } from '../core/types';
import { sunVector } from './sun';
export interface Raster { nx: number; ny: number; step: number; x0: number; y0: number; ground: Float32Array; top: Float32Array; wet: Uint8Array }
export function rasterise(m: Manifest, chunks: Record<string, ChunkData>, ground: (x: number, y: number) => number, water: (x: number, y: number) => boolean, step: number): Raster {
  const g = m.grid, nx = Math.round((g.nx * g.chunk) / step), ny = Math.round((g.ny * g.chunk) / step), G = new Float32Array(nx * ny), T = new Float32Array(nx * ny), W = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = g.minX + (i + 0.5) * step, y = g.minY + (j + 0.5) * step, k = j * nx + i; G[k] = T[k] = ground(x, y); W[k] = water(x, y) ? 1 : 0; }
  for (const [id, c] of Object.entries(chunks)) { const [cx, cy] = id.split('_').map(Number), ox = cx * g.chunk, oy = cy * g.chunk; for (const b of c.b) {
    const r = b.p[0], z = b.b + b.h, ys = r.map((p) => p[1] + oy), j0 = Math.max(0, Math.floor(Math.min(...ys) / step)), j1 = Math.min(ny - 1, Math.floor(Math.max(...ys) / step));
    for (let j = j0; j <= j1; j++) { const y = (j + 0.5) * step, xs: number[] = []; for (const q of b.p) for (let a = 0, e = q.length - 1; a < q.length; e = a++) { const A = q[a], B = q[e], ay = A[1] + oy, by = B[1] + oy; if (ay > y !== by > y) xs.push(A[0] + ox + ((B[0] - A[0]) * (y - ay)) / (by - ay)); } xs.sort((p, q) => p - q); for (let s = 0; s + 1 < xs.length; s += 2) for (let i = Math.max(0, Math.ceil(xs[s] / step - 0.5)); i <= Math.min(nx - 1, Math.floor(xs[s + 1] / step - 0.5)); i++) { const k = j * nx + i; T[k] = Math.max(T[k], z); } } } }
  return { nx, ny, step, x0: g.minX, y0: g.minY, ground: G, top: T, wet: W };
}
/** Hours of direct sun on every cell (streets and roofs) for one clear day. Shadow height is swept away from the sun, row by row. */
export function sunHours(r: Raster, lat: number, lon: number, day: number, dt = 0.5): Float32Array {
  const { nx, ny, top: H } = r, out = new Float32Array(nx * ny), S = new Float32Array(nx * ny);
  for (let h = 3 + dt / 2; h < 22; h += dt) {
    const [e, u, n] = sunVector(lat, lon, day, h); if (u < 0.02) continue; const alongX = Math.abs(e) > Math.abs(n), M = alongX ? Math.abs(e) : Math.abs(n), side = (alongX ? n : e) / M, dir = Math.sign(alongX ? e : n), drop = (u / M) * r.step, A = alongX ? nx : ny, B = alongX ? ny : nx, id = (a: number, b: number) => (alongX ? b * nx + a : a * nx + b);
    for (let s = 0; s < A; s++) { const a = dir > 0 ? A - 1 - s : s, p = a + dir; for (let b = 0; b < B; b++) { const k = id(a, b); let v = -1e9; if (s) { const f = b + side, b0 = Math.floor(f), t = f - b0, q = (c: number) => { if (c < 0 || c >= B) return -1e9; const o = id(p, c); return Math.max(S[o], H[o]); }; const v0 = q(b0), v1 = q(b0 + 1); v = (v0 < -1e8 || v1 < -1e8 ? Math.max(v0, v1) : v0 * (1 - t) + v1 * t) - drop; } S[k] = v; if (H[k] >= v - 0.05) out[k] += dt; } }
  }
  return out;
}
/** Where rain would run if nothing soaked in and no drain worked: fill hollows, then pass each cell's area to its lowest neighbour (D8). Buildings are walls. */
export function runoff(r: Raster): { area: Float32Array; to: Int32Array } {
  const { nx, ny, top: H, wet } = r, N = nx * ny, z = Float64Array.from(H), to = new Int32Array(N).fill(-1), done = new Uint8Array(N), order: number[] = [], h: number[] = [], less = (a: number, b: number) => z[a] < z[b];
  const push = (v: number) => { let i = h.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (!less(h[i], h[p])) break; [h[i], h[p]] = [h[p], h[i]]; i = p; } }, pop = () => { const o = h[0], l = h.pop()!; if (h.length) { h[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && less(h[c + 1], h[c])) c++; if (!less(h[c], h[i])) break; [h[i], h[c]] = [h[c], h[i]]; i = c; } } return o; };
  for (let k = 0; k < N; k++) { const i = k % nx, j = (k / nx) | 0; if (wet[k] || !i || !j || i === nx - 1 || j === ny - 1) { done[k] = 1; push(k); } }
  while (h.length) { const k = pop(), i = k % nx, j = (k / nx) | 0; order.push(k); if (order.length === N) break; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = i + a, y = j + b; if ((!a && !b) || x < 0 || y < 0 || x >= nx || y >= ny) continue; const o = y * nx + x; if (done[o]) continue; done[o] = 1; z[o] = Math.max(z[o], z[k] + 1e-5 * Math.hypot(a, b)); push(o); } }
  for (let k = 0; k < N; k++) { const i = k % nx, j = (k / nx) | 0; if (wet[k]) continue; let best = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = i + a, y = j + b; if ((!a && !b) || x < 0 || y < 0 || x >= nx || y >= ny) continue; const o = y * nx + x, s = (z[k] - z[o]) / Math.hypot(a, b); if (s > best) { best = s; to[k] = o; } } }
  const area = new Float32Array(N).fill(r.step * r.step); for (let q = order.length - 1; q >= 0; q--) { const k = order[q]; if (to[k] >= 0) area[to[k]] += area[k]; } return { area, to };
}
/** Path of one drop from a point to the sea. */
export function drop(r: Raster, to: Int32Array, x: number, y: number): P2[] { let k = Math.floor((y - r.y0) / r.step) * r.nx + Math.floor((x - r.x0) / r.step); const p: P2[] = []; for (let n = 0; k >= 0 && n < 5000; n++) { p.push([r.x0 + ((k % r.nx) + 0.5) * r.step, r.y0 + (Math.floor(k / r.nx) + 0.5) * r.step]); if (r.wet[k]) break; k = to[k]; } return p; }
/** Land joined to the sea and lower than a level. The terrain comes from 30 m data, so this is a picture, not a flood map. */
export function below(r: Raster, level: number): Uint8Array { const { nx, ny, ground: G, wet } = r, o = new Uint8Array(nx * ny), st: number[] = []; for (let k = 0; k < o.length; k++) if (wet[k]) { o[k] = 2; st.push(k); } while (st.length) { const k = st.pop()!, i = k % nx, j = (k / nx) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= nx || y >= ny) continue; const q = y * nx + x; if (!o[q] && G[q] < level) { o[q] = 1; st.push(q); } } } return o; }
