// Street-furniture physics for city.html: cars (and the player on foot) knock over chairs, tables, parasols, planters, A-frames, benches ...
//
// registerShopProps(env, groups, circleIds) is called once after the shops are built. It walks the freshly built shop groups, finds the
// free-standing things (they touch the ground, are small, and are not hugging a wall), classifies each one by its size into a kind
// (see KIND) and wraps it in a pivot at its base. A builder can force a kind with obj.userData.prop = 'chair' (or 'static'), or skip an
// object with obj.userData.noprop = true.
//
// Everything is asleep until something touches it. propsTick(dt, cars, player) tests the cars (two circles along the body, like the
// wall collision) and the player's feet against props through a 6 m hash grid, so the cost does not grow with the number of props.
// A hit gives the prop a push, an upward kick (light things only) and a tip-over spin; awake props are simulated as an upright cylinder
// (gravity, ground bounce, sliding friction, tipping about the rim, wall bounce) and go back to sleep a moment after they lie still.
//   chair   3.5 kg  flies and tumbles           table   12 kg  slides, hops a little      parasol 30 kg (stone base) tips and slides
//   pot     12 kg   tips, soil stays inside     bench   22 kg  slides, tips slowly        rail    7 kg   (clothes rail) skids and falls
// Fixed things (lamp posts, poles, heavy planters r >= 0.38 m, doors, pilasters) are never touched and keep their static collision.
const G = 9.81, CELL = 6;
const KIND = {   // m kg, e bounce, mu sliding deceleration m/s2, push = share of the car's speed handed over, kick = upward share, spin = tip-over gain, com = centre of mass / height
  chair:   { m: 3.5, e: 0.35, mu: 4.5, push: 1.0,  kick: 0.45, spin: 1.0,  com: 0.5 },
  table:   { m: 12,  e: 0.25, mu: 6,   push: 0.85, kick: 0.2,  spin: 0.6,  com: 0.5 },
  parasol: { m: 30,  e: 0.15, mu: 7,   push: 0.55, kick: 0.04, spin: 0.35, com: 0.3 },
  pot:     { m: 12,  e: 0.2,  mu: 7,   push: 0.5,  kick: 0.1,  spin: 0.5,  com: 0.4 },
  bench:   { m: 22,  e: 0.15, mu: 7,   push: 0.5,  kick: 0.05, spin: 0.4,  com: 0.45 },
  rail:    { m: 7,   e: 0.3,  mu: 5,   push: 0.9,  kick: 0.3,  spin: 0.9,  com: 0.5 },
};
export const P = { THREE: null, terrH: null, collide: null, circles: null, list: [], hash: new Map(), awake: new Set(), stats: { total: 0, kinds: {} }, debug: [] };
if (typeof window !== 'undefined') window.__props = P;

const hkey = (x, z) => Math.floor(x / CELL) * 20011 + Math.floor(z / CELL);
function hashAdd(p) { p.cell = hkey(p.x, p.z); let a = P.hash.get(p.cell); if (!a) P.hash.set(p.cell, a = []); a.push(p); }
function hashMove(p) { const k = hkey(p.x, p.z); if (k === p.cell) return; const a = P.hash.get(p.cell); if (a) { const i = a.indexOf(p); if (i >= 0) a.splice(i, 1); } hashAdd(p); }

// kind from the size of the object (metres): h tall, fx / fz long / short side of its footprint
function classify(h, fx, fz, grp) {
  const r = (fx + fz) / 4;
  if (h >= 1.9) return grp && fz >= 1.4 ? 'parasol' : null;           // a canopy; a thin tall thing is a pole and stays
  if (fx > 1.15) return fz < 0.2 && h > 0.8 ? 'rail' : (h < 1.3 ? 'bench' : null);
  if (h >= 1.3) return fx < 1.0 ? 'pot' : null;                // topiary in a pot, tall plant
  if (h >= 0.35 && h <= 1.15 && r < 0.30) return 'chair';     // chairs, stools, A-frames, bins, small pots
  if (r < 0.62 && h >= 0.6 && h <= 0.95 && fx >= 0.6) return 'table';
  if (r < 0.45) return 'pot';
  return null;
}

