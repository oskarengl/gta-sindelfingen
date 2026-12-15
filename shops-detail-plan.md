# Shops: detail phase plan (written 2026-12-06)

Phase 1 (done, commit 9bf14d9): 289 basic storefronts (hand specs in `SHOPS`, rest generated from `shops_auto.js` = OSM names, palette per kind), original ground-floor windows/sign band removed under each storefront (`shopCovers`).

Phase 2 (user request): redo each shop as detailed as Evren Kebap, from real photos, with several review rounds. Order: by rating/reviews in `stores.md`, then the OSM list.

Per shop, do this (what worked on the pilot):
1. Look at the real place from 3+ sides (Street View via Chrome extension `maps/@?api=1&map_action=pano&viewpoint=LAT,LON&heading=H&fov=60`; place photo gallery; photos are only VIEWED, never saved). Blind coordinates often land on interior spheres: use the place page gallery to find the exterior shot first.
2. Note: wall(s) the shop occupies, corner pillars (they belong to the building), sign shape/colour/lettering, window layout, awning, menu boards, seating (which side!), lights, 3D props.
3. Build as a hand-written function like `buildShops()` (Evren) using real assets (CC0 models in `assets/shops/`, freely licensed dish photos with credits in `assets/shops/CREDITS.txt`). Remove the shop from the generated list by giving it an entry in `SHOPS` (hand entries win within 14 m).
4. Check in-game from 3 angles with `__dev.shots`, compare with the photos, fix, repeat at least twice.

Findings so far
- 3 Mohren: terrace is wide, under trees, ~15 m of wicker chairs, wooden tables and big cream parasols; blue/white half-timbered house behind. Spec widened (terraceW). Exact facade still unconfirmed (Street View pano at Eugen-Schempp-Platz 48.7101,9.0004 shows the plaza from the north-west).
- Done detailed (round 1): Evren Kebap (3 rounds), Funzel (props), Gustaggio, Erdinger (terrace + blue timbered house; round 2 todo: the timbered wing and the terrace do not yet line up with the real front, check Wettbachplatz from the west).
- Reminder cron (session-only) re-prompts every 17 min to keep going.
- Paulaner (sign + Biergarten pole + beer benches) done round 1. Bei Schwejk terrace added (`schwejk`) but NOT visible in 4 test views at (-516.9,-252.7): check pin/geocode and the real facade next.
- Fráula Café: Maps gallery has no exterior photo (only interior/food/cakes); needs Street View elsewhere.

- Sangam (Gartenstraße 24): only interior photos on Maps, no Street View at the pin; shop sits on the building's east wall facing the courtyard. Upgraded with a saffron awning only (no exterior reference). Camera tip: use `__dev.shots` from ~14 m along the wall normal; check `sg_top` overhead first when the facing side is unknown.

- Café Bar Mojo (Corbeil-Essonnes-Platz 2): Maps gallery is interior only (green walls, black-framed floor-to-ceiling glass, wood stools). Spec recoloured (dark green fascia, black frames, wide bay). In game the pin at (-220.6,-230.1) lands on a stretch of the west side of the street where the shop band is not clearly Mojo — pin/wall match UNVERIFIED; re-geocode before a round 2.

- Köz round 2 (Street View 04/2022 at 48.7048057,8.999497 heading 270): light band with red lettering, long glass front. AMAIA: dark/violet from interior pano. House of Döner, Indian Palace (inside Hotel Keilbach corner house, Mahdentalstraße 1): only interior photos found, specs unchanged. Pattern: Street View at the Maps place coordinates works for main streets (Mercedesstraße), fails for courtyards.

- 's Café (Turmgasse 7): Maps photo shows a courtyard terrace (magenta cloths, black bistro chairs, white parasol, half-timbered walls) — but the Maps pin (-143.05,-7.69) sits in a narrow alley between buildings and `pickWall` finds no open ground in front; terrace placement could not be verified in game (tried custom `scafe` via erdinger terrace with `terr.cloth`, reverted). Needs the courtyard's real position (walk Turmgasse in Street View) before retrying.

- Osaka (custom `osaka`) and Mr. Eis (hand spec, white sign box + dark canopy; sits on the building's west wall, House of Döner on the south wall — House of Döner shortened to len 6 at x -119 so the two don't overlap). Lesson: a hand spec within 14 m of an auto entry replaces it, but two hand entries on one wall are NOT deduped; stagger them.

- Gyros bei Teo done from Street View (old duplicate hand spec removed). Palast Kebap (Mercedesstraße 9, same address/wall as Paulaner): only interior photos (wood-slat walls, brown counter); no Street View at the pin (lands inside a supermarket). Not built — a second storefront on Paulaner's wall would overlap it; needs the shop's own wall position first.
- Peer note: main has 0c9d2cf (water.js integration restored; only streams/lilies kept from the second water system). When merging main into this branch, take main's water code as-is. Not merged yet (user rule: never merge into main; merging main INTO the branch is a separate step to do before any PR).

- Mikel Coffee (Mercedesstraße 11/1): Maps exterior photo 04/2026 = navy sign band, round red logo + "mikel coffee", tall glass front under a concrete slab block, feather flag. Hand spec tried (3 positions) but the pin sits at the corner of a big polygonal block (Stern Center side); the auto picker finds only short wall stubs and the long south face did not show the panel from the street — reverted to the auto entry. Needs a proper wall pick (add a `wall` override to spec or pass an explicit wall index) before retrying.
- Mr. Eis canopy glitch fixed: awning is now `len-0.3` wide and `awningD` (1.0) deep instead of a fixed 1.5 m box.

- Sehne (Untere Vorstadt) done from Maps photo (charcoal perforated-metal front, gold lettering). Alpi's Bowl (Wettbachstraße 12): Maps exterior photo (night: black sign band with orange "ALPI'S BOWL" + tagline, dark canopy, big glass front, dark shutters) is good, but at pin (-329.5,145.9) none of 4 camera sides + overhead showed the panel — block is a tangle of hip roofs with the original LoD2 coloured sign bands; hand spec reverted. Retry with a `wall` override. Devran Kebap shares Sangam's pin/wall (Gartenstraße 22/24) — stagger positions like Mr. Eis/House of Döner. Friends Cafe-Bar not started.

- Placement trick that fixed Alpi's Bowl and Mikel Coffee: shoot a 36 m overhead (`__dev.shots([[n,[x,36,z],[x,0,z]]])`), find the building wall that faces the real street, convert pixel offset to metres (≈ 0.027 m/px at 30 m, 0.04 m/px at 45 m; image up = -z) and move the spec's `at` there. Mikel also needed h 3.2 so the sign sits under the first-floor slab.

- Alpi's Bowl, Mikel Coffee, Devran Kebap done (see commits). Friends Cafe-Bar (Calwer Str. 16): sits inside Hotel Sindelfingen City (pano at its pin is the hotel's seminar room), interior photos only (wood-slat bar, amber pendant lamps) — no exterior reference, left on the auto spec.

- KOA Café & Bar (Ziegelstraße 17): interior only (black bar, gold neon "KOA", dark grey chairs). Street View at the pin (Planiestraße corner) shows the neighbouring blue "Kebap" shop, not KOA's front. Left on the auto spec. Next candidates: Casa Vecchia zum Hirsch, Kramer's Stüble, Bistro Planie, Boso's Imbiss, Ciao Giulia, Pizzeria Italvino, Bier Bar Ethno, Einfach Brot.

