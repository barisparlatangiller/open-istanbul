export type Level = 'low' | 'medium' | 'high' | 'ultra';
export interface Preset { pr: number; shadow: number; near: number; props: number; view: number; reflect: boolean; tex: number; ext: number; backdrop: number; fog: number; people: number; cars: number; post: boolean }
export const PRESETS: Record<Level, Preset> = {
  low: { pr: 0.85, shadow: 1024, near: 90, props: 110, view: 900, reflect: false, tex: 256, ext: 90, backdrop: 0.45, fog: 0.00042, people: 24, cars: 8, post: false },
  medium: { pr: 1, shadow: 2048, near: 170, props: 190, view: 1600, reflect: false, tex: 256, ext: 120, backdrop: 0.8, fog: 0.00026, people: 60, cars: 20, post: false },
  high: { pr: 1.5, shadow: 2048, near: 280, props: 260, view: 5000, reflect: true, tex: 512, ext: 140, backdrop: 1, fog: 0.0002, people: 130, cars: 36, post: true },
  ultra: { pr: 2, shadow: 4096, near: 460, props: 420, view: 5000, reflect: true, tex: 512, ext: 200, backdrop: 1, fog: 0.00018, people: 210, cars: 54, post: true },
};
const ORDER: Level[] = ['low', 'medium', 'high', 'ultra'];
/** Auto quality: watches the median frame time and steps down when it stays slow, or up once when there is clear headroom. */
export class AutoQuality {
  private t: number[] = []; private since = 0; private ups = 0; level: Level;
  constructor(mobile: boolean) { this.level = mobile ? 'low' : 'high'; }
  frame(dt: number): Level | null {
    if (dt > 0.5) return null; this.t.push(dt); this.since += dt; if (this.since < 4 || this.t.length < 30) return null; const m = this.t.slice().sort((a, b) => a - b)[this.t.length >> 1]; this.t = []; this.since = 0; const i = ORDER.indexOf(this.level);
    if (m > 1 / 36 && i > 0) return (this.level = ORDER[i - 1]); if (m < 1 / 57 && i < 2 && this.ups < 1) { this.ups++; return (this.level = ORDER[i + 1]); } return null;
  }
}
export class FrameStats { private a: number[] = []; push(dt: number) { this.a.push(dt); if (this.a.length > 120) this.a.shift(); } get fps() { return this.a.length ? this.a.length / this.a.reduce((x, y) => x + y, 0) : 0; } get p95() { const s = this.a.slice().sort((x, y) => x - y); return (s[Math.floor(s.length * 0.95)] ?? 0) * 1000; } }
