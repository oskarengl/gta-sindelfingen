# Blender landmark models

Landmarks are modelled as Python scripts run in headless Blender (4.5 LTS, portable copy in
`C:\projects\tools\blender\`), exported as GLB to `assets/landmarks/` and placed by `glbLandmark()` in city.html.

    blender --background --factory-startup --python-exit-code 1 --python blender/martinskirche.py

- `lib.py`: shared helpers (generated textures, boxes/prisms/gable roofs/apses/pyramids, boolean window cut-outs
  with glass and stone surrounds, world-scale UVs, GLB export, Eevee preview renders into `blender/preview/`).
- Coordinates: Blender X = east, Y = north, Z = up; origin = the LGL building centre `c` at ground height `g`
  (from city/buildings.json). `ref/` holds the LoD2 shell of the building for plan and heights.
- Textures are generated with numpy (no photos). Loop: write script, render previews, look, fix, then check in game
  and with the photo critic (max 2 rounds).
