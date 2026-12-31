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

const LOOK = {   // body profile as [radius share, height share], then the paint
  giant: { p: [[.86, 0], [1, .015], [1, .8], [.99, .84], [.9, .9], [.68, .955], [.36, .988], [0, 1]], paint(g, w, h) { g.fillStyle = '#23262a'; g.fillRect(0, 0, w, h); for (const y of [.03, .3, .52, .7, .84]) { g.fillStyle = '#b9b7ab'; g.fillRect(0, y * h, w, h * .008); g.fillStyle = '#0c0d0e'; g.fillRect(0, y * h - 5, w, 5); } g.fillStyle = '#c4c0b0'; for (let i = 0; i < 4; i++) { g.fillRect(w * (.1 + i * .25), h * .42, w * .05, h * .012); g.fillRect(w * (.1 + i * .25), h * .62, w * .05, h * .012); } word(g, 'GIGANTUTOK', w * .25, h * .5, 80, '#d9d5c4'); word(g, 'GIGANTUTOK', w * .75, h * .5, 80, '#d9d5c4'); } },
  chain: { p: [[.9, 0], [1, .01], [1, .42], [.99, .43], [.8, .47], [.8, .66], [.8, .83], [.74, .86], [.4, .955], [.17, .99], [0, 1]], paint(g, w, h) { g.fillStyle = '#4c5638'; g.fillRect(0, 0, w, h * .43); g.fillStyle = '#d8d6ca'; g.fillRect(0, h * .43, w, h); g.fillStyle = '#17181a'; g.fillRect(0, h * .41, w, h * .025); g.fillRect(0, h * .645, w, h * .02); g.fillRect(0, h * .83, w, h * .012); g.fillRect(0, h * .95, w, h); for (let i = 0; i < 4; i++) if (i % 2) g.fillRect(i * w / 4, h * .47, w / 4, h * .05); word(g, 'RATATATAY', w * .25, h * .22, 120, '#e8e4d2'); word(g, 'RATATATAY', w * .75, h * .22, 120, '#e8e4d2'); } },
  swarm: { p: [[.92, 0], [1, .012], [1, .74], [.98, .76], [.84, .8], [.8, .87], [.5, .955], [.18, .993], [0, 1]], paint(g, w, h) { g.fillStyle = '#3d4a34'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4dfcc'; g.fillRect(0, h * .37, w, h * .012); g.fillRect(0, h * .74, w, h * .014); g.fillStyle = '#1b1d1b'; g.fillRect(0, h * .87, w, h); g.fillRect(0, 0, w, h * .03); word(g, 'SABOGSABAY', w * .25, h * .56, 130, '#f0ead6'); word(g, 'SABOGSABAY', w * .75, h * .56, 130, '#f0ead6'); } },
  triangle: { p: [[.92, 0], [1, .015], [1, .78], [.99, .8], [.9, .87], [.68, .94], [.34, .985], [.05, .99], [.045, 1.06], [0, 1.065]], paint(g, w, h) { g.fillStyle = '#d5d4cb'; g.fillRect(0, 0, w, h); g.fillStyle = '#15171a'; g.fillRect(0, h * .74, w, h); g.fillRect(0, h * .36, w, h * .05); g.fillRect(0, 0, w, h * .035); for (let i = 0; i < 6; i++) if (i % 2) g.fillRect(i * w / 6, h * .41, w / 6, h * .05); word(g, 'TATSULOCO', w * .25, h * .2, 84, '#1a1a1a'); word(g, 'TATSULOCO', w * .75, h * .2, 84, '#1a1a1a'); } },
  mini: { p: [[.8, 0], [.92, .01], [.92, .2], [1, .22], [1, .8], [.92, .86], [.62, .92], [.5, .93], [.12, .985], [0, 1]], fins: 1, paint(g, w, h) { g.fillStyle = '#dcdbd3'; g.fillRect(0, 0, w, h); g.fillStyle = '#a51c12'; g.fillRect(0, h * .93, w, h); g.fillStyle = '#23262a'; g.fillRect(0, h * .2, w, h * .015); g.fillStyle = '#1c3f94'; g.fillRect(0, h * .78, w, h * .01); g.fillStyle = '#c8202c'; g.fillRect(0, h * .765, w, h * .01); word(g, 'LIITNING', w * .25, h * .5, 150, '#15233f'); word(g, 'LIITNING', w * .75, h * .5, 150, '#15233f'); } },
};
const cache = {};
export function missile(m, img) {
  if (cache[m.id]) return cache[m.id].clone();
  const L = LOOK[m.id], r = m.dia / 2, g = new T.Group(), H = L.p.at(-1)[1], map = skin(512, 2048, L.paint, img);
  g.add(lathe(L.p.map(([a, b]) => [a * r, b * m.len]), map));
  const steel = new T.MeshStandardMaterial({ color: 0x3a3936, roughness: .4, metalness: .8, side: T.DoubleSide }), n = m.id === 'giant' ? 4 : 1, nr = r * (n > 1 ? .36 : .62);
  for (let i = 0; i < n; i++) { const c = new T.Mesh(new T.CylinderGeometry(nr * .5, nr, r * .9, 28, 1, true), steel); c.position.set(n > 1 ? Math.cos(i * 1.571 + .785) * r * .52 : 0, -r * .4, n > 1 ? Math.sin(i * 1.571 + .785) * r * .52 : 0); g.add(c); }
  const duct = new T.Mesh(new T.BoxGeometry(r * .22, m.len * .6, r * .16), new T.MeshStandardMaterial({ color: m.id === 'giant' ? 0x35383b : 0x8a897c, roughness: .6 })); duct.position.set(0, m.len * .38, r * 1.0); g.add(duct);
  if (L.fins) for (const [y, s, k] of [[.24, 1.5, .1], [.62, 1.2, .13]]) for (let i = 0; i < 4; i++) { const sh = new T.Shape([[0, 0], [r * s, m.len * .02], [r * s, m.len * k * .55], [0, m.len * k]].map(p => new T.Vector2(...p))), f = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: false }), new T.MeshStandardMaterial({ color: 0xc9c8bf, roughness: .5 })), a = new T.Group(); f.position.set(r * .95, y * m.len, -.015); a.add(f); a.rotation.y = i * 1.571 + .785; g.add(a); }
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