- Kramer's Stüble (Hanns-Martin-Schleyer-Str. 8): restaurant inside the Erikson hotel, Maps photos are interior only -> skipped (no exterior to build).
- Bistro Planie: terrace on west wall of building spBHG facing Untere Burggasse; green Jever parasols, black wicker chairs, dark tables (Maps 05/2026). Orange Schöfferhofer parasols not modelled (single umbrella colour). Second auto entry at (-92.5,51.5) is a duplicate left as is.
- Boso's Imbiss (Marktplatz 11): Maps photos interior only (black ceiling, dark tiles, wood tables, menu boards); Street View lands in Café Holanka-Bar interior -> skipped.
- Ciao Giulia (Untere Vorstadt 19): exterior known (Maps 05/2025: grey corner house, navy sign boards with cream lettering + ice-cream logo, glass corner, white planters with red mandevilla, grey chairs, yellow parasol, olive tree) but the pin sits in a block of buildings and no wall that clearly faces the real corner could be confirmed in game (tried alley wall at (-222.2,83) and plaza wall at (-221,91): sign hidden / no storefront visible). Reverted, left for a round-2 look.
- Bier Bar Ethno (Lange Str. 24): Maps photos interior only (wood-plank bar, barrels, purple/pink light); Street View at no. 24 shows a scaffolded half-timbered house with no readable signage -> exterior not verifiable, skipped.
- Einfach Brot (Bahnhofstraße 1): photos are a bakery stand inside (wood counter, dark logo "EINFACH BROT"), no street exterior -> skipped.
- Café Lagano (Planiestraße 18): interior photos only (bar with turquoise LED strip); Street View lands in Hairsalon by Doli interior -> skipped.
- Eiscafé Glasshouse (Gartenstraße 25/1): interior photos (green wall, neon "Eiscafe Glasshouse", Marilyn pop-art), no exterior -> skipped.
- Marktstüble (Untere Vorstadt 1): only photo of the outside shows the Marktplatz with an orange awning at the edge; Street View lands in njm Geschenke interior -> skipped.
- Palast Kebap (Mercedesstraße 9): photos interior only (menu boards, wood counter); Street View lands inside Yazgülü Supermarkt -> skipped. After this, every remaining stores.md candidate lacks a usable exterior photo.
- Perf check 2026-12-06 (software-rendered preview pane, v=56, at the Italvino spot): __dev.gpu = 76 ms/frame, 851 draw calls, 4.8 M triangles. No A/B without shops yet; needs a real GPU to judge.
- Round-2 2026-12-06: Ciao Giulia third attempt (pin [-219.6,88.5] inside the long building west of the plaza) still produced no visible storefront from the plaza; reverted again. Needs a closer look at which wall of building spDob the picker selects (probably the back wall), or a hand-built custom builder with an explicit wall.
- Round-2: Erdinger checked from 3 angles, terrace/parasols/pots sit correctly at the east end of the wall -> no change. 3 Mohren: grey stone ground floor + small painted sign (commit 627ffb6). Bei Schwejk: terrace was never built (pin outside footprint); now on the courtyard wall (869f1bf). Osaka roundel (5382a18), Mikel emblem + feather flag (cb03d7e).
- Kovas (Bahnhofstraße 44): built as CUSTOM.kovas from Maps photo 07/2026 (yellow KOVAS board, dark-grey glass front, orange banners, two bench tables, green A-frame, low granite steps). The auto pin was off the wall; pin moved to [-47.0,632.2] on the SE-facing ground floor of the corner block. Real door is up five steps; in game only two low steps (terrain slopes there).
- Bäckerei Keim (bakery stand inside a mall), Fráula Café (inside Hotel Knote): interior only -> skipped. GEERS Hörgeräte has a clean exterior (black band, green GEERS lettering, glass doors) -> candidate next. KrasSchnitzel: only interior-style photo of the shopfront (black wood-slat, neon green sign) -> candidate.

- KrasSchnitzel (Mercedesstr. 12): skipped. Maps photos show a food-court style unit inside the shopping centre (black slat front with neon sign, interior seating); no street-facing exterior in Street View.
- Sehne Familienbaecker (Calwer Str.): skipped. Hero photo is a counter inside a store; no exterior.
- Ciao Giulia fourth attempt (pin on the brown-roofed half-timbered annex at [-223.4,86.5]): that house is a restyled fw() half-timbered building, not the real grey corner house; pink block behind it only shows a hidden cream wall to the plaza. Reverted. Needs a custom builder with explicit wall coordinates after checking the real corner in Street View; leaving it.
- Ciao Giulia SOLVED (attempt 5): pin on the north end wall of the corner house at [-220.6,79.4], len 4.6; CUSTOM.ciao = navy sign, cream lettering, glass front, white planters with red flowers, yellow parasol table with grey chairs.
- CELEBRE (Untere Vorstadt 4): skipped. Gallery is interior only; Street View (2017) at the pin still shows the former hairdresser Vince & Rob front, not CELEBRE.
- CAFE & MORE am Marktplatz built (Maps photo 04/2023): hand spec at [-60.0,125.8] on the north wall facing Marktplatz; charcoal sign with gold italic lettering, dark stallriser, green-tinted glass, olive chairs with black tables. Building is pink in game (LGL texture) vs grey in reality.
- Proper Pizza / klein imbiss (Hanns-Martin-Schleyer-Str. 7): skipped. Gallery shows only a brick-and-wood counter interior and food; no exterior. Salva Curry-Truck is a food truck, not a storefront (skipped).
- Da Toni (Wettbachstr. 1, same red-roofed building as Erdinger): not built. Gallery shows a cream plaster wall with dark-framed windows, wall lanterns, green scalloped awning and a small dark-chair terrace, but Street View at the pin is interior (former AURA lounge) and no photo shows which side of the building it is on, so the wall is a guess. Left for the user to confirm the side.
- Lorenzo Fiscella (Vaihinger Str. 14): skipped. Gallery is interior (marble wall, teal chairs) and food only.
- Parkrestaurant Stadthalle built (Maps photos 12/2017): CUSTOM.parkrest at [483.5,-107.7] on the park-side wall of the hall; dark vertical-board cladding, glass doors, small barrel canopy, teal sign, ivy, planters. The hall wall itself stays LGL fallback pink.
- Wiesengarten (Sommerhofenpark) built as a beer garden only (Maps photos 2020-2026): CUSTOM.wiesengarten at [216.5,-762.0], 3x4 orange plank tables with benches, white parasols, barrel, among the park trees. The kiosk itself is untouched (no exterior photo of it). Gravel floor removed because it floated on the slope.
- Action Vaihinger Str. built (Maps photo 04/2019): CUSTOM.action at [217.0,47.0]; white fascia, blue italic ACTION, blue-framed glass front, granite pillar, teardrop flag. Action in Stern Center is inside the mall (skipped).
- Sehne (Untere Vorstadt 5) refined (Maps photo 05/2025): bigger copper sign on dark mesh-grey cladding, dark stallriser, two outdoor tables with rattan chairs. Sehne Mercedesstr. 5/1 still auto spec.
- Sehne Mercedesstr. 5/1 restyled like the Untere Vorstadt branch (Maps 12/2022 shows the same dark mesh cladding and copper lettering in a modern balcony building). In game it sits in a covered passage under a large roof, so shots look dark.
- NEW (not in stores.md): Apotheke am Marktplatz (Marktplatz 4, Maps 2021-2023) built as CUSTOM.apotheke at [-13.6,122.7]: cream fascia with red APOTHEKE am Marktplatz, dark slate-stone base, projecting red A plate. Other pharmacies (Sonnen, Staufer, Rotbuehl) are still auto specs.

- Kreissparkasse Böblingen (Marktplatz): original pin sat inside a courtyard building; moved to (-0.9, 69.2) on the square-facing wall. Custom builder `sparkasse` (grey sign band, red S disc, red entrance panel, grey canopy slab, green chairs). Maps photos show a white modern building with a blue tower, but the LoD2 model here is a grey block, so only the storefront details were matched.

- Sonnen-Apotheke: original pin (-183,386) was inside the big mall roof; real shop is on the west arcade wall, pinned (-196.0, 389.0). Custom `sonnenapo` (dark overhang slab, white pillars, pink italic lettering, red cube A, railing). Other pharmacies (Staufer, Rotbuehl) still auto specs.

- Staufer Apotheke (Bahnhofstr. corner): pin was right (north wall). Custom `staufer`: flat-roof pavilion with white fascia + green block lettering + green shield crest, 4 green pilasters, railing, red cube A. Real shop has a Wuerttemberg lion; drawn as a green S shield. Rotbuehl-Apotheke still an auto spec.

- Rotbuehl-Apotheke (Kalkofenstr.): pin moved from inside the row house to the street-facing wall (-32.6,-810.5). Custom `rotbuehl`: dark band, lit white sign panel with red A + blue lettering, green glass canopy, green cross, sandwich board. Last text nudge (A vs lettering overlap) not re-shot. All four pharmacies now custom.

- Ami Friseursalon (Ziegelstr. 4): only interior photos in the gallery, exterior from Street View 09/2023 (cream corner house, dark awning, small sign). Hand spec + custom `ami` adds a cream plaster plane over the dark ground floor of its wall. The big dark windows on the adjacent walls belong to the model / neighbouring shops and were left alone.

