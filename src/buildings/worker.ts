import type { Building } from '../core/types';
import { addBuilding, galataTower, MeshBuilder } from './mesher';
export interface Job { id: string; b: Building[]; ox: number; oy: number; detail: boolean }
export function buildChunk(j: Job) {
  const m = new MeshBuilder();
  j.b.forEach((b, k) => { if (b.n === 'Galata Kulesi') { const r = b.p[0]; let x = 0, y = 0; for (const p of r) { x += p[0] / r.length; y += p[1] / r.length; } m.bid = b.hs === 'm' ? 1 : b.hs === 'f' ? 2 : 3; galataTower(m, [x + j.ox, y + j.oy], b.b); } else { addBuilding(m, b, j.ox, j.oy, j.detail, b.hs === 'm' ? 1 : b.hs === 'f' ? 2 : 3); } void k; });
  return m.arrays();
}
if (typeof self !== 'undefined' && typeof (self as any).document === 'undefined' && typeof postMessage === 'function') self.onmessage = (e: MessageEvent<Job>) => {
  const a = buildChunk(e.data); (self as any).postMessage({ id: e.data.id, detail: e.data.detail, a }, [a.pos.buffer, a.nor.buffer, a.uv.buffer, a.col.buffer, a.lay.buffer, a.idx.buffer]);
};
