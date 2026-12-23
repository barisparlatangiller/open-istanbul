import * as THREE from 'three';
import type { Building, ChunkData, Manifest, P2 } from '../core/types';
import { fetchBin, fetchJson, type Progress } from '../core/loader';
import { CollisionWorld, inside } from '../physics/world';
import { groundGeometry, groundMaterial, splatTextures } from '../terrain/ground';
import { toGeometry } from '../buildings/material';
import type { MeshArrays } from '../buildings/mesher';
import { PropFactory } from '../environment/props';
import BuildWorker from '../buildings/worker?worker';
interface Chunk { id: string; cx: number; cy: number; mx: number; my: number; state: 0 | 1 | 2; data?: ChunkData; ground?: THREE.Mesh; splat?: THREE.Texture[]; far?: THREE.Mesh; near?: THREE.Mesh; props?: THREE.Group; job: boolean }
/** Streams 200 m tiles around the viewer: far tiles get plain walls and roofs, near tiles get mouldings, balconies and street furniture. */
export class City {
  group = new THREE.Group(); chunks: Chunk[] = []; near = 260; props = 240; view = 5000; night = 0;
  private pool: Worker[]; private rr = 0; private waiting = new Map<string, (a: MeshArrays) => void>(); private loading = 0; private lastProps = 0;
  constructor(private base: string, readonly m: Manifest, readonly w: CollisionWorld, private facade: THREE.Material, private gtex: any, readonly factory: PropFactory) {
    const g = m.grid;
    for (let cy = 0; cy < g.ny; cy++) for (let cx = 0; cx < g.nx; cx++) this.chunks.push({ id: `${cx}_${cy}`, cx, cy, mx: g.minX + (cx + 0.5) * g.chunk, my: g.minY + (cy + 0.5) * g.chunk, state: 0, job: false });
    this.pool = Array.from({ length: Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)) }, () => {
      const k = new BuildWorker(); k.onmessage = (e) => { const key = `${e.data.id}:${e.data.detail}`; this.waiting.get(key)?.(e.data.a); this.waiting.delete(key); }; return k;
    });
  }
  private mesh(c: Chunk, detail: boolean): Promise<THREE.Mesh> {
    const g = this.m.grid;
    return new Promise((ok) => {
      this.waiting.set(`${c.id}:${detail}`, (a) => { const o = new THREE.Mesh(toGeometry(a), this.facade); o.castShadow = o.receiveShadow = true; ok(o); });
      this.pool[this.rr++ % this.pool.length].postMessage({ id: c.id, b: c.data!.b, ox: g.minX + c.cx * g.chunk, oy: g.minY + c.cy * g.chunk, detail });
    });
  }
  async load(c: Chunk, cb?: Progress) {
    if (c.state) return; c.state = 1; this.loading++;
    try {
      const [d, s] = await Promise.all([c.data ?? fetchJson<ChunkData>(`${this.base}/chunks/${c.id}.json`, cb), fetchBin(`${this.base}/chunks/${c.id}.bin`, cb)]);
      c.data = d; const sp = new Uint8Array(s); this.w.addChunk(c.id, d, sp); const [a, b] = splatTextures(sp, this.m.grid.splat); c.splat = [a, b];
      c.ground = new THREE.Mesh(groundGeometry(this.w.h, this.m, c.cx, c.cy), groundMaterial(this.gtex, a, b)); c.ground.receiveShadow = true; this.group.add(c.ground);
      c.far = await this.mesh(c, false); this.group.add(c.far); c.state = 2;
    } catch (e) { c.state = 0; throw e; } finally { this.loading--; }
  }
  dist(c: Chunk, x: number, y: number) { const h = this.m.grid.chunk / 2; return Math.hypot(Math.max(0, Math.abs(x - c.mx) - h), Math.max(0, Math.abs(y - c.my) - h)); }
  /** Load everything within r metres of a point; resolves when it stands. */
  async ensure(x: number, y: number, r: number, onStep: (done: number, all: number) => void, cb?: Progress) {
    const l = this.chunks.filter((c) => this.dist(c, x, y) <= r).sort((a, b) => this.dist(a, x, y) - this.dist(b, x, y)); let n = 0;
    await Promise.all(l.map((c) => this.load(c, cb).then(() => onStep(++n, l.length))));
  }
  update(x: number, y: number, alt: number) {
    const now = performance.now(), lift = Math.max(0, alt - 25), S = this.chunks.slice().sort((a, b) => this.dist(a, x, y) - this.dist(b, x, y));
    for (const c of S) {
      const d = Math.hypot(this.dist(c, x, y), lift);
      if (!c.state && d < this.view && this.loading < 4) this.load(c).catch(() => {});
      if (c.state !== 2) continue;
      if (d > this.view + 300) { this.drop(c); continue; }
      if (d < this.near && !c.near && !c.job) { c.job = true; void this.mesh(c, true).then((o) => { c.job = false; if (c.state !== 2) { o.geometry.dispose(); return; } c.near = o; this.group.add(o); }); }
      if (c.near && d > this.near + 120) { this.group.remove(c.near); c.near.geometry.dispose(); c.near = undefined; }
      if (c.near) c.near.visible = d < this.near + 40;
      c.far!.visible = !c.near?.visible;
      if (d < this.props && !c.props && now - this.lastProps > 60) { this.lastProps = now; c.props = this.factory.build(c.data!, this.night); this.group.add(c.props); }
      if (c.props && d > this.props + 90) { this.group.remove(c.props); this.factory.dispose(c.props); c.props = undefined; }
    }
  }
  private drop(c: Chunk) {
    for (const o of [c.ground, c.far, c.near]) if (o) { this.group.remove(o); o.geometry.dispose(); }
    (c.ground?.material as THREE.Material)?.dispose(); c.splat?.forEach((t) => t.dispose()); if (c.props) { this.group.remove(c.props); this.factory.dispose(c.props); }
    c.ground = c.far = c.near = undefined; c.props = undefined; c.state = 0;
  }
  get stats() { return { loaded: this.chunks.filter((c) => c.state === 2).length, near: this.chunks.filter((c) => c.near).length, props: this.chunks.filter((c) => c.props).length, all: this.chunks.length, busy: this.loading + this.waiting.size }; }
  buildingAt(x: number, y: number): Building | null {
    const g = this.m.grid, i = Math.floor((x - g.minX) / g.chunk), j = Math.floor((y - g.minY) / g.chunk);
    for (const c of this.chunks) if (c.data && Math.abs(c.cx - i) < 2 && Math.abs(c.cy - j) < 2) {
      const p: P2 = [x - g.minX - c.cx * g.chunk, y - g.minY - c.cy * g.chunk];
      for (const b of c.data.b) { const q = b.p[0][0]; if (Math.abs(q[0] - p[0]) < 90 && Math.abs(q[1] - p[1]) < 90 && inside(b.p[0], p[0], p[1])) return b; }
    }
    return null;
  }
  lampsNear(x: number, y: number, n: number): number[][] { const l: [number, number[]][] = []; if (n) for (const c of this.chunks) if (c.data && this.dist(c, x, y) < 40) for (const p of c.data.lamps) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < 3600) l.push([d, p]); } return l.sort((a, b) => a[0] - b[0]).slice(0, n).map((q) => q[1]); }
  /** Building in the line of sight. */
  pick(o: THREE.Vector3, d: THREE.Vector3, max = 700): Building | null {
    for (let t = 1; t < max; t += t < 60 ? 0.5 : 1.2) { const x = o.x + d.x * t, z = o.y + d.y * t, y = -(o.z + d.z * t); if (z < this.w.h.at(x, y) - 1) return null; const b = this.buildingAt(x, y); if (b && z < b.b + b.h + 3) return b; }
    return null;
  }
}
