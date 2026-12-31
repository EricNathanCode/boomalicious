// Solid smoke and fire: every puff is a lumpy ball with real depth and light, not a see-through picture.
import * as T from '../lib/three.module.min.js';
import { NOISE } from './gfx.js';

export class Puffs {
  constructor(max, soft = false, party = false) {
    this.max = max; this.n = 0;
    const g = this.g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4);
    g.setAttribute('ps', this.pa = new T.InstancedBufferAttribute(this.a, 4).setUsage(T.DynamicDrawUsage));   // x y z size
    g.setAttribute('hs', this.pb = new T.InstancedBufferAttribute(this.b, 4).setUsage(T.DynamicDrawUsage));   // heat, solidity, seed, tone
    this.u = { noise: { value: NOISE }, sun: { value: new T.Vector3() }, sunCol: { value: new T.Color(0, 0, 0) }, sunR: { value: 1 }, sky: { value: new T.Color(.01, .012, .018) }, ground: { value: new T.Color(.008, .006, .004) }, tint: { value: new T.Color(.5, .46, .42) }, sun2: { value: new T.Vector3() }, sun2Col: { value: new T.Color(0, 0, 0) }, sun2R: { value: 1 }, fogCol: { value: new T.Color(0, 0, 0) }, fogD: { value: 0 } };
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, transparent: soft, depthWrite: !soft, defines: soft ? { SOFT: 1, WRAP: "1.15" } : { WRAP: ".55", ...(party && { PARTY: 1 }) },
      vertexShader: `attribute vec4 ps,hs; varying vec2 q; varying vec4 vh; varying vec3 mv,wp; varying float R; void main(){ q = position.xy*1.02; vh = hs; R = ps.w; wp = ps.xyz; mv = (viewMatrix*vec4(ps.xyz,1.)).xyz; gl_Position = projectionMatrix*vec4(mv+vec3(q*R,0.),1.); }`,
      fragmentShader: `uniform sampler2D noise; uniform vec3 sun,sunCol,sky,ground,tint,sun2,sun2Col,fogCol; uniform float sunR,sun2R,fogD; uniform mat4 projectionMatrix;
        varying vec2 q; varying vec4 vh; varying vec3 mv,wp; varying float R;
        float hgt(vec2 p){ vec2 s = vec2(vh.z*7.13,vh.z*3.71); return texture2D(noise,p*.085+s).r*.74 + texture2D(noise,p*.2+s.yx).g*.26; }
        vec3 hue(float k){ return pow(clamp(abs(fract(k+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.),vec3(1.4)); }
        vec3 fire(float h){ h = max(h,0.);
          #ifdef PARTY
          vec3 k = hue(floor(fract(vh.z*3.77)*9.)/9.)+.03; return k*pow(h,1.5)*1.9 + (k+.25)*pow(h,5.)*.9;   // every puff its own firework color
          #endif
          return vec3(1.,.36,.075)*pow(h,2.2)*3.2 + vec3(1.,.75,.4)*pow(h,5.)*3.; }
        void main(){
          float l = dot(q,q); if(l>1.) discard;
          float z0 = sqrt(1.-l); vec2 s = q*(1.+.35*(1.-z0));
          float n = hgt(s), e = .05; vec2 gr = vec2(hgt(s+vec2(e,0.))-n, hgt(s+vec2(0.,e))-n)/e;
          float r = .68+.4*n; r = mix(r*.2,r,sqrt(vh.y)); if(l>r*r) discard;
          float z = sqrt(r*r-l);
          vec3 N = normalize(vec3(q/r-gr*.24, z/r+.16)); N = normalize((vec4(N,0.)*viewMatrix).xyz);
          vec3 P = wp + (vec4(q*R,z*R,0.)*viewMatrix).xyz;
          vec3 d = sun-P; float L = length(d); float w = clamp((dot(N,d/L)+WRAP)/(1.+WRAP),0.,1.); vec3 light = sunCol*w/(1.+L*L/(sunR*sunR));
          d = sun2-P; L = length(d); light += sun2Col*clamp((dot(N,d/L)+.3)/1.3,0.,1.)/(1.+L*L/(sun2R*sun2R));
          float cav = smoothstep(.05,.62,n);                       // dark folds between the lumps
          light += mix(ground,sky,N.y*.5+.5);
          vec3 c = tint*vh.w*light*(.62+.38*cav);
          #ifdef PARTY
          c = hue(floor(fract(vh.z*3.77)*9.)/9.)*(c*2.+.16*cav);
          #endif
          c += fire(vh.x*(1.32-.85*n))*smoothstep(.02,.2,vh.x);
          c = mix(fogCol,c,exp(-length(mv)*fogD));
          float al = 1.;
          #ifdef SOFT
          al = smoothstep(.0,.95,z/r)*smoothstep(.1,.5,n+z/r*.3)*.9*sqrt(vh.y);   // soft rim, wispy where the noise is thin
          #endif
          gl_FragColor = vec4(c,al);
          vec4 cp = projectionMatrix*vec4(mv+vec3(q*R,z*R),1.); gl_FragDepth = clamp(cp.z/cp.w*.5+.5,0.,1.); }` }));
    this.mesh.frustumCulled = false; g.instanceCount = 0;
  }
  begin() { this.n = 0; }
  put(x, y, z, size, heat, solid, seed, tone = 1) {
    if (this.n >= this.max || size <= 0 || solid <= .01) return;
    const i = this.n++ * 4, a = this.a, b = this.b; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = size; b[i] = heat; b[i + 1] = solid; b[i + 2] = seed; b[i + 3] = tone;
  }
  end() { this.g.instanceCount = this.n; this.pa.needsUpdate = this.pb.needsUpdate = true; }
}

// Free-flying smoke with drag, lift and a floor to roll along.
export class Smoke {
  constructor(max, soft) { this.p = []; this.max = max; this.puffs = new Puffs(max, soft); this.eye = null; this.floor = 0; }
  add(x, y, z, vx, vy, vz, size, grow, heat, life, tone = 1) {
    if (this.p.length >= this.max) this.p.splice(0, 1);
    this.p.push({ x, y, z, vx, vy, vz, size, grow, heat, life, age: 0, tone, seed: Math.random() * 9 });
  }
  clear() { this.p.length = 0; }
  step(dt, lift = 1.2, drag = .9, wind = .8) {
    const P = this.puffs, k = Math.exp(-drag * dt); P.begin();
    this.p = this.p.filter(p => (p.age += dt) < p.life);
    const e = this.eye, far = p => (p.x - e.x) ** 2 + (p.y - e.y) ** 2 + (p.z - e.z) ** 2;
    for (const p of e ? [...this.p].sort((a, b) => far(b) - far(a)) : this.p) {   // see-through puffs are drawn back to front
      const a = p.age / p.life, size = p.size + p.grow * (1 - Math.exp(-p.age * .9));
      p.vx = p.vx * k + wind * dt; p.vz *= k; p.vy = p.vy * k + lift * dt * (1 + p.heat);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const low = this.floor + size * .3;
      if (p.y < low) { const push = (low - p.y) * 1.5, d = Math.hypot(p.x, p.z) || 1; p.y = low; if (p.vy < 0) { const v = -p.vy * .7; p.vx += p.x / d * v; p.vz += p.z / d * v; p.vy = 0; } p.vx += p.x / d * push * dt; p.vz += p.z / d * push * dt; }
      P.put(p.x, p.y, p.z, size, p.heat * Math.exp(-p.age * 3), Math.min(1, p.age * 9 + .25) * (1 - a ** 3), p.seed, p.tone);
    }
    P.end();
  }
}
