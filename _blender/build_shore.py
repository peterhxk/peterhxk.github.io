"""Builds the scenery behind Peter and exports assets/models/shore.glb: rocks, a tuft of grass,
a daisy, clouds, a sailboat, a Rubik's cube in sunglasses, and the Quack My CV duck.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P _blender/build_shore.py
    node _blender/compress.mjs

The rocks are placed here. Everything else sits at the origin; assets/js/sea.js places and moves it.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt import *

SEA_LEVEL = -0.3
def ease(a, b, v):
    t = min(max((v - a) / (b - a), 0), 1)
    return t * t * (3 - 2 * t)
def ground(x, z):                                    # the same land as groundHeight in sea.js
    return ease(-0.45, -1.45, z) * (0.13 + 0.07 * math.sin(x * 1.7 + 0.5) + 0.05 * math.sin(x * 3.9)) - ease(-1.65, -2.0, z) * 0.6

# ------------------------------------------------------------------ rocks: chunky, worn stones
group("rocks")
stone = material("rock", 0xFFFFFF, 0.95)
STONES = [A(*srgb(c)) for c in (0xC4C3B4, 0xB4B8AE, 0xCDC5B2)]
MOSS, MOSS2 = A(*srgb(0x86A96F)), A(*srgb(0x9DBB7C))
SPOTS = [  # x, z, width, height
    (-2.7, -1.75, .6, .42), (-1.95, -1.7, .52, .66), (-1.3, -1.8, .62, .84), (-.6, -1.9, .5, .6), (.1, -1.95, .58, .55),
    (.8, -1.85, .55, .62), (1.45, -1.75, .62, .8), (2.15, -1.7, .5, .56), (2.8, -1.8, .55, .4),
    (-3.45, -1.75, .6, .6), (-4.2, -1.8, .55, .42), (-4.9, -1.75, .6, .66), (-5.6, -1.8, .55, .45),
    (3.55, -1.75, .6, .66), (4.3, -1.8, .55, .45), (5.0, -1.75, .6, .58), (5.7, -1.8, .55, .4),
    (-1.62, -1.38, .27, .56), (-2.35, -1.36, .24, .5), (1.12, -1.4, .26, .54), (1.95, -1.34, .3, .58), (-.72, -1.45, .24, .52),
    (-3.2, -1.36, .28, .54), (3.0, -1.38, .26, .52), (4.1, -1.36, .28, .55), (-4.6, -1.36, .27, .53),
    (-1.28, -.86, .12, .38), (-1.46, -.78, .07, .35), (1.5, -.8, .13, .39), (1.3, -.72, .06, .345), (2.5, -.5, .11, .37), (-2.6, -.45, .12, .38),
    (-1.05, -1.2, .09, .46), (-.92, -1.12, .055, .43), (.86, -1.22, .08, .45), (1.72, -1.02, .07, .42), (-2.02, -1.05, .09, .43), (2.3, -1.05, .06, .42)]
SEAT = None
rocks = []
for i, (x, z, w, h) in enumerate(SPOTS):
    big, small = w > 0.4, w < 0.2
    base = max(SEA_LEVEL, ground(x, z) - 0.16) if small else SEA_LEVEL
    top = SEA_LEVEL + h
    size = A(w, top - base, w * 0.82)
    f = Field((-1.35, -0.5, -1.35), (1.35, 1.35, 1.35), 0.055 if big else 0.08)
    turn, tilt = random.uniform(0, 6.28), random.uniform(-0.12, 0.12)
    Q = f.P
    d = np.linalg.norm(Q * A(1, 1, 1), axis=-1) - 1.03
    for k in range(9 if big else 6):                 # a few broad, softened facets
        a, e = random.uniform(0, 6.28), random.uniform(-0.1, 1.0)
        n = A(math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))
        d = -smin(-d, -(Q @ n - random.uniform(0.74, 0.9)), 0.16)
    if i == 2:                                       # a level seat for the cube
        d = -smin(-d, -(Q[..., 1] - 0.80), 0.08)
    f.D = d + 0.022 * np.sin(Q[..., 0] * 5 + turn) * np.sin(Q[..., 1] * 4.3 + turn * 2) * np.sin(Q[..., 2] * 4.7)
    if big:                                          # one weathered crack
        a = random.uniform(0.6, 2.4)
        f.crease([A(math.cos(a) * .55, .85, math.sin(a) * .35), A(math.cos(a) * .8, .5, math.sin(a) * .75), A(math.cos(a + .25) * .92, .05, math.sin(a + .25) * .92)], 0.05, 0.06)
    f.D = np.maximum(f.D, -0.4 - Q[..., 1])
    ob = f.build(f"rock{i}", "rocks", stone, 850 if big else 380 if not small else 170)
    ts = 0 if i == 2 else turn
    for v in ob.data.vertices:
        p = A(v.co.x, v.co.z, -v.co.y)
        c, s_ = math.cos(ts), math.sin(ts)
        p = A(p[0] * c + p[2] * s_, p[1] + (0 if i == 2 else tilt * p[0]), -p[0] * s_ + p[2] * c) * size + A(x, base, z)
        v.co = to_blender(p)
    rocks.append(ob)
meshes.clear()
bpy.ops.object.select_all(action="DESELECT")
for ob in rocks: ob.select_set(True)
bpy.context.view_layer.objects.active = rocks[0]
bpy.ops.object.join()
rocks = rocks[0]; rocks.name = rocks.data.name = "rockMesh"; rocks["ao"] = 1.15
bpy.context.view_layer.update()
def rock_tint(p, n):
    x, y, z = p
    i = min(range(len(SPOTS)), key=lambda k: ((x - SPOTS[k][0]) ** 2 + (z - SPOTS[k][1]) ** 2) / SPOTS[k][2] ** 2)
    c = STONES[i % 3] * (0.95 + 0.07 * math.sin(x * 9 + y * 5) * math.sin(z * 8 + y * 7))
    low = 1 - ease(-0.01, 0.13, y - ground(x, max(z, -1.5)) + 0.05 * math.sin(x * 11 + z * 7))
    patch = math.sin(x * 4.3 + 1) * math.sin(z * 6.1 + x * 2.2) + 0.35 * math.sin(x * 13 + z * 9)
    cap = ease(0.72, 0.95, n[1]) * ease(0.05, 0.4, patch) * (SPOTS[i][2] > 0.2) * (i != 2)
    m = max(low, cap * 0.85)
    return np.minimum(c * (1 - m) + (MOSS + (MOSS2 - MOSS) * ease(0.3, 1, n[1])) * m, 1)
meshes.append((rocks, rock_tint))
# land, only so it shades the feet of the rocks
xs, zs = np.linspace(-7, 7, 90), np.linspace(-2.6, 1, 40)
land = mesh("land", "rocks", stone, *grid_mesh([[A(x, ground(x, z), z) for x in xs] for z in zs]))
meshes.pop()

# ------------------------------------------------------------------ grass and daisies; far apart so they don't shade each other
group("tuft", (0, 0, 20))
V, F = [], []
O = A(0, 0, 20)
for k in range(8):
    a = k * 2.4; lean = 0.018 + 0.052 * ((k * 0.37) % 1); height = 0.105 + 0.075 * ((k * 0.61) % 1)
    d = A(math.cos(a), 0, math.sin(a) * 0.8)
    v, f = tube(spline([O + d * 0.012 - A(0, .02, 0), O + d * (0.012 + lean * .4) + A(0, height * .6, 0), O + d * (0.012 + lean * 1.5) + A(0, height, 0)], 5),
                lambda t: 0.0135 * (1 - t) ** 0.6 + 0.0035, 6, flat=0.6)
    F += [tuple(i + len(V) for i in q) for q in f]; V += v
g0, g1 = A(*srgb(0x6E9A62)), A(*srgb(0xA6CB83))
fix_normals(mesh("tuftMesh", "tuft", material("grass", 0xFFFFFF, 0.9), V, F, ao=0.3, tint=lambda p, n: g0 + (g1 - g0) * ease(0, 0.15, p[1])))

group("daisy", (0, 0, 24)); O = A(0, 0, 24)
V, F = [], []
def put(vf):
    F.extend(tuple(i + len(V) for i in q) for q in vf[1]); V.extend(vf[0])
put(tube(spline([O, O + A(.008, .06, .004), O + A(0, .125, .012)], 4), 0.0055, 6))
face_n = A(0, 0.72, 0.69); u = A(1, 0, 0); w = np.cross(face_n, u); C = O + A(0, .13, .014)
stem_n = len(V)
for k in range(7):
    a = k * 2 * math.pi / 7; r = u * math.cos(a) + w * math.sin(a)
    put(tube([C + r * t + face_n * 0.006 * math.sin(t * 50) for t in np.linspace(0.006, 0.043, 5)], lambda t: 0.0045 + 0.0105 * math.sin(math.pi * min(1, t * .8 + .12)), 6, flat=0.8))
put(sphere_cap(C + face_n * 0.002, 0.0165, face_n, 1.7, 4, 10))
def daisy_tint(p, n):
    if np.linalg.norm(p - C - face_n * 0.002) < 0.0175 and (p - C) @ face_n > -0.002: return A(*srgb(0xF6BE3B))
    return A(*srgb(0x7BA469)) if p[1] < 0.112 else A(1, 0.985, 0.95)
fix_normals(mesh("daisyMesh", "daisy", material("daisy", 0xFFFFFF, 0.8), V, F, ao=0.2, tint=daisy_tint))

# ------------------------------------------------------------------ clouds
puffs = [
    [(-1.25, .1, 0, .42), (-.7, .32, .05, .6), (.05, .55, 0, .82), (.75, .3, .08, .62), (1.3, .08, 0, .4), (.3, .15, .3, .6), (-.4, .1, .3, .55)],
    [(-.9, .1, 0, .42), (-.3, .42, 0, .66), (.4, .26, .06, .56), (.95, .06, 0, .36), (.05, .08, .28, .5)],
    [(-1.6, .05, 0, .36), (-1.0, .24, 0, .52), (-.3, .34, .05, .6), (.35, .56, 0, .74), (1.05, .28, .05, .56), (1.6, .06, 0, .36), (.1, .08, .3, .55)]]
white = material("cloud", 0xFFFFFF, 1.0)
for i, balls in enumerate(puffs):
    O = A(0, 0, 40 + 8 * i)
    group(f"cloud{i}", O)
    f = Field(O + A(-2.2, -.7, -1.1), O + A(2.2, 1.6, 1.2), 0.055)
    for x, y, z, r in balls: f.add(np.linalg.norm(f.P - O - A(x, y, z), axis=-1) - r, 0.12)
    f.cut(f.P[..., 1] + 0.16, 0.22)                # flat, soft underside
    f.build(f"cloudMesh{i}", f"cloud{i}", white, 2200, ao=0.5,
            tint=lambda p, n: A(.86, .93, .95) + (A(1, .995, .97) - A(.86, .93, .95)) * ease(-0.15, 0.55, p[1]))

# ------------------------------------------------------------------ sailboat
O = A(0, 0, 70); group("boat", O)
rows = []
for t in np.linspace(0, 1, 15):                       # stern to bow
    half = 0.17 * (0.72 + 0.28 * math.sin(math.pi * min(1, t * 1.5))) * (1 - t ** 3.2) + 0.003
    keel, deck, x = -0.13 + 0.10 * t ** 3, 0.10 + 0.07 * (2 * t - 0.8) ** 2, -0.5 + 1.08 * t
    rows.append([O + A(x + (0.05 * t * math.cos(a)), keel + (deck - keel) * (1 - math.sin(a) ** 0.8), half * -math.cos(a)) for a in np.linspace(0, math.pi, 13)])
V, F = grid_mesh(rows)
n = 13
F += [tuple(i * n for i in range(15)) + tuple(i * n + n - 1 for i in reversed(range(15))), tuple(range(n))]
fix_normals(mesh("hull", "boat", material("boat.hull", 0xFFFFFF, 0.6), V, F, ao=0.3, tint=lambda p, m: A(*srgb(0xD9574A)) if p[1] < 0.075 else A(*srgb(0xFBF3E2))))
wood = material("boat.wood", 0xA9764A, 0.7)
fix_normals(mesh("mast", "boat", wood, *tube([O + A(0.06, 0.05, 0), O + A(0.06, 1.42, 0)], 0.014, 8), ao=0))
fix_normals(mesh("boom", "boat", wood, *tube([O + A(0.06, 0.25, 0), O + A(-0.47, 0.25, 0.03)], 0.011, 8), ao=0))
canvas = material("boat.sail", 0xFFFDF6, 0.85, double=True)
def sail(name, foot, tack, head, belly):
    rows = []
    for v in np.linspace(0, 0.985, 11):
        a, b = tack + (head - tack) * v, foot + (head - foot) * v
        rows.append([a + (b - a) * q + A(0, 0, belly * math.sin(math.pi * q) * math.sin(math.pi * (0.15 + 0.8 * v)) * (1 - v * .5)) - A(0, .03 * math.sin(math.pi * q) * (1 - v), 0) for q in np.linspace(0, 1, 9)])
    mesh(name, "boat", canvas, *grid_mesh(rows), ao=0)
sail("main", O + A(-0.45, .29, .03), O + A(0.04, .29, 0), O + A(0.04, 1.36, 0), 0.10)
sail("jib", O + A(0.54, .20, 0), O + A(0.10, .27, .02), O + A(0.08, 1.2, 0), 0.08)
mesh("flag", "boat", material("boat.flag", 0xF5B335, 0.7, double=True), *grid_mesh([[O + A(0.06 - .17 * t, 1.40 - y * (1 - t * .9) - .0, .012 * math.sin(t * 6)) for t in np.linspace(0, 1, 7)] for y in (0, .1)]), ao=0)

# ------------------------------------------------------------------ Rubik's cube in sunglasses, one unit wide, standing on the origin
O = A(0, 0.5, 80); group("cube", A(0, 0, 80))
def rounded(c, half, r, axes=(A(1, 0, 0), A(0, 1, 0), A(0, 0, 1)), n=5):
    """A box with rounded edges: a sphere's grid pushed out to the corners."""
    V, F = [], []
    for ax in range(3):
        for sg in (-1, 1):
            t = np.linspace(-1, 1, 2 * n + 2)
            def pt(a, b):
                q = np.zeros(3); q[ax] = sg; q[(ax + 1) % 3] = a; q[(ax + 2) % 3] = b
                core = np.sign(q) * (A(*half) - r)
                for m in range(3):
                    if abs(q[m]) < 1: core[m] = math.copysign(half[m] - r, q[m])
                d = q / np.linalg.norm(q)
                l = core + d * r
                return A(*c) + sum(axes[m] * l[m] for m in range(3))
            rows = [[pt(a, b) for b in t] for a in t]
            v, f = grid_mesh(rows); F += [tuple(i + len(V) for i in q) for q in f]; V += v
    return V, F
