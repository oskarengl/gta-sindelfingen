// Street lamps from OpenStreetMap for city.html (realism item 3, 2026-12-14).
// Reads raw/osm.json + raw/osm_nodes.json, writes city/lamps.json { ways, signs }: ways = one entry per lit way (lit=yes|24/7|automatic|limited|interval):
//   { p: [x, z, ...] (data-utm.js frame), t: highway, w: carriageway width as the game draws it (0 for paths), o: oneway,
//     b: bridge, n: name }
// Run from the project folder:  node "helper scripts/lamps.js"
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const raw = JSON.parse(fs.readFileSync(path.join(root, 'raw', 'osm.json')));
const LAT0 = 48.709, LON0 = 9.003;
function utm32(lat, lon) {   // same as convert_osm.js
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9996, lon0 = 9 * Math.PI / 180;
  const n = f / (2 - f), A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64);
  const al = [0, n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
  const phi = lat * Math.PI / 180, lam = lon * Math.PI / 180 - lon0, e2 = 2 * Math.sqrt(n) / (1 + n);
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e2 * Math.atanh(e2 * Math.sin(phi)));
  const xi = Math.atan(t / Math.cos(lam)), eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let E = eta, N = xi;
  for (let j = 1; j <= 3; j++) { E += al[j] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta); N += al[j] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta); }
  return [500000 + k0 * A * E, k0 * A * N];
}
const [UE0, UN0] = utm32(LAT0, LON0);
const proj = (g) => { const [e, n] = utm32(g.lat, g.lon); return [Math.round((e - UE0) * 10) / 10, Math.round((UN0 - n) * 10) / 10]; };
const ROAD_W = { primary: 11, primary_link: 6, secondary: 9.5, secondary_link: 6, tertiary: 8, tertiary_link: 6, unclassified: 6.5,
  residential: 6.5, living_street: 5, service: 4, pedestrian: 0, footway: 0, path: 0, cycleway: 0 };
const LIT = new Set(['yes', '24/7', 'automatic', 'limited', 'interval', 'sunset-sunrise']);
const out = [];
for (const e of raw.elements) {
  const t = e.tags || {};
  if (e.type !== 'way' || !e.geometry || !(t.highway in ROAD_W) || !LIT.has(t.lit) || t.tunnel === 'yes' || t.indoor === 'yes' || t.area === 'yes') continue;
  if (t.highway === 'service' && t.service !== undefined && t.service !== 'alley') continue;
  const o = { p: e.geometry.map(proj).flat(), t: t.highway, w: ROAD_W[t.highway] };
  if (t.oneway === 'yes') o.o = 1; if (t.bridge === 'yes') o.b = 1; if (t.name) o.n = t.name;
  out.push(o);
}
// give-way and stop signs (nodes): [x, z, 0 give way | 1 stop, direction] (direction: 'f' / 'b' along the way, a compass
// bearing in degrees, or '' when not tagged; the game finds the approach from the junction it belongs to)
const nodes = JSON.parse(fs.readFileSync(path.join(root, 'raw', 'osm_nodes.json')));
const signs = [];
for (const e of nodes.elements || nodes) {
  const t = e.tags || {};
  if (e.type !== 'node' || (t.highway !== 'give_way' && t.highway !== 'stop')) continue;
  const d = t.direction === 'forward' ? 'f' : t.direction === 'backward' ? 'b' : /^\d+$/.test(t.direction || '') ? +t.direction : '';
  signs.push([...proj(e), t.highway === 'stop' ? 1 : 0, d]);
}
// Zone 30 entrances: an end node of a zone:maxspeed=DE:30 way that it shares with a drivable way outside the zone.
// [x, z, dx, dz, w]: the node, the unit direction into the zone (towards the way's next point), the zone street's width
const DRIVE = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'trunk', 'trunk_link']);
const isZone = (t) => t['zone:maxspeed'] === 'DE:30' || t['maxspeed:type'] === 'DE:zone30' || t['maxspeed:type'] === 'DE:zone:30';
const outside = new Set();
for (const e of raw.elements) { const t = e.tags || {}; if (e.type === 'way' && e.nodes && DRIVE.has(t.highway) && !isZone(t)) for (const n of e.nodes) outside.add(n); }
const zones = [];
for (const e of raw.elements) {
  const t = e.tags || {};
  if (e.type !== 'way' || !e.nodes || !e.geometry || e.geometry.length < 2 || !DRIVE.has(t.highway) || !isZone(t)) continue;
  for (const [i, j] of [[0, 1], [e.nodes.length - 1, e.nodes.length - 2]]) {
    if (!outside.has(e.nodes[i])) continue;
    if (t.oneway === 'yes' && i !== 0) continue;           // one-way streets are only entered at their start
    const [x, z] = proj(e.geometry[i]), [x1, z1] = proj(e.geometry[j]), l = Math.hypot(x1 - x, z1 - z) || 1;
    zones.push([x, z, Math.round((x1 - x) / l * 1000) / 1000, Math.round((z1 - z) / l * 1000) / 1000, ROAD_W[t.highway] || 6.5]);
  }
}
console.log('zone 30 entrances', zones.length);
fs.writeFileSync(path.join(root, 'city', 'lamps.json'), JSON.stringify({ ways: out, signs, zones }));
console.log('signs', signs.length);
const by = {}; for (const o of out) by[o.t] = (by[o.t] || 0) + 1;
console.log('lit ways', out.length, JSON.stringify(by), 'kB', Math.round(fs.statSync(path.join(root, 'city', 'lamps.json')).size / 1024));
