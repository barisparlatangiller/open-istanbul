import * as THREE from 'three';
import type { MeshArrays } from './mesher';
import { L } from './layers';
export const shared = { uNight: { value: 0 }, uData: { value: 0 }, uTime: { value: 0 } };
export function toGeometry(a: MeshArrays) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2)); g.setAttribute('tint', new THREE.BufferAttribute(a.col, 3, true)); g.setAttribute('lay', new THREE.BufferAttribute(a.lay, 4)); g.setIndex(new THREE.BufferAttribute(a.idx, 1)); g.computeBoundingSphere(); return g;
}
export function facadeMaterial(t: { albedo: THREE.Texture; detail: THREE.Texture }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uAlb: { value: t.albedo }, uDet: { value: t.detail }, ...shared });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint;attribute vec4 lay;varying vec3 vTint;varying vec4 vLay;varying vec2 vU;varying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint=tint;vLay=lay;vU=uv;vNw=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray;uniform sampler2DArray uAlb;uniform sampler2DArray uDet;uniform float uNight;uniform float uData;varying vec3 vTint;varying vec4 vLay;varying vec2 vU;varying vec3 vNw;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`)
      .replace('#include <map_fragment>', `float ly=floor(vLay.x+.5);float sd=floor(vLay.y*1000.+.5)*.001;vec4 al=texture(uAlb,vec3(vU,ly));vec4 dt=texture(uDet,vec3(vU,ly));if(ly==${L.iron}.&&al.a<mix(.45,.12,smoothstep(20.,90.,length(vViewPosition))))discard;
diffuseColor.rgb=al.rgb*mix(vec3(1.),vTint,ly==${L.iron}.?0.:al.a)*vLay.z;float glass=dt.a;
if(uData>.5&&vLay.w>.5){vec3 dc=vLay.w<1.5?vec3(.13,.55,.35):vLay.w<2.5?vec3(.12,.38,.75):vec3(.85,.42,.16);diffuseColor.rgb=mix(diffuseColor.rgb,dc,.72);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(dt.b,.07,glass);')
      .replace('#include <normal_fragment_maps>', `{vec3 Nw=normalize(vNw);vec3 T=abs(Nw.y)>.99?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),Nw));vec3 Bt=cross(Nw,T);vec2 nx=(dt.xy*2.-1.)*(1.-glass);nx+=glass*(vec2(hs(floor(vU*2.)+sd*9.),hs(floor(vU*2.)+sd*5.+3.))-.5)*.035;vec3 Nn=normalize(T*nx.x+Bt*nx.y+Nw*sqrt(max(.05,1.-dot(nx,nx))));normal=normalize((viewMatrix*vec4(Nn,0.)).xyz)*(gl_FrontFacing?1.:-1.);}`)
      .replace('#include <emissivemap_fragment>', `{vec2 cell=floor(vU*2.);float r=hs(cell*1.7+sd*31.);float shop=(ly==${L.shop}.||ly==${L.shopStone}.)?1.:0.;float lit=step(r,mix(.36,.8,shop))*glass*uNight;vec3 wc=mix(vec3(1.,.62,.28),vec3(1.,.82,.58),hs(cell+sd*7.));totalEmissiveRadiance+=wc*lit*mix(.5,.95,shop)*(.35+.65*al.rgb*1.6);}`);
  };
  m.customProgramCacheKey = () => 'facade'; return m;
}