def join(parts):
    V, F = [], []
    for v, f in parts: F += [tuple(i + len(V) for i in q) for q in f]; V += v
    return V, F
def weld(ob, sharp=False):
    bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new("w", "WELD"); m.merge_threshold = 1e-4
    bpy.ops.object.modifier_apply(modifier="w")
    return fix_normals(ob)
weld(mesh("body", "cube", material("cube.body", 0x1E1C1C, 0.45), *rounded(O, (.5, .5, .5), .07), ao=0.2))
Y, OR, B, G_, W_, R_ = 0xFFD000, 0xFF8208, 0x149BF0, 0x1E9B43, 0xF4F4F2, 0xE0361F
X_, Y_, Z_ = A(1, 0, 0), A(0, 1, 0), A(0, 0, 1)
FACES = [  # rows from the top, as on the icon: front, right, top, then plain left and back
    (Z_, X_, Y_, [OR, OR, W_, OR, OR, OR, Y, OR, OR]), (X_, -Z_, Y_, [B, B, Y, R_, B, B, Y, B, B]),
    (Y_, X_, -Z_, [Y, G_, Y, Y, Y, OR, Y, OR, Y]), (-X_, Z_, Y_, [G_, G_, OR, G_, G_, G_, W_, G_, G_]), (-Z_, -X_, Y_, [R_, R_, B, R_, R_, W_, R_, R_, R_])]
