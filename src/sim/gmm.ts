/**
 * Ground motion model of Boore, Stewart, Seyhan and Atkinson (2014, Earthquake Spectra 30(3)), strike-slip, no basin or regional terms.
 * Written from the published equations for the "build your own scenario" screen; checked against OpenQuake in tests/unit/science.test.ts.
 */
export type Measure = 'PGA' | 'PGV' | 'SA(0.3)' | 'SA(1.0)';
export const MEASURES: Measure[] = ['PGA', 'PGV', 'SA(0.3)', 'SA(1.0)'];
interface C { e1: number; e4: number; e5: number; e6: number; Mh: number; c1: number; c2: number; c3: number; h: number; c: number; Vc: number; f4: number; f5: number; R1: number; R2: number; DfR: number; DfV: number; p1: number; p2: number; t1: number; t2: number }
const K = ['e1', 'e4', 'e5', 'e6', 'Mh', 'c1', 'c2', 'c3', 'h', 'c', 'Vc', 'f4', 'f5', 'R1', 'R2', 'DfR', 'DfV', 'p1', 'p2', 't1', 't2'] as const, row = (...v: number[]) => Object.fromEntries(K.map((k, i) => [k, v[i]])) as unknown as C;
const T: Record<Measure, C> = {
  PGA: row(0.4856, 1.431, 0.05053, -0.1662, 5.5, -1.134, 0.1917, -0.008088, 4.5, -0.6, 1500, -0.15, -0.00701, 110, 270, 0.1, 0.07, 0.695, 0.495, 0.398, 0.348),
  PGV: row(5.078, 1.073, -0.1536, 0.2252, 6.2, -1.243, 0.1489, -0.00344, 5.3, -0.84, 1300, -0.1, -0.00844, 105, 272, 0.082, 0.08, 0.644, 0.552, 0.401, 0.346),
  'SA(0.3)': row(1.2401, 0.95676, -0.1959, -0.092855, 6.14, -1.0948, 0.13388, -0.005475, 4.93, -0.84165, 1308.47, -0.21912, -0.0067, 103.15, 268.59, 0.138, 0.05, 0.675, 0.561, 0.363, 0.229),
  'SA(1.0)': row(0.4218, 1.5004, -0.18983, 0.17895, 6.2, -1.193, 0.10248, -0.00121, 5.74, -1.05, 1109.95, -0.10521, -0.00844, 116.39, 270, 0.098, 0.02, 0.553, 0.625, 0.498, 0.298),
};
const rock = (k: C, m: number, r: number) => { const d = m - k.Mh, R = Math.hypot(r, k.h); return k.e1 + (d <= 0 ? k.e4 * d + k.e5 * d * d : k.e6 * d) + (k.c1 + k.c2 * (m - 4.5)) * Math.log(R) + k.c3 * (R - 1); };
const ramp = (m: number, a: number, b: number) => a + (b - a) * Math.min(1, Math.max(0, m - 4.5));
/** Median and total log standard deviation. Units: g, PGV in cm/s. r = Joyner-Boore distance in km. */
export function bssa14(im: Measure, mw: number, r: number, vs30: number): { median: number; sigma: number } {
  const k = T[im], pr = Math.exp(rock(T.PGA, mw, r)), f2 = k.f4 * (Math.exp(k.f5 * (Math.min(vs30, 760) - 360)) - Math.exp(k.f5 * 400)), site = k.c * Math.log(Math.min(vs30, k.Vc) / 760) + f2 * Math.log((pr + 0.1) / 0.1);
  let phi = ramp(mw, k.p1, k.p2); if (r > k.R2) phi += k.DfR; else if (r > k.R1) phi += (k.DfR * Math.log(r / k.R1)) / Math.log(k.R2 / k.R1); if (vs30 <= 225) phi -= k.DfV; else if (vs30 <= 300) phi -= (k.DfV * Math.log(300 / vs30)) / Math.log(300 / 225);
  return { median: Math.exp(rock(k, mw, r) + site), sigma: Math.hypot(phi, ramp(mw, k.t1, k.t2)) };
}
/**
 * Typical felt intensity (Modified Mercalli) for a ground motion: Worden et al. (2012, BSSA 102(1)), relations for California without distance terms.
 * Intensity describes the effect at a place; magnitude describes the size of the earthquake.
 */
export function mmi(pgaG: number, pgv: number): number {
  const a = Math.log10(Math.max(1e-6, pgaG * 980.665)), v = Math.log10(Math.max(1e-6, pgv)), A = a <= 1.57 ? 1.78 + 1.55 * a : -1.6 + 3.7 * a, V = v <= 0.53 ? 3.78 + 1.47 * v : 2.89 + 3.16 * v; return Math.min(10, Math.max(1, (A + V) / 2));
}
export const roman = (v: number) => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][Math.min(9, Math.max(0, Math.round(v) - 1))];
