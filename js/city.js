// The target: a night skyline over water. The hit, the mushroom cloud, and then the cloud goes off as fireworks.
import * as T from '../lib/three.module.min.js';
import { V3, lerp, smooth, clamp, rng, NOISE } from './gfx.js';
import { Puffs } from './puffs.js';
import { COL, Fireworks, PARTY } from './fireworks.js';
import { heartAt } from './missiles.js';
import { Blast, FORM, palette } from './blast.js';
import { sky } from './silo.js';

export const HIT = 1.6, BURST = 6.4, YEAR = 17.2, DIVE = 4;
const LIGHTS = `uniform vec3 bP,bC,f1P,f1C; uniform float wave,back;
  vec3 lit(vec3 p, vec3 n){ vec3 d = bP-p; float l = length(d); vec3 c = bC*max(dot(n,d/l)*.8+.2,0.)/(1.+l*l/160000.); d = f1P-p; l = length(d); return c + f1C*max(dot(n,d/l)*.7+.3,0.)/(1.+l*l/360000.); }
  float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float on(vec3 p){ float r = length(p.xz); return mix(1.-smoothstep(-20.,60.,wave-r), 1., back*step(420.,r)); }`;
const bob = b => Math.sin(b * 4.2) * 95 * (1 - Math.exp(-b));   // SIX SEVEN: one goes up while the other goes down
export class City {
  constructor(low) {
    this.low = low; this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(45, 1, 2, 30000);
    this.u = { bP: { value: V3(0, 120, 0) }, bC: { value: new T.Color(0, 0, 0) }, f1P: { value: V3() }, f1C: { value: new T.Color(0, 0, 0) }, wave: { value: -100 }, back: { value: 0 }, t: { value: 0 }, noise: { value: NOISE }, near: { value: 0 } };
    this.sky = sky(12000); this.scene.add(this.sky);
    const ground = new T.Mesh(new T.PlaneGeometry(16000, 16000), new T.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 p; void main(){ p = vec3(position.x,0.,-position.y); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: LIGHTS + `uniform sampler2D noise; uniform float t; varying vec3 p;
      void main(){ float shore = 700.+60.*(texture2D(noise,vec2(p.x*.0004,.3)).r-.5); vec2 c = p.xz/95.; vec2 f = abs(fract(c)-.5); float st = smoothstep(.40,.47,max(f.x,f.y));
        float big = max(step(.93,hs(vec2(floor(c.x+.5),3.)))*smoothstep(.43,.48,f.x), step(.93,hs(vec2(floor(c.y+.5),9.)))*smoothstep(.43,.48,f.y));
        float dots = .4+.9*smoothstep(.3,.0,length(fract(p.xz/19.)-.5)); float k = on(p);
        float den = smoothstep(.3,.6,texture2D(noise,p.xz*.00007+.2).g)*.8+.35;
        vec3 col = vec3(1.,.55,.2)*(st*.17*dots+big*.75)*k*den*exp(-length(p.xz)/6000.) + vec3(.004,.005,.007); col += lit(p,vec3(0.,1.,0.))*vec3(.05,.045,.04);
        col += vec3(1.,.3,.06)*smoothstep(.52,.8,texture2D(noise,p.xz*.004).r)*smoothstep(520.,60.,length(p.xz))*step(length(p.xz),wave)*(1.-back)*1.4;
        if(p.z>shore) col = vec3(.002,.004,.008)+lit(p,vec3(0.,1.,0.))*.02; gl_FragColor = vec4(col,1.); }` })); ground.rotation.set(0, 0, 0); ground.frustumCulled = false; this.scene.add(ground);
    this.puffs = new Puffs(low ? 90 : 220, true); this.scene.add(this.puffs.mesh); this.blast = new Blast(low ? 16000 : 42000); this.scene.add(this.blast.mesh); this.fw = new Fireworks(low ? 5000 : 12000); this.scene.add(this.fw.mesh);
    const R = rng(11); this.seeds = Array.from({ length: 760 }, () => [R(), R(), R(), R() * 9]);
    const trail = this.trail = new T.Mesh(new T.CylinderGeometry(1.5, 5, 1, 8, 1, true), new T.MeshBasicMaterial({ color: new T.Color(14, 9, 5) })); this.scene.add(trail);
    this.box = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0); this.g = {};
  }
  build(c) {
    if (this.city === c) return; this.city = c; if (this.blocks) { const o = this.blocks; this.scene.remove(o); o.geometry?.dispose(); }
    const R = rng(c.seed), P = [], S = [], hubs = Array.from({ length: 5 }, () => [(R() - .5) * 2600, (R() - .7) * 1200, .4 + R() * .6]); hubs[0] = [150, -100, 1];
    for (let i = -58; i < 58; i++) for (let j = -50; j < 7; j++) {   // wide enough to fill the rocket camera
      const cx = (i + .5) * 95, cz = (j + .5) * 95; const far = Math.hypot(cx, cz * 1.15) > 2300; if (R() < (far ? .1 : .05)) continue;
      let k = 0; for (const h of hubs) k = Math.max(k, h[2] * Math.exp(-((cx - h[0]) ** 2 + (cz - h[1]) ** 2) / 260000));
      const n = R() < .45 || far && this.low ? 1 : 2; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const w = 74 / n * (.62 + R() * .33), d = 74 / n * (.62 + R() * .33), h = Math.max(9, c.low * (.5 + R()) + c.tall * k * R() ** 1.9 * 1.15); P.push(cx + (a - (n - 1) / 2) * 38, 0, cz + (b - (n - 1) / 2) * 38, R()); S.push(w, h, d, R()); if (h > 120 && R() < .6) { P.push(P.at(-4), 0, P.at(-2), R()); S.push(w * .6, h * (1.08 + R() * .16), d * .6, R()); } }
    }
    const g = new T.InstancedBufferGeometry(); g.index = this.box.index; g.setAttribute('position', this.box.attributes.position); g.setAttribute('normal', this.box.attributes.normal);
    g.setAttribute('ip', new T.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('is', new T.InstancedBufferAttribute(new Float32Array(S), 4)); g.instanceCount = P.length / 4;
    this.blocks = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, vertexShader: `attribute vec4 ip,is; uniform float wave; varying vec3 p,n,q; varying vec2 id; varying float H;
      void main(){ n = normal; id = vec2(ip.w,is.w); float r = length(ip.xz), hit = clamp((wave-r)/260.,0.,1.)*smoothstep(560.,330.,r+ip.w*120.); H = is.y*mix(1.,.1+.25*is.w,hit*hit);
        q = position*vec3(is.x,H,is.z); vec3 a = q; a.xz += (ip.xz/max(r,1.))*hit*position.y*H*.5*ip.w; p = a+ip.xyz; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: LIGHTS + `uniform float t; varying vec3 p,n,q; varying vec2 id; varying float H;
      void main(){ vec3 c = vec3(.0035,.0045,.0075)*(1.+n.y); c += lit(p,n)*mix(vec3(.10,.09,.085),vec3(.2,.19,.18),id.x);
        if(n.y<.5){ vec2 w = vec2(abs(n.x)>.5?q.z:q.x,q.y)/vec2(id.y>.7?6.:3.4,3.7); vec2 cell = floor(w), f = fract(w); float fw = max(fwidth(w.x),fwidth(w.y)); float many = .16+.42*id.x;
          float l = step(hs(cell+id*91.),many)*step(.14,f.x)*step(f.x,.82)*step(.25,f.y)*step(f.y,.8); l = mix(l,many*.4*(.55+.9*hs(floor(cell/3.)+id*37.)),smoothstep(.35,1.1,fw));
          vec3 tone = mix(vec3(1.,.6,.28),vec3(.75,.88,1.),step(.7,hs(id*7.+floor(cell.y/6.)))); c += tone*l*1.15*on(p)*(.6+.8*id.y);
          c += vec3(1.,.5,.2)*.10*exp(-max(q.y,0.)/14.)*on(p); }
        else { c += vec3(1.,.04,.02)*step(110.,H)*smoothstep(2.4,.8,length(q.xz))*4.*(.6+.4*sin(t*3.+id.x*40.))*on(p); }
        c += vec3(1.,.25,.04)*step(length(p.xz),min(wave,430.))*(1.-back)*hs(floor(q.xy*.2)+id)*.35*exp(-max(q.y,0.)/30.);
        c = mix(c,vec3(.02,.013,.01),1.-exp(-length(cameraPosition-p)*.00012)); gl_FragColor = vec4(c,1.); }` })); this.blocks.frustumCulled = false; this.scene.add(this.blocks);
    if (!this.lamps) { this.scene.add(this.hemi = new T.HemisphereLight(0x8090b0, 0xffb060, 1.4)); this.lamp = new T.PointLight(0xffffff, 0, 0, 1); this.scene.add(this.lamp); this.lamps = 1; }
  }
  start(c, m) { this.build(c); this.m = m; this.blast.load(m.id, COL); this.blast.mesh.visible = false; const pal = palette(m.id), k0 = this.low ? .5 : 1; this.t = 0; this.shown = 0; this.fw.clear(); this.puffs.begin(); this.puffs.end(); const u = this.u; u.wave.value = -100; u.back.value = 0; u.bC.value.setRGB(0, 0, 0); u.f1C.value.setRGB(0, 0, 0); this.sky.userData.u.flash.value.setRGB(0, 0, 0); this.sky.userData.u.warm.value = .05; this.trail.visible = false;
    this.fw.at(HIT, () => { const o = V3(0, 110, 0); this.fw.ball(o, 1050, 420 * k0, pal[0], { bright: 5, inner: pal[1], trail: .8, life: 2.6, drag: 1.5, jitter: .5 }); this.fw.willow(o, 640, 260 * k0, 'gold'); this.fw.crackle(o, 520, 300 * k0, 'white'); });   // streamers thrown out by the hit
    for (let i = 0; i < 12; i++) this.fw.at(HIT + .8 + i * .33, () => { const s = i % 2 ? 1 : -1; this.fw.ball(V3(s * (430 + Math.random() * 620), 260 + Math.random() * 520, -120), 90 + Math.random() * 110, 80 * k0, pal[i % 4], { inner: i % 3 ? null : 'white', bright: 3.4, trail: .3 }); }); }
  // falling towards the city, k from 0 to 1
  dive(k, aspect) {
    const C = this.camera, e = k * k * (.55 + .45 * k), h = lerp(1750, 70, e); C.fov = 58; C.aspect = aspect; C.position.set(-260 * (1 - e) + Math.sin(k * 31) * 1.5, h, lerp(480, 120, e)); C.up.set(0, 1, 0); C.lookAt(0, 0, lerp(-520, -60, e)); C.rotateZ(.25 * (1 - k)); C.updateProjectionMatrix(); this.h = h; this.u.t.value += .016; this.fw.step(0);   // sends the cleared sky, or the last show would still hang there
    return [[this.scene, C]];
  }
  step(dt, aspect) {
    const t = this.t += dt, u = this.u, b = t - HIT, C = this.camera, F = this.fw; u.t.value = t;
    C.fov = aspect < 1 ? 62 : 45; C.aspect = aspect; C.up.set(0, 1, 0); C.position.set(Math.sin(t * .05) * 60, 9, 2300); C.lookAt(0, aspect < 1 ? 640 : 455, 0); C.updateProjectionMatrix(); C.updateMatrixWorld();
    this.trail.visible = b < 0 && t > .5; if (this.trail.visible) { const k = (t - .5) / (HIT - .5), h = 2100 * (1 - k * k); this.trail.position.set(h * .35, h + 200, 0); this.trail.scale.set(1, 420, 1); this.trail.rotation.z = -.337; }
    const hot = b > 0 ? 80 * Math.exp(-b * 3.6) + 11 * Math.exp(-b * .45) : 0, H = 140 + 740 * (1 - Math.exp(-b / 2.2)), R = 40 + 310 * (1 - Math.exp(-b / 1.9)), rm = 75 + 165 * (1 - Math.exp(-b / 2)), G = this.blast.u;
    u.bP.value.set(0, b > 0 ? H : 100, 60); const q = b > 0 ? b * .9 % 4 : 0, c0 = COL[palette(this.m.id)[q | 0]], c1 = COL[palette(this.m.id)[(q + 1 | 0) % 4]], hc = i => hot * lerp(lerp(c0[i], c1[i], q % 1), 1, .35 * Math.exp(-Math.max(b, 0))), cr = hc(0), cg = hc(1), cb = hc(2); u.bC.value.setRGB(cr, cg, cb);   // the light on the city runs through the rocket's colors
    this.sky.userData.u.flash.value.setRGB(cr * .009, cg * .009, cb * .009); this.flash = b > 0 ? 6 * Math.exp(-b * 14) : 0; this.shake = b > .45 ? .011 * Math.exp(-(b - .45) * 1.1) : 0; this.ring = b > 0 && b < 3 ? b * .55 : 0;
    F.step(dt); const L = F.glow({}); if (L.power) { u.f1P.value.copy(L.p); const k = Math.min(L.power, 60) * .22; u.f1C.value.setRGB(L.col[0] * k, L.col[1] * k, L.col[2] * k); this.sky.userData.u.flash.value.add({ r: L.col[0] * k * .003, g: L.col[1] * k * .003, b: L.col[2] * k * .003 }); } else u.f1C.value.setRGB(0, 0, 0);
    this.lamp.position.copy(b > 0 && t < BURST ? u.bP.value : L.p || u.bP.value); const lc = t < BURST ? u.bC.value : u.f1C.value; this.lamp.color.copy(lc); this.lamp.intensity = 260;
    this.blast.mesh.visible = b > 0 && t < BURST + FORM + 3.2; G.b.value = b; G.g.value = t - BURST; G.H.value = H; G.R.value = R; G.rm.value = rm; G.px.value = F.u.res.value.y / 420; G.size.value = Math.min(860, 820 * aspect);
    if (b > 0 && t < BURST + 1) this.cloud(b, H, t, R, rm); else { this.puffs.begin(); this.puffs.end(); }
    if (t > BURST && !this.shown) { this.shown = 1; this.show(V3(0, H, 0)); }
    if (t > YEAR && this.shown < 2) { this.shown = 2; this.year(aspect); this.next = t + 2.2; this.row = t + 6; }
    if (this.shown > 1 && t > this.next) { this.next = t + .32 + Math.random() * .42; this.random(aspect); }
    if (this.shown > 1 && t > this.row) { this.row = t + 7 + Math.random() * 3; this.volley(); }
    return [[this.scene, C]];
  }
  get horizon() { return V3(0, 0, 700).project(this.camera).y * .5 + .5; }
  // dark smoke inside the glowing cloud, lit by it. See-through, so it is drawn from the back to the front.
  cloud(b, H, t, R, rm) {
    const P = this.puffs, N = P.max, nCap = N * .6 | 0, solid = 1 - smooth(BURST - .1, BURST + .9, t), grow = 1 - Math.exp(-b * 4), heat = 1.15 * Math.exp(-b * 1.5), L = []; P.begin();
    for (let i = 0; i < N; i++) {
      const [a, c, d, s] = this.seeds[i], th = a * 6.283 + b * .08;
      const id = this.m.id, twin = id === 'six' ? (i % 2 ? 1 : -1) : 0, f = id === 'boompanes' ? [1, 1, .66, .42][i % 4] : twin ? .7 : 1;
      if (!['boompanes', 'love', 'skibidi', 'six'].includes(id)) continue;   // the others are made of light only
      if (i < nCap) {
                if (id === 'love') { const [x, y] = heartAt(a), q = .8 * Math.sqrt(c); L.push([x * q * R * 1.35, H + 20 + y * q * R * 1.35, (d - .5) * 120, (70 + d * 40) * grow, heat, s]); continue; }
        const ph = c * 6.283 - 5.5 * (1 - Math.exp(-b / 3.5)) - b * .2, q = (R * f + rm * f * .62 * Math.cos(ph)) * (i % 5 ? 1 : d); L.push([Math.cos(th) * q + twin * 310, H * (twin ? 1 : f === 1 ? id === 'boompanes' ? 1.08 : 1 : f === .66 ? .56 : .24) + twin * bob(b) + rm * f * .5 * Math.sin(ph), Math.sin(th) * q, (rm * .5 + d * 55) * f * grow, heat, s]);
      } else { const k = (c + b * .1) % 1, q = (18 + 55 * Math.abs(2 * k - 1) ** 2.5) * d * f; L.push([Math.cos(th + k * 4) * q + twin * 310, k * (H + twin * bob(b)) * .9, Math.sin(th + k * 4) * q, (34 + a * 34) * f * grow, heat * (1.1 - k * .4), s]); }
    }
    for (const [x, y, z, r, h, s] of L.sort((m, n) => m[2] - n[2])) P.put(x, y, z, r, h, solid * .8, s, 1);
    P.end(); const u = P.u, h = this.u.bC.value; u.sun.value.set(0, H * .5, 160); u.sunCol.value.setRGB(h.r * .16, h.g * .16, h.b * .16); u.sunR.value = 380; u.sun2.value.copy(this.u.f1P.value).setZ(300); u.sun2Col.value.copy(this.u.f1C.value).multiplyScalar(.3); u.sun2R.value = 500; u.tint.value.setRGB(.34, .31, .3); u.sky.value.setRGB(.02, .023, .035); u.ground.value.setRGB(.04, .022, .012);
  }
  // the burst itself, side shells while the picture glows, then the rocket's own show
  show(o) {
    const F = this.fw, k = this.low ? .5 : 1, r = Math.random, C = palette(this.m.id);
    F.ball(o, 760, 520 * k, C[0], { bright: 4.5, inner: C[1], trail: .55, life: 2.7 }); F.crackle(o, 420, 220 * k, C[2]);
    for (let i = 0; i < 9; i++) F.at(1.1 + i * .36, () => { const s = i % 2 ? 1 : -1; F.ball(V3(s * (900 + r() * 420), 330 + r() * 560, -200), 120 + r() * 90, 80 * k, C[i % 4], { bright: 3.2, inner: i % 3 ? null : 'white', life: 1.9 }); });
    F.at(FORM, () => { F.crackle(V3(0, 700, 0), 620, 260 * k, C[1]); this.solo(); });
  }
  solo() {
    const F = this.fw, k = this.low ? .5 : 1, r = Math.random, id = this.m.id;
    if (id === 'boompanes') for (let i = 0; i < 5; i++) F.at(.8 + i * 1.05, () => { const p = V3([-520, 520, 0, -300, 300][i], [660, 660, 860, 780, 780][i], 0); F.ball(p, 400, 420 * k, i % 2 ? 'gold' : 'red', { bright: 6.5, inner: i % 2 ? 'red' : 'gold', life: 2.8 }); F.crackle(p, 260, 90 * k); });
    if (id === 'huss') for (let i = 0; i < 20; i++) F.at(.4 + (i >> 1) * .55 + (i % 2) * .16, () => { const x = ((i >> 1) % 5 - 2) * 300, z = i % 2 ? 90 : -90; F.rise(V3(x * .4 + z, 20, 0), V3(x + z * 1.5, 620 + (i % 3) * 120, 0), .7, 'white', p => F.ball(p, 170, 100 * k, i % 2 ? 'cyan' : 'orange', { inner: 'white', life: 1.6 })); });
    if (id === 'love') [[0, 700, 360], [-640, 640, 240], [640, 640, 240], [-290, 1040, 150], [290, 1040, 150]].forEach(([x, y, z], i) => F.at(1 + i * .75, () => { const n = (z > 200 ? 170 : 100) * (this.low ? .65 : 1), pts = Array.from({ length: n * 1.6 | 0 }, (_, q) => { const [a, b] = heartAt(q < n ? q / n : (q - n) / (n * .6)), c = q < n ? 1 : .62; return [x + a * z * c, y + b * z * c, 0, q < n ? (i ? 'pink' : 'red') : 'white']; }); F.picture(V3(x, y, 0), pts, 'pink', 3.2); }));
    if (id === 'back') for (let i = 0; i < 18; i++) F.at(.6 + i * .3 + (i > 8 ? .5 : 0), () => { const a = i < 9 ? i / 8 : (17 - i) / 8, p = V3(lerp(-780, 780, a), 560 + 300 * Math.sin(a * 3.14159), 0); F.ball(p, 210, 130 * k, i < 9 ? 'orange' : 'red', { inner: 'gold', trail: .5 }); if (i % 3 === 2) F.willow(p, 260, 150 * k, 'orange'); });
    if (id === 'skibidi') for (let i = 0; i < 26; i++) F.at(.5 + i * .22, () => { const p = V3((r() - .5) * 1400, 430 + r() * 480, 0), c = ['green', 'pink', 'gold', 'cyan', 'purple'][i % 5]; F.ring(p, 120 + r() * 110, this.low ? 60 : 120, c, (r() - .5) * .9, [0, 3, 4, 5][i % 4], r() * 3); if (i % 3 === 0) F.crackle(p, 150, 50 * k, 'white'); });
    if (id === 'rizz') for (let i = 0; i < 9; i++) F.at(.8 + i * .62, () => { const p = V3((i % 3 - 1) * 480, 600 + (i * 5 % 3) * 130, 0); F.ball(p, 290, 200 * k, i % 2 ? 'purple' : 'gold', { twinkle: 1, life: 3.4, inner: i % 2 ? 'gold' : 'purple' }); });
    if (id === 'six') for (let i = 0; i < 14; i++) F.at(.3 + i * .36, () => { const six = i % 2 === 0, p = V3((six ? -1 : 1) * (260 + i % 3 * 210), 620 + (i * 5 % 4) * 90, 0); F.ball(p, 300, 230 * k, six ? 'cyan' : 'orange', { inner: six ? 'blue' : 'gold', life: 2.6, trail: .35 }); if (i % 3 === 0) F.crackle(p, 200, 80 * k, 'white'); });
    if (id === 'weng') for (let i = 0; i < 44; i++) F.at(.5 + i * .13, () => { const a = i * .5, q = 60 + i * 13, p = V3(Math.cos(a) * q * 1.3, 690 + Math.sin(a) * q * .55, 0); F.ball(p, 85, 46 * k, ['gold', 'orange', 'purple', 'pink'][i % 4], { life: 1.9, inner: i % 3 ? null : 'white' }); });
    if (id === 'ulti') { for (let i = 0; i < 14; i++) F.at(.3 + i * .2, () => F.ring(V3(0, 700, 0), 420 - i * 27, 60 * k, i % 2 ? 'cyan' : 'blue', i * .22)); F.at(3.3, () => { const p = V3(0, 700, 0); F.ball(p, 620, 400 * k, 'cyan', { bright: 2.6, inner: 'blue', trail: .5, life: 3.4 }); }); F.at(4.5, () => F.willow(V3(0, 760, 0), 700, 420 * k)); for (let i = 0; i < 8; i++) F.at(4 + i * .28, () => F.ball(V3((i % 2 ? 1 : -1) * (260 + i * 60), 560 + i % 3 * 150, 0), 200, 120 * k, i % 2 ? 'gold' : 'cyan', { inner: 'white' })); }
  }
  // words written with sparks, x and y are the middle, w is how wide the canvas of 420 x 150 is drawn
  words(text, x0, y0, w, top, low, font = '900 150px Impact,"Arial Black",sans-serif') {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 420; c.height = 150; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 210, 82);
    const d = g.getImageData(0, 0, 420, 150).data, step = this.low ? 6 : 4, pts = []; for (let y = 0; y < 150; y += step) for (let x = 0; x < 420; x += step) if (d[(y * 420 + x) * 4 + 3] > 128) pts.push([x0 + (x / 420 - .5) * w, y0 + (75 - y) / 420 * w, 0, y < 75 ? top : low]);
    return pts;
  }
  year(aspect) {
    const pts = this.words('2027', 0, 640, Math.min(1300, 1650 * aspect) * 1.2, 'gold', 'orange');
    this.fw.rise(V3(0, 20, 0), V3(0, 640, 0), 1, 'gold', p => { this.fw.picture(p, pts, 'gold', 7.5); this.fw.crackle(p, 420, 120 * (this.low ? .5 : 1)); });
  }
  // one shell of the endless show, or where the visitor tapped
  random(aspect, at) {
    const F = this.fw, r = Math.random, k = this.low ? .5 : 1, w = Math.min(2300, 1500 * aspect), p = at || V3((r() - .5) * w, 430 + r() * 620, (r() - .5) * 300), c = PARTY[r() * 8 | 0], c2 = PARTY[r() * 8 | 0], z = r();
    F.rise(V3(p.x * .8, 20, 0), p, at ? .55 : .95, 'gold', o => {
      if (z < .2) F.willow(o, 300, 190 * k);
      else if (z < .32) { F.ring(o, 210, 84 * k, c, r() * 1.3); F.ring(o, 210, 84 * k, c2, -r() * 1.3); F.ball(o, 90, 60 * k, 'white', { life: 1.4 }); }
      else if (z < .42) F.picture(o, Array.from({ length: 90 * k + 20 | 0 }, (_, i, n = 90 * k + 20 | 0) => { const [a, b] = heartAt(i / n); return [o.x + a * 170, o.y + b * 170, o.z]; }), 'pink', 2.6);
      else if (z < .55) { F.ball(o, 230, 130 * k, c, { life: 1.9 }); F.at(.75, () => { for (let i = 0; i < 6; i++) { const a = i * 1.047; F.crackle(V3(o.x + Math.cos(a) * 170, o.y + Math.sin(a) * 170, o.z), 70, 24 * k, i % 2 ? 'gold' : 'white'); } }); }
      else F.ball(o, 200 + r() * 210, 220 * k, c, { inner: r() < .6 ? (r() < .5 ? 'white' : c2) : null, twinkle: r() < .4 ? 1 : 0, life: 2.6 });
    });
  }
  // now and then a whole row at once, fanning out over the skyline
  volley() {
    const F = this.fw, k = this.low ? .5 : 1, a = PARTY[Math.random() * 8 | 0], b = PARTY[Math.random() * 8 | 0];
    for (let i = -4; i <= 4; i++) F.at(Math.abs(i) * .13, () => F.rise(V3(i * 60, 20, 100), V3(i * 270, 760 - Math.abs(i) * 55, 100), .85, i % 2 ? a : b, o => F.ball(o, 170, 100 * k, i % 2 ? a : b, { inner: 'white', life: 2.1 })));
  }
}
