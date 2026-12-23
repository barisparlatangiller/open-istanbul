import * as THREE from 'three';
/** Contact shadows from depth, a little bloom, and tone mapping. Used on High and Ultra only. */
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  enabled = false; private rt: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private b: THREE.WebGLRenderTarget[]; private q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private s = new THREE.Scene(); private c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private mAo; private mBlur; private mOut;
  constructor(private r: THREE.WebGLRenderer) {
    this.q.frustumCulled = false; this.s.add(this.q); const H = { type: THREE.HalfFloatType } as const; this.rt = new THREE.WebGLRenderTarget(4, 4, { ...H, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) }); this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.b = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(4, 4, { ...H, depthBuffer: false }));
    const mk = (u: Record<string, unknown>, f: string) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: VS, fragmentShader: `varying vec2 vUv;${f}` });
    const Z = 'uniform sampler2D tD;uniform vec2 nf;float lin(vec2 u){float z=texture2D(tD,u).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}';
    this.mAo = mk({ tD: null, nf: new THREE.Vector2(), k: new THREE.Vector2(), px: new THREE.Vector2() }, `${Z}uniform vec2 k;uniform vec2 px;vec3 P(vec2 u){vec2 tx=px*.5;u=(floor(u/tx)+.5)*tx;float d=lin(u);return vec3((u*2.-1.)*k*d,-d);}
void main(){vec2 uv0=vUv+px*.25;vec3 p=P(uv0);float D=-p.z;if(D>170.){gl_FragColor=vec4(1.);return;}vec3 r=P(uv0+vec2(px.x,0.))-p,l=p-P(uv0-vec2(px.x,0.)),t=P(uv0+vec2(0.,px.y))-p,b=p-P(uv0-vec2(0.,px.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;for(int i=0;i<16;i++){float f=(float(i)+.5)/16.;float rad=mix(.08,1.7,f*f);float an=a+float(i)*2.39996;vec2 u=uv0+vec2(cos(an),sin(an))*min(rad/D,.22)/k*.5;vec3 v=P(u)-p;float vv=dot(v,v);s+=max(0.,dot(v,n)-.012*D*.12-.015)/(vv+.06)*step(vv,6.);}
float o=max(0.,1.-s*.105);gl_FragColor=vec4(mix(pow(o,1.25),1.,smoothstep(90.,170.,D)));}`);
    this.mBlur = mk({ t: null, d: new THREE.Vector2(), th: 0 }, 'uniform sampler2D t;uniform vec2 d;uniform float th;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-5;i<=5;i++){float g=exp(-float(i*i)*.09);vec3 s=min(texture2D(t,vUv+d*float(i)).rgb,vec3(12.));if(th>0.)s*=smoothstep(th,th*2.2,max(s.r,max(s.g,s.b)));c+=s*g;w+=g;}gl_FragColor=vec4(c/w,1.);}');
    this.mOut = mk({ t: null, tA: null, b0: null, b1: null, tD: null, nf: new THREE.Vector2(), px: new THREE.Vector2(), bl: 0.1, sun: new THREE.Vector3(), sc: new THREE.Color() }, `${Z}uniform sampler2D t;uniform sampler2D tA;uniform sampler2D b0;uniform sampler2D b1;uniform vec2 px;uniform float bl;uniform vec3 sun;uniform vec3 sc;
void main(){vec3 c=texture2D(t,vUv).rgb;float D=lin(vUv),a=0.,w=0.;for(int i=-2;i<=1;i++)for(int j=-2;j<=1;j++){vec2 u=vUv+(vec2(float(i),float(j))+.5)*px;float g=1./(.02*D+abs(lin(u)-D)+1e-3);a+=texture2D(tA,u).r*g;w+=g;}c*=a/w;c+=(texture2D(b0,vUv).rgb*.6+texture2D(b1,vUv).rgb*.8)*bl;if(sun.z>.001){float s=0.;vec2 dl=(sun.xy-vUv)/18.;vec2 u=vUv+dl*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5);for(int i=0;i<18;i++){if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)s+=step(.99995,texture2D(tD,u).r)*(1.-float(i)/24.);u+=dl;}float r=length((sun.xy-vUv)*vec2(px.y/px.x,1.));c+=sc*s/18.*exp(-r*2.6)*sun.z;}vec2 q=vUv-.5;c*=1.-dot(q,q)*.38;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`);
  }
  size(w: number, h: number) { this.rt.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); this.b.forEach((t, i) => t.setSize(Math.max(2, w >> (i < 2 ? 2 : 4)), Math.max(2, h >> (i < 2 ? 2 : 4)))); this.mAo.uniforms.px.value.set(2 / w, 2 / h); this.mOut.uniforms.px.value.set(2 / w, 2 / h); }
  private pass(m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.s, this.c); }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, night: number, sun?: { dir: THREE.Vector3; col: THREE.Color; k: number }) {
    if (!this.enabled) { this.r.render(scene, cam); return; } const r = this.r, sh = r.shadowMap.autoUpdate; r.setRenderTarget(this.rt); r.render(scene, cam); r.shadowMap.autoUpdate = false; const k = Math.tan((cam.fov * Math.PI) / 360), D = this.rt.depthTexture;
    for (const m of [this.mAo, this.mOut]) { m.uniforms.tD.value = D; m.uniforms.nf.value.set(cam.near, cam.far); } this.mAo.uniforms.k.value.set(k * cam.aspect, k); this.pass(this.mAo, this.ao);
    const bl = (src: THREE.Texture, a: number, b: number, th: number) => { const u = this.mBlur.uniforms, A = this.b[a]; u.t.value = src; u.th.value = th; u.d.value.set(1 / A.width, 0); this.pass(this.mBlur, A); u.t.value = A.texture; u.th.value = 0; u.d.value.set(0, 1 / A.height); this.pass(this.mBlur, this.b[b]); }; bl(this.rt.texture, 0, 1, 1.05); bl(this.b[1].texture, 2, 3, 0);
    const o = this.mOut.uniforms; o.t.value = this.rt.texture; o.tA.value = this.ao.texture; o.b0.value = this.b[1].texture; o.b1.value = this.b[3].texture; { const v = o.sun.value as THREE.Vector3; v.z = 0; if (sun && sun.k > 0) { const p = cam.position.clone().addScaledVector(sun.dir, 1000).project(cam); if (p.z < 1 && Math.abs(p.x) < 1.5 && Math.abs(p.y) < 1.5) { v.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, sun.k); (o.sc.value as THREE.Color).copy(sun.col); } } } o.bl.value = 0.16 + night * 0.34; this.pass(this.mOut, null); r.shadowMap.autoUpdate = sh;
  }
}