function qualifies(env, n) {
  if (n.userData.noprop) return null;
  n.updateWorldMatrix(true, true);
  const THREE = P.THREE, box = new THREE.Box3().setFromObject(n); if (box.isEmpty()) return null;
  const sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const h = sz.y, fx = Math.max(sz.x, sz.z), fz = Math.min(sz.x, sz.z), gnd = P.terrH(c.x, c.z);
  if (!(h > 0.3 && h < 3.6) || box.min.y - gnd > 0.14 || box.min.y - gnd < -0.4) return null;
  if (h < 1.9 && fx > 2.4) return null; if (fx > 4.5) return null;
  if (fz < 0.05) return null;                                   // flat signs, doors, painted panels
  let kind = n.userData.prop || classify(h, fx, fz, n.isGroup); if (!kind || kind === 'static' || !KIND[kind]) return null;
  if (!n.userData.prop) {
    if (P.nearWall && P.nearWall(c.x, c.z) < Math.max(0.4, fz * 0.5 + 0.12)) return null;   // pilaster, plinth, wall bench ... hugging a wall
    if (kind === 'pot' && (fx + fz) / 4 >= 0.38) return null;   // heavy planters stay solid
  }
  const r = kind === 'parasol' ? 0.32 : Math.min(0.55, Math.max(0.12, (fx + fz) / 4));
  return { kind, h, r, x: c.x, z: c.z, gnd: box.min.y, fx, fz, top: box.max.y - box.min.y };
}

function makeProp(env, n, q, colliders) {
  const THREE = P.THREE, k = KIND[q.kind], piv = new THREE.Group();
  piv.position.set(q.x, q.gnd, q.z); piv.userData.batch = true; piv.userData.movable = true; env.scene.add(piv); piv.updateMatrixWorld(true);   // rigid: city.html merges its parts (draw calls)     // straight under the scene: a chair taken out of a table group must not move with the table
  piv.attach(n);                                                  // keeps the world pose of n
  const p = { piv, kind: q.kind, k, m: k.m, h: q.h, r: q.r, hc: q.h * k.com, x: q.x, y: q.gnd + q.h * k.com, z: q.z, vx: 0, vy: 0, vz: 0,
    th: 0, w: 0, dx: 1, dz: 0, yaw: 0, wy: 0, still: 0, age: 0, ids: colliders, cell: 0, awake: false, cos: 0, qy: new THREE.Quaternion(), qt: new THREE.Quaternion(), tmp: new THREE.Vector3() };
  p.rc = Math.min(0.5, Math.max(q.r, 0.2));                       // contact radius when standing
  // Oskar 2026-12-10: a market stall run over sank into the square: lying down, its lowest point was taken from the small physics
  // radius (0.32 m for a roof) instead of its real size (a 3.7 m canopy). rw: half its longest side, used once it tips.
  p.rw = Math.max(p.r, q.fx / 2);
  P.list.push(p); hashAdd(p); P.stats.total++; P.stats.kinds[q.kind] = (P.stats.kinds[q.kind] || 0) + 1;
  return p;
}

export function registerShopProps(env, groups, circleIds = []) {
  P.THREE = env.THREE; P.terrH = env.ground || env.terrH; P.circles = env.circles; P.collide = env.collide; P.nearWall = env.nearWall;
  const circ = circleIds.map((id) => ({ id, c: env.circles[id] })).filter((o) => o.c);
  const visit = (n) => {
    if (!n.parent || n.isLight || n.userData.prop === 'static') return;
    if (n.isGroup || (n.children.length && !n.isMesh)) for (const s of [...n.children]) if (s.isGroup) visit(s);       // chairs inside a table group first
    const q = qualifies(env, n); if (!q) return;
    const ids = circ.filter((o) => Math.hypot(o.c[0] - q.x, o.c[1] - q.z) < q.r + 0.4).map((o) => o.id);
    makeProp(env, n, q, ids);
  };
  for (const g of groups) { if (!g.isGroup && !g.isMesh) continue; for (const ch of [...g.children]) visit(ch); }
  console.log('props', P.stats.total, JSON.stringify(P.stats.kinds));
}
// for code outside the shops: P.add(object3d, 'chair')
export function addProp(env, obj, kind) { if (env) { P.THREE = env.THREE; P.terrH = env.ground || env.terrH; P.circles = env.circles; P.collide = env.collide; P.nearWall = env.nearWall; } obj.userData.prop = kind; const q = qualifies(env, obj); if (q) return makeProp(env, obj, q, []); return null; }

