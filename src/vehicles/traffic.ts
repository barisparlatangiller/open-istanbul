import * as THREE from 'three';
import type { Manifest, P2 } from '../core/types';
import type { CollisionWorld } from '../physics/world';
import { ferryModel, tramModel } from './models';
class Path { len: number[] = [0]; constructor(readonly p: P2[]) { for (let i = 1; i < p.length; i++) this.len.push(this.len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); } get L() { return this.len[this.len.length - 1]; } at(s: number): [number, number, number] { s = Math.max(0, Math.min(this.L - 1e-3, s)); let i = 1; while (this.len[i] < s) i++; const a = this.p[i - 1], b = this.p[i], t = (s - this.len[i - 1]) / (this.len[i] - this.len[i - 1] || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])]; } }
const spline = (p: P2[]): P2[] => new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(120).map((v) => [v.x, v.y]);
/** Synthetic traffic: trams on the mapped T1 track, ferries on invented courses. Not live data. */
export class Traffic {
  group = new THREE.Group(); glow = new THREE.MeshStandardMaterial({ color: 0x27323a, roughness: 0.1, emissive: 0xffd9a0, emissiveIntensity: 0 });
  private trams: { m: ReturnType<typeof tramModel>; p: Path; s: number; dir: number; wait: number }[] = []; private ferries: { m: THREE.Group; p: Path; s: number; v: number; ph: number }[] = []; private gulls: THREE.InstancedMesh; private gm = new THREE.Matrix4();
  constructor(m: Manifest, private w: CollisionWorld) {
    const long = m.trams.map((t) => new Path(t)).filter((t) => t.L > 900).slice(0, 2); long.forEach((p, i) => { for (let k = 0; k < 2; k++) { const t = tramModel(this.glow); this.group.add(t.group); this.trams.push({ m: t, p, s: p.L * (0.25 + 0.5 * k + i * 0.13), dir: i ? -1 : 1, wait: 0 }); } });
    const F: P2[][] = [[[230, -520], [420, -640], [800, -800], [1500, -1000], [2600, -900]], [[2700, -1500], [1500, -1250], [600, -1040], [180, -960]], [[2300, 900], [1700, 300], [1100, -250], [520, -560], [250, -530]], [[300, -880], [900, -900], [1600, -300], [2300, 600]]];
    F.forEach((f, i) => { const o = ferryModel(this.glow); this.group.add(o); const p = new Path(spline(f)); this.ferries.push({ m: o, p, s: p.L * (0.12 + i * 0.21), v: 5 + i * 0.6, ph: i * 1.7 }); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0.32, 0, 0, -0.3, 0, 0.05, -0.05, 0.16, 0.75, 0.32, 0, 0, -0.05, 0.16, -0.75, -0.3, 0, -0.05], 3)); g.computeVertexNormals(); this.gulls = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xf4f4f2, side: THREE.DoubleSide, roughness: 0.8 }), 46); this.gulls.frustumCulled = false; this.group.add(this.gulls); this.group.traverse((o) => o.layers.set(o === this.gulls ? 1 : 0));
  }
  /** Water level above today's, m. */ sea = 0;
  update(dt: number, t: number) {
    for (const q of this.trams) { if (q.wait > 0) q.wait -= dt; else { q.s += dt * 7.5 * q.dir; if (q.s > q.p.L - 2 || q.s < 34) { q.s = q.dir > 0 ? 34 : q.p.L - 2; q.wait = 6; } } q.m.cars.forEach((c, k) => { const [x, y, a] = q.p.at(q.s - k * 8.15), z = this.w.ground(x, y, 30).z, [x2, y2] = q.p.at(q.s - k * 8.15 + 2), z2 = this.w.ground(x2, y2, 30).z; c.position.set(x, z, -y); c.visible = z >= this.sea; c.rotation.set(0, a, Math.atan2(z2 - z, 2), 'YXZ'); }); }
    for (const f of this.ferries) { f.s += dt * f.v; if (f.s > f.p.L) f.s = 0; const [x, y, a] = f.p.at(f.s), [, , b] = f.p.at(f.s + 12); f.m.position.set(x, this.sea + 0.1 + Math.sin(t * 0.7 + f.ph) * 0.12, -y); f.m.rotation.set(Math.sin(t * 0.5 + f.ph) * 0.012, (a + b) / 2, Math.sin(t * 0.43 + f.ph) * 0.008, 'YXZ'); }
    for (let i = 0; i < 46; i++) { const c = i % 3, cx = [-60, 260, 560][c], cy = [-560, -520, -160][c], r = 25 + (i * 37) % 85, w = (0.16 + (i % 5) * 0.03) * (i % 2 ? 1 : -1), a = t * w + i * 1.3, h = 14 + ((i * 53) % 34) + Math.sin(t * 0.4 + i) * 4, fl = 0.7 + Math.sin(t * (6 + (i % 4)) + i) * 0.8 * Math.max(0, Math.sin(t * 0.3 + i * 2)); this.gm.compose(new THREE.Vector3(cx + Math.cos(a) * r, h, -(cy + Math.sin(a) * r)), new THREE.Quaternion().setFromEuler(new THREE.Euler(w > 0 ? -0.35 : 0.35, a + (w > 0 ? 1 : -1) * Math.PI * 0.5, 0, 'YXZ')), new THREE.Vector3(1, fl, 1)); this.gulls.setMatrixAt(i, this.gm); } this.gulls.instanceMatrix.needsUpdate = true;
  }
  /** Is a tram right in front of this point? Used only for the bell sound. */
  nearTram(x: number, y: number) { let d = 1e9; for (const q of this.trams) { const p = q.m.cars[0].position; d = Math.min(d, Math.hypot(p.x - x, -p.z - y)); } return d; }
  nearFerry(x: number, y: number) { let d = 1e9; for (const f of this.ferries) d = Math.min(d, Math.hypot(f.m.position.x - x, -f.m.position.z - y)); return d; }
}
