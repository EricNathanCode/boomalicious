// Drawing helpers: full-screen passes, glow, the control room picture with live screens.
import * as T from '../lib/three.module.min.js';

export const V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const TRI = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const CAM = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export class Pass {
  constructor(frag, uniforms) {
    this.u = uniforms;
    this.scene = new T.Scene();
    const m = new T.Mesh(TRI, new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, fragmentShader: 'varying vec2 vUv;\n' + frag,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }' }));
    m.frustumCulled = false; this.scene.add(m);
  }
  render(r, target) { r.setRenderTarget(target); r.render(this.scene, CAM); }
}

// Tiling cloud noise, made once. r,g,b,a hold four unrelated patterns.
export const NOISE = (() => {
  const N = 256, d = new Uint8Array(N * N * 4), R = rng(7);
  for (let c = 0; c < 4; c++) {
    const f = new Float32Array(N * N); let amp = 1, tot = 0;
    for (let cells = 8; cells <= 128; cells *= 2, amp *= .55) {
      const g = Float32Array.from({ length: cells * cells }, R); tot += amp;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * cells, v = y / N * cells, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const i1 = (i + 1) % cells, j1 = (j + 1) % cells;
        f[y * N + x] += amp * lerp(lerp(g[j * cells + i], g[j * cells + i1], a), lerp(g[j1 * cells + i], g[j1 * cells + i1], a), b);
      }
    }
    for (let i = 0; i < N * N; i++) d[i * 4 + c] = clamp((f[i] / tot - .5) * 1.7 + .5) * 255;
  }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
})();

const HDR = (w, h, o = {}) => new T.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: T.HalfFloatType, depthBuffer: false, ...o });
const LEVELS = 6;