- Mode Klein: original pin (-61.6,55.4) was inside a big flat-roof building; storefront moved to its west wall on Planiestr. (-76.4,55.4). Custom `modeklein`: concrete pillars, three white sign boards (MODE klein with red square, MAENNERMODE), stone plinth, 4 mannequins. The Maps photo shows a pedestrian zone with a P sign; here it faces the street with a tree row. Not sure it is the exact wall, but it is the one facing a public street.

- Cafe Bar Mojo: gallery has only interior photos (green walls, wood tables), no Street View exterior -> kept the existing hand-tuned spec, no new build.
- The House of Doener: only interior/terrace photos (orange interior, dark-wood tables with orange chairs) -> spec recoloured (orange fascia, orange chairs, 2 tables), no custom builder.

- AMAIA Restaurant: gallery is interior/night lounge (black bar, purple ceiling lights, neon AMAIA LOUNGE sign); existing spec already uses a violet glow + black frame -> left as is.

- Ingrids Glueckswelt (Maichingen): gallery has a good exterior (white house, steel canopy, purple oval logos, pink chalkboards, planters). pickWall chose the building back wall, so the custom `ingrids` works in an ABSOLUTE frame on the annex south face (z0 -1445.1, wall skew th 0.083, planes need d>=0.5 to clear the wall surface). Lesson: this outer-district building sits on terrain +11.45 m; __dev.shots y is relative to the ground. The wall logo was moved up after the last shot (not re-shot). The yellow stripe of the real building already exists in the model.

- Kasa Bar & Restaurant (Maichingen, ex-Bierstadel; Maps photo 04/2022): custom `kasa` — white plaster, orange corner pier, dark canopy with green neon script sign, round brewery logo, satellite dish. Only one exterior photo existed. Pin sits on the south wall (overhead shot confirmed).

- GSV Maichingen (Vereins-Gaststaette, Sportanlage Allmend; Maps photos 2017/2020): custom `gsv` — white oval "Restaurant" sign on two green posts over a beer-plaque row (Dinkel/Sanwald/Erdinger/Koenig Ludwig), wood door in green glass entrance, dark-green steps with rail, planter. pickWall chose the north (road) wall correctly. Canvas lesson: in canvasTex higher y = higher on screen (text needs scale(1,-1)).

- Skipped (interior-only galleries, no exterior photo/Street View): Cafe Lagano (interior; the Street View hit is "Hairsalon by Doli" interior), Kramers Stueble (restaurant inside Hotel Erikson). Mr. Eis, Devran, GEERS, Casa Vecchia etc. were already hand-modelled from photos in earlier rounds.

- Volksbank Hauptstelle (Mercedesstr. 3): skipped. The block (DEBW_001000spK0v) is already restyled in city.html (dark block, coloured fin panels), and the Google pin (-119.7, 243.8) falls into the courtyard side (pickWall picks the courtyard wall next to Gustaggio), the real corner entrance with logos is on the street corner not on that wall. Needs an absolute-frame build on the corner with the logo boards (white V on blue square + orange bar, "Volksbank" blue text on grey boards) if wanted.

- Fielmann (pin -256.2, 323.9): skipped. It is a mall arcade shop (light-blue backlit "fielmann" boxes, cow banners; Maps 05/2023) inside the Breuningerland mall, the pin is under the mall roof, no street facade exists in-game. Same for Action. Would only work as an interior-arcade build.

- Sangam Indisches Restaurant (Street View 02/2026 side view; gallery is interior only): custom `sangam` — whitewashed rough-stone porch pillars + knee walls, white timber pergola above the sign band, flower pots, wine-red sign band with gold "Sangam", orange awning. Shop lies on the EAST (courtyard) wall of the middle house, as in the Street View side shot. Front view unseen, so only the porch is detailed.

- Indian Palace (Maps photo 07/2025, the one exterior in an otherwise interior gallery): custom `indianpalace` — cream house, yellow "Indian Palace" board over the glass door, yellow "Biergarten" board, 3 stone steps, low stone walls with hedges, yellow globe lamps, vending machine. The shop is on the wall facing SW (n = (-0.58, 0.81)); pin sits NE of it. Open: an unexplained purple bar appears above the shop from oblique angles (not from shops.js code I touched; maybe an in-game POI/label plane), not investigated.

- Skipped (interior-only or thin): CELEBRE (coffee bar, dark slate interior with white "CELEBRE" cards, no exterior), Marktstueble (only a night photo of a black frosted window with silver "Marktstueble" lettering + Sky signs; pub, would need a better exterior shot).

- Skipped (interior-only galleries): Boso's Imbiss (inside the Marktplatz mall, Street View is "Cafe Holanka-Bar" interior), Friends Cafe-Bar (Stern Center, interior). Pattern: most remaining restaurant/cafe entries have no exterior photos; next candidates need Street View-covered streets (outer districts) instead.

- Kaufland / Calwer Carree (Calwer Str. 4; Maps/Street View 09/2017): custom `calwer` on the long south-facing wall (112 m, pickWall) of the Kaufland block (spBjo): glazed entrance, CALWER CARREE board, Kaufland logo tile, Rossmann board, pharmacy "A" blade, concrete stair. Lesson: planes need d >= 0.5 on this wall; wall normal sign must be verified by shooting both sides (first guess put the camera inside the building).

- Reiterstueble Maichingen (Gutenbergstr. 9; Maps photo 05/2024: whitewashed house, dark wooden door, "Restaurant" board, hand-cart with plants, gate canopy with blue "Reiter-Stueble - Terrasse" board): not built. Game coords (-2007.8, -2174.2) lie outside the LGL building coverage (nearest building 291 m away, no terrain class), so there is nothing to attach a facade to. Spec drafted in the session, can be redone if the map extent grows.

- Restaurant Hellas (Berliner Str. 24, Maichingen; Street View 03/2017: dark-brown wood-framed glass double door with gold-framed menu boxes, grey-teal fascia "RESTAURANT HELLAS", dusty-pink lower panels, white-curtained windows): NOT built, game coords (-2838, -1097) have the nearest building 235 m away. Coverage of building data in the west ends around x = -2600 and in the north around z = -1800 (measured with __dev.at(x,z).building.dist: -2500 ok 12 m, -2600 30 m, -2700 108 m, z -2000 127 m). Anything beyond that cannot get a facade.

## Tennis Bistro (Simply Melis), Tennis club
Custom `tennis`: white vertical-board cladding as upper band + side strips (ground floor kept glazed), black "SIMPLY MELIS" board, door plaque, gravel strip. Source: Maps photo/video 2021 (view only). In-game building is grey two-storey, real clubhouse is white single-storey; wall on the east side of x~-1161.

## Cafe Bar Mojo (Corbeil-Essonnes-Platz 2) - skipped
Real location is the ground floor of a grey concrete block (Street View 09/2023) with glass folding fronts and a pavement terrace; in the LGL data the pin sits on a short 8 m side wall of a 6-storey white block that does not match, with the true front along the plaza missing. A custom build put the facade on a lane wall. Reverted; stays bulk-generated.

## Skipped (no usable exterior): Cafe Lagano, KOA, Einfach Brot, Casa Vecchia
Lagano: Maps gallery interior only, Street View pin snaps to a hair salon interior. KOA / Einfach Brot: Street View near the pin shows other shops (Body Street, Evren Kebap, a gift boutique), no exterior of the place itself. Casa Vecchia already has a photo-based spec (cream plaster, burgundy parasol). Remaining unbuilt candidates: Kramer, Salva, klein imbiss, AMAIA, Bier Bar Ethno.

## Skipped (interior-only imagery): Kramers Stueble, AMAIA, Bier Bar Ethno
Kramers Stueble is a hotel restaurant (Erikson) and AMAIA a lounge, both interior photos only, Street View at the pin is an indoor tour. Bier Bar Ethno (Lange Str. 24): Street View at the pin shows a tailor shop and Photostudio Frick, no Ethno exterior found. Salva (a curry truck) and klein imbiss not checked. stores.md candidates with exteriors are now essentially exhausted; next useful step is shops not in stores.md (banks, opticians, hairdressers, bakeries on Mercedesstrasse).

## Roehm Buch und Buero (Marktplatz 9)
Custom `roehm`: tile piers (boxes), grey roehm plate, round porthole, glass canopy over recessed glass front. Source: Maps photo 08/2025 (no Street View in the pedestrian zone). The LGL wall sits ~1.5 m behind the visible face, so add-ons need d about 1.0-1.7. Building faces south onto the Marktplatz.

