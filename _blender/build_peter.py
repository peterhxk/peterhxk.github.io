"""Builds the 3D Peter for the home page and exports assets/models/peter.glb.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P _blender/build_peter.py
    node _blender/compress.mjs        (see that file; makes the download about four times smaller)

Add `-- --preview` to the first command for a quick, rougher build.

Soft forms (face, hair, shirt, trousers, hands) are sculpted as distance fields, so their
shapes melt into each other, then meshed; crisp ones (collar, tie, belt, glass) are modelled
directly. Coordinates here are the web page's: x right, y up, z towards the viewer.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt import *

# ------------------------------------------------------------------ structure
SKIN, HAIR, SHIRT = 0xF4C4A1, 0x231A17, 0xF7F8F6
HEAD = A(0, 3.52, 0)
ELBOW = A(-0.90, 1.98, 0.08)
for n in ("legs", "torso", "hands"):
    group(n)
group("waveArm", ELBOW, "torso")
group("waveHand", ELBOW, "hands")
group("headPivot", (0, 3.0, 0))
for n in ("head", "eyes", "mouth"):
    group(n, (0, 3.0, 0), "headPivot")

# ------------------------------------------------------------------ head: a simple egg with small, friendly features
H = lambda x, y, z: HEAD + A(x, y, z)
face = Field((-0.68, 2.8, -0.68), (0.68, 4.25, 0.72), 0.0135)
q = face.P - HEAD
y0 = q[..., 1] / np.where(q[..., 1] < 0, 1.06, 1.1)
down = np.clip(-y0 / 0.56, 0, 1)
face.D = (np.sqrt((q[..., 0] / (0.89 - 0.11 * down ** 2.2)) ** 2 + y0 ** 2 + (q[..., 2] / (0.96 - 0.08 * down)) ** 2) - 0.56) * 0.9
for s in (-1, 1):
    face.ellipsoid(H(s * 0.25, -0.17, 0.34), (0.14, 0.11, 0.12), 0.12)       # soft cheeks
    d = ell(face.P, H(s * 0.505, -0.06, 0.0), (0.06, 0.12, 0.088))           # ears
    d = -smin(-d, ell(face.P, H(s * 0.565, -0.05, 0.03), (0.035, 0.07, 0.045)), 0.025)
    face.add(d, 0.03)
face.ellipsoid(H(0, -0.125, 0.532), (0.05, 0.044, 0.045), 0.03)              # button nose

def face_tint(p, n):
    x, y, z = p - HEAD
    if z < 0.1: return A(1, .88, .84) if abs(x) > .5 else A(1, 1, 1)
    blush = math.exp(-(((abs(x) - 0.30) / 0.095) ** 2 + ((y + 0.155) / 0.065) ** 2))
    nose = 0.55 * math.exp(-((x / 0.06) ** 2 + ((y + 0.125) / 0.05) ** 2))
    return 1 - A(0, 0.30, 0.27) * min(1, blush + nose)
face.build("face", "head", material("head.skin", SKIN, 0.6), 9000, tint=face_tint, ao=0.4)

# eyes: flattened ovals; the whole eye squashes shut to blink
white = material("eyes.white", 0xFFFFFF, 0.3)
iris = material("eyes.iris", 0x2A1810, 0.2)
warm_iris = material("eyes.warm", 0x7A4A2C, 0.3)
glint = material("eyes.glint", 0xFFFFFF, 0.2)
lash = material("eyes.lash", 0x1C1411, 0.6)
def pebble(c, r, turn, n=28, m=14):
    """An ellipsoid with its own axes, turned about the vertical."""
    cs, sn, V = math.cos(turn), math.sin(turn), []
    for i in range(m + 1):
        a = math.pi * min(max(i / m, 0.004), 0.996)
        ring = []
        for j in range(n):
            b = 2 * math.pi * j / n
            x, y, z = r[0] * math.sin(a) * math.cos(b), r[1] * math.sin(a) * math.sin(b), r[2] * math.cos(a)
            ring.append(A(*c) + A(x * cs + z * sn, y, -x * sn + z * cs))
        V.append(ring)
    v, f = grid_mesh(V, True)
    return v, f + [tuple(range(n)), tuple(range(len(v) - n, len(v)))]
for s in (-1, 1):
    lid = f"lid{'L' if s > 0 else 'R'}"
    turn = s * 0.32
    c = H(s * 0.2, -0.005, 0.478)
    group(lid, c, "eyes")
    def E(x, y, z): return c + A(x * math.cos(turn) + z * math.sin(turn), y, -x * math.sin(turn) + z * math.cos(turn))
    fix_normals(mesh(f"white{s}", lid, white, *pebble(c, (0.096, 0.067, 0.038), turn), ao=0.25))
    fix_normals(mesh(f"iris{s}", lid, iris, *pebble(E(-s * 0.004, 0, 0.022), (0.057, 0.061, 0.024), turn), ao=0))
    fix_normals(mesh(f"warm{s}", lid, warm_iris, *pebble(E(-s * 0.004, -0.022, 0.0345), (0.036, 0.026, 0.0125), turn), ao=0))
    fix_normals(mesh(f"glint{s}", lid, glint, *pebble(E(0.019, 0.024, 0.046), (0.0155, 0.0165, 0.005), turn, 16, 8), ao=0))
    fix_normals(mesh(f"glintB{s}", lid, glint, *pebble(E(-0.018, -0.022, 0.0465), (0.0075, 0.0075, 0.004), turn, 12, 6), ao=0))
    rim = spline([E(-0.103, -0.006, 0.010), E(-0.055, 0.050, 0.034), E(0, 0.066, 0.040), E(0.055, 0.050, 0.034), E(0.103, -0.006, 0.010)], 22)
    fix_normals(mesh(f"lash{s}", lid, lash, *tube(rim, lambda t: 0.004 + 0.0095 * math.sin(math.pi * t) ** 0.7, 8), ao=0))

brow = Field((-0.45, 3.5, 0.2), (0.45, 3.85, 0.68), 0.009)
for s in (-1, 1):
    pts = spline([face.front(s * x, HEAD[1] + y, 0.004) for x, y in ((0.1, 0.125), (0.2, 0.152), (0.31, 0.122))], 8)
    brow.chain(pts, [0.013 + 0.006 * math.sin(math.pi * min(1, i / 8 + 0.15)) - 0.007 * (i / 8) ** 3 for i in range(9)], 0, 0.02)
brow.build("brows", "eyes", material("eyes.brow", HAIR, 0.7), 1300, ao=0.2)

smile = [face.front(x, HEAD[1] - 0.262 - 0.036 * (1 - (x / 0.115) ** 2), 0.004) for x in np.linspace(-0.115, 0.115, 21)]
fix_normals(mesh("lips", "mouth", material("mouth.lips", 0xB4524E, 0.5), *tube(smile, lambda t: 0.007 + 0.0105 * math.sin(math.pi * t) ** 0.6, 10), ao=0))

# ------------------------------------------------------------------ hair: chunky clay locks, swept from a part right of centre
hair = Field((-0.8, 2.9, -0.82), (0.8, 4.55, 0.82), 0.0135)
q = hair.P - H(0, 0.045, -0.035)
up_, fwd = q[..., 1] * 0.814 - q[..., 2] * 0.581, q[..., 1] * 0.581 + q[..., 2] * 0.814
cap = ell(np.stack([q[..., 0], up_, fwd], -1), (0, 0, 0), (0.57, 0.645, 0.60))
hair.add(-smin(-cap, up_ - 0.02, 0.05))
def on_head(az, polar, lift):
    a, b = math.radians(az), math.radians(polar)
    r = 0.585 + lift
    return H(math.sin(a) * math.sin(b) * r * 0.93, 0.03 + math.cos(b) * r * 1.1, math.cos(a) * math.sin(b) * r)
def lock(a, b, width, bulge, flick=0.02):
    pts, rad = [], []
    for i in range(15):
        t = i / 14
        r = max(0.013, width * (0.72 + 0.28 * math.sin(math.pi * min(1, t * 1.25))) * (1 - max(0, (t - 0.5) / 0.5) ** 2.1))
        pts.append(on_head(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.045 + bulge * math.sin(math.pi * t) + flick * t ** 3 - 0.72 * r))
        rad.append(r)
    hair.chain(pts, rad, 0.016, 0.02)
# [azimuth, polar] in degrees, from the root to the tip
for a, b, w, bulge in (
    # back and sides
    *[((s * az, 20), (s * (az + 4), end), 0.115, 0.03) for s in (-1, 1) for az, end in ((172, 121), (150, 119), (128, 116), (110, 104))],
    ((-50, 30), (-92, 98), .12, .03), ((50, 30), (92, 98), .12, .03),
    ((-30, 24), (-76, 98), .115, .035), ((38, 24), (75, 98), .115, .035),
    # fringe
    ((2, 14), (-59, 91), .135, .045), ((26, 14), (60, 91), .135, .045),
    ((8, 14), (-42, 85), .135, .052), ((24, 14), (45, 84), .13, .052),
    ((12, 14), (-25, 81), .13, .058), ((20, 14), (31, 79), .12, .056),
    ((15, 14), (-8, 77), .12, .064), ((17, 14), (16, 72), .095, .06)):
    lock(a, b, w, bulge)
# a small tuft on the crown
for dx, dz, h in ((-0.10, 0.0, 0.085), (-0.045, -0.03, 0.115), (0.02, -0.02, 0.07)):
    hair.chain(spline([H(0.05, 0.65, -0.06), H(0.05 + dx * 0.4, 0.73 + h * 0.4, -0.06 + dz), H(0.05 + dx * 1.5, 0.725 + h, -0.05 + dz)], 6), [0.05, 0.048, 0.044, 0.038, 0.03, 0.021, 0.012], 0.03, 0.01)
def hair_tint(p, n):
    return A(1, 1, 1) * (0.75 + 0.25 * np.clip((p[1] - HEAD[1]) / 0.6, 0, 1))
hair.build("hair", "head", material("head.hair", 0x33261F, 0.42), 15000, tint=hair_tint)

# ------------------------------------------------------------------ shirt
body = Field((-1.12, 1.44, -0.45), (1.0, 2.95, 0.85), 0.0165)
prof = np.array([(1.44, .405, .27), (1.55, .425, .285), (1.62, .455, .31), (1.74, .478, .33), (1.95, .485, .33), (2.2, .525, .345),
                 (2.4, .55, .335), (2.53, .52, .30), (2.65, .38, .24), (2.75, .235, .19), (2.85, .175, .17), (2.95, .16, .16)])
fine = np.linspace(1.44, 2.95, 152)
soft = [np.convolve(np.pad(np.interp(fine, prof[:, 0], prof[:, i]), 8, mode="edge"), np.hanning(19)[1:-1] / np.hanning(19).sum(), "valid") for i in (1, 2)]
prof = np.column_stack([fine, *soft])
def torso(P):
    y = P[..., 1]
    rx = np.interp(y, prof[:, 0], prof[:, 1]); rz = np.interp(y, prof[:, 0], prof[:, 2])
    e = 2.3
    k = (np.abs(P[..., 0] / rx) ** e + np.abs((P[..., 2]) / rz) ** e) ** (1 / e)
    return np.maximum((k - 1) * rz * 0.95, y - 2.86)
body.soften = 0.5
body.add(torso(body.P))
UP_R = spline([(-0.42, 2.52, -0.01), (-0.585, 2.44, 0), (-0.75, 2.2, 0.03), ELBOW], 12)
UP_L = spline([(0.42, 2.52, -0.01), (0.585, 2.42, 0.01), (0.715, 2.16, 0.07), (0.77, 1.94, 0.18)], 12)
for arm in (UP_R, UP_L):
    body.chain(arm, list(np.linspace(0.168, 0.136, 13)), 0.085, 0.02)
for s in (-1, 1):
    body.chain([(s * 0.13, 2.74, -0.03), (s * 0.45, 2.58, -0.02)], [0.09, 0.10], 0.12)
LOW_L = spline([(0.77, 1.94, 0.18), (0.71, 2.02, 0.39), (0.615, 2.11, 0.58)], 8)
body.chain(LOW_L, list(np.linspace(0.138, 0.112, 9)), 0.03, 0.02)
# folds
F = lambda x, y, l=0: body.front(x, y, l)
for s in (-1, 1):
    body.crease([F(s * 0.44, 2.28), F(s * 0.33, 2.19), F(s * 0.2, 2.15)], 0.016, 0.034)
    body.crease([F(s * 0.44, 2.18), F(s * 0.35, 2.05), F(s * 0.26, 1.97)], 0.014, 0.034)
    body.crease([F(s * 0.42, 1.93), F(s * 0.33, 1.8), F(s * 0.28, 1.63)], 0.017, 0.034)
    body.crease([F(s * 0.24, 1.86), F(s * 0.2, 1.72), F(s * 0.19, 1.58)], 0.013, 0.028)
    body.crease([F(s * 0.36, 1.75), F(s * 0.36, 1.66), F(s * 0.35, 1.57)], -0.012, 0.03)
    # armhole seam
    body.crease([(s * 0.455, 2.66, 0.0), (s * 0.485, 2.56, 0.2), F(s * 0.455, 2.36), F(s * 0.43, 2.26)], 0.009, 0.016)
def rings(field, pts, spots, radius):
    for t, depth in spots:
        i = min(int(t * (len(pts) - 1)), len(pts) - 2)
        c, d = (pts[i] + pts[i + 1]) / 2, pts[i + 1] - pts[i]
        d /= np.linalg.norm(d)
        u = np.cross(d, A(0, 0, 1)); u /= np.linalg.norm(u); w = np.cross(d, u)
        a0 = random.uniform(-0.5, 0.5)
        field.crease([c + radius * (u * math.cos(a) + w * math.sin(a)) + d * 0.05 * math.sin(a) for a in np.linspace(a0, a0 + 4.2, 7)], depth, 0.026)
rings(body, UP_R, ((0.45, 0.012), (0.68, 0.016), (0.88, 0.016)), 0.145)
rings(body, UP_L, ((0.45, 0.012), (0.68, 0.016), (0.88, 0.016)), 0.145)
rings(body, LOW_L, ((0.3, 0.014), (0.65, 0.013)), 0.125)
shirt = material("torso.shirt", SHIRT, 0.82)
body.build("shirt", "torso", shirt, 17000)

arm = Field((-1.25, 1.8, -0.15), (-0.7, 2.68, 0.45), 0.0145)
FORE = spline([ELBOW, ELBOW + A(-0.08, 0.26, 0.09), ELBOW + A(-0.142, 0.52, 0.146)], 8)
arm.soften = 0.5
arm.chain(FORE, list(np.linspace(0.138, 0.112, 9)), 0, 0.02)
rings(arm, FORE, ((0.22, 0.015), (0.45, 0.014), (0.75, 0.012)), 0.125)
arm.build("forearm", "waveArm", shirt, 3200)

def cuff(name, parent, centre, axis, r0=0.119, length=0.115):
    d = np.asarray(axis, float); d /= np.linalg.norm(d)
    u = np.cross(d, A(0, 0, 1)); u /= np.linalg.norm(u); w = np.cross(d, u)
    prof = [(-.5, .0), (-.47, .008), (.44, .012), (.5, .006), (.5, -.012), (.2, -.018), (.1, -.075)]
    rows = [[centre + d * length * a + (r0 + b) * (u * math.cos(q) + w * math.sin(q)) for q in np.linspace(0, 2 * math.pi, 32, endpoint=False)] for a, b in prof]
    fix_normals(mesh(name, parent, material("torso." + name, 0xF1F3F1, 0.8, double=True), *grid_mesh(rows, True)))
    b = centre + (r0 + 0.012) * w * (1 if w[2] > 0 else -1)
    V, Fc = sphere_cap(b - (b - centre) / np.linalg.norm(b - centre) * 0.012, 0.018, b - centre, 1.2, 4, 14)
    fix_normals(mesh(name + "Button", parent, material("torso." + name + "Button", 0xD9DCD8, 0.35), V, Fc))
cuff("cuffR", "waveArm", ELBOW + A(-0.146, 0.545, 0.15), A(-0.12, 0.52, 0.11))
cuff("cuffL", "torso", A(0.605, 2.12, 0.60), A(-0.095, 0.09, 0.19))

# neck, collar
neck = Field((-0.3, 2.6, -0.3), (0.3, 3.3, 0.35), 0.015)
neck.chain([(0, 2.66, -0.02), (0, 2.95, -0.01), (0, 3.25, 0.0)], [0.165, 0.155, 0.17], 0, 0.02)
for s in (-1, 1):
    neck.crease([(s * 0.13, 3.12, 0.11), (s * 0.09, 2.98, 0.14), (s * 0.03, 2.84, 0.16)], -0.010, 0.025)
neck.build("neck", "torso", material("torso.neck", 0xDFA27E, 0.65), 1200)

band_y = lambda a: 2.905 + 0.055 * (1 - math.cos(a)) / 2                # a = 0 at the front
rows = []
for y0, r in ((-0.12, 0.215), (-0.04, 0.198), (0.02, 0.190)):
    rows.append([A(math.sin(a) * r, band_y(a) + y0, math.cos(a) * r * 1.0) for a in np.linspace(0, 2 * math.pi, 48)])
thicken(mesh("band", "torso", material("torso.band", SHIRT, 0.8), *grid_mesh(rows)), 0.014, 0.003)
for s in (-1, 1):
    rows = []
    for i in range(9):
        v = i / 8
        row = []
        for j in range(27):
            u = j / 26
            a = 0.10 + (math.pi - 0.10) * u                              # front to back
            top = A(math.sin(a) * 0.196, band_y(a) + 0.028, math.cos(a) * 0.196)
            point = math.exp(-(u / 0.21) ** 2)
            drop = 0.125 + 0.125 * point
            spread = 0.075 + 0.02 * point
            turn = a + 0.60 * point * v
            r = 0.196 + 0.016 * math.sin(math.pi * min(1, v * 2.5) / 2) + spread * v ** 1.15
            p = A(math.sin(turn) * r, top[1] + 0.012 * math.sin(math.pi * min(1, v * 3)) - drop * v, math.cos(turn) * r)
            # stay outside the shirt
            for _ in range(30):
                if body.at(p) > 0.016: break
                p = p + A(math.sin(turn) * 0.006, 0.002, math.cos(turn) * 0.006)
            row.append(p)
        rows.append(row)
    R = np.array(rows)
    for _ in range(6):                                                     # even out the cloth
        R[:, 1:-1] += 0.5 * ((R[:, :-2] + R[:, 2:]) / 2 - R[:, 1:-1])
        R[1:-1] += 0.5 * ((R[:-2] + R[2:]) / 2 - R[1:-1])
    rows = [[A(p[0] * s, p[1], p[2]) for p in row] for row in R]
    thicken(mesh(f"collar{s}", "torso", material(f"torso.collar{s}", 0xFBFCFA, 0.78), *grid_mesh(rows)), 0.016, 0.004)

# placket and buttons
rows = [[F(x, y, 0.004 + 0.004 * (abs(x) < 0.05)) for x in (-0.062, -0.054, -0.03, 0, 0.03, 0.054, 0.062)] for y in np.linspace(2.72, 1.555, 34)]
fix_normals(mesh("placket", "torso", material("torso.placket", 0xEFF1EE, 0.82, double=True), *grid_mesh(rows), ao=0.6))

# tie: a satin blade that bows over the chest, with a knot
def half_width(t):
    if t < 0.93: return 0.043 + 0.066 * (t / 0.93) ** 0.85
    return 0.109 * (1 - (t - 0.93) / 0.07)
rows = []
TOP, END = 2.745, 1.60
for i, t in enumerate(np.concatenate([np.linspace(0, 0.93, 28), np.linspace(0.945, 0.999, 5)])):
    y = TOP + (END - TOP) * t
    w = half_width(t)
    base = max(F(0, y)[2], 0.27 if y > 2.5 else 0)
    rows.append([A(x * w, y, base + 0.034 + 0.014 * (1 - x * x) - 0.010 * math.exp(-(t / 0.1) ** 2) * math.exp(-(x / 0.3) ** 2)) for x in np.linspace(-1, 1, 11)])
tie = material("torso.tie", 0x17181B, 0.42)
thicken(mesh("tie", "torso", tie, *grid_mesh(rows)), 0.022, 0.004)
knot = Field((-0.14, 2.6, 0.1), (0.14, 2.92, 0.45), 0.009)
q = knot.P - A(0, 2.775, 0.262)
wide = 0.058 + 0.30 * (q[..., 1] + 0.075) * 0.24 / 0.15 * 0.6
box = np.maximum(np.abs(q[..., 0]) - wide * 0.98 + 3 * q[..., 0] ** 2, np.maximum(np.abs(q[..., 1]) - 0.07, np.abs(q[..., 2] + 0.35 * q[..., 1]) - 0.045 + 5 * q[..., 0] ** 2))
for _ in range(4):                                                       # round the corners
    for ax in range(3):
        box = (np.roll(box, 1, ax) + 2 * box + np.roll(box, -1, ax)) / 4
knot.D = box
knot.crease([A(-0.05, 2.80, 0.30), A(0.0, 2.765, 0.315), A(0.045, 2.72, 0.32)], 0.006, 0.012)
knot.build("knot", "torso", tie, 2400)

# heart outline on his left chest
HX, HY = 0.225, 2.40
hp = F(HX, HY)
group("heart", hp)
pts = []
for i in range(60):
    t = i / 60 * 2 * math.pi
    x, y = 16 * math.sin(t) ** 3, 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
    pts.append(F(HX + x * 0.0066, HY + y * 0.0066, 0.008))
mesh("heartLine", "heart", material("heart.line", 0xE0314F, 0.4), *tube(pts, 0.0135, 10, closed=True), ao=0.3)

# ------------------------------------------------------------------ trousers, belt, shoes
legs = Field((-0.62, 0.1, -0.45), (0.62, 1.6, 0.5), 0.0165)
def hips(P):
    y = P[..., 1]
    rx = np.interp(y, [0.95, 1.1, 1.25, 1.4, 1.52, 1.6], [0.30, 0.42, 0.462, 0.46, 0.432, 0.428])
    rz = np.interp(y, [0.95, 1.1, 1.25, 1.4, 1.52, 1.6], [0.16, 0.26, 0.305, 0.315, 0.292, 0.288])
    k = np.sqrt((P[..., 0] / rx) ** 2 + (P[..., 2] / rz) ** 2)
    return np.maximum((k - 1) * rz, np.maximum(1.0 - y, y - 1.545))
legs.soften = 0.5
legs.add(hips(legs.P))
for s in (-1, 1):
    legs.chain([(s * 0.222, 1.3, 0.0), (s * 0.232, 0.8, 0.01), (s * 0.24, 0.05, 0.0)], [0.226, 0.198, 0.192], 0.09, 0.03)
legs.D = np.maximum(legs.D, 0.15 + 0.10 * np.clip(-legs.P[..., 2], -0.3, 0.3) * -0.35 - legs.P[..., 1])
L = lambda x, y: legs.front(x, y)
for s in (-1, 1):
    legs.crease([L(s * 0.235, 1.49), L(s * 0.235, 1.3), L(s * 0.235, 1.02)], 0.016, 0.022)          # pleats
    legs.crease([L(s * 0.235 + s * 0.03, 1.3), L(s * 0.24, 0.9), L(s * 0.245, 0.4)], -0.010, 0.022)  # pressed crease
    legs.crease([(s * 0.395, 1.5, 0.17), (s * 0.44, 1.36, 0.15), (s * 0.468, 1.24, 0.09)], 0.018, 0.015)  # pocket
    legs.crease([L(s * 0.12, 1.2), L(s * 0.2, 1.1), L(s * 0.32, 1.06)], 0.012, 0.035)
    legs.crease([L(s * 0.1, 0.36), L(s * 0.23, 0.31), L(s * 0.38, 0.36)], 0.016, 0.03)               # break above the shoe
    legs.crease([L(s * 0.12, 0.27), L(s * 0.25, 0.235), L(s * 0.38, 0.27)], 0.013, 0.026)
    legs.crease([L(s * 0.1, 0.82), L(s * 0.2, 0.76), L(s * 0.3, 0.77)], 0.010, 0.035)
legs.crease([L(0.012, 1.5), L(0.02, 1.36), L(0.0, 1.2)], 0.012, 0.016)
trousers = material("legs.trousers", 0x25262B, 0.85)
legs.build("trousers", "legs", trousers, 9000)

def oval(rx, rz, y, n=72):
    return [A(math.sin(a) * rx, y, math.cos(a) * rz) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]
rows = [oval(.425 + b, .285 + b, y) for y, b in ((1.485, 0), (1.487, .022), (1.495, .027), (1.575, .027), (1.583, .022), (1.585, 0))]
fix_normals(mesh("belt", "legs", material("legs.belt", 0x15130F, 0.42), *grid_mesh(rows, True)))
for a in (0.62, -0.62, 1.75, -1.75, math.pi):
    c = A(math.sin(a) * 0.452, 1.535, math.cos(a) * 0.312); t = A(math.cos(a), 0, -math.sin(a) * .7); o = A(math.sin(a), 0, math.cos(a))
    rows = [[c + t * x + A(0, y, 0) + o * z for x in (-0.02, 0, 0.02)] for y, z in ((-.07, -.012), (-.062, .004), (.062, .004), (.07, -.012))]
    thicken(mesh("loop%.1f" % a, "legs", trousers, *grid_mesh(rows)), 0.010, 0.002)
# buckle: a rounded frame with a prong
bz = 0.325
frame = [A(0.088 * np.sign(math.cos(a)) * abs(math.cos(a)) ** 0.35, 1.535 + 0.062 * np.sign(math.sin(a)) * abs(math.sin(a)) ** 0.35, bz) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
steel = material("legs.buckle", 0xC9CBCF, 0.28, 0.75)
mesh("buckle", "legs", steel, *tube(frame, 0.0115, 8, closed=True), ao=0.4)
mesh("prong", "legs", steel, *tube([A(-0.088, 1.535, bz + 0.008), A(0, 1.535, bz + 0.012), A(0.088, 1.535, bz + 0.006)], 0.0075, 8), ao=0.4)

leather = material("legs.shoes", 0x1B1716, 0.28)
sole = material("legs.sole", 0x0F0D0C, 0.6)
lace = material("legs.lace", 0x2C2725, 0.7)
for s in (-1, 1):
    sh = Field((s * 0.27 - 0.24, -0.02, -0.32), (s * 0.27 + 0.24, 0.34, 0.52), 0.013)
    sh.chain([(s * 0.242, 0.125, -0.1), (s * 0.25, 0.125, 0.08), (s * 0.272, 0.095, 0.27), (s * 0.278, 0.085, 0.34)], [0.115, 0.118, 0.108, 0.095], 0, 0.04)
    sh.chain([(s * 0.242, 0.13, -0.06), (s * 0.244, 0.24, -0.03)], [0.11, 0.095], 0.05)
    sh.D = np.maximum(sh.D, 0.04 - sh.P[..., 1])
    sh.crease([sh.front(s * 0.2 + s * 0.0, 0.12) * A(1, 0, 0) + A(-0.02, 0.15, 0.24), A(s * 0.272, 0.2, 0.245), A(s * 0.272 + 0.09, 0.15, 0.24)], 0.008, 0.012)
    sh.build(f"shoe{s}", "legs", leather, 1500)
    outline = lambda g, y: [A(s * (0.242 + 0.036 * max(0, math.cos(a)) ** 1.0) + math.sin(a) * (0.112 + g + (0.010 if math.cos(a) > 0 else 0)), y, 0.115 + math.cos(a) * (0.332 + g)) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
    V, Fc = grid_mesh([outline(-.004, 0), outline(.002, .006), outline(.004, .042), outline(-.004, .05)], True)
    n = len(V)
    fix_normals(mesh(f"sole{s}", "legs", sole, V, Fc + [tuple(range(48)), tuple(range(n - 48, n))]))
    for k in range(3):
        z = 0.125 + k * 0.042
        def top(x):
            y = 0.33
            while y > 0.05 and sh.at((x, y, z)) > 0: y -= 0.003
            return A(x, y + 0.004, z)
        mesh(f"lace{s}{k}", "legs", lace, *tube([top(s * 0.256 + x) for x in np.linspace(-0.045, 0.045, 7)], 0.0075, 6), ao=0.3)

# ------------------------------------------------------------------ hands
skin = material("hands.skin", 0xF1BE9A, 0.62)
def hand_tint(tips):
    def f(p, n):
        d = min(np.linalg.norm(p - t) for t in tips)
        return 1 - A(0, .14, .15) * math.exp(-(d / 0.045) ** 2)
    return f

# waving: open palm facing the viewer
base = ELBOW + A(-0.153, 0.565, 0.155)
yaw = 0.10
def W(x, y, z):   # hand space: y along the fingers, tilted slightly outwards
    c, s_ = math.cos(yaw), math.sin(yaw)
    return base + A(x * c - y * s_, x * s_ + y * c, z + 0.06 * y)
wave = Field(base + A(-0.28, -0.12, -0.16), base + A(0.3, 0.5, 0.2), 0.0085)
wave.chain([W(0, -0.08, 0), W(0, 0.05, 0)], [0.066, 0.066])
wave.chain([W(-0.045, 0.07, 0), W(-0.058, 0.165, 0)], [0.046, 0.038], 0.05)
wave.chain([W(0.0, 0.07, 0), W(0.0, 0.18, 0)], [0.05, 0.038], 0.05)
wave.chain([W(0.045, 0.07, 0), W(0.058, 0.17, 0)], [0.048, 0.038], 0.05)
tips = []
for x, l, spread, r in ((-0.086, 0.115, -0.28, 0.028), (-0.030, 0.15, -0.09, 0.031), (0.028, 0.158, 0.06, 0.0315), (0.085, 0.138, 0.24, 0.030)):
    y0 = 0.185 - 0.010 * (abs(x) > 0.05) - (0.012 if x < -0.05 else 0)
    p = [W(x + spread * l * t, y0 + l * t, 0.012 * math.sin(math.pi * t) + 0.012 * t) for t in (0, 0.45, 1)]
    wave.chain(p, [r * 1.06, r * 1.02, r * 0.86], 0.022, 0.008)
    tips.append(p[-1])
p = [W(0.055, 0.045, 0.02), W(0.118, 0.105, 0.032), W(0.158, 0.185, 0.03)]
wave.chain(p, [0.046, 0.039, 0.033], 0.04, 0.012); tips.append(p[-1])
wave.crease([W(-0.075, 0.125, 0.045), W(0, 0.115, 0.05), W(0.055, 0.14, 0.045)], 0.006, 0.010)
wave.crease([W(0.04, 0.13, 0.05), W(0.015, 0.075, 0.055), W(0.02, 0.01, 0.05)], 0.006, 0.010)
wave.build("wavePalm", "waveHand", skin, 4200, tint=hand_tint(tips))

# holding the glass, fingers wrapped round the front
G = A(0.53, 2.215, 0.76)                      # centre of the glass
group("grip", G, "hands")
radius = lambda y: 0.098 + 0.045 * y          # y from the centre
hold = Field(G + A(-0.24, -0.26, -0.26), G + A(0.34, 0.22, 0.24), 0.0085)
hold.chain([(0.60, 2.125, 0.61), G + A(0.115, -0.05, -0.07)], [0.062, 0.066])
hold.chain([G + A(0.135, 0.045, -0.045), G + A(0.13, -0.085, -0.035)], [0.047, 0.046], 0.05)
tips = []
for i, (y, reach, r) in enumerate(((0.070, 2.25, 0.0275), (0.018, 2.5, 0.0285), (-0.036, 2.45, 0.028), (-0.088, 2.2, 0.025))):
    pts = []
    for a in np.linspace(-0.15, reach, 9):    # around from his palm to the front of the glass
        rr = radius(y) + r * 0.95
        ang = math.pi / 2 - a
        pts.append(G + A(math.sin(ang) * rr if a > 0 else rr, y + 0.012 * math.sin(a * 1.2), math.cos(ang) * rr))
    hold.chain(pts, list(np.linspace(r * 1.08, r * 0.86, 9)), 0.016 if i else 0.03, 0.008)
    tips.append(pts[-1])
th = [G + A(0.125, 0.03, -0.085), G + A(0.055, 0.075, -0.125), G + A(-0.045, 0.095, -0.128)]
hold.chain(th, [0.04, 0.032, 0.027], 0.03, 0.01); tips.append(th[-1])
hold.build("holdHand", "grip", skin, 4600, tint=hand_tint(tips))

def lathe(rows, n=40):
    return grid_mesh([[G + A(math.cos(a) * r, y, math.sin(a) * r) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)] for r, y in rows], True)
glass = mesh("glass", "grip", material("hands.glass", 0xEAF4F6, 0.06, 0, 0.30, double=True),
     *lathe([(0.001, -0.205), (0.080, -0.205), (0.087, -0.195), (radius(0), 0), (radius(.225), 0.225), (radius(.225) - .004, 0.23), (radius(.225) - .009, 0.225)]), ao=0)
fix_normals(glass)
fix_normals(mesh("rim", "grip", material("hands.rim", 0xF4FBFC, 0.1, 0, 0.75),
     *tube([G + A(math.cos(a) * (radius(.228) - .003), 0.228, math.sin(a) * (radius(.228) - .003)) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)], 0.0045, 6, closed=True), ao=0))
fix_normals(mesh("drink", "grip", material("hands.drink", 0xCF5C93, 0.25), *lathe([(0.001, -0.185), (radius(-.18) - .009, -0.18), (radius(0.03) - .008, 0.03), (radius(0.034) - .014, 0.034), (0.001, 0.033)]), ao=0.2))

for part_name, color, r0, half in (("peel", 0xF2C230, 0.078, 0.011), ("lemon", 0xFFF3B8, 0.068, 0.013)):
    c = G + A(-0.105, 0.245, 0.03)
    prof_ = [(0.001, -half), (r0 - 0.004, -half), (r0, -half + 0.004), (r0, half - 0.004), (r0 - 0.004, half), (0.001, half)]
    fix_normals(mesh(part_name, "grip", material("hands." + part_name, color, 0.5), *grid_mesh([[c + A(math.cos(a) * r, math.sin(a) * r, z) for a in np.linspace(0, 2 * math.pi, 36, endpoint=False)] for r, z in prof_], True), ao=0.2))
flesh = material("hands.flesh", 0xF9D648, 0.4)
for k in range(8):
    a, V = k * math.pi / 4 + 0.2, []
    for z in (-0.0155, 0.0155):
        V += [c + A(math.cos(a + d) * r, math.sin(a + d) * r, z) for r, d in ((0.012, 0), (0.054, -0.31), (0.060, -0.16), (0.061, 0), (0.060, 0.16), (0.054, 0.31))]
    F6 = [tuple(range(6)), tuple(range(6, 12))] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)]
    fix_normals(mesh(f"flesh{k}", "grip", flesh, V, F6, ao=0))

finish("peter")
