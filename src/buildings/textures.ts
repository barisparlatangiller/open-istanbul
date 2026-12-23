import * as THREE from 'three';
import { L, LAYERS } from './layers';
/**
 * All façade and ground materials are painted here at start-up, so the project ships no third-party textures.
 * Two arrays: albedo (alpha = how much the building tint applies) and detail (normal.xy, roughness, glass).
 */
type C2 = CanvasRenderingContext2D;
export function rand(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export class Painter {
  c: C2; h: C2; m: C2; r: () => number;
  constructor(readonly S: number, seed: number) { const mk = () => { const e = document.createElement('canvas'); e.width = e.height = S; return e.getContext('2d', { willReadFrequently: true })!; }; this.c = mk(); this.h = mk(); this.m = mk(); this.r = rand(seed); const k = S / 512; for (const x of [this.c, this.h, this.m]) x.scale(k, k); this.fill('#fff', 128, 200, 1); }
  /** mask canvas: r = roughness, g = glass, b = tint amount */
  fill(col: string, h: number, rough: number, tint: number) { this.rect(0, 0, 512, 512, col, h, rough, tint); }
  rect(x: number, y: number, w: number, hh: number, col: string, h: number, rough = 200, tint = 1, glass = 0) { this.c.fillStyle = col; this.c.fillRect(x, y, w, hh); this.h.fillStyle = `rgb(${h},${h},${h})`; this.h.fillRect(x, y, w, hh); this.m.fillStyle = `rgb(${rough},${glass * 255},${tint * 255})`; this.m.fillRect(x, y, w, hh); }
  shape(f: (g: C2) => void, col: string, h: number, rough = 200, tint = 1, glass = 0) { const d = (g: C2, s: string) => { g.fillStyle = s; g.beginPath(); f(g); g.fill(); }; d(this.c, col); d(this.h, `rgb(${h},${h},${h})`); d(this.m, `rgb(${rough},${glass * 255},${tint * 255})`); }
  /** Speckle, wrapped at the edges so tiles stay seamless. */
  noise(n: number, r0: number, r1: number, dark: string, light: string, a: number, hAmp = 0) {
    for (let i = 0; i < n; i++) {
      const x = this.r() * 512, y = this.r() * 512, q = r0 + this.r() * (r1 - r0), lt = this.r() < 0.5, al = a * this.r(), col = lt ? light : dark;
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
        const X = x + dx, Y = y + dy; if (X < -q || X > 512 + q || Y < -q || Y > 512 + q) continue;
        this.c.globalAlpha = q > 7 ? al * 0.9 : al; if (q > 7) { const g = this.c.createRadialGradient(X, Y, 0, X, Y, q); g.addColorStop(0, col); g.addColorStop(1, col + (col.length === 4 ? '0' : '00')); this.c.fillStyle = g; } else this.c.fillStyle = col;
        this.c.beginPath(); this.c.arc(X, Y, q, 0, 7); this.c.fill(); if (hAmp && q <= 12) { this.h.globalAlpha = hAmp; this.h.fillStyle = lt ? '#fff' : '#000'; this.h.beginPath(); this.h.arc(X, Y, q, 0, 7); this.h.fill(); }
      }
    }
    this.c.globalAlpha = 1; this.h.globalAlpha = 1;
  }
  blocks(rows: number, cols: number, gap: number, y0 = 0, hgt = 512, base = 215, varc = 26, hue = [1, 0.98, 0.94], jitter = 0) {
    const bh = hgt / rows; for (let j = 0; j < rows; j++) { const off = (j % 2) * 0.5 * (512 / cols); for (let i = -1; i <= cols; i++) { const w = 512 / cols, x = i * w + off + (jitter ? (this.r() - 0.5) * jitter : 0), v = base + (this.r() - 0.5) * varc, h = 150 + this.r() * 40; const col = `rgb(${v * hue[0]},${v * hue[1]},${v * hue[2]})`; this.rect(x + gap / 2, y0 + j * bh + gap / 2, w - gap, bh - gap, col, h, 205, 1); } }
  }
  window(x: number, y: number, w: number, h: number, o: { arch?: number; frame?: string; panes?: [number, number]; surround?: number; shutters?: string; sill?: boolean; pediment?: boolean; key?: boolean } = {}) {
    const a = o.arch ?? 0, sh = (p: number) => (g: C2) => { const X = x - p, W = w + 2 * p, Y = y - p, H = h + p; if (a) { const rr = W / 2; g.moveTo(X, Y + H); g.lineTo(X, Y + a); g.ellipse(X + rr, Y + a, rr, a, 0, Math.PI, 0); g.lineTo(X + W, Y + H); } else g.rect(X, Y, W, H); };
    if (o.surround) this.shape(sh(o.surround), '#fbf7ee', 200, 190, 0.55); this.shape(sh(1.5), '#3a3530', 30, 220, 0); this.shape(sh(0), o.frame ?? '#f0ece4', 80, 150, 0);
    const [px, py] = o.panes ?? [2, 3], g = 4.5; this.c.save(); this.h.save(); this.m.save(); for (const q of [this.c, this.h, this.m]) { q.beginPath(); sh(-3)(q); q.clip(); }
    const gr = this.c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#6d7f8c'); gr.addColorStop(0.5, '#3c4852'); gr.addColorStop(1, '#262d34');
    for (let i = 0; i < px; i++) for (let j = 0; j < py; j++) { const gx = x + g + (i * (w - g)) / px, gy = y + g + (j * (h - g)) / py; this.rect(gx, gy, (w - g) / px - g, (h - g) / py - g, '#333', 40, 22, 0, 1); this.c.fillStyle = gr; this.c.fillRect(gx, gy, (w - g) / px - g, (h - g) / py - g); }
    if (this.r() < 0.6) { this.c.globalAlpha = 0.5; this.c.fillStyle = '#e8e0d0'; const cw = w * (0.18 + this.r() * 0.15); this.c.fillRect(x + 4, y, cw, h); this.c.fillRect(x + w - cw - 4, y, cw, h); this.c.globalAlpha = 1; }
    this.c.restore(); this.h.restore(); this.m.restore(); this.c.fillStyle = 'rgba(20,16,12,.35)'; this.c.fillRect(x, y + a * 0.4, w, 7);
    if (o.shutters) for (const sx of [x - w * 0.52, x + w + 2]) { this.rect(sx, y + a * 0.5, w * 0.5, h - a * 0.5, o.shutters, 190, 170, 0); for (let k = y + a * 0.5 + 8; k < y + h - 8; k += 8) this.rect(sx + 5, k, w * 0.5 - 10, 3, 'rgba(0,0,0,.35)', 120, 190, 0); }
    if (o.sill !== false) this.rect(x - 9, y + h, w + 18, 9, '#ece6da', 235, 190, 0.5); if (o.pediment) this.shape((q) => { q.moveTo(x - 14, y - 8); q.lineTo(x + w / 2, y - 34); q.lineTo(x + w + 14, y - 8); }, '#f5efe4', 235, 190, 0.6); if (o.key) this.rect(x + w / 2 - 7, y - 16, 14, 22, '#fff8ec', 240, 190, 0.6);
  }
  stains(n: number, a = 0.16) { for (let i = 0; i < n; i++) { const x = this.r() * 512, w = 8 + this.r() * 40, l = 60 + this.r() * 260, y = this.r() * 400, g = this.c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(70,58,44,${a * this.r()})`); g.addColorStop(1, 'rgba(70,58,44,0)'); this.c.fillStyle = g; this.c.globalAlpha = 0.24; for (let k = 0; k < 6; k++) this.c.fillRect(x + (k * w) / 13, y + k * 3, w - (k * w) / 6.5, l); this.c.globalAlpha = 1; } }
}
const four = (f: (x: number, y: number, k: number) => void) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) f(i * 256, j * 256, j * 2 + i); };
const PAINT: Record<number, (p: Painter) => void> = {
  [L.plaster]: (p) => { p.fill('#e9e4da', 128, 215, 1); p.noise(900, 2, 26, '#b9ad9a', '#fffdf6', 0.1, 0.015); p.stains(26); four((x, y) => p.window(x + 84, y + 52, 88, 140, { surround: 11, panes: [2, 3] })); p.rect(0, 246, 512, 8, '#efe9dd', 175, 200, 1); p.rect(0, 502, 512, 8, '#efe9dd', 175, 200, 1); },
  [L.ashlar]: (p) => { p.fill('#8d8474', 70, 220, 1); p.blocks(14, 4, 3); p.noise(1200, 1, 14, '#8e8069', '#fff', 0.13, 0.03); p.stains(20, 0.2); four((x, y) => p.window(x + 80, y + 44, 96, 152, { arch: 40, surround: 15, key: true, frame: '#4b3a2c', panes: [2, 4] })); },
  [L.neo]: (p) => { p.fill('#ece6da', 128, 205, 1); p.noise(700, 2, 22, '#bdb09b', '#fff', 0.09, 0.01); p.stains(20); for (const x of [0, 256]) { p.rect(x - 14, 0, 28, 512, '#f6f1e6', 190, 195, 1); p.rect(x + 498, 0, 28, 512, '#f6f1e6', 190, 195, 1); } four((x, y, k) => p.window(x + 82, y + 60, 92, 146, { surround: 13, pediment: k > 1, key: k < 2, arch: k < 2 ? 26 : 0, frame: '#5a4636', panes: [2, 3] })); p.rect(0, 244, 512, 12, '#f8f2e6', 210, 190, 1); p.rect(0, 500, 512, 12, '#f8f2e6', 210, 190, 1); },
  [L.modern]: (p) => { p.fill('#e6e3dd', 128, 190, 1); p.noise(500, 3, 30, '#c0bab0', '#fff', 0.07); p.stains(18, 0.12); four((x, y) => { p.window(x + 44, y + 74, 168, 116, { frame: '#e8e8e6', panes: [3, 1] }); p.rect(x + 2, y + 238, 252, 18, '#d4d0c8', 160, 200, 1); if (p.r() < 0.5) { p.rect(x + 214, y + 196, 34, 26, '#dcdcd8', 230, 140, 0); p.rect(x + 218, y + 200, 20, 18, '#8a8d8e', 120, 160, 0); } }); },
  [L.shutters]: (p) => { p.fill('#ebe4d6', 128, 215, 1); p.noise(900, 2, 24, '#b5a78f', '#fffaf0', 0.12, 0.015); p.stains(30, 0.2); const c = ['#4d6a5c', '#4d6a5c', '#4d6a5c', '#4d6a5c']; four((x, y, k) => p.window(x + 94, y + 54, 68, 142, { surround: 7, shutters: c[k], panes: [2, 3] })); },
  [L.timber]: (p) => { for (let y = 0; y < 512; y += 16) { const v = 205 + p.r() * 30; p.rect(0, y, 512, 15, `rgb(${v},${v * 0.97},${v * 0.92})`, 165, 200, 1); p.rect(0, y + 14, 512, 2, '#6e6252', 60, 220, 0.8); } p.noise(400, 1, 10, '#6e5d46', '#fff', 0.12); p.stains(24, 0.2); four((x, y) => p.window(x + 88, y + 48, 80, 150, { surround: 12, panes: [2, 4] })); },
  [L.shop]: (p) => { p.fill('#d9d2c5', 128, 200, 0.8); p.noise(300, 2, 18, '#9a8e7a', '#fff', 0.1); const aw = ['#8e3b2e', '#2f5d50', '#2d4a66', '#6b4a2b']; for (let i = 0; i < 2; i++) { const x = i * 256, c = aw[Math.floor(p.r() * 4)]; p.rect(x + 14, 96, 228, 416, '#3b322a', 60, 160, 0); p.rect(x + 22, 176, 150, 270, '#2c3338', 40, 24, 0, 1); p.rect(x + 22, 446, 150, 60, '#4a3d31', 90, 170, 0); p.rect(x + 184, 176, 50, 330, '#4a3a2c', 90, 160, 0); p.rect(x + 192, 190, 34, 190, '#2b3136', 45, 24, 0, 1); p.rect(x + 14, 40, 228, 56, c, 170, 180, 0); for (let k = 0; k < 7; k++) { const q = x + 30 + k * 20; p.c.fillStyle = ['#d9a35a', '#b8552f', '#e8dcc0', '#7a9a78', '#c9b48a'][Math.floor(p.r() * 5)]; p.c.globalAlpha = 0.5; p.c.fillRect(q, 400 - p.r() * 90, 14, 40); p.c.globalAlpha = 1; } p.rect(x + 10, 96, 236, 9, '#1f1a16', 200, 180, 0); } },
  [L.shopStone]: (p) => { p.fill('#8d8474', 70, 220, 1); p.blocks(9, 3, 4, 0, 512, 212); p.noise(700, 1, 12, '#8e8069', '#fff', 0.12, 0.02); for (let i = 0; i < 2; i++) { const x = i * 256; p.window(x + 36, 110, 184, 330, { arch: 74, surround: 16, key: true, frame: '#2f2620', panes: [3, 3], sill: false }); p.rect(x + 36, 440, 184, 72, i ? '#3a2d22' : '#54483a', 90, 170, 0); } },
  [L.door]: (p) => { p.fill('#e4ddd0', 128, 210, 1); p.noise(700, 2, 20, '#a89b86', '#fff', 0.12, 0.02); p.stains(26, 0.22); p.window(70, 150, 116, 220, { surround: 10, panes: [2, 3], frame: '#6b5747' }); for (let k = 0; k < 7; k++) p.rect(74 + k * 18, 150, 4, 220, '#2b2b2b', 220, 120, 0); p.shape((g) => { g.moveTo(320, 512); g.lineTo(320, 200); g.ellipse(384, 200, 64, 46, 0, Math.PI, 0); g.lineTo(448, 512); }, '#f3ecdf', 200, 190, 0.6); p.shape((g) => { g.moveTo(332, 512); g.lineTo(332, 206); g.ellipse(384, 206, 52, 38, 0, Math.PI, 0); g.lineTo(436, 512); }, '#4d3626', 80, 150, 0); for (const x of [338, 388]) for (const y of [226, 366]) p.rect(x, y, 42, y === 226 ? 126 : 140, '#5e432f', 130, 150, 0); p.rect(0, 486, 512, 26, '#a79d8c', 160, 220, 0.6); },
  [L.plinth]: (p) => { p.fill('#8a7f6e', 60, 225, 1); p.blocks(11, 5, 4, 0, 512, 205, 58, [1, 0.96, 0.88], 14); p.noise(1500, 1, 11, '#776a54', '#fffdf2', 0.17, 0.05); p.stains(16, 0.2); },
  [L.rubble]: (p) => { p.fill('#7f7667', 50, 230, 0.6); for (let i = 0; i < 520; i++) { const x = p.r() * 512, y = p.r() * 512, w = 12 + p.r() * 22, v = 150 + p.r() * 70; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) p.shape((g) => g.ellipse(x + dx, y + dy, w, w * 0.62, p.r() * 0.6 - 0.3, 0, 7), `rgb(${v},${v * 0.96},${v * 0.88})`, 130 + (i % 90), 220, 0.7); } p.noise(800, 1, 7, '#5d5443', '#fff', 0.14); },
  [L.blank]: (p) => { p.fill('#e6e0d5', 128, 220, 1); p.noise(1100, 2, 34, '#a99c87', '#fffdf6', 0.11, 0.02); p.stains(18, 0.2); },
  [L.tile]: (p) => { p.fill('#7a3b28', 20, 215, 0.6); const n = 16, w = 512 / n; for (let j = 0; j < 14; j++) for (let i = 0; i < n; i++) { const y = (j * 512) / 14, h = 512 / 14, v = 0.78 + p.r() * 0.34, c = `rgb(${188 * v},${98 * v},${68 * v})`; p.rect(i * w, y, w, h, c, 60, 215, 1); const g = p.h.createLinearGradient(i * w, 0, (i + 1) * w, 0); g.addColorStop(0, '#222'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, '#222'); p.h.fillStyle = g; p.h.fillRect(i * w, y, w, h - 3); const s = p.c.createLinearGradient(i * w, 0, (i + 1) * w, 0); s.addColorStop(0, 'rgba(40,12,4,.55)'); s.addColorStop(0.45, 'rgba(255,220,190,.16)'); s.addColorStop(1, 'rgba(40,12,4,.55)'); p.c.fillStyle = s; p.c.fillRect(i * w, y, w, h); p.c.fillStyle = 'rgba(30,10,4,.5)'; p.c.fillRect(i * w, y + h - 3, w, 3); } p.noise(260, 3, 22, '#3f3a2c', '#c9b98f', 0.12); },
  [L.flat]: (p) => { p.fill('#cfcac2', 128, 225, 1); p.noise(1300, 2, 40, '#8f8a82', '#eeeae2', 0.13, 0.015); for (let k = 0; k < 4; k++) p.rect(0, k * 128, 512, 2, '#a8a39b', 110, 220, 1); },
  [L.mosque]: (p) => { p.fill('#8f8778', 80, 215, 1); p.blocks(16, 4, 2.5, 0, 512, 224, 20); p.noise(900, 1, 12, '#a2947c', '#fff', 0.1, 0.02); p.stains(14, 0.14); four((x, y, k) => p.window(x + 92, y + 50, 72, 140, { arch: k > 1 ? 0 : 50, surround: 12, frame: '#d8d2c6', panes: [3, 5], sill: false })); },
  [L.lead]: (p) => { p.fill('#c4cace', 128, 120, 1); for (let i = 0; i < 8; i++) { const v = 190 + p.r() * 26; p.rect(i * 64 + 2, 0, 60, 512, `rgb(${v},${v + 3},${v + 6})`, 128, 120, 1); p.rect(i * 64 - 2, 0, 5, 512, '#e4e9ec', 235, 110, 1); } for (let j = 0; j < 4; j++) p.rect(0, j * 128, 512, 3, '#9aa2a8', 70, 140, 1); p.noise(600, 2, 26, '#8d969c', '#f0f4f6', 0.13); },
  [L.iron]: (p) => { p.c.clearRect(0, 0, 512, 512); const b = (x: number, y: number, w: number, h: number) => p.rect(x, y, w, h, '#262626', 220, 110, 0); b(0, 0, 512, 24); b(0, 476, 512, 20); b(0, 90, 512, 10); for (let i = 0; i < 16; i++) b(i * 32 + 11, 0, 10, 512); p.c.strokeStyle = '#262626'; p.c.lineWidth = 9; for (let i = 0; i < 8; i++) { p.c.beginPath(); p.c.arc(i * 64 + 32, 280, 25, 0, 7); p.c.stroke(); } },
  [L.wood]: (p) => { p.fill('#8a6a4c', 128, 190, 0.5); for (let y = 0; y < 512; y += 32) p.rect(0, y, 512, 2, '#4a3524', 60, 200, 0.4); p.noise(300, 2, 14, '#4a3524', '#c09a74', 0.12); },
};
export function packLayer(p: Painter, alb: Uint8Array, det: Uint8Array, layer: number, strength: number, keepAlpha = false) {
  const S = p.S, c = p.c.getImageData(0, 0, S, S).data, h = p.h.getImageData(0, 0, S, S).data, m = p.m.getImageData(0, 0, S, S).data, o = layer * S * S * 4; const k = strength * (S / 512);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const s = (y * S + x) * 4, t = o + ((S - 1 - y) * S + x) * 4, H = (X: number, Y: number) => h[(((Y + S) % S) * S + ((X + S) % S)) * 4], dx = ((H(x - 1, y) - H(x + 1, y)) / 255) * k, dy = ((H(x, y + 1) - H(x, y - 1)) / 255) * k, l = 1 / Math.hypot(dx, dy, 1);
    alb[t] = c[s]; alb[t + 1] = c[s + 1]; alb[t + 2] = c[s + 2]; alb[t + 3] = keepAlpha ? c[s + 3] : m[s + 2]; det[t] = (dx * l * 0.5 + 0.5) * 255; det[t + 1] = (dy * l * 0.5 + 0.5) * 255; det[t + 2] = m[s]; det[t + 3] = m[s + 1];
  }
}
export function toArrays(alb: Uint8Array, det: Uint8Array, S: number, n: number, aniso: number) {
  const mk = (d: Uint8Array, srgb: boolean) => { const t = new THREE.DataArrayTexture(d as any, S, S, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { albedo: mk(alb, true), detail: mk(det, false) };
}
export async function facadeTextures(S: number, aniso: number, onStep: (f: number) => void) {
  const alb = new Uint8Array(S * S * 4 * LAYERS), det = new Uint8Array(S * S * 4 * LAYERS);
  for (let i = 0; i < LAYERS; i++) { const p = new Painter(S, 101 + i * 17); PAINT[i](p); packLayer(p, alb, det, i, i === L.tile ? 2.2 : 1.7, i === L.iron); onStep((i + 1) / LAYERS); await new Promise((r) => setTimeout(r)); }
  return toArrays(alb, det, S, LAYERS, aniso);
}
/** Ground layers: 0 asphalt (4 m), 1 stone setts (2.4 m), 2 pavement slabs (3 m), 3 grass (4 m). */
export async function groundTextures(S: number, aniso: number) {
  const alb = new Uint8Array(S * S * 16), det = new Uint8Array(S * S * 16), P: ((p: Painter) => void)[] = [
    (p) => { p.fill('#5d5c5b', 128, 215, 1); p.noise(9000, 0.6, 2.4, '#3a3938', '#9a9895', 0.55, 0.12); p.noise(60, 20, 70, '#484746', '#73716e', 0.12); p.c.strokeStyle = 'rgba(28,27,26,.5)'; p.c.lineWidth = 1.6; for (let i = 0; i < 5; i++) { let x = p.r() * 512, y = p.r() * 512; p.c.beginPath(); p.c.moveTo(x, y); for (let k = 0; k < 9; k++) p.c.lineTo((x += (p.r() - 0.5) * 60), (y += (p.r() - 0.4) * 40)); p.c.stroke(); } },
    (p) => { p.fill('#4c463f', 20, 225, 1); const n = 20, c = 512 / n; for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) { const v = 128 + p.r() * 62, w = c - 3, x = i * c + (j % 2) * c * 0.5, y = j * c; const t = p.r(); p.shape((g) => (g as any).roundRect(x + 1.5, y + 1.5, w, w, 5), `rgb(${v * (1 + t * 0.05)},${v * 0.97},${v * (0.93 - t * 0.04)})`, 130 + p.r() * 90, 170 + p.r() * 40, 1); p.c.fillStyle = 'rgba(255,250,235,.10)'; p.c.fillRect(x + 4, y + 3, w - 8, 5); } p.noise(1600, 0.6, 3, '#2e2a25', '#e2d9c8', 0.16, 0.03); p.noise(40, 20, 60, '#3a342c', '#b8ac98', 0.12); },
    (p) => { p.fill('#8b857b', 60, 215, 1); const n = 6, c = 512 / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = 176 + p.r() * 28; p.rect(i * c + 1.5, j * c + 1.5, c - 3, c - 3, `rgb(${v},${v * 0.98},${v * 0.94})`, 150 + p.r() * 26, 200, 1); } p.noise(3000, 0.6, 3, '#7d766a', '#fff', 0.2, 0.03); p.noise(50, 20, 70, '#6e675c', '#efe8da', 0.12); },
    (p) => { p.fill('#5e7340', 128, 240, 1); for (let i = 0; i < 16000; i++) { const x = p.r() * 512, y = p.r() * 512, v = 0.65 + p.r() * 0.7; p.c.strokeStyle = `rgba(${100 * v},${126 * v},${62 * v},.6)`; p.c.lineWidth = 1.2; p.c.beginPath(); p.c.moveTo(x, y); p.c.lineTo(x + (p.r() - 0.5) * 6, y - 3 - p.r() * 7); p.c.stroke(); } p.noise(1200, 1, 5, '#2f3d1d', '#a5b574', 0.2, 0.1); },
  ];
  for (let i = 0; i < 4; i++) { const p = new Painter(S, 900 + i); P[i](p); packLayer(p, alb, det, i, i === 1 ? 2.2 : 1.2); await new Promise((r) => setTimeout(r)); }
  return toArrays(alb, det, S, 4, aniso);
}
