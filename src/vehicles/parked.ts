import type { Road } from '../core/types';
import type { CollisionWorld } from '../physics/world';
export interface ParkedCar { x: number; y: number; h: number; v: number }
/** Invented parked cars at the kerb of wider asphalt streets. Same list every time, so tests and game agree. Needs all chunks near the road loaded. */
export function parkedAlong(r: Road, w: CollisionWorld): ParkedCar[] {
  const out: ParkedCar[] = []; if (r.s !== 'a' || !['residential', 'tertiary', 'service', 'unclassified'].includes(r.c) || r.w < 5.9) return out;
  for (let i = 0; i + 1 < r.p.length; i++) { const [a, b] = [r.p[i], r.p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; for (let s = 7; s < L - 7; s += 5.6) { const v = Math.abs(Math.sin(a[0] * 12.9 + a[1] * 78.2 + s * 3.7) * 43758.5) % 1; if (v > 0.5) continue; const o = r.w / 2 - 1.05, x = a[0] + ux * s + uy * o, y = a[1] + uy * s - ux * o, z = w.h.at(x, y), q = { x, y, z, r: 1.15, deck: null }; if (w.isWater(x, y) || w.deckAt(x, y, z + 2) || w.resolve(q)) continue; const near = w.nearestRoad(x, y); if (near && near.r !== r) continue; out.push({ x, y, h: Math.atan2(uy, ux), v: v * 2 }); } }
  return out;
}
