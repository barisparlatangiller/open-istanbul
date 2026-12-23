/**
 * Teaching model of earthquake shaking. Pure maths, no graphics.
 * Every building is reduced to one damped oscillator whose period follows the rule of thumb T = 0.1 s per storey.
 * It shows why low and tall buildings react differently. It says nothing about damage or the safety of a real building:
 * that needs structure, material, age and soil data this project does not have.
 */
export const BINS = 13, DT = 0.01, DAMP = 0.05;
export const LEVELS = [{ id: 'q1', pga: 0.05 }, { id: 'q2', pga: 0.15 }, { id: 'q3', pga: 0.3 }, { id: 'q4', pga: 0.5 }] as const;
export const period = (floors: number) => 0.1 * Math.max(1, Math.min(BINS - 1, floors));
/** Relative displacement of a linear oscillator under ground acceleration (Newmark, average acceleration). */
export function respond(ag: Float32Array, T: number, dt = DT, z = DAMP): Float32Array {
  const w = (2 * Math.PI) / T, k = w * w, c = 2 * z * w, K = k + (2 * c) / dt + 4 / (dt * dt), u = new Float32Array(ag.length); let d = 0, v = 0, a = -ag[0];
  for (let i = 1; i < ag.length; i++) { const p = -ag[i] + (4 / (dt * dt)) * d + (4 / dt) * v + a + c * ((2 / dt) * d + v), n = p / K, v1 = (2 / dt) * (n - d) - v; a = (4 / (dt * dt)) * (n - d) - (4 / dt) * v - a; d = n; v = v1; u[i] = n; }
  return u;
}
/** Synthetic ground motion: many waves with a Kanai-Tajimi spectrum inside a rise-hold-decay envelope, scaled to the wanted peak (m/s²). */
export function groundMotion(peak: number, seed: number, dur = 34): Float32Array {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), n = Math.round(dur / DT), a = new Float32Array(n), wg = 15, zg = 0.6;
  for (let k = 0; k < 90; k++) { const w = 2 * Math.PI * (0.25 + (k / 90) * 9.5 + r() * 0.1), q = (w / wg) ** 2, g = Math.sqrt((1 + 4 * zg * zg * q) / ((1 - q) ** 2 + 4 * zg * zg * q)) * Math.min(1, (w / 3) ** 2), ph = r() * 6.2832; for (let i = 0; i < n; i++) a[i] += g * Math.sin(w * i * DT + ph); }
  let m = 0; for (let i = 0; i < n; i++) { const t = i * DT; a[i] *= t < 5 ? (t / 5) ** 2 : t < 15 ? 1 : Math.exp(-0.22 * (t - 15)); m = Math.max(m, Math.abs(a[i])); } for (let i = 0; i < n; i++) a[i] *= peak / m; return a;
}
export interface QuakeRun { synthetic: boolean; pga: number; ax: Float32Array; ay: Float32Array; ux: Float32Array[]; uy: Float32Array[]; peak: number[]; dur: number }
/** Shake every storey count with two horizontal ground motions in m/s². */
export function run(ax: Float32Array, ay: Float32Array, synthetic: boolean): QuakeRun {
  const ux: Float32Array[] = [], uy: Float32Array[] = [], peak: number[] = []; let g = 0; for (let i = 0; i < ax.length; i++) g = Math.max(g, Math.abs(ax[i]), Math.abs(ay[i]));
  for (let b = 0; b < BINS; b++) { ux.push(respond(ax, period(b))); uy.push(respond(ay, period(b))); let m = 0; for (let i = 0; i < ax.length; i++) m = Math.max(m, Math.hypot(ux[b][i], uy[b][i])); peak.push(m); } return { synthetic, pga: g / 9.81, ax, ay, ux, uy, peak, dur: ax.length * DT };
}
/** Teaching motion with a chosen peak; not tied to any earthquake. */
export const simulate = (pga: number, seed = 1999): QuakeRun => run(groundMotion(pga * 9.81, seed), groundMotion(pga * 9.81 * 0.8, seed + 77), true);