## Uhren-Schmuck Firnrohr (Untere Vorstadt 2)
Custom `firnrohr`: ochre-corner-house shop in the game as a white house; striped awning, green Firnrohr valance, gold lettering band, stone plinth, flower tub, mushroom lamp. Source: Maps photos 06/2022 and 06/2024 (view only). Faces east (wall x about -113, z 123..133). Script font shrunk after clipping; last tweak not re-shot.

## Onur Juwelier (Mercedesstrasse, Stern Center) - skipped
Clear Maps exterior (free-standing dark kiosk, brown canopy on white columns, Juwelier ONUR sign), but the pin falls on the big Stern Center roof (no building data at street level), so a free-standing kiosk would be placed blindly. Not built.

## Metzgerei Mornhinweg (Ziegelstrasse 12)
Custom `mornhinweg`: glass canopy on rods, dark-framed glass front, concrete steps with steel rails, red vertical METZGEREI / SNACK ATTACK / MORNHINWEG boards, A-frame. Source: Maps photos 09/2019 and 08/2026 (view only). Shop faces west (wall from -15.1,-14.3 to -19.8,-21.8). Fixes: vertical lettering overlapped, canopy covered first-floor windows.

## Irene Georgii (Marktplatz 15)
Custom `georgii`: dark-steel framed glass bays, navy sign plate with white script, white window plinths. Source: Maps photo 02/2021 (view only). Faces north-ish (wall -1.9,70.2 to -12.2,74.4); the LGL wall behind is a tall plain slab so the shop reads as a glass box on it. Real windows are tall with transoms and white plaster; not matched exactly.

## Schuhhaus Koch (Stiftstrasse 2, Chorherrenhaus)
Custom `koch` (no addShop; free group): dark recessed doorway with oak lintel, brass sign bar, small oak-framed window, clothes rail with garments, wooden bench. Source: Street View 07/2023 plus Maps photo 10/2026 (view only). Facade faces west onto the lane (x about -101.6, z about -161.6). Bench back was flipped, fixed.

## Skipped round 5: Blumenliebe Fink, Hohl Optik, Cafe Brunenberg, Baeckerei Keim, Stadtkiosk
Fink: bouquets only. Hohl Optik: portrait only. Brunenberg: in Maichingen (outside building data). Keim: inside Stern Center mall. Stadtkiosk: Stern Center. Built this round from non-stores.md searches: Roehm, Firnrohr, Mornhinweg, Irene Georgii, Schuhhaus Koch.

## Round 6 (centre widened: Planiestrasse etc.)
- Sanitaetshaus Baechle (Planiestr. 6, Maps photos 04/2020, 06/2022): Maps pin (-67.4,79.0) is on the roof of the big sandstone block; the street-facing wall is the west one, moved to (-72.0,82.0). Custom `baechle`: cyan-blue fascia with white "baechle", blue boards over the bays, blade sign, dark piers. The real "SANITAETSHAUS" subline and region text are not drawn (too small). Firnrohr re-shot from the east: lettering no longer clips.
- Optiker Mezger (Planiestr. 14, Maps photos 06/2022): pin (-72.2,-6.7) is on a flat roof; the lane-facing west wall is at (-73.4,-6.7). Custom `mezger`: white sign board with green ring logo, green portal pier + cabinets, black slat bay with green spectacles on top, house number 14. Spectacles last raised 0.1 m, not re-shot.
- Round 6 skips: Vaihinger Str. and Bahnhofstr. searches return only chains/supermarkets (Action, Kaufland, Khan, Yazguelue, Breuninger: interiors); Boeblinger Str. only Breuningerland/Kevin Kugel (mall); Wurmbergstr. area: Buhara Restaurant (Boeblinger Str. 122) gallery is food and interior only. No new candidates; stopped per peer rule.
- Optiker Mezger re-shot after the spectacles raise (v=151): rings now clear the slat bay, no change needed. Remaining non-custom entries in SHOPS are all in the skip lists (interior-only galleries).
- Volksbank Hauptstelle (Mercedesstr. 3, Maps photos 03/2018): built after all. The block itself is restyled in city.html; custom `volksbank` adds the ground-floor bank front on the street-facing north wall at (-130, 230.5): white sign band with blue Volksbank lettering, glazed hall, white-on-blue V logo plates (second floor and beside the band). The real corner entrance/second logo near the traffic lights is not modelled. Shot from 3 angles, two fixes (longer band, larger lettering).
- Hotel Faessle (Marktplatz, Maps photos 2025/2026): pin (-5.1,121.2) is on a roof; the Marktplatz-facing north wall of that house is at about (3.0,115.5). Custom `faessle`: white plaster ground-floor skin with slate-grey band (the LGL wall is greige), black slate plinth, dark double door + canopy, orange timber post, grey script Faessle, two lattice windows with flower boxes, black lanterns. Exact house boundary unsure.
- Hotel Knote (Vaihinger Str. 14, Maps photos 06/2022): block already restyled in city.html (white, red bands). Custom `knote` adds the ground floor on the north (Vaihinger Str.) wall at (212,71): glazed lobby/restaurant front, flat canopy, Elia/Restaurant/HOTEL Knote plate, Deutscher Ring sign, tall vertical HOTEL Knote board at the corner, yellow spoil chute (2022 construction; remove if outdated). Fixes: text overlap, board was white on white wall. Not modelled: red balcony boxes. Hotel Keilbach is the same house as Indian Palace (already built).
- Round 6 hotels: Erikson Hotel (Hanns-Martin-Schleyer-Str.) 'Exterior' gallery is reception/bar interiors only -> skipped. Hotel Sindelfingen City search returned booking ads only. Gasthof Keilbach = Indian Palace house (already built). Hotels worth a look next if wanted: Marriott, Appartis Hotel am Stadtpark, Hotel Sindelfingen City.
- Appartis Hotel am Stadtpark (Bleichmuehlestr. side, Maps photos 08/2020): pin (520.6,56.1) is on the red roof; street-facing wall at about (515,52). Custom `appartis`: glazed white-framed entrance porch, blue HOTEL / AM STADTPARK lettering, white-framed windows, low white wall. Known flaw: the lettering overlaps one of the LGL wall windows (hard to read at an angle); the real one sits on bare wall beside the porch. Not fixed.

### Round 6 – Stuttgart Marriott Hotel (Maps photos 11/2025)
Whole-building `restyle` in city.html (cream plaster, dark brown glazed ground floor, red band, tall brown-framed window rows; `lift: 3.9` because the block sits on a slope) + `marriott` custom in shops.js (grey canopy, glass entrance, red "Marriott" sign, red fin banner). Known gaps: sign text is small/dark, red corner fin is only a floating banner, auto-generated "Steakhouse"/"The Local" shops still sit on the west end.

### Round 6 – Kreissparkasse Marktplatz 15 (Maps photos 03/2017, 03/2022)
The Sparkasse shop front (`sparkasse` custom) already existed; this round restyles the whole house in city.html (white plaster, glazed ground floor, white-framed window rows, tile roof, `lift: 3.4` so the ground floor is at plaza level) and adds a blue-glass stair bay + dark canopy over the entrance to the custom. Note: the plaza is SOUTH of this block (wall normals point +z); the north side is a back street. Library (Rathausplatz 4) was already restyled; skipped. Beware: reusing a CUSTOM key silently overrides the old builder.

### Round 6 – BW-Bank Marktplatz 17 (Maps photos 06/2022, 12/2020, 11/2021)
Real bank is the long glazed one-storey front (pin 47.3, 38.9); the old auto "BW-Bank" (red sign) sat on the neighbouring beige house, so it was removed from `shops_auto.js` (v=2). Custom `bwbank`: pale soffit slab, navy fascia with white "BW BANK" + green stripe, round white pillars, green door frames, ATM niche; the block is restyled in city.html (glazed ground floor, navy band). Game data has only a low block here, so the real upper curtain-wall floors are not shown. Dense trees hide it from most angles. Skipped: Commerzbank and Deutsche Bank (Boeblingen, outside the map); Stadtbibliothek already restyled.

