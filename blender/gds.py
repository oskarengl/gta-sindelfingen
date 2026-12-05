"""Gottlieb-Daimler-Schule Sindelfingen (vocational school, Böblinger Straße): long three-storey wings with white
frames, orange spandrel bands and light grey external blinds over the glazing, low brown hipped roofs with solar
panels. Uses the LoD2 shell (ref/gds_lod2.obj from lod2.py) with a storey-scaled facade texture.
Refs: Commons "Gottlieb-Daimler-Schule Sindelfingen 20 / 38" (viewed, not saved).
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

reset()
B = os.path.dirname(os.path.abspath(__file__))
BAY, ST = 3.6, 3.5          # one window bay x one storey
facade = material('gds_facade', tex_facade('gds_facade', BAY, ST, [
    (0.0, BAY, 0.0, 0.18, '#f4f4f0'),            # floor slab edge
    (0.0, BAY, 0.18, 0.85, '#d8643c'),           # orange spandrel band
    (0.3, BAY - 0.05, 0.95, 2.05, '#b9bdbf'),    # external blinds (half down)
    (0.3, BAY - 0.05, 2.05, 3.25, '#4c5860'),    # glass
    (0.3, BAY - 0.05, 2.05, 2.12, '#e8e8e4'),    # transom
    (1.95, 2.0, 0.95, 3.25, '#e8e8e4'),          # mullion
    (0.0, 0.3, 0.85, ST, '#f2f2ee'),             # white column
]), rough=0.7, metres=(BAY, ST))
roof_p = material('gds_roof', tex_tiles('gds_roof', '#7d5643', row=0.3, col=0.25), metres=4)
roof_f = material('gds_flat', tex_facade('gds_flat', 6, 6, [(0.5, 5.5, 0.6, 2.4, '#243049'), (0.5, 5.5, 3.6, 5.4, '#243049'), (0.5, 5.5, 1.48, 1.52, '#5d6a80'), (0.5, 5.5, 4.48, 4.52, '#5d6a80')], base='#8d918c', ppm=32, var=0.06), rough=0.5, metres=(6, 6))
panel = material('solar', color='#1f2a44', rough=0.25, metal=0.4)

walls, roofs = import_shell('gds')
walls.data.materials.append(facade)
split_roof_materials(roofs, roof_p, roof_f)
eave_strips(roofs, roof_p)

# solar panel fields on the larger sloped faces facing south-ish (thin slabs 8 cm above the roof)
import bmesh as _bm
bm = _bm.new(); bm.from_mesh(roofs.data); bm.faces.ensure_lookup_table()
pb = _bm.new()
for f in bm.faces:
    n = f.normal
    if abs(n.z) > 0.97 or n.z < 0.3 or n.y > -0.2 or f.calc_area() < 60: continue
    c = f.calc_center_median(); t = Vector((-n.y, n.x, 0)).normalized(); b = n.cross(t).normalized()
    for k in (-1, 1):
        o = c + n * 0.1 + t * (k * 3.2)
        q = [o + t * a + b * bb for a, bb in ((-2.6, -1.6), (2.6, -1.6), (2.6, 1.6), (-2.6, 1.6))]
        if all(f.normal.dot(v - f.verts[0].co) > -0.5 for v in q):
            pb.faces.new([pb.verts.new(v) for v in q])
bm.free(); obj_from_bm('solar', pb, panel)

out = os.path.join(ROOT, 'assets', 'landmarks', 'gds.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    P = os.path.join(B, 'preview')
    preview([(os.path.join(P, 'gds_a.png'), (80, -85, 30), (0, 0, 6), 26), (os.path.join(P, 'gds_b.png'), (-85, 70, 30), (0, 0, 6), 26),
             (os.path.join(P, 'gds_c.png'), (30, -60, 4), (0, -10, 8), 30)])
