import type { Manifest } from '../core/types';
import { clamp } from '../core/geo';
/** Ground heights. The same triangle split is used by the pipeline, the mesh and the physics, so nothing floats or sinks. */
export class Heightfield {
  readonly nx: number; readonly ny: number; readonly step: number; readonly x0: number; readonly y0: number;
  constructor(g: Manifest['grid'], private d: Uint16Array) { this.nx = g.tnx; this.ny = g.tny; this.step = g.terrainStep; this.x0 = g.minX; this.y0 = g.minY; if (d.length !== this.nx * this.ny) throw new Error('terrain size mismatch'); }
  node(i: number, j: number) { return this.d[clamp(j, 0, this.ny - 1) * this.nx + clamp(i, 0, this.nx - 1)] / 100; }
  at(x: number, y: number) {
    let u = clamp((x - this.x0) / this.step, 0, this.nx - 1.0001), v = clamp((y - this.y0) / this.step, 0, this.ny - 1.0001);
    const i = Math.floor(u), j = Math.floor(v); u -= i; v -= j;
    const a = this.node(i, j), b = this.node(i + 1, j), c = this.node(i, j + 1), d = this.node(i + 1, j + 1);
    return u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
  }
}