### Round 6 – Polizeirevier Sindelfingen, Gartenstraße 4 (Maps photos 01/2018, 06/2022, Street View 09/2023)
Whole building restyled in city.html (cream plaster, ochre sandstone ashlar base, sandstone window surrounds in 3 rows, tile roof) + custom `polizei` at the south wall (47,212.4): sandstone arch portal with brown double door and steps, full-width low sandstone fence with white iron railing (transparent bar texture) and piers, blue POLIZEI plate. Fixes: half-cylinder arch replaced by half-disc rings, solid white rail replaced by bars, fence shifted to the facade start (u offset -u0). Skipped this stretch: CinemaxX (already part of the restyled Stern-Center), Schuhhaus Werdich (mall interior), Deutsche Bank / Commerzbank (Boeblingen, off the map), Stadtbibliothek (already restyled).

## Balkan Baeckerei Ideal (Maps photos, viewed only)
Small cream corner house: grey marble-slab cladding, black fascia with white "BALKAN BÄCKEREI IDEAL", warm bread window with shelves, small dark door with 3 steps, cream roller shutter, cellar grilles. Custom `balkan` in shops.js; old auto entry removed from shops_auto.js.

## Ireland's Own Irish Pub (Maps photo 06/2022, viewed only)
Teal-green pilaster frame with lattice roller grille, teal fascia with gold italic "Irish [shamrock] Pub", yellow scalloped awning, black lanterns, round Guinness hanging sign, cream neighbour shutter. Custom `irishpub`; auto entry removed. Gotcha: set `rotation.order = YXZ` before tilting a mesh that `put()` already turned by ry; a CylinderGeometry cap mirrors canvas text, use a CircleGeometry.

## Post Hotel / Gasthof Post (Maps photo 10/2020, viewed only)
Building restyle only (city.html): cream plaster corner house, grey plinth zone, copper band, three window rows with grey shutters (`shutter:` row option), slate pyramid roof (`roof:{kind:"slate"}`; a tint on tiles stays reddish). Auto Gasthof Post sign kept on the ground floor; its fascia text is slightly clipped by the canopy.

## Cafe & More am Marktplatz (Maps photo 2023-24, viewed only)
Custom `cafemore`: grey pilaster, black-framed glazing over a black bulkhead, dark sign band with round logo, olive-green chairs at black round tables. Replaced an older SHOPS entry (`at:[-60,125.8]`) plus the auto entry. Gotcha: the building wall here sits ~1 m in front of the polygon edge, so offset add-ons by d+0.9 or they vanish inside the wall. Chrome renderer froze on the exterior panorama photo; only the header photo was used.

## Santander / Openbank, Boeblinger Str. 2 (Maps photos 06/2022, viewed only)
Custom `santander` at the real position (81.4, 119.9); the old auto entry at (41.5, 111.4) was misplaced and removed. White fascia with red italic Santander script and ring logo, glazed bays in black frames over a sandstone plinth, blue-grey blinds, posters, dark entrance at the left. Add-ons use d+0.9 like cafemore.

## TARGOBANK, Boeblinger Str. 3 (Maps photos 07/2017, 08/2020, viewed only)
Custom `targobank`: taupe sign panel with TARGO/X/BANK lettering, black-framed glass with blue posters and blue foot strip, glass door, beige stone pilasters. Placed at (81.4, 127.5) on the next wall south of Santander; Santander shortened to len 6.5. Auto entry removed. Chrome froze again when paging photos, so only the first photo was used.

## Cafe-Bar Amphora (Maps photo 07/2026, viewed only)
Custom `amphora` at the Maps pin (-263.6, 464.9); the old auto entry (-251.4, 445.8) was ~22 m off and removed. Black-framed lit glazing with a double door and two steps, dark sign box with yellow AMPHORA lettering, red/blue sky box. Skipped this round (interior or closed only): TEDi, Intersport Klotz (interior panos only), Taverna der Grieche (closed), Pizzeria La Fontana (interior only, listed as closed). Street View pano URL with source=outdoor still returns business interiors in the pedestrian zone.

## Bistro Freestyle, Mercedesstrasse 11 (skipped)
Street View 04/2022 shows an arcade (cream pillars, green copper canopy, "Bistro" board, fruit stand) but the Maps pin (-177.4, 367.1) lies inside the huge Stern Center building volume in the game, and the place is permanently closed. A custom built there ended up inside the mall; reverted. Would need a Stern Center street-side restyle first.

- NKD (Lange Str.): custom nkd, white fascia + red NKD plate, colourful display window, lit glass entrance, pavement rails; auto entry removed. Maps photo 07/2023.

## Volksbank Hauptstelle, Mercedesstr. 3 (skipped)
Maps pin (-119.7, 243.8) lies inside the large Stern Center volume in the game (same problem as Bistro Freestyle); a custom attached to the Stern Center wall. Reverted.

- Mueller drugstore (Marktplatz): custom mueller at Maps pin (-51.5,131.2); white fascia + orange Mueller wordmark, M logo panel, white-framed display windows, grey canopy slab; auto entry removed. Maps photo 06/2022.

- Weinhaus Bacchus (Mercedes lane): custom bacchus at Maps pin (-98.7,-18.4); half-timbered gable front, red lattice bottle window, red arched double door, red blade sign (two single-sided planes), vertical lettering, crates. Auto entry removed. Maps photo 11/2018.
- Skipped: Roehm (custom already existed, duplicate reverted), Deichmann (inside Stern Center), Pops Burger (interior-only photos).

- Bierhaeusle: custom bierhaeusle at Maps pin (-108,-128.5) (auto entry was 30 m off, removed); sandstone brick front, grey roller door, barred windows, green boards, cream parasols + lime chairs (erdinger terrace options). Maps photos 2025. Wall at the pin is short, facade panel only ~4 m wide.

- Juwelier-Kutsche: custom kutsche at Maps pin (-184.3,-196.2) facing west; ochre plaster front, green arched display window with watches, white arched door, curved brown sign, A-board. Auto entry removed. Maps 04/2016.
- Skipped: Joti/Gyros bei Teo (food photos only).

## Z-fighting (user report 2026-12-06, brown wall with dithered diagonal pattern)
Two fixes in city.html: fixCoplanarWalls() pushes overlapping coplanar LoD2 walls of different buildings 3 cm apart at load (LGL.zfix, __dev.zfix: ~11k pairs, ~10k walls nudged); wallMaterial shadowSide=BackSide removes shadow acne on lit wall faces. Shop planes (put offset D=0.9 + d) are never coplanar with walls.

- Zum Rad: built (white plaster, wheel ornament, Rad Da Paolo awning, barrel). Skipped: Cafe Vergo (interior photos only), Keim (inside Stern Center), Saffron (interior only), Restaurant Adria (no result).

## Street-furniture physics (props.js)
Shop groups are scanned once after build (registerShopProps): free-standing small things touching the ground and not hugging a wall become props (chair 3.5 kg flies, table 12, parasol 30 tips+slides, pot 12, bench 22, rail 7); poles, doors, heavy planters (r>=0.38) stay solid. Force a kind with obj.userData.prop, skip with userData.noprop. Cars (2 body circles) and the walking player hit them via a 6 m hash grid; awake props are simulated, asleep ones cost nothing. Test: P=window.__props; move __game.player.car by hand and __game.step().

- Dimi's Diner: built (blue-grey plaster, stone-framed glass door, white sign box, Open neon, menu board). Pin 9 m north of the OSM auto entry. Skipped: Cafe Legano (interior photos only).

- Champa Thai: built (orange plaster, multi-pane glass, red awning, terrace). Skipped: Dream Burger Point (exterior only through glass, nearest pano is Schuh Stangl).

