import * as THREE from 'three';
import { smooth } from '../core/geo';
/** Real solar position for the city's coordinates. day = day of year, hour = local clock (UTC+3). Returns unit vector toward the sun (x east, y up, z south). */
export function sunDirection(lat: number, lon: number, day: number, hour: number): THREE.Vector3 {
  const r = Math.PI / 180, B = ((day - 81) * 360) / 365, dec = 23.45 * Math.sin(B * r) * r, eot = 9.87 * Math.sin(2 * B * r) - 7.53 * Math.cos(B * r) - 1.5 * Math.sin(B * r), solar = hour + (4 * (lon - 45) + eot) / 60, H = (solar - 12) * 15 * r, p = lat * r;
  const up = Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H), east = -Math.cos(dec) * Math.sin(H), north = Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.sin(p) * Math.cos(H); return new THREE.Vector3(east, up, -north).normalize();
}
export const SKY_GLSL = /* glsl */ `
uniform vec3 uSun; uniform vec3 uZen; uniform vec3 uHor; uniform vec3 uGlow; uniform float uNight; uniform float uTime; uniform vec3 uSunCol; uniform float uCloud;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 skyBase(vec3 d){float y=max(d.y,0.);float g=pow(1.-y,4.5);vec3 c=mix(uZen,uHor,g);float s=max(dot(normalize(vec3(d.x,max(d.y,0.)*.6,d.z)),normalize(vec3(uSun.x,max(uSun.y,-.05),uSun.z))),0.);c+=uGlow*(pow(s,6.)*.35*(.35+g)+pow(s,48.)*.5)*(1.-uCloud*uCloud*.95);float ov=smoothstep(.6,1.,uCloud);vec3 gy=vec3(dot(uHor,vec3(.3,.55,.15)))*vec3(.86,.92,1.);return mix(c,gy*(.78+.3*y),ov*.92);}
vec3 skyFull(vec3 d){vec3 c=skyBase(d);
 if(d.y>.015){vec2 q=d.xz/(d.y+.09);float n=fbm(q*.8+uTime*.004);float m=fbm(q*2.3-uTime*.006+4.);float k=smoothstep(.74-uCloud*.5,1.06-uCloud*.44,n*.72+m*.36)*smoothstep(.015,.16,d.y);float s=pow(max(dot(d,uSun),0.),5.);vec3 cc=mix(uHor*1.02+uSunCol*.05,uSunCol*.34*(1.-uNight*.75)+uHor*.7,.35+.65*s)*(1.-.22*m);c=mix(c,mix(cc,vec3(dot(cc,vec3(.33)))*.95,uCloud*.6),k*.78);
  if(uNight>.01){vec2 g=floor(d.xz/(d.y+.3)*220.);float st=step(.9984,h21(g))*h21(g+3.);c+=vec3(.8,.85,1.)*st*uNight*.7*(1.-k)*smoothstep(.05,.3,d.y);}}
 float sd=dot(d,uSun);c+=uSunCol*(smoothstep(.99985,.99993,sd)*18.+pow(max(sd,0.),900.)*1.1)*step(-.02,uSun.y)*pow(1.-uCloud,1.5);return c;}
`;
export class Atmosphere {
  uniforms = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: { value: 0 }, uCloud: { value: 0.12 } }; private envT = -1; baseFog = 0.0002;
  sun = new THREE.DirectionalLight(0xffffff, 3); hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.6); dome: THREE.Mesh; fog = new THREE.FogExp2(0xffffff, 0.00022); hour = 0; night = 0; private envScene = new THREE.Scene(); private pmrem: THREE.PMREMGenerator; private envRT: THREE.WebGLRenderTarget | null = null; private extent = 0;
  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer, private pos: { lat: number; lon: number }) {
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uniforms, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 vD;${SKY_GLSL}void main(){gl_FragColor=vec4(skyFull(normalize(vD)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome, this.hemi, this.sun, this.sun.target); scene.fog = this.fog;
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: this.uniforms, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vD;${SKY_GLSL}void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),.5);if(d.y<0.){vec3 gr=uHor*vec3(.52,.47,.4)+uSunCol*vec3(.2,.17,.13)*max(uSun.y,0.);c=mix(c*.8,gr,smoothstep(0.,-.25,d.y));}gl_FragColor=vec4(min(c,vec3(6.)),1.);}` })));
    this.pmrem = new THREE.PMREMGenerator(renderer); this.sun.castShadow = true; this.sun.shadow.bias = -0.00025; this.sun.shadow.normalBias = 0.06;
  }
  setShadow(size: number) { const s = this.sun.shadow; this.sun.castShadow = size > 0; if (size > 0 && s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); (s as any).map = null; } this.extent = 0; }
  /** hour: Istanbul clock time; day: day of year, so shadows follow the real season. */
  set(hour: number, day: number, cloud: number, fogK: number, snow: number, now: number) {
    this.hour = hour; const d = sunDirection(this.pos.lat, this.pos.lon, day, hour), e = d.y, u = this.uniforms, C = (h: number) => new THREE.Color(h); u.uSun.value.copy(d);
    const dayF = smooth(-0.02, 0.32, e), tw = smooth(-0.24, 0.02, e), gold = (1 - smooth(0.05, 0.5, e)) * smooth(-0.14, 0.03, e); this.night = 1 - smooth(-0.13, 0.02, e); u.uNight.value = this.night;
    u.uZen.value.copy(C(0x050b1c)).lerp(C(0x1d3a6b), tw).lerp(C(0x3a74bd), dayF); u.uHor.value.copy(C(0x101a30)).lerp(C(0x8a7f92), tw).lerp(C(0xf0b487), gold * 0.75).lerp(C(0xbcd6ec), dayF * (1 - gold * 0.6)); u.uGlow.value.copy(C(0xff7a2e)).multiplyScalar(gold * 1.5).add(C(0xfff0d0).multiplyScalar(0.28 * dayF));
    u.uSunCol.value.copy(C(0xff8a3c)).lerp(C(0xfff1dc), smooth(0.02, 0.42, e)); u.uCloud.value = cloud; const open = 1 - 0.93 * smooth(0.55, 1, cloud), moon = this.night > 0.6; this.sun.color.copy(moon ? C(0x8fa8d8) : u.uSunCol.value); this.sun.intensity = (moon ? 0.28 : 3.6 * smooth(-0.03, 0.16, e)) * open;
    (this.sun as any).dir = moon ? new THREE.Vector3(-0.4, 0.75, 0.35).normalize() : d.clone().setY(Math.max(d.y, 0.045)).normalize(); this.hemi.color.copy(u.uZen.value).lerp(u.uHor.value, 0.7).lerp(C(0xffffff), 0.35); this.hemi.groundColor.set(0x8a7a66); this.hemi.intensity = (0.3 + 0.3 * this.night + 0.55 * dayF) * (1 + 0.75 * (1 - open)) * (1 + snow * 0.35); if (snow > 0.05) this.hemi.groundColor.lerp(C(0xc4cede), snow * 0.8); this.fog.density = this.baseFog * fogK; const lum = u.uHor.value.r * 0.3 + u.uHor.value.g * 0.55 + u.uHor.value.b * 0.15; if (cloud > 0.6) u.uHor.value.lerp(new THREE.Color(lum * 0.9, lum * 0.95, lum), smooth(0.6, 1, cloud) * 0.85); this.fog.color.copy(u.uHor.value).multiplyScalar(0.96); this.renderer.toneMappingExposure = 0.92 + this.night * 0.35 + gold * 0.06;
    if (Math.abs(now - this.envT) < 0.3) return; this.envT = now;
    const rt = this.pmrem.fromScene(this.envScene, 0.03); this.scene.environment = rt.texture; this.scene.environmentIntensity = 0.8 - 0.25 * this.night; this.envRT?.dispose(); this.envRT = rt;
  }
  /** Keep the shadow box on the viewer and snap it to texels so edges do not crawl. */
  follow(p: THREE.Vector3, extent: number, t: number) {
    this.uniforms.uTime.value = t; const s = this.sun.shadow, c = s.camera, e = extent; if (e !== this.extent) { this.extent = e; c.left = c.bottom = -e; c.right = c.top = e; c.near = 1; c.far = 1400; c.updateProjectionMatrix(); s.normalBias = Math.max(0.05, (e / s.mapSize.x) * 1.6); }
    const dir: THREE.Vector3 = (this.sun as any).dir, tx = (2 * e) / s.mapSize.x, r = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(), up = new THREE.Vector3().crossVectors(dir, r), a = Math.round(p.dot(r) / tx) * tx, b = Math.round(p.dot(up) / tx) * tx, k = p.dot(dir), q = r.multiplyScalar(a).add(up.multiplyScalar(b)).addScaledVector(dir, k); this.sun.target.position.copy(q); this.sun.position.copy(q).addScaledVector(dir, 700);
  }
}
