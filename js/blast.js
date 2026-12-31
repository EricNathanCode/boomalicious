// The blast: a mushroom cloud made of glowing sparks. When it bursts, the same sparks fly together into a picture that belongs to the rocket.
// Every spark's path is worked out on the graphics card, so phones can keep up.
import * as T from '../lib/three.module.min.js';
import { heartAt } from './missiles.js';

export const FORM = 4.3;      // seconds after the burst when the picture starts to fall apart
const TAU = 6.28318530718;

// ---- the pictures, drawn on a 480 x 300 sheet. Faint areas get fewer sparks than strong lines. ----
const path = (g, pts, close = true) => { g.beginPath(); for (const p of pts) g.lineTo(p[0], p[1]); if (close) g.closePath(); };
const both = (g, col, w = 7, inside = .3) => { g.fillStyle = g.strokeStyle = col; g.globalAlpha = inside; g.fill(); g.globalAlpha = 1; g.lineWidth = w; g.stroke(); };
const dot = (g, x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = col; g.fill(); };
const hoop = (g, x, y, r, col, w = 7, inside = 0, a = 0, b = TAU) => { g.beginPath(); g.arc(x, y, r, a, b); both(g, col, w, inside); };
const heart = (g, x, y, s, col, w, inside) => { path(g, Array.from({ length: 60 }, (_, i) => { const [a, b] = heartAt(i / 60); return [x + a * s, y - b * s]; })); both(g, col, w, inside); };
const bolt = (g, x, y, s, col) => { path(g, [[.15, -1], [-.5, .12], [-.06, .12], [-.2, 1], [.52, -.22], [.06, -.22], [.42, -1]].map(p => [x + p[0] * s, y + p[1] * s])); both(g, col, 6, .55); };
const sparkle = (g, x, y, s, col) => { path(g, Array.from({ length: 8 }, (_, i) => { const a = i * TAU / 8, r = i % 2 ? s * .2 : s; return [x + Math.sin(a) * r, y - Math.cos(a) * r]; })); g.fillStyle = col; g.fill(); };