- Hohl Optik built (custom `hohl`: black-framed windows, NACHTS BESSER SEHEN banners, vertical HOHL OPTIK pier sign, red entrance, 3 ascending steps). Facade faces west into a narrow lane; view from x≈-99.
- Segafredo skipped (Stern Center, interior only).
- Caliente Cafe-Bar built (custom `caliente`: dark glass bar front under brown office block, sign board, white-parasol rattan terrace). Street View 09/2023.
- Mieder Müller built (custom `miedermueller`: white house, red-framed double door and mannequin windows, red pilasters, grey sign band, canopy, flower pot). Facade is in a narrow lane facing south; view from the east. Pizzaboy skipped (delivery, only food photos). NB: __dev.shots y values are relative to terrain.
- Hagenlocher built (custom `hagenlocher`: navy fascia, tall sample-rack windows, glass door with hours sticker). Facade faces east; view from x≈-39.
- Oliver Britsch built (custom `britsch`: white house, awning with script lettering, three dark-framed windows, street tree, pink-flower flag). Facade faces WSW; view from (-62,-106).
- Handy Doktor-BB built (custom `handydoktor`: white sign band, window with poster, brown-framed corner door, granite steps, no. 29). Skipped as permanently closed on Maps: Kindersache, Wok Express (Stern Center), Caffe Bellucci. Chrome extension went unresponsive; built-in browser (tab-2) works for Maps photos.
- Levent Fly built (custom `leventfly`: two brown garage doors, grey side door, red-brick surround with small shop window, cream sign board, A-frame). Street View 09/2023.
- Zeile Raumausstattung built (custom `zeile`: long white-framed glass front, fabric-stripe band, canopy, double door, red blade sign, parking pole). LoD2 wall segment only ~9.5 m, so the 18 m facade is compressed horizontally.

- Gustaggio (Mercedesstrasse 3): glass front with dark mullions, dark sign box with gold GUSTAGGIO, black-parasol terrace (erdinger terrace reused). Built v230.

- Salva's Curry-Truck (Mercedesstrasse 4): black trailer with white logo, lit serving hatch with awning and ledge, menu board, two standing tables. Maps photos. v232.

- KFC (Neckarstrasse): grey slat base, white upper band with red KFC letters, dark windows, glass door with red awning, red corner tower with Colonel panel, drive-thru menu stand. Maps photo 04/2024. v234.

- Skipped (Maps gallery shows only interior/food photos): Sangam, Pop's Burger. Saffron (Planiestrasse 20) not yet viewed (browser pane hidden). Next: Saffron, Celebre, 3 Mohren, Adria, Koa Cafe Bar, Mr. Eis.

- Vince & Rob Hairstyling (Untere Vorstadt, next to Celebre): white ground floor on black plinth, poster window, shelf window under black sign board, door, mannequin window, round orange bench. Street View 2017. Celebre itself is interior-only on Maps (kept auto). v237.

- Skipped (interior/arcade only): 3 Mohren, KOA Cafe Bar, Mr. Eis (Stern-Center arcade). Not yet checked: Restaurant Adria.

- Roehm Buch und Buero (Marktplatz): grey-green/beige tile stripes, steel display window, glass entrance under grey roehm board, teal flag, postcard spinner, A-boards. Maps photos 2020-2025. v239. Remaining auto candidates in old town: Kreissparkasse (-0.9,68.2), Gert Held (-9.4,-9), Mornhinweg Metzgerei (-16.3,-16.4), Koerber Optik (1.5,12.5), Ami Friseur (14.3,28.2), Intersport Klotz (-275.9,85.1), Staufer-/Stern-Apotheke.

- Kreissparkasse Marktplatz was already built earlier (custom 'sparkasse'); duplicate attempt reverted. Irene Georgii also exists. Before researching a shop, grep shops.js for the name AND address.

- Hotel Post (Bahnhofstrasse corner, auto 'Gasthof Post'): cream ground floor with small white-sill windows, brown HOTEL POST board, copper band, vertical HOTEL blade sign. Maps photo 2020 + Street View 2023. Note: LoD2 buildings already have shuttered windows and a dark floor ledge slab around 3.5 m - design signs below it. v242.

- Skipped: Intersport Klotz (interior-only gallery), Stern-Apotheke (inside Stern-Center), Volksbank (Street View by coordinate snaps to Gustaggio interior; try Maps place gallery by exact name next time). Staufer-Apotheke and Kreissparkasse were already built. Street View by lat/lon often snaps into interior panos in the old town: prefer place-gallery exterior thumbnails.
- Mornhinweg: already built (ec4667a), skip.
- Gert Held (Cityfriseur, Maps 48.7091214,9.0028867): gallery not viewed yet (browser pane would not render); next candidate.
- Gert Held: built (held): grey fascia GERT HELD Cityfriseur + WELLA, hair-model posters, Z1 sign, Hairdreams blade, A-board. Maps Street View 2024.
- Körber Optik (koerber, Ziegelstr. 6): granite cladding, stone-framed window, black KÖRBER box sign + Augenoptik board, cream shutter door, steps, grating. Maps Street View 2022.
- Ami Friseursalon: already built, skip.

- (branch clever-lamarr) Hohl Optik (Planiestr. 19) built as `hohl` from Maps photos 2016/2022 (commit d05a4ad). Eiscafe Venedig was already built (OSM name "Gelateria Stadtcafé" is the same place). Pop's Burger & Sportsbar (-117,177): photos are food/interior only and Street View at the pin is an upper-floor office -> skipped.
- (branch clever-lamarr, bottom-up from the OSM list, separate from the shop-facades branch) built as custom functions in shops.js, each from Maps exterior photos: Hohl Optik `hohl`, Mieder Müller `mieder` (east wall of building 8014), Final Cut Barbershop `finalcut`, Valentino Haircompany `valentino` (the OSM "Vince Haircompany" point is this shop; Maps pin was 10 m away), Coiffeur Erdal `erdal` (Poststraße), Enrique's SchnittRaum `enrique`. Method that worked: Maps place -> photos -> "Exterior" category, pin -> xz with pyproj, `fetch('city/buildings.json')` in the game tab to list walls near the pin, pick the one facing the street, overhead `__dev.shots` to confirm. Merge note: these entries and the shop-facades branch both edit shops.js (SHOPS list and the custom table), expect a trivial conflict.

- Skipped (no usable exterior photos in the Maps gallery, 2026-12-06): Golden Cut Gentlemen (no Sindelfingen listing found), Pizza boy Untere Torgasse 7 (food photos only), Fielmann (inside Stern Center), Corners Wettbachstrasse 2 (terrace photos only: green chairs, white umbrellas, no facade).
- Done: Friseur Giuseppe Untere Torgasse 10 (254fa00).
- Done: Paul's (cd549ff), Pieksfein Piercing & Tattoo Wettbachstrasse 15 (position only approximate: Maps pin converted to game coords is about 6 m off, wall is a short stub next to the Schweppelesgaesschen alley; move the at point if the real corner wall is found).
- Done: Sehne Untere Vorstadt 5 upgraded from generic spec to custom builder sehnefront (mesh cladding, balcony, open entrance, paved forecourt). Skipped: Devran Kebap (food/interior photos), Bubble it (no photos), Weltladen (not in old town).
- Done: Caffista Wettbachstrasse 13 (OSM point -294.6,134.8; facade faces west to the street). Skipped: Einfach Brot (stand inside the Markthalle); Wirtshaus Zum Erdinger already has a custom builder.
- Done: City Elsaesser Untere Vorstadt 13-15 (OSM point -188.6,111.1, facade faces east).

- Ana Nails & Kosmetik (Lange Str. 5): built as custom builder `ananails` (Maps photo 10/2024). Time for Beauty: skipped, only interior photos.

- Weinkult (Untere Vorstadt 10): custom builder `weinkult` (Maps photo 11/2023); placed beside Funzel from the pin, position approximate. Haar Cos: skipped (street-view only). Tooling note: when the in-app browser hangs, headless Chrome via global playwright works (scratchpad shoot.js idea: channel chrome, swiftshader args, __dev.cam + __dev.grab).
- Restaurant Adria: not on Maps any more (probably closed), skip.
- 1988 Friseur (y1988, Ziegelstr. 15): black front, 19 88 fascia, silver-framed window, door with steps, hanging moon board; shifted/narrowed (len 4.6) to clear the Evren Kebap neighbour. Maps 2016/2026.
- Haar Cos (Hintere Gasse): only 2022 Street View with scaffolding and a container in front, no usable exterior photos; skip.
- Enrique's Schnittraum: gallery is hair/interior only; skip.
- Final Cut Barbershop (finalcut, -113.4,149.6): black front, backlit sign, 3 glowing windows. NOTE: every custom entry needs cover:true or the old LoD2 windows show beside it (user feedback 2026-12-09); added to Gert Held, Körber, 1988, Final Cut, Mornhinweg, Georgii. Still missing cover: Zum Rad, Juwelier-Kutsche, Bierhäusle, Bacchus, Müller, NKD, Amphora, banks, Ideal, hotels, Optiker Mezger, Koch, Firnrohr, terraces etc. (older builds, check each).
- Coiffeur Erdal (erdal, Poststr. 7): glass front between turquoise columns, ERDAL COIFFEUR sign with dark-red text stripes, mannequin displays, 3 shrub tubs. Maps 2018/2023.
- Café Lagano: gallery interior/food only; skip.
- Weltladen (weltladen, Corbeil-Essonnes-Platz 10): plaster front tinted to match LoD2 wall (a lighter patch looked like a sticker), green door, orange plate + banner, grid arched window, bollards. Maps photo.

