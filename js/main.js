import * as T from '../lib/three.module.min.js';
import { Pipe, Room, V3, clamp, smooth, lerp } from './gfx.js';
import { HOME, MISSILES, PLACES, SKY, target } from './data.js';
import { missile } from './missiles.js';
import { Silo, IGNITE, LIFT, SILO_END } from './silo.js';
import { Flight, FLIGHT, path } from './flight.js';
import { City, HIT, BURST, YEAR, DIVE } from './city.js';
import * as snd from './sound.js';

const $ = s => document.querySelector(s), canvas = $('#c'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/.test(navigator.userAgent);
let R; try { R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('#msg').textContent = 'This firecracker needs WebGL. Please open it in a newer browser.'; throw e; }
// soft: the browser draws with the processor, because its graphics acceleration is off or missing
const gpu = R.getContext(), info3d = gpu.getExtension('WEBGL_debug_renderer_info'), soft = /basic render|swiftshader|llvmpipe|software|warp/i.test(gpu.getParameter(info3d ? info3d.UNMASKED_RENDERER_WEBGL : gpu.RENDERER)), low = touch || innerWidth < 700 || soft;
R.autoClear = false; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NoToneMapping;

const loadImg = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `art/${n}.jpg?v=6`; });
const names = ['base', 'alarm', 'glow', 'button', 'metal', 'concrete', 'planet', 'map'];
const [spots, ...imgs] = await Promise.all([fetch('room.json').then(r => r.json()), ...names.map(loadImg)]).catch(e => { $('#msg').textContent = 'A file did not load. Check your connection and refresh the page.'; throw e; });
const img = Object.fromEntries(names.map((n, i) => [n, imgs[i]]));
const tex = i => { const t = new T.Texture(i); t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t; };
const room = new Room(spots, { base: tex(img.base), alarm: tex(img.alarm), glow: tex(img.glow), button: tex(img.button) });
const main = new Pipe(64, 64, low ? 0 : 4), pov = new Pipe(low ? 560 : 900, low ? 350 : 562), mis = new Pipe(440, 500, 4);
const ldr = (w, h) => new T.WebGLRenderTarget(w, h, { depthBuffer: false }); const povOut = ldr(pov.main.width, pov.main.height), misOut = ldr(440, 500);
const silo = new Silo(img, low), flight = new Flight(img, tex(img.planet)), city = new City(low);

// ---- the drawn screens ----
const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return { c, g: c.getContext('2d'), t, w, h }; };
const map = paper(1024, 640), info = paper(640, 726), clk = paper(512, 90), hud = paper(960, 600);
room.u.map.value = map.t; room.u.mis.value = info.t; room.u.clk.value = clk.t; room.u.pov.value = povOut.texture; room.u.mis3.value = misOut.texture; main.u.hud.value = pov.u.hud.value = hud.t;
const MONO = 'Consolas,Menlo,"DejaVu Sans Mono",monospace', GREEN = '#7dffb0', AMB = '#ffb648', RED = '#ff5a3c';
const say = (p, s, x, y, size, col = GREEN, al = 'left', max) => { p.g.font = `bold ${size}px ${MONO}`; p.g.textAlign = al; p.g.textBaseline = 'middle'; p.g.fillStyle = col; p.g.fillText(s, x, y, max); };
const px = (lon, lat) => [(((lon - 11 + 540) % 360)) / 360 * 1024, (84 - lat) / 142 * 640];       // map is cut in the Atlantic-free gap at 169 W
const land = paper(1024, 640); land.g.drawImage(img.map, 0, 0, 1024, 640); for (const p of PLACES) say(land, p.name, clamp(px(p.lon, p.lat)[0], 100, 924), Math.min(px(p.lon, p.lat)[1], 512) - (p === HOME ? 34 : 0), 25, '#a9f5c8', 'center');
const toLL = v => { const n = v.clone().normalize(); return px(Math.atan2(n.x, n.z) * 57.29578, Math.asin(n.y) * 57.29578); };
const S = { mode: 'intro', t: 0, m: 0, c: target(PLACES[2].lat, PLACES[2].lon), war: [], focus: 'map', full: false, count: 0 };
let clock = 0, scale = soft ? .5 : 1, slow = 0;

