/** Precomputed scenarios written by engines/openquake. This file only reads, checks and samples them. */
import { DT, run, type QuakeRun } from './quake';
import { MEASURES, type Measure } from './gmm';
export type Stat = 'median' | 'p16' | 'p84' | `s${number}`;
export interface Field { unit: string; median: number[]; p16: number[]; p84: number[]; samples: number[][]; tower: { median: number; p16: number; p84: number; models: Record<string, number>; sigma: Record<string, number> } }
export interface SiteCase { imt: Record<Measure, Field>; spectrum: { T: number[]; sa: number[]; fit: number[]; pga_fit: number }; d595: number; motion: { dt: number; scale: number; x: string; y: string } }
export interface Grid { nx: number; ny: number; step: number; x0: number; y0: number }
export interface Scenario { schema: string; kind: 'computed'; id: string; mag: number; tr: string; en: string; why_tr: string; why_en: string; grid: Grid; vs30: Record<string, SiteCase>; manifest: Record<string, any> }
export interface ScenarioRef { id: string; mag: number; tr: string; en: string; rrup: number }
export const MANIFEST_KEYS = ['run_id', 'scenario_id', 'timestamp', 'geographic_extent', 'model_name', 'model_version', 'code_commit', 'input_data_versions', 'model_parameters', 'random_seed', 'sample_count', 'computational_environment', 'output_artifacts', 'scientific_validation_status', 'uncertainty_description', 'known_limitations'];
const UNIT: Record<Measure, string> = { PGA: 'g', PGV: 'cm/s', 'SA(0.3)': 'g', 'SA(1.0)': 'g' }, MAX: Record<Measure, number> = { PGA: 5, PGV: 500, 'SA(0.3)': 10, 'SA(1.0)': 10 };
/** Returns every problem found. The app refuses a scenario with problems rather than drawing doubtful numbers. */
export function checkScenario(s: any): string[] {
  const e: string[] = [], n = s?.grid?.nx * s?.grid?.ny; if (s?.schema !== 'galata-scenario/1' || s?.kind !== 'computed') return ['unknown schema'];
  for (const k of MANIFEST_KEYS) if (s.manifest?.[k] === undefined || s.manifest[k] === '') e.push(`manifest.${k} missing`); if (!(s.mag >= 4 && s.mag <= 9)) e.push('magnitude out of range'); if (!Object.keys(s.vs30 ?? {}).length) e.push('no ground class');
  for (const [v, c] of Object.entries<SiteCase>(s.vs30 ?? {})) {
    for (const m of MEASURES) {
      const f = c.imt?.[m]; if (!f) { e.push(`${v} ${m} missing`); continue; } if (f.unit !== UNIT[m]) e.push(`${v} ${m} unit ${f.unit}`);
      for (const [k, a] of [['median', f.median], ['p16', f.p16], ['p84', f.p84], ...f.samples.map((q, i) => [`s${i}`, q])] as [string, number[]][]) { if (a.length !== n) e.push(`${v} ${m} ${k} length`); if (!a.every((x) => Number.isFinite(x) && x > 0 && x < MAX[m])) e.push(`${v} ${m} ${k} bad value`); }
      if (!f.median.every((x, i) => f.p16[i] < x && x < f.p84[i])) e.push(`${v} ${m} percentiles out of order`);
    }
    if (c.motion?.dt !== DT) e.push(`${v} motion step`);
  }
  return e;
}
export function decode(b64: string, k: number): Float32Array { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const q = new Int16Array(u.buffer); return Float32Array.from(q, (v) => v * k); }
export const values = (f: Field, s: Stat) => (s === 'median' || s === 'p16' || s === 'p84' ? f[s] : f.samples[+s.slice(1)]);
/** Bilinear value at a point in local metres. */
export function at(g: Grid, v: number[], x: number, y: number) { const u = Math.min(g.nx - 1.001, Math.max(0, (x - g.x0) / g.step)), w = Math.min(g.ny - 1.001, Math.max(0, (y - g.y0) / g.step)), i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, q = (p: number, r: number) => v[r * g.nx + p]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }
export function scenarioRun(s: Scenario, vs: string, stat: Stat): QuakeRun { const c = s.vs30[vs], f = c.imt.PGA, k = at(s.grid, values(f, stat), 0, 0) / at(s.grid, f.median, 0, 0); return run(decode(c.motion.x, c.motion.scale * 9.81 * k), decode(c.motion.y, c.motion.scale * 9.81 * k), false); }