- Marktstüble (pub): skipped, gallery is beer ads/interior/terrace views only, no usable exterior photo.
- Kindersache (Ziegelstr.): skipped, permanently closed, front changed since 2022.
- Fielmann: skipped (inside Stern-Center mall). Paul's bar: skipped (bar, few photos).
- The House of Döner: skipped, food/interior-only gallery.
- Golden Cut (Lange Str. 16): skipped, no photos at all.
- Ernsting's family: skipped (Stern-Center).
- SoHo Brasserie: skipped, interior/food-only gallery.
- Sindelfinger Tor (pub): skipped, permanently closed.
- Melis Hair Styling (Bahnhofstr. 1): skipped, only one 2017 close-up photo.
- Gelateria Stadtcafé auto entry (-13,-54): duplicate of the already built Eiscafe Venedig, skip. Core-area candidates are nearly exhausted; remaining ones are interior-only, closed or in malls.
- J.O. Outlet-Store (Gartenstr. 13) built as CUSTOM.jo (Maps photo 12/2020 + Street View 09/2023): beige granite cladding, blue-grey framed glass front with door, gold 3D '13', white box sign 'J.O. outlet store', black wrought-iron tree guard with a young tree; cover:true; auto entry removed. Faces east on the building's yard side, a low garage block hides it from the street (as the real passage).
- Mode Klein: already built earlier (CUSTOM.modeklein at [-76.4,55.4]); a second attempt was reverted. Always grep SHOPS for the name before building.
- New Yorker: skipped (Stern-Center and Breuningerland, both malls).
- Euro Fashion Center (Mahdentalstr. 100): skipped, it is a large glass office/showroom block with atrium, not a street storefront, and lies ~2.3 km east of the centre.
- DreamBurger Point (Untere Vorstadt 8) built as CUSTOM.dreamburger from the single exterior Maps photo (02/2025): glass pavilion front, white mullions, wood-slat interior with plant wall, black burger banner, red lettering, open door; cover:true; auto entry removed. Note: __dev.shots y is relative to terrain height.
- Bäckerei Freitag - Pascals Cafe (Liebenzeller Str. 34/2): skipped, interior/food-only gallery.
- Bäckerei Celik (Schwertstr. 1): skipped, the exterior is a plain two-storey plaster building with roller shutters and a small sign board, no storefront to build.
- Burger King (Eschenbrünnlestr. 2) built as CUSTOM.burgerking from the Maps night photo (10/2024): dark cladding, lit glazing with red booths, red fascia with BURGER KING + logo discs, BK emblem, HOME OF THE WHOPPER panel, shrubs; cover:true; auto entry removed. Facade faces west at [1693.5,310.7].
- McDonald's (Tilsiter Str. 7): skipped, it sits inside Breuningerland (interior hero photo).
- TUI ReiseCenter (Wurmbergstr. 1): skipped, hero photo is a stock Singapore image and no exterior shots. GEERS, Intersport (interior-only), Deichmann (mall), Volksbank were already handled earlier. Remaining unviewed auto candidates: Caffista, City Elsaesser, Colloseum, Weigl Zweiradzentrale, Piano Hoelzle, Blumen Flora, Lakimii, Fon Saisombat.
- Weigl Zweiradzentrale (Zimmerstr. 20) built as CUSTOM.weigl from Maps exterior photo (11/2017): white plaster ground floor, blue steel beam band with lettering, blue-framed glazing with bikes and posters, door, sandwich board. cover:true, len 14; auto entry removed.
- Piano Hoelzle (Bahnhofstr. 43): skipped, large red-brick office block (WiPlus) with vertical banner sign only; interior photos otherwise.
- Blumen Flora (Bachstr. 19) built as CUSTOM.blumenflora from Maps exterior photo (10/2017): cream kiosk wall, grey fascia with pink flower logo, flower-filled window under green striped awning (tilt needs rotation.order YXZ), open bay with flower stands, barrel. cover:true; auto entry removed.
- Caffista (Wettbachstr. 13) built as CUSTOM.caffista from Maps exterior photos: white plaster ground floor, white-framed windows with espresso machines, dark glass door, pink Caffista fascia lettering, square corner sign, half-timbered upper storey over the LoD2 grey. cover:true; auto entry removed. Gallery viewer was blank, used zoomed thumbnails only.
- Colloseum: skipped, permanently closed and inside Stern Center.
- Lakimii (Planiestr. 21): skipped, gallery is tattoo artwork only.
- City Elsaesser Licht und Wohndesign (Untere Vorstadt 13-15) built as CUSTOM.cityelsaesser from Maps exterior thumbnails: white plaster front, brown timber piers, two lamp-filled lit windows, recessed entrance with canopy, brown fascia with pink city, orange cone lamp. cover:true; auto entry removed.
- Waffenhandel Faude (Vaihinger Str. 14): skipped, only a yellow/white shutter-window thumbnail and a tiny Street View frame of a mixed block, not enough to model.
- Kunst- und Posterhaus (Obere Vorstadt 29) built as CUSTOM.kunsthaus from a Maps exterior photo: cream front, yellow KUNSTHAUS board, vertical colourful banners, two multi-pane windows with framed posters, recessed glass door under overhang, red/white bollards. LESSON: pickWall chose a 3.5 m stepped wall segment here; this builder ignores wl.L and spans several segments (len 7, at [-208.2,-315.6]). Check len in-game by the bollard spacing. cover:true; auto entry removed. Also: __dev.shots only writes when the preview pane is shown (show_pane preview first).
- Concept Store puhabo (Ziegelstr. 9): skipped, interior-only gallery.
- Heininger Farben & mehr (Hirsauer Str. 4) built as CUSTOM.heininger from one Maps exterior photo: plain white house wall with big white logo sign board, brown-framed windows, white utility van at the kerb. Simple build (photo shows just that). cover:true. Remaining unchecked candidates from the Maichinger Str. search: Harald Kogel Sanitaetshaus (Maichinger Str. 54), Messner's Bauernladen (Stuttgarter Str. 2), Klauss & Klauss Getraenke (Stuttgarter Str. 53).
- Harald Kogel Orthopaedie-Technik (Maichinger Str. 54) built as CUSTOM.kogel from Maps photo 07/2017: single-storey shop box with flat canopy, teal KOGEL lettering, glass door + big window, pole sign, bike rack, white house above with blinds windows. Next candidates: Messner's Bauernladen (Stuttgarter Str. 2), Klauss & Klauss Getraenke (Stuttgarter Str. 53).
- Messner's Bauernladen (Stuttgarter Str. 2, Maichingen): good 2013 exterior (glass canopy, green script lettering, apple crates) but pin maps to x~-2758,z~-1778, beyond the shop data range (auto shops end at x -2414) -> skipped; revisit only if the map is extended.
- Klauss & Klauss Getraenkemarkt (Stuttgarter Str. 53, Maichingen): clear Maps exterior (white box, black script sign, glass EINGANG, bottle poster) but there is no LGL building footprint there (pickWall returns null, builder drew nothing) -> skipped, reverted. Rule: shops need LGL footprints; Maichingen north (x < ~-1900) has none.
- Kovas Cevape Burger (Bahnhofstr./Altinger Str.) built as CUSTOM.kovas from Maps photo: glass shopfront with NEU stickers, yellow Kovas sign, steps + railing, orange banners, green A-frame, picnic table. Auto entry removed. Remaining candidates: Sport Arena (-285.1,557.5), Beauty Bar (76.5,110.8), Fon Saisombat (-175,-68.7).
- Sportarena (Hanns-Martin-Schleyer-Str. 9): Maps page has no photos -> skipped.
- Saisombat Thai Massage (Untere Vorstadt area): gallery is interior only (green treatment rooms) plus one cropped ground-floor window -> skipped. Beauty Bar (76.5,110.8) still unchecked.
- Optician sweep: Augenblick Optik (Bruehlstr. 2) is in Maichingen (outside LGL); Ace & Tate is Stuttgart; Fielmann/Binder/Mister Spex/Apollo/KRASS are mall units (Stern Center/Breuningerland) -> nothing to build. Hohl/Mezger already handled.
- Valentino Haircompany (Untere Vorstadt 4) built as CUSTOM.valentino from Maps photo: white plaster ground floor, brick upper floor with white windows, grey sign board with VH logo, frosted-band windows, glass door with 2 steps, black plinth. Hairdresser sweep: other salons (La Belle, Ami, Erdal, Enrique, Doli, My Hairstyle, Haarkultur, Star Style) still unchecked/handled per grep.
- La Belle Friseur Beauty (Untere Vorstadt 1): gallery interior only (red chairs, mirrors) -> skipped.
- My Hairstyle (Grabenstr. 25) built as CUSTOM.myhairstyle from Maps photo 05/2019: grey plaster wall, house number 25, half-shuttered window with white script film, black door + sign panel, grey garage door, shuttered upper windows. Auto entry removed. Remaining hair salons: Haarkultur by Klaudija (Boeblinger Str. 13), Star Style (Mercedesstr. 11/1, Stern Center area).
- Haarkultur by Klaudija (Boeblinger Str. 13): hero photo is an interior logo wall, photo viewer shows no exterior -> skipped.
- Handy/Zubehoer #1 (Mercedesstr. 1) built as CUSTOM.handyzubehoer from Maps photo 03/2025: grey house, dark granite pilaster, dark canopy, black sign band, purple variatel panels, REPARATUR window, glass door. Other phone shops: Handy Doktor-BB already handled, o2/Telekom are mall units.
- Loewen-Apotheke (Hirsauer Str. 8): closed (window notice, last day 27.3.2024) -> skipped. Pharmacy sweep: Apotheke am Marktplatz/Rotbuehl/Staufer/Sonnen already handled; Stern/Breuningerland ones are mall units.
- Bernardo's Cafe & Eis (Hanns-Martin-Schleyer-Str. 9) built as free-standing kiosk CUSTOM.bernardos (new SHOPS flag free:true: planShops now keeps entries with no nearby wall, use for stand-alone kiosks): wooden slat box, dark roof overhang, white sign band, serving hatch, red parasol, yellow/red chairs. Position from Maps pin, facing +z (south); not verified against Street View orientation.
- Shell Neckarstrasse 10: Maps photos are canopy close-ups and interior only, no usable street-side facade -> skipped.
- Sara's Baeckerei (Nikolaus-Lenau-Platz 20): no Maps photos -> skipped. Bakery sweep: Freitag/Balkan Ideal/Sehne already handled.
- Blumenhaus Stach (Arthur-Gruber-Str. 32): Maps photos are interior + bouquets only -> skipped. Florist sweep: Flora built, Fink skipped earlier, Blume2000 mall, Blumen Center closed, Hartenbauer/Stierle outside area or cemetery nursery.
- Travel agencies sweep: Reise Insel (Calwer Str. 10) has no Maps photo gallery -> skipped; TUI/Levent already handled; Euro Lloyd/ADAC/Meiers are Breuningerland mall units; Anders Hirsauer Str. 6 no photos.
- stores.md list is now fully built or skipped (checked every row). Makawi Supermarkt Metzgerei (Vaihinger Str. 12): no Maps photos, Street View at the pin shows Rathausplatz instead -> skipped. Metzgerei Mornhinweg already built; Woehr is Dagersheimer Str. (outside area). Next ideas: categories not yet swept (Kiosk/Tabak, Bank/Sparkasse branches, Friseur outside centre, Fahrschule, Reinigung).
- Apotheke im Spitzholz built (CUSTOM.spitzholz) from a user 360 pano (06/2023): cream upper floor, concrete canopy, ribbon window with red lettering band on glazed-brick dado, glass-block pier, recessed door, planter, red A sign. Auto entry removed, shops_auto v48. Checked from front/left/right; only one review pass, sign is not rotated perpendicular.
- Vereinigte Volksbanken Filiale Spitzholz (Feldbergstr. 59): no Maps photos -> skipped (shares the Spitzholz arcade with the pharmacy).

