import * as T from '../lib/three.module.min.js';
import { rng } from './gfx.js';

// Paints weathered metal onto a canvas: panels, rivets, streaks. v = 0 is the bottom.
export function skin(w, h, draw, img, dirt = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), R = rng(h + w);
  g.translate(0, h); g.scale(1, -1); draw(g, w, h); g.setTransform(1, 0, 0, 1, 0, 0);
  if (img) { g.globalCompositeOperation = 'overlay'; g.globalAlpha = .55; for (let y = 0; y < h; y += w) g.drawImage(img, 0, y, w, w); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  for (let i = 0; i < 260 * dirt; i++) { const x = R() * w, y = R() * h, l = (20 + R() * 130) * h / 2048, k = g.createLinearGradient(0, y, 0, y + l); k.addColorStop(0, `rgba(20,14,8,${.05 + R() * .2})`); k.addColorStop(1, 'rgba(20,14,8,0)'); g.fillStyle = k; g.fillRect(x, y, 1 + R() * 5, l); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = T.RepeatWrapping; return t;
}
export function lathe(pts, map, seg = 48, o = {}) {
  const g = new T.LatheGeometry(pts.map(p => new T.Vector2(Math.max(p[0], .0001), p[1])), seg), uv = g.attributes.uv, y0 = o.y0 ?? pts[0][1], H = (o.y1 ?? pts.at(-1)[1]) - y0;
  if (!o.along) for (let i = 0; i < uv.count; i++) uv.setY(i, (g.attributes.position.getY(i) - y0) / H);
  return new T.Mesh(g, new T.MeshStandardMaterial({ map, roughness: .5, metalness: .25, side: o.side ?? T.FrontSide, ...o.mat }));
}
const word = (g, s, x, y, size, col, H) => { g.save(); g.translate(x, y); g.scale(1, -1); g.rotate(-Math.PI / 2); g.fillStyle = col; g.font = `bold ${size}px "Arial Narrow",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 0); g.restore(); };

const both = (g, s, w, h, y, size, col) => { word(g, s, w * .25, h * y, size, col); word(g, s, w * .75, h * y, size, col); };
const fill = (g, w, h, base, ...bands) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (const [c, y, k] of bands) { g.fillStyle = c; g.fillRect(0, y * h, w, k * h); } };
const heart = (g, x, y, s) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const [a, b] = heartAt(i / 40); g.lineTo(x + a * s, y + b * s); } g.fill(); };
export const heartAt = k => { const a = k * 6.28319; return [Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]; };

const LOOK = {   // body profile as [radius share, height share], then the paint
  boompanes: { p: [[.88, 0], [1, .015], [1, .72], [.97, .78], [.8, .87], [.5, .95], [.2, .99], [0, 1]], fins: 0xe0aa18, paint(g, w, h) { fill(g, w, h, '#a81c14', ['#e0aa18', .03, .03], ['#e0aa18', .7, .02], ['#e0aa18', .86, .14], ['#17130a', .2, .06]); g.fillStyle = '#e0aa18'; for (let i = 0; i < 8; i++) g.fillRect(i * w / 8, h * (i % 2 ? .2 : .23), w / 8, h * .03); both(g, 'BOOMPANES', w, h, .48, 150, '#ffe9b0'); } },
  huss: { p: [[.85, 0], [1, .01], [1, .74], [.86, .84], [.55, .93], [.2, .985], [0, 1]], fins: 0xf2f0e6, paint(g, w, h) { fill(g, w, h, '#0f7f86', ['#f2f0e6', .1, .03], ['#f2f0e6', .15, .03], ['#f2f0e6', .72, .015], ['#f08a1c', .8, .2]); both(g, 'HUSS HUSS', w, h, .46, 150, '#ffffff'); } },
  love: { p: [[.8, 0], [1, .02], [1, .66], [1.08, .74], [1.06, .83], [.86, .92], [.5, .98], [0, 1]], fins: 0xd61f45, paint(g, w, h) { fill(g, w, h, '#f27aa6', ['#fff1f5', .66, .02], ['#d61f45', .68, .32], ['#d61f45', .02, .05]); g.fillStyle = '#d61f45'; for (let i = 0; i < 4; i++) heart(g, w * (i + .5) / 4, h * .14, 40); g.fillStyle = '#ffd3e0'; for (let i = 0; i < 4; i++) heart(g, w * (i + .5) / 4, h * .8, 50); both(g, 'LOVE BOMB', w, h, .42, 140, '#ffffff'); } },
  back: { p: [[.9, 0], [1, .01], [1, .5], [.88, .53], [.88, .82], [.7, .9], [.35, .97], [0, 1]], paint(g, w, h) { fill(g, w, h, '#17181b', ['#d9d5c4', .5, .012]); for (const [c, k] of [['#c8250f', 1], ['#f07a12', .72], ['#ffd23c', .42]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= 16; i++) g.lineTo(i * w / 16, h * k * (i % 2 ? .2 : .07 + (i % 4) * .008)); g.lineTo(w, 0); g.fill(); } g.fillStyle = '#f07a12'; g.fillRect(0, h * .84, w, h); both(g, 'BOOMBACKBURNER', w, h, .5, 112, '#ffb648'); } },
  skibidi: { p: [[.9, 0], [1, .02], [1, .7], [.8, .76], [.8, .84], [.5, .94], [.12, .985], [0, 1]], fins: 0xff4fc3, paint(g, w, h) { fill(g, w, h, '#3b1d8f'); g.lineWidth = 46; ['#39e07c', '#ff4fc3', '#ffe14a'].forEach((c, j) => { g.strokeStyle = c; for (const y of [.07, .7]) { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(i * w / 8, h * (y + j * .035 + (i % 2) * .04)); g.stroke(); } }); g.fillStyle = '#39e07c'; g.fillRect(0, h * .86, w, h); both(g, 'SKIBIDI', w, h, .43, 170, '#ffffff'); } },
  rizz: { p: [[.88, 0], [1, .012], [1, .68], [.96, .76], [.78, .86], [.45, .95], [.14, .99], [0, 1]], fins: 0xd8b04a, paint(g, w, h) { fill(g, w, h, '#4a1470', ['#d8b04a', .04, .02], ['#d8b04a', .66, .012], ['#d8b04a', .69, .012], ['#141018', .8, .2]); g.fillStyle = '#d8b04a'; for (let i = 0; i < 22; i++) { const x = (i * 197) % w, y = h * (.09 + (i * .137) % .15), s = 10 + i % 3 * 7; g.beginPath(); for (let q = 0; q < 8; q++) { const a = q * .7854, l = q % 2 ? s * .3 : s; g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); } g.fill(); } both(g, 'RIZZ', w, h, .46, 220, '#f4dc93'); } },
  six: { p: [[.9, 0], [1, .012], [1, .76], [.98, .79], [.78, .88], [.42, .96], [.1, .99], [0, 1]], fins: 0xf2f0e6, paint(g, w, h) { fill(g, w, h, '#1746b8', ['#f07a12', .4, .36], ['#f2f0e6', .395, .012], ['#f2f0e6', .76, .015], ['#1746b8', .775, .3]); g.fillStyle = '#ffffff'; g.font = '900 300px Impact,"Arial Black",sans-serif'; g.textAlign = 'center'; for (const x of [.25, .75]) for (const [s, y] of [['6', .22], ['7', .52]]) { g.save(); g.translate(w * x, h * y); g.scale(.75, -1); g.fillText(s, 0, 100); g.restore(); } } },
  weng: { p: [[.86, 0], [1, .015], [1, .7], [.94, .78], [.74, .87], [.4, .95], [.14, .99], [0, 1]], fins: 0x7a2fb0, paint(g, w, h) { fill(g, w, h, '#ffcf3a'); g.fillStyle = '#f0641e'; for (let i = -2; i < 14; i++) { const y = i * h * .1; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + h * .1); g.lineTo(w, y + h * .15); g.lineTo(0, y + h * .05); g.fill(); } g.fillStyle = '#7a2fb0'; g.fillRect(0, h * .28, w, h * .36); g.fillRect(0, h * .86, w, h); both(g, 'WENG WENG', w, h, .46, 130, '#ffffff'); } },
  ulti: { p: [[.9, 0], [1, .012], [1, .6], [.86, .64], [.86, .8], [.66, .89], [.3, .97], [0, 1]], fins: 0xe8b52a, paint(g, w, h) { fill(g, w, h, '#eef1f4', ['#12305e', 0, .06], ['#e8b52a', .06, .012], ['#e8b52a', .6, .04], ['#12305e', .8, .2], ['#e8b52a', .8, .012]); g.fillStyle = '#19b8e6'; for (const x of [0, .5]) { g.beginPath(); for (const [a, b] of [[.3, .24], [.08, .15], [.22, .155], [.12, .08], [.42, .17], [.27, .168]]) g.lineTo((x + a) * w, b * h); g.fill(); } both(g, 'ULTI', w, h, .42, 230, '#12305e'); } },
};
const cache = {};
export function missile(m, img) {
  if (cache[m.id]) return cache[m.id].clone();
  const L = LOOK[m.id], r = m.dia / 2, g = new T.Group(), H = L.p.at(-1)[1], map = skin(512, 2048, L.paint, img);
  g.add(lathe(L.p.map(([a, b]) => [a * r, b * m.len]), map));
  const steel = new T.MeshStandardMaterial({ color: 0x3a3936, roughness: .4, metalness: .8, side: T.DoubleSide }), n = m.dia > 2.3 ? 4 : 1, nr = r * (n > 1 ? .36 : .62);
  for (let i = 0; i < n; i++) { const c = new T.Mesh(new T.CylinderGeometry(nr * .5, nr, r * .9, 28, 1, true), steel); c.position.set(n > 1 ? Math.cos(i * 1.571 + .785) * r * .52 : 0, -r * .4, n > 1 ? Math.sin(i * 1.571 + .785) * r * .52 : 0); g.add(c); }
  const duct = new T.Mesh(new T.BoxGeometry(r * .22, m.len * .6, r * .16), new T.MeshStandardMaterial({ color: 0x8a897c, roughness: .6 })); duct.position.set(0, m.len * .38, r * 1.0); g.add(duct);
  if (L.fins) for (const [y, s, k] of [[.24, 1.5, .1], [.62, 1.2, .13]]) for (let i = 0; i < 4; i++) { const sh = new T.Shape([[0, 0], [r * s, m.len * .02], [r * s, m.len * k * .55], [0, m.len * k]].map(p => new T.Vector2(...p))), f = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: false }), new T.MeshStandardMaterial({ color: L.fins, roughness: .5 })), a = new T.Group(); f.position.set(r * .95, y * m.len, -.015); a.add(f); a.rotation.y = i * 1.571 + .785; g.add(a); }
  return (cache[m.id] = g).clone();
}
// Rocket flame: a glowing cone with shock diamonds, brightest at the nozzle
export function flame(r, len) {
  const g = new T.CylinderGeometry(r * .55, r * 1.5, len, 32, 24, true); g.translate(0, -len / 2, 0);
  const u = { t: { value: 0 }, on: { value: 1 }, len: { value: len } };
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'uniform float t,len; varying float k,f; void main(){ k = -position.y/len; vec3 p = position; p.xz *= 1.+.1*sin(t*61.+k*31.)*k+.06*sin(t*97.-k*50.); vec3 n = normalize(normalMatrix*vec3(position.x,0.,position.z)); vec4 v = modelViewMatrix*vec4(p,1.); f = abs(dot(n,normalize(v.xyz))); gl_Position = projectionMatrix*v; }',
    fragmentShader: 'uniform float t,on; varying float k,f; void main(){ float d = 1.+.7*cos(k*38.)*exp(-k*4.); vec3 c = mix(vec3(9.,6.6,4.2),vec3(3.2,.85,.15),smoothstep(0.,.7,k)); gl_FragColor = vec4(c*pow(max(f,0.),1.6)*d*pow(max(1.-k,0.),1.4)*on,1.); }' }));
  m.frustumCulled = false; m.userData.u = u; return m;
}
