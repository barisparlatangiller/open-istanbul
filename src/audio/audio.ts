export interface SoundState { mode: string; speed: number; alt: number; coast: number; moving: boolean; pedalling: boolean; stone: boolean; ferry: number; night: number; quake: number }
/** All sound is synthesised in the browser: wind, water, gulls, tyres, freewheel, footsteps, distant ferry horn. No audio files. */
export class Soundscape {
  private c: AudioContext | null = null; private out!: GainNode; private noise!: AudioBuffer; private ch: Record<string, { g: GainNode; f: BiquadFilterNode }> = {}; volume = 0.6; muted = false; private next = 2; private step = 0; private tick = 0;
  start() {
    if (this.c) { void this.c.resume(); return; }
    const C = (this.c = new AudioContext()); this.out = C.createGain(); this.out.gain.value = 0; this.out.connect(C.destination); this.apply(); this.noise = C.createBuffer(1, C.sampleRate * 3, C.sampleRate);
    const d = this.noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.1; d[i] = b * 2.2 + (Math.random() * 2 - 1) * 0.12; }
    for (const [k, t, f, q] of [['wind', 'bandpass', 420, 0.5], ['sea', 'lowpass', 520, 0.3], ['tyre', 'bandpass', 900, 0.8], ['city', 'lowpass', 190, 0.4], ['quake', 'lowpass', 75, 0.7]] as const) {
      const s = C.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.3; const F = C.createBiquadFilter(); F.type = t; F.frequency.value = f; F.Q.value = q; const g = C.createGain(); g.gain.value = 0; s.connect(F).connect(g).connect(this.out); s.start(); this.ch[k] = { g, f: F };
    }
  }
  apply() { if (this.c) this.out.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.c.currentTime, 0.05); }
  private set(k: string, v: number, f?: number) { const c = this.ch[k], t = this.c!.currentTime; c.g.gain.setTargetAtTime(v, t, 0.15); if (f) c.f.frequency.setTargetAtTime(f, t, 0.15); }
  private burst(f: number, g: number, len: number, type: BiquadFilterType = 'bandpass') {
    const C = this.c!, s = C.createBufferSource(), F = C.createBiquadFilter(), G = C.createGain(), t = C.currentTime; s.buffer = this.noise; F.type = type; F.frequency.value = f; F.Q.value = 1.4; G.gain.setValueAtTime(g, t); G.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(F).connect(G).connect(this.out); s.start(t, Math.random() * 2, len);
  }
  private tone(freqs: [number, number][], g: number) {
    const C = this.c!, o = C.createOscillator(), G = C.createGain(), t = C.currentTime, e = freqs[freqs.length - 1][0]; o.type = 'sawtooth'; freqs.forEach(([dt, f], i) => (i ? o.frequency.exponentialRampToValueAtTime(f, t + dt) : o.frequency.setValueAtTime(f, t)));
    G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(g, t + 0.05); G.gain.setValueAtTime(g, t + e * 0.6); G.gain.linearRampToValueAtTime(0, t + e); o.connect(G).connect(this.out); o.start(t); o.stop(t + e + 0.05);
  }
  update(dt: number, s: SoundState) {
    if (!this.c || this.muted || this.c.state !== 'running') return; const near = Math.max(0, 1 - s.coast / 160);
    this.set('wind', Math.min(0.32, 0.015 + s.speed * 0.011 + s.alt * 0.0006), 300 + s.speed * 28); this.set('sea', near * 0.22 * (s.alt > 60 ? 0.3 : 1)); this.set('city', s.alt > 120 ? 0.05 : 0.14 * (1 - s.night * 0.5)); this.set('quake', Math.min(2.4, s.quake * 9)); this.set('tyre', s.mode === 'bike' ? Math.min(0.13, s.speed * (s.stone ? 0.016 : 0.007)) : 0, s.stone ? 620 : 1100);
    if (s.mode === 'walk' && s.moving) { this.step += s.speed * dt; if (this.step > (s.speed > 3 ? 1.35 : 0.78)) { this.step = 0; this.burst(s.stone ? 1500 : 800, 0.1, 0.07); this.burst(160, 0.16, 0.06, 'lowpass'); } }
    if (s.mode === 'bike' && s.speed > 1 && !s.pedalling) { this.tick += s.speed * dt; if (this.tick > 0.16) { this.tick = 0; this.burst(4200, 0.022, 0.012, 'highpass'); } }
    this.next -= dt; if (this.next > 0) return; this.next = 3 + Math.random() * 9;
    if (Math.random() < 0.35 + near * 0.5 && s.night < 0.6) { const b = 900 + Math.random() * 500, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) setTimeout(() => !this.muted && this.tone([[0, b], [0.08, b * 1.35], [0.32, b * 0.8]], 0.016 + near * 0.022), i * 330); }
    else if (s.ferry < 900 && Math.random() < 0.3) this.tone([[0, 148], [1.7, 146]], 0.09 * Math.max(0.15, 1 - s.ferry / 900));
  }
}