function drawArc(g, a, b, k, col, w, dash) { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.lineDashOffset = dash && !calm ? -clock * 40 % 24 : 0; g.beginPath(); let q; for (let i = 0; i <= 50; i++) { const p = toLL(path(a, b, i / 50 * k)); q && Math.abs(q[0] - p[0]) < 300 ? g.lineTo(...p) : g.moveTo(...p); q = p; } g.stroke(); g.setLineDash([]); return q; }
function drawMap() {
  const g = map.g, c = S.c, fly = S.mode === 'flight', t = fly ? flight.t : 0; g.drawImage(land.c, 0, 0);
  for (const a of S.war) { const k = (t - a.t0) / a.dur; if (!fly || k <= 0) continue; const css = `rgb(${a.col.map(v => 120 + v * 135 | 0)})`, p = drawArc(g, a.from, a.to, Math.min(k, 1), css, 3); if (k < 1) { g.fillStyle = '#fff'; g.fillRect(p[0] - 4, p[1] - 4, 8, 8); } else { const e = (t - a.t0 - a.dur) % 1.3; g.strokeStyle = css; g.globalAlpha = 1 - e / 1.3; g.lineWidth = 4; for (let i = 0; i < 12; i++) { const r = i * .5236, m = 12 + e * 34; g.beginPath(); g.moveTo(p[0] + Math.cos(r) * m * .5, p[1] + Math.sin(r) * m * .5); g.lineTo(p[0] + Math.cos(r) * m, p[1] + Math.sin(r) * m); g.stroke(); } g.globalAlpha = 1; } }
  const h = px(HOME.lon, HOME.lat), q = px(c.lon, c.lat); if (fly) drawArc(g, HOME, c, 1, 'rgba(255,182,72,.35)', 3); const p = drawArc(g, HOME, c, fly ? flight.s : 1, AMB, fly ? 6 : 4, fly ? null : [14, 10]);
  // home is a round pad marked YOU; the arrow head flies at the target, just outside its cross
  g.fillStyle = g.strokeStyle = AMB; g.lineWidth = 4; g.beginPath(); g.arc(h[0], h[1], 7, 0, 7); g.fill(); g.beginPath(); g.arc(h[0], h[1], 15, 0, 7); g.stroke(); say(map, 'YOU', h[0], h[1] + 36, 28, AMB, 'center');
  if (!fly) for (let k = .98; k > .1; k -= .02) { const a = toLL(path(HOME, c, k)), b = toLL(path(HOME, c, k + .02)); if (Math.hypot(a[0] - q[0], a[1] - q[1]) < 50) continue; if (Math.abs(a[0] - b[0]) < 300) { g.save(); g.translate(...a); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); g.beginPath(); g.moveTo(22, 0); g.lineTo(-10, 15); g.lineTo(-4, 0); g.lineTo(-10, -15); g.fill(); g.restore(); } break; }
  const r = 24 + 5 * Math.sin(clock * 5); g.strokeStyle = RED; g.lineWidth = 5; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(q[0] + a * r * .55, q[1] + b * r * .55); g.lineTo(q[0] + a * r * 1.6, q[1] + b * r * 1.6); } g.stroke();
  if (fly) { g.fillStyle = '#fff'; g.beginPath(); g.arc(p[0], p[1], 9, 0, 7); g.fill(); }
  say(map, fly ? 'EVERYONE IS LAUNCHING' : 'CLICK ANYWHERE TO AIM', 30, 604, 36, fly ? RED : GREEN); say(map, fly ? `IMPACT ${Math.max(0, FLIGHT + DIVE - t).toFixed(0).padStart(2, '0')} S` : c.label, 994, 604, 40, fly ? AMB : RED, 'right'); map.t.needsUpdate = true;
}
function drawInfo() {
  const g = info.g, m = MISSILES[S.m]; g.fillStyle = '#04100b'; g.fillRect(0, 0, 640, 726); say(info, m.name, 320, 60, 58, AMB, 'center', 600); say(info, m.kind, 320, 116, 36, GREEN, 'center', 600); g.strokeStyle = '#2c7a52'; g.lineWidth = 3; g.strokeRect(24, 150, 592, .1);
  [['LENGTH', m.len + ' M'], ['WEIGHT', m.mass], ['NOISE', m.noise + ' / 5']].forEach(([a, b], i) => { say(info, a, 290, 226 + i * 134, 30, '#4fae7e'); say(info, b, 290, 270 + i * 134, 46, GREEN, 'left', 330); }); say(info, `ROCKET ${S.m + 1} / ${MISSILES.length}`, 290, 622, 30, AMB); say(info, m.joke, 320, 684, 34, AMB, 'center', 600); g.fillStyle = 'rgba(0,0,0,0)'; info.t.needsUpdate = true;
}
function drawClock() { const g = clk.g, ms = new Date(2027, 0, 1) - Date.now(), s = Math.max(0, ms / 1000 | 0), d = v => String(v).padStart(2, '0'); g.fillStyle = '#100302'; g.fillRect(0, 0, 512, 90); say(clk, ms > 0 ? `${d(s / 3600 | 0)}:${d((s / 60 | 0) % 60)}:${d(s % 60)}` : 'HAPPY 2027', 256, 49, 82, '#ff4a2a', 'center', 490); clk.t.needsUpdate = true; }
function drawHud(kind) {
  const g = hud.g, W = 960, H = 600, c = S.c; g.clearRect(0, 0, W, H); const t = S.t; g.shadowColor = '#000'; g.shadowBlur = 6;
  if (kind === 'silo') { say(hud, 'CAM 02  SILO 63', 40, 44, 30, '#e9efe6'); say(hud, 'TARGET ' + c.label, W - 40, 44, 30, '#e9efe6', 'right'); const n = Math.ceil(IGNITE - t); if (n > 0 && n < 6) say(hud, String(n), W / 2, 130, 150, RED, 'center'); else if (t > IGNITE && t < IGNITE + 2) say(hud, 'SINDI!', W / 2, 120, 96, AMB, 'center'); }
  else { const dive = kind === 'dive', alt = dive ? city.h : 1150e3 * Math.sin(Math.min(1, flight.t / FLIGHT) * 3) + 8000, col = dive ? RED : '#dff5e8'; g.strokeStyle = col; g.lineWidth = 3; const r = dive ? 70 + 90 * (1 - clamp(t / DIVE)) : 60; g.beginPath(); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.moveTo(W / 2 + a * r, H / 2 + b * r * .5); g.lineTo(W / 2 + a * r, H / 2 + b * r); g.lineTo(W / 2 + a * r * .5, H / 2 + b * r); } g.moveTo(W / 2 - 16, H / 2); g.lineTo(W / 2 + 16, H / 2); g.moveTo(W / 2, H / 2 - 16); g.lineTo(W / 2, H / 2 + 16); g.stroke();
    say(hud, MISSILES[S.m].name, 40, 44, 32, col, 'left', 520); say(hud, 'TARGET ' + c.label, W - 40, 44, 32, col, 'right'); say(hud, `ALT ${alt > 9999 ? (alt / 1000 | 0) + ' KM' : (alt | 0) + ' M'}`, 40, H - 44, 38, col); say(hud, `T-${Math.max(0, (dive ? DIVE - t : FLIGHT + DIVE - flight.t)).toFixed(1)}`, W - 40, H - 44, 38, col, 'right'); }
  hud.t.needsUpdate = true;
}
// missile on the middle screen
const show = new T.Scene(), showCam = new T.PerspectiveCamera(24, .88, .1, 500); show.add(new T.HemisphereLight(0xcfe8dc, 0x30342c, 1.6)); { const a = new T.DirectionalLight(0xffffff, 3.2); a.position.set(3, 3, 5); const b = new T.DirectionalLight(0x9fd0ff, 1.8); b.position.set(-5, 1, -2); show.add(a, b); }
let model; mis.u.glow.value = .06;
function pick(d) { if (S.mode !== 'room') return; S.m = (S.m + d + MISSILES.length) % MISSILES.length; setMissile(); tick1(); live(`${MISSILES[S.m].name}, ${MISSILES[S.m].kind}`); }
function setMissile() { if (model) show.remove(model); const m = MISSILES[S.m]; show.add(model = missile(m, img.metal)); const k = 3.9 / Math.max(m.len, 12); model.scale.setScalar(k); model.position.set(-1.12, -m.len * k / 2 - .22, 0); showCam.position.set(0, 0, 13); drawInfo(); silo.start(m); }
function aim(lat, lon) { if (S.mode !== 'room') return; S.c = target(clamp(lat, -56, 80), ((lon + 540) % 360) - 180); tick1(); live('Target ' + S.c.label); drawMap(); }
let stop = 2; const visit = d => { stop = (stop + d + PLACES.length) % PLACES.length || (d > 0 ? 1 : PLACES.length - 1); aim(PLACES[stop].lat, PLACES[stop].lon); };
function aimAt(e) { if (!e.detail) return visit(1); const v = room.view, [ex, ey] = at(e), p = V3((ex / W - .5) * v.w + v.x, (ey / H - .5) * v.h + v.y, 1).applyMatrix3(room.u.hMap.value); let x = p.x / p.z, y = p.y / p.z; const a = x - .5, b = y - .5, k = (a * a + b * b) * .045; x += a * k; y += b * k; if (x > 0 && x < 1 && y > 0 && y < 1) aim(84 - y * 142, x * 360 - 169); }
const tick1 = () => snd.play('click', { gain: .7, dur: .5 }), live = s => $('#live').textContent = s;

