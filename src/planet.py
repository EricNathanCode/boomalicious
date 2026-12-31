# Invents the planet: blender -b --factory-startup --python planet.py
# Writes art/planet.jpg (night globe), art/map.jpg (green screen map), art/places.json (countries and a 2 degree lookup grid).
import bpy, os, json, numpy as np
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art'); R = np.random.default_rng(2027)
G = R.random((32, 32, 32)).astype(np.float32)
def noise(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = np.where(a, f[..., 0], 1 - f[..., 0]) * np.where(b, f[..., 1], 1 - f[..., 1]) * np.where(c, f[..., 2], 1 - f[..., 2])
                out = out + w * G[(i[..., 0] + a) & 31, (i[..., 1] + b) & 31, (i[..., 2] + c) & 31]
    return out
def fbm(p, o):
    s, a, t = 0, 1, 0
    for k in range(o): s = s + a * noise(p * 2 ** k + k * 7.3 + 11); t += a; a *= .52
    return s / t
def sphere(lat, lon): la, lo = np.radians(lat), np.radians(lon); return np.stack([np.cos(la) * np.sin(lo), np.sin(la), np.cos(la) * np.cos(lo)], -1)
JOKES = {
    'PUYATONIA': 'Walang natulog. Wala ring gustong matulog.',
    'UTANGLANDIA': 'Bagong taon, lumang utang.',
    'MARITESLAND': 'Alam na nila bago pa pumutok.',
    'LECHONTOPIA': 'Diet? Next year na ulit.',
    'CHAROTLAND': 'Seryoso kami. Charot!',
    'NINONGTAGO': 'Nakita rin si Ninong. Aguinaldo na po!',
    'MAMAYANIA': 'Maghuhugas na ng pinggan. Mamaya na.',
    'OTW NA ISLAND': 'OTW na raw sila. Naliligo pa lang.',
    'DASURBIA': 'Pagod buong taon. Dasurv ang fireworks.',
    'TSINELASIA': 'Umuwi na raw kayo, sabi ni Nanay. May hawak na.',
}
NAMES = list(JOKES)
def height(P): return fbm(P * 1.55 + 3, 8)
la, lo = np.meshgrid(np.arange(80, -56, -2.), np.arange(-169, 191, 2.), indexing='ij'); GP = sphere(la, lo); gh = height(GP); SEA = np.quantile(gh, .60)
ok = np.argwhere((gh > SEA + .012) & (la < 62) & (la > -44) & (lo > -155) & (lo < 165)); start = ok[np.argmin(np.abs(lo[tuple(ok.T)] - 95) + np.abs(la[tuple(ok.T)] - 10))]
seeds = [start]                                            # spread the capitals as far apart as possible
for _ in NAMES[1:]: d = np.min([np.arccos(np.clip((GP[tuple(ok.T)] * GP[tuple(s)]).sum(-1), -1, 1)) for s in seeds], 0); seeds.append(ok[np.argmax(d)])
C = np.array([GP[tuple(s)] for s in seeds])
def region(P): Q = P + .22 * np.stack([fbm(P * 3 + k * 9, 4) - .5 for k in range(3)], -1); return np.sort(-(Q @ C.T), -1), np.argmin(-(Q @ C.T), -1)
_, gr = region(GP); grid = [''.join(str(r) if h > SEA else '.' for r, h in zip(a, b)) for a, b in zip(gr, gh)]
json.dump({'places': [{'name': n, 'joke': JOKES[n], 'lat': float(la[tuple(s)]), 'lon': float(lo[tuple(s)])} for n, s in zip(NAMES, seeds)], 'grid': grid}, open(os.path.join(H, 'places.json'), 'w'))
def save(rgb, name, q):
    h, w, _ = rgb.shape; i = bpy.data.images.new(name, w, h); i.colorspace_settings.name = 'Non-Color'; a = np.ones((h, w, 4), np.float32); a[..., :3] = np.clip(rgb, 0, 1)[::-1]; i.pixels.foreach_set(a.ravel())
    s = bpy.context.scene; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = q; i.save_render(os.path.join(H, name), scene=s)
# the screen map: 169 W to 191 E, 84 N to 58 S
W, HH = 1024, 640; la, lo = np.meshgrid(84 - (np.arange(HH) + .5) / HH * 142, -169 + (np.arange(W) + .5) / W * 360, indexing='ij'); P = sphere(la, lo); h = height(P) - SEA; top, r = region(P)
gy, gx = np.gradient(h); coast = np.clip(1.6 - np.abs(h) / (np.hypot(gx, gy) + 1e-6), 0, 1); e = top[..., 1] - top[..., 0]; gy, gx = np.gradient(e); bord = np.clip(1.2 - e / (np.hypot(gx, gy) + 1e-6), 0, 1) * (h > 0) * .5
mesh = ((np.abs((lo + 180) % 30) < .3) | (np.abs((la + 90) % 30) < .25)) * .12; tint = np.where(h > 0, .10 + .035 * (r % 3), 0)
v = np.maximum.reduce([coast, bord, mesh, tint])[..., None]; save(np.array([.012, .067, .043]) + v * np.array([.27, .8, .52]), 'map.jpg', 88)
# the globe at night
W, HH = 2048, 1024; la, lo = np.meshgrid(90 - (np.arange(HH) + .5) / HH * 180, -180 + (np.arange(W) + .5) / W * 360, indexing='ij'); P = sphere(la, lo); h = height(P) - SEA; land = np.clip(h / .004 + .5, 0, 1); d = fbm(P * 22, 5)
col = np.array([.012, .02, .05]) + land[..., None] * (np.array([.05, .07, .13]) + (d[..., None] - .5) * np.array([.12, .15, .2])) + np.clip(1 - np.abs(h) / .01, 0, 1)[..., None] * np.array([0, .02, .05])
live = np.clip((fbm(P * 5 + 5, 4) - .47) * 6, 0, 1) * land * (np.abs(la) < 66); near = np.exp(-(1 - (P @ C.T).max(-1)) * 900); s = R.random((HH, W)); spark = (s > 1 - .05 * live - .5 * near * land) * R.random((HH, W)) ** .7
b = spark.copy(); 
for sh in ((0, 1), (0, -1), (1, 0), (-1, 0)): b += .35 * np.roll(spark, sh, (0, 1))
b = np.clip(b + near * land * .7, 0, 1)[..., None]; save(col * (1 - b) + b * np.array([1, .84, .55]), 'planet.jpg', 86); print('planet ok', [n['name'] for n in json.load(open(os.path.join(H, 'places.json')))['places']])
