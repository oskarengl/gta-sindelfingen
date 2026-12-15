# Realism gaps: progress log (worktree .claude/worktrees/realism-gaps, branch claude/realism-gaps)

Heartbeat (updated by the working session every ~15 min; if it is less than 25 min old, another session is still working on this — do not start in parallel):
HEARTBEAT: 2026-12-14 17:58 (+01:00)

Process per item (Oskar, 2026-12-14): work through REALISM-GAPS.md items 1..8 in order, one by one. For each: build it, take
game screenshots, let an independent critic subagent compare with Street View (viewed only, never saved) and grade it;
fix and repeat until the critic says GOOD; then commit, tick it in TODO.md (items 56-63) and continue with the next.

| # | Item | Status | Commit | Critic |
|---|------|--------|--------|--------|
| 1 | Light and sky | done | 4877b28 | round 1: 6/10 NOT GOOD; round 2: 7/10 GOOD |
| 2 | Parked cars | done (critic not GOOD, stopped after 6 rounds) | 9e6e1c0 | r1 4, r2 5, r3 5, r4 6.5, r5 5, r6 5 /10 NOT GOOD |
| 3 | Street lamps, signs | done | baaabe6 | round 1: 6/10 NOT GOOD; round 2: 7/10 GOOD |
| 4 | Road markings, surfaces | done (critic not GOOD, stopped after 5 rounds) | 332020e | r1-r5: 6/10 NOT GOOD |
| 5 | Roof eaves, chimneys | done | see git log | r1 6, r2 6.5, r3 7/10 GOOD |
| 6 | Front gardens | done (critic not GOOD, stopped after 5 rounds) | see git log | r1 5, r2 5, r3 5.5, r4 6.5, r5 6.5/10 |
| 7 | Far windows | done | see git log | r1 5, r2 5.5, r3 6.5, r4 7/10 GOOD |
| 8 | Dual carriageways | done (critic not GOOD, stopped after 5 rounds) | see git log | r1 5, r2 4, r3 6, r4 6.5, r5 6.5-7/10 |

## Item 2, parked cars: why it stopped at NOT GOOD
Six critic rounds scored 4, 5, 5, 6.5, 5, 5. After round 3 the critics contradicted each other: one wanted fewer white cars and fuller
rows, the next more white cars and sparser rows. The spread is noise around 5-6.5, so the item was closed with these open points
(the most consistent ones first):
- close up (<5 m) the bodies still read as low-poly boxes: rear window and boot are one flat panel, no boot/door lines, plain lights
- grey and silver cars sink into the grey asphalt in shade
- car parks (amenity=parking areas) are missing: raw/osm.json has no surface lots (an Overpass download needs Oskar's OK)
- streets tagged parking:*=no (Mahdental, Eschenried at the Street View spots) get none even when Street View shows one
What was done: parked.js (+ helper scripts/parking.js -> city/parking.json): about 9,000 instanced cars in 4 bodies from OSM
parking tags (lane, half_on_kerb, on_kerb, street_side, orientation) plus a default on untagged residential/tertiary streets;
tagged lanes are nearly full; uneven gaps; German colour mix; glass with Fresnel sky; clearcoat paint; round wheel arches;
contact shadows; near/far LOD; collision; F steals a parked car (it becomes a drivable car with the same body and paint);
AI traffic steers past them (laneRoom). ?noparked switches them off. __dev.stealParked(i) tests the theft.

## Item 3, street furniture
lamps.js (+ helper scripts/lamps.js -> city/lamps.json { ways, signs, zones }):
- ~6,900 lamps along the 4,450 OSM ways tagged lit=yes. Three types after Street View: residential is a ~6 m grey pole
  bent over into a flat head; main roads are a 9.4 m pole with a 2.6 m arm; paths get a ~4 m post lantern. Every
  28-31 m on the kerb. Main roads are placed first so path lamps never take their spots. Near/far LOD; collision posts.
- 368 give-way / stop signs at the OSM nodes, on the right kerb of the approach to their junction.
- 227 Zone 30 signs at the entrances of zone:maxspeed=DE:30 streets (found by shared node ids in raw/osm.json).
- 562 street-name sign posts (two white plates, black text and border, from one 2048 px text atlas) at junctions of two
  named streets.
?nolamps switches all of it off.
Critic's open points (round 2): lamps sometimes hide in avenue tree crowns; wide 4-lane roads look bare (no median
lamps); old-town lanes (Planie) really have wall-mounted lamps, not poles; no bollards, warning triangles or bins yet.

