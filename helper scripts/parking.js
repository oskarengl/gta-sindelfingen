// Street parking from OpenStreetMap for city.html (realism item 2, 2026-12-14).
// Reads raw/osm.json, writes city/street_parking.json: one entry per drivable way that could hold parked cars:
//   { p: [x, z, ...] (same UTM frame as data-utm.js), t: highway, w: carriageway width (as the game draws it),
//     L / R: kind of parking on the left / right side ('lane', 'street_side', 'half_on_kerb', 'on_kerb', 'shoulder',
//            'no', 'separate', ... ; '' = untagged), Lo / Ro: orientation ('parallel' | 'diagonal' | 'perpendicular'),
//     b: 1 on bridges, n: name }
// Run from the project folder:  node "helper scripts/parking.js"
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
const ROAD_W = { primary: 11, secondary: 9.5, tertiary: 8, unclassified: 6.5, residential: 6.5, living_street: 5, service: 4 };
const out = [];
const side = (t, s) => t['parking:' + s] ?? t['parking:both'] ?? t['parking:lane:' + s] ?? t['parking:lane:both'] ?? '';
const ori = (t, s) => t['parking:' + s + ':orientation'] ?? t['parking:both:orientation'] ?? '';
for (const e of raw.elements) {
  const t = e.tags || {};
  if (e.type !== 'way' || !e.geometry || !(t.highway in ROAD_W) || t.tunnel === 'yes' || t.area === 'yes') continue;
  if (t.highway === 'service' && t.service !== undefined && t.service !== 'alley') continue;   // driveways, aisles
  const L = side(t, 'left'), R = side(t, 'right');
  const o = { p: e.geometry.map(proj).flat(), t: t.highway, w: ROAD_W[t.highway], L, R };
  if (ori(t, 'left')) o.Lo = ori(t, 'left'); if (ori(t, 'right')) o.Ro = ori(t, 'right');
  if (t.oneway === 'yes') o.o = 1; if (t.bridge === 'yes') o.b = 1; if (t.name) o.n = t.name;
  out.push(o);
}
fs.writeFileSync(path.join(root, 'city', 'parking.json'), JSON.stringify(out));
const tagged = out.filter((o) => o.L || o.R).length;
console.log('ways', out.length, 'tagged', tagged, 'kB', Math.round(fs.statSync(path.join(root, 'city', 'parking.json')).size / 1024));