// ---- page buttons that sit on top of the picture ----
const hot = {}; for (const b of document.querySelectorAll('[data-spot]')) hot[b.dataset.spot] = b;
hot.prev.onclick = () => pick(-1); hot.next.onclick = () => pick(1); hot.tprev.onclick = () => visit(-1); hot.tnext.onclick = () => visit(1); hot.map.onclick = aimAt; hot.launch.onclick = fire;
hot.full.onclick = () => { S.full = !S.full; tick1(); }; 
// an arrow shows what to press next: aim, pick, launch. The arrow and the glow stop after 20 seconds in the room or at the first launch.
const used = new Set(), STEPS = [['map', 'map', 'tprev', 'tnext'], ['next', 'next', 'prev'], ['launch', 'launch']];
for (const n in hot) hot[n].addEventListener('click', () => { used.add(n); guide(); });
function guide() { const done = used.has('launch') || used.has('time'), s = STEPS.find(([, ...k]) => !k.some(n => used.has(n))); document.body.classList.toggle('knows', done); for (const n in hot) hot[n].classList.toggle('point', !done && n === s[0]); }
guide();
const toggleSound = () => { if (snd.asleep()) { snd.wake(); snd.mute(false); } else snd.mute(!snd.muted); if (!snd.muted) tick1(); for (const b of [hot.sound, $('#mute')]) b.setAttribute('aria-pressed', snd.muted); $('#mute').textContent = snd.muted ? 'SOUND OFF' : 'SOUND ON'; }; hot.sound.onclick = $('#mute').onclick = toggleSound;
for (const b of document.querySelectorAll('[data-focus]')) b.onclick = () => { S.focus = b.dataset.focus; tabs(); };
const tabs = () => { for (const b of document.querySelectorAll('[data-focus]')) b.setAttribute('aria-pressed', b.dataset.focus === S.focus); };
addEventListener('keydown', e => { if (S.mode !== 'room' || e.target.closest?.('button') && (e.key === 'Enter' || e.key === ' ')) return; const k = { ArrowLeft: () => aim(S.c.lat, S.c.lon - 6), ArrowRight: () => aim(S.c.lat, S.c.lon + 6), ArrowUp: () => aim(S.c.lat + 5, S.c.lon), ArrowDown: () => aim(S.c.lat - 5, S.c.lon), '[': () => pick(-1), ']': () => pick(1), ' ': fire, Enter: fire }[e.key]; if (k) { e.preventDefault(); k(); } });

