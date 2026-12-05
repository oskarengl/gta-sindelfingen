"""Shared helpers for the Open City Sindelfingen landmark models.

Run models headless, e.g.
  blender --background --factory-startup --python-exit-code 1 --python blender/martinskirche.py

Conventions
- Blender X = east, Y = north, Z = up, metres. The origin is the LGL building centre `c` at the
  building's ground height `g` (both from city/buildings.json), so the game places the model at (c[0], g, c[1]).
- glTF export uses +Y up, which maps Blender (x, y, z) to game (x, z, -y): exactly the game's axes.
- Materials are Principled BSDF with a generated image texture (exports to glTF base colour).
  Textures are made with numpy here, never copied from photos.
- UVs are world-scale planar projections (one texture tile = TILE metres), set by `world_uv`.
"""
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rng = np.random.default_rng(1083)


# ---------------------------------------------------------------- scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hexcol(h, a=1.0):
    h = h.lstrip('#')
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)] + [a]


# ---------------------------------------------------------------- textures
def _img(name, arr):
    """arr: HxWx3 float 0..1 (row 0 = top). Saved as PNG so the glTF exporter embeds it."""
    h, w, _ = arr.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = np.clip(arr[::-1], 0, 1)
    img.pixels.foreach_set(rgba.ravel())
    d = os.path.join(ROOT, 'blender', 'tex'); os.makedirs(d, exist_ok=True)
    img.filepath_raw = os.path.join(d, name + '.png'); img.file_format = 'PNG'; img.save()
    return img


def _noise(h, w, scale, octaves=3):
    out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        s = max(2, int(scale * 2 ** o))
        g = rng.random((s + 1, s + 1)).astype(np.float32)
        yi = np.linspace(0, s, h, endpoint=False); xi = np.linspace(0, s, w, endpoint=False)
        y0 = yi.astype(int); x0 = xi.astype(int); fy = (yi - y0)[:, None]; fx = (xi - x0)[None, :]
        fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx)
        a = g[y0][:, x0]; b = g[y0][:, x0 + 1]; c = g[y0 + 1][:, x0]; d = g[y0 + 1][:, x0 + 1]
        out += amp * (a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy)
        tot += amp; amp *= 0.5
    return out / tot


def tex_rubble(name, cols, mortar, px=512, metres=4.0, course=(0.28, 0.5), block=(0.35, 0.9)):
    """Coursed rubble / ashlar stone: irregular courses of blocks with mortar joints."""
    ppm = px / metres; a = np.zeros((px, px, 3), np.float32)
    a[:] = np.array(hexcol(mortar)[:3]); cols = [np.array(hexcol(c)[:3]) for c in cols]
    y = 0.0
    while y < metres:
        ch = rng.uniform(*course); x = -rng.uniform(0, 0.5)
        while x < metres:
            bw = rng.uniform(*block); c = cols[rng.integers(len(cols))] * rng.uniform(0.95, 1.04); c = c * 0.55 + np.mean(cols, 0) * 0.45
            y0, y1 = int(y * ppm) + 1, int((y + ch) * ppm) - 1; x0, x1 = int(x * ppm) + 1, int((x + bw) * ppm) - 1
            xs = np.arange(max(0, x0), min(px, x1)); ys = np.arange(max(0, y0), min(px, y1))
            if len(xs) and len(ys): a[np.ix_(ys, xs)] = c
            x += bw
        y += ch
    a *= (0.88 + 0.18 * _noise(px, px, 24, 4))[..., None]
    return _img(name, a)


def tex_tiles(name, base, px=512, metres=4.0, row=0.32, col=0.24):
    """Clay roof tiles: rows with a dark shadow line at the bottom of each row, slight colour per tile."""
    ppm = px / metres; a = np.zeros((px, px, 3), np.float32); b = np.array(hexcol(base)[:3])
    for r in range(int(metres / row) + 1):
        y0 = int(r * row * ppm); y1 = int((r + 1) * row * ppm); off = (r % 2) * col / 2
        for k in range(int(metres / col) + 2):
            x0 = int((k * col - off) * ppm); x1 = int(((k + 1) * col - off) * ppm)
            c = b * rng.uniform(0.82, 1.12) * np.array([1, rng.uniform(0.92, 1.05), rng.uniform(0.9, 1.05)])
            ys = slice(max(0, y0), min(px, y1)); xs = slice(max(0, x0), min(px, x1))
            a[ys, xs] = c; a[ys, max(0, x0):max(0, x0) + 1] *= 0.7
        a[max(0, y1 - 3):min(px, y1), :] *= 0.55
    a *= (0.88 + 0.22 * _noise(px, px, 16, 3))[..., None]
    return _img(name, a)


