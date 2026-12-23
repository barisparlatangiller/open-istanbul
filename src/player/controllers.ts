import { clamp, wrap } from '../core/geo';
import type { Body, CollisionWorld, SurfaceKind } from '../physics/world';
export interface Input { f: number; s: number; fast: boolean; action: boolean; brake: boolean; up: number }
export const noInput = (): Input => ({ f: 0, s: 0, fast: false, action: false, brake: false, up: 0 });

/** On-foot controller. heading: 0 = east, counter-clockwise. */
export class Walker {
  body: Body = { x: 0, y: 0, z: 0, r: 0.32, deck: null }; vx = 0; vy = 0; vz = 0; grounded = true; dist = 0;
  constructor(private w: CollisionWorld) {}
  place(x: number, y: number) { const z = this.w.ground(x, y, 1e3); Object.assign(this.body, { x, y, z: z.z, deck: z.deck }); this.vx = this.vy = this.vz = 0; }
  update(dt: number, yaw: number, i: Input) {
    const b = this.body, l = Math.hypot(i.f, i.s) || 1, sp = (i.fast ? 4.6 : 1.9) * Math.min(1, Math.hypot(i.f, i.s)), c = Math.cos(yaw), s = Math.sin(yaw);
    const tx = ((i.f * c + i.s * s) / l) * sp, ty = ((i.f * s - i.s * c) / l) * sp, k = 1 - Math.exp(-dt * (this.grounded ? 12 : 2)); this.vx += (tx - this.vx) * k; this.vy += (ty - this.vy) * k;
    const x0 = b.x, y0 = b.y; this.w.move(b, this.vx * dt, this.vy * dt); this.dist += Math.hypot(b.x - x0, b.y - y0);
    if (i.action && this.grounded) { this.vz = 4.2; this.grounded = false; }
    const g = this.w.ground(b.x, b.y, b.z); this.vz -= 9.81 * dt; b.z += this.vz * dt; b.deck = g.deck;
    if (b.z <= g.z || (this.grounded && b.z - g.z < 0.35 && this.vz <= 0)) { b.z = g.z; this.vz = 0; this.grounded = true; } else this.grounded = false;
  }
  get speed() { return Math.hypot(this.vx, this.vy); }
}

