import type { Building, P2 } from '../core/types';
import { L } from './layers';
/** Growable vertex buffer. Output is Three.js space: x, up, -north. */
export class MeshBuilder {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; lay: number[] = []; sh: number[] = []; idx: number[] = [];
  tint: [number, number, number] = [1, 1, 1]; seed = 0; bid = 0; /** base and height of the current building, for swaying */ zb = 0; zh = 0;
  get n() { return this.lay.length / 4; }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, layer: number, ao = 1) {
    this.pos.push(x, z, -y); this.nor.push(nx, nz, -ny); this.uv.push(u, w); this.col.push(this.tint[0], this.tint[1], this.tint[2]); this.lay.push(layer, this.seed, ao, this.bid); this.sh.push(this.zh ? Math.max(0, Math.min(1.6, (z - this.zb) / this.zh)) : 0); return this.n - 1;
  }
  /** Vertical wall from a to b (outside on the right of a->b for counter-clockwise rings). */
  wall(a: P2, b: P2, z0: number, z1: number, u0: number, u1: number, v0: number, v1: number, layer: number, ao0 = 1, ao1 = 1) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-3 || z1 - z0 < 1e-3) return; const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
    const i = this.v(a[0], a[1], z0, nx, ny, 0, u0, v0, layer, ao0); this.v(b[0], b[1], z0, nx, ny, 0, u1, v0, layer, ao0); this.v(b[0], b[1], z1, nx, ny, 0, u1, v1, layer, ao1); this.v(a[0], a[1], z1, nx, ny, 0, u0, v1, layer, ao1);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  quad(p: [number, number, number][], n: [number, number, number], layer: number, s = 0.5) {
    const i = this.n; p.forEach(([x, y, z], k) => this.v(x, y, z, n[0], n[1], n[2], (k === 1 || k === 2 ? Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]) : 0) * s, (k > 1 ? Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1], p[2][2] - p[1][2]) : 0) * s, layer)); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Oriented box: centre, half-length along d, half-depth across, z range. */
  box(c: P2, d: P2, hl: number, hw: number, z0: number, z1: number, layer: number, s = 0.5) {
    const n: P2 = [d[1], -d[0]], q = (a: number, b: number): P2 => [c[0] + d[0] * a + n[0] * b, c[1] + d[1] * a + n[1] * b]; const r = [q(-hl, hw), q(hl, hw), q(hl, -hw), q(-hl, -hw)];
    for (let i = 0; i < 4; i++) { const a = r[i], b = r[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.wall(a, b, z0, z1, 0, l * s, 0, (z1 - z0) * s, layer); }
    this.quad(r.map((p) => [p[0], p[1], z1]) as any, [0, 0, 1], layer, s); this.quad([r[3], r[2], r[1], r[0]].map((p) => [p[0], p[1], z0]) as any, [0, 0, -1], layer, s);
  }
  /** Surface of revolution from a list of [radius, z]. */
  lathe(c: P2, prof: P2[], seg: number, layer: number, us = 0.4, vs = 0.4) {
    let vv = 0; for (let k = 0; k + 1 < prof.length; k++) {
      const [r0, z0] = prof[k], [r1, z1] = prof[k + 1], sl = Math.hypot(r1 - r0, z1 - z0); if (sl < 1e-4) continue; const nr = (z1 - z0) / sl, nz = (r0 - r1) / sl, i = this.n, U = Math.max(1, Math.round(Math.PI * 2 * Math.max(r0, r1) * us));
      for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); this.v(c[0] + ca * r0, c[1] + sa * r0, z0, ca * nr, sa * nr, nz, (s / seg) * U, vv, layer); this.v(c[0] + ca * r1, c[1] + sa * r1, z1, ca * nr, sa * nr, nz, (s / seg) * U, vv + sl * vs, layer); }
      for (let s = 0; s < seg; s++) { const j = i + s * 2; this.idx.push(j, j + 2, j + 3, j, j + 3, j + 1); } vv += sl * vs;
    }
  }
  arrays() {
    return { pos: new Float32Array(this.pos), nor: Int8Array.from(this.nor, (v) => Math.round(v * 127)), uv: new Float32Array(this.uv), col: Uint8Array.from(this.col, (v) => Math.round(Math.min(1, v) * 255)), lay: new Float32Array(this.lay), sh: Uint8Array.from(this.sh, (v) => Math.round(v * 150)), idx: new Uint32Array(this.idx) };
  }
}
export type MeshArrays = ReturnType<MeshBuilder['arrays']>;

