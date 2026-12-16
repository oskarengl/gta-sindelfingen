# To-do (city.html) — from Oskar's play-test, 2026-12-06

Work through these one at a time, top to bottom. Tick them off here and note the commit.
"Shop session" = the shop-facades session (branch `claude/shop-facades-33ceca`). It owns shops.js, so shop and prop items go there.

## A. Roads you get stuck on (do first: they break driving)
- [~] 1. (`093e234`: probably the underpass junction, see 4. Oskar please check whether light patches remain) **IKEA entrance junction** (near Gottlieb-Daimler-Schule 2): lighter "Google ground" patches lie over the road and the car gets stuck. Make the road run cleanly through.
- [x] 2. (`093e234`, Wilhelm-Hörmann-Straße: deck + railing, car drives over) **Bridge from the Stadthalle car park towards Hotel Klostersee**: a piece of ground texture lies over the road and you can't drive through. It should be a plain road bridge over the stream (railing, stream passes underneath in a pipe or culvert), drivable.
- [~] 3. (the service bridge SW of IKEA really is 4 m wide in OSM; it now has a deck + railings) **IKEA bridge**: the road suddenly gets thin on the bridge.
- [x] 4. (`093e234`: Rudolf-Diesel-Straße passes under in a tunnel with a lid; turning lanes on top; real portals/walls could be nicer) **IKEA crossing underpass**: the road from the GDS towards IKEA dips under the crossing in the middle (tunnel), and turning lanes on the left and right stay at street level. Build it like the real thing (check Street View).
- [x] 5. (all 137 OSM bridges get decks, 79 with visible structure; 4 underpasses; the ground under every road + footpath is now levelled to the road's smoothed profile, so the photo ground no longer pokes through; `?noflatten` = old) **Check everywhere** for ground artifacts over roads that block cars.

## B. Ground
- [x] 6. (lawns, meadows, gardens, sports turf: grass blades and the ground under them use our own even green near you, the photo only shades it slightly) Grass and the aerial-photo ground show through each other in many places. Pick one per spot (usually our own ground).
- [x] 7. (new `helper scripts/thin_trees.py`, also run by green.py: 2655 duplicate peaks of one crown removed, OSM register trees always kept; crowns no wider than the gap to the next tree. The trees in front of the Stern-Center are real (36 in the city's tree register): they stay, the bus station comes in item 12) Too many trees in places. Trees only where they really are (for example in front of the Stern-Center).

## C. Water
- [x] 8. (all 66 OSM stream stretches, 19 km: Schwippe, Sommerhofenbach, Goldbach, Dachsklingenbach, Schneckenklinge …; each line is moved into the real hollow within 6 m, the water runs downhill in a carved bed with banks, a fine photo-textured bank strip makes the narrow channel visible, the current carries you (and floating cars), grass doesn't grow in it, concrete pipe mouths + headwalls where it goes under a road (62), small bridges where footpaths cross (7). `?nostreams` = off. Open: the water shader is a bit glary; streams whose OSM line is >6 m off stay off) **Streams everywhere** in Sindelfingen (research names/courses: Schwippe, Sommerhofenbach, Goldbach …; follow the long hollows in the terrain): flowing water that slowly carries you, bridges and pipes where roads cross.
- [x] 9. (the Sommerhofenbach through the park now runs in its hollow beside the paths and goes into a pipe at the paths/road; paths are levelled so they no longer dip into the ditch. Paths that cross an open stream get a footbridge) **Park near the Feuerwehr**: the footpath dips through the ditch; it should cross on a small bridge.

## D. Traffic infrastructure
- [x] 10. (new `infra.js`: 34 km of track with ballast, sleepers, rails, overhead-line masts and wire, bridge slabs; 104 rail signals, 89 point motors, 37 level crossings whose barriers close when a train comes; two 3-car S-Bahn trains run the 7.1 km main line Maichingen Nord – Maichingen – tunnel – Sindelfingen, stopping 22 s at each station, and push people/cars aside. Open: trains don't yet stop for the Goldberg branch; signals always show green) **Railway**: real tracks along all lines through Sindelfingen (near the Stern-Center, etc.) with a few trains, signals, switches and signs.
- [x] 11. (319 traffic lights from OSM with a real 50 s two-phase cycle, 466 pedestrian lights at 233 signal crossings with the dashed ford markings, 75 zebra crossings. `INFRA.lightState(x, z, heading)` is ready for AI cars to obey, but they don't yet) **Traffic lights** everywhere real ones exist (OSM `highway=traffic_signals`, crossings), plus zebra crossings and pedestrian crossings.
- [x] 12. (Sindelfingen ZOB from OSM: 11 bays with islands, canopies, glass walls, benches and H signs, 6 buses waiting; trees on the bus station removed. Also all 224 bus stops in town got H signs, with shelters where OSM says so) **Bus station in front of the Stern-Center** (ZOB): stops, shelters and buses instead of trees.

## E. Buildings and places (looks first, but build them so they can work later)
- [x] 13. (the long hall LGL spBN2 gets 12 red sectional gates on the yard side, red bands, FEUERWEHR SINDELFINGEN lettering, the hose tower red with 112; two fire trucks drive out of gates 3 and 6 with blue lights, wait and back in; the yard conifer is a Christmas tree with fairy lights and a star) **Feuerwehr**: looks nothing like it yet. Real look: red, garage doors on the ground floor. Later fire trucks drive in and out. (Probably no tree in front, or only a Christmas tree.)
- [x] 14. (all 3 OSM cemeteries: hedge round the edge with gaps at paths, ~19800 graves in rows lined up with the path grid - stones, crosses, planted beds, flowers, red grave candles - low hedges between fields, bushes; stones and hedges are solid. 0.4 s at load, ?nocemetery skips it) **Cemetery next to the Feuerwehr**: hedges, bushes, graves and paths, not an open lawn you can drive through.
- [x] 15. (2026-12-07, `45bdd28` `c9e4659` `0cae0d6`: real 3D channel letters - red STERN with the yellow star on the N and the green C E N T E R band, on the curved bus-station glass and at the NE tip; CINEMAXX on both pylons and the entrance canopy; old floating planes removed. Independent photo critic: GOOD 8/10 after 3 rounds) **Stern-Center**: the sign says only "Stern" ("Center" is missing), the logo doesn't match the real one, and the lettering floats detached from the building. The Cinemaxx logo should be visible like in reality. (Shop session or here)
- [x] 16. (SB-Waschpark: the two LGL canopies spJad/spJag become 4 open bays - slab, posts, roof with blue SB-WASCHPARK fascia, frosted partitions, coin machine and swivelling hose boom; plant room spDox restyled. On foot at a machine: E = coin (1 $, first wash free) and SCHAUM/SPÜLEN, hold Space = spray; foam sticks to the car, rinsing it off -> "Blitzsauber!". window.__WASH) **Car wash** opposite Gottlieb-Daimler-Schule 2 (IKEA side): currently a grey block. Make it a self-service car wash where you get out, put in a coin and spray your car.
- [x] 17. (2026-12-07, `cc30cde` `b5a92d5`: full restyle of LGL spz0G (`kfcSindelfingen()`, from the 2025 Commons photos): red corner tower with Colonel panels, red italic channel letters on white walls, grey-lilac cladding, KFC/DRIVE pylon, black totem, flags, umbrellas; the painted shops.js facade is gone. Independent photo critic: GOOD 7.5/10 after 2 rounds) **KFC** nearby: true to the original. (Shop session)
- [x] 18. (Kaman Autohaus next to the car wash: ~64 parked game cars in double rows with aisles on the yard and a row facing the street; real cars without a driver, so F steals them. Uses the game car models, so they will look better once item 29 improves the cars. ?nodealer skips) **Car dealer** nearby: real 3D cars on the lot instead of the flat photo. (Later usable)
- [x] 19. (2026-12-07, `29d4e34` `6ea2781`: the "huge building" was LGL block spJyZ, demolished - the 2025 aerial and OSM show an open square. New `GONE` set in city.html hides it, its shadow and its collision walls. The truck (shop branch) now faces the square on a gravel pitch with awning, tables, chalkboard, string lights, a van and two pop-up tents. Critic: GOOD 7/10) **Salva's Curry-Truck** is a huge building; it should be a food truck. (Shop session)
- [x] 20. ("Schaltwerk Stadtpark", LGL spB7s: concrete walls, a grey steel door with louvres and the yellow high-voltage sign, roof lip, and bubble-letter graffiti pieces with drips plus tags on every wall) **Transformer box in the park** near the Feuerwehr: a nicer box with the graffiti.
- [x] 21. (not in OSM; placed on the light square in the aerial photo at (393.5, -185.5), 7 m from the tree between the car park and the hall: in-ground, black mat, blue padding, the mat dips on landing; walk on and you bounce ~1.6 m, hold Space on landing to go up to ~5 m. window.__TRAMP) **Trampoline** near the Stadthalle (square between the car park and the hall, near a tree): a working trampoline.

## F. Places that matter to Oskar: extra detailed, accurate to reality and good-looking
- [x] 22. **Vordere Halde 18** (done: `vordereHalde18()`, white block, glass-block stair mosaic, ochre end, brown roof, shutters, "18" sign)
- [x] 23. **Brucknerstraße 20** (done: `brucknerstr20()`, white flats, grey stair bay with entrance, roller shutters, dark brown roof, street hedge)
- [x] 24. **Gottlieb-Daimler-Schule 2** (done: `gds2School()`, white block with ribbon windows and external blinds, entrance porch with X-doors and sign, roof railing, boulders on the forecourt)
- [x] 25. **Realschule am Goldberg** (done: `realschuleGoldberg()`, washed concrete, red top ribbon, white middle ribbon, glazed ground floor behind red columns, LGL canopy block replaced by slab on red columns, fire stair)
- [x] 26. **Königsknoll-Grundschule** (done: `koenigsknollSchool()`, white cubes, upper ribbon with blinds, glazed ground floor behind pillars, stone arch sculpture, red rope pyramid)
- [x] 27. **Freibad** (outdoor pool) (done 2026-12-06: `freibadSindelfingen()`, pools placed where the aerial photo shows them: 50 m pool with 8 lanes, lane ropes, starting blocks and backstroke flags; diving pool with a white 10 m tower (1/3/5/7.5/10 m) and 1 m + 3 m springboards; free-form fun pool with a wide slide and a water mushroom; kids' pool with sun umbrellas; orange tube slide down the hill into a landing pool. Photo trees and bushes inside the pool terraces are dropped at load (`poolClear`). You can't swim yet: the pool edges are walls. `__FB` = what was built)
- (his list may continue: add more addresses here)
- [x] 28. **Roofs in general** (done 2026-12-06, first pass: roofs whose aerial photo is covered by trees or deep shadow (~390 of 7600) get our own roof - shader tiles on pitched faces, gravel on flat ones - in the roof's real colour snapped to a roof palette. `?photoroofs` = old look, `__ROOFS` = list. Not caught yet: a few pale grey-green roofs, e.g. by Ziegelstraße): the aerial-photo roof texture and our own walls sometimes don't go together. Where it looks bad, build our own roof instead.

## G. Last item, but important
- [x] 29. **The player's car** (done 2026-12-06: no "realistic cars" work found on this PC, so `makeHeroCar()` builds a sporty coupé: curved body with wheel arches, clear-coat paint with sky reflections, dark glasshouse, 10-spoke alloys, red callipers, LED lights on the body surface, light bar, exhausts, BB plates. `?oldcar` = old Kenney car, `__HERO.paint("#hex")` recolours) still looks like the first version (coloured blocks stuck together). It needs a lot more attention: it should look cool and good, since you see it all the time. (Check first whether the "realistic cars" work from the other chat already exists somewhere.)

## H. Oskar's requests, 2026-12-07 evening
- [x] 30. **Swimming in the lake and the Freibad.** The pools are real water now: 50 m pool 2 m deep, diving pool 4.5 m, fun pool 1.35 m, kids' pool 0.45 m, slide landing pool 1.3 m. The ground photo is cut away inside them (`terrainHoles`), and their walls are tiled with a dark band at the waterline. The pool edges are no longer walls: you walk in, and when it's deep you lie flat and swim (crawl). When you stop you tread water upright, and at the edge you climb back out onto the deck. The decks themselves are walkable at their real height (`fbGround`). The Klostersee was already deep enough (up to 2.2 m, 83 % swimmable) and uses the same swimming.
- [x] 31. **AI cars obey traffic lights and give way.** New `INFRA.lightAhead(x, z, h)` returns the light a car is driving towards and its distance. Cars stop about 3.5 m before the pole on red, and on yellow when there is room to stop. They give way to crossing cars from the right (rechts vor links), to the player, and to cars already moving through the junction. Test: 80 s of traffic at the busiest junction, with no car running a red light and cars queueing and driving off on green.
- [x] 32. **Water looks better** (photo critic, 3 rounds: lake 8/10, pools 7.5/10, VERDICT GOOD). Lake:
  - murky olive colour that varies with depth (the surface is subdivided and knows the depth at each point)
  - fake mirror image of the banks: low reflected rays see a dark, ragged tree line, steeper ones dimmed sky; steep Fresnel, so looking down shows murky water, not a grey sheen
  - small sun glints
  - broad, slow ripples that calm with distance
  - the surface reaches 1.5 m past the map outline and fades out over that rim (no hard edge)
  - no navy tree shadows on the water
  - photo-water on the dry bank is now muddy green (`lakeBanks`)
  - dense reed clumps in runs along the banks
  - muted lily pads with fewer flowers

  Streams: Schlick reflection, no broad glare. Pools:
  - paler water and 25 cm lane lines
  - red/white rope floats
  - moving caustics on the floor and walls
  - neutral deck tiles; water tinted by depth (dive pool darker and more opaque)
  - swimmer lies flat, rolls side to side, back at the surface
  - the pool building next to the 50 m pool has its own gravel roof
- [x] 33. **Freibad diving tower like the photos, and you can use it.** White concrete A-frame: an upright column with a slanted strut, 10 m, 7.5 m and 5 m platforms on the land side, two 3 m platforms with blue boards, small wedge brackets, light railings and the blue discs on the legs (`DIVE` / `towerAt` in city.html). You can climb it: steel stairs go up behind each level, railings keep you on, and you can only step off the front. Walk off an edge to jump, Space to hop, Shift while running off for a head-first dive. You fall with real gravity, land with a splash ("Platsch! 10 m") and plunge up to 2.6 m into the 4.5 m pool. The old LGL block under the deck (spz8P) is removed; its walls blocked the tower. Photo critic, 3 rounds: 8/10, VERDICT GOOD.
- [x] 34. **Slide: light blue and open on top, and rideable.** It follows the real path down the hill (traced from the aerial photo). It starts with a short dark-blue closed tube at a steel start platform with steps, then becomes an open light-blue chute with pale rims and a film of water, on steel legs, and ends in the landing pool next to a small water mushroom. Walk into the start to ride it (`SLIDE` / `slideRide`): about 10 s, up to about 7 m/s, with spray, and you are thrown into the landing pool at the end. Photo critic, 3 rounds: 8/10, VERDICT GOOD.

## I. Oskar's play-test, 2026-12-08 (builder + critic per item; report back when all are done)
Ground and roads (fundamental):
- [x] 35. **The car sinks into the ground**: at the spawn next to Evan's kebab (tree bump), beside and also on many roads, a large part of the car goes under the surface. The car must ride on whatever surface you see (grass may give a little).
- [x] 36. **Road checker tool**: check every road for whether a car in the middle of it can drive safely (no steps, no sudden bumps, no roads that aren't flat any more where bridges cross).
- [x] 37. **Zebra crossings flicker** between white and the paving texture. Make the ground layering uniform once and for all.
- [x] 38. **Too many paving tiles**: most pavements are asphalt behind a kerb. Keep the stone tiles only on the Marktplatz and similar squares.
- [x] 39. **Blocky edges**: grass meeting pavement makes square, blocky shapes.
Camera and car:
- [x] 40. **See-through camera**: anything between the camera and the player (trees above all, e.g. when you drive over/under them) must fade out so you always see ahead.
- [x] 41. **Player car too futuristic** (all-glass top). Make a normal car: a modern-ish, slightly old-school Mercedes saloon (not a sports car).
Bridges, underpasses, crossings:
- [x] 42. **IKEA stream bridge**: the water goes under the road but there is a gap where the bridge should be, and old Google ground lies on top. You can't cross the road between IKEA and Gottlieb-Daimler-Schule 2.
- [x] 43. **IKEA crossing underpass** works but looks awful: textures in the wrong place, the car turns road-textured inside, the road is lumpy. Design the whole junction properly in 3D.
- [x] 44. **Tunnel** looks hideous: trees inside, a mess of textures.
- [x] 45. **Footbridges laid on top of roads/rails**: the footbridge over the rails at Hans-Martin-Schleyer-Straße (station / sports arena) must be high so trains pass, with no trees on it; no trees between rails (bushes at most). Check every footbridge over a road or rail.
- [x] 46. **Traffic lights standing in the street**: put them on traffic islands or the kerb, as on the maps.
Marktplatz and shops:
- [x] 47. **Apotheke am Marktplatz** shows the old and the new version at once (z-fighting). Find every such duplicate.
- [x] 48. **Marktplatz trees** have round beds with benches around them; now there are only trees. Make the Marktplatz as good as possible (heart of the city).
- [x] 49. **Weekly market** on the Marktplatz: nice realistic stalls, sellers and buyers; stalls can be run over.
- [x] 50. **Tiefgarage Marktplatz**: a real multi-storey underground car park, like the original, with its entrances (near the Marktstüble, and next to the library).
- [x] 51. **Evan's kebab**: textures fight, the fixtures have a blue bar through them, the kebab spit is in an odd place. Rebuild it properly in 3D. Its chairs sink into the floor.
- [x] 52. **Props at any speed**: chairs and tables (kebab, Eisdiele, everywhere) fly off even when you drive slowly.
Buildings:
- [x] 53. **Church** is nice but misses walls in places. -> the churchyard walls and all other mapped walls are built from OSM barrier data (stone, with a coping).
- [x] 54. **Walls and fences** are missing all over (e.g. the big fence round the Mercedes-Benz plant). Add them wherever the data shows them. -> buildBarriers(): 1259 OSM barrier ways (fences: chain link, 2.4 m with barbed wire round long plant fences, welded mesh, pickets, bars; walls; retaining walls; hedges; guard rails; jersey barriers), gaps where roads and paths cross, solid for collisions. `?nobarriers` turns them off.
- [x] 55. **Roofs look odd**: sort all roofs into types, design our own texture for the 10–15 biggest types and use it on every matching roof.

## Already with the shop session (2026-12-06)
- [x] Wettbachplatz: bushes in the wrong places (`15c9f6b`, on main since 2026-12-16).
- [x] Erdinger on Wettbachplatz: the roof comes down too far and the storefront is sunk (`9d63afe`: plaza-side eave raised to 4 m, on main since 2026-12-16).
- Physics for chairs, tables and parasols (parasols heavier, stone base): a general system for all props.

## Done
- Hohl Optik / Mieder Müller were built twice (shop-facades branch = A, clever-lamarr = B). B is the default since 2026-12-07 (`b5a92d5`): A rendered nothing after the merge. `?shopalt=A` still shows A.
- Bridges and underpasses (`093e234`): roads no longer dip into the bare-earth terrain.
- Faster loading: far buildings and facades are built after the start (`1543034`).

## Round 3 (Oskar, 2026-12-08) — branch claude/gta-sindelfingen-todo-7e094d
- [x] Tiefgarage entrances at the real places (Street View), drive-through test, no artifacts (`0201d49`, `280a6b0`, `d21df2d`)
- [x] Grass over stones / roads (`280a6b0`)
- [x] Rathaus Glockenturm, the carillon (`280a6b0`)
- [x] Art sculptures: separate session, branch claude/art-sculptures-5da014 (13 done)
- [?] Bus shelters: only from OSM shelter=yes already. Which one looked wrong?
- [x] Round asphalt spots replaced by natural noise (`0201d49`)
- [x] Hedges with foliage detail (`0201d49`, `280a6b0`)
- [x] IKEA crossing redo: smooth top, no invisible walls, fences off the road, concrete walls (Street View shows concrete), lid in road tone
- [x] Invisible walls at crossings
- [x] Performance: FPS counter, adaptive resolution, batching (9 → ~13 fps full city on UHD 630). Test with ?area=x,z,r

## Round 4 (Oskar, 2026-12-10) — branch claude/share-itch
- [x] Real hedges traced as hedges, trees off pavements (`6d092ef`)
- [x] Car shadow every frame (`6d092ef`)
- [x] Destructible objects with a force table per kind, `breakables.js` (`6d092ef`)
- [x] Marktplatz tree beds placed right; tree by Planiestraße removed (`6d092ef`, `d5ffe55`)
- [x] Toilet pavilion on the Marktplatz rebuilt (`6d092ef`)
- [x] More, irregular market stands; people no longer all run to them; stands don't sink when driven over (`6d092ef`)
- [x] Car parks: old asphalt, bays, parked cars, all OSM lots (`6d092ef`)
- [x] IKEA Parkhaus and both spirals drivable (`d5ffe55`)
- [ ] Statues: better surfaces (separate session, branch claude/statue-surfaces-*)

## J. Realism gaps vs. Street View (analysis 2026-12-14, details in REALISM-GAPS.md)
- [x] 56. (`4877b28`: sky dome with gradient, sun glow and drifting clouds, FogExp2 haze in the horizon colour, AgX tone mapping, more sun / bluer fill, worn asphalt patches, contact shade at wall feet; ?nosky = old; critic 7/10 GOOD) Sky dome with gradient + clouds, horizon-haze fog, ACES tone mapping, baked AO at wall bases
- [x] 57. Parked cars along streets (OSM parking:* tags + heuristic) (parked.js, city/street_parking.json; ~9,000 cars, F steals one; critic best 6.5/10, see REALISM-PROGRESS.md). Still open: car parks (needs OSM parking areas), close-up detail
- [x] 58. Street lamps, street-name and traffic signs (lamps.js, city/lamps.json: ~6,900 lamps in 3 types on lit=yes ways, 368 give-way/stop, 227 Zone 30, 562 street-name posts; critic 7/10 GOOD). Still open: bollards, wall lamps in the old town, median lamps
- [x] 59. Road markings (edge/stop/give-way lines, cycle lanes, manholes) + sett/paving surfaces from OSM (markings.json; critic 6/10, open: asphalt detail, arc-laid granite setts, turn arrows, parking bays)
- [x] 60. Roof eaves overhang, fascia, gutters, chimneys (eaves.js: eaves/verges + fascia, gutters, downpipes, chimneys, skylights, ridge caps; critic 7/10 GOOD). Open: dormers, flat-roof parapets
- [x] 61. Front gardens: street-side bushes -> trimmed hedges, low walls, fences (fronts.js: hedge rows, low walls, ~1,850 garden fences per plot with plinths and shrubs; critic 6.5/10, stopped after 5 rounds). Open: gate posts, letterboxes, forecourt paths
- [x] 62. Far windows: instead of black holes, far-level windows get a frame in their own colour, glass at the near glazing's tone, mullion, reveal, sill (critic 7/10 GOOD; open: per-window variation, shop signs at far)
- [x] 63. Dual carriageways: lane lines on oneway halves (item 4), raised medians between them (sett/grass island, granite kerbs, rounded noses; critic 6.5-7/10, stopped after 5 rounds; open: hatching/arrows before the noses, sett relief, planted beds, a dark spot at the nose tip)

## Round 5 (Oskar, 2026-12-16)
- [x] Everything on main: `integrate-all` (all shop, art, realism, share branches) fast-forwarded, `house-types` merged into the new facade builder, `statue-surfaces` and `combined-play` recorded as superseded (artmat.js does the statue materials). No branch has commits missing from main.
- [x] S-Bahn on the Goldberg line: through trains on both tracks of the main line past Goldberg (right-hand running, stop at Goldberg, leave the map and come back after 50-110 s) (`94685f2`)
- [x] Rail signals: red while a train is in the block up to the next signal on their track, distant signals yellow; signals on tracks without trains go red now and then (`94685f2`)

## Round 6 (Oskar's play-test, 2026-12-16): every point from his message
Lots is already great. These must all be respected by whoever works on the game.

Performance
- [ ] R6-1. **Loading is far too long, and the rest of the browser freezes** while the game loads/runs. Profile the start, move heavy work off the main thread (workers), cache built data, load near things first. Oskar also asks whether the browser is the right home for the game long-term (desktop app wrapper?): answer him with options, don't switch without his OK.

Cars and traffic
- [ ] R6-2. **Far too many parked cars.** Only where they really park (OSM parking tags, aerial photo, Street View). None on the Marktplatz (cars parked at its bottom edge now). Where both sides are filled so only a narrow gap is left, check reality: usually cars can pass each other. Don't fake it: if the street really is that narrow, keep it.
- [ ] R6-3. Truck with a **spare tyre on the back: the spare tyre spins** while it drives.
- [ ] R6-4. **Shadows of AI cars flicker** at a steady rate.
- [ ] R6-5. **Player car shadow looks layered**: each part casts its own shadow and overlaps darken. Should be one uniform shadow.
- [ ] R6-6. Cars could look better (only if it costs no performance). Some sports cars, but no more than in real life.
- [ ] R6-7. **Buses at the ZOB are primitive** ("pieces of cake") and not drivable. Real-looking buses, drivable.
- [ ] R6-8. **The ZOB is a big brown block** that doesn't exist. Build it like the real one (Street View).

Marktplatz
- [ ] R6-9. **Müller and the Apotheke on the Marktplatz z-fight** (two textures fighting).
- [ ] R6-10. **Remove the round tree with a bench** at the top of the Marktplatz next to the Altes Rathaus, on the side by the stone knot artwork. No tree there.
- [ ] R6-11. **The fountain artwork near it is missing.** Model it well (it's a good artwork; use photos).
- [ ] R6-12. "The room store can definitely be improved": probably the **Rossmann** (heard by speech-to-text). Improve it; confirm with Oskar which shop.

Hitting things (one rule for everything)
- [ ] R6-13. **Lamp posts**: driving into them does nothing. They should break/bend like trees.
- [ ] R6-14. **Signs**: a small sign must never stop a car dead. It bends and breaks. Most signs don't yet.
- [ ] R6-15. **Hedges**: now slow = blocked, fast = passes as if nothing. Should be resistance like thick rubber: slow pushes through slowly, fast breaks through with loss of speed. Same for **fences**.
- [ ] R6-16. **Chairs and umbrellas**: slow = nothing moves, fast = drive straight through. Same fix. General rule for every breakable: no 0/100 %, outcome depends on the car's mass and speed vs. the object's (momentum, resistance, speed loss).

Ground and street
- [ ] R6-17. **Road surface too monotonous**: add seams, crack-sealant lines (bitumen strips), dark spots, patches, like in Street View.
- [ ] R6-18. **Signs stand in the middle of the street** sometimes: add a check that makes this impossible.

Debug
- [ ] R6-19. **Coordinates always shown** in the debug text (asked before).

Places
- [ ] R6-20. **Trampoline** still ~10 m off (see Google Maps / Earth), not square, and missing the blue padding around it.
- [ ] R6-21. **Flat one-colour facades**: many buildings still have no texture/detail at all. Reduce empty facades everywhere.
- [ ] R6-22. **Kaufland** needs a big improvement.
- [ ] R6-23. **Goldberg water tower looks like a skyscraper.** Fix to the real shape.
- [ ] R6-24. Goldberg school: Oskar was about to check it (no verdict yet).
- [ ] R6-25. **Houses opposite the Stern-Center** must be bigger with their distinctive brown look. Model and place them from Street View.
- [ ] R6-26. **IKEA underpass**: the green traffic island right at the entrance of the underpass is wrong (the other one is right): remove it.
- [ ] R6-27. IKEA underpass **walls left and right: red brick**.
- [ ] R6-28. IKEA underpass: the light grey railings are good, but an **old black railing still shows**: remove it.
- [ ] R6-29. **Restaurant Drei Mohren**: its chairs and tables stand in the middle of the street. They belong on its terrace on the opposite side of the street (check Street View).
- [ ] R6-30. **Far too many cars standing in the Altstadt**: implausible. Part of R6-2: check every old-town street against reality.
- [ ] R6-31. **Wettbachplatz stores need more detail**: some are still plain blocks.
