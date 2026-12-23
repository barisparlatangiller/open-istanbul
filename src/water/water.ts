import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { wxU } from '../weather/weather';
import { SKY_GLSL, type Atmosphere } from '../lighting/atmosphere';
/** Golden Horn and Bosphorus surface: animated normals, sky or planar reflection, sun glitter. */
export class Water {
  mesh: Reflector; private u: Record<string, THREE.IUniform>; private reflect: any;
  constructor(atm: Atmosphere, w: number, h: number) {
    const shader = {
      name: 'Water', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uRef: { value: 1 }, uFog: { value: 0.0002 }, uWind: { value: 0.3 } },
      vertexShader: 'uniform mat4 textureMatrix;varying vec4 vT;varying vec3 vW;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;vT=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float uRef;uniform float uFog;uniform float uWind;varying vec4 vT;varying vec3 vW;${SKY_GLSL}
vec2 wv(vec2 p,float t,float D){vec2 g=vec2(0.);float a=1.,f=.045;for(int i=0;i<6;i++){float s=float(i);vec2 d=vec2(cos(s*2.4+.6),sin(s*2.4+.6));vec2 q=p*f+d*t*(.35+.1*s)*(.3+f*2.)+s*7.;float e=.35;float n=vn(q),nx=vn(q+vec2(e,0.)),ny=vn(q+vec2(0.,e));g+=vec2(n-nx,n-ny)*a*exp(-D*f*.0032);f*=2.15;a*=.86;}return g;}
void main(){vec3 V=cameraPosition-vW;float D=length(V);V/=D;float lod=1./(1.+D*.0016);vec2 g=wv(vW.xz,uTime,D)*(.13+.3*uWind)*lod;vec3 N=normalize(vec3(g.x,1.,g.y));vec3 R=reflect(-V,N);R.y=abs(R.y);
vec3 sky=skyBase(R);vec3 rf=sky;if(uRef>.5){vec2 uv=vT.xy/vT.w+g*vec2(.16,.28);rf=vec3(0.);for(int k=0;k<4;k++)rf+=texture2D(tDiffuse,clamp(uv+vec2(0.,float(k)*.006),.002,.998)).rgb*.25;rf=min(rf,vec3(3.));}
float F=.025+.975*pow(1.-max(dot(V,N),0.),5.);F=min(F,.92);float L=max(uSun.y,0.);vec3 deep=mix(vec3(.006,.022,.035),vec3(.012,.085,.115),smoothstep(-.05,.4,uSun.y));vec3 body=deep*(uHor*.75+.25*uSunCol*L)*1.6+vec3(.0,.02,.022)*L*vn(vW.xz*.02);
vec3 c=mix(body,rf,F);float sp=pow(max(dot(R,normalize(uSun)),0.),mix(900.,260.,1.-lod));c+=uSunCol*sp*3.2*step(0.,uSun.y)*pow(1.-uCloud,1.5);c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.92,1.,1.04),smoothstep(.6,1.,uCloud)*.5);float fg=1.-exp(-uFog*uFog*D*D);c=mix(c,uHor*.96,fg);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` };
    this.mesh = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 512, textureHeight: 512, clipBias: 0.02, shader, multisample: 0 }); this.mesh.rotation.x = -Math.PI / 2; const mat = this.mesh.material as THREE.ShaderMaterial; this.u = mat.uniforms; for (const k of Object.keys(atm.uniforms)) (this.u as any)[k] = (atm.uniforms as any)[k]; this.u.uWind = wxU.uWind as any; this.reflect = this.mesh.onBeforeRender; this.setReflection(false);
  }
  setLevel(v: number) { this.mesh.position.y = v; this.mesh.updateMatrixWorld(); }
  setFog(d: number) { this.u.uFog.value = d; }
  private want = false; private live = true;
  setReflection(on: boolean) { this.want = on; this.apply(); }
  /** Skip the mirrored render when the water cannot be seen. */
  setVisibleHint(v: boolean) { if (v !== this.live) { this.live = v; this.apply(); } }
  private apply() { const on = this.want && this.live; this.u.uRef.value = on ? 1 : 0; this.mesh.onBeforeRender = on ? this.reflect : () => {}; }
  resize(w: number, h: number) { (this.mesh as any).getRenderTarget().setSize(Math.floor(w / 2), Math.floor(h / 2)); }
}