const CRR: Record<SurfaceKind, number> = { asphalt: 0.006, deck: 0.006, paving: 0.011, stone: 0.016, grass: 0.05, steps: 0.12, water: 1 };
/** Bicycle: rider power against air drag, rolling resistance by surface and gravity on the slope. */
export class Bicycle {
  body: Body = { x: 0, y: 0, z: 0, r: 0.42, deck: null }; v = 0; heading = 0; steer = 0; lean = 0; pitch = 0; crank = 0; surface: SurfaceKind = 'asphalt'; crash = 0; dist = 0; private touching = false;
  readonly mass = 88; readonly wheelbase = 1.05;
  constructor(private w: CollisionWorld) {}
  place(x: number, y: number, h: number) { const z = this.w.ground(x, y, 1e3); Object.assign(this.body, { x, y, z: z.z, deck: z.deck }); this.v = 0; this.heading = h; this.steer = this.lean = 0; }
  update(dt: number, i: Input) {
    const b = this.body, v = this.v, hx = Math.cos(this.heading), hy = Math.sin(this.heading), g = 9.81;
    const zf = this.w.ground(b.x + hx * 0.6, b.y + hy * 0.6, b.z + 0.3).z, zr = this.w.ground(b.x - hx * 0.6, b.y - hy * 0.6, b.z + 0.3).z; const slope = clamp((zf - zr) / 1.2, -0.5, 0.5);
    this.pitch += (Math.atan(slope) - this.pitch) * (1 - Math.exp(-dt * 10)); this.surface = this.w.surface(b.x, b.y, b.deck);
    let F = 0; if (i.f > 0) F += Math.min((i.fast ? 650 : 300) / Math.max(0.7, v), i.fast ? 420 : 300) * i.f;
    F -= 0.5 * 1.225 * 0.5 * v * Math.abs(v) + this.mass * g * Math.sin(Math.atan(slope));
    let nv = v + (F / this.mass) * dt; const res = (CRR[this.surface] * g + ((i.f < 0 && v > 0.05) || i.brake || i.action ? 5.2 : 0)) * dt; nv = Math.abs(nv) <= res ? 0 : nv - Math.sign(nv) * res;
    if (i.f < 0 && v <= 0.05) nv = -0.9; else if (i.f === 0 && nv < 0) nv = Math.max(nv, -2);
    if (i.f > 0 && nv < 0.8) nv = Math.max(nv, Math.min(0.8, v + 2 * dt)); // too steep to ride: push the bike
    if (this.surface === 'steps') nv = clamp(nv, -1, 2.2);
    this.v = clamp(nv, -2, 17);
    const lim = clamp(0.62 / (1 + Math.abs(this.v) * 0.23), 0.05, 0.62); this.steer += (-i.s * lim - this.steer) * (1 - Math.exp(-dt * 7));
    const w = (this.v / this.wheelbase) * Math.tan(this.steer); this.heading = wrap(this.heading + w * dt); this.lean += (clamp(Math.atan((this.v * w) / g), -0.6, 0.6) - this.lean) * (1 - Math.exp(-dt * 8));
    const x0 = b.x, y0 = b.y, want = Math.abs(this.v) * dt; this.crash = 0;
    if (this.w.move(b, Math.cos(this.heading) * this.v * dt, Math.sin(this.heading) * this.v * dt)) {
      const ax = b.x - x0, ay = b.y - y0, r = want > 1e-5 ? clamp(Math.hypot(ax, ay) / want, 0, 1) : 1;
      if (r < 0.25) { // head-on: stop, and while still pushing let the front wheel slip toward the open side
        const px = b.x - (x0 + Math.cos(this.heading) * this.v * dt), py = b.y - (y0 + Math.sin(this.heading) * this.v * dt), cr = Math.cos(this.heading) * py - Math.sin(this.heading) * px; this.crash = Math.abs(this.v); this.v = 0; if (i.f > 0) this.heading = wrap(this.heading + (Math.sign(cr) || 1) * 1.6 * dt);
      }
      else { // glancing contact: lose speed once, then scrape along the wall and follow it
        if (!this.touching) { this.crash = Math.abs(this.v) * (1 - r); this.v *= r; }
        const dir = Math.atan2(ay, ax) + (this.v < 0 ? Math.PI : 0), d = wrap(dir - this.heading); if (Math.abs(d) < 1.3) this.heading = wrap(this.heading + d * Math.min(1, dt * 9)); this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 1.5 * dt);
      }
      this.touching = true;
    }
    else this.touching = false;
    this.dist += Math.hypot(b.x - x0, b.y - y0); this.crank += i.f > 0 ? this.v * dt * 1.2 : 0;
    const gr = this.w.ground(b.x, b.y, b.z + 0.1); b.deck = gr.deck; b.z = gr.z;
  }
}
export class Flyer {
  x = 0; y = 0; z = 120; vx = 0; vy = 0; vz = 0; constructor(private w: CollisionWorld) {}
  update(dt: number, yaw: number, pitch: number, i: Input) {
    const sp = (i.fast ? 130 : 42) * clamp(this.z / 90, 0.35, 2.2), cp = Math.cos(pitch), c = Math.cos(yaw), s = Math.sin(yaw), k = 1 - Math.exp(-dt * 4);
    this.vx += ((i.f * c * cp + i.s * s) * sp - this.vx) * k; this.vy += ((i.f * s * cp - i.s * c) * sp - this.vy) * k; this.vz += ((i.f * Math.sin(pitch) + i.up) * sp - this.vz) * k;
    const g = this.w.m.grid; this.x = clamp(this.x + this.vx * dt, g.minX - 900, g.minX + g.nx * g.chunk + 1400); this.y = clamp(this.y + this.vy * dt, g.minY - 900, g.minY + g.ny * g.chunk + 900);
    this.z = clamp(this.z + this.vz * dt, this.w.h.at(this.x, this.y) + 3, 900);
  }
  get speed() { return Math.hypot(this.vx, this.vy, this.vz); }
}