// ------------------------------------------------------------------------------------------------ simulation
function pose(p) {
  const THREE = P.THREE, cs = Math.cos(p.th), hcEff = cs >= 0 ? p.hc : p.h - p.hc;
  p.qy.setFromAxisAngle(p.tmp.set(0, 1, 0), p.yaw);
  p.qt.setFromAxisAngle(p.tmp.set(p.dz, 0, -p.dx), p.th); p.qt.multiply(p.qy);
  p.tmp.set(0, p.hc, 0).applyQuaternion(p.qt);
  p.piv.position.set(p.x - p.tmp.x, p.y - p.tmp.y, p.z - p.tmp.z); p.piv.quaternion.copy(p.qt);
  return hcEff;
}
function wake(p) {
  if (p.awake) return;
  p.awake = true; p.still = 0; p.age = 0; P.awake.add(p);
  for (const id of p.ids) { const c = P.circles[id]; if (c) { c[0] = 1e9; c[1] = 1e9; c[2] = 0; } }    // its static collider goes away
  p.ids = [];
}
function lowest(p) { const cs = Math.cos(p.th), sn = Math.abs(Math.sin(p.th)), hc = cs >= 0 ? p.hc : p.h - p.hc; return hc * Math.abs(cs) + (p.r + (p.rw - p.r) * Math.min(1, sn * 1.6)) * sn; }
function horizExt(p) { const s = Math.abs(Math.sin(p.th)); return Math.max(p.rc, p.rc * (1 - s) + Math.max(p.hc, p.h - p.hc) * s); }

// an actor (car circle / foot): circle (ax, az, ar) moving with (avx, avz), mass M. returns true if the prop was hit
function hitProp(p, ax, az, ar, avx, avz, M) {
  const dx = p.x - ax, dz = p.z - az, d = Math.hypot(dx, dz), R = ar + horizExt(p);
  if (d >= R || d < 1e-5) return false;
  const nx = dx / d, nz = dz / d, vrel = (avx - p.vx) * nx + (avz - p.vz) * nz;
  if (vrel <= 0.05) { if (p.awake) { p.x += nx * (R - d); p.z += nz * (R - d); } return false; }
  wake(p);
  // Oskar 2026-12-08: chairs flew off even when you crept past. A slow nudge now just shoves the thing along at the actor's speed
  // (it slides, a light chair may topple); bounce, the upward kick and the spin only come in with real impact speed (f: 0 below
  // 2.5 m/s, 1 from 9 m/s = 32 km/h)
  const f = Math.min(1, Math.max(0, (vrel - 2.5) / 6.5)), ff = f * f * (3 - 2 * f);
  const k = p.k, dv = vrel * (1 + k.e * ff) * M / (M + p.m) * (k.push + (1 - k.push) * (1 - ff));
  p.vx += nx * dv; p.vz += nz * dv;
  p.vy += Math.min(6, dv * k.kick * ff * (0.7 + Math.random() * 0.6));
  if (p.th < 0.05 || p.w < 0.5) { p.dx = nx; p.dz = nz; }          // tip away from the push
  p.w += Math.min(9, dv * k.spin * (0.25 + 0.75 * ff) * 2.0 / p.h) * (p.dx * nx + p.dz * nz > 0 ? 1 : -0.4);
  p.wy += (Math.random() - 0.5) * dv * 0.9 * k.spin * (0.2 + 0.8 * ff);
  p.x += nx * (R - d); p.z += nz * (R - d);                          // out of the actor
  p.still = 0; return true;
}

