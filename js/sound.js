// Real recordings, loaded when the visitor enters.
const NAMES = ['alarm', 'count', 'sindi', 'rocket', 'far', 'bang1', 'bang2', 'finale', 'switch', 'click'];
let ctx, out; const buf = {}, live = new Set(); export let muted = false;
export async function load() {
  ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); const c = ctx.createDynamicsCompressor(); out.connect(c).connect(ctx.destination); ctx.resume();
  await Promise.all(NAMES.map(async n => { try { buf[n] = await ctx.decodeAudioData(await (await fetch(`snd/${n}.mp3`)).arrayBuffer()); } catch (e) { console.warn('no sound', n, e); } }));
}
export function play(n, { gain = 1, rate = 1, loop = false, at = 0, off = 0, dur, low = 0, fade = 0 } = {}) {
  if (!buf[n]) return { stop() {} };
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = buf[n]; s.playbackRate.value = rate; s.loop = loop; if (n === 'rocket') { s.loopStart = .9; s.loopEnd = 3.2; }
  g.gain.setValueAtTime(fade ? 0 : gain, t); if (fade) g.gain.linearRampToValueAtTime(gain, t + fade);
  let e = s; if (low) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = low; e = s.connect(f); } e.connect(g).connect(out); s.start(t, off, dur);
  const h = { stop(f = .3) { live.delete(h); const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, f / 3); s.stop(n + f * 2); } }; live.add(h); s.onended = () => live.delete(h); return h;
}
export function hush(f = .4) { [...live].forEach(h => h.stop(f)); }
export function mute(v) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, .05); }
