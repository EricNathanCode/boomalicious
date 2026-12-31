# Renders the launch control room: blender -b --factory-startup --python room.py -- <samples> <width> [layer...]
# Writes src/render/<layer>.png and room.json (where the screens and buttons sit in the picture, 0..1, y down).
import bpy, sys, os, json, math, random
from mathutils import Vector, Matrix, Euler
from bpy_extras.object_utils import world_to_camera_view

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[sys.argv.index('--') + 1:]
SAMPLES, W = int(args[0]), int(args[1])
LAYERS = args[2:] or ['base', 'alarm', 'glow', 'button']
random.seed(63)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
OUT = os.path.join(HERE, 'render'); os.makedirs(OUT, exist_ok=True)

# ---------- materials ----------
IMG = {n: bpy.data.images.load(os.path.join(HERE, 'tex', n + '.jpg')) for n in ('metal', 'concrete')}

def mat(name, tint=(1, 1, 1), tex='metal', scale=.8, rough=.5, metallic=0., wear=.5, rust=.4, base=None, bump=.25):
    """Painted steel or concrete: photo texture, bare metal on the edges, rust and dirt from noise."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    co = N.new('ShaderNodeTexCoord')
    geo = N.new('ShaderNodeNewGeometry')
    t = N.new('ShaderNodeTexImage'); t.image = IMG[tex]; t.projection = 'BOX'; t.projection_blend = .2
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3
    L.new(geo.outputs['Position'], mp.inputs[0]); L.new(mp.outputs[0], t.inputs[0])
    def mix(a, c, f, mode='MIX'):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode
        for i, v in ((6, a), (7, c), (0, f)):
            if hasattr(v, 'links') or hasattr(v, 'is_linked'): L.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[2]
    def ramp(src, lo, hi):
        r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = lo; r.inputs[2].default_value = hi
        L.new(src, r.inputs[0]); return r.outputs[0]
    def noise(sc, det=8):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = det
        n.inputs['Roughness'].default_value = .68
        L.new(geo.outputs['Position'], n.inputs['Vector']); return n.outputs[0]
    def math_(op, a, c):
        x = N.new('ShaderNodeMath'); x.operation = op
        for i, v in ((0, a), (1, c)):
            if hasattr(v, 'is_linked'): L.new(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    if base:
        bw = N.new('ShaderNodeRGBToBW'); L.new(t.outputs[0], bw.inputs[0])
        g = ramp(bw.outputs[0], 0, .1 if tex == 'metal' else .2)
        col = mix((*[c * .55 for c in base], 1), (*[min(1, c * 1.15) for c in base], 1), g)
    else:
        col = mix(t.outputs[0], (*tint, 1), 1., 'MULTIPLY')
    bv = N.new('ShaderNodeBevel'); bv.samples = 4; bv.inputs['Radius'].default_value = .012
    dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
    L.new(bv.outputs[0], dot.inputs[0]); L.new(geo.outputs['Normal'], dot.inputs[1])
    edge = ramp(dot.outputs['Value'], .995, .88)
    n1 = noise(9)
    e = math_('MULTIPLY', edge, ramp(n1, .62 - .3 * wear, .66 - .1 * wear))
    col = mix(col, (.33, .31, .27, 1), e)
    r = ramp(math_('ADD', noise(3.1), math_('MULTIPLY', edge, .12)), .69 - .12 * rust, .75 - .1 * rust)
    col = mix(col, (.12, .042, .014, 1), r)
    dirt = ramp(noise(1.3), .35, .75)
    col = mix(col, (.02, .018, .012, 1), math_('MULTIPLY', dirt, .45))
    L.new(col, b.inputs['Base Color'])
    b.inputs['Metallic'].default_value = metallic
    rr = N.new('ShaderNodeMapRange'); L.new(noise(14), rr.inputs[0]); rr.inputs[3].default_value = rough - .18; rr.inputs[4].default_value = rough + .25
    L.new(rr.outputs[0], b.inputs['Roughness'])
    bm = N.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = bump; bm.inputs['Distance'].default_value = .01
    bw2 = N.new('ShaderNodeRGBToBW'); L.new(t.outputs[0], bw2.inputs[0])
    L.new(math_('ADD', bw2.outputs[0], math_('MULTIPLY', noise(60, 3), .12)), bm.inputs['Height']); L.new(bm.outputs[0], b.inputs['Normal'])
    return m

def paint(name, col, wear=.5, emit=0):
    """Stencil paint: the letters chip and fade, so the plate shows through."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = .8
    geo = N.new('ShaderNodeNewGeometry')
    ns = []
    for sc, lo, hi in ((7, .68 - .12 * wear, .60 - .12 * wear), (45, .74 - .16 * wear, .64 - .12 * wear)):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = 10; n.inputs['Roughness'].default_value = .7
        L.new(geo.outputs['Position'], n.inputs['Vector'])
        r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = lo; r.inputs[2].default_value = hi; L.new(n.outputs[0], r.inputs[0]); ns.append(r.outputs[0])
    x = N.new('ShaderNodeMath'); x.operation = 'MULTIPLY'; L.new(ns[0], x.inputs[0]); L.new(ns[1], x.inputs[1])
    L.new(x.outputs[0], b.inputs['Alpha'])
    return m

