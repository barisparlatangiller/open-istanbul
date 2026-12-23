import * as THREE from 'three';
import { rand } from '../buildings/textures';
/** Weather is one small state vector. Every visual system reads it; add a preset here to add a kind of weather. */
export interface Wx { cloud: number; fog: number; wet: number; snow: number; rain: number; flakes: number; wind: number; cold: number }
export type WxName = 'clear' | 'partly' | 'overcast' | 'rain' | 'snow' | 'fog';
export const PRESETS_WX: Record<WxName, Wx> = {
  clear: { cloud: 0.12, fog: 1, wet: 0, snow: 0, rain: 0, flakes: 0, wind: 0.3, cold: 0 },
  partly: { cloud: 0.5, fog: 1.1, wet: 0, snow: 0, rain: 0, flakes: 0, wind: 0.5, cold: 0 },
  overcast: { cloud: 0.95, fog: 1.7, wet: 0.12, snow: 0, rain: 0, flakes: 0, wind: 0.6, cold: 0.3 },
  rain: { cloud: 1, fog: 3, wet: 1, snow: 0, rain: 1, flakes: 0, wind: 0.8, cold: 0.5 },
  snow: { cloud: 1, fog: 4.5, wet: 0.3, snow: 1, rain: 0, flakes: 1, wind: 0.45, cold: 1 },
  fog: { cloud: 0.97, fog: 34, wet: 0.35, snow: 0, rain: 0, flakes: 0, wind: 0.1, cold: 0.6 },
};
export const wxU = { uWx: { value: new THREE.Vector4() }, uWxT: { value: 0 }, uWind: { value: 0.3 } };
/** Shared surface response: rain darkens and polishes, snow settles on what faces up, clouds drift their shadows over the city. */
export const WX_GLSL = /* glsl */ `
uniform vec4 uWx;uniform float uWxT;
float wh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
void wxSurface(inout vec3 c,inout float ro,inout float flat_,vec3 p,float up,float road){
 float cs=smoothstep(.45,.7,wn(p.xz*.0042+uWxT*.012)*.65+wn(p.xz*.011-uWxT*.02)*.35);c*=1.-uWx.z*cs*.42;
 if(uWx.x>.01){float pud=smoothstep(.56,.68,wn(p.xz*.42)*.7+wn(p.xz*1.7)*.3)*smoothstep(.9,.98,up);c*=mix(1.,mix(.72,.5,max(up,0.)),uWx.x);ro=mix(ro,mix(max(.22,ro*.5),.04,pud),uWx.x*max(.35,up));flat_=max(flat_,pud*uWx.x);}
 if(uWx.y>.01){float n=wn(p.xz*1.3)*.5+wn(p.xz*5.)*.25+wn(p.xz*.21)*.35;float k=smoothstep(.35,.75,up)*smoothstep(1.02-uWx.y*(1.-road*.42),1.25-uWx.y*(1.-road*.42),n+.42)*smoothstep(0.,.3,uWx.y);c=mix(c,vec3(.86,.89,.95)*(.93+.09*wn(p.xz*9.)),k);ro=mix(ro,.82,k);flat_=max(flat_,k*.75);}
}`;
const LIVE: [number[], WxName][] = [[[0, 1], 'clear'], [[2], 'partly'], [[3], 'overcast'], [[45, 48], 'fog'], [[71, 73, 75, 77, 85, 86], 'snow']];
/** Current conditions from Open-Meteo (CC BY 4.0, no key, no user data sent beyond the request itself). Only called when the user picks "live". */
export async function liveWeather(lat: number, lon: number): Promise<{ name: WxName; wx: Wx; temp: number; at: string }> {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m&timezone=Europe%2FIstanbul`); if (!r.ok) throw new Error(String(r.status)); const c = (await r.json()).current;
  const name = LIVE.find(([l]) => l.includes(c.weather_code))?.[1] ?? 'rain', wx = { ...PRESETS_WX[name], wind: Math.min(1.2, c.wind_speed_10m / 40), cold: Math.max(0, Math.min(1, (10 - c.temperature_2m) / 10)) }; if (name !== 'rain' && name !== 'snow' && name !== 'fog') wx.cloud = Math.max(0.05, c.cloud_cover / 100); return { name, wx, temp: c.temperature_2m, at: String(c.time).slice(11, 16) };
}
/** Falling rain and snow, plus breath in cold air. Particles wrap around the camera, so their number stays constant. */
export class Precipitation {
  group = new THREE.Group(); private rain: THREE.LineSegments; private snow: THREE.Points; private breath: THREE.Points; private u = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uA: { value: 0 }, uB: { value: 0 }, uL: { value: new THREE.Color() }, uW: wxU.uWind, uPx: { value: 1 } }; private bi = 0; private ba: { v: THREE.Vector3; t: number }[] = []; private bt = 0;
  constructor() {
    const r = rand(9), N = 7000, P: number[] = [], E: number[] = []; for (let i = 0; i < N; i++) { const x = r() * 36, y = r() * 24, z = r() * 36; P.push(x, y, z, x, y, z); E.push(0, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(E, 1));
    const W = 'uniform float uT;uniform vec3 uC;uniform float uW;vec3 wrap(vec3 p,vec3 v){vec3 s=vec3(36.,24.,36.);return mod(p+v*uT-uC,s)-s*.5+uC;}', mk = (vs: string, fs: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: W + vs, fragmentShader: fs });
    this.rain = new THREE.LineSegments(g, mk('attribute float e;varying float vA;void main(){vec3 v=vec3(uW*2.2,-9.5,uW*.8);vec3 p=wrap(position,v)-v*e*.045;vA=(1.-e)*smoothstep(18.,6.,length(p-uC));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', 'uniform float uA;uniform vec3 uL;varying float vA;void main(){gl_FragColor=vec4(uL,vA*uA*.42);}'));
    const S: number[] = []; for (let i = 0; i < 9000; i++) S.push(r() * 36, r() * 24, r() * 36); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(S, 3));
    this.snow = new THREE.Points(sg, mk('uniform float uPx;varying float vA;void main(){float k=fract(position.x*7.7);vec3 p=wrap(position,vec3(uW*1.4,-1.-k*.5,uW*.5));p.xz+=vec2(sin(uT*1.3+position.y*3.),cos(uT*1.1+position.x*3.))*.22;vA=smoothstep(18.,8.,length(p-uC));vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp((9.+k*8.)*uPx/max(.6,-q.z),1.2,13.*uPx);}', 'uniform float uB;uniform vec3 uL;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uL*1.15,smoothstep(.5,.15,d)*vA*uB*.9);}'));
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3)); bg.setAttribute('a', new THREE.BufferAttribute(new Float32Array(90), 1)); this.breath = new THREE.Points(bg, mk('attribute float a;uniform float uPx;varying float vA;void main(){vA=a;vec4 q=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=(1.35-a)*230.*uPx/max(.35,-q.z);}', 'uniform vec3 uL;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uL,smoothstep(.5,0.,d)*vA*.13);}'));
    for (let i = 0; i < 90; i++) this.ba.push({ v: new THREE.Vector3(), t: 0 }); for (const o of [this.rain, this.snow, this.breath]) { o.frustumCulled = false; o.layers.set(1); o.renderOrder = 5; this.group.add(o); }
  }
  /** mouths: positions and facing of nearby people, in scene space */
  update(dt: number, cam: THREE.Vector3, wx: Wx, light: THREE.Color, px: number, mouths: { p: THREE.Vector3; d: THREE.Vector3 }[]) {
    const u = this.u; u.uT.value = (u.uT.value + dt) % 3600; u.uC.value.copy(cam); u.uA.value = wx.rain; u.uB.value = wx.flakes; u.uL.value.copy(light); u.uPx.value = px; this.rain.visible = wx.rain > 0.02; this.snow.visible = wx.flakes > 0.02;
    const P = this.breath.geometry.attributes.position as THREE.BufferAttribute, A = this.breath.geometry.attributes.a as THREE.BufferAttribute; this.bt += dt; if (wx.cold > 0.25 && this.bt > 0.055) { this.bt = 0; const now = u.uT.value; mouths.slice(0, 8).forEach((m, i) => { if ((now + i * 0.77) % 3.1 > 0.9) return; const k = this.bi++ % 90, b = this.ba[k]; b.t = 1; b.v.copy(m.d).multiplyScalar(0.55).add(new THREE.Vector3((Math.random() - 0.5) * 0.12, 0.1, (Math.random() - 0.5) * 0.12)); P.setXYZ(k, m.p.x, m.p.y, m.p.z); }); }
    let any = false; this.ba.forEach((b, i) => { if (b.t <= 0) { A.setX(i, 0); return; } any = true; b.t -= dt * 0.85; b.v.multiplyScalar(1 - dt * 1.6); P.setXYZ(i, P.getX(i) + b.v.x * dt, P.getY(i) + (b.v.y + 0.12) * dt, P.getZ(i) + b.v.z * dt); A.setX(i, Math.max(0, b.t) * wx.cold); }); this.breath.visible = any; P.needsUpdate = A.needsUpdate = true;
  }
}
