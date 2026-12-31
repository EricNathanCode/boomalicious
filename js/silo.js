// Silo 63: the lid lifts, the rocket leaves. t = 0 is the start of the countdown voice, ignition is at 5.2 s.
import * as T from '../lib/three.module.min.js';
import { V3, lerp, smooth, clamp, rng, NOISE } from './gfx.js';
import { Smoke } from './puffs.js';
import { Fireworks, PARTY } from './fireworks.js';
import { skin, lathe, missile, flame } from './missiles.js';

export const IGNITE = 5.2, LIFT = 6.1, SILO_END = 13.2;
export class Silo {
  constructor(img, low) {
    const s = this.scene = new T.Scene(), R = rng(5); this.img = img; this.low = low;
    this.camera = new T.PerspectiveCamera(50, 1, .1, 4000);
    const tex = (i, n) => { const t = new T.Texture(i); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(n, n); t.anisotropy = 8; t.needsUpdate = true; return t; };
    const conc = new T.MeshStandardMaterial({ map: tex(img.concrete, .13), roughness: .9, color: 0x9db3c8 });
    const green = new T.MeshStandardMaterial({ map: tex(img.metal, 2), roughness: .55, metalness: .3, color: 0xcfe6d8, side: T.DoubleSide });
    const rust = new T.MeshStandardMaterial({ color: 0x6b3416, roughness: .85 });
    const add = (g, m, x = 0, y = 0, z = 0, p = s) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
    // ground: apron, field
    const flat = (a, b, m, y) => { const g = new T.RingGeometry(a, b, 72, 1), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i)); const o = add(g, m, 0, y, 0); o.rotation.x = -Math.PI / 2; o.receiveShadow = true; return o; };
    flat(4.4, 10.5, conc, 0); flat(2.55, 4.4, conc, -2.1);
    const gc = document.createElement('canvas'); gc.width = gc.height = 512; const g = gc.getContext('2d'); g.fillStyle = '#4b4527'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 15000; i++) { g.strokeStyle = `hsla(${50 + R() * 38},${25 + R() * 25}%,${12 + R() * 34}%,.7)`; const x = R() * 512, y = R() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R() * 8 - 4, y - 3 - R() * 9); g.stroke(); }
    const grass = new T.CanvasTexture(gc); grass.colorSpace = T.SRGBColorSpace; grass.wrapS = grass.wrapT = T.RepeatWrapping; grass.repeat.set(.16, .16); grass.anisotropy = 8;
    flat(10.4, 1200, new T.MeshStandardMaterial({ map: grass, roughness: 1 }), -.03);
    // shaft, two rusty rims, ladder
    const tube = (r, y0, y1, m) => add(new T.CylinderGeometry(r, r, y1 - y0, 64, 1, true), m, 0, (y0 + y1) / 2, 0);
    tube(4.4, -2.1, .02, green); tube(2.55, -44, -1.5, new T.MeshStandardMaterial({ map: tex(img.concrete, 3), side: T.BackSide, roughness: .9 }));
    for (const [r, y, w] of [[4.45, .03, .13], [2.6, -1.5, .14]]) { const o = add(new T.TorusGeometry(r, w, 10, 72), rust, 0, y, 0); o.rotation.x = Math.PI / 2; }
    for (let i = 0; i < 30; i++) add(new T.BoxGeometry(.5, .04, .04), rust, 0, -1.6 - i * .4, -2.42);
    // the lid, after the photo: a stepped steel plug with a dished top and a yellow stripe
    const P = [[0, -1.5], [2.45, -1.5], [2.8, -1.15], [3.45, -1], [3.6, -.4], [4.15, -.25], [4.2, .05], [4.32, .08], [4.36, .36], [4.75, .5], [5.05, 1], [4.98, 1.08], [3.2, .98], [0, 1.02]];
    const map = skin(2048, 512, (g, w, h) => { const y = v => (v + 1.5) / 2.58 * h; g.fillStyle = '#7d8f78'; g.fillRect(0, 0, w, h); g.fillStyle = '#5d7a5f'; g.fillRect(0, y(.36), w, h); g.fillStyle = '#d9a514'; g.fillRect(0, y(.04), w, y(.37) - y(.04));
      for (let i = 0; i < 300; i++) { const x = R() * w, v = [-.4, .04, .38, .9][i % 4], l = 12 + R() * 60, q = g.createLinearGradient(0, y(v), 0, y(v) - l); q.addColorStop(0, `rgba(${84 + R() * 40},${38 + R() * 16},14,${.15 + R() * .35})`); q.addColorStop(1, 'rgba(90,44,16,0)'); g.fillStyle = q; g.fillRect(x, y(v) - l, 2 + R() * 7, l); } }, null);
    this.lid = new T.Group(); this.lid.position.set(0, 1, -5.7); s.add(this.lid);   // turns around the hinge pin
    const l = lathe(P, map, 96); l.material.roughness = .6; l.position.set(0, -1, 5.7); l.castShadow = true; this.lid.add(l);
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, b = add(new T.BoxGeometry(.34, .3, .1), green, Math.cos(a) * 3.62, -1.72, 5.7 + Math.sin(a) * 3.62, this.lid); b.rotation.y = -a + Math.PI / 2; }
    // the hinge: bearing blocks on a concrete footing, one thick pin, two arms over the lid
    const chrome = new T.MeshStandardMaterial({ color: 0x8a9397, roughness: .4, metalness: .7 }), dk = new T.MeshStandardMaterial({ color: 0x55645a, roughness: .55, metalness: .3 }), yel = new T.MeshStandardMaterial({ color: 0xc8930f, roughness: .6 });
    const solid = (g, m, x, y, z, p) => { const o = add(g, m, x, y, z, p); o.castShadow = o.receiveShadow = true; return o; }, roll = (r, l) => new T.CylinderGeometry(r, r, l, 28).rotateZ(Math.PI / 2);
    solid(new T.BoxGeometry(10.4, .5, 2.6), conc, 0, .2, -6.4); solid(roll(.24, 9.6), chrome, 0, 1, -5.7);
    for (const k of [-1, 1]) {
      for (const x of [2.55, 4.45]) { solid(new T.BoxGeometry(.5, 1.1, 1.5), dk, k * x, .75, -5.8); solid(roll(.55, .5), dk, k * x, 1, -5.7); solid(roll(.34, .6), yel, k * x, 1, -5.7); for (const z of [-6.8, -4.95]) add(new T.CylinderGeometry(.09, .09, .16, 6), chrome, k * x, .5, z); }
      solid(roll(.5, 1.2), green, k * 3.5, 0, 0, this.lid); solid(new T.BoxGeometry(.95, .55, 9.2), green, k * 3.5, .3, 4.4, this.lid).scale.z = .78; solid(new T.BoxGeometry(.3, .5, 1.4), dk, k * 3.5, -.35, 1.1, this.lid);
      solid(new T.BoxGeometry(1, .3, 1.2), dk, k * 5.9, .15, 1.6); solid(roll(.26, .7), yel, k * 5.9, .45, 1.6); solid(new T.BoxGeometry(1.1, .4, .6), dk, k * 5.3, -.4, 3.2, this.lid); solid(roll(.22, .7), yel, k * 5.9, -.4, 3.2, this.lid);
    }
    // two three-stage pistons between ground mount and lid mount
    this.legs = [-1, 1].map(k => { const o = new T.Group(); for (const [w, m] of [[.12, chrome], [.18, chrome], [.26, dk]]) solid(new T.CylinderGeometry(w, w, 1, 18), m, 0, .5, 0, o); s.add(o); return { o, a: V3(k * 5.9, .45, 1.6), b: V3(k * 5.9, -.4, 3.2) }; });
    // lamp posts, a vent like the one in the photo
    s.add(Object.assign(lathe([[1.5, 0], [1.35, .3], [1.05, 1.9], [1.16, 1.95], [1.16, 2.2], [.95, 2.42], [0, 2.55]], skin(512, 512, (g, w, h) => { g.fillStyle = '#5d6b58'; g.fillRect(0, 0, w, h); g.fillStyle = '#d6d6cc'; g.fillRect(0, h * .76, w, h * .11); }, null)), {})).children.at(-1).position.set(-8.6, 0, 2.2);
    s.add(new T.HemisphereLight(0x3a4c70, 0x15120a, .5)); const moon = new T.DirectionalLight(0xb4c6ee, 1.3); moon.position.set(-30, 40, 20); s.add(moon);
    for (const [x, z, k] of [[17, 10, 1], [-15, 13, 0]]) {
      add(new T.CylinderGeometry(.1, .14, 9, 8), dk, x, 4.5, z); add(new T.BoxGeometry(.9, .5, .4), new T.MeshBasicMaterial({ color: new T.Color(9, 7, 4.5) }), x, 9, z).lookAt(0, 0, 0);
      const l = new T.SpotLight(0xffe6c4, 1000, 90, .55, .6); l.position.set(x, 9, z); l.target.position.set(0, 0, -1); s.add(l, l.target); if (k) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.002; }
    }
    this.fire = new T.PointLight(0xff9a4a, 0, 0, 1.7); s.add(this.fire); this.pit = new T.PointLight(0xffb070, 0, 40, 1.6); this.pit.position.set(0, -4, 0); s.add(this.pit);
    // far away: a ring of real 3D mountains, and the neighbours already lighting theirs
    const val = (() => { const g = Float32Array.from({ length: 4096 }, R); return (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const v = (i, j) => g[(i & 63) + (j & 63) * 64]; return lerp(lerp(v(i, j), v(i + 1, j), a), lerp(v(i, j + 1), v(i + 1, j + 1), a), b); }; })();
    const NA = 420, NR = 64, mp = [], mc = [], mi = []; for (let r = 0; r <= NR; r++) for (let a = 0; a <= NA; a++) {
      const k = r / NR, an = -Math.PI + a / NA * Math.PI, d = 330 + 1500 * k, x = Math.cos(an) * d, z = Math.sin(an) * d; let h = 0, amp = 1, f = .0024, w = 1;
      for (let o = 0; o < 6; o++) { let n = 1 - Math.abs(val(x * f + o * 17, z * f + o * 9) * 2 - 1); n *= n * w; w = Math.min(1, n * 1.6); h += n * amp; amp *= .4; f *= 2.07; }
      const my = h * (26 + 185 * smooth(.02, .8, k)) * smooth(0, .16, k) - 3, sn = smooth(95, 150, my + (val(x * .03, z * .03) - .5) * 60); mp.push(x, my, z); mc.push(lerp(.34, .95, sn), lerp(.4, 1, sn), lerp(.4, 1.1, sn)); if (r < NR && a < NA) { const i = r * (NA + 1) + a; mi.push(i, i + 1, i + NA + 1, i + 1, i + NA + 2, i + NA + 1); } }
    const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.Float32BufferAttribute(mp, 3)); mg.setAttribute('color', new T.Float32BufferAttribute(mc, 3)); mg.setIndex(mi); mg.computeVertexNormals(); add(mg, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide }));
    s.fog = new T.FogExp2(0x1b1a26, .00055);
    s.add(sky(2500));
    this.fw = new Fireworks(1400); s.add(this.fw.mesh); this.smoke = new Smoke(low ? 330 : 620, true); s.add(this.smoke.puffs.mesh);
    this.plume = flame(1, 1); s.add(this.plume);
  }
  start(m) {
    this.m = m; this.t = 0; if (this.rocket) this.scene.remove(this.rocket);
    this.rocket = missile(m, this.img.metal); this.rocket.traverse(o => o.castShadow = true); this.scene.add(this.rocket); this.smoke.clear(); this.fw.clear(); this.y0 = -m.len - 2.6; this.next = 0; this.acc = 0;
    this.r = Math.max(.75, m.dia / 2); this.plume.scale.set(this.r * .9, this.r * 15, this.r * .9);
  }
  step(dt, aspect) {
    const t = this.t += dt, S = this.smoke, m = this.m, r = this.r;
    const up = smooth(.2, 1.2, t), tip = smooth(.3, 4.8, t); this.lid.rotation.x = -tip * 1.66; this.lid.updateMatrixWorld();
    for (const l of this.legs) { const b = this.lid.localToWorld(l.b.clone()), d = b.clone().sub(l.a), L = d.length(); l.o.position.copy(l.a); l.o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.divideScalar(L)); [1, .72, .44].forEach((q, i) => { const n = Math.min(L * q, [99, 5.6, 3.6][i]); l.o.children[i].scale.y = n; l.o.children[i].position.y = n / 2; }); }
    const f = Math.max(0, t - LIFT), y = this.y0 + 4.6 * f * f, base = y - r * .8, on = t > IGNITE; this.rocket.position.set(0, y, 0); this.rocket.rotation.y = .5;
    this.plume.visible = on; this.plume.position.set(0, base, 0); this.plume.userData.u.t.value = t; this.plume.userData.u.on.value = smooth(IGNITE, IGNITE + .3, t);
    const fl = on ? .85 + .15 * Math.sin(t * 47) * Math.sin(t * 31) : 0; this.fire.intensity = fl * 2600 * r * smooth(-6, 3, base); this.fire.position.set(0, Math.max(base - r * 5, 1.5), 1);
    this.pit.intensity = on ? fl * 900 * smooth(8, -2, base) : 12 * tip;
    // smoke: first a thin mist, then jets out of the ring, then the trail
    this.acc += dt * (on ? (this.low ? 62 : 120) : 0);
    while (this.acc > 1) {
      this.acc--; const a = Math.random() * 6.283, c = Math.cos(a), q = Math.sin(a), k = Math.random();
      if (!on) S.add(c * 3.4, -1.9, q * 3.4, c * .6, .5 + k * .5, q * .6, .3, .7, 0, 2.6, .5);
      else if (base < 3 && k < .75) { if (q > .3 && Math.random() < .8) continue; const v = 12 + Math.random() * 20; S.add(c * 3.4, -.4, q * 3.4, c * v, 2.5 + Math.random() * 6, q * v, .8, 3.4, .8, 3.4 + Math.random() * 2.4); }
      else if (base > 0 || k < .3) { const h = Math.max(base - r * (4 + 9 * Math.random()), .6); S.add(c * r * .5, h, q * r * .5, c * (2 + (h < 6 ? 16 : 1)), -14 - 10 * k, q * (2 + (h < 6 ? 16 : 1)), r * .7, r * 2.1, .8, 3 + Math.random() * 2); }
    }
    S.eye = this.camera.position; S.step(dt, .75, 1.15, .7);
    const u = S.puffs.u; u.sun.value.copy(this.fire.position); u.sunCol.value.setRGB(15 * fl, 6.6 * fl, 2.2 * fl); u.sunR.value = 7 + r * 5; u.sun2.value.set(14, 9, 9); u.sun2Col.value.setRGB(.9, .72, .5); u.sun2R.value = 16; u.sky.value.setRGB(.022, .028, .045); u.ground.value.setRGB(.02, .014, .008);
    if (t > this.next) { this.next = t + .35 + Math.random() * .5; this.fw.ball(V3((Math.random() - .5) * 900, 50 + Math.random() * 90, -700), 26 + Math.random() * 22, 46, PARTY[Math.random() * 8 | 0], { bright: 1.6 }); }
    this.fw.step(dt);
    const C = this.camera, w = smooth(4.3, 6.6, t), near = aspect < 1; C.fov = near ? 66 : 50; C.aspect = aspect;
    C.position.set(lerp(11.5, 24, w), lerp(5.6, 2.2, w), lerp(19, 44, w)); const ly = clamp(y + m.len * .45, 1, 1e4); C.lookAt(0, lerp(3.1, Math.max(8, ly), smooth(LIFT - .3, LIFT + 1.2, t) * w), 0); C.updateProjectionMatrix();
    this.shake = on ? .006 * smooth(IGNITE, IGNITE + .5, t) * (1 - .6 * smooth(8, SILO_END, t)) : .0007 * up;
  }
}
export function sky(r, u = { flash: { value: new T.Color(0, 0, 0) }, warm: { value: .05 } }) {
  const m = new T.Mesh(new T.SphereGeometry(r, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { ...u, noise: { value: NOISE } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D noise; uniform vec3 flash; uniform float warm; varying vec3 d; float h(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55); }
      void main(){ vec3 n = normalize(d); float y = max(n.y,0.); vec3 c = mix(vec3(.011,.017,.034),vec3(.0012,.0022,.007),pow(y,.45)) + vec3(1.,.5,.2)*warm*exp(-y*9.);
        vec2 q = n.xz/(y+.12); float cl = smoothstep(.45,.85,texture2D(noise,q*.09).r*.65+texture2D(noise,q*.23).g*.35)*smoothstep(.02,.25,y);
        vec3 g = floor(n*230.); float s = step(.9975,h(g)); vec3 f = fract(n*230.)-.5; c += s*smoothstep(.35,0.,length(f))*(.25+h(g+3.))*.6*(1.-cl)*smoothstep(0.,.2,y);
        c = mix(c,vec3(.006,.007,.011)+vec3(1.,.5,.2)*warm*.12,cl*.8); c += flash*(.25+cl)*exp(-y*1.2); gl_FragColor = vec4(c,1.); }` }));
  m.userData.u = u; m.renderOrder = -2; return m;
}