let W, H, aspect, turned;
// phones always play sideways: held upright, the whole page is turned a quarter
const at = e => turned ? [e.clientY, H - e.clientX] : [e.clientX, e.clientY];
function size() { W = innerWidth || 1280; H = innerHeight || 720;   // a page opened out of sight has no size yet
  if (turned = touch && H > W) [W, H] = [H, W]; document.body.style.cssText = turned ? `width:${W}px;height:${H}px;transform:translateX(${H}px) rotate(90deg)` : ''; aspect = W / H; const d = Math.min(devicePixelRatio || 1, 2); R.setPixelRatio(scale < .6 ? d * scale * 1.25 : d); R.setSize(W, H, false); const q = Math.min(d, low ? 1.5 : 1.75) * scale; main.setSize(W * q, H * q); view(1); }
const IA = 16 / 9; let zoom = 0;
function view(k) {
  const v = room.view, tall = aspect < 1.05; let w, h, x = .5, y = .5;
  if (tall) { const b = room.box(S.mode === 'intro' ? 'missile' : S.focus); x = b.x + b.w / 2; w = S.mode === 'intro' ? .5 : Math.max(b.w * 1.07, .25); h = w * IA / aspect; y = h > 1 ? .5 : clamp(.6, h / 2, 1 - h / 2); if (S.mode === 'intro') { h = 1; w = aspect / IA; } }
  // wide screens keep the sign and the panels, with dark edges left and right
  else if (aspect > IA) { w = clamp(.92 * aspect / IA, 1, 1.15); h = w * IA / aspect; y = Math.max(.5, .98 - h / 2); }
  else { w = Math.max(aspect / IA, .93); h = w * IA / aspect; }
  if (zoom > 0) { const b = room.box('cam'), z = smooth(0, 1, zoom), zh = Math.min(b.h * .8, b.w * .84 * IA / aspect), zw = zh * aspect / IA; const l = (a, c) => lerp(a, c, z); x = l(x, b.x + b.w / 2); y = l(y, b.y + b.h * .48); w = l(w, zw); h = l(h, zh); }
  v.x += (x - v.x) * k; v.y += (y - v.y) * k; v.w += (w - v.w) * k; v.h += (h - v.h) * k;
  const put = (b, x0, y0, x1, y1, min) => { const [a, c] = room.toPage(x0, y0, W, H), [d, e] = room.toPage(x1, y1, W, H), bw = Math.max(d - a, min), bh = Math.max(e - c, min); b.style.cssText = `--kw:${d - a}px;--kh:${e - c}px;left:${(a + d - bw) / 2}px;top:${(c + e - bh) / 2}px;width:${bw}px;height:${bh}px`; };
  { const y = room.toPage(.5, .687, W, H)[1]; $('#tip').style.cssText = `top:${y}px;font-size:${clamp(.036 / v.h * H, 13, 18)}px`; }     // on the bare strip between the screens and the buttons
  for (const n in hot) { const b = room.box(n); put(hot[n], b.x, b.y, b.x + b.w, b.y + b.h, low ? 44 : 28); }
}
addEventListener('resize', size);