const area = (p: P2[]) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; };
/** Ear clipping with holes bridged in; footprints are small so O(n²) is fine. */
export function triangulate(rings: P2[][]): { pts: P2[]; tri: number[] } {
  let poly = rings[0].slice();
  for (const h of rings.slice(1)) { let bi = 0, bj = 0, bd = Infinity; h.forEach((q, j) => poly.forEach((p, i) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < bd) { bd = d; bi = i; bj = j; } })); poly = [...poly.slice(0, bi + 1), ...h.slice(bj), ...h.slice(0, bj + 1), ...poly.slice(bi)]; }
  const ix = poly.map((_, i) => i), tri: number[] = []; let guard = poly.length * poly.length + 10;
  const cr = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  while (ix.length > 3 && guard-- > 0) {
    let cut = false;
    for (let k = 0; k < ix.length; k++) {
      const ia = ix[(k + ix.length - 1) % ix.length], ib = ix[k], ic = ix[(k + 1) % ix.length], a = poly[ia], b = poly[ib], c = poly[ic]; if (cr(a, b, c) <= 1e-9) { if (Math.abs(cr(a, b, c)) <= 1e-9) { ix.splice(k, 1); cut = true; break; } continue; }
      if (ix.some((q) => q !== ia && q !== ib && q !== ic && poly[q] !== a && poly[q] !== b && poly[q] !== c && cr(a, b, poly[q]) > 1e-9 && cr(b, c, poly[q]) > 1e-9 && cr(c, a, poly[q]) > 1e-9)) continue;
      tri.push(ia, ib, ic); ix.splice(k, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (ix.length === 3) tri.push(ix[0], ix[1], ix[2]); return { pts: poly, tri };
}
function clip(p: P2[], f: (q: P2) => number): P2[] {
  const o: P2[] = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], da = f(a), db = f(b); if (da >= 0) o.push(a); if (da >= 0 !== db >= 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o;
}
function hull(p: P2[]): P2[] {
  const s = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), c = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h: P2[] = [];
  for (const q of s) { while (h.length > 1 && c(h[h.length - 2], h[h.length - 1], q) <= 0.02) h.pop(); h.push(q); } const t = h.length + 1; for (const q of s.reverse()) { while (h.length >= t && c(h[h.length - 2], h[h.length - 1], q) <= 0.02) h.pop(); h.push(q); } h.pop(); return h;
}
/** Hipped roof for a (nearly) convex footprint: each edge owns the area closest to it. Returns ridge height or 0 when unsuitable. */
function hipRoof(m: MeshBuilder, ring: P2[], z: number, slope: number, layer = L.tile): number {
  const A = Math.abs(area(ring)), h = hull(ring); if (h.length < 3 || h.length > 12 || Math.abs(area(h)) > A * 1.1) return 0;
  const ed = h.map((a, i) => { const b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as P2, n: [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as P2 }; });
  const ov = 0.35, D = (e: (typeof ed)[0], q: P2) => (q[0] - e.a[0]) * e.n[0] + (q[1] - e.a[1]) * e.n[1] + ov; let top = 0; const big = 1e3, [cx, cy] = h[0];
  ed.forEach((e, i) => {
    let p: P2[] = [[cx - big, cy - big], [cx + big, cy - big], [cx + big, cy + big], [cx - big, cy + big]]; p = clip(p, (q) => D(e, q)); ed.forEach((o, j) => { if (j !== i) { p = clip(p, (q) => D(o, q)); p = clip(p, (q) => D(o, q) - D(e, q)); } }); if (p.length < 3) return;
    const k = 1 / Math.hypot(1, slope), i0 = m.n; for (const q of p) { const d = D(e, q), u = (q[0] - e.a[0]) * e.d[0] + (q[1] - e.a[1]) * e.d[1]; top = Math.max(top, d * slope); m.v(q[0], q[1], z + d * slope, -e.n[0] * slope * k, -e.n[1] * slope * k, k, u * 0.5, (d / k) * 0.5, layer); }
    for (let t = 1; t + 1 < p.length; t++) m.idx.push(i0, i0 + t, i0 + t + 1);
    // eave underside edge
    const low = p.filter((q) => D(e, q) < 1e-3); if (low.length === 2) { const [a, b] = (low[1][0] - low[0][0]) * e.d[0] + (low[1][1] - low[0][1]) * e.d[1] > 0 ? low : [low[1], low[0]]; m.wall(a, b, z - 0.14, z + 0.01, 0, 3, 0, 0.1, L.wood); }
  });
  return top;
}
const PAL: [number, number, number][] = [[0.93, 0.87, 0.76], [0.88, 0.78, 0.63], [0.95, 0.92, 0.86], [0.83, 0.68, 0.55], [0.79, 0.77, 0.72], [0.9, 0.74, 0.6], [0.74, 0.62, 0.52], [0.86, 0.83, 0.74], [0.76, 0.5, 0.42], [0.72, 0.76, 0.76], [0.94, 0.84, 0.62], [0.66, 0.55, 0.47]];
const hash = (s: number, k: number) => { const v = Math.sin(s * 12.9898 * 97 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

export function wallStyle(b: Building): number {
  const r = hash(b.s, 1); if (b.k === 'mosque') return L.mosque; if (b.k === 'church') return L.ashlar; if (b.k === 'public') return r < 0.6 ? L.neo : L.ashlar; if (b.k === 'hotel') return L.neo; if (b.k === 'industrial') return L.modern;
  if (b.f <= 3 && r < 0.14) return L.timber; return r < 0.3 ? L.plaster : r < 0.5 ? L.shutters : r < 0.68 ? L.neo : r < 0.82 ? L.ashlar : L.modern;
}
/** Builds one building. Everything beyond footprint, floors and height is procedural decoration. */
export function addBuilding(m: MeshBuilder, b: Building, ox: number, oy: number, detail: boolean, bid = 0) {
  const st = wallStyle(b), s = b.s, stone = st === L.ashlar || st === L.mosque; m.seed = s; m.bid = bid; const c0 = stone ? ([0.9, 0.87, 0.8] as [number, number, number]) : PAL[Math.floor(hash(s, 2) * PAL.length)], g = 0.9 + hash(s, 3) * 0.16, wallT = c0.map((v) => v * g) as [number, number, number];
  const rings = b.p.map((r) => r.map(([x, y]) => [x + ox, y + oy] as P2)), A = Math.abs(area(rings[0])), z0 = b.b, top = z0 + b.h, small = b.h < 4.6, mos = b.k === 'mosque', gf = small ? b.h : mos ? 0 : Math.min(3.7, b.h * 0.6), fl = Math.max(1, b.f - 1);
  const pitched = !['public', 'industrial', 'shed'].includes(b.k) && A < 900 && hash(s, 4) < (b.f >= 7 ? 0.25 : 0.74), shopStreet = hash(s, 5) < 0.8;
  m.tint = wallT;
  rings.forEach((r, ri) => r.forEach((a, i) => {
    const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 0.05) return; const e = b.e[ri]?.[i] ?? 0, blind = (e & 1) === 1 || l < 1.7, bays = Math.max(1, Math.round(l / 2.7)), u0 = Math.floor(hash(s, 7 + i) * 2);
    const ga = b.z[ri][i], gb = b.z[ri][(i + 1) % r.length], hi = Math.max(ga, gb), lo = Math.min(ga, gb), street = (e & 2) === 2;
    if (blind) { m.wall(a, q, Math.min(lo, z0) - 0.6, top, 0, l / 5, 0, (b.h + 1) / 5, L.blank, 0.7, 1); return; }
    const ceil = z0 + gf; let f0 = Math.min(hi, lo + 1.1); // ground floor starts at the pavement of this very wall
    if (gf > 0 && !small) {
      let H = ceil - f0; if (H < 2.2) f0 = ceil; H = ceil - f0; const shop = street && shopStreet, lay = shop ? (stone || st === L.neo ? L.shopStone : L.shop) : L.door, n = Math.max(1, Math.round(l / 3.3)) / 2;
      const extra = H > 5 ? Math.max(1, Math.round((H - 3.6) / 3.2)) : 0, gh = extra ? Math.min(3.7, H - extra * 2.7) : H; if (H > 0) { m.wall(a, q, f0, f0 + gh, shop ? u0 / 2 : 0, (shop ? u0 / 2 : 0) + n, 0, 1, lay, 0.72, 1); if (extra) m.wall(a, q, f0 + gh, ceil, u0 / 2, (u0 + bays) / 2, 0, extra / 2, st, 0.95, 1); }
      if (lo - 0.6 < f0) m.wall(a, q, lo - 0.6, f0, 0, l / 1.9, 0, (f0 - lo + 0.6) / 1.9, st === L.modern ? L.blank : L.plinth, 0.6, 0.8);
      if (detail && shop && H > 2.4 && l > 3.2 && hash(s, 60 + i) < 0.45) { // canvas awning
        const d: P2 = [(q[0] - a[0]) / l, (q[1] - a[1]) / l], n2: P2 = [d[1], -d[0]], z1 = f0 + Math.min(gh, 3.7) * 0.8, w = Math.min(l - 0.5, 3.2 + hash(s, 61) * 5) / 2, c: P2 = [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2], o = 1.15, P = (t: number, k: number): P2 => [c[0] + d[0] * t + n2[0] * k, c[1] + d[1] * t + n2[1] * k], A1 = P(-w, 0.05), B1 = P(w, 0.05), C1 = P(w, o), D1 = P(-w, o); if (z1 - hi > 2) {
        m.tint = ([[0.5, 0.16, 0.13], [0.14, 0.3, 0.25], [0.86, 0.8, 0.68], [0.15, 0.22, 0.34], [0.6, 0.42, 0.2]] as [number, number, number][])[Math.floor(hash(s, 62 + i) * 5)]; m.quad([[...D1, z1 - 0.45], [...C1, z1 - 0.45], [...B1, z1], [...A1, z1]] as any, [n2[0] * 0.4, n2[1] * 0.4, 0.9], L.blank); m.quad([[...A1, z1 - 0.01], [...B1, z1 - 0.01], [...C1, z1 - 0.46], [...D1, z1 - 0.46]] as any, [0, 0, -1], L.blank); m.wall(D1, C1, z1 - 0.68, z1 - 0.45, 0, w, 0, 0.1, L.blank); m.tint = wallT; }
      }
    } else if (gf > 0) { m.wall(a, q, lo - 0.6, Math.max(f0, z0), 0, l / 1.9, 0, 0.6, L.plinth, 0.6, 0.8); m.wall(a, q, Math.max(f0, z0), top, 0, Math.max(1, Math.round(l / 3.3)) / 2, 0, 1, b.k === 'shed' ? L.blank : L.door, 0.72, 1); }
    else m.wall(a, q, lo - 0.6, z0, 0, l / 1.9, 0, (z0 - lo + 0.6) / 1.9, L.plinth, 0.6, 0.8);
    if (detail && !mos && b.h > 7 && l > 3) { // rain pipe and air-conditioning units
      const d: P2 = [(q[0] - a[0]) / l, (q[1] - a[1]) / l], n: P2 = [d[1], -d[0]]; m.tint = [0.45, 0.44, 0.42]; if (hash(s, 70 + i) < 0.6) { const p: P2 = [a[0] + d[0] * 0.18 + n[0] * 0.07, a[1] + d[1] * 0.18 + n[1] * 0.07]; m.box(p, d, 0.055, 0.055, ga - 0.2, top - 0.5, L.lead, 0.5); }
      const fh = (b.h - gf) / fl; if (b.k !== 'public' && b.k !== 'church') for (let k = 0; k < fl; k++) { if (hash(s, 80 + i * 7 + k) > 0.3) continue; const t = (Math.floor(hash(s, 90 + i + k) * bays) + 0.98) * (l / bays), z = z0 + gf + k * fh + 0.25; if (t > l - 0.5) continue; m.tint = [0.9, 0.9, 0.87]; m.box([a[0] + d[0] * t + n[0] * 0.2, a[1] + d[1] * t + n[1] * 0.2], d, 0.4, 0.17, z, z + 0.56, L.blank, 0.2); m.tint = [0.2, 0.2, 0.21]; m.box([a[0] + d[0] * (t - 0.08) + n[0] * 0.375, a[1] + d[1] * (t - 0.08) + n[1] * 0.375], d, 0.22, 0.01, z + 0.07, z + 0.49, L.flat, 0.2); }
      m.tint = wallT;
    }
    if (!small) m.wall(a, q, z0 + gf, top, u0 / 2, (u0 + bays) / 2, 0, (mos ? 2 : fl) / 2, st, 0.95, 1);
    if (detail && !small && l > 2) {
      const d: P2 = [(q[0] - a[0]) / l, (q[1] - a[1]) / l], n: P2 = [d[1], -d[0]], c: P2 = [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2], ledge = (z: number, h: number, o: number) => {
        const A2: P2 = [a[0] + n[0] * o - d[0] * o, a[1] + n[1] * o - d[1] * o], B2: P2 = [q[0] + n[0] * o + d[0] * o, q[1] + n[1] * o + d[1] * o]; m.wall(A2, B2, z, z + h, 0, l / 3, 0, 0.12, L.blank); m.quad([[a[0], a[1], z], [q[0], q[1], z], [B2[0], B2[1], z], [A2[0], A2[1], z]], [0, 0, -1], L.blank); m.quad([[A2[0], A2[1], z + h], [B2[0], B2[1], z + h], [q[0], q[1], z + h], [a[0], a[1], z + h]], [0, 0, 1], L.blank);
      };
      m.tint = wallT.map((v) => Math.min(1, v * 1.12)) as any;
      if (st !== L.modern && !mos) { ledge(top - 0.55, 0.22, 0.16); ledge(top - 0.33, 0.33, 0.34); ledge(z0 + gf - 0.12, 0.2, 0.14); if (st === L.neo && fl > 2) ledge(z0 + gf + (b.h - gf) / fl - 0.08, 0.14, 0.1); }
      m.tint = wallT;
      if (e & 2 && !mos && l > 5 && fl >= 2 && l < 40) {
        const r2 = hash(s, 20 + i), fh = (b.h - gf) / fl, bw = l / bays;
        if (r2 < 0.34 && st !== L.modern) { // cumba: projecting bay
          const nb = Math.min(bays, bays % 2 ? 1 : 2), hl = (nb * bw) / 2 + (nb === 1 ? 0.25 : 0), o = 0.85, zb = z0 + gf + 0.02, zt = z0 + gf + fh * Math.max(1, fl - (hash(s, 9) < 0.5 ? 1 : 0)) - 0.02, p = (t: number, k: number): P2 => [c[0] + d[0] * t + n[0] * k, c[1] + d[1] * t + n[1] * k], nf = Math.round((zt - zb) / fh);
          m.wall(p(-hl, 0), p(-hl, o), zb, zt, 0, 0.18, 0, nf / 2, L.blank); m.wall(p(-hl, o), p(hl, o), zb, zt, 0, nb / 2, 0, nf / 2, st); m.wall(p(hl, o), p(hl, 0), zb, zt, 0, 0.18, 0, nf / 2, L.blank); m.quad([[...p(-hl, 0), zb], [...p(hl, 0), zb], [...p(hl, o), zb], [...p(-hl, o), zb]] as any, [0, 0, -1], L.blank); m.quad([[...p(-hl, o), zt], [...p(hl, o), zt], [...p(hl, 0), zt], [...p(-hl, 0), zt]] as any, [0, 0, 1], L.blank);
        } else if (r2 < 0.75) for (let f = 0; f < fl; f++) for (let k = 0; k < bays; k++) { // iron balconies on some bays
          if (hash(s, 40 + (f > 0 ? 1 : 0) * 13 + k) > 0.4) continue; const t = -l / 2 + (k + 0.5) * bw, cc: P2 = [c[0] + d[0] * t + n[0] * 0.42, c[1] + d[1] * t + n[1] * 0.42], z = z0 + gf + f * fh + 0.02, hl = Math.min(0.95, bw * 0.42); m.tint = [0.8, 0.78, 0.74]; m.box(cc, d, hl, 0.42, z, z + 0.12, L.blank); m.tint = [1, 1, 1];
          const P = (u: number, w: number): P2 => [cc[0] + d[0] * u + n[0] * w, cc[1] + d[1] * u + n[1] * w], rr: P2[] = [P(-hl, -0.42), P(-hl, 0.4), P(hl, 0.4), P(hl, -0.42)]; for (let w = 0; w < 3; w++) m.wall(rr[w], rr[w + 1], z + 0.12, z + 1.05, 0, w === 1 ? 2 : 1, 0, 1, L.iron); m.tint = wallT;
        }
      }
    }
  }));
  m.tint = [0.92 + hash(s, 11) * 0.12, 0.86 + hash(s, 12) * 0.14, 0.84 + hash(s, 13) * 0.14]; let ridge = 0;
  if (pitched && b.p.length === 1 && !(mos && A > 170)) ridge = hipRoof(m, rings[0], top, 0.42);
  if (!ridge) {
    const { pts, tri } = triangulate(rings), par = small || mos ? 0.05 : 0.7, zr = top - par, i0 = m.n; const warm = hash(s, 14) < 0.35; m.tint = warm ? [0.82, 0.62, 0.52] : [0.72, 0.71, 0.7]; if (mos) m.tint = [0.75, 0.78, 0.8];
    for (const p of pts) m.v(p[0], p[1], zr, 0, 0, 1, p[0] / 5, p[1] / 5, mos ? L.lead : L.flat, 0.85); for (const t of tri) m.idx.push(i0 + t);
    m.tint = wallT; if (par > 0.1) rings.forEach((r) => r.forEach((a, i) => { const q = r[(i + 1) % r.length]; m.wall(q, a, zr, top, 0, Math.hypot(q[0] - a[0], q[1] - a[1]) / 5, 0, 0.14, L.blank); }));
    if (detail && !small && !mos && A > 60) { const a = rings[0][0], q = rings[0][1], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, d: P2 = [(q[0] - a[0]) / l, (q[1] - a[1]) / l]; let cx = 0, cy = 0; for (const t of [0, 1, 2]) { cx += pts[tri[t]][0] / 3; cy += pts[tri[t]][1] / 3; } m.box([cx, cy], d, 1.3, 1, zr, zr + 2.3, L.blank, 0.2); m.tint = [0.8, 0.82, 0.84]; if (hash(s, 15) < 0.5) m.lathe([cx + d[0] * 2, cy + d[1] * 2], [[0.55, zr], [0.55, zr + 1.1], [0, zr + 1.2]], 10, L.lead); }
  } else if (detail && A > 50) { m.tint = [0.8, 0.6, 0.5]; const a = rings[0][0], q = rings[0][Math.floor(rings[0].length / 2)]; const d = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1; m.box([a[0] + (q[0] - a[0]) * 0.3, a[1] + (q[1] - a[1]) * 0.3], [(q[0] - a[0]) / d, (q[1] - a[1]) / d], 0.45, 0.3, top + 0.3, top + ridge * 0.6 + 1.2, L.plinth, 0.4); }
  if (b.k === 'mosque') addMosque(m, b, rings[0], A, top, ridge);
  if (b.k === 'church' && A > 150) { m.tint = [0.85, 0.82, 0.76]; const [a, q] = rings[0], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, d: P2 = [(q[0] - a[0]) / l, (q[1] - a[1]) / l], c: P2 = [a[0] + d[0] * 2.2 - d[1] * 2.2, a[1] + d[1] * 2.2 + d[0] * 2.2]; m.box(c, d, 1.9, 1.9, z0, top + 6, L.ashlar, 0.2); m.tint = [0.6, 0.65, 0.68]; m.lathe(c, [[2.6, top + 6], [0, top + 10.5]], 4, L.lead); }
}
export function dome(m: MeshBuilder, c: P2, r: number, z: number, seg = 28) {
  const p: P2[] = [[r * 1.04, z], [r * 1.04, z + r * 0.28]]; m.tint = [0.88, 0.85, 0.79]; m.lathe(c, p, seg, L.mosque, 0.35, 0.9 / (r * 0.28)); m.tint = [0.72, 0.76, 0.79]; const d: P2[] = []; for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI * 0.5; d.push([Math.cos(a) * r * 1.02 + 1e-3, z + r * 0.28 + Math.sin(a) * r * 0.86]); } m.lathe(c, d, seg, L.lead, 0.5, 0.5); m.tint = [1, 0.82, 0.4]; m.lathe(c, [[0.12, z + r * 1.12], [0.28, z + r * 1.12 + 0.6], [0.05, z + r * 1.12 + 1.1], [0.16, z + r * 1.12 + 1.5], [0.01, z + r * 1.12 + 2.4]], 8, L.lead);
}
export function minaret(m: MeshBuilder, c: P2, z: number, h: number, r = 1.25, seg = 14) {
  m.tint = [0.93, 0.9, 0.84]; const b = z + h * 0.68, k = r; m.lathe(c, [[k * 1.5, z], [k * 1.5, z + h * 0.16], [k, z + h * 0.24], [k * 0.95, b - 1.2], [k * 1.75, b], [k * 1.75, b + 1.05], [k * 1.6, b + 1.05], [k * 1.6, b + 0.1], [k * 0.82, b + 0.1], [k * 0.78, z + h * 0.84]], seg, L.plinth, 0.4, 0.4); m.tint = [0.55, 0.6, 0.64]; m.lathe(c, [[k * 0.95, z + h * 0.84], [0.05, z + h]], seg, L.lead); m.tint = [1, 0.82, 0.4]; m.lathe(c, [[0.1, z + h - 0.1], [0.14, z + h + 0.7], [0.01, z + h + 1.4]], 6, L.lead);
}
function addMosque(m: MeshBuilder, b: Building, ring: P2[], A: number, top: number, ridge: number) {
  let cx = 0, cy = 0; for (const p of ring) { cx += p[0] / ring.length; cy += p[1] / ring.length; } const n = b.n ?? '', w = Math.sqrt(A), a = ring[0], c1: P2 = [a[0] + (cx - a[0]) * 0.12, a[1] + (cy - a[1]) * 0.12];
  if (/Yeraltı/.test(n)) return;
  if (/^Arap Camii/.test(n)) { m.tint = [0.78, 0.55, 0.45]; m.box(c1, [1, 0], 2.6, 2.6, b.b, top + 12, L.plinth, 0.4); m.tint = [0.6, 0.66, 0.7]; m.lathe(c1, [[3.8, top + 12], [0, top + 21]], 4, L.lead); return; }
  if (!ridge && A > 170) { const r = Math.min(w * 0.3, 7.5); dome(m, [cx, cy], r, top - 0.1); if (A > 700) for (let k = 0; k < 4; k++) { const t = (k * Math.PI) / 2 + Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0]) + Math.PI / 4; dome(m, [cx + Math.cos(t) * w * 0.38, cy + Math.sin(t) * w * 0.38], r * 0.32, top - 0.1, 16); } }
  minaret(m, c1, b.g - 0.5, Math.min(46, 16 + w * 0.95), Math.min(1.5, 0.8 + w * 0.02)); if (/Nusretiye/.test(n)) { const q = ring[Math.floor(ring.length / 2)]; minaret(m, [q[0] + (cx - q[0]) * 0.12, q[1] + (cy - q[1]) * 0.12], b.g - 0.5, 44, 1.1); }
}
/** Galata Tower: published height, diameter and gallery level; openings and mouldings are an approximation. */
export function galataTower(m: MeshBuilder, c: P2, z: number) {
  m.seed = 0.37; m.tint = [0.86, 0.8, 0.7]; const R = 8.225, H = 62.59, G = 51.65;
  m.lathe(c, [[R + 0.55, z - 3], [R + 0.55, z + 1.2], [R + 0.1, z + 1.6], [R, z + 12], [R - 0.1, z + 36.4]], 48, L.plinth, 0.34, 0.34);
  m.tint = [0.94, 0.9, 0.82]; m.lathe(c, [[R - 0.1, z + 36.4], [R + 0.35, z + 36.6], [R + 0.35, z + 37.1], [R - 0.15, z + 37.4]], 48, L.blank, 0.3, 0.3);
  m.tint = [0.86, 0.8, 0.7]; m.lathe(c, [[R - 0.15, z + 37.4], [R - 0.2, z + 50]], 48, L.plinth, 0.34, 0.34);
  m.tint = [0.94, 0.9, 0.82]; m.lathe(c, [[R - 0.2, z + 43.4], [R + 0.18, z + 43.5], [R + 0.18, z + 43.9], [R - 0.2, z + 44]], 48, L.blank, 0.3, 0.3); m.lathe(c, [[R - 0.2, z + 50], [R + 1.15, z + 51.2], [R + 1.25, z + G]], 48, L.blank, 0.3, 0.3); m.lathe(c, [[R + 1.25, z + G], [6.2, z + G + 0.02]], 48, L.flat, 0.3, 0.3);
  m.tint = [1, 1, 1]; m.lathe(c, [[R + 1.15, z + G], [R + 1.15, z + G + 1.15]], 48, L.iron, 0.9, 0.87); m.lathe(c, [[R + 1.1, z + G + 1.15], [R + 1.1, z + G]], 48, L.iron, 0.9, 0.87);
  m.tint = [0.86, 0.8, 0.7]; m.lathe(c, [[6.3, z + G], [6.3, z + G + 3.6]], 40, L.plinth, 0.34, 0.34); m.tint = [0.94, 0.9, 0.82]; m.lathe(c, [[6.3, z + G + 3.5], [6.75, z + G + 3.7], [6.75, z + G + 4]], 40, L.blank, 0.3, 0.3);
  m.tint = [0.5, 0.57, 0.62]; m.lathe(c, [[7.1, z + G + 3.95], [4.4, z + G + 7.2], [0.35, z + H]], 40, L.lead, 0.5, 0.5); m.tint = [1, 0.82, 0.4]; m.lathe(c, [[0.35, z + H - 0.1], [0.5, z + H + 0.8], [0.12, z + H + 1.6], [0.35, z + H + 2.4], [0.02, z + 66.9]], 10, L.lead);
  const win = (n: number, zz: number, w: number, h: number, r: number, off = 0, arch = true) => { for (let k = 0; k < n; k++) { const a = ((k + off) / n) * Math.PI * 2, d: P2 = [-Math.sin(a), Math.cos(a)], o: P2 = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; m.tint = [0.97, 0.93, 0.86]; m.box(o, d, w / 2 + 0.16, 0.16, zz - 0.18, zz + h + 0.16, L.blank, 0.3); m.tint = [0.13, 0.15, 0.18]; const f: P2 = [o[0] + Math.cos(a) * 0.17, o[1] + Math.sin(a) * 0.17]; m.wall([f[0] - d[0] * (w / 2), f[1] - d[1] * (w / 2)], [f[0] + d[0] * (w / 2), f[1] + d[1] * (w / 2)], zz, zz + h, 0.02, 0.04, 0.02, 0.04, L.lead); if (arch) { m.tint = [0.97, 0.93, 0.86]; m.box([o[0], o[1]], d, w / 2 + 0.3, 0.24, zz + h + 0.16, zz + h + 0.34, L.blank, 0.3); } } };
  win(14, z + 38.6, 1.25, 3.4, R - 0.18); win(14, z + 45.2, 1.35, 3.6, R - 0.2); win(12, z + G + 0.3, 1.5, 2.6, 6.3, 0, false); for (const [k, zz] of [9, 16, 23, 30].entries()) win(5, z + zz, 0.75, 1.5, R - 0.02, k * 0.37); win(1, z + 1.7, 1.9, 3.6, R + 0.35, 0.86); { const a = 0.86 * Math.PI * 2, d: P2 = [-Math.sin(a), Math.cos(a)], r = R + 0.55, o: P2 = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; m.tint = [0.75, 0.55, 0.42]; m.box(o, d, 0.95, 0.06, z + 1.7, z + 5.3, L.wood, 0.5); }
}
