// The camera bolted to the rocket: first looking back at Earth, then over the nose at the target.
import * as T from '../lib/three.module.min.js';
import { V3, lerp, smooth, clamp, NOISE } from './gfx.js';
import { missile, flame } from './missiles.js';

export const FLIGHT = 14;
export const ll = (lat, lon, r = 1) => { lat *= Math.PI / 180; lon *= Math.PI / 180; return V3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)).multiplyScalar(r); };
export function path(a, b, s, out = V3()) {           // great circle with a hump
  const A = ll(a.lat, a.lon), B = ll(b.lat, b.lon), w = Math.max(A.angleTo(B), .001), k = Math.sin(w);
  out.copy(A).multiplyScalar(Math.sin((1 - s) * w) / k).addScaledVector(B, Math.sin(s * w) / k).normalize(); return out.multiplyScalar(1.006 + clamp(w * .16, .06, .3) * 4 * s * (1 - s));
}
export class Flight {
  constructor(img, earth) {
    this.img = img; const s = this.scene = new T.Scene(), u = this.u = { map: { value: earth }, noise: { value: NOISE }, t: { value: 0 } };
    const V = 'varying vec3 p,w; void main(){ p = normalize(position); w = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }';
    s.add(new T.Mesh(new T.SphereGeometry(1, 128, 96), new T.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: `uniform sampler2D map,noise; uniform float t; varying vec3 p,w;
      void main(){ vec3 n = normalize(p); vec2 q = vec2(atan(n.x,n.z)/6.28318+.5, asin(clamp(n.y,-1.,1.))/3.14159+.5);
        vec2 dx = dFdx(q), dy = dFdy(q); dx.x = fract(dx.x+.5)-.5; dy.x = fract(dy.x+.5)-.5;
        vec3 c = pow(textureGrad(map,q,dx,dy).rgb,vec3(2.2)); float l = max(c.r-c.b*.55,0.); c = c*vec3(.5,.75,1.)*.7 + vec3(1.,.62,.26)*l*7.;
        vec2 a = q*vec2(14.,7.); float cl = texture2D(noise,a*.5+t*.002).r*.6+texture2D(noise,a*1.7-t*.003).g*.4; cl = smoothstep(.5,.82,cl); c = mix(c,vec3(.035,.045,.065)+l*vec3(.5,.3,.12),cl*.75);
        vec3 v = normalize(cameraPosition-w); float f = pow(1.-max(dot(n,v),0.),3.5); c += vec3(.1,.32,.85)*f*1.1; gl_FragColor = vec4(c,1.); }` })));
    s.add(new T.Mesh(new T.SphereGeometry(1.028, 96, 64), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: V, fragmentShader: 'varying vec3 p,w; void main(){ vec3 v = normalize(cameraPosition-w); float f = max(dot(normalize(p),-v),0.); gl_FragColor = vec4(vec3(.12,.4,1.)*pow(smoothstep(0.,.3,f),2.)*.9,1.); }' })));
    const st = [], c = V3(); for (let i = 0; i < 2600; i++) { c.randomDirection().multiplyScalar(40); st.push(c.x, c.y, c.z); }
    s.add(new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(st, 3)), new T.PointsMaterial({ color: 0x99a4bb, size: 1.3, sizeAttenuation: false })));
    this.arcs = new T.Group(); s.add(this.arcs);
    const n = this.nose = new T.Scene(); n.add(new T.HemisphereLight(0x5d7fb8, 0x2a2016, .9)); const k = new T.DirectionalLight(0xdfe8ff, 1.5); k.position.set(3, 1, 4); n.add(k); this.glow = new T.PointLight(0xff8a3a, 0, 0, 1.4); n.add(this.glow);
    this.plume = flame(1, 1); n.add(this.plume); this.cam = new T.PerspectiveCamera(62, 1.6, .001, 100); this.ncam = new T.PerspectiveCamera(62, 1.6, .02, 400); this.q = new T.Quaternion();
  }
  start(m, from, to, war) {
    this.t = 0; this.m = m; this.from = from; this.to = to; if (this.rocket) this.nose.remove(this.rocket); this.nose.add(this.rocket = missile(m, this.img.metal));
    for (const o of this.arcs.children) o.geometry.dispose(); this.arcs.clear();
    for (const a of war) { const pts = []; for (let i = 0; i <= 60; i++) pts.push(path(a.from, a.to, i / 60)); const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: new T.Color(...a.col).multiplyScalar(2.2) })); l.userData = a; this.arcs.add(l); }
    const r = m.dia / 2; this.plume.position.y = -r * .8; this.plume.scale.set(r * 1.7, m.len * .9, r * 1.7);
  }
  get s() { const k = clamp(this.t / FLIGHT); return .012 + .95 * (k * k * (1.6 - .6 * k)); }
  layers(dt, aspect) {
    this.t += dt; const t = this.t, s = this.s, m = this.m, r = m.dia / 2; this.u.t.value = t;
    const p = path(this.from, this.to, s), f = path(this.from, this.to, s + .004).sub(p).normalize(), up = p.clone().normalize(), side = V3().crossVectors(f, up).normalize(); up.crossVectors(side, f);
    this.q.setFromRotationMatrix(new T.Matrix4().makeBasis(side, f, up));   // rocket space: y ahead, z away from Earth
    const N = this.ncam, fwd = t > 6.2, wob = .004 * Math.sin(t * 23) * Math.sin(t * 7), C = this.cam;
    if (!fwd) { N.position.set(r * 1.25, m.len * .8, r * 1.9); N.up.set(0, 0, 1); N.lookAt(r * .5 + wob * m.len, -m.len * .1, -r * .4); }
    else { N.position.set(0, m.len * .74, r * 3.1); N.up.set(0, 0, 1); N.lookAt(wob * m.len, m.len * 1.5, r * lerp(1.6, -1.6, smooth(8, FLIGHT, t))); }
    N.fov = C.fov = fwd ? 58 : 66; N.aspect = C.aspect = aspect; N.updateProjectionMatrix(); C.updateProjectionMatrix();
    C.position.copy(p); C.quaternion.copy(this.q).multiply(N.quaternion);
    const burn = t < 9 ? 1 : 0; this.plume.visible = !!burn; this.plume.userData.u.t.value = t; this.glow.position.set(0, -r * 4, r); this.glow.intensity = burn ? 30 * r * r * (.8 + .2 * Math.sin(t * 40)) : 0;
    for (const l of this.arcs.children) { const k = clamp((t - l.userData.t0) / l.userData.dur); l.visible = k > 0; l.geometry.setDrawRange(0, 1 + k * 60 | 0); }
    return [[this.scene, C], [this.nose, N]];
  }
}