def emis(name, col, power):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*[c * .25 for c in col], 1); b.inputs['Roughness'].default_value = .25
    b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = power
    m['power'] = power
    return m

STEEL = mat('steel', tint=(1.5, 1.6, 1.45), wear=.5, rust=.35)
RIB = mat('rib', tint=(1.05, 1.15, 1.1), wear=.7, rust=.6)
DARK = mat('dark', base=(.05, .052, .048), wear=.7, rust=.15, rough=.45)
BEZEL = mat('bezel', base=(.16, .165, .14), wear=.75, rust=.2, rough=.5, scale=1.5)
DESK = mat('desk', base=(.13, .16, .125), wear=.8, rust=.2, rough=.42, scale=1.3)
WALL = mat('wall', tex='concrete', tint=(1.5, 1.5, 1.45), scale=.4, wear=.3, rust=.2, rough=.8, bump=.6)
FLOOR = mat('floor', tex='concrete', tint=(.8, .8, .8), scale=.5, wear=.2, rust=.3, rough=.4, bump=.4)
YEL = mat('yellow', base=(.62, .36, .03), wear=.8, rust=.45, rough=.55)
HAZ = YEL.copy(); HAZ.name = 'hazard'
_n, _l = HAZ.node_tree.nodes, HAZ.node_tree.links; _b = _n['Principled BSDF']; _old = _b.inputs['Base Color'].links[0].from_socket
_c = _n.new('ShaderNodeTexCoord'); _s = _n.new('ShaderNodeSeparateXYZ'); _l.new(_c.outputs['Object'], _s.inputs[0])
_a = _n.new('ShaderNodeMath'); _a.operation = 'ADD'; _l.new(_s.outputs[0], _a.inputs[0]); _l.new(_s.outputs[1], _a.inputs[1])
_p = _n.new('ShaderNodeMath'); _p.operation = 'PINGPONG'; _l.new(_a.outputs[0], _p.inputs[0]); _p.inputs[1].default_value = .042
_g = _n.new('ShaderNodeMath'); _g.operation = 'GREATER_THAN'; _l.new(_p.outputs[0], _g.inputs[0]); _g.inputs[1].default_value = .021
_m = _n.new('ShaderNodeMix'); _m.data_type = 'RGBA'; _l.new(_g.outputs[0], _m.inputs[0]); _l.new(_old, _m.inputs[6]); _m.inputs[7].default_value = (.02, .018, .015, 1); _l.new(_m.outputs[2], _b.inputs['Base Color'])
CREAM = mat('cream', base=(.55, .5, .36), wear=.8, rust=.55, rough=.6)
CHROME = mat('chrome', base=(.5, .5, .48), wear=.3, rust=.1, rough=.3, metallic=.9)
BAKE = mat('bakelite', base=(.018, .017, .016), wear=.25, rust=0, rough=.3)
IVORY = mat('ivory', base=(.62, .56, .42), wear=.2, rust=.05, rough=.45)
RED = emis('redbtn', (1, .035, .01), 0)
BLACKP = paint('blackpaint', (.012, .011, .01), .55)
BLACKC = paint('blackclean', (.012, .011, .01), -.3)
WHITEP = paint('whitepaint', (.8, .76, .64), -.2)
REDP = paint('redpaint', (.45, .02, .012), .3)
GLASS = bpy.data.materials.new('crt'); GLASS.use_nodes = True
g = GLASS.node_tree.nodes['Principled BSDF']; g.inputs['Base Color'].default_value = (.006, .009, .008, 1); g.inputs['Roughness'].default_value = .12
SCREEN_EMIT = g.inputs['Emission Strength']; g.inputs['Emission Color'].default_value = (.45, 1, .72, 1); SCREEN_EMIT.default_value = 0
PAPER = mat('paper', base=(.7, .62, .4), wear=0, rust=0, rough=.9, bump=.05)
AMBER = emis('amber', (1, .42, .06), 7); GREEN = emis('green', (.15, 1, .35), 4); REDL = emis('redlamp', (1, .05, .02), 6); OFFL = emis('offlamp', (.4, .3, .2), 0)
TUBE = emis('tube', (.72, 1, .86), 16)
BEACON = emis('beacon', (1, .03, .01), 1.5)

