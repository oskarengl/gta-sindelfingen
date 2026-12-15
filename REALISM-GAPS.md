# Biggest realism gaps: city.html vs. Street View (2026-12-14)

Method: 12 game views at eye height (1.7 m) along real streets, all facades built (`__dev.flushDefer()`), compared
with Google Street View at the same spot and heading for 8 of them: Richard-Wagner-/Brucknerstraße, Wurmbergstraße,
Böblinger Straße, Hanns-Martin-Schleyer-Straße, Mahdentalstraße, Leipziger Straße, Eschenriedstraße, Planiestraße,
Obere Vorstadt. Our game shots: `shots/realism/`. Street View was only viewed, not saved.

The good news first: building shapes, heights, roof shapes, street layout, slopes and trees already match reality
well (Obere Vorstadt is almost a 1:1 match). The gaps are not in the geometry. They are in **light, street clutter
and road surface**: things that appear in every frame.

Ranked by realism gained per hour of work (best first):

| # | Gap | Seen in | Effort | Why it matters |
|---|-----|---------|--------|----------------|
| 1 | **Light and sky** | every frame | S | Flat sky colour, no clouds, no tone mapping. White walls read dull beige-grey. |
| 2 | **No parked cars on streets** | 8/8 Street View spots | M | Real streets are lined with cars. Ours are empty, which reads as "game". |
| 3 | **No street lamps, signs or poles** | 8/8 | S–M | Every real view has lamp posts, traffic signs, street-name signs and bollards. |
| 4 | **Road markings and surfaces** | 7/8 | S–M | Missing edge lines, stop/give-way lines, cycle lanes, manholes; old-town setts drawn as asphalt. |
| 5 | **Roofs end flush with the walls** | all houses | M | No eaves overhang, gutters or chimneys, so houses look like boxes. |
| 6 | **Front gardens are wild bush blobs** | residential streets | M | Real front gardens are trimmed hedges, low walls, fences and lawn. |
| 7 | **Distant windows are black holes** | far facades | S | Real glass reflects the sky and is mid-grey. Ours is near-black from ~260 m. |
| 8 | **Dual carriageways have no median or lanes** | HMS-Str., big roads | M | Oneway halves get no markings and no median between them. |

## Details

### 1. Light and sky (small, biggest win)
- Today: `SKY = 0xa8cbe9` flat colour; fog in the same colour; `HemisphereLight 1.9` + `sun 2.6`; no
  `renderer.toneMapping`. Clouds exist only on the title-screen SVG.
- Street View: a deep blue sky at the top fading to a pale hazy horizon, with cumulus clouds. Sunlit render is
  almost pure white, and shade is clearly bluish and darker. Contrast is much higher than ours.
- Do:
  - a sky dome shader: zenith→horizon gradient, a few soft cloud layers (noise), a sun glow;
  - fog colour = horizon haze colour, not the zenith colour;
  - `ACESFilmicToneMapping` (or AgX) with tuned exposure; less hemisphere light, more sun, so the sun side is bright and the shade is cooler;
  - a cheap baked AO term: darken the lowest ~0.8 m of walls and the ground right next to walls (vertex colour, no SSAO, since the target is the UHD 630).
- Cost: shader + a few constants, with almost no frame cost. Check the restyled landmarks still look right under the new exposure.

### 2. Parked cars along streets (already on the open list)
- Data: 1385 OSM highway ways carry `parking:*` tags (`lane` ~300, `street_side` ~190, `half_on_kerb` ~20,
  `no` ~950). Where untagged, use a heuristic: residential/living_street get one side, keep 8 m clear of junctions
  and gaps at driveways (where a building entrance or service road meets the street).
- Real fleet colours are mostly grey, black, white and silver, with few bright colours. Use the existing car models,
  instanced. Make them stealable later, using the dealer cars (`spawnParked`) as the pattern.
- Also car parks: the OSM parking areas in `green.py` could get cars in rows (the aerial photo shows how full they are).

### 3. Street furniture
- Lamp posts every ~30–35 m along roads, alternating sides on wide roads, on the kerb. Use two or three real
  Sindelfingen types (check Street View: slim grey poles with a flat LED head on main roads, older post-top lanterns
  in residential streets). OSM `lit=yes` is on 4954 ways and can decide where lamps stand.
- Signs: street-name signs at every junction (white with black text, on a pole), give-way and stop signs from road
  ranks, "Zone 30" signs at entries to residential areas, red-white bollards and posts.
- All instanced, so the frame cost is small.

### 4. Road markings and surfaces
- Today only primary/secondary/tertiary roads get centre dashes, and only if they are not oneway (`!r.o`).
- Add:
  - solid edge lines on main roads, plus stop/give-way lines where a minor road meets a major one;
  - cycle lanes from OSM `cycleway:*` tags (Mahdentalstraße and Leipziger Straße have them, with red crossings at junctions);
  - parking-bay markings where `parking:*=lane`;
  - manhole covers and drains as decals;
  - tar-seal crack lines and slight colour patches on the asphalt.
- Surfaces: OSM has `surface=sett` / `paving_stones` on ~80 streets (living_street, residential, service, pedestrian).
  Planiestraße and the old-town lanes are cobbled in reality but asphalt in game. Use the existing paving shader for them.

### 5. Roof eaves, gutters, chimneys
- LoD2 roofs stop exactly at the wall line. Real houses here have 30–60 cm eaves and gable overhangs with a dark
  fascia board and a gutter, and the overhang casts a shadow line on the wall.
- Do: extrude pitched roof edges outwards (eaves and verge), add a thin fascia and gutter strip. Put instanced chimneys
  (and the odd satellite dish) on house roofs, one per house near the ridge.

### 6. Front gardens
- `bushes.bin` puts soft round bushes along most residential street fronts. Street View shows trimmed rectangular
  hedges (often thuja or privet), low sandstone walls, wooden or metal fences, and small lawns.
- Do: bushes within ~3 m of a street edge, on the house side → trimmed box hedge (reuse the hedge builder), sometimes
  a low wall or fence instead. Keep free-form bushes deeper in the garden.

### 7. Far windows
- Near facades (<260 m, `FAC.NEAR`) look good: frames, shutters, sills. Far ones are near-black rectangles, which read
  as holes. Lift the far glass to a sky-reflecting mid blue-grey with a little fresnel, and add a pale frame line.

### 8. Dual carriageways and multi-lane roads
- Roads like Hanns-Martin-Schleyer-Straße are two oneway ways. They get no markings, and the gap between them is ground.
  Real roads here have a kerbed median (cobbled or grass), lane lines and turn arrows. Use OSM `lanes`
  (on 1457 ways) to draw lane lines on oneway halves, and fill the median strip between paired halves.

## Lower ratio (later)
- More Fachwerk in the old town. It needs a per-building Street View check, which is slow but valuable around the Marktplatz.
- Balconies on apartment blocks (Leipziger Straße, Böblinger Straße): big visual gain there, but medium effort and only in some areas.
- Haze and hills on the far horizon beyond the data edge (the flat green `far` plane).
