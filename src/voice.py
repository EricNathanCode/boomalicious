# The silo computer: a Kokoro voice (Apache 2.0) pushed through a robot vocoder and a speaker in a concrete room.
# Run with a Python that has kokoro-onnx: python voice.py <folder with kokoro-v1.0.onnx and the voices file>
import sys, os, glob, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
K = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'snd'); k = Kokoro(os.path.join(K, 'kokoro-v1.0.onnx'), glob.glob(os.path.join(K, 'voices*'))[0])
R = np.random.default_rng(63); SR = 24000
def talk(text, speed=1., ph=False):
    x, sr = k.create(text, voice='bm_george', speed=speed, lang='en-gb', is_phonemes=ph); assert sr == SR
    on = np.where(np.abs(x) > .03 * np.abs(x).max())[0]; x = x[max(on[0] - 240, 0):on[-1] + 1200]; return x / np.abs(x).max()
def robot(x, f=88., dry=.45, air=.9):
    n, h = 512, 64; x = np.pad(x, (n, n)); t = np.arange(len(x)) / SR
    saw = sum(2 * ((t * f * d) % 1) - 1 for d in (1, 1.006, 1.5)) / 3; w = np.hanning(n); y = np.zeros(len(x)); fr = np.fft.rfftfreq(n, 1 / SR); hiss = R.normal(0, .35, len(x)); band = np.ones(5) / 5
    for i in range(0, len(x) - n, h):                      # one flat buzzing note, shaped by the mouth of the real voice
        V, C = np.abs(np.fft.rfft(x[i:i + n] * w)), np.fft.rfft((saw[i:i + n] + hiss[i:i + n] * .5) * w)
        env = np.convolve(V, band, 'same'); flat = np.convolve(np.abs(C), band, 'same') + 1e-3; y[i:i + n] += np.fft.irfft(C / flat * env) * w
    y /= np.abs(y).max(); X = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); hi = np.fft.irfft(X * (q > 2600), len(x))          # crisp consonants come from the real voice
    y = .7 * y + dry * x * (.7 + .3 * np.sin(2 * np.pi * 55 * t)) + air * hi
    for d, g in ((.0065, .34), (.0111, .2)): m = int(d * SR); y[m:] += g * y[:-m]     # metal pipe ring
    F = np.fft.rfft(y); fr = np.fft.rfftfreq(len(y), 1 / SR); F *= 1 / (1 + (170 / np.maximum(fr, 1)) ** 4) / (1 + (fr / 6200) ** 6) * (1 + .9 * np.exp(-((fr - 2500) / 1100) ** 2)); y = np.fft.irfft(F, len(y))
    return np.tanh(1.9 * y / np.abs(y).max())[n:]
def room(y, wet=.3, T=.5):
    m = int(1.1 * SR); r = R.normal(0, 1, m) * np.exp(-np.arange(m) / SR * 6.9 / T); r = np.convolve(r, np.ones(6) / 6, 'same'); r /= np.sqrt((r ** 2).sum()); L = len(y) + m
    z = np.fft.irfft(np.fft.rfft(y, L) * np.fft.rfft(r, L), L); o = np.pad(y, (0, m)) + wet * z
    for d, g in ((.13, .2), (.26, .08)): j = int(d * SR); o[j:len(y) + j] += g * y
    return o
def save(name, y): y = y / np.abs(y).max() * .95; a = int(.05 * SR); y[-a:] *= np.linspace(1, 0, a); sf.write(os.path.join(OUT, name + '.mp3'), y, SR, format='MP3'); print(name, round(len(y) / SR, 2), 's')
track = np.zeros(int(5.2 * SR + SR * .6))
for i, word in enumerate(['Five.', 'Four.', 'Three.', 'Two.', 'One.']):
    y = room(robot(talk(word, .95))); a = int((.2 + i) * SR); y = y[:len(track) - a]; track[a:a + len(y)] += y; print(word, round(len(y) / SR, 2))
save('count', track); save('sindi', room(robot(talk('sˈɪndiː!', .82, True), 98.), .4, .8))