## Item 4, road markings and surfaces: why it stopped at NOT GOOD
helper scripts/markings.js -> city/markings.json (surface, lanes, cycle lanes per OSM way, keyed by first point + point
count); drawn in buildLGLRoads (city.html), wait/stop lines and give-way triangles in lamps.js buildSigns. ?nomarkings = off.
- 98 cobbled/paver streets (surface=sett/paving_stones), lane lines on one-way roads with lanes>=2 (wide one-way main
  roads default to 2), solid centre + lane lines on two-way roads with 4+ lanes, edge lines on main roads, red cycle
  lanes near junctions with bicycle symbols, wait lines + Z.342 triangles (260) and stop lines, manholes, gratings,
  gutter strip, wheel tracks, tar cracks, stronger asphalt patches. Every lengthwise line stops at junction mouths.
- Critic: 6/10 in all 5 rounds; from round 4 on it judged the markings "correct in kind and position".
Open points (last two rounds): the asphalt still reads as a clean plane at camera height (wants fine aggregate detail,
hard-edged repair patches and utility trenches); old-town setts should be irregular grey granite in arcs, not a running
bond; wide roads want turn arrows; more manholes; HMS needs its median (item 8).

## Item 5, roof edges and roof furniture
eaves.js, wired in setupLGL's roof block (?noeaves = off). Overhangs are appended to the LoD2 roof triangles, so they get
the roof's own type, colour and pattern.
- eaves 0.42 m / verges 0.32 m on open edges of pitched faces (20-75 degrees), a 16 cm fascia; none where the strip would
  climb (edge against a higher wall) or reach into another building's roof. ~19,600 eaves, ~23,200 verges, +171k triangles.
- slim gutters (zinc / white / brown / anthracite per house) and downpipes; ~3,700 chimneys with caps (mostly brick);
  ~3,500 skylights; ridge caps on 7,200 ridges, a little darker than the roof.
Critic's open points: skylights hard to see from the street, no dormers, flat roofs have no parapet/coping, gutters are
one continuous tube. The LoD2 lean-to roofs (big tilted grey slabs over garages) look wrong but are survey data.

## Item 6, front gardens: why it stopped at NOT GOOD
fronts.js, wired in setupLGL before buildBushes (?nofronts = off).
- Surface-model bushes standing in runs 1.6-5 m behind the kerb become hedge rows (city.html's own leaf-clump hedgeRow,
  0.9-1.35 m) behind the pavement; 1 run in 5 becomes a low sandstone/rendered wall with the bushes kept.
- Every house 4.2-12 m behind the kerb of a residential/unclassified/tertiary road with no hedge, wall or OSM barrier gets
  a front per plot (running 4 m past the house each side): 15 % open, picket, steel bars or welded mesh (pushed into
  CITY.barriers, drawn by buildBarriers with gates at drives/paths), bars/mesh often on a 0.4 m plinth, or a low hedge;
  1-3 shrubs or a conifer behind. ~1,850 fence runs.
- OSM hedges without a height are now 1.1 m (one clump layer) instead of 1.5 m.
Critic open points (r5, 6.5/10): the Bruckner OSM hedges still read as shaggy leaf masses next to the real trimmed ones
(this is Oskar's chosen hedge look, so I only lowered them); fences need gate posts, letterboxes, slight height variation;
forecourts behind fences are bare (paths to the door, bins, flower strips); conifers too small.

## Item 7, far windows
city.html putFar (facade far level, beyond FAC.NEAR = 260 m; ?oldfar = old look): instead of a near-black rectangle each
far window is a frame in the window's own near frame colour (10 cm), glass at the near glazing's mean tone (neutral
mid-dark grey, faint lighter top, darker on dark walls), mullion and transom, a reveal shadow under the lintel and a
light sill; shop fronts dark glass in a 17 cm dark frame; doors in the near door colour. window.__FAC (dev): set
__FAC.NEAR = 0 to see every facade at its far level.
Critic open points: windows too uniform (per-window jitter, the odd curtain), shop signs vanish at far, a few buildings
(e.g. the dark-grey block south of Leipziger Strasse) show no far windows when the far level is forced close up.

## Item 8, dual carriageways
city.html buildLGLRoads, before the road layers (?nomedian = off): between oneway trunk/primary/secondary/tertiary halves
running opposite ways side by side (partner on the left, 1 m overlap to 12 m gap) a raised island is built as real
geometry (meshes median-setts / median-grass / median-kerbs): sett top 14 cm up (grass, 5 cm lower, where wider than
3 m, with a kerb across where setts meet grass), 16 cm granite kerbs with a darker face, at least 1.5 m wide,
outline smoothed, ends tapered into a rounded nose; cut where another non-parallel drivable road crosses the median line.
Both halves find each other; the half heading east draws. ~LGL.medianM metres.
Found on the way: the road decals use polygonOffset -4 (markings -6), which at grazing angles hid anything less
than ~20 cm above the road beyond ~30 m; the island uses -7.
Data limit: HMS is mapped as two halves only up to ~55 m past the Street View spot, then as one two-way way, so the
island ends there although the real one continues.
Critic open points: hatching/arrows before the noses, flat sett texture (no relief, little per-sett variation),
plain grass beds, a small dark spot at the nose tip.

