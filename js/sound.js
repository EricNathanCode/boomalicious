// Real recordings, loaded with the page. Browsers keep a page silent until the first click, tap or key, so that is when it wakes.
const NAMES = ['alarm', 'count', 'sindi', 'rocket', 'far', 'bang1', 'bang2', 'finale', 'switch', 'click'];
let ctx, out, air, ready; const buf = {}, live = new Set(); export let muted = false;
export const load = () => ready ??= start();
export const wake = () => ctx?.resume();
export const asleep = () => !!ctx && ctx.state !== 'running';   // the browser itself stopped the sound
async function start() {
  ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); const c = ctx.createDynamicsCompressor(); out.connect(c).connect(ctx.destination); hum();
  document.addEventListener('visibilitychange', () => document.hidden ? ctx.suspend() : ctx.resume());
  await Promise.all(NAMES.map(async n => { try { buf[n] = await ctx.decodeAudioData(await (await fetch(`snd/${n}.mp3`)).arrayBuffer()); } catch (e) { console.warn('no sound', n, e); } }));
}
// the control room itself: power hum, air vents and a few computer beeps, in a loop
function hum() {
  const r = ctx.sampleRate, loop = (sec, f) => { const b = ctx.createBuffer(1, sec * r, r), d = b.getChannelData(0), s = ctx.createBufferSource(); for (let i = 0; i < d.length; i++) d[i] = f(i / r); s.buffer = b; s.loop = true; s.start(); return s; };
  const beeps = [[.7, 1320], [.85, 1320], [2.6, 880], [4.1, 1760], [4.22, 1480], [4.34, 1760], [6.3, 990]], wave = (f, t) => Math.sin(6.28318530718 * f * t);
  air = ctx.createGain(); air.gain.value = 1; air.connect(out);
  loop(8, t => .05 * wave(60, t) + .04 * wave(120, t) + .02 * wave(240, t) + .008 * wave(480, t) + beeps.reduce((v, [at, f]) => t > at && t < at + .08 ? v + .03 * wave(f, t) * Math.sin((t - at) / .08 * Math.PI) : v, 0)).connect(air);
  const vent = ctx.createBiquadFilter(); vent.type = 'lowpass'; vent.frequency.value = 520; loop(3, () => Math.random() * .3 - .15).connect(vent).connect(air);
}
export function room(on) { air?.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .25); }
export function play(n, { gain = 1, rate = 1, loop = false, at = 0, off = 0, dur, low = 0, fade = 0 } = {}) {
  if (!buf[n]) return { stop() {} };
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = buf[n]; s.playbackRate.value = rate; s.loop = loop; if (n === 'rocket') { s.loopStart = .9; s.loopEnd = 3.2; }
  g.gain.setValueAtTime(fade ? 0 : gain, t); if (fade) g.gain.linearRampToValueAtTime(gain, t + fade);
  let e = s; if (low) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low; e = s.connect(f); } e.connect(g).connect(out); s.start(t, off, dur);
  const h = { stop(f = .3) { live.delete(h); const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, f / 3); s.stop(n + f * 2); } }; live.add(h); s.onended = () => live.delete(h); return h;
}
export function hush(f = .4) { [...live].forEach(h => h.stop(f)); }
export function mute(v) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, .05); }
