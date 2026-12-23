import * as THREE from 'three';
import type { MeshArrays } from './mesher';
import { L } from './layers';
import { WX_GLSL, wxU } from '../weather/weather';
import { OV_GLSL, ovU } from '../world/overlay';
export const shared = { uNight: { value: 0 }, uData: { value: 0 }, uTime: { value: 0 }, uQ: { value: Array.from({ length: 13 }, () => new THREE.Vector2()) }, uQc: { value: 0 }, uQp: { value: new Array(13).fill(0) as number[] } };
export function toGeometry(a: MeshArrays) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2)); g.setAttribute('tint', new THREE.BufferAttribute(a.col, 3, true)); g.setAttribute('lay', new THREE.BufferAttribute(a.lay, 4)); g.setAttribute('sh', new THREE.BufferAttribute(a.sh, 1)); g.setIndex(new THREE.BufferAttribute(a.idx, 1)); g.computeBoundingSphere(); return g;
}
export function facadeMaterial(t: { albedo: THREE.Texture; detail: THREE.Texture }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uAlb: { value: t.albedo }, uDet: { value: t.detail }, ...shared, ...wxU, ...ovU });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint;attribute vec4 lay;attribute float sh;uniform vec2 uQ[13];varying vec3 vTint;varying vec4 vLay;varying vec2 vU;varying vec3 vNw;varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=position;vTint=tint;vLay=lay;vU=uv;vNw=normal;{vec2 q=uQ[int(floor(lay.w/4.+.01))]*sh/150.;transformed.x+=q.x;transformed.z-=q.y;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray;uniform sampler2DArray uAlb;uniform sampler2DArray uDet;uniform float uNight;uniform float uData;uniform float uQc;uniform float uQp[13];varying vec3 vTint;varying vec4 vLay;varying vec2 vU;varying vec3 vNw;varying vec3 vWp;vec3 room;float roomK;float wRo;float wFl;
${WX_GLSL}
${OV_GLSL}
vec4 ov;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`)
      .replace('#include <map_fragment>', `float ly=floor(vLay.x+.5);float sd=floor(vLay.y*1000.+.5)*.001;vec4 al=texture(uAlb,vec3(vU,ly));vec4 dt=texture(uDet,vec3(vU,ly));if(ly==${L.iron}.&&al.a<mix(.45,.12,smoothstep(20.,90.,length(vViewPosition))))discard;
diffuseColor.rgb=al.rgb*mix(vec3(1.),vTint,ly==${L.iron}.?0.:al.a)*vLay.z;float glass=dt.a;room=vec3(0.);roomK=0.;
float isShop=(ly==6.||ly==7.)?1.:0.;float camD=length(vWp-cameraPosition);
if(glass>.5&&camD<85.){vec3 Nr=normalize(vNw);vec3 Tr=normalize(cross(vec3(0.,1.,0.),Nr));vec3 V=normalize(vWp-cameraPosition);vec2 sc=isShop>.5?vec2(2.,1.):vec2(2.);vec3 sz=isShop>.5?vec3(3.3,3.6,4.2):vec3(2.7,3.2,3.6);vec2 cl=floor(vU*sc);vec3 p=vec3(fract(vU*sc)*sz.xy,0.);vec3 d=vec3(dot(V,Tr),V.y,max(.02,-dot(V,Nr)));
vec3 tt=vec3(d.x>0.?(sz.x-p.x)/d.x:-p.x/min(d.x,-1e-4),d.y>0.?(sz.y-p.y)/d.y:-p.y/min(d.y,-1e-4),sz.z/d.z);float t=min(tt.x,min(tt.y,tt.z));vec3 h=p+d*t;float r1=hs(cl+sd*17.),r2=hs(cl*3.1+sd*5.);vec3 wall=mix(vec3(.78,.7,.58),vec3(.6,.66,.66),r1);vec3 c;
if(t==tt.z){c=wall*.8;if(isShop>.5){vec2 g=vec2(h.x/.34,h.y/.46);float k=hs(floor(g)+cl*7.);float gk=hs(floor(g)*1.3+cl);vec3 gd=mix(vec3(.5,.34,.2),mix(vec3(.72,.66,.55),vec3(.3,.36,.38),hs(floor(g)*2.1+cl)),gk)*(.6+.5*hs(floor(g)*3.7+cl));vec2 q=fract(g);c=mix(wall*.45,gd,step(.12,q.x)*step(q.x,.88)*step(.1,q.y)*step(q.y,.45+.45*k)*step(h.y,2.6));c*=mix(1.,.3,step(.93,q.y));}else{c=mix(c,c*.45,step(.9,h.x)*step(h.x,1.8)*step(.9,h.y)*step(h.y,1.8));}}
else if(t==tt.y){c=d.y>0.?vec3(.85)+vec3(1.2,1.05,.8)*step(.42,abs(fract(h.z*.7)-.5))*step(abs(h.x-sz.x*.5),.5)*isShop:vec3(.4,.28,.18)*(.75+.25*step(.5,fract(h.x*3.)));}else{c=wall*.62;if(isShop>.5){vec2 g=vec2(h.z/.4,h.y/.5);vec3 gd=mix(vec3(.46,.32,.2),vec3(.66,.6,.5),hs(floor(g)*1.7+cl))*(.6+.5*hs(floor(g)*2.9+cl));vec2 q=fract(g);c=mix(c,gd*.8,step(.1,q.x)*step(q.x,.9)*step(.1,q.y)*step(q.y,.75)*step(h.y,2.4)*step(.45,r1));}}
c*=mix(1.,.45,h.z/sz.z);float on=step(r2,mix(.42,.86,isShop));float lvl=mix(mix(.13,.42,isShop),mix(.05,mix(.75,1.15,isShop),on),uNight);vec3 lc=mix(vec3(1.),vec3(1.,.78,.5),uNight);room=c*lc*lvl*(.55+.45*al.r*2.);roomK=1.-smoothstep(55.,85.,camD);diffuseColor.rgb*=mix(1.,isShop>.5?.12:.3,roomK);}wRo=mix(dt.b,.07,glass);wFl=0.;if(glass<.5)wxSurface(diffuseColor.rgb,wRo,wFl,vWp,vNw.y,0.);
float src=mod(floor(vLay.w+.5),4.);if(uQc>.01&&src>.5&&vLay.w>3.5){float qp=uQp[int(floor(vLay.w/4.+.01))];diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.86,.9,.93),vec3(.16,.2,.55),qp),uQc*.75);}
if(uData>.5&&src>.5){vec3 dc=src<1.5?vec3(.13,.55,.35):src<2.5?vec3(.12,.38,.75):vec3(.85,.42,.16);diffuseColor.rgb=mix(diffuseColor.rgb,dc,.72);}
float rk=uOvK.y;if(rk>1.)rk=vNw.y>.3?rk-1.:0.;ov=src>.5?ovAt(vWp,rk):vNw.y>.9?ovAt(vWp,uOvK.x):vec4(0.);diffuseColor.rgb=mix(diffuseColor.rgb,ov.rgb*.8,ov.a);room*=1.-ov.a;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wRo;')
      .replace('#include <normal_fragment_maps>', `{vec3 Nw=normalize(vNw);vec3 T=abs(Nw.y)>.99?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),Nw));vec3 Bt=cross(Nw,T);vec2 nx=(dt.xy*2.-1.)*(1.-glass)*(1.-wFl);nx+=glass*(vec2(hs(floor(vU*2.)+sd*9.),hs(floor(vU*2.)+sd*5.+3.))-.5)*.035;vec3 Nn=normalize(T*nx.x+Bt*nx.y+Nw*sqrt(max(.05,1.-dot(nx,nx))));normal=normalize((viewMatrix*vec4(Nn,0.)).xyz)*(gl_FrontFacing?1.:-1.);}`)
      .replace('#include <emissivemap_fragment>', `{vec2 cell=floor(vU*2.);float r=hs(cell*1.7+sd*31.);float shop=(ly==${L.shop}.||ly==${L.shopStone}.)?1.:0.;float lit=step(r,mix(.36,.8,shop))*glass*uNight;vec3 wc=mix(vec3(1.,.62,.28),vec3(1.,.82,.58),hs(cell+sd*7.));totalEmissiveRadiance+=room*roomK;totalEmissiveRadiance+=(1.-roomK)*wc*lit*mix(.5,.95,shop)*(.35+.65*al.rgb*1.6)*(1.-ov.a);totalEmissiveRadiance+=ov.rgb*ov.a*.22;}`);
  };
  m.customProgramCacheKey = () => 'facade'; return m;
}
