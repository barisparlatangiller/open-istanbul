import { describe, expect, it } from 'vitest';
import { DT, groundMotion, respond, simulate } from '../../src/sim/quake';
describe('earthquake model', () => {
  it('matches the textbook steady state at resonance: a / (2 z w²)', () => { const T = 0.5, w = (2 * Math.PI) / T, a = Float32Array.from({ length: 4000 }, (_, i) => Math.sin(w * i * DT)), u = respond(a, T), m = Math.max(...u.slice(3000)); expect(m / (1 / (2 * 0.05 * w * w))).toBeGreaterThan(0.94); expect(m / (1 / (2 * 0.05 * w * w))).toBeLessThan(1.02); });
  it('follows a slow push like a spring: a / w²', () => { const u = respond(new Float32Array(3000).fill(1), 0.3), w = (2 * Math.PI) / 0.3; expect(Math.abs(u[2999])).toBeCloseTo(1 / (w * w), 5); });
  it('reaches the requested peak and fades out', () => { const a = groundMotion(3, 5); expect(Math.max(...a.map(Math.abs))).toBeCloseTo(3, 4); expect(Math.max(...a.slice(-100).map(Math.abs))).toBeLessThan(0.15); });
  it('scales linearly and sways taller buildings further', () => { const a = simulate(0.1), b = simulate(0.2); expect(b.peak[5] / a.peak[5]).toBeCloseTo(2, 3); expect(a.peak[8]).toBeGreaterThan(a.peak[1] * 3); });
});
