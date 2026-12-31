// The target: a night skyline over water. The hit, the mushroom cloud, and then the cloud goes off as fireworks.
import * as T from '../lib/three.module.min.js';
import { V3, lerp, smooth, clamp, rng, NOISE } from './gfx.js';
import { Puffs } from './puffs.js';
import { Fireworks, PARTY } from './fireworks.js';
import { heartAt } from './missiles.js';
import { sky } from './silo.js';

export const HIT = 1.6, BURST = 7.4, YEAR = 14.5, DIVE = 4;
const LIGHTS = `uniform vec3 bP,bC,f1P,f1C; uniform float wave,back;
  vec3 lit(vec3 p, vec3 n){ vec3 d = bP-p; float l = length(d); vec3 c = bC*max(dot(n,d/l)*.8+.2,0.)/(1.+l*l/160000.); d = f1P-p; l = length(d); return c + f1C*max(dot(n,d/l)*.7+.3,0.)/(1.+l*l/360000.); }
  float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float on(vec3 p){ float r = length(p.xz); return mix(1.-smoothstep(-20.,60.,wave-r), 1., back*step(420.,r)); }`;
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
    this.puffs = new Puffs(low ? 420 : 760, false, true); this.scene.add(this.puffs.mesh); this.fw = new Fireworks(low ? 4200 : 9000); this.scene.add(this.fw.mesh);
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
  start(c, m) { this.build(c); this.m = m; this.t = 0; this.shown = 0; this.fw.clear(); this.puffs.begin(); this.puffs.end(); const u = this.u; u.wave.value = -100; u.back.value = 0; u.bC.value.setRGB(0, 0, 0); u.f1C.value.setRGB(0, 0, 0); this.sky.userData.u.flash.value.setRGB(0, 0, 0); this.sky.userData.u.warm.value = .05; this.trail.visible = false;
    for (let i = 0; i < 16; i++) this.fw.at(HIT + .3 + i * .33, () => { const a = Math.random() * 6.283, h = 170 + 420 * (1 - Math.exp(-i * .33 / 3)); this.fw.ball(V3(Math.cos(a) * (180 + i * 14), h + Math.sin(a) * 150, 260), 150 + Math.random() * 120, this.low ? 45 : 90, PARTY[i % 8], { inner: 'white', trail: .3 }); }); }
  // falling towards the city, k from 0 to 1
  dive(k, aspect) {
    const C = this.camera, e = k * k * (.55 + .45 * k), h = lerp(1750, 70, e); C.fov = 58; C.aspect = aspect; C.position.set(-260 * (1 - e) + Math.sin(k * 31) * 1.5, h, lerp(480, 120, e)); C.up.set(0, 1, 0); C.lookAt(0, 0, lerp(-520, -60, e)); C.rotateZ(.25 * (1 - k)); C.updateProjectionMatrix(); this.h = h; this.u.t.value += .016; this.fw.step(0);   // sends the cleared sky, or the last show would still hang there
    return [[this.scene, C]];
  }
  step(dt, aspect) {
    const t = this.t += dt, u = this.u, b = t - HIT, C = this.camera, F = this.fw; u.t.value = t;
    C.fov = aspect < 1 ? 62 : 45; C.aspect = aspect; C.up.set(0, 1, 0); C.position.set(Math.sin(t * .05) * 60, 9, 2300); C.lookAt(0, aspect < 1 ? 640 : 455, 0); C.updateProjectionMatrix(); C.updateMatrixWorld();
    this.trail.visible = b < 0 && t > .5; if (this.trail.visible) { const k = (t - .5) / (HIT - .5), h = 2100 * (1 - k * k); this.trail.position.set(h * .35, h + 200, 0); this.trail.scale.set(1, 420, 1); this.trail.rotation.z = -.337; }
    const hot = b > 0 ? 95 * Math.exp(-b * 3.2) + 20 * Math.exp(-b * .62) : 0, H = 120 + 560 * (1 - Math.exp(-b / 3.2));
    u.bP.value.set(0, b > 0 ? H : 100, 60); const hc = i => hot * (.35 + .5 * (.5 + .5 * Math.cos(b * 2.1 + i * 2.094))), cr = hc(0), cg = hc(2), cb = hc(1); u.bC.value.setRGB(cr, cg, cb);   // the light on the city runs through all the colors
    this.sky.userData.u.flash.value.setRGB(cr * .009, cg * .009, cb * .009); this.flash = b > 0 ? 9 * Math.exp(-b * 5) : 0; this.shake = b > .45 ? .011 * Math.exp(-(b - .45) * 1.1) : 0; this.ring = b > 0 && b < 3 ? b * .55 : 0;
    F.step(dt); const L = F.glow({}); if (L.power) { u.f1P.value.copy(L.p); const k = Math.min(L.power, 60) * .22; u.f1C.value.setRGB(L.col[0] * k, L.col[1] * k, L.col[2] * k); this.sky.userData.u.flash.value.add({ r: L.col[0] * k * .003, g: L.col[1] * k * .003, b: L.col[2] * k * .003 }); } else u.f1C.value.setRGB(0, 0, 0);
    this.lamp.position.copy(b > 0 && t < BURST ? u.bP.value : L.p || u.bP.value); const lc = t < BURST ? u.bC.value : u.f1C.value; this.lamp.color.copy(lc); this.lamp.intensity = 260;
    if (b > 0 && t < BURST + 3.5) this.cloud(b, H, t); else { this.puffs.begin(); this.puffs.end(); }
    if (t > BURST && !this.shown) { this.shown = 1; this.show(V3(0, H, 0)); }
    if (t > YEAR && this.shown < 2) { this.shown = 2; this.year(aspect); this.next = t + 3.2; }
    if (this.shown > 1 && t > this.next) { this.next = t + .45 + Math.random() * .5; this.random(aspect); }
    return [[this.scene, C]];
  }
  get horizon() { return V3(0, 0, 700).project(this.camera).y * .5 + .5; }
  cloud(b, H, t) {
    const P = this.puffs, N = P.max, gone = smooth(BURST - .1, BURST + 2.6, t), solid = 1 - gone, puffUp = 1 + gone * .5, nCap = N * .46 | 0, nStem = N * .26 | 0, Rm = 40 + 235 * (1 - Math.exp(-b / 2.8)), rm = 75 + 105 * (1 - Math.exp(-b / 3)), cool = Math.exp(-b / 3.6), grow = Math.min(1, b * 3.5 + .1); P.begin();
    const pulse = 1.1 * Math.exp(-((t - BURST) ** 2) * 9);
    for (let i = 0; i < N; i++) {
      const [a, c, d, s] = this.seeds[i], th = a * 6.283 + b * .05;
      if (i < nCap) { const ph = c * 6.283 - 3.2 * (1 - Math.exp(-b / 4)) * 2, q = i % 5 ? (Rm + rm * Math.cos(ph)) : Rm * Math.sqrt(d) * .9, y = i % 5 ? rm * .82 * Math.sin(ph) : rm * .62 * (1 - d * .4); P.put(Math.cos(th) * q * puffUp, H + y, Math.sin(th) * q * puffUp, (62 + d * 58) * grow, (1.35 * cool * (i % 5 ? .95 - .4 * Math.cos(ph) : .7) + pulse), solid, s, 1); }
      else if (i < nCap + nStem) { const k = (c + b * .09) % 1, q = (34 + 60 * (2 * k - 1) ** 2) * Math.sqrt(d) * 1.1; P.put(Math.cos(th + k * 3) * q, k * (H - rm * .2), Math.sin(th + k * 3) * q, (40 + a * 34) * grow, 1.3 * cool * (1.05 - k * .3) + pulse * .6, solid * Math.min(1, k * 8 + .3), s, .85); }
      else { const q = 1000 * (1 - Math.exp(-b / 2.6)) * (.45 + .55 * c), z = Math.sin(th) * q; P.put(Math.cos(th) * q, 12 + 30 * d * grow, z, (30 + 48 * d) * grow, .95 * Math.exp(-b * 1.5), Math.min(solid, 1 - smooth(4, 7.5, b)), s, .8); }
    }
    P.end(); const u = P.u, h = this.u.bC.value; u.sun.value.set(0, H * .55, 40); u.sunCol.value.setRGB(h.r * .1, h.g * .1, h.b * .1); u.sunR.value = 420; u.sun2.value.copy(this.u.f1P.value).setZ(300); u.sun2Col.value.copy(this.u.f1C.value).multiplyScalar(.35); u.sun2R.value = 500; u.tint.value.setRGB(.4, .35, .31); u.sky.value.setRGB(.03, .034, .05); u.ground.value.setRGB(.05, .026, .012);
  }
  show(o) {
    const F = this.fw, k = this.low ? .5 : 1, r = Math.random, id = this.m.id;
    F.ball(o, 430, 620 * k, 'gold', { bright: 7, inner: 'red', trail: .5, life: 3 }); F.crackle(o, 330, 200 * k);
    if (id === 'boompanes') for (let i = 0; i < 5; i++) F.at(.8 + i * 1.05, () => { const p = V3([-520, 520, 0, -300, 300][i], [660, 660, 860, 780, 780][i], 0); F.ball(p, 400, 420 * k, i % 2 ? 'gold' : 'red', { bright: 6.5, inner: i % 2 ? 'red' : 'gold', life: 2.8 }); F.crackle(p, 260, 90 * k); });
    if (id === 'huss') for (let i = 0; i < 20; i++) F.at(.4 + (i >> 1) * .55 + (i % 2) * .16, () => { const x = ((i >> 1) % 5 - 2) * 300, z = i % 2 ? 90 : -90; F.rise(V3(x * .4 + z, 20, 0), V3(x + z * 1.5, 620 + (i % 3) * 120, 0), .7, 'white', p => F.ball(p, 170, 100 * k, i % 2 ? 'cyan' : 'orange', { inner: 'white', life: 1.6 })); });
    if (id === 'love') [[0, 700, 360], [-640, 640, 240], [640, 640, 240], [-380, 920, 160], [380, 920, 160]].forEach(([x, y, z], i) => F.at(1 + i * .75, () => { const n = (z > 200 ? 170 : 100) * (this.low ? .65 : 1), pts = Array.from({ length: n * 1.6 | 0 }, (_, q) => { const [a, b] = heartAt(q / n), c = q < n ? 1 : .62; return [x + a * z * c, y + b * z * c, 0, q < n ? (i ? 'pink' : 'red') : 'white']; }); F.picture(V3(x, y, 0), pts, 'pink', 3.2); }));
    if (id === 'back') for (let i = 0; i < 18; i++) F.at(.6 + i * .3 + (i > 8 ? .5 : 0), () => { const a = i < 9 ? i / 8 : (17 - i) / 8, p = V3(lerp(-780, 780, a), 560 + 300 * Math.sin(a * 3.14159), 0); F.ball(p, 210, 130 * k, i < 9 ? 'orange' : 'red', { inner: 'gold', trail: .5 }); if (i % 3 === 2) F.willow(p, 260, 150 * k, 'orange'); });
    if (id === 'skibidi') for (let i = 0; i < 26; i++) F.at(.5 + i * .22, () => { const p = V3((r() - .5) * 1400, 430 + r() * 480, 0), c = ['green', 'pink', 'gold', 'cyan', 'purple'][i % 5]; F.ring(p, 110 + r() * 110, 66 * k, c, r() * 1.2, [0, 3, 4, 5][i % 4], r() * 3); if (i % 3 === 0) F.crackle(p, 150, 50 * k, 'white'); });
    if (id === 'rizz') for (let i = 0; i < 9; i++) F.at(.8 + i * .62, () => { const p = V3((i % 3 - 1) * 480, 600 + (i * 5 % 3) * 130, 0); F.ball(p, 290, 200 * k, i % 2 ? 'purple' : 'gold', { twinkle: 1, life: 3.4, inner: i % 2 ? 'gold' : 'purple' }); });
    if (id === 'six') for (let i = 0; i < 4; i++) F.at(.9 + i * 1.25, () => { const six = i % 2 === 0, x = six ? -330 : 330, y = six ? 690 : 740; F.picture(V3(x, y, 0), this.words(six ? '6' : '7', x, y, 2300, six ? 'cyan' : 'orange', six ? 'cyan' : 'gold', '150px Arial,sans-serif'), six ? 'cyan' : 'orange', 2.7); });
    if (id === 'weng') for (let i = 0; i < 44; i++) F.at(.5 + i * .13, () => { const a = i * .5, q = 60 + i * 13, p = V3(Math.cos(a) * q * 1.3, 690 + Math.sin(a) * q * .55, 0); F.ball(p, 85, 46 * k, ['gold', 'orange', 'purple', 'pink'][i % 4], { life: 1.9, inner: i % 3 ? null : 'white' }); });
    if (id === 'ulti') { for (let i = 0; i < 14; i++) F.at(.3 + i * .2, () => F.ring(V3(0, 700, 0), 420 - i * 27, 60 * k, i % 2 ? 'cyan' : 'blue', i * .22)); F.at(3.3, () => { const p = V3(0, 700, 0); F.ball(p, 620, 480 * k, 'cyan', { bright: 3.5, inner: 'blue', trail: .5, life: 3.4 }); }); F.at(3.9, () => F.willow(V3(0, 760, 0), 700, 800 * k)); for (let i = 0; i < 8; i++) F.at(4 + i * .28, () => F.ball(V3((i % 2 ? 1 : -1) * (260 + i * 60), 560 + i % 3 * 150, 0), 200, 120 * k, i % 2 ? 'gold' : 'cyan', { inner: 'white' })); }
    if (id === 'giant') { F.at(.9, () => F.willow(V3(0, 800, 0), 620, 950 * k)); F.at(2.6, () => { F.ball(V3(-420, 700, 0), 280, 260 * k, 'red', { inner: 'white' }); F.ball(V3(420, 700, 0), 280, 260 * k, 'red', { inner: 'white' }); }); F.at(4, () => F.willow(V3(0, 860, 0), 700, 1100 * k, 'orange')); }
    if (id === 'chain') for (let i = 0; i < 34; i++) F.at(.8 + i * .13, () => { const a = i / 33, p = V3(lerp(-760, 760, i < 17 ? a * 2 : 2 - a * 2), 900 - 480 * Math.sin(a * 6.283) ** 2 - (i % 2) * 60, 0); F.crackle(p, 95, 34 * k, i % 3 ? 'white' : 'gold'); F.ball(p, 105, 44 * k, i % 2 ? 'red' : 'gold', { life: 1.3 }); });
    if (id === 'swarm') for (let i = 0; i < 26; i++) F.at(.5 + i * .17, () => F.rise(V3((r() - .5) * 1500, 20, 0), V3((r() - .5) * 1500, 420 + r() * 560, 0), .95, 'gold', p => F.ball(p, 130 + r() * 90, 90 * k, PARTY[i % 8], { inner: 'white' })));
    if (id === 'triangle') for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) F.at(.8 + j * 1.25 + i * .22, () => { const p = V3((i - 1) * 440, 620 + (i === 1 ? 210 : 0) + j * 20, 0), c = ['cyan', 'pink', 'gold', 'green'][(i + j) % 4]; F.ring(p, 200, 96 * k, c, 0, 3); F.ring(p, 95, 54 * k, 'white', 0, 3, Math.PI); });
    if (id === 'mini') for (let i = 0; i < 62; i++) F.at(.6 + i * .075, () => { const p = V3((r() - .5) * 1300, 330 + r() * 640, (r() - .5) * 200); F.crackle(p, 80 + r() * 60, 42 * k, i % 4 ? 'white' : 'gold'); });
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
  random(aspect, at) {
    const F = this.fw, r = Math.random, k = this.low ? .5 : 1, w = Math.min(1700, 1500 * aspect), p = at || V3((r() - .5) * w, 480 + r() * 520, 0), c = PARTY[r() * 8 | 0], z = r();
    F.rise(V3(p.x * .8, 20, 0), p, at ? .55 : .95, 'gold', o => z < .3 ? F.willow(o, 260, 170 * k) : z < .5 ? F.ring(o, 190, 80 * k, c, r(), z < .4 ? 3 : 0) : F.ball(o, 170 + r() * 170, 190 * k, c, { inner: r() < .5 ? 'white' : null, twinkle: r() < .4 ? 1 : 0 }));
  }
}
