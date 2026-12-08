// Converts raw/osm.json (Overpass "out geom") into data.js for the game.
// Run from the project folder:  node "helper scripts/convert_osm.js"
//   add "utm" to project with real UTM32 metres (same frame as city/ from convert_lgl.js) into data-utm.js
// Coordinates become local metres around the origin: x = east, z = south.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const raw = JSON.parse(fs.readFileSync(path.join(root, 'raw', 'osm.json')));

// Marktplatz Sindelfingen-ish; the bbox centre
const LAT0 = 48.709, LON0 = 9.003;
const MX = 111320 * Math.cos(LAT0 * Math.PI / 180), MZ = 110540;
const UTM = process.argv.includes('utm');
function utm32(lat, lon) { // GRS80 transverse Mercator, zone 32 (same as convert_lgl.js)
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
const proj = UTM
  ? (g) => { const [e, n] = utm32(g.lat, g.lon); return [Math.round((e - UE0) * 10) / 10, Math.round((UN0 - n) * 10) / 10]; }
  : (g) => [Math.round((g.lon - LON0) * MX * 10) / 10, Math.round(-(g.lat - LAT0) * MZ * 10) / 10];

const ROAD_W = {
  motorway: 14, trunk: 12, primary: 11, secondary: 9.5, tertiary: 8, primary_link: 6, secondary_link: 6, tertiary_link: 6,
  unclassified: 6.5, residential: 6.5, living_street: 5, service: 4, pedestrian: 5,
  footway: 2.2, path: 1.8, cycleway: 2.2, track: 3, steps: 2, escape: 3,
};
const DRIVABLE = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'primary_link', 'secondary_link', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'service']);

function buildingHeight(t) {
  const h = parseFloat(t.height);
  if (!isNaN(h)) return h;
  const lv = parseFloat(t['building:levels']);
  if (!isNaN(lv)) return Math.max(2.8, lv * 3.1 + (t['roof:levels'] ? parseFloat(t['roof:levels']) * 2.2 : 1.2));
  const b = t.building;
  if (b === 'garage' || b === 'garages' || b === 'shed' || b === 'carport' || b === 'hut' || b === 'roof') return 3;
  if (b === 'church' || b === 'cathedral') return 18;
  if (b === 'industrial' || b === 'warehouse' || b === 'retail') return 11;
  if (b === 'apartments' || b === 'commercial' || b === 'office') return 14;
  return 7.5;
}

const out = { origin: [LAT0, LON0], buildings: [], roads: [], areas: [], water: [], rail: [] };

for (const e of raw.elements) {
  if (e.type !== 'way' || !e.geometry || e.geometry.length < 2) continue;
  const t = e.tags || {};
  const pts = e.geometry.map(proj);
  const flat = pts.flat();
  const closed = pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];

  if (t.building) {
    if (!closed) continue;
    const b = { p: flat.slice(0, -2), h: Math.round(buildingHeight(t) * 10) / 10 };
    if (t.name) b.n = t.name;
    if (t.building !== 'yes') b.k = t.building;
    if (t.amenity) b.a = t.amenity;
    if (t.min_height || t['building:min_level']) continue; // overhangs/bridges: skip for now
    out.buildings.push(b);
  } else if (t.highway) {
    if (closed && (t.area === 'yes' || t.highway === 'pedestrian')) {
      out.areas.push({ p: flat.slice(0, -2), k: 'plaza' });
      continue;
    }
    const w = ROAD_W[t.highway];
    if (!w) continue;
    const r = { p: flat, w, t: t.highway };
    if (DRIVABLE.has(t.highway)) r.d = 1;
    if (t.name) r.n = t.name;
    if (t.bridge === 'yes') r.b = 1;
    if (t.tunnel === 'yes') { if (r.d) { r.l = +(t.layer || -1); (out.tunnels = out.tunnels || []).push(r); } continue; } // own list: the game builds underpasses from them
    if (t.oneway === 'yes') r.o = 1;
    out.roads.push(r);
  } else if (t.waterway) {
    // open water only: culverted streams run under the town, ditches/drains are too small to show
    if (t.tunnel || t.covered === 'yes' || !['river', 'stream', 'canal'].includes(t.waterway) || +(t.layer || 0) < 0) continue;
    out.water.push({ p: flat, w: t.waterway === 'river' ? 10 : t.waterway === 'canal' ? 6 : 2.5, ...(t.name ? { n: t.name } : {}) });
  } else if (t.railway) {
    if (t.tunnel === 'yes' || t.railway === 'platform' || closed) continue;
    // k: rail, light_rail, disused, abandoned, construction ...; b: bridge; s: service (siding, yard, spur); u: usage
    out.rail.push({ p: flat, k: t.railway, ...(t.bridge && t.bridge !== 'no' ? { b: 1 } : {}), ...(t.service ? { s: t.service } : {}), ...(t.usage ? { u: t.usage } : {}) });
  } else if (closed) {
    const k = t.natural === 'water' || t.landuse === 'basin' ? 'water'
      : t.natural === 'wood' || t.landuse === 'forest' ? 'wood'
      : t.natural === 'scrub' ? 'scrub'
      : t.leisure === 'pitch' ? 'pitch'
      : t.landuse === 'cemetery' ? 'cemetery'
      : t.landuse === 'allotments' || t.leisure === 'garden' ? 'garden'
      : 'grass';
    out.areas.push({ p: flat.slice(0, -2), k });
  }
}