// move: beat, sway, spin, bob · lean: how far the picture lies back
const PICTURE = {
  boompanes: { pal: ['red', 'gold', 'orange', 'gold'], move: [.05, .5, 0, 0], draw(g) {   // the boss gets a crown
    path(g, [[88, 215], [62, 82], [152, 150], [240, 36], [328, 150], [418, 82], [392, 215]]); both(g, '#ffb21e', 9, .3); path(g, [[88, 230], [392, 230], [386, 262], [94, 262]]); both(g, '#ff9a10', 7, .5);
    for (const [x, y, r, c] of [[62, 74, 15, '#ff2a1a'], [240, 28, 19, '#ff2a1a'], [418, 74, 15, '#ff2a1a'], [160, 246, 9, '#30e0ff'], [240, 246, 11, '#ff2a1a'], [320, 246, 9, '#30e0ff']]) dot(g, x, y, r, c); } },
  huss: { pal: ['cyan', 'white', 'orange', 'cyan'], move: [0, .7, 0, 0], draw(g) {   // two whooshes twisting around each other
    for (const [c, s] of [['#19d8ff', 1], ['#ff8a1c', -1]]) { for (let i = 0; i <= 300; i++) { const t = i / 300; dot(g, 30 + 385 * t, 150 + s * 78 * Math.sin(t * 9.4) * (.35 + t * .65), .8 + 13 * t ** 1.6, c); } dot(g, 420, 150 + s * 78 * Math.sin(9.4), 21, '#ffffff'); } } },
  love: { pal: ['pink', 'red', 'pink', 'white'], move: [.13, .55, 0, 0], draw(g) {
    heart(g, 240, 142, 128, '#ff2458', 11, .3); heart(g, 240, 138, 84, '#ff7fae', 5, .1); heart(g, 62, 96, 36, '#ff5a98', 6, .5); heart(g, 418, 96, 36, '#ff5a98', 6, .5); heart(g, 96, 220, 22, '#ffd0e0', 5, .6); heart(g, 384, 220, 22, '#ffd0e0', 5, .6); } },
  back: { pal: ['orange', 'red', 'gold', 'orange'], move: [0, .15, -2.6, 0], draw(g) {   // a burning boomerang, spinning
    for (let i = 0; i < 4; i++) hoop(g, 240, 150, 138 - i * 9, ['#ffd23c', '#ff8a1c', '#ff4a12', '#c8250f'][i], 5, 0, i * .12 + .2, 2.5 - i * .1), hoop(g, 240, 150, 138 - i * 9, ['#ffd23c', '#ff8a1c', '#ff4a12', '#c8250f'][i], 5, 0, i * .12 + 3.34, 5.64 - i * .1);
    path(g, [[128, 232], [120, 206], [212, 78], [240, 62], [268, 78], [360, 206], [352, 232], [326, 226], [240, 124], [154, 226]]); both(g, '#ff8a1c', 10, .5); path(g, [[150, 206], [240, 92], [330, 206]], false); g.strokeStyle = '#ffe28a'; g.lineWidth = 9; g.stroke(); } },
  skibidi: { pal: ['green', 'pink', 'cyan', 'purple'], move: [.04, .5, 0, .12], draw(g) {   // a very silly face
    hoop(g, 240, 150, 128, '#39ff7c', 11, .13); for (const [x, r, a, b] of [[190, 40, 14, 10], [294, 31, -10, -9]]) { hoop(g, x, 112, r, '#ffffff', 7, .4); dot(g, x + a, 112 + b, r * .42, '#ff3fc3'); }
    g.beginPath(); g.moveTo(158, 176); g.quadraticCurveTo(240, 206, 322, 176); g.quadraticCurveTo(306, 256, 240, 256); g.quadraticCurveTo(174, 256, 158, 176); g.closePath(); both(g, '#ffe14a', 8, .2); g.beginPath(); g.ellipse(250, 240, 36, 24, .1, 0, TAU); g.fillStyle = '#ff3a5a'; g.fill();
    g.strokeStyle = '#b05cff'; g.lineWidth = 10; for (const s of [-1, 1]) { path(g, [[240 + s * 24, 24], [240 + s * 50, 2], [240 + s * 72, 34]], false); g.stroke(); } } },
  rizz: { pal: ['purple', 'gold', 'purple', 'pink'], move: [.03, .75, 0, 0], draw(g) {   // too cool: sunglasses
    for (const s of [-1, 1]) { path(g, [[240 + s * 26, 108], [240 + s * 176, 100], [240 + s * 168, 172], [240 + s * 128, 206], [240 + s * 74, 202], [240 + s * 36, 164]]); both(g, '#a040ff', 10, .42); g.strokeStyle = '#ffffff'; g.lineWidth = 7; path(g, [[240 + s * 100 - 34, 176], [240 + s * 100 + 10, 124]], false); g.stroke(); path(g, [[240 + s * 100 - 6, 182], [240 + s * 100 + 28, 140]], false); g.stroke(); g.strokeStyle = '#ffc53a'; g.lineWidth = 13; path(g, [[240 + s * 22, 100], [240 + s * 226, 90]], false); g.stroke(); }
    g.strokeStyle = '#ffc53a'; g.lineWidth = 12; g.beginPath(); g.arc(240, 132, 30, 3.6, 5.8); g.stroke(); sparkle(g, 92, 42, 34, '#ffe9a8'); sparkle(g, 396, 246, 38, '#ffe9a8'); sparkle(g, 420, 40, 20, '#ffffff'); sparkle(g, 66, 246, 20, '#ffffff'); } },
  six: { pal: ['cyan', 'blue', 'orange', 'gold'], move: [0, .12, 0, 1], draw(g) {   // six goes up, seven goes down
    g.font = '900 250px "Arial Black",Impact,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; for (const [s, x, c] of [['6', 128, '#19c8ff'], ['7', 352, '#ff8a1c']]) { g.fillStyle = g.strokeStyle = c; g.globalAlpha = .35; g.fillText(s, x, 160); g.globalAlpha = 1; g.strokeText(s, x, 160); } } },
  weng: { pal: ['gold', 'orange', 'purple', 'pink'], move: [0, .1, 2.4, 0], lean: .75, draw(g) {   // everything is spinning
    for (let k = 0; k < 4; k++) for (let i = 0; i < 260; i++) { const t = i / 260, a = t * 8.4 + k * TAU / 4, r = 8 + 215 * t; dot(g, 240 + Math.cos(a) * r, 150 + Math.sin(a) * r * .68, 2 + 6 * Math.sin(t * 3.1), ['#ffd23c', '#ff7a1c', '#b05cff', '#ff5fa8'][k]); } dot(g, 240, 150, 26, '#ffffff'); } },
  ulti: { pal: ['cyan', 'blue', 'white', 'gold'], move: [.07, .45, 0, 0], draw(g) {   // fully charged
    for (const [r, c, w] of [[142, '#1aa8ff', 10], [118, '#7fe6ff', 4]]) { path(g, Array.from({ length: 6 }, (_, i) => [240 + Math.sin(i * TAU / 6) * r, 150 - Math.cos(i * TAU / 6) * r])); both(g, c, w, .06); } bolt(g, 240, 150, 98, '#ffcf3a'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { path(g, [[240 + s * (150 + i * 28), 108 + i * 10], [240 + s * (176 + i * 28), 150], [240 + s * (150 + i * 28), 192 - i * 10]], false); g.strokeStyle = '#7fe6ff'; g.lineWidth = 9 - i * 2; g.stroke(); } } },
};
export const palette = id => PICTURE[id].pal;

export class Blast {
  constructor(n) {
    this.n = n; const g = this.g = new T.BufferGeometry(), seed = new Float32Array(n * 4).map(Math.random);
    g.setAttribute('position', this.aim = new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('ink', this.ink = new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new T.BufferAttribute(seed, 4));
    this.u = { b: { value: 0 }, g: { value: -1 }, H: { value: 0 }, R: { value: 1 }, rm: { value: 1 }, px: { value: 2 }, size: { value: 700 }, lean: { value: 0 }, move: { value: new T.Vector4() }, dens: { value: 26000 / n }, kind: { value: 0 }, pal: { value: Array.from({ length: 4 }, () => new T.Vector3()) } };
    this.mesh = new T.Points(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `#define TAU 6.28318530718
        #define PI 3.14159265359
        attribute vec4 seed; attribute vec3 ink; uniform float b,g,H,R,rm,px,size,lean,dens,kind; uniform vec3 pal[4]; uniform vec4 move; varying vec3 col;
        float h(float x){ return fract(sin(x*78.233)*43758.5453); }
        vec3 wheel(float k){ k = fract(k)*4.; float f = smoothstep(.1,.9,fract(k)); return k<1. ? mix(pal[0],pal[1],f) : k<2. ? mix(pal[1],pal[2],f) : k<3. ? mix(pal[2],pal[3],f) : mix(pal[3],pal[0],f); }
        float br, tone;
        // a rolling ring with lumps, like the top of a real cloud
        vec3 cap(float th, float R, float rm, float y){ float ph = seed.z*TAU, a = ph+5.5*(1.-exp(-b/3.5))+b*.2;
          float lump = .17*sin(th*5.+a*2.)+.14*sin(th*8.-a*3.+1.7)+.10*sin(th*14.+a*5.+.6)+.06*sin(th*23.-a*9.), r = rm*(1.+lump)*(seed.w<.8 ? .9+.1*h(seed.w*31.) : sqrt(h(seed.w*17.))), q = R+r*cos(ph);
          br = .22+1.5*smoothstep(-.3,.36,lump); br *= .55+.75*smoothstep(.6,-.9,sin(ph)); tone = a/TAU+lump*.5+seed.y; return vec3(cos(th)*q, y+r*.8*sin(ph)+rm*.45*exp(-q*q/(R*R*.5)), sin(th)*q); }
        vec3 stem(float th, float y, float w){ float k = fract(seed.z+b*.11*(.6+seed.w*.8)), s = sin(k*17.-b*2.6+th*3.), q = w*(30.+74.*pow(abs(2.*k-1.),2.6))*(.5+.5*sqrt(seed.w))*(1.+.22*s), a = th+k*4.5+b*.7;
          br = .5+.9*pow(.5+.5*s,2.); tone = k*.8-b*.15; return vec3(cos(a)*q, k*y*.95, sin(a)*q); }
        void main(){
          float th = seed.y*TAU+b*.1, grow = 1.-exp(-b*4.5), big = .75+1.5*pow(h(seed.w*9.+seed.y),5.), a1 = h(seed.w*71.+seed.y*3.), a2 = h(seed.z*43.+seed.w*5.), a3 = h(seed.y*61.+seed.z*7.); vec3 p; br = 1.; tone = 0.;
          bool top = seed.x<.62, body = seed.x<.84; float all = R+rm;
          if(!body){                                                 // sparks racing over the ground
            float q = 1050.*(1.-exp(-b/1.5))*(.72+.28*sqrt(seed.z)); p = vec3(cos(th)*q, 6.+(18.+70.*seed.w*seed.w)*grow*(.6+.4*sin(th*21.)), sin(th)*q); br = 1.6*exp(-b*.75); tone = seed.y*3.;
          } else if(kind<.5){                                        // BOOMPANES: three clouds stacked into a tower
            float f = a1<.52 ? 1. : a1<.82 ? .66 : .42; p = top ? cap(th,R*f,rm*f*.85,H*(a1<.52 ? 1.08 : a1<.82 ? .56 : .24)) : stem(th,H,1.);
          } else if(kind<1.5){                                       // HUSS HUSS: two streams twisting up, with smoke rings shooting through
            if(a1<.72){ float k = fract(seed.z+b*.13), sd = step(.5,a2), a = k*10.+b*1.7+sd*PI, q = 50.+150.*k, w = (20.+46.*k)*sqrt(a3); p = vec3(cos(a)*q,k*(H+rm),sin(a)*q)+vec3(cos(th),sin(th),sin(th*2.))*w; br = .5+1.1*(1.-a3); br *= smoothstep(1.,.85,k); tone = sd*.5; }
            else { float k = fract(floor(a2*4.)/4.+b*.16), q = 90.+(all*1.15)*sqrt(k); p = vec3(cos(th)*q,k*(H+rm*1.3),sin(th)*q)+(vec3(a3,seed.w,seed.z)-.5)*26.; br = 1.5*sin(k*PI); tone = .25; }
          } else if(kind<2.5){                                       // LOVE BOMB: the cloud is a heart, and it beats
            if(top){ float t = seed.z*TAU, f = a1<.62 ? 1. : sqrt(a2), S = R*1.5*(1.+.09*pow(abs(sin(b*3.2)),6.)); vec2 c = vec2(pow(sin(t),3.),(13.*cos(t)-5.*cos(2.*t)-2.*cos(3.*t)-cos(4.*t))/16.);
              float an = a3*TAU, l = 1.+.35*sin(t*9.+b)+.25*sin(t*17.); p = vec3(c*f*S,0.)+vec3(cos(an)*c.x,cos(an),sin(an)*2.)*rm*.26*l*(.5+.5*seed.w); p.y += H+30.; br = a1<.62 ? .5+.9*smoothstep(.7,1.5,l) : .5; tone = t/TAU*2.+f*.4; }
            else p = stem(th,H-R*1.1,.8);
          } else if(kind<3.5){                                       // BOOMBACKBURNER: a tornado of fire
            float k = fract(seed.z+b*.17*(.7+seed.w*.6)), a = th+k*8.-b*3.2, q = (22.+all*1.12*pow(k,1.45))*(.84+.16*a1), s = .5+.5*sin(th*4.+k*5.); p = vec3(cos(a)*q,k*(H+rm*.6)+120.*pow(s,3.)*k*k*(.6+.4*sin(b*9.+th*3.)),sin(a)*q); br = .22+1.7*s*s; br *= smoothstep(1.,.8,k*(1.05-.2*s)); tone = .55-k*.42+seed.w*.1;
          } else if(kind<4.5){                                       // SKIBIDI: neon stripes, and it dances
            float j = 1.+.16*sin(b*7.); p = top ? cap(th,R*j,rm*j,H*(1.05-.05*j)) : stem(th,H,1.1); tone = top ? floor(fract(seed.z+b*.12)*8.)*.25+.12 : floor(p.y/90.-b*2.)*.25+.12; br = br*.7+.35;
            p.x += (abs(fract(p.y*.0036+b*.7)-.5)*4.-1.)*70.*min(b,1.);
          } else if(kind<5.5){                                       // RIZZ: a flower that opens
            if(top){ float l = floor(a1*3.), v = sqrt(seed.z), u = a2*2.-1., open = 1.-exp(-b*.8), e = mix(1.35,.12+.44*l,open), w = .37*sin(PI*pow(v,.75)), a = (floor(a3*9.)+l*.5)*TAU/9.+u*w+b*.22, L = all*(1.18-.16*l); e += v*.5; p = vec3(cos(a)*L*v*cos(e), H-120.+L*v*sin(e), sin(a)*L*v*cos(e)); br = .28+1.5*pow(abs(u),5.)+.9*pow(v,9.); tone = v*.45+l*.25; }
            else p = stem(th,H-100.,.7);
          } else if(kind<6.5){                                       // SIX SEVEN: twins, one up, one down
            float sd = a1<.5 ? -1. : 1., y = H+sd*sin(b*4.2)*95.*(1.-exp(-b)); p = top ? cap(th,R*.68,rm*.72,y) : stem(th,y,.8); p.x += sd*310.*grow; tone = (sd>0. ? .5 : 0.)+.2*fract(tone);
          } else if(kind<7.5){                                       // WENG WENG: a dizzy spinning galaxy
            if(top){ float t = sqrt(seed.z), arm = floor(a1*4.), a = arm*TAU/4.+t*6.2-b*2.6+(a2-.5)*(1.1-t*.6), q = all*1.45*t; p = vec3(cos(a)*q,(a3-.5)*(90.*(1.-t)+16.),sin(a)*q); float c = cos(.55), s = sin(.55); p.yz = mat2(c,-s,s,c)*p.yz; s = .38*sin(b*2.3); p.xy = mat2(cos(s),sin(s),-sin(s),cos(s))*p.xy; p.y += H; br = .5+1.6*pow(1.-t,2.); tone = arm*.25+.12; }
            else { p = stem(th,H,.8); p.xz += vec2(sin(p.y*.014-b*4.),cos(p.y*.014-b*4.))*60.*min(b,1.)*(1.-p.y/H); }
          } else {                                                   // ULTI: an orb of energy, charging
            float q = all*.66*(1.+.05*sin(b*14.)); vec3 o = vec3(0.,H,0.);
            if(seed.x<.42){ float z = seed.z*2.-1., s = sin(z*11.+th*3.-b*7.); p = o+q*vec3(sqrt(1.-z*z)*vec2(cos(th),z*0.)+vec2(0.,z),sqrt(1.-z*z)*sin(th)); br = .2+1.7*s*s*s*s; tone = .08+.2*z; }
            else if(top){ float l = floor(a1*3.), a = th+b*(2.6-l*.7), w = q*(1.32+l*.24), i = .35+l*1.05+b*.5; vec3 r = vec3(cos(a),sin(a)*sin(i),sin(a)*cos(i)); p = o+r*w+(vec3(a2,a3,seed.w)-.5)*13.; br = .5+1.6*pow(fract(seed.y*2.),3.); tone = l*.25+.25; }
            else { float k = fract(seed.z-b*.9), w = 14.+34.*a2*a2; p = vec3(cos(th)*w,k*H,sin(th)*w); br = 1.5; tone = .5; }
          }
          p = mix(vec3(0.,90.,0.),p,grow); br *= .3+.7*smoothstep(-.7,.4,p.z/all);
          vec3 c = mix(wheel(tone+b*.07*(kind>.5&&kind<1.5||kind>2.5&&kind<3.5||kind>5.5&&kind<6.5 ? 0. : 1.)), vec3(1.,.72,.4), .9*exp(-b*1.5)); br *= .62*(1.+4.*exp(-b*2.2));
          float tw = .55+1.1*step(.62,h(floor(b*13.+seed.y*40.)+seed.z*91.));
          if(g>0.){
            float z = h(seed.w*37.)*2.-1., an = h(seed.z*53.+seed.x)*${TAU}; vec3 dir = vec3(sqrt(1.-z*z)*vec2(cos(an),sin(an)),z);
            float e = 1.-exp(-g*3.); vec3 x = mix(p, vec3(0.,H,0.)+dir*(380.+520.*seed.x), e); x.y -= 45.*g*g;
            float k = smoothstep(.5,1.65,g-seed.w*.35);
            vec3 q = position; float s = move.z*max(g-1.,0.), cs = cos(s), sn = sin(s); q.xy = mat2(cs,sn,-sn,cs)*q.xy;
            cs = cos(lean); sn = sin(lean); q.yz = mat2(cs,sn,-sn,cs)*q.yz; s = sin(g*1.7)*move.y; cs = cos(s); sn = sin(s); q.xz = mat2(cs,sn,-sn,cs)*q.xz;
            q *= size*(1.+move.x*pow(abs(sin(g*3.3)),6.)*2.); q.y += move.w*sign(position.x)*sin(g*5.2)*95.; q += vec3(0.,740.,0.);
            q += (vec3(h(seed.y*7.+floor(b*20.)),h(seed.z*5.+floor(b*20.)),.5)-.5)*5.;
            x = mix(x,q,k); float d = max(g-${FORM.toFixed(2)}-seed.w*.6,0.); x += dir*vec3(190.,90.,190.)*d; x.y -= 85.*d*d;
            p = x; c = mix(mix(c,vec3(1.),.5*exp(-g*3.)),ink,k); br = mix(br*(1.+3.*exp(-g*4.)),.95,k)*exp(-d*1.8); tw = mix(tw,.7+.6*tw,k); if(d>2.4) br = 0.;
          }
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); gl_PointSize = max(px*big*sqrt(dens),1.); col = c*br*tw; if(b<=0.) gl_Position = vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'varying vec3 col; void main(){ vec2 q = gl_PointCoord*2.-1.; float a = max(1.-dot(q,q),0.); gl_FragColor = vec4(max(col,0.)*a*sqrt(a)*1.5,1.); }' }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2;
  }
  // choose the rocket: its colors and its picture
  load(id, COL) {
    const P = PICTURE[id], W = 480, H = 300, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H; g.lineJoin = g.lineCap = 'round'; P.draw(g);
    P.pal.forEach((n, i) => this.u.pal.value[i].set(...COL[n])); this.u.move.value.set(...P.move); this.u.lean.value = P.lean || 0; this.u.kind.value = Object.keys(PICTURE).indexOf(id);
    const d = g.getImageData(0, 0, W, H).data, sum = new Float32Array(W * H); let all = 0; for (let i = 0; i < sum.length; i++) sum[i] = all += d[i * 4 + 3];
    const A = this.aim.array, I = this.ink.array;
    for (let i = 0, at = 0; i < this.n; i++) { const want = (i + Math.random()) / this.n * all; while (at < sum.length - 1 && sum[at] < want) at++;   // sparks are dealt out evenly over the ink
      const j = this.order[i] * 3; A[j] = (at % W + Math.random() - W / 2) / (W / 2); A[j + 1] = (H / 2 - (at / W | 0) - Math.random()) / (W / 2); A[j + 2] = (Math.random() - .5) * .13; for (let k = 0; k < 3; k++) I[j + k] = (d[at * 4 + k] / 255) ** 2.2; }
    this.aim.needsUpdate = this.ink.needsUpdate = true;
  }
  // a shuffled deck, so the picture fills in everywhere at once
  get order() { return this.deck ??= (() => { const o = Uint32Array.from({ length: this.n }, (_, i) => i); for (let i = o.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[o[i], o[j]] = [o[j], o[i]]; } return o; })(); }
}