# ---------- shapes ----------
def link(o, m, parent=None):
    S.collection.objects.link(o)
    if m: o.data.materials.append(m)
    if parent: o.parent = parent
    return o

def box(size, loc, m, rot=(0, 0, 0), bev=.012, parent=None, taper=None):
    x, y, z = [s / 2 for s in size]
    v = [(sx * x, sy * y, sz * z) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    if taper: v = [(a * (taper if c > 0 else 1), b, c) for a, b, c in v]
    me = bpy.data.meshes.new('b'); me.from_pydata(v, [], [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)])
    o = bpy.data.objects.new('b', me); o.location = loc; o.rotation_euler = rot
    if bev:
        md = o.modifiers.new('v', 'BEVEL'); md.width = min(bev, min(size) * .45); md.segments = 2
    return link(o, m, parent)

def lathe(profile, loc, m, rot=(0, 0, 0), parent=None, seg=40, smooth=True):
    """profile: (radius, height) pairs, spun around the local z axis."""
    v, f = [], []; n = len(profile)
    for i in range(seg):
        a = i / seg * math.tau
        v += [(r * math.cos(a), r * math.sin(a), h) for r, h in profile]
    for i in range(seg):
        for j in range(n - 1):
            a, b = i * n + j, ((i + 1) % seg) * n + j
            f.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f)
    if smooth:
        me.shade_auto_smooth(angle=math.radians(35)) if hasattr(me, 'shade_auto_smooth') else me.shade_smooth()
    o = bpy.data.objects.new('l', me); o.location = loc; o.rotation_euler = rot
    return link(o, m, parent)

def cyl(r, h, loc, m, rot=(0, 0, 0), parent=None, seg=28):
    c = min(r, h) * .12
    return lathe([(0, 0), (r, 0), (r, h - c), (r - c, h), (0, h)], loc, m, rot, parent, seg, smooth=False)

FONT = {n: bpy.data.fonts.load('C:/Windows/Fonts/' + f) for n, f in (('stencil', 'STENCIL.TTF'), ('din', 'bahnschrift.ttf'), ('mono', 'consolab.ttf'), ('hand', 'comicbd.ttf' if not os.path.exists('C:/Windows/Fonts/segoeprb.ttf') else 'segoeprb.ttf'))}
def text(s, size, loc, m, rot=(math.pi / 2, 0, 0), font='din', parent=None, align='CENTER', sx=1):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.font = FONT[font]; c.align_x = align; c.align_y = 'CENTER'
    o = bpy.data.objects.new('t', c); o.location = loc; o.rotation_euler = rot; o.scale = (sx, 1, 1)
    return link(o, m, parent)

