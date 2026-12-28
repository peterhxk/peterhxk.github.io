"""Sculpting tools shared by build_peter.py and build_shore.py."""
import math, os, random, sys
import bpy
import numpy as np
import openvdb

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HERE, "..", "assets", "models")
PREVIEW = "--preview" in sys.argv
random.seed(7)
A = lambda *v: np.array(v, dtype=float)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ------------------------------------------------------------------ helpers
def srgb(hexa):
    c = [((hexa >> s) & 255) / 255 for s in (16, 8, 0)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def material(name, color, rough=0.75, metal=0.0, alpha=1.0, double=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*srgb(color), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Alpha"].default_value = alpha
    if alpha < 1:
        m.surface_render_method = "BLENDED"
    m.use_backface_culling = not double
    return m

to_blender = lambda p: (p[0], -p[2], p[1])
groups = {}
def group(name, at=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    scene.collection.objects.link(e)
    e["at"] = list(at)
    base = groups[parent]["at"] if parent else (0, 0, 0)
    e.location = to_blender([a - b for a, b in zip(at, base)])
    if parent:
        e.parent = groups[parent]
    groups[name] = e
    return e

meshes = []
def mesh(name, parent, mat, verts, faces, tint=None, keep=None, ao=1.0):
    """verts are in page coordinates, relative to the world, not to the parent."""
    v = np.asarray(verts, dtype=float)
    local = v - np.array(groups[parent]["at"])
    me = bpy.data.meshes.new(name)
    me.from_pydata([to_blender(p) for p in local], [], [list(map(int, f)) for f in faces])
    me.validate()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    ob.parent = groups[parent]
    if keep and keep < 1:
        mod = ob.modifiers.new("d", "DECIMATE")
        mod.ratio = keep
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier="d")
    ob.data.shade_smooth()
    ob["ao"] = ao
    meshes.append((ob, tint))
    return ob

def seg(P, a, b, ra, rb):
    """Distance to a tapered capsule."""
    ab = b - a
    t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
    return np.linalg.norm(P - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)

def ell(P, c, r):
    q = (P - A(*c)) / A(*r)
    k0 = np.linalg.norm(q, axis=-1)
    k1 = np.linalg.norm(q / A(*r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k / 4

def spline(points, n):
    p = [np.asarray(q, float) for q in points]
    p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]
    out = []
    for i in range(n + 1):
        u = i / n * (len(p) - 3)
        k = min(int(u), len(p) - 4)
        t = u - k
        a, b, c, d = p[k:k + 4]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out

class Field:
    def __init__(self, lo, hi, h):
        self.lo, self.h = A(*lo), h
        self.n = np.ceil((A(*hi) - self.lo) / h).astype(int) + 1
        axes = [self.lo[i] + h * np.arange(self.n[i]) for i in range(3)]
        self.P = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
        self.D = np.full(self.n, 0.5)
    def box(self, pts, pad):
        pts = np.asarray(pts, float)
        a = np.clip(((pts.min(0) - pad - self.lo) / self.h).astype(int), 0, self.n)
        b = np.clip(((pts.max(0) + pad - self.lo) / self.h).astype(int) + 2, 0, self.n)
        return tuple(slice(x, y) for x, y in zip(a, b))
    def add(self, d, k=0.0):
        self.D = smin(self.D, d, k)
    def cut(self, d, k=0.0):
        self.D = -smin(-self.D, d, k)
    def ellipsoid(self, c, r, k=0.0):
        self.add(ell(self.P, c, r), k)
    def chain(self, pts, radii, k=0.0, inner=0.0):
        pts = [np.asarray(p, float) for p in pts]
        s = self.box(pts, max(radii) + max(k, 0.02) + 0.03)
        P = self.P[s]
        d = None
        for a, b, ra, rb in zip(pts, pts[1:], radii, radii[1:]):
            e = seg(P, a, b, ra, rb)
            d = e if d is None else smin(d, e, inner)
        self.D[s] = smin(self.D[s], d, k)
    soften = 1.0
    def crease(self, pts, depth, width):
        """Press a soft fold in (positive depth) or raise a ridge (negative)."""
        pts = spline(pts, 10)
        s = self.box(pts, width * 2.6)
        P = self.P[s]
        d = np.min([seg(P, a, b, 0, 0) for a, b in zip(pts, pts[1:])], axis=0)
        t = np.clip(((P - pts[0]) @ (pts[-1] - pts[0])) / ((pts[-1] - pts[0]) @ (pts[-1] - pts[0])), 0, 1)
        self.D[s] += self.soften * depth * np.exp(-(d / width) ** 2) * np.sin(np.pi * (0.12 + 0.76 * t))
    def at(self, p):
        q = (np.asarray(p, float) - self.lo) / self.h
        i = np.clip(q.astype(int), 0, self.n - 2)
        f = q - i
        r = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    w = (f[0] if dx else 1 - f[0]) * (f[1] if dy else 1 - f[1]) * (f[2] if dz else 1 - f[2])
                    r += w * self.D[i[0] + dx, i[1] + dy, i[2] + dz]
        return r
    def front(self, x, y, lift=0.0):
        """The point on the front of the shape at x, y."""
        z = self.lo[2] + (self.n[2] - 2) * self.h
        while z > self.lo[2] and self.at((x, y, z)) > 0:
            z -= self.h / 2
        a, b = z, z + self.h / 2
        for _ in range(12):
            m = (a + b) / 2
            a, b = (m, b) if self.at((x, y, m)) < 0 else (a, m)
        return A(x, y, a + lift)
    def build(self, name, parent, mat, tris, **kw):
        g = openvdb.FloatGrid(0.5)
        g.copyFromArray(self.D.astype(np.float32))
        pts, quads = g.convertToQuads(0.0)
        pts = self.lo + pts * self.h
        # Make faces point outwards whichever way the mesher winds them
        f = quads[len(quads) // 2]
        n = np.cross(pts[f[1]] - pts[f[0]], pts[f[2]] - pts[f[0]])
        c = pts[f].mean(0)
        n = n / (np.linalg.norm(n) + 1e-12) * self.h
        if self.at(c + n) < self.at(c - n):
            quads = quads[:, ::-1]
        return mesh(name, parent, mat, pts, quads, keep=min(1, tris / (2 * len(quads))), **kw)

def tube(points, radius, around=10, closed=False, flat=1.0):
    pts = [np.asarray(p, float) for p in points]
    n = len(pts)
    r = radius if callable(radius) else (lambda t: radius)
    up = A(0.03, 0.05, 1.0)
    V, F = [], []
    for i, p in enumerate(pts):
        a = pts[(i - 1) % n] if closed else pts[max(i - 1, 0)]
        b = pts[(i + 1) % n] if closed else pts[min(i + 1, n - 1)]
        t = (b - a) / (np.linalg.norm(b - a) + 1e-12)
        u = np.cross(up, t); u /= np.linalg.norm(u) + 1e-12
        w = np.cross(t, u)
        for j in range(around):
            q = 2 * math.pi * j / around
            V.append(p + (u * math.cos(q) + w * math.sin(q) * flat) * r(i / max(n - 1, 1)))
    for i in range(n if closed else n - 1):
        for j in range(around):
            k, l = i * around, ((i + 1) % n) * around
            F.append((k + j, k + (j + 1) % around, l + (j + 1) % around, l + j))
    if not closed:
        F += [tuple(range(around))[::-1], tuple((n - 1) * around + j for j in range(around))]
    return V, F

def grid_mesh(rows, wrap=False):
    n, F = len(rows[0]), []
    for i in range(len(rows) - 1):
        for j in range(n if wrap else n - 1):
            a, b = i * n + j, i * n + (j + 1) % n
            F.append((a, b, b + n, a + n))
    return [p for r in rows for p in r], F

def fix_normals(ob):
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    ob.select_set(False)
    return ob

def thicken(ob, amount, bevel=0.0):
    bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new("s", "SOLIDIFY"); m.thickness = amount; m.offset = 0
    bpy.ops.object.modifier_apply(modifier="s")
    if bevel:
        m = ob.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = 2; m.limit_method = "ANGLE"
        bpy.ops.object.modifier_apply(modifier="b")
    fix_normals(ob)
    ob.data.shade_smooth()
    ob.data.set_sharp_from_angle(angle=math.radians(50))
    return ob

def sphere_cap(c, r, axis, angle, rings=8, around=28):
    axis = np.asarray(axis, float) / np.linalg.norm(axis)
    u = np.cross(A(0, 1, 0), axis); u /= np.linalg.norm(u)
    w = np.cross(axis, u)
    rows = []
    for i in range(rings + 1):
        q = angle * (i + 0.02) / rings
        rows.append([np.asarray(c) + r * (axis * math.cos(q) + (u * math.cos(2 * math.pi * j / around) + w * math.sin(2 * math.pi * j / around)) * math.sin(q)) for j in range(around)])
    V, F = grid_mesh(rows, wrap=True)
    return V, F + [tuple(range(around))[::-1]]

# ------------------------------------------------------------------ baking and export
def finish(name, props=()):
    """Bakes soft shading into vertex colours, then saves the .blend and exports the .glb.
    props only cast shading and are left out of the file."""
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 8 if PREVIEW else 64
    scene.world = bpy.data.worlds.new("w")
    scene.world.light_settings.distance = 0.45
    bpy.context.view_layer.update()
    hidden = [ob for ob, _ in meshes if ob.name in ("glass", "rim")]
    for ob in hidden: ob.hide_render = True
    for ob, _ in meshes:
        a = ob.data.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        ob.data.color_attributes.active_color = a
        a.data.foreach_set("color", [1.0] * (4 * len(ob.data.vertices)))
    scene.render.bake.target = "VERTEX_COLORS"
    for ob, tint in meshes:
        n = len(ob.data.vertices)
        ao = np.ones(n)
        if ob["ao"] > 0 and ob not in hidden:
            bpy.ops.object.select_all(action="DESELECT")
            ob.select_set(True)
            bpy.context.view_layer.objects.active = ob
            bpy.ops.object.bake(type="AO")
            buf = np.empty(4 * n)
            ob.data.color_attributes["Color"].data.foreach_get("color", buf)
            ao = np.clip(buf.reshape(-1, 4)[:, 0], 0, 1)
            # Even out bake noise
            e = np.empty(2 * len(ob.data.edges), dtype=int); ob.data.edges.foreach_get("vertices", e); e = e.reshape(-1, 2)
            for _ in range(2):
                total, count = ao.copy(), np.ones(n)
                np.add.at(total, e[:, 0], ao[e[:, 1]]); np.add.at(total, e[:, 1], ao[e[:, 0]])
                np.add.at(count, e[:, 0], 1); np.add.at(count, e[:, 1], 1)
                ao = total / count
        ao = 1 - ob["ao"] * 0.62 * (1 - ao)
        # Shadows on skin go warm rather than grey
        warm = A(0.45, 1.0, 1.15) if "skin" in ob.data.materials[0].name or "neck" in ob.data.materials[0].name else A(1, 1, 1)
        rgb = ao[:, None] ** warm[None, :]
        if tint:
            at = np.array(ob.parent["at"])
            rgb = rgb * np.array([tint(at + A(v.co.x, v.co.z, -v.co.y), A(v.normal.x, v.normal.z, -v.normal.y)) for v in ob.data.vertices])
        ob.data.color_attributes["Color"].data.foreach_set("color", np.column_stack([np.clip(rgb, 0, 1), np.ones(n)]).ravel())
    for ob in hidden: ob.hide_render = False
    for ob in props: bpy.data.objects.remove(ob)

    for e in groups.values():
        del e["at"]
    for ob, _ in meshes:
        del ob["ao"]
    os.makedirs(MODELS, exist_ok=True)
    OUT = os.path.join(MODELS, name + ".glb")
    if not PREVIEW:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name + ".blend"), compress=True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_texcoords=False,
                              export_vertex_color="ACTIVE", export_animations=False, export_apply=False)
    print("TRIANGLES", sum(len(p.vertices) - 2 for ob, _ in meshes for p in ob.data.polygons), "BYTES", os.path.getsize(OUT))