by = {}
for nrm, right, up, cols in FACES:
    for k, col in enumerate(cols):
        by.setdefault(col, []).append(rounded(O + nrm * 0.5 + right * (k % 3 - 1) * 0.304 + up * (1 - k // 3) * 0.304, (.138, .138, .02), .018, (right, up, nrm), 1))
for col, parts in by.items():
    weld(mesh("sticker%06x" % col, "cube", material("cube.%06x" % col, col, 0.4), *join(parts), ao=0.2))
black, lens = material("cube.frame", 0x111112, 0.3), material("cube.lens", 0x3A2A14, 0.08)
parts, glass = [], []
for s in (-1, 1):
    c = O + A(s * 0.225, 0.13, 0.565)
    ring = [c + A(.175 * np.sign(math.cos(a)) * abs(math.cos(a)) ** .5 + 0.0, (.125 * np.sign(math.sin(a)) * abs(math.sin(a)) ** .5), 0) for a in np.linspace(0, 2 * math.pi, 32, endpoint=False)]
    parts.append(tube(ring, 0.026, 8, closed=True))
    parts.append(tube([c + A(s * .175, .08, 0), O + A(s * .535, .215, .55), O + A(s * .545, .215, .40), O + A(s * .545, .19, -.12)], 0.024, 8))
    glass.append(rounded(c, (.17, .12, .012), .012, n=2))
parts.append(tube(spline([O + A(-.06, .17, .57), O + A(0, .19, .58), O + A(.06, .17, .57)], 6), 0.024, 8))
fix_normals(mesh("frame", "cube", black, *join(parts), ao=0))
weld(mesh("lenses", "cube", lens, *join(glass), ao=0))
fix_normals(mesh("shine", "cube", material("cube.shine", 0x9A8466, 0.3), *join([rounded(O + A(s * .225 - .06 + dx, .15, .579), (wd, .055, .003), .003, (A(1, 0, 0), A(.35, .94, 0), Z_), 1) for s in (-1, 1) for dx, wd in ((0, .017), (.05, .008))]), ao=0))
fix_normals(mesh("smirk", "cube", black, *tube(spline([O + A(-.13, -.20, .525), O + A(-.02, -.235, .527), O + A(.10, -.215, .527), O + A(.165, -.15, .525)], 14), lambda t: 0.008 + 0.009 * math.sin(math.pi * t), 8), ao=0))

# ------------------------------------------------------------------ the Quack My CV rubber duck, about one unit long, facing -x, floating at the origin
O = A(0, 0, 90); group("duck", O)
HEAD, R = O + A(-.15, .57, 0), 0.296
f = Field(O + A(-.62, -.24, -.48), O + A(.62, .95, .48), 0.018)
f.ellipsoid(O + A(-.02, .12, 0), (.44, .27, .33))
f.chain([O + A(.18, .16, 0), O + A(.34, .30, 0), O + A(.43, .47, 0)], [.22, .13, .035], 0.16, 0.05)   # upturned tail
f.add(np.linalg.norm(f.P - HEAD, axis=-1) - R, 0.07)
for s in (-1, 1):
    f.chain([O + A(-.06, .17, s * .29), O + A(.12, .16, s * .30), O + A(.27, .24, s * .25)], [.10, .10, .04], 0.03, 0.04)   # wings
    f.crease([O + A(.02, .10, s * .40), O + A(.13, .09, s * .40), O + A(.23, .17, s * .34)], 0.022, 0.018)
YELLOW, SHADE = A(*srgb(0xFFD02E)), A(*srgb(0xF5B014))
f.build("duckBody", "duck", material("duck.body", 0xFFFFFF, 0.38), 3400, ao=0.45,
        tint=lambda p, n: SHADE + (YELLOW - SHADE) * ease(-0.75, 0.05, n[1]))
f = Field(O + A(-.74, .38, -.24), O + A(-.30, .68, .24), 0.012)
f.ellipsoid(O + A(-.47, .545, 0), (.19, .055, .15))
f.build("beak", "duck", material("duck.beak", 0xFF7B3D, 0.4), 460, ao=0.2)
f = Field(O + A(-.70, .36, -.2), O + A(-.30, .60, .2), 0.012)
f.ellipsoid(O + A(-.43, .485, 0), (.13, .045, .105))
f.build("beakLow", "duck", material("duck.beakLow", 0xD9531E, 0.5), 260, ao=0.2)
def on_head(x, y, s):                                # a direction out of the head
    return A(x, y, s * math.sqrt(1 - x * x - y * y))
def dot(d, w, h, lift):                              # a flattened bead lying on the head
    u = np.cross(A(0, 1, 0), d); u /= np.linalg.norm(u); v = np.cross(d, u)
    V, F = sphere_cap((0, 0, 0), 1, (0, 0, 1), math.pi / 2, 6, 20)
    return [HEAD + d * (R - .012 + q[2] * lift) + u * q[0] * w + v * q[1] * h for q in V], F
fix_normals(mesh("duckEyes", "duck", material("duck.eye", 0x14284B, 0.2), *join([dot(on_head(-.74, .22, s), .042, .056, .03) for s in (-1, 1)]), ao=0))
fix_normals(mesh("glints", "duck", material("duck.glint", 0xFFFFFF, 0.3), *join([dot(on_head(-.76, .29, s), .015, .015, .046) for s in (-1, 1)]), ao=0))
fix_normals(mesh("blush", "duck", material("duck.blush", 0xFF9E6B, 0.6), *join([dot(on_head(-.52, -.22, s), .055, .055, .018) for s in (-1, 1)]), ao=0))
# Graduation cap, with the tassel on the viewer's side
ring = lambda r, y: [HEAD + A(r * math.cos(a), y, r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 32, endpoint=False)]
V, F = grid_mesh([ring(.262, .125), ring(.268, .135), ring(.215, .30)], wrap=True)
fix_normals(mesh("capBase", "duck", material("duck.capBase", 0x234A87, 0.7), V, F + [tuple(range(64, 96))], ao=0.2))
TOP = HEAD + A(0, .315, 0); d1, d2 = A(.7071, 0, .7071), A(.7071, 0, -.7071)
weld(mesh("capBoard", "duck", material("duck.capBoard", 0x3662AB, 0.6), *rounded(TOP, (.27, .27, .018), .014, (d1, d2, A(0, 1, 0)), 2), ao=0.1))
hang = TOP + d1 * .285
tassel = [tube(spline([TOP + A(0, .026, 0), TOP + d1 * .14 + A(0, .028, 0), TOP + d1 * .262 + A(0, .022, 0), hang - A(0, .02, 0), hang - A(0, .11, 0)], 16), 0.011, 8),
          tube([hang - A(0, .10, 0), hang - A(0, .125, 0), hang - A(0, .225, 0)], lambda t: .02 + .02 * t, 12),
          sphere_cap(TOP + A(0, .014, 0), .028, (.001, 1, 0), math.pi / 2, 4, 12)]
fix_normals(mesh("tassel", "duck", material("duck.tassel", 0xFF7B3D, 0.6), *join(tassel), ao=0))

finish("shore", props=[land])