// ---- story ----
const later = []; const after = (s, f) => later.push([s, f]); let alarm, roar;
function go(mode) {
  snd.room(mode === 'room' || mode === 'alarm' || mode === 'flight'); S.mode = mode; S.t = 0; later.length = 0; document.body.dataset.mode = mode; const m = MISSILES[S.m], c = S.c;
  if (mode === 'room') { zoom = 0; S.full = false; S.war = []; snd.hush(); room.u.alarmOn.value = 0; silo.start(m); S.focus = 'map'; tabs(); live('Pick a target, pick a missile, press the red button.'); }
  if (mode === 'alarm') { snd.play('switch', { gain: 1, dur: 1 }); alarm = snd.play('alarm', { loop: true, gain: .5, fade: .2 }); live(`${m.name} launching`); }
  if (mode === 'silo') { silo.start(m); alarm?.stop(1.5); snd.play('count', { gain: 1.3 }); alarm = snd.play('alarm', { loop: true, gain: .14, low: 900 }); after(IGNITE, () => { alarm?.stop(1); snd.play('sindi', { gain: 1.7 }); roar = snd.play('rocket', { loop: true, gain: 1.1, rate: .8, fade: .25 }); snd.play('rocket', { gain: 1, rate: .45 }); snd.play('far', { gain: .8, rate: .5 }); }); after(SILO_END - 1.5, () => roar?.stop(3)); }
  if (mode === 'flight') {
    snd.hush(.8); roar = snd.play('rocket', { loop: true, gain: .5, rate: .6, low: 420, fade: 1 }); alarm = snd.play('alarm', { loop: true, gain: .16, low: 1400 }); after(9, () => roar?.stop(2)); S.focus = 'cam'; tabs(); zoom = 0;
    const all = PLACES, C = [[1, .2, .12], [.2, 1, .4], [.3, .5, 1], [1, .3, .8], [.2, .9, 1], [1, .6, .15]]; S.war = Array.from({ length: 15 }, (_, i) => { const a = Math.random() * 9 | 0; let b = Math.random() * 9 | 0; if (a === b) b = (b + 4) % 9; return { from: all[a], to: all[b], t0: 1 + i * .55, dur: 3 + Math.random() * 2.5, col: C[i % 6] }; });
    flight.start(m, HOME, c, S.war); live('In flight. Everyone is launching back.');
  }
  if (mode === 'dive') { city.start(c, m); snd.hush(.6); snd.play('rocket', { loop: true, gain: .8, rate: 1.25, low: 1500, fade: 2.5 }); }
  if (mode === 'city') {
    if (city.city !== c || city.m !== m || city.t) city.start(c, m); snd.hush(.08); S.count = 0;
    after(HIT + .45, () => { snd.play('far', { gain: 1.6, rate: .32 }); snd.play('bang1', { gain: 1.3, rate: .22 }); snd.play('rocket', { gain: .9, rate: .3, low: 300, dur: 3.9 }); });
    after(BURST - .1, () => { snd.play('bang1', { gain: 1.2, rate: .5 }); snd.play('finale', { gain: 1 }); }); after(BURST + 33, () => snd.play('finale', { gain: .8, fade: 2 }));
    city.fw.boom = (o, p) => { if (city.t < BURST + .5) return; const n = performance.now(); if (n - S.count < 70) return; S.count = n; snd.play(Math.random() < .5 ? 'bang1' : 'bang2', { gain: Math.min(.5, .12 + p * .008), rate: .45 + Math.random() * .5, at: .15 + Math.random() * .2 }); };
    after(YEAR + 1.4, () => { $('#done h2').textContent = `Happy New Year, ${c.wish}!`; $('#done p').textContent = '0 people hurt. Tap the sky for more fireworks.'; tell([c.joke, ...SKY.map(s => [Math.random(), s]).sort((a, b) => a[0] - b[0]).map(x => x[1])], 0); document.body.classList.add('end'); live($('#done h2').textContent); });
  }
  document.body.classList.toggle('end', false);
}
// one joke at a time, glowing in the sky above the fireworks
function tell(jokes, i) { const o = $('#joke'); o.textContent = jokes[i % jokes.length]; o.style.setProperty('--glow', ['#ff4b3e', '#ffc22e', '#3ae07c', '#3aa8ff', '#ff5fd2'][i % 5]); o.getAnimations().forEach(a => { a.cancel(); a.play(); }); after(S.t + 6.5, () => tell(jokes, i + 1)); }
function fire() { if (S.mode === 'room') go('alarm'); }
$('#skip').onclick = () => go({ alarm: 'silo', silo: 'flight', flight: 'dive', dive: 'city' }[S.mode] || 'room');
$('#again').onclick = () => go('room');
canvas.addEventListener('pointerdown', e => { if (S.mode !== 'city' || city.t < BURST + 1) return; const [ex, ey] = at(e), p = V3(ex / W * 2 - 1, 1 - ey / H * 2, .5).unproject(city.camera), o = city.camera.position, d = p.sub(o).normalize(), k = -o.z / d.z; city.random(aspect, V3(o.x + d.x * k, Math.max(150, o.y + d.y * k), 0)); });
$('#start').onclick = async () => { $('#start').disabled = true; $('#start').textContent = 'POWERING UP'; snd.wake(); if (touch) document.documentElement.requestFullscreen?.().then(() => screen.orientation.lock('landscape')).catch(() => {}); await snd.load(); S.bootAt = clock; snd.play('switch', { gain: 1 }); go('room'); setTimeout(() => { used.add('time'); guide(); }, 20000); hot.launch.focus({ preventScroll: true }); };