// street and rail furniture from raw/osm_nodes.json (Overpass nodes: signals, crossings, stops; see the handoff)
const nodesFile = path.join(root, 'raw', 'osm_nodes.json');
if (fs.existsSync(nodesFile)) {
  const I = { lights: [], cross: [], rsig: [], sw: [], lx: [], stops: [], plat: [], station: [] };
  for (const e of JSON.parse(fs.readFileSync(nodesFile)).elements) {
    const t = e.tags || {};
    if (e.type === 'node') {
      const [x, z] = proj(e);
      if (t.highway === 'traffic_signals') I.lights.push([x, z, t['traffic_signals:direction'] || '']);
      if (t.highway === 'crossing' || t.crossing) I.cross.push([x, z, t.crossing === 'zebra' || t['crossing:markings'] === 'zebra' || t.crossing_ref === 'zebra' ? 'zebra' : t.crossing === 'traffic_signals' ? 'signals' : t.crossing === 'marked' ? 'marked' : 'plain']);
      if (t.railway === 'signal') I.rsig.push([x, z, t['railway:signal:direction'] || '', Object.keys(t).find((k) => /^railway:signal:(main|combined|distant|shunting|minor)$/.test(k)) || '']);
      if (t.railway === 'switch') I.sw.push([x, z]);
      if (t.railway === 'level_crossing' || t.railway === 'crossing') I.lx.push([x, z, t['crossing:barrier'] || '']);
      if (t.highway === 'bus_stop') I.stops.push([x, z, t.name || '', t.shelter === 'yes' ? 1 : 0]);
      if (t.railway === 'station' || t.railway === 'halt') I.station.push([x, z, t.name || '']);
    } else if (e.type === 'way' && e.geometry) {
      const pp = e.geometry.map(proj).flat();
      if (t.amenity === 'bus_station') I.zob = I.zob || [], I.zob.push({ p: pp, n: t.name || '' });
      else if (t.railway === 'platform' || t.public_transport === 'platform' || t.highway === 'platform') I.plat.push({ p: pp, rail: t.railway === 'platform' || t.train === 'yes' ? 1 : 0, n: t.name || '', ref: t.ref || t['local_ref'] || '' });
    }
  }
  out.infra = I;
}

// walls, fences, hedges, guard rails from raw/osm_barriers.json (Overpass: way[barrier~wall|fence|retaining_wall|hedge|
// guard_rail|...], out geom). k = barrier kind, m = fence_type / material, h = height in m if tagged
const barFile = path.join(root, 'raw', 'osm_barriers.json');
if (fs.existsSync(barFile)) {
  out.barriers = [];
  for (const e of JSON.parse(fs.readFileSync(barFile)).elements) {
    if (e.type !== 'way' || !e.geometry || e.geometry.length < 2) continue;
    const t = e.tags || {}, h = parseFloat(t.height);
    const b = { p: e.geometry.map(proj).flat(), k: t.barrier, m: t.fence_type || t.material || t.wall || '' };
    if (h > 0 && h < 15) b.h = h;
    out.barriers.push(b);
  }
}

const js = '// Generated by helper scripts/convert_osm.js from OpenStreetMap data (c) OpenStreetMap contributors, ODbL.\n'
  + 'window.CITY = ' + JSON.stringify(out) + ';\n';
fs.writeFileSync(path.join(root, UTM ? 'data-utm.js' : 'data.js'), js);
console.log(`buildings ${out.buildings.length}, roads ${out.roads.length}, areas ${out.areas.length}, water ${out.water.length}, rail ${out.rail.length}; ${(js.length / 1e6).toFixed(2)} MB`);
