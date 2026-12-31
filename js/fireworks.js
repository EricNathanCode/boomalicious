// Fireworks: each spark is a ribbon whose whole path is worked out on the graphics card from its launch speed.
import * as T from '../lib/three.module.min.js';

const SEG = 9, COL = { gold: [1, .62, .2], white: [1, .93, .8], red: [1, .09, .06], green: [.14, 1, .25], blue: [.16, .34, 1], purple: [.68, .14, 1], pink: [1, .2, .5], cyan: [.12, .85, 1], orange: [1, .33, .05] };
export { COL };
export const PARTY = ['red', 'green', 'blue', 'purple', 'pink', 'cyan', 'orange', 'gold'];

export class Fireworks {
  // unit: metres that count as "one" for this scene, so the same show works at any size
  constructor(max, unit = 1) {
    this.max = max; this.unit = unit; this.i = 0; this.t = 0; this.todo = []; this.lights = [];
    const g = new T.InstancedBufferGeometry(), pos = [], idx = [];
    for (let i = 0; i <= SEG; i++) pos.push(i / SEG, -1, 0, i / SEG, 1, 0);
    for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.d = {};
    for (const [n, k] of [['o', 4], ['v', 4], ['c', 4], ['e', 4]]) { this.d[n] = new T.InstancedBufferAttribute(new Float32Array(max * k), k).setUsage(T.DynamicDrawUsage); g.setAttribute(n, this.d[n]); }
    for (let i = 0; i < max; i++) this.d.o.array[i * 4 + 3] = -1e4;
    g.instanceCount = max; this.g = g;
    this.u = { t: { value: 0 }, res: { value: new T.Vector2(1, 1) }, px: { value: 1 }, unit: { value: unit }, gain: { value: 1 } };
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      // o: start xyz, time born · v: speed xyz, life · c: colour, brightness · e: drag, gravity, trail seconds, twinkle
      vertexShader: `attribute vec4 o,v,c,e; uniform float t,px,unit; uniform vec2 res; varying vec3 col; varying float side;
        vec3 at(float a){ float k = (1.-exp(-e.x*a))/e.x; return o.xyz + v.xyz*k - vec3(0.,1.,0.)*e.y*unit*(a-k)/e.x; }
        float h(float x){ return fract(sin(x*78.233)*43758.5453); }
        void main(){ float age = t-o.w; side = position.y;
          if(age<0.||age>v.w){ gl_Position = vec4(2.,2.,2.,1.); return; }
          float s = position.x, a = max(age-s*e.z,0.), id = float(gl_InstanceID);
          vec4 A = projectionMatrix*viewMatrix*vec4(at(a),1.), B = projectionMatrix*viewMatrix*vec4(at(a+.02),1.);
          vec2 d = (B.xy/B.w-A.xy/A.w)*res; d = length(d)>1e-4 ? normalize(d) : vec2(0.,1.);
          float left = 1.-age/v.w, w = px*(1.-s*.75)*(.55+.45*left);
          A.xy += (vec2(-d.y,d.x)*side*w - d*(s-.3)*px*2.2)/res*A.w*2.; gl_Position = A;
          float tw = e.w>0. ? mix(1., step(.55,h(floor(t*17.+id*3.1)+id))*2.2, e.w*smoothstep(.75,.35,left)) : 1.;
          float b = c.w*pow(max(1.-s,0.),1.6)*smoothstep(0.,.35,left)*tw; b *= 1.+3.*exp(-age*7.);
          col = mix(c.rgb, vec3(1.,.95,.85), exp(-age*5.)*.8)*b; }`,
      fragmentShader: `varying vec3 col; varying float side; uniform float gain; void main(){ gl_FragColor = vec4(max(col,0.)*gain*max(1.-side*side,0.),1.); }` }));
    this.mesh.frustumCulled = false;
  }
  spark(o, v, life, col, bright, drag, grav, trail, twinkle = 0, delay = 0) {
    const i = this.i++ % this.max * 4, d = this.d; if (this.i % this.max === 0) this.i = 0;
    d.o.array.set([o.x, o.y, o.z, this.t + delay], i); d.v.array.set([v[0], v[1], v[2], life], i); d.c.array.set([...col, bright], i); d.e.array.set([drag, grav, trail, twinkle], i); this.dirty = true;
  }
  at(delay, fn) { this.todo.push([this.t + delay, fn]); }
  light(o, col, power, life) { this.lights.push({ p: o.clone(), col, power, life, born: this.t }); this.boom?.(o, power); }
  clear() { this.todo = []; this.lights = []; for (let i = 0; i < this.max; i++) this.d.o.array[i * 4 + 3] = -1e4; this.dirty = true; }
  step(dt) {
    this.t += dt; this.u.t.value = this.t;
    const due = this.todo.filter(x => x[0] <= this.t); if (due.length) { this.todo = this.todo.filter(x => x[0] > this.t); due.forEach(x => x[1]()); }
    this.lights = this.lights.filter(l => this.t - l.born < l.life);
    if (this.dirty) { for (const n in this.d) this.d[n].needsUpdate = true; this.dirty = false; }
  }
  // strongest glow right now, for lighting buildings and smoke
  glow(out) {
    let best = 0; out.power = 0; out.col = COL.white;
    for (const l of this.lights) { const k = l.power * (1 - (this.t - l.born) / l.life) ** 2; if (k > best) { best = k; out.power = k; out.p = l.p; out.col = l.col; } }
    return out;
  }

  // ---- shells. r is the final radius in units ----
  ball(o, r, n, col, { life = 2.4, drag = 1.7, grav = .9, trail = .22, bright = 5, twinkle = 0, inner = null, flat = 0, jitter = .08 } = {}) {
    const U = this.unit, c = COL[col] || col, c2 = inner && COL[inner];
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + .5) / n, a = i * 2.39996, q = Math.sqrt(1 - y * y), k = r * U * drag * (1 + (Math.random() - .5) * jitter * 2) * (c2 && i % 3 === 0 ? .52 : 1);
      this.spark(o, [Math.cos(a) * q * k, y * k * (1 - flat), Math.sin(a) * q * k], life * (.8 + Math.random() * .35), c2 && i % 3 === 0 ? c2 : c, bright, drag, grav, trail, twinkle);
    }
    this.light(o, c, r * r * .02 + r * .3, .9);
  }
  willow(o, r, n, col = 'gold') { this.ball(o, r, n, col, { life: 5.2, drag: 1.15, grav: 1.7, trail: 1.25, bright: 3.4, twinkle: .8, jitter: .2 }); }
  ring(o, r, n, col, tilt = 0, sides = 0, spin = 0) {
    const U = this.unit, c = COL[col], ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let i = 0; i < n; i++) {
      let a = i / n * Math.PI * 2, k = r * U * 1.7;
      if (sides) { const w = Math.PI * 2 / sides, e = Math.floor(i / n * sides), m = Math.atan((2 * (i / n * sides - e) - 1) * Math.tan(w / 2)); a = (e + .5) * w + m; k *= Math.cos(w / 2) / Math.cos(m) * 1.5; }   // even steps along each side, starting on a corner
      const x = Math.sin(a + spin) * k, y = Math.cos(a + spin) * k;
      this.spark(o, [x * ct, y, x * st], 2.6 * (.95 + Math.random() * .1), c, 6.5, 1.7, .55, .13, .3);
    }
    this.light(o, c, r * .4, .9);
  }
  crackle(o, r, n, col = 'white') { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, y = Math.random() * 2 - 1, q = Math.sqrt(1 - y * y), k = r * this.unit * (1 + Math.random() * 2.4); this.spark(o, [Math.cos(a) * q * k, y * k, Math.sin(a) * q * k], .35 + Math.random() * .5, COL[col], 8, 2.6, .8, .06, 1, Math.random() * .12); } this.light(o, COL[col], r * .5, .3); }
  // a rocket climbs from a to b, then fn(b)
  rise(a, b, time, col, fn) {
    const drag = .9, k = (1 - Math.exp(-drag * time)) / drag, g = .5 * this.unit * (time - k) / drag;
    this.spark(a, [(b.x - a.x) / k, (b.y - a.y + g) / k, (b.z - a.z) / k], time, COL[col], 2.6, drag, .5, .38);
    this.at(time, () => fn(b));
  }
  // sparks fly out from one point and stop on the given points
  picture(o, pts, col, hold) { for (const p of pts) { const drag = 2.3; this.spark(o, [(p[0] - o.x) * drag, (p[1] - o.y) * drag, (p[2] - o.z) * drag], hold * (.85 + Math.random() * .3), COL[p[3] || col], 2.3, drag, .03, .08, .4, Math.random() * .1); } this.light(o, COL[col], 14, 2.5); }
}