def tex_flat(name, base, var=0.06, px=128):
    a = np.ones((px, px, 3), np.float32) * np.array(hexcol(base)[:3])
    a *= (1 - var + 2 * var * _noise(px, px, 8, 3))[..., None]
    return _img(name, a)


def tex_facade(name, w, h, rects, base='#eeeeea', ppm=64, var=0.03):
    """Facade tile w x h metres (one bay x one storey). rects: (u0, u1, v0, v1, colour), v measured from the bottom."""
    W, H = int(w * ppm), int(h * ppm); a = np.ones((H, W, 3), np.float32) * np.array(hexcol(base)[:3])
    for u0, u1, v0, v1, col in rects:
        a[max(0, H - int(v1 * ppm)):H - int(v0 * ppm), int(u0 * ppm):int(u1 * ppm)] = np.array(hexcol(col)[:3])
    a *= (1 - var + 2 * var * _noise(H, W, 6, 3))[..., None]
    return _img(name, a)


# ---------------------------------------------------------------- materials
TILE = {}       # material name -> metres per texture tile (for world_uv)


def material(name, img=None, color='#888888', rough=0.85, metal=0.0, metres=4.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if img is not None:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
        nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
    else:
        p.inputs['Base Color'].default_value = hexcol(color)
    TILE[name] = metres
    return m


# ---------------------------------------------------------------- mesh building
def obj_from_bm(name, bm, mat):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    return ob


def _solid(bm):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def box(name, x0, y0, z0, x1, y1, z1, mat):
    bm = bmesh.new()
    v = [bm.verts.new((x, y, z)) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        bm.faces.new([v[i] for i in f])
    _solid(bm); return obj_from_bm(name, bm, mat)


def prism(name, pts2d, z0, z1, mat):
    """Vertical prism from a 2D outline (XY)."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in pts2d]; hi = [bm.verts.new((x, y, z1)) for x, y in pts2d]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    n = len(pts2d)
    for i in range(n):
        j = (i + 1) % n; bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    _solid(bm); return obj_from_bm(name, bm, mat)


def _extrude_profile(bm, prof, a0, a1, P):
    """Closed 2D profile (in the cross-section plane) swept from a0 to a1 along the axis; P(s, u, z) -> xyz."""
    A = [bm.verts.new(P(a0, u, z)) for u, z in prof]; B = [bm.verts.new(P(a1, u, z)) for u, z in prof]
    bm.faces.new(A[::-1]); bm.faces.new(B)
    n = len(prof)
    for i in range(n):
        j = (i + 1) % n; bm.faces.new((A[i], A[j], B[j], B[i]))


def gable_roof(name, x0, x1, y0, y1, eave, ridge, mat, over=0.45, thick=0.2, axis='x', end_over=0.35):
    """Gable roof slab (ridge along X or Y) with eave overhang and thickness."""
    bm = bmesh.new()
    if axis == 'x':
        m0, m1, a0, a1 = y0, y1, x0 - end_over, x1 + end_over; P = lambda s, u, z: (s, u, z)
    else:
        m0, m1, a0, a1 = x0, x1, y0 - end_over, y1 + end_over; P = lambda s, u, z: (u, s, z)
    mid = (m0 + m1) / 2; half = (m1 - m0) / 2; slope = (ridge - eave) / half
    ze = eave - over * slope
    prof = [(m0 - over, ze - thick), (m0 - over, ze), (mid, ridge), (m1 + over, ze), (m1 + over, ze - thick), (mid, ridge - thick * 1.4)]
    _extrude_profile(bm, prof, a0, a1, P)
    _solid(bm); return obj_from_bm(name, bm, mat)


def gable_fill(name, x0, x1, y0, y1, eave, ridge, mat, axis='x'):
    """Solid triangular wall volume between eave and ridge under a gable roof."""
    bm = bmesh.new()
    if axis == 'x':
        prof = [(y0, eave), (y1, eave), ((y0 + y1) / 2, ridge)]; _extrude_profile(bm, prof, x0, x1, lambda s, u, z: (s, u, z))
    else:
        prof = [(x0, eave), (x1, eave), ((x0 + x1) / 2, ridge)]; _extrude_profile(bm, prof, y0, y1, lambda s, u, z: (u, s, z))
    _solid(bm); return obj_from_bm(name, bm, mat)


def shed_roof(name, x0, x1, y_low, y_high, z_low, z_high, mat, over=0.45, thick=0.18):
    """Lean-to roof along X: low eave at y_low, rising to y_high (against a higher wall)."""
    d = 1 if y_high > y_low else -1
    slope = (z_high - z_low) / abs(y_high - y_low)
    ya = y_low - d * over; za = z_low - over * slope
    prof = [(ya, za - thick), (ya, za), (y_high, z_high), (y_high, z_high - thick)]
    bm = bmesh.new(); _extrude_profile(bm, prof, x0 - 0.3, x1 + 0.3, lambda s, u, z: (s, u, z))
    _solid(bm); return obj_from_bm(name, bm, mat)


def part_cyl(name, cx, cy, r, z0, z1, mat, a0=-90, a1=90, seg=18):
    """Apse: part of a vertical cylinder (angles in degrees, 0 = +X)."""
    pts = [(cx, cy)] + [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / seg)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * k / seg))) for k in range(seg + 1)]
    return prism(name, pts, z0, z1, mat)


def part_cone(name, cx, cy, r, z0, z1, mat, a0=-90, a1=90, seg=18, over=0.35, thick=0.18):
    bm = bmesh.new(); r2 = r + over; zl = z0 - over * (z1 - z0) / r
    apex = bm.verts.new((cx, cy, z1)); apex2 = bm.verts.new((cx, cy, z1 - thick * 1.5))
    ring = [bm.verts.new((cx + r2 * math.cos(math.radians(a0 + (a1 - a0) * k / seg)), cy + r2 * math.sin(math.radians(a0 + (a1 - a0) * k / seg)), zl)) for k in range(seg + 1)]
    low = [bm.verts.new((v.co.x, v.co.y, v.co.z - thick)) for v in ring]
    for k in range(seg):
        bm.faces.new((ring[k], ring[k + 1], apex)); bm.faces.new((low[k + 1], low[k], apex2))
        bm.faces.new((ring[k + 1], ring[k], low[k], low[k + 1]))
    bm.faces.new((ring[0], apex, apex2, low[0])); bm.faces.new((apex, ring[-1], low[-1], apex2))
    _solid(bm); return obj_from_bm(name, bm, mat)


def pyramid(name, cx, cy, w, z0, z1, mat, sides=4, rot=45):
    bm = bmesh.new(); apex = bm.verts.new((cx, cy, z1)); r = w / 2 / math.cos(math.pi / sides)
    base = [bm.verts.new((cx + r * math.cos(math.radians(rot + 360 * k / sides)), cy + r * math.sin(math.radians(rot + 360 * k / sides)), z0)) for k in range(sides)]
    for i in range(sides): bm.faces.new((base[i], base[(i + 1) % sides], apex))
    bm.faces.new(base[::-1])
    _solid(bm); return obj_from_bm(name, bm, mat)


def sphere(name, c, r, mat):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=r)
    for v in bm.verts: v.co += Vector(c)
    return obj_from_bm(name, bm, mat)


def cylinder_y(name, c, r, length, mat, axis=(0, 1, 0), seg=24):
    """Disc / short cylinder whose axis points along `axis` (used for clock faces, round windows)."""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=length)
    q = Vector((0, 0, 1)).rotation_difference(Vector(axis))
    for v in bm.verts: v.co = q @ v.co + Vector(c)
    return obj_from_bm(name, bm, mat)


# ---------------------------------------------------------------- openings
def arch_outline(w, h, seg=10):
    """Round-arch opening outline in wall (u, v): width w, total height h, semicircle on top. CCW."""
    r = w / 2; pts = [(-r, 0), (r, 0)]
    for k in range(seg + 1):
        a = math.pi * k / seg; pts.append((r * math.cos(a), h - r + r * math.sin(a)))
    return pts


def circle_outline(r, seg=20):
    return [(r * math.cos(2 * math.pi * k / seg), r + r * math.sin(2 * math.pi * k / seg)) for k in range(seg)]


class Wall:
    """A planar wall face: origin on the outer surface at ground level, u along the wall, n outward."""
    def __init__(self, origin, u_dir, normal):
        self.o = Vector(origin); self.u = Vector(u_dir).normalized(); self.n = Vector(normal).normalized(); self.up = Vector((0, 0, 1))

    def p(self, a, b, e=0.0):
        return self.o + self.u * a + self.up * b + self.n * e


class Openings:
    """Collects openings on one target solid; `apply` cuts them all with one boolean and adds glass + surrounds."""
    def __init__(self, target, glass, stone=None):
        self.t = target; self.glass = glass; self.stone = stone; self.bm = bmesh.new(); self.items = []

    def add(self, wall, u, z, outline, inset=0.35, surround=0.18, proj=0.08):
        ol = [(u + a, z + b) for a, b in outline]
        front = [self.bm.verts.new(wall.p(a, b, 0.4)) for a, b in ol]
        back = [self.bm.verts.new(wall.p(a, b, -inset)) for a, b in ol]
        self.bm.faces.new(front); self.bm.faces.new(back[::-1])
        m = len(ol)
        for i in range(m):
            j = (i + 1) % m; self.bm.faces.new((front[i], back[i], back[j], front[j]))
        self.items.append((wall, ol, inset, surround, proj))

    def apply(self, name):
        if not self.items: self.bm.free(); return
        _solid(self.bm)
        cut = obj_from_bm(name + '_cut', self.bm, None)
        mod = self.t.modifiers.new('bool', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.solver = 'EXACT'; mod.object = cut
        dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(self.t.evaluated_get(dg))
        self.t.modifiers.remove(mod); old = self.t.data; self.t.data = me; bpy.data.meshes.remove(old); bpy.data.objects.remove(cut)
        gbm = bmesh.new(); sbm = bmesh.new()
        for wall, ol, inset, sur, proj in self.items:
            vs = [gbm.verts.new(wall.p(a, b, -inset + 0.02)) for a, b in ol]; f = gbm.faces.new(vs)
            if f.normal.dot(wall.n) < 0: f.normal_flip()
            if self.stone is not None and sur > 0:
                cx = sum(a for a, _ in ol) / len(ol); cz = sum(b for _, b in ol) / len(ol); zmin = min(b for _, b in ol)
                outer = []
                for a, b in ol:
                    d = Vector((a - cx, b - cz)); d = d.normalized() * sur if d.length > 1e-6 else Vector((0, 0))
                    outer.append((a + d.x, b + d.y if b > zmin + 0.01 else b - sur * 0.5))
                m = len(ol)
                fi = [sbm.verts.new(wall.p(a, b, proj)) for a, b in ol]; fo = [sbm.verts.new(wall.p(a, b, proj)) for a, b in outer]
                bo = [sbm.verts.new(wall.p(a, b, -0.02)) for a, b in outer]; bi = [sbm.verts.new(wall.p(a, b, -0.02)) for a, b in ol]
                for i in range(m):
                    j = (i + 1) % m
                    sbm.faces.new((fi[i], fi[j], fo[j], fo[i])); sbm.faces.new((fo[i], fo[j], bo[j], bo[i])); sbm.faces.new((bi[j], bi[i], fi[i], fi[j]))
        obj_from_bm(name + '_glass', gbm, self.glass)
        if self.stone is not None: _solid(sbm); obj_from_bm(name + '_surround', sbm, self.stone)
        else: sbm.free()


def import_shell(name):
    """LoD2 shell from blender/ref/NAME_lod2.obj (written by lod2.py) -> (walls, roofs) objects."""
    before = set(bpy.data.objects)
    bpy.ops.wm.obj_import(filepath=os.path.join(ROOT, 'blender', 'ref', name + '_lod2.obj'), forward_axis='Y', up_axis='Z', use_split_groups=True)
    new = [o for o in bpy.data.objects if o not in before]
    walls = next(o for o in new if 'wall' in o.name); roofs = next((o for o in new if 'roof' in o.name), None)
    for o in new:
        o.data.materials.clear()
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.01); bm.to_mesh(o.data); bm.free()
    return walls, roofs


def split_roof_materials(roofs, pitched, flat, flat_below=0.97):
    """Give flat roof faces one material and pitched faces another."""
    roofs.data.materials.append(pitched); roofs.data.materials.append(flat)
    for p in roofs.data.polygons: p.material_index = 1 if abs(p.normal.z) > flat_below else 0


def eave_strips(roofs, mat, out=0.7, inn=2.2, rise=0.75, drop=0.15, flat_above=0.97, name='eaves'):
    """Sloped roof band along the outer edges of flat roof areas: reads as a low hipped roof with overhang from the street."""
    bm = bmesh.new(); bm.from_mesh(roofs.data); bm.edges.ensure_lookup_table()
    flat = lambda f: abs(f.normal.z) > flat_above
    sb = bmesh.new()
    for e in bm.edges:
        fl = [f for f in e.link_faces if flat(f)]
        if len(fl) != 1 or (len(e.link_faces) > 1 and all(flat(f) for f in e.link_faces)): continue
        a, b = e.verts[0].co.copy(), e.verts[1].co.copy(); d = (b - a); d.z = 0
        if d.length < 0.3: continue
        d.normalize(); nin = Vector((-d.y, d.x, 0))
        if nin.dot(fl[0].calc_center_median() - a) < 0: nin = -nin
        dd = d * 0.0
        p = [a - nin * out + Vector((0, 0, -drop)) - d * out, b - nin * out + Vector((0, 0, -drop)) + d * out,
             b + nin * inn + Vector((0, 0, rise)) - d * inn * 0.0, a + nin * inn + Vector((0, 0, rise))]
        q = [v + Vector((0, 0, -0.18)) for v in p[:2]]
        vs = [sb.verts.new(v) for v in p]; sb.faces.new(vs)
        ws = [sb.verts.new(v) for v in (q[0], q[1], p[1], p[0])]; sb.faces.new(ws)     # fascia
    bm.free(); _solid(sb)
    return obj_from_bm(name, sb, mat)


def wall_probe(obj):
    """Returns f(wall, u, z) -> offset (metres along wall.n) of the real surface of `obj` at (u, z), probing from outside."""
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); tree = BVHTree.FromObject(obj, dg)
    def f(wall, u, z, start=6.0):
        o = wall.p(u, z, start); hit = tree.ray_cast(o, -wall.n, start + 4)
        return start - hit[3] if hit[0] is not None else 0.0
    return f


# ---------------------------------------------------------------- UVs, export, render
def world_uv(ob):
    """Planar world-scale UVs: walls use (along-wall, height), roofs use (along-eave, up-slope)."""
    me = ob.data
    if not me.materials or ob.get('keep_uv'): return
    metres = TILE.get(me.materials[0].name, 4.0)
    mu, mv = metres if isinstance(metres, (tuple, list)) else (metres, metres)
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data; mw = ob.matrix_world; R = mw.to_3x3()
    for poly in me.polygons:
        mt = TILE.get(me.materials[poly.material_index].name, metres) if poly.material_index < len(me.materials) else metres
        mu, mv = mt if isinstance(mt, (tuple, list)) else (mt, mt)
        n = (R @ poly.normal).normalized()
        if abs(n.z) < 0.6: t = Vector((-n.y, n.x, 0)).normalized(); b = Vector((0, 0, 1))
        elif abs(n.z) > 0.98: t = Vector((1, 0, 0)); b = Vector((0, 1, 0))
        else: t = Vector((-n.y, n.x, 0)).normalized(); b = n.cross(t).normalized()
        for li in poly.loop_indices:
            p = mw @ me.vertices[me.loops[li].vertex_index].co
            uv[li].uv = (p.dot(t) / mu, p.dot(b) / mv)


def export_glb(path, skip=('ground_preview',)):
    for ob in bpy.data.objects:
        if ob.type == 'MESH': world_uv(ob)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for ob in bpy.data.objects: ob.select_set(ob.type == 'MESH' and ob.name not in skip)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_cameras=False,
                              export_lights=False, export_apply=True, export_yup=True)
    print('EXPORTED', path, os.path.getsize(path) // 1024, 'KB')


def preview(views, size=(960, 640)):
    """views: list of (png path, camera location, look-at point, lens mm). Renders with Eevee, falls back to Cycles."""
    sc = bpy.context.scene
    for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        try: sc.render.engine = eng; break
        except TypeError: pass
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = hexcol('#b9cde3'); bg.inputs['Strength'].default_value = 0.7
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 2.2
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(-35)); sc.collection.objects.link(sun)
    for ob in bpy.data.objects:
        if ob.type == 'MESH': world_uv(ob)
    gr = box('ground_preview', -90, -90, -0.05, 90, 90, 0, material('ground_prev', color='#8a8f7a', metres=10))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    for path, loc, look, lens in views:
        cam.location = loc; cam.data.lens = lens
        cam.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = path; bpy.ops.render.render(write_still=True); print('RENDERED', path)
    for o in (gr, cam, sun): bpy.data.objects.remove(o)
