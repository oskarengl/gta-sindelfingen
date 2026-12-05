"""Klosterseehalle Sindelfingen (event hall by the Klostersee park; LGL spCh4): low, spread-out hall. A ground storey
of dark-framed glass and dark brown panels runs round it; above it sits a light grey cladding band. Shallow, pale
metal roofs step up to a raised middle part (9.9 m). The building is reached across the park lawn from the north-west.
Refs: Commons "Klosterseehalle Sindelfingen 01 / 05 / 13" (viewed, not saved). Shell: ref/klosterseehalle_lod2.obj.
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

reset()
B = os.path.dirname(os.path.abspath(__file__))
BAY = 2.5
facade = material('ksh_facade', tex_facade('ksh_facade', BAY, 8.0, [
    (0.0, BAY, 0.0, 0.45, '#5a4636'),            # dark brown plinth
    (0.12, BAY - 0.12, 0.45, 3.05, '#3e4a52'),   # glass
    (0.12, BAY - 0.12, 1.2, 1.27, '#4b3a2e'),    # transom
    (0.0, 0.12, 0.45, 3.05, '#4b3a2e'),          # mullion
    (BAY - 0.12, BAY, 0.45, 3.05, '#4b3a2e'),
    (0.0, BAY, 3.05, 3.5, '#6b5544'),            # brown lintel band
    (0.0, BAY, 3.5, 8.0, '#d9dadb'),             # light cladding above
    (0.0, BAY, 3.5, 3.56, '#bfc1c2'),
    (1.22, 1.28, 3.5, 8.0, '#c7c9ca'),           # panel joints
], ppm=48), rough=0.6, metres=(BAY, 8.0))
roofm = material('ksh_roof', tex_facade('ksh_roof', 0.6, 4.0, [(0.0, 0.04, 0, 4.0, '#a9adb0')], base='#c9cccd', ppm=40, var=0.02), rough=0.45, metal=0.35, metres=(0.6, 4.0))   # standing-seam metal
flatm = material('ksh_flat', tex_facade('ksh_flat', 0.6, 4.0, [(0.0, 0.04, 0, 4.0, '#a4a8aa')], base='#bfc2c3', ppm=40, var=0.02), rough=0.5, metal=0.3, metres=(0.6, 4.0))

walls, roofs = import_shell('klosterseehalle')
walls.data.materials.append(facade)
split_roof_materials(roofs, roofm, flatm)
eave_strips(roofs, roofm, out=0.9, inn=1.8, rise=0.5)

out = os.path.join(ROOT, 'assets', 'landmarks', 'klosterseehalle.glb')
export_glb(out)
if 'nopreview' not in sys.argv:
    P = os.path.join(B, 'preview')
    preview([(os.path.join(P, 'ksh_a.png'), (-70, 60, 18), (5, 5, 3), 30), (os.path.join(P, 'ksh_b.png'), (80, -70, 30), (8, 8, 3), 30)])
