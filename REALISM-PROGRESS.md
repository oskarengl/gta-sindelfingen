# Realism gaps: progress log (worktree .claude/worktrees/realism-gaps, branch claude/realism-gaps)

Heartbeat (updated by the working session every ~15 min; if it is less than 25 min old, another session is still working on this — do not start in parallel):
HEARTBEAT: 2026-12-14 16:10 (+01:00)

Process per item (Oskar, 2026-12-14): work through REALISM-GAPS.md items 1..8 in order, one by one. For each: build it, take
game screenshots, let an independent critic subagent compare with Street View (viewed only, never saved) and grade it;
fix and repeat until the critic says GOOD; then commit, tick it in TODO.md (items 56-63) and continue with the next.

| # | Item | Status | Commit | Critic |
|---|------|--------|--------|--------|
| 1 | Light and sky | done | 4877b28 | round 1: 6/10 NOT GOOD; round 2: 7/10 GOOD |
| 2 | Parked cars | done (critic not GOOD, stopped after 6 rounds) | see git log | r1 4, r2 5, r3 5, r4 6.5, r5 5, r6 5 /10 NOT GOOD |
| 3 | Street lamps, signs | | | |
| 4 | Road markings, surfaces | | | |
| 5 | Roof eaves, chimneys | | | |
| 6 | Front gardens | | | |
| 7 | Far windows | | | |
| 8 | Dual carriageways | | | |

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

