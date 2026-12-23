import { OV_GLSL, ovU } from '../world/overlay';
import * as THREE from 'three';
import type { Manifest } from '../core/types';
import { WX_GLSL, wxU } from '../weather/weather';
import type { Heightfield } from './heightfield';
/** One terrain tile. Streets are not separate meshes: signed distance maps paint them onto the ground, so roads always fit the slope. */
export function groundGeometry(h: Heightfield, m: Manifest, cx: number, cy: number) {
  const g = m.grid, n = g.chunk / g.terrainStep, w = n + 1, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), uv = new Float32Array(w * w * 2), idx: number[] = []; const i0 = cx * n, j0 = cy * n, S = g.splat, P = g.splatPad;
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, x = g.minX + (i0 + i) * g.terrainStep, y = g.minY + (j0 + j) * g.terrainStep; pos.set([x, h.node(i0 + i, j0 + j), -y], k * 3); const dx = (h.node(i0 + i + 1, j0 + j) - h.node(i0 + i - 1, j0 + j)) / (2 * g.terrainStep), dy = (h.node(i0 + i, j0 + j + 1) - h.node(i0 + i, j0 + j - 1)) / (2 * g.terrainStep), l = 1 / Math.hypot(dx, dy, 1); nor.set([-dx * l, l, dy * l], k * 3); uv.set([(i * g.terrainStep + P) / S, (j * g.terrainStep + P) / S], k * 2);
    if (i < n && j < n) idx.push(k, k + 1, k + w + 1, k, k + w + 1, k + w);
  }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); q.setIndex(idx); return q;
}
export function splatTextures(d: Uint8Array, S: number): [THREE.DataTexture, THREE.DataTexture] {
  const n = S * S, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = d[i]; a[i * 4 + 1] = d[n + i]; a[i * 4 + 2] = d[2 * n + i]; a[i * 4 + 3] = d[3 * n + i]; b[i * 4] = d[4 * n + i]; b[i * 4 + 1] = d[5 * n + i]; b[i * 4 + 3] = 255; }
  return [a, b].map((x) => { const t = new THREE.DataTexture(x, S, S); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }) as any;
}
export function groundMaterial(t: { albedo: THREE.Texture; detail: THREE.Texture }, a: THREE.Texture, b: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { gAlb: { value: t.albedo }, gDet: { value: t.detail }, sA: { value: a }, sB: { value: b }, ...wxU, ...ovU });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;varying vec3 vP;varying vec3 vNg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=uv;vP=position;vNg=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray;uniform sampler2DArray gAlb;uniform sampler2DArray gDet;uniform sampler2D sA;uniform sampler2D sB;varying vec2 vS;varying vec3 vP;varying vec3 vNg;float wFl;float wRo;
${WX_GLSL}
${OV_GLSL}
vec4 ov;
float gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>', `vec4 A=(texture2D(sA,vS)*255.-128.)/16.;vec4 Bs=texture2D(sB,vS);if(A.a>.05)discard;vec2 w=vP.xz;float jit=(gn(w*3.)-.5)*.12;float aa=fwidth(A.r)+.03;
float kA=smoothstep(-aa,aa,A.r);float kS=smoothstep(-.12,.12,A.g+jit)*(1.-kA);float kG=smoothstep(-.15,.15,A.b+jit*2.)*(1.-kA)*(1.-kS);float kP=1.-kA-kS-kG;
vec4 c=vec4(0.),d=vec4(0.);
#define LY(k,l,s) if(k>.003){c+=k*texture(gAlb,vec3(w/s,l));d+=k*texture(gDet,vec3(w/s,l));}
LY(kA,0.,4.)LY(kS,1.,2.6)LY(kP,2.,3.)LY(kG,3.,4.)
float kerb=smoothstep(-.34,-.30,A.r)*(1.-smoothstep(-.03,0.,A.r))*(1.-kS)*step(-4.,A.r);c.rgb=mix(c.rgb,vec3(.74,.72,.68)*(.85+.3*gn(w*6.)),kerb*.85);
float tr=(Bs.g*255.-128.)/16.;if(tr>-.2){float in1=smoothstep(0.,.08,tr);vec4 sl=texture(gAlb,vec3(w/3.,2.));c.rgb=mix(c.rgb,sl.rgb*.62,in1*.8);float rl=1.-smoothstep(.035,.075,abs(tr-.78));c.rgb=mix(c.rgb,vec3(.42,.43,.45),rl);d.b=mix(d.b,.3,rl);}
float big=gn(w*.07)*.6+gn(w*.31)*.4;c.rgb*=.86+.26*big;float ao=mix(.5,1.,smoothstep(0.,.26,Bs.r));c.rgb*=ao;diffuseColor.rgb=c.rgb;wFl=0.;wRo=clamp(d.b*(.92+.16*big),.2,1.);wxSurface(diffuseColor.rgb,wRo,wFl,vP,normalize(vNg).y,kA+kS*.35);ov=ovAt(vP,uOvK.x);diffuseColor.rgb=mix(diffuseColor.rgb,ov.rgb*.8,ov.a);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wRo;')
      .replace('#include <normal_fragment_maps>', `{vec2 q=(d.xy*2.-1.)*.9*(1.-wFl);vec3 N=normalize(vNg);vec3 Nn=normalize(N+vec3(q.x,0.,-q.y));normal=normalize((viewMatrix*vec4(Nn,0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=ov.rgb*ov.a*.3;');
  };
  m.customProgramCacheKey = () => 'ground'; return m;
}