// One picture: 3D scenes in, finished image out (glow, water mirror, camera look).
export class Pipe {
  constructor(w, h, samples = 0) {
    this.main = HDR(w, h, { depthBuffer: true, samples });
    this.d = []; this.up = [];
    for (let i = 0; i < LEVELS; i++) { this.d.push(HDR(w >> i + 1, h >> i + 1)); this.up.push(HDR(w >> i + 1, h >> i + 1)); }
    this.down = new Pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t,vUv).rgb*.5;
      for(int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.:1., i==0||i==2?-1.:1.); c += texture2D(t,vUv+o*px).rgb*.125; } gl_FragColor = vec4(min(c,vec3(60.)),1.); }`, { t: { value: null }, px: { value: new T.Vector2() } });
    this.add = new Pass(`uniform sampler2D a,b; uniform vec2 px; void main(){ vec3 c = vec3(0.);
      for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) c += texture2D(b,vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.; gl_FragColor = vec4(texture2D(a,vUv).rgb+c*.92,1.); }`, { a: { value: null }, b: { value: null }, px: { value: new T.Vector2() } });
    this.fin = new Pass(`uniform sampler2D t,g,hud,noise; uniform float expo,time,aspect,water,flash,fade,feed,snow,glow,hudOn,ring; uniform vec2 shake,ringAt;
      vec3 look(vec2 p){ return texture2D(t,p).rgb + texture2D(g,p).rgb*glow; }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 p = vUv + shake; 
        if(ring>0.){ vec2 d = (p-ringAt)*vec2(aspect,1.); float l = length(d); float w = (l-ring)*16.; w = exp(-w*w); p -= normalize(d+1e-5)*w*.022*smoothstep(1.6,.2,ring); }
        vec3 c;
        if(water>0. && p.y<water){
          float dep = (water-p.y)/water; c = vec3(0.);
          for(int i=0;i<7;i++){ float k = (float(i)+h(vUv+float(i)*.17+fract(time)))/7.;
            float n = texture2D(noise, vec2(p.x*aspect*(1.2/(dep+.12)), .55/(dep+.08)+time*.05)).r-.5;
            float m = texture2D(noise, vec2(p.x*aspect*(3./(dep+.12)), 1.6/(dep+.08)-time*.09)).g-.5;
            c += look(vec2(p.x+(n+m)*.018*(.4+dep), water+(water-p.y)*(.92+k*.5*(.2+dep))+(n*.05+m*.03)*(.25+dep))); }
          c = c/7.*vec3(.46,.54,.62)*(1.-dep*.35) + vec3(.0012,.002,.0035);
        } else c = look(p);
        float lum = dot(c,vec3(.3,.6,.1));
        c = mix(c, lum*vec3(.86,1.02,.92), feed*.35);
        c = clamp(c,0.,50.); c += flash; c *= expo;
        c = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
        c = pow(clamp(c,0.,1.),vec3(.4545));
        vec2 v = vUv-.5; c *= 1.-dot(v,v)*(.55+feed*.7);
        if(hudOn>0.){ vec2 q = aspect>1.6 ? (vUv-.5)*vec2(aspect/1.6,1.)+.5 : (vUv-.5)*vec2(1.,1.6/aspect)+.5;
          if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ vec4 u = texture2D(hud,q); c = mix(c,u.rgb/max(u.a,.001),u.a*hudOn); } }
        float gr = h(vUv*vec2(913.,517.)+fract(time*7.13));
        c += (gr-.5)*(.035+feed*.05);
        float row = floor(vUv.y*90.); c = mix(c, vec3(h(vec2(floor(vUv.x*340.),floor(vUv.y*230.))+fract(time*3.7)))*(.55+.45*h(vec2(row,floor(time*24.)))), snow);
        gl_FragColor = vec4(c*fade,1.); }`,
      { t: { value: null }, g: { value: null }, hud: { value: null }, noise: { value: NOISE }, expo: { value: 1 }, time: { value: 0 }, aspect: { value: 1 }, water: { value: 0 }, flash: { value: 0 }, fade: { value: 1 }, feed: { value: 0 }, snow: { value: 0 }, glow: { value: .16 }, hudOn: { value: 0 }, ring: { value: 0 }, shake: { value: new T.Vector2() }, ringAt: { value: new T.Vector2(.5, .5) } });
    this.u = this.fin.u;
  }
  setSize(w, h) {
    w = Math.max(16, w | 0); h = Math.max(16, h | 0); this.main.setSize(w, h);
    for (let i = 0; i < LEVELS; i++) { const a = Math.max(2, w >> i + 1), b = Math.max(2, h >> i + 1); this.d[i].setSize(a, b); this.up[i].setSize(a, b); }
  }
  // layers: [[scene, camera], ...] drawn over each other
  render(r, layers, target) {
    r.setRenderTarget(this.main); r.setClearColor(0, 1); r.clear();
    layers.forEach(([s, c], i) => { if (i) r.clearDepth(); r.render(s, c); });
    let src = this.main;
    for (const d of this.d) { this.down.u.t.value = src.texture; this.down.u.px.value.set(1 / src.width, 1 / src.height); this.down.render(r, d); src = d; }
    let low = this.d[LEVELS - 1];
    for (let i = LEVELS - 2; i >= 0; i--) { const u = this.add.u; u.a.value = this.d[i].texture; u.b.value = low.texture; u.px.value.set(1 / low.width, 1 / low.height); this.add.render(r, this.up[i]); low = this.up[i]; }
    this.u.t.value = this.main.texture; this.u.g.value = low.texture; this.u.aspect.value = this.main.width / this.main.height;
    this.fin.render(r, target);
  }
}

// ---- where things sit in the control room picture ----
// 3x3 matrix that maps the unit square (0,0 top left) onto four corners
function squareTo(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  return new T.Matrix3().set(x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1);
}
export class Room {
  constructor(spots, tex) {
    this.spots = spots; this.h = {};
    for (const n of ['map', 'missile', 'cam', 'clock']) this.h[n] = squareTo(spots[n]);
    const inv = n => ({ value: this.h[n].clone().invert() });
    this.view = { x: .5, y: .5, w: 1, h: 1 };                     // the part of the picture on screen
    this.pass = new Pass(`uniform sampler2D base,alarm,lit,button,map,mis,mis3,pov,clk; uniform mat3 hMap,hMis,hPov,hClk; uniform vec4 view; uniform float power,alarmOn,btn,time,boot; uniform vec3 glowCol; uniform vec2 shake;
      vec3 lin(vec3 c){ return pow(c,vec3(2.2)); }
      float n1(float x){ return fract(sin(x*91.7)*4371.3); }
      float inside(mat3 h, vec2 p){ vec3 q = h*vec3(p,1.); vec2 s = abs(q.xy/q.z-.5); return 1.-smoothstep(.53,.56,max(s.x,s.y)); }
      vec3 crt(sampler2D t, mat3 h, vec2 p, float lines, float gain){
        vec3 q = h*vec3(p,1.); vec2 s = q.xy/q.z; vec2 c = s-.5;
        s += c*dot(c,c)*.045;                                    // bulging glass
        vec2 e = abs(s-.5)-(.5-.03); float edge = length(max(e,0.))-.03; float aa = fwidth(edge)+1e-5;
        float mask = 1.-smoothstep(-aa,aa,edge); if(mask<=0.) return vec3(0.);
        float on = clamp(boot*2.4-n1(lines)*.8,0.,1.); float squash = mix(.012,1.,smoothstep(.25,.8,on)); vec2 b = vec2(s.x,(s.y-.5)/squash+.5);
        if(b.y<0.||b.y>1.) return vec3(0.);
        vec3 k = lin(texture2D(t,vec2(b.x,1.-b.y)).rgb);
        float den = fwidth(s.y*lines); float sc = .5+.5*cos(s.y*lines*6.2832); k *= mix(1.,.62+.6*sc,clamp(1.-den*2.2,0.,1.));
        k *= 1.-dot(c,c)*.9; k *= .97+.03*sin(time*50.+s.y*9.); float bar = (s.y-fract(time*.13)*1.4+.2)*9.; k += k*exp(-bar*bar)*.25;
        return k*gain*mask*on*(1.+2.*(1.-smoothstep(.6,1.,on))); }
      void main(){
        vec2 p = view.xy + (vec2(vUv.x,1.-vUv.y)-.5)*view.zw + shake; vec2 u = vec2(p.x,1.-p.y);
        vec2 o = max(max(-p,p-1.),0.); float dark = exp(-(o.x+o.y)*22.); u = clamp(u,.001,.999);
        vec3 c = lin(texture2D(base,u).rgb)*power + lin(texture2D(alarm,u).rgb)*alarmOn + lin(texture2D(button,u).rgb)*btn;
        float gl = dot(lin(texture2D(lit,u).rgb),vec3(.33)); gl *= (1.-inside(hMap,p))*(1.-inside(hMis,p))*(1.-inside(hPov,p))*(1.-inside(hClk,p)); c += min(gl,.2)*glowCol*.8*clamp(boot,0.,1.);   // the screens themselves are left out
        c += crt(map,hMap,p,300.,1.35) + crt(mis,hMis,p,300.,1.35) + crt(mis3,hMis,p,300.,1.2) + crt(pov,hPov,p,300.,1.3) + crt(clk,hClk,p,40.,1.5);
        vec2 v = vUv-.5; c *= (1.-dot(v,v)*.5)*dark;
        gl_FragColor = vec4(pow(clamp(c,0.,1.),vec3(.4545)),1.); }`,
      { base: { value: tex.base }, alarm: { value: tex.alarm }, lit: { value: tex.glow }, button: { value: tex.button }, map: { value: null }, mis: { value: null }, mis3: { value: null }, pov: { value: null }, clk: { value: null },
        hMap: inv('map'), hMis: inv('missile'), hPov: inv('cam'), hClk: inv('clock'), view: { value: new T.Vector4(.5, .5, 1, 1) }, power: { value: .12 }, alarmOn: { value: 0 }, btn: { value: 0 }, time: { value: 0 }, boot: { value: 0 }, glowCol: { value: new T.Color(.42, .62, .5) }, shake: { value: new T.Vector2() } });
    this.u = this.pass.u;
  }
  box(n) { const xs = this.spots[n].map(c => c[0]), ys = this.spots[n].map(c => c[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; }
  toImage(n, u, v) { const p = V3(u, v, 1).applyMatrix3(this.h[n]); return [p.x / p.z, p.y / p.z]; }
  toPage(x, y, W, H) { const v = this.view; return [((x - v.x) / v.w + .5) * W, ((y - v.y) / v.h + .5) * H]; }
  render(r, target = null) { const v = this.view; this.u.view.value.set(v.x, v.y, v.w, v.h); this.pass.render(r, target); }
}