- Champa Thai-Lao-Imbiss (Untere Vorstadt 8): custom builder `champa` (Maps photos 2021/2026), placed south of Weinkult along the same wall; position approximate.
- TEDi (Mercedesstr. 12): skipped, inside Stern Center mall (no street facade).
- Restaurant am Wettbach (OSM) = Wettbachstr. 1, already built as Erdinger. La Dolce Vita: permanently closed, skipped.
- Lakimii tattoo (Planiestr. 21): skipped, gallery has only tattoo art, no exterior.
- SoHo Brasserie (closed, inside Markthalle), Pops Burger (interior-only photos): skipped.
- Marktstueble (Untere Vorstadt 1): skipped, gallery has no facade photo (beer ad, interiors).
- Gasthof Post / Post Hotel (Untere Vorstadt): a whole hotel building, not a storefront; skipped.
- Intersport Klotz (Wettbachstr. 4): large store, gallery has interiors + a plaza shot, no usable facade; skipped.
- Ristorante Zum Rad (Wettbachstr. 6): custom builder `zumrad` (Maps photo 12/2025), placed at OSM point (-289, 99.6).
- Piccolo Bar (Wettbachstr. 3): custom builder `piccolo` (Maps photo 06/2022), at OSM point (-269.6, 99); lane is narrow (<6 m), so shots from the street must be close.
- DreamBurger Point (Untere Vorstadt 8): skipped, night photo of a small slat-clad kiosk partly hidden by a car, mostly food photos.
- 's Café (Turmgasse 7): custom builder scafe (Maps photo 12/2025), at OSM point (-145.3, 2.9).

- Gustaggio: already built by the shop-facades session (custom gustaggio); skipped.
- Sitt Wein (Lange Str. 22): gallery only interiors/wine dispenser; Street View renders black in the in-app pane; skipped.
- Eis Vivaldi: Maps finds no Sindelfingen place; skipped.
- Ichiban Sushi Bar: inside Calwer Carree mall (no street facade); skipped.
- Bellucci (Wettbachstr. 23): permanently closed; Segafredo: inside Stern Center mall; skipped.
- Tawan Thai Massage: gallery interiors only; skipped.
- Löwen-Apotheke Hirsauer Str. 8: window notice says last opening day 27.3.2024 (closed); skipped.
- Tawan, Ichiban, Segafredo etc. see above. Note: Street View DOES work from a place gallery thumbnail (click the Street View tile).
- Built: Spitalscheune (half-timbered, green barn door, glowing blue sign); Leuchtturm shares the lane, not built.
- Leuchtturm: same address as Spitalscheune (Hintere G. 35/1), same house; skipped.
- Built: Palast Kebap (Mercedesstr. 9, notch in the Yazgülü building; len 6.2 to fit).
- Joti's Grill (now Gyros bei Teo, Ziegelstr. 35): gallery food only; skipped.
- Bistro Freestyle: permanently closed; Ernsting's family and the rest of the Mercedesstr. 12 shops (Deichmann, KiK, C&A, Woolworth, New Yorker, ...) are inside Stern Center; Mister Misses not found on Maps; skipped.
- Built: Piano Hölzle (Bahnhofstr. 43, red brick factory front, totem sign).
- Built: Roberto Pianu Stylisten (Obere Vorstadt 45, corner, black sign band). Restaurant Viola: closed, skipped.
- Kovas Burger & Cevapcici: already built by the shop-facades session; skipped.
- Built: Haarkultur by Klaudija (Boeblinger Str. 13).
- The Rooster Ink (closed), Reise Insel (no photos), Feri Beauty Hair (Street View shows a parking ramp, no shopfront); skipped.
- Built: Oliver Britsch Juwelier (Ziegelstr. 24, white awnings, round emblem, tree).
- Wirtshaus Zum Erdinger: already built (erdinger custom); skipped.
- Restaurant Adria (Planiestrasse 20): built (dark glass pavilion, ADRIA sign band). Café Lagano skipped: only interior photos.
- Kindersache skipped (permanently closed). Hagenlocher Raumausstattung (Ziegelstrasse 13) built.
- Skipped: Caliente Cafe-Bar (only night/interior photos), Pizzeria La Fontana (closed, food/interior only).
- Baradona skipped (dark arcade, no facade). Hörakustik Hundt (Bahnhofstrasse 2) built.
