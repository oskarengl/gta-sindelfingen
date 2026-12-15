// Road markings and surfaces from OpenStreetMap for city.html (realism item 4, 2026-12-14).
// Reads raw/osm.json, writes city/markings.json { roads: { key: { s, l, c } } }, key = "x,z|n" (first point in the
// data-utm.js frame, number of points) so the game can find its own road for each way:
//   s: 1 cobbles (sett, cobblestone, unhewn_cobblestone), 2 concrete pavers (paving_stones)
//   l: lane count when the way has lane lines (one-way with 2+ lanes, two-way with 4+)
//   c: painted cycle lanes: 1 right, 2 left, 3 both (cycleway*=lane, relative to the way's direction)
// Run from the project folder:  node "helper scripts/markings.js"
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

const DRIVE = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'service', 'trunk', 'trunk_link']);
const roads = {}; const st = { s1: 0, s2: 0, l: 0, c: 0 };
for (const e of raw.elements) {
  const t = e.tags || {};
  if (e.type !== 'way' || !e.geometry || e.geometry.length < 2 || !DRIVE.has(t.highway) || t.tunnel === 'yes') continue;
  const o = {};
  const sf = t.surface || '';
  if (/^(sett|cobblestone|unhewn_cobblestone|cobblestone:flattened)$/.test(sf)) { o.s = 1; st.s1++; }
  else if (sf === 'paving_stones' && t.highway !== 'service') { o.s = 2; st.s2++; }
  const ln = parseInt(t.lanes, 10), ow = t.oneway === 'yes';
  if (ln >= 2 && ow || ln >= 4 && !ow) { o.l = Math.min(ln, 6); st.l++; }
  const lane = (v) => v === 'lane' || v === 'shared_lane' && false;
  let c = 0;
  if (lane(t.cycleway) || lane(t['cycleway:both'])) c = 3;
  if (lane(t['cycleway:right'])) c |= 1;
  if (lane(t['cycleway:left'])) c |= 2;
  if (c === 3 && ow && !lane(t['cycleway:left']) && !lane(t['cycleway:both'])) c = 1;   // cycleway=lane on a one-way street: on its right
  if (c) { o.c = c; st.c++; }
  if (!Object.keys(o).length) continue;
  const P = e.geometry.map(proj);
  roads[P[0][0].toFixed(1) + ',' + P[0][1].toFixed(1) + '|' + P.length] = o;
}
console.log('markings', st, Object.keys(roads).length);
fs.writeFileSync(path.join(root, 'city', 'markings.json'), JSON.stringify({ roads }));
