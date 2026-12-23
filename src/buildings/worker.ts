import type { Building } from '../core/types';
import { addBuilding, galataTower, MeshBuilder } from './mesher';
/** Hand-built models by key. Add a function here and name the building in cities/<id>.json. */
const LANDMARKS: Record<string, (m: MeshBuilder, c: [number, number], z: number) => void> = { 'galata-tower': galataTower };
export interface Job { id: string; b: Building[]; ox: number; oy: number; detail: boolean }
/** height source (1-3) + 4 x storeys, read by the façade shader */
const tagOf = (b: Building) => (b.hs === 'm' ? 1 : b.hs === 'f' ? 2 : 3) + 4 * (b.lm || b.k === 'mosque' || b.k === 'church' ? 0 : Math.min(12, b.f)); // monuments do not fit the storey rule: 0 = not simulated
export function buildChunk(j: Job) {
  const m = new MeshBuilder();
  j.b.forEach((b, k) => { m.zb = b.b; m.zh = b.h; const make = b.lm ? LANDMARKS[b.lm] : undefined; if (make) { const r = b.p[0]; let x = 0, y = 0; for (const p of r) { x += p[0] / r.length; y += p[1] / r.length; } m.bid = tagOf(b); make(m, [x + j.ox, y + j.oy], b.b); } else { addBuilding(m, b, j.ox, j.oy, j.detail, tagOf(b)); } void k; });
  return m.arrays();
}
if (typeof self !== 'undefined' && typeof (self as any).document === 'undefined' && typeof postMessage === 'function') self.onmessage = (e: MessageEvent<Job>) => {
  const a = buildChunk(e.data); (self as any).postMessage({ id: e.data.id, detail: e.data.detail, a }, [a.pos.buffer, a.nor.buffer, a.uv.buffer, a.col.buffer, a.lay.buffer, a.sh.buffer, a.idx.buffer]);
};