function step(p, dt) {
  p.age += dt;
  const gnd0 = P.terrH(p.x, p.z), low = lowest(p), onGround = p.y - low <= gnd0 + 0.03;
  // gravity on the centre of mass
  p.vy -= G * dt;
  // tipping about the rim while it stands on the ground
  if (onGround && p.th >= 0 && p.th <= Math.PI / 2) {
    const K = p.h * p.h / 12 + p.r * p.r / 4 + p.hc * p.hc + p.r * p.r;
    p.w += G * (p.hc * Math.sin(p.th) - p.r * Math.cos(p.th)) / K * dt;
    p.w *= Math.exp(-1.2 * dt);
  }
  p.th += p.w * dt;
  if (p.th < 0) { p.th = 0; p.w = Math.abs(p.w) * 0.25; }
  if (onGround && p.th > Math.PI / 2) { p.th = Math.PI / 2; p.w = -Math.abs(p.w) * 0.3; }       // lies on its side
  if (!onGround && p.th > Math.PI * 2) p.th -= Math.PI * 2;
  p.yaw += p.wy * dt; p.wy *= Math.exp((onGround ? -3 : -0.3) * dt);
  // move
  p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
  // walls
  if (P.collide && (p.vx * p.vx + p.vz * p.vz) > 0.01) {
    const r = P.collide(p.x, p.z, Math.max(p.rc, 0.2));
    if (r.hit) { p.x = r.x; p.z = r.z; const vn = p.vx * r.nx + p.vz * r.nz; if (vn < 0) { const e = 0.3 + p.k.e; p.vx -= (1 + e) * vn * r.nx; p.vz -= (1 + e) * vn * r.nz; p.w += Math.min(3, -vn * 0.3); } }
  }
  // ground
  const gnd = P.terrH(p.x, p.z), lw = lowest(p);
  if (p.y - lw < gnd) {
    p.y = gnd + lw;
    if (p.vy < -0.8) { p.vy = -p.vy * p.k.e; p.vx *= 0.85; p.vz *= 0.85; p.w *= 0.8; if (p.th > Math.PI / 2) p.th = Math.PI / 2; } else p.vy = 0;
    const sp = Math.hypot(p.vx, p.vz);
    if (sp > 0) { const s2 = Math.max(0, sp - p.k.mu * (p.th > 0.3 ? 1.0 : 0.7) * dt) / sp; p.vx *= s2; p.vz *= s2; }
    // landed upside down: lie on the side
    if (p.th > Math.PI / 2) p.th = Math.PI / 2;
  }
  // rest?
  const speed = Math.hypot(p.vx, p.vz) + Math.abs(p.vy), settled = p.y - lowest(p) <= gnd + 0.04 && speed < 0.15 && Math.abs(p.w) < 0.25 && Math.abs(p.wy) < 0.3;
  p.still = settled ? p.still + dt : 0;
  if (p.still > 0.5 || p.age > 8) {
    const thc = Math.atan2(p.r, p.hc);
    if (p.th < thc * 0.6 && p.age <= 8 || p.th < 0.04) p.th = 0; else if (p.th > Math.PI / 2 - 0.12 || p.age > 8) p.th = p.th > thc ? Math.PI / 2 : 0;
    p.vx = p.vy = p.vz = p.w = p.wy = 0; p.y = P.terrH(p.x, p.z) + lowest(p);
    pose(p); hashMove(p); p.awake = false; P.awake.delete(p); return;
  }
  pose(p); hashMove(p);
}

const foot = { x: 0, z: 0, ok: false };
export function propsTick(dt, cars, player) {
  if (!P.list.length || dt <= 0) return;
  const px = player && (player.mode === 'car' && player.car ? player.car.x : player.x), pz = player && (player.mode === 'car' && player.car ? player.car.z : player.z);
  const actors = [];
  const add = (x, z, r, vx, vz, M) => { if (Math.abs(x - px) < 70 && Math.abs(z - pz) < 70) actors.push([x, z, r, vx, vz, M]); };
  for (const c of cars || []) { const sh = Math.sin(c.h), ch = Math.cos(c.h); for (const o of [1.05, -1.05]) add(c.x + sh * o, c.z + ch * o, 0.95, c.vx, c.vz, 1200); }
  if (player && player.mode !== 'car') {
    const vx = foot.ok ? (player.x - foot.x) / dt : 0, vz = foot.ok ? (player.z - foot.z) / dt : 0;
    if (Math.hypot(vx, vz) < 12) add(player.x, player.z, 0.4, vx, vz, 80);
    foot.x = player.x; foot.z = player.z; foot.ok = true;
  } else foot.ok = false;
  for (const a of P.debug) add(a.x, a.z, a.r || 0.95, a.vx, a.vz, a.M || 1200);
  for (const [ax, az, ar, vx, vz, M] of actors) {
    if (vx * vx + vz * vz < 0.01) continue;                          // only moving things knock props over
    const reach = ar + 2.6, x0 = Math.floor((ax - reach) / CELL), x1 = Math.floor((ax + reach) / CELL), z0 = Math.floor((az - reach) / CELL), z1 = Math.floor((az + reach) / CELL);
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const a = P.hash.get(ix * 20011 + iz); if (a) for (const p of a) hitProp(p, ax, az, ar, vx, vz, M); }
  }
  if (P.awake.size) { const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; for (let i = 0; i < n; i++) for (const p of [...P.awake]) step(p, h); }
  P.debug.length = 0;
}
