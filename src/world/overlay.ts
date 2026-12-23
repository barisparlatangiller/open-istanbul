/** One picture draped over ground and buildings. Every research layer is drawn into it, so layers never fight each other. */
import * as THREE from 'three';
import type { Manifest } from '../core/types';
import type { Grid } from '../sim/scenario';
import type { Graph, Rules } from '../sim/network';
import { open } from '../sim/network';
const cv = document.createElement('canvas'); cv.width = cv.height = 4;
export const ovU = { uOv: { value: new THREE.CanvasTexture(cv) as THREE.Texture }, uOvB: { value: new THREE.Vector4(0, 0, 1, 1) }, uOvK: { value: new THREE.Vector2(0, 0) } };
export const OV_GLSL = `uniform sampler2D uOv;uniform vec4 uOvB;uniform vec2 uOvK;vec4 ovAt(vec3 p,float k){vec2 u=(vec2(p.x,-p.z)-uOvB.xy)*uOvB.zw;if(k<.01||u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0.);vec4 c=texture2D(uOv,u);return vec4(c.rgb,c.a*k);}`;
/** Viridis: ordered, readable in greyscale and with the common kinds of colour blindness. */
const VIR = [[68, 1, 84], [72, 40, 120], [62, 74, 137], [49, 104, 142], [38, 130, 142], [31, 158, 137], [53, 183, 121], [109, 205, 89], [180, 222, 44], [253, 231, 37]];
export function viridisRGB(t: number): [number, number, number] { return viridis(t).slice(4, -1).split(',').map(Number) as [number, number, number]; }
export function viridis(t: number): string { const u = Math.min(1, Math.max(0, t)) * 9, i = Math.min(8, Math.floor(u)), f = u - i; return `rgb(${VIR[i].map((a, k) => Math.round(a + (VIR[i + 1][k] - a) * f)).join(',')})`; }
export const BANDS = ['#fde725', '#35b779', '#31688e', '#440154'], SHUT = '#e8590c';
export class Overlay {
  private c = document.createElement('canvas'); private t: THREE.CanvasTexture; private W: number; private H: number;
  constructor(m: Manifest, max: number) { const g = m.grid; this.W = g.nx * g.chunk; this.H = g.ny * g.chunk; const k = Math.min(1.4, (max / 2 > 2048 ? 2520 : 1800) / this.W); this.c.width = Math.round(this.W * k); this.c.height = Math.round(this.H * k); this.x0 = g.minX; this.y0 = g.minY; this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.generateMipmaps = true; this.t.minFilter = THREE.LinearMipmapLinearFilter; this.t.anisotropy = 8; ovU.uOv.value = this.t; ovU.uOvB.value.set(g.minX, g.minY, 1 / this.W, 1 / this.H); }
  private x0: number; private y0: number;
  private begin() { const x = this.c.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.c.width, this.c.height); return x; }
  hide() { ovU.uOvK.value.set(0, 0); }
  field(g: Grid, v: number[], lo: number, hi: number, k: number) {
    const s = document.createElement('canvas'); s.width = g.nx; s.height = g.ny; const q = s.getContext('2d')!; for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { q.fillStyle = viridis((v[j * g.nx + i] - lo) / (hi - lo || 1)); q.fillRect(i, g.ny - 1 - j, 1, 1); }
    const x = this.begin(), dx = this.c.width / (g.nx - 1), dy = this.c.height / (g.ny - 1); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(s, -dx / 2, -dy / 2, this.c.width + dx, this.c.height + dy); this.t.needsUpdate = true; ovU.uOvK.value.set(k, k * 0.92);
  }
  flat(v: number, lo: number, hi: number, k: number) { const x = this.begin(); x.fillStyle = viridis((v - lo) / (hi - lo || 1)); x.fillRect(0, 0, this.c.width, this.c.height); this.t.needsUpdate = true; ovU.uOvK.value.set(k, k * 0.92); }
  /** One colour per raster cell; null leaves the city as it is. */
  cells(nx: number, ny: number, f: (k: number) => [number, number, number, number] | null, ground: number, roofs: number) { const s = document.createElement('canvas'); s.width = nx; s.height = ny; const q = s.getContext('2d')!, d = q.createImageData(nx, ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = f(j * nx + i); if (c) d.data.set(c, ((ny - 1 - j) * nx + i) * 4); } q.putImageData(d, 0, 0); const x = this.begin(); x.imageSmoothingEnabled = true; x.drawImage(s, 0, 0, this.c.width, this.c.height); this.t.needsUpdate = true; ovU.uOvK.value.set(ground, roofs); }
  /** Coloured strokes in local metres. */
  strokes(l: { a: [number, number]; b: [number, number]; c: string; w: number }[], k: number) { const x = this.begin(), s = this.c.width / this.W; x.setTransform(s, 0, 0, -s, -this.x0 * s, this.c.height + this.y0 * s); x.lineCap = 'round'; for (const q of l) { x.strokeStyle = q.c; x.lineWidth = q.w; x.beginPath(); x.moveTo(...q.a); x.lineTo(...q.b); x.stroke(); } this.t.needsUpdate = true; ovU.uOvK.value.set(k, 0); }
  network(g: Graph, t: Float64Array, limits: number[], r: Rules, start: number, k: number) {
    const x = this.begin(), s = this.c.width / this.W; x.setTransform(s, 0, 0, -s, -this.x0 * s, this.c.height + this.y0 * s); x.lineCap = 'round';
    for (const e of g.edges) { const o = open(e, r), w = Math.max(t[e.a], t[e.b]), b = limits.findIndex((l) => w <= l), a = g.nodes[e.a], c = g.nodes[e.b]; if (o && b < 0 && Number.isFinite(w)) x.strokeStyle = BANDS[3]; else if (!o || b < 0) x.strokeStyle = SHUT; else x.strokeStyle = BANDS[b]; if (!o || b < 0 && !Number.isFinite(w)) x.setLineDash([3, 4]); else x.setLineDash([]); x.lineWidth = Math.max(3, Math.min(e.w, 9) * 0.8); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(c[0], c[1]); x.stroke(); }
    if (start >= 0) { const p = g.nodes[start]; x.setLineDash([]); x.fillStyle = '#fff'; x.beginPath(); x.arc(p[0], p[1], 9, 0, 7); x.fill(); x.fillStyle = '#d0834e'; x.beginPath(); x.arc(p[0], p[1], 6, 0, 7); x.fill(); } this.t.needsUpdate = true; ovU.uOvK.value.set(k, 0);
  }
}