def empty(loc, rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new('e', None); o.location = loc; o.rotation_euler = rot
    S.collection.objects.link(o)
    if parent: o.parent = parent
    return o

SPOTS = {}   # name -> (object, local corner list) for room.json
def spot(name, o, w, h, off=(0, 0, 0), plane='xz'):
    c = [(-w / 2, h / 2), (w / 2, h / 2), (w / 2, -h / 2), (-w / 2, -h / 2)]
    SPOTS[name] = (o, [Vector((a, 0, b) if plane == 'xz' else (a, b, 0)) + Vector(off) for a, b in c])

# ---------- monitors ----------
def monitor(name, w, h, loc, yaw, label):
    """A heavy CRT. Local frame: x right, z up, the screen faces -y."""
    e = empty(loc, (math.radians(-6), 0, yaw))
    b, d = .085, .5
    for sx in (-1, 1):
        box((b, .16, h + 2 * b), (sx * (w / 2 + b / 2), .04, 0), BEZEL, parent=e, bev=.018)
        box((w + 2 * b, .16, b), (0, .04, sx * (h / 2 + b / 2)), BEZEL, parent=e, bev=.018)
        box((.022, .05, h + .03), (sx * (w / 2 + .004), -.012, 0), BAKE, parent=e, bev=.008)
        box((w + .03, .05, .022), (0, -.012, sx * (h / 2 + .004)), BAKE, parent=e, bev=.008)
        for sz in (-1, 1):
            cyl(.013, .012, (sx * (w / 2 + b * .55), -.038, sz * (h / 2 + b * .55)), CHROME, (math.pi / 2, 0, random.random()), e, 12)
    box((w + .1, d, h + .1), (0, d / 2 + .1, 0), DARK, parent=e, bev=.04)
    for i in range(9): box((w * .7, .012, .012), (0, .3 + i * .03, h / 2 + .055), BAKE, parent=e, bev=0)
    # curved glass
    n = 16; v, f = [], []
    for j in range(n + 1):
        for i in range(n + 1):
            u, k = i / n * 2 - 1, j / n * 2 - 1
            v.append((u * w / 2, .012 - .024 * (1 - .5 * u * u - .5 * k * k), k * h / 2))
    for j in range(n):
        for i in range(n): a = j * (n + 1) + i; f.append((a, a + 1, a + n + 2, a + n + 1))
    me = bpy.data.meshes.new('glass'); me.from_pydata(v, [], f); me.shade_smooth()
    link(bpy.data.objects.new('glass', me), GLASS, e)
    box((w * .42, .012, .05), (0, -.046, h / 2 + b * .5), CREAM, parent=e, bev=.004)
    text(label, .04, (0, -.054, h / 2 + b * .5), BLACKC, font='stencil', parent=e)
    # knobs and a power lamp under the glass
    for i in range(4):
        cyl(.017, .03, (w / 2 - .06 - i * .06, -.036, -h / 2 - b * .5), BAKE, (math.pi / 2, 0, 0), e, 18)
        box((.004, .004, .014), (w / 2 - .06 - i * .06, -.068, -h / 2 - b * .5 + .006), WHITEP, parent=e, bev=0)
    cyl(.011, .02, (-w / 2 + .05, -.036, -h / 2 - b * .5), AMBER, (math.pi / 2, 0, 0), e, 14)
    spot(name, e, w, h)
    return e

MZ = 1.47
monitor('map', 1.34, .84, (-1.27, .16, MZ), math.radians(17), 'WORLD TARGET BOARD')
monitor('missile', .74, .84, (0, .36, MZ), 0, 'MISSILE SELECT')
monitor('cam', 1.34, .84, (1.27, .16, MZ), math.radians(-17), 'MISSILE CAMERA')

# ---------- desk ----------
TILT = math.radians(24)
desk = empty((0, -.42, .70), (TILT, 0, 0))            # local xy is the desk top, +y away from us
box((4.6, .86, .06), (0, 0, -.03), DESK, parent=desk, bev=.02)
box((4.6, .06, .9), (0, -.84, .08), DESK, bev=.02)
box((4.8, .34, .5), (0, .1, .7), DARK, bev=.03)
for x in (-1.56, 1.56): box((.012, .84, .004), (x, 0, .001), BAKE, parent=desk, bev=0)

def panel(x, y, w, h, title=None):
    box((w, h, .014), (x, y, .007), DARK, parent=desk, bev=.006)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl(.007, .006, (x + sx * (w / 2 - .016), y + sy * (h / 2 - .016), .013), CHROME, parent=desk, seg=10)
    if title:
        text(title, .026, (x, y + h / 2 - .024, .0155), WHITEP, (0, 0, 0), parent=desk)

def arc(cx, r, w, a0, a1, n=16):
    """A bent bar: part of a ring, r wide outside, w thick."""
    p = [(math.radians(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
    return [(cx + math.cos(a) * r, math.sin(a) * r) for a in p] + [(cx + math.cos(a) * (r - w), math.sin(a) * (r - w)) for a in reversed(p)]

def rounded(pts, k=.22, n=6):
    """The same outline with soft corners."""
    out = []
    for i, b in enumerate(pts):
        a, c = pts[i - 1], pts[(i + 1) % len(pts)]; p = [b[j] + (a[j] - b[j]) * k for j in (0, 1)]; q = [b[j] + (c[j] - b[j]) * k for j in (0, 1)]
        for t in (m / n for m in range(n + 1)): out.append(tuple((1 - t) ** 2 * p[j] + 2 * t * (1 - t) * b[j] + t * t * q[j] for j in (0, 1)))
    return out

# signs printed on the keys: easier to see than letters
SIGN = {
    '<': [rounded([(-.036, 0), (.024, .038), (.024, -.038)])],
    '>': [rounded([(.036, 0), (-.024, -.038), (-.024, .038)])],
    'SND': [[(-.044, -.014), (-.026, -.014), (-.004, -.034), (-.004, .034), (-.026, .014), (-.044, .014)], arc(-.004, .024, .008, -48, 48), arc(-.004, .042, .008, -48, 48)],
    'FULL': [[(sx * .044, sy * .034), (sx * .044, sy * .012), (sx * .035, sy * .012), (sx * .035, sy * .025), (sx * .02, sy * .025), (sx * .02, sy * .034)] for sx in (-1, 1) for sy in (-1, 1)],
}

def key(name, x, y, label, w=.12, h=.1):
    """A square lit push button, big enough to be a click target."""
    box((w + .024, h + .024, .02), (x, y, .018), BAKE, parent=desk, bev=.005)
    box((w, h, .034), (x, y, .034), IVORY, parent=desk, bev=.01)
    v = []; f = []
    for q in SIGN[label]: f.append(range(len(v), len(v) + len(q))); v += [(px, py, 0) for px, py in q]
    me = bpy.data.meshes.new('sign'); me.from_pydata(v, [], f); o = bpy.data.objects.new('sign', me); o.location = (x, y, .0525); link(o, BLACKC, desk)
    spot(name, desk, w + .03, h + .03, (x, y, .05), 'xy')

def toggle(x, y, up):
    cyl(.014, .008, (x, y, .014), CHROME, parent=desk, seg=6)
    lathe([(.0045, 0), (.006, .034), (.008, .04), (.005, .046), (0, .047)], (x, y, .02), CHROME, (math.radians(-24 if up else 24), 0, 0), desk, 12)

def lamp(x, y, m, r=.012):
    lathe([(r * 1.35, 0), (r * 1.35, .008), (r, .009), (r * .9, .018), (r * .5, .025), (0, .027)], (x, y, .014), m, parent=desk, seg=16)

def gauge(x, y, r, label, val):
    lathe([(r * 1.16, 0), (r * 1.16, .02), (r * 1.05, .03), (r, .03), (r, .016)], (x, y, .012), CHROME, parent=desk)
    cyl(r, .004, (x, y, .02), IVORY, parent=desk, seg=40)
    for i in range(21):
        a = math.radians(220 - i * 13); big = i % 5 == 0; l = r * (.2 if big else .11)
        box((l, r * (.045 if big else .022), .0006), (x + math.cos(a) * (r * .9 - l / 2), y + math.sin(a) * (r * .9 - l / 2), .0245), BLACKC if i < 16 else REDP, (0, 0, a), bev=0, parent=desk)
    a = math.radians(220 - val * 260)
    box((r * .85, r * .05, .002), (x + math.cos(a) * r * .3, y + math.sin(a) * r * .3, .027), REDP, (0, 0, a), bev=0, parent=desk)
    cyl(r * .11, .008, (x, y, .025), BAKE, parent=desk, seg=16)
    text(label, r * .26, (x, y - r * .5, .0247), BLACKC, (0, 0, 0), parent=desk)

# centre: launch panel
panel(0, 0, .8, .74)
stripes = box((.36, .36, .008), (0, -.07, .016), HAZ, parent=desk, bev=.004)
lathe([(.128, 0), (.128, .02), (.118, .032), (.104, .034), (.1, .02)], (0, -.07, .02), CHROME, parent=desk, seg=56)
lathe([(.098, 0), (.098, .048), (.09, .062), (.07, .07), (0, .073)], (0, -.07, .024), RED, parent=desk, seg=56)
spot('launch', desk, .27, .27, (0, -.07, .06), 'xy')
text('LAUNCH', .072, (0, .165, .0155), REDP, (0, 0, 0), font='stencil', parent=desk)
key('prev', -.29, .25, '<', .13, .11); key('next', .29, .25, '>', .13, .11)
text('SELECT MISSILE', .042, (0, .26, .0155), WHITEP, (0, 0, 0), parent=desk)
gauge(-.29, .05, .066, 'FUEL', .86); gauge(.29, .05, .066, 'PRESS', .6)
for i in range(3):
    lamp(-.35 + i * .06, -.09, [GREEN, GREEN, AMBER][i]); lamp(.23 + i * .06, -.09, [GREEN, AMBER, REDL][i])
    toggle(-.35 + i * .06, -.17, i != 1); toggle(.23 + i * .06, -.17, i == 1)
# the note someone taped next to the button
note = box((.17, .115, .001), (-.275, -.285, .017), PAPER, (0, math.radians(1.5), math.radians(7)), 0, desk)
text('BAWAL\nPINDUTIN!', .04, (0, 0, .0012), BLACKC, (0, 0, 0), font='hand', parent=note)
box((.05, .022, .001), (0, .055, .0014), CREAM, (0, 0, .1), 0, note)

# left: target panel, right: camera panel
def side(sx, title, names, labels):
    cx = sx * .97                                          # right next to the launch panel
    panel(cx, 0, 1.08, .74, None)
    text(title, .046, (cx, .25, .0155), WHITEP, (0, 0, 0), parent=desk)
    key(names[0], cx - .4, .25, labels[0], .13, .11); key(names[1], cx + .4, .25, labels[1], .13, .11)
    for r in range(2):
        for i in range(13):
            lamp(cx - .45 + i * .075, .13 - r * .16, random.choice([GREEN, GREEN, OFFL, AMBER, OFFL, REDL]))
            toggle(cx - .45 + i * .075, .065 - r * .16, random.random() > .35)
    for i in range(5): gauge(cx - .4 + i * .2, -.24, .062, ['VOLT', 'AMP', 'TEMP', 'KPA', 'RPM'][i], random.uniform(.25, .8))
side(-1, 'SELECT TARGET', ('tprev', 'tnext'), ('<', '>'))
side(1, 'CAMERA', ('sound', 'full'), ('SND', 'FULL'))
# coffee mug, half in the light
lathe([(0, 0), (.04, 0), (.042, .1), (.038, .1), (.036, .012), (0, .012)], (1.72, .1, .012), CREAM, parent=desk)

# ---------- room behind ----------
Y = 4.4
box((14, .3, 5), (0, Y + .3, 2), WALL, bev=0)
box((14, 9, .1), (0, 2, -.05), FLOOR, bev=0)
box((14, 9, .1), (0, 2, 3.75), DARK, bev=0)
for s in (-1, 1): box((.3, 9, 5), (s * 5.2, 2, 2), WALL, bev=0)
# steel ribs: up the wall, then over the ceiling towards us
for x in (-4.2, -2.75, -1.45, 1.45, 2.75, 4.2):
    box((.2, .2, 3.8), (x, Y, 1.9), RIB, bev=.02)
    box((.32, .05, 3.8), (x, Y - .12, 1.9), RIB, bev=.01)
    box((.16, 6.5, .22), (x, 1.4, 3.52), RIB, bev=.02)
    box((.3, 6.5, .04), (x, 1.4, 3.40), RIB, bev=.01)
    for i in range(12): cyl(.018, .014, (x - .11 + .22 * (i % 2), Y - .145, .3 + i * .28), CHROME, (math.pi / 2, 0, 0), seg=8)
for y, z in ((1.1, 3.3), (2.7, 3.3), (4.2, 3.2)): box((10.4, .22, .26), (0, y, z), RIB, bev=.02)
for i, (z, r) in enumerate(((3.0, .06), (2.86, .035), (3.16, .045))):
    for s in (-1, 1): cyl(r, 3.4, (s * 1.6 if s > 0 else -5, Y - .22 - .03 * i, z), [RIB, YEL, DARK][i], (0, math.pi / 2, 0))
# blast door in the middle of the back wall
box((2.3, .12, 2.7), (0, Y + .1, 1.35), DARK, bev=.03)
for s in (-1, 1):
    box((1.05, .14, 2.5), (s * .54, Y - .02, 1.3), STEEL, bev=.03)
    for z in (.5, 1.3, 2.1): box((.9, .06, .1), (s * .54, Y - .12, z), RIB, bev=.015)
# the sign: the firework's name, stencilled on an old plate, hung from the beam
sign = empty((0, 1.5, 2.65), (math.radians(4), 0, 0))
box((3.0, .035, .5), (0, 0, 0), CREAM, parent=sign, bev=.008)
text('BOOMALICIOUS', .37, (0, -.0195, .012), BLACKP, font='stencil', parent=sign, sx=1.0)
for x in (-1.42, 1.42):
    for z in (-.19, .19): cyl(.02, .015, (x, -.017, z), CHROME, (math.pi / 2, 0, 0), sign, 8)
for x in (-1.2, 1.2): box((.05, .03, .62), (x, .03, .5), RIB, parent=sign, bev=.005)
# clock to New Year (live digits are drawn by the page)
clock = empty((0, 1.40, 2.24))
box((.98, .16, .27), (0, .09, 0), DARK, parent=clock, bev=.015)
box((.86, .01, .15), (0, .006, -.02), GLASS, parent=clock, bev=0)
text('TIME TO 2027', .038, (0, -.0, .093), WHITEP, parent=clock)
for x in (-.4, .4): box((.03, .03, .1), (x, .1, .17), RIB, parent=clock, bev=0)
spot('clock', clock, .86, .15, (0, 0, -.02))
# racks of old computers left and right
def rack(x, y, yaw, title):
    e = empty((x, y, 0), (0, 0, yaw))
    box((.95, .7, 2.15), (0, 0, 1.08), STEEL if random.random() > .4 else DARK, parent=e, bev=.02)
    box((.8, .02, .13), (0, -.36, 2.04), YEL, parent=e, bev=.005)
    text(title, .074, (0, -.372, 2.04), BLACKC, font='stencil', parent=e)
    z = 1.86
    while z > .3:
        k = random.choice(['lamps', 'crt', 'reel', 'vent', 'lamps'])
        h = {'lamps': .2, 'crt': .36, 'reel': .4, 'vent': .2}[k]
        box((.82, .03, h - .02), (0, -.355, z - h / 2), DARK, parent=e, bev=.006)
        if k == 'lamps':
            for i in range(14):
                for j in range(3):
                    if random.random() > .25: cyl(.0125, .02, (-.36 + i * .055, -.365, z - .05 - j * .05), random.choice([AMBER, AMBER, GREEN, OFFL, OFFL, REDL]), (math.pi / 2, 0, 0), e, 8)
        elif k == 'crt':
            for s in (-1, 1):
                box((.3, .03, .25), (s * .2, -.375, z - h / 2), BEZEL, parent=e); box((.24, .01, .19), (s * .2, -.393, z - h / 2), random.choice([SCOPE_A, SCOPE_G]), parent=e, bev=.02)
        elif k == 'reel':
            for s in (-1, 1):
                cyl(.165, .02, (s * .2, -.37, z - h / 2), CHROME, (math.pi / 2, 0, 0), e, 40); cyl(.06, .03, (s * .2, -.38, z - h / 2), BAKE, (math.pi / 2, 0, 0), e)
                for a in range(3): box((.03, .004, .08), (s * .2 + math.sin(a * 2.09 + s) * .1, -.392, z - h / 2 + math.cos(a * 2.09 + s) * .1), BAKE, (0, a * 2.09 + s, 0), .002, e)
        else:
            for i in range(6): box((.7, .015, .012), (0, -.372, z - .04 - i * .024), BAKE, parent=e, bev=0)
        z -= h
SCOPE_A = emis('scopeA', (1, .45, .08), 1.3); SCOPE_G = emis('scopeG', (.2, 1, .45), .9)
for i, t in enumerate(('GUIDANCE', 'FUSE CONTROL', 'PAPUTOK')):
    rack(-1.95 - i * 1.02, 3.55 - i * .32, math.radians(16 + i * 8), t)
    rack(1.95 + i * 1.02, 3.55 - i * .32, math.radians(-16 - i * 8), ('SILO 63', 'IGNITION', 'TELEMETRY')[i])
# lights you can see: two tube fittings and four red beacons
for x in (-2.1, 2.1):
    box((.2, 1.5, .08), (x, 2.3, 3.32), DARK, bev=.01); cyl(.022, 1.35, (x, 1.62, 3.26), TUBE, (-math.pi / 2, 0, 0))
BPOS = [(-3.4, Y - .3, 2.75), (3.4, Y - .3, 2.75), (-1.78, 1.38, 2.6), (1.78, 1.38, 2.6)]
for p in BPOS:
    box((.17, .1, .24), (p[0], p[1] + .07, p[2]), RIB, bev=.01)
    lathe([(.062, 0), (.062, .02), (.055, .05), (.03, .085), (0, .092)], (p[0], p[1] + .02, p[2]), BEACON, (math.pi / 2, 0, 0))
    for a in range(3): lathe([(.004, 0), (.004, .16)], (p[0] - .08, p[1] - .055, p[2] - .05 + a * .05), CHROME, (0, math.pi / 2, 0), seg=6)

# ---------- lights ----------
LIGHTS = {'base': [], 'alarm': [], 'glow': [], 'button': []}
def area(layer, loc, target, size, power, col, spread=180, sy=None):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = power; l.color = col; l.size = size; l.spread = math.radians(spread)
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('a', l); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; o.visible_glossy = layer != 'base' or size < .5
    S.collection.objects.link(o); LIGHTS[layer].append(o)
def point(layer, loc, power, col, r=.05):
    l = bpy.data.lights.new('p', 'POINT'); l.energy = power; l.color = col; l.shadow_soft_size = r
    o = bpy.data.objects.new('p', l); o.location = loc; o.visible_camera = False; S.collection.objects.link(o); LIGHTS[layer].append(o)
for x in (-2.1, 2.1): area('base', (x, 2.3, 3.2), (x * .9, 2.4, 0), .3, 70, (.75, 1, .86), sy=1.4)
area('base', (0, -.7, 3.0), (0, .0, .8), .5, 26, (1, .8, .54), 95)                 # lamp over the desk
area('base', (-1.9, -1.3, 2.6), (-1.3, 0, 1), .4, 12, (1, .8, .56), 110); area('base', (1.9, -1.3, 2.6), (1.3, 0, 1), .4, 12, (1, .8, .56), 110)
area('base', (0, .4, 3.1), (0, 1.5, 2.4), .2, 9, (1, .86, .64), 100)                # sign lamp
for p in BPOS: point('alarm', (p[0], p[1] - .2, p[2] + .02), 60 if p[1] > 3 else 34, (1, .035, .012), .06)
area('alarm', (0, -1.6, 3.2), (0, .2, .8), .6, 40, (1, .05, .02), 130)
point('button', (0, -.52, .93), .9, (1, .05, .015), .09)
WORLD = bpy.data.worlds.new('w'); S.world = WORLD; WORLD.use_nodes = True
BG = WORLD.node_tree.nodes['Background']; BG.inputs[0].default_value = (.35, .5, .45, 1)

# ---------- camera ----------
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(cam); S.camera = cam
cam.location = (0, -2.95, 1.86); cam.data.lens = 23.2; cam.data.sensor_width = 36
cam.rotation_euler = (Vector((0, .4, 1.36)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
S.render.resolution_x = W; S.render.resolution_y = round(W * 9 / 16); S.render.resolution_percentage = 100
bpy.context.view_layer.update()
pos = {}
for n, (o, cs) in SPOTS.items():
    pts = [world_to_camera_view(S, cam, o.matrix_world @ c) for c in cs]
    pos[n] = [[round(p.x, 5), round(1 - p.y, 5)] for p in pts]
json.dump(pos, open(os.path.join(HERE, '..', 'room.json'), 'w'))

# ---------- render ----------
S.render.engine = 'CYCLES'; C = S.cycles
try:
    P = bpy.context.preferences.addons['cycles'].preferences; P.compute_device_type = 'OPTIX'; P.get_devices()
    for d in P.devices: d.use = d.type == 'OPTIX'
    C.device = 'GPU'
except Exception as ex: print('CPU render:', ex)
C.samples = SAMPLES; C.use_denoising = True; C.max_bounces = 6; C.sample_clamp_indirect = 4; C.caustics_reflective = C.caustics_refractive = False
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
S.render.image_settings.file_format = 'PNG'
LAMPS = (AMBER, GREEN, REDL, TUBE, SCOPE_A, SCOPE_G)
def power(m, v): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = v
for layer in LAYERS:
    for k, os_ in LIGHTS.items():
        for o in os_: o.hide_render = k != layer
    for m in LAMPS: power(m, m['power'] if layer == 'base' else 0)
    power(BEACON, {'base': .4, 'alarm': 40}.get(layer, 0)); power(RED, {'base': .12, 'button': 5}.get(layer, 0))
    SCREEN_EMIT.default_value = 1.6 if layer == 'glow' else 0
    BG.inputs[1].default_value = .03 if layer == 'base' else 0
    # The page adds the light layers to the base, so they are kept in plain colour.
    S.view_settings.view_transform = 'AgX' if layer == 'base' else 'Standard'; S.view_settings.look = 'AgX - Medium High Contrast' if layer == 'base' else 'None'
    S.view_settings.exposure = .35 if layer == 'base' else 0
    S.render.filepath = os.path.join(OUT, layer + '.png'); bpy.ops.render.render(write_still=True); print('done', layer)
