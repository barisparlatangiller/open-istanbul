/** Local metres <-> WGS84. Equirectangular about the origin; error against the pipeline's transverse Mercator is < 0.2 m within 2 km. */
import type { P2 } from './types';
export class Geo {
  private kx: number; private ky: number;
  constructor(private o: { lon: number; lat: number }) {
    const f = (o.lat * Math.PI) / 180, a = 6378137, e2 = 0.00669437999, w = Math.sqrt(1 - e2 * Math.sin(f) ** 2);
    this.kx = ((a / w) * Math.cos(f) * Math.PI) / 180; this.ky = (((a * (1 - e2)) / w ** 3) * Math.PI) / 180;
  }
  toLonLat(x: number, y: number): P2 { return [this.o.lon + x / this.kx, this.o.lat + y / this.ky]; }
  toLocal(lon: number, lat: number): P2 { return [(lon - this.o.lon) * this.kx, (lat - this.o.lat) * this.ky]; }
}
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
