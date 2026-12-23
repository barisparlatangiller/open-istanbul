import type { ChunkData, Deck, Manifest, P2, Road } from '../core/types';
import { Heightfield } from '../terrain/heightfield';
import { clamp, smooth } from '../core/geo';

export type SurfaceKind = 'asphalt' | 'stone' | 'steps' | 'grass' | 'paving' | 'deck' | 'water';
interface Seg { ax: number; ay: number; bx: number; by: number; k: 0 | 1 | 2; top: number; q: number } // 0 wall, 1 coast, 2 bridge rail
export interface Body { x: number; y: number; z: number; r: number; deck: Deck | null }
const CELL = 10, STEP_UP = 0.7;

export function deckLocal(d: Deck, x: number, y: number) {
  const ux = d.b[0] - d.a[0], uy = d.b[1] - d.a[1], L = Math.hypot(ux, uy), px = x - d.a[0], py = y - d.a[1];
  return { s: (px * ux + py * uy) / L, t: (px * -uy + py * ux) / L, L };
}
export function deckZ(d: Deck, s: number, L: number) { return s < L / 2 ? d.za + (d.z - d.za) * smooth(0, d.ramp, s) : d.zb + (d.z - d.zb) * smooth(0, d.ramp, L - s); }

/** Engine-free collision world: 2.5D walls, shoreline, bridge decks and surface types. Runs the same in the browser and in tests. */
export class CollisionWorld {
  private cells = new Map<number, Seg[]>(); private roadCells = new Map<number, { r: Road; i: number }[]>();
  private splats = new Map<string, Uint8Array>(); private tick = 0; readonly loaded = new Set<string>();
  constructor(readonly m: Manifest, readonly h: Heightfield, readonly roads: Road[]) {
    for (const c of m.coast) for (let i = 0; i + 1 < c.length; i++) this.add(c[i], c[i + 1], 1, 99);
    for (const d of m.decks) if (d.walk) {
      const L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), ux = (d.b[0] - d.a[0]) / L, uy = (d.b[1] - d.a[1]) / L, w = d.w / 2;
      for (const side of [-1, 1]) for (let s = 0; s < L; s += 5) {
        const x = d.a[0] + ux * (s + 2.5) - uy * w * side, y = d.a[1] + uy * (s + 2.5) + ux * w * side;
        if (deckZ(d, s + 2.5, L) - h.at(x, y) < STEP_UP) continue;
        this.add([d.a[0] + ux * s - uy * w * side, d.a[1] + uy * s + ux * w * side], [d.a[0] + ux * (s + 5) - uy * w * side, d.a[1] + uy * (s + 5) + ux * w * side], 2, 99);
      }
    }
    for (const r of roads) for (let i = 0; i + 1 < r.p.length; i++) this.walk(r.p[i], r.p[i + 1], 20, 12, (k) => { let a = this.roadCells.get(k); if (!a) this.roadCells.set(k, (a = [])); a.push({ r, i }); });
  }
  private key(i: number, j: number) { return (i + 4096) * 8192 + j + 4096; }
  private walk(a: P2, b: P2, c: number, pad: number, f: (k: number) => void) {
    for (let i = Math.floor((Math.min(a[0], b[0]) - pad) / c); i <= Math.floor((Math.max(a[0], b[0]) + pad) / c); i++)
      for (let j = Math.floor((Math.min(a[1], b[1]) - pad) / c); j <= Math.floor((Math.max(a[1], b[1]) + pad) / c); j++) f(this.key(i, j));
  }
  private add(a: P2, b: P2, k: 0 | 1 | 2, top: number) {
    const s: Seg = { ax: a[0], ay: a[1], bx: b[0], by: b[1], k, top, q: 0 };
    this.walk(a, b, CELL, 0, (c) => { let l = this.cells.get(c); if (!l) this.cells.set(c, (l = [])); l.push(s); });
  }
  addChunk(id: string, c: ChunkData, splat: Uint8Array) {
    if (this.loaded.has(id)) return; this.loaded.add(id); this.splats.set(id, splat);
    const [cx, cy] = id.split('_').map(Number), ox = this.m.grid.minX + cx * this.m.grid.chunk, oy = this.m.grid.minY + cy * this.m.grid.chunk;
    for (const b of c.b) for (const ring of b.p) for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; this.add([p[0] + ox, p[1] + oy], [q[0] + ox, q[1] + oy], 0, b.b + b.h); }
  }
  /** Solid box, used for parked cars. */
  addBox(x: number, y: number, h: number, hl: number, hw: number, top: number) { const c = Math.cos(h), s = Math.sin(h), q = (a: number, b: number): P2 => [x + c * a - s * b, y + s * a + c * b], r = [q(-hl, -hw), q(hl, -hw), q(hl, hw), q(-hl, hw)]; r.forEach((p, i) => this.add(p, r[(i + 1) % 4], 0, top)); }
  chunkId(x: number, y: number) { const g = this.m.grid; return `${clamp(Math.floor((x - g.minX) / g.chunk), 0, g.nx - 1)}_${clamp(Math.floor((y - g.minY) / g.chunk), 0, g.ny - 1)}`; }
  /** Signed distance in metres (positive inside) for a surface layer: 0 asphalt, 1 stone, 2 grass, 3 water. */
  layer(n: number, x: number, y: number) {
    const id = this.chunkId(x, y), s = this.splats.get(id); if (!s) return -8; const g = this.m.grid, [cx, cy] = id.split('_').map(Number), S = g.splat;
    const i = clamp(Math.floor(x - g.minX - cx * g.chunk) + g.splatPad, 0, S - 1), j = clamp(Math.floor(y - g.minY - cy * g.chunk) + g.splatPad, 0, S - 1);
    return (s[n * S * S + j * S + i] - 128) / 16;
  }
  /** Deck under a body at height z, if it is close enough to stand on. */
  deckAt(x: number, y: number, z: number): { d: Deck; z: number } | null {
    for (const d of this.m.decks) if (d.walk) { const { s, t, L } = deckLocal(d, x, y); if (s >= 0 && s <= L && Math.abs(t) <= d.w / 2) { const dz = deckZ(d, s, L); if (z >= dz - STEP_UP) return { d, z: dz }; } }
    return null;
  }
  ground(x: number, y: number, z: number): { z: number; deck: Deck | null } {
    const t = this.h.at(x, y), d = this.deckAt(x, y, z); return d && d.z >= t - 0.05 ? { z: Math.max(d.z, t), deck: d.d } : { z: t, deck: null };
  }
  isWater(x: number, y: number) { return this.layer(3, x, y) > 1; } // 1 m map: the first metre may still be quay
  nearestRoad(x: number, y: number, named = false): { r: Road; d: number; x: number; y: number } | null {
    let best = null as { r: Road; d: number; x: number; y: number } | null;
    for (const { r, i } of this.roadCells.get(this.key(Math.floor(x / 20), Math.floor(y / 20))) ?? []) {
      if (named && !r.n) continue; const [qx, qy] = closest(r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1], x, y), d = Math.hypot(qx - x, qy - y);
      if (!best || d < best.d) best = { r, d, x: qx, y: qy };
    }
    return best;
  }
  surface(x: number, y: number, deck: Deck | null): SurfaceKind {
    if (deck) return 'deck'; if (this.isWater(x, y)) return 'water';
    const n = this.nearestRoad(x, y); if (n && n.r.c === 'steps' && n.d < n.r.w / 2) return 'steps';
    if (this.layer(0, x, y) > 0) return 'asphalt'; if (this.layer(1, x, y) > 0) return 'stone'; if (this.layer(2, x, y) > 0) return 'grass'; return 'paving';
  }
  /** Move a vertical cylinder horizontally, sliding along walls. Returns true when something was hit. */
  move(b: Body, dx: number, dy: number): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (b.r * 0.4))); let hit = false;
    for (let k = 0; k < n; k++) { const x = b.x, y = b.y; b.x += dx / n; b.y += dy / n; if (this.resolve(b)) { hit = true; if (this.penetrates(b)) { b.x = x; b.y = y; break; } } }
    return hit;
  }
  resolve(b: Body): boolean {
    let hit = false; const g = this.m.grid;
    for (let it = 0; it < 4; it++) {
      let moved = false; this.tick++;
      for (let i = Math.floor((b.x - b.r) / CELL); i <= Math.floor((b.x + b.r) / CELL); i++) for (let j = Math.floor((b.y - b.r) / CELL); j <= Math.floor((b.y + b.r) / CELL); j++)
        for (const s of this.cells.get(this.key(i, j)) ?? []) {
          if (s.q === this.tick) continue; s.q = this.tick;
          if (s.k === 1 && b.deck) continue; if (s.k === 2 && !b.deck) continue; if (s.k === 0 && b.z > s.top) continue;
          const [qx, qy] = closest(s.ax, s.ay, s.bx, s.by, b.x, b.y); let ex = b.x - qx, ey = b.y - qy; const d = Math.hypot(ex, ey);
          if (d < b.r) { if (d < 1e-6) { ex = -(s.by - s.ay); ey = s.bx - s.ax; } const l = Math.hypot(ex, ey) || 1; b.x = qx + (ex / l) * (b.r + 1e-3); b.y = qy + (ey / l) * (b.r + 1e-3); moved = hit = true; }
        }
      if (!moved) break;
    }
    const x = clamp(b.x, g.minX + 3, g.minX + g.nx * g.chunk - 3), y = clamp(b.y, g.minY + 3, g.minY + g.ny * g.chunk - 3); if (x !== b.x || y !== b.y) { b.x = x; b.y = y; hit = true; }
    return hit;
  }
  /** Still overlapping a wall after resolving: wedged in a corner narrower than the body. */
  private penetrates(b: Body): boolean {
    for (let i = Math.floor((b.x - b.r) / CELL); i <= Math.floor((b.x + b.r) / CELL); i++) for (let j = Math.floor((b.y - b.r) / CELL); j <= Math.floor((b.y + b.r) / CELL); j++)
      for (const s of this.cells.get(this.key(i, j)) ?? []) { if ((s.k === 1 && b.deck) || (s.k === 2 && !b.deck) || (s.k === 0 && b.z > s.top)) continue; const [qx, qy] = closest(s.ax, s.ay, s.bx, s.by, b.x, b.y); if (Math.hypot(b.x - qx, b.y - qy) < b.r - 0.03) return true; }
    return false;
  }
  hood(x: number, y: number) { return this.m.hoods.find((h) => inside(h.p, x, y))?.n ?? null; }
  /** First wall hit by a ray at eye level; used by the camera and the inspector. */
  ray(x: number, y: number, dx: number, dy: number, max: number, z = -1e9): number {
    let best = max; const steps = Math.ceil(max / 4), seen = new Set<Seg>();
    for (let k = 0; k <= steps; k++) {
      const px = x + dx * Math.min(max, k * 4), py = y + dy * Math.min(max, k * 4);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of this.cells.get(this.key(Math.floor((px + i * 4) / CELL), Math.floor((py + j * 4) / CELL))) ?? []) {
        if (s.k !== 0 || seen.has(s) || z > s.top) continue; seen.add(s); const ex = s.bx - s.ax, ey = s.by - s.ay, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
        const t = ((s.ax - x) * ey - (s.ay - y) * ex) / den, u = ((s.ax - x) * dy - (s.ay - y) * dx) / den; if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
      }
      if (best < k * 4) break;
    }
    return best;
  }
}
export function closest(ax: number, ay: number, bx: number, by: number, x: number, y: number): P2 {
  const ex = bx - ax, ey = by - ay, l = ex * ex + ey * ey, t = l ? clamp(((x - ax) * ex + (y - ay) * ey) / l, 0, 1) : 0; return [ax + ex * t, ay + ey * t];
}
export function inside(p: P2[], x: number, y: number) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