// ---- every frame ----
let frame = 0;
function tick(dt) {
  clock += dt; S.t += dt; frame++; const m = S.mode, u = room.u; for (const x of later.splice(0)) x[0] <= S.t ? x[1]() : later.push(x);
  main.u.time.value = pov.u.time.value = mis.u.time.value = u.time.value = clock % 1000;
  const inRoom = m === 'intro' || m === 'room' || m === 'alarm' || (m === 'flight' && !(S.full && S.t > .1)), q = calm ? 0 : 1;
  if (inRoom) {
    const b = S.bootAt === undefined ? 0 : clock - S.bootAt, flick = b < .9 ? (Math.sin(b * 60) > .2 ? .5 : .15) : 1; u.power.value = b ? flick * (m === 'alarm' ? .45 : m === 'flight' ? .6 : 1) : .16; u.boot.value = clamp((b - .5) / 1.4);
    const al = m === 'alarm' || m === 'flight' ? 1 : 0, puls = .55 + .45 * Math.sin(clock * 5.2); u.alarmOn.value += ((al ? puls * (m === 'flight' ? .55 : 1.1) : 0) - u.alarmOn.value) * Math.min(1, dt * 12);
    u.btn.value = m === 'room' ? .35 + .35 * Math.sin(clock * 3) : m === 'alarm' ? 1.2 : 0; u.shake.value.set(0, 0);
    if (frame % 5 === 0) drawMap(); if (frame % 20 === 0) drawClock();
    if (model && (frame & 1)) { model.rotation.y = clock * .6; mis.render(R, [[show, showCam]], misOut); }
    if (m === 'flight') {
      zoom = smooth(FLIGHT - 2, FLIGHT - .5, S.t); if (frame % 2) drawHud('flight'); const L = flight.layers(dt, 1.6); pov.u.hudOn.value = .9; pov.u.feed.value = .5; pov.u.expo.value = 1.1; pov.u.snow.value = smooth(.35, 0, S.t); pov.render(R, L, povOut); u.shake.value.set(0, 0);
    } else if (frame % 9 === 1) { silo.t = 0; silo.next = 1; silo.step(.0001, 1.6); pov.u.hudOn.value = 0; pov.u.feed.value = 1; pov.u.expo.value = .95; pov.u.snow.value = .05; pov.render(R, [[silo.scene, silo.camera]], povOut); }
    view(1 - Math.exp(-dt * (zoom ? 30 : 7))); R.setRenderTarget(null); R.clear(); room.render(R);
    if (m === 'alarm' && S.t > 1.9) go('silo'); if (m === 'flight' && S.t > FLIGHT) go('dive'); return;
  }
  const M = main.u; M.water.value = 0; M.flash.value = 0; M.ring.value = 0; M.hudOn.value = 0; M.feed.value = 0; M.snow.value = 0; M.fade.value = 1; M.expo.value = 1; M.glow.value = .16; let L, sh = 0;
  if (m === 'silo') { silo.step(dt, aspect); L = [[silo.scene, silo.camera]]; sh = silo.shake; if (frame % 2) drawHud('silo'); M.hudOn.value = .9; M.expo.value = 1.15; M.fade.value = smooth(0, .5, S.t) * smooth(SILO_END, SILO_END - .5, S.t); if (S.t > SILO_END) go('flight'); }
  else if (m === 'flight') { L = flight.layers(dt, aspect); if (frame % 2) drawHud('flight'); M.hudOn.value = .9; M.feed.value = .4; if (frame % 5 === 0) drawMap(); if (S.t > FLIGHT) go('dive'); }
  else if (m === 'dive') { const k = S.t / DIVE; L = city.dive(Math.min(k, 1), aspect); sh = .003 * k; if (frame % 2) drawHud('dive'); M.hudOn.value = .95; M.feed.value = .5; M.expo.value = 1.5; M.snow.value = Math.max(smooth(.3, 0, S.t), smooth(DIVE - .12, DIVE, S.t)); if (S.t > DIVE + .35) go('city'); }
  else { L = city.step(dt, aspect); const t = city.t; sh = city.shake; M.water.value = city.horizon; M.expo.value = 1.12; M.fade.value = smooth(0, .4, t); M.flash.value = city.flash * (calm ? .15 : 1); M.ring.value = city.ring; const h = V3(0, 150, 0).project(city.camera); M.ringAt.value.set(h.x * .5 + .5, h.y * .5 + .5); }
  M.shake.value.set((Math.sin(clock * 61) + Math.sin(clock * 37)) * sh * q, (Math.sin(clock * 53) + Math.sin(clock * 29)) * sh * q);
  for (const f of [city.fw, silo.fw, flight.fw]) if (f) { f.u.res.value.set(main.main.width, main.main.height); f.u.px.value = Math.max(1.3, main.main.height / 620); }
  main.render(R, L, null);
}
let last = 0; function loop(n) { const dt = Math.min(.25, (n - last) / 1000 || .016); last = n; if (!window.__hold) { tick(dt); slow = document.hidden ? 0 : dt > .036 ? slow + Math.min(5, dt / .036) : Math.max(0, slow - 2); if (slow > 60 && scale > .35) { scale *= .8; slow = 0; size(); } } requestAnimationFrame(loop); }
snd.load(); snd.wake(); for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, snd.wake, { passive: true });
setMissile(); size(); drawMap(); drawClock(); tabs(); document.body.dataset.mode = 'intro'; if (soft) $('#msg').textContent += ' Light mode is on. For the full show, turn on graphics acceleration in your browser settings.'; $('#start').disabled = false; $('#start').textContent = 'ENTER THE SILO'; window.__ge = { S, go, tick, city, silo, flight, room, R }; requestAnimationFrame(loop);
