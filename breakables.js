// What breaks when a car drives into it, and how hard it has to be hit (Oskar 2026-12-10: "I drove in the graveyard and got
// completely blocked by a hedge or fence, that cannot be. Go through the world, question every object kind and think if it
// should be destructible, and if yes how much force you would need").
//
// kmh   speed INTO the object (along the contact normal) at which it gives way
// keep  share of the car's speed left after breaking one piece (about 2-2.5 m of hedge / fence / wall, or one object)
// push  seconds of full throttle against it after which it gives way even from a standstill (null: only by impact), so a car
//       can never be trapped by something a real car would simply drive over
// look  what is left: flat = squashed hedge, panel = falls over in one piece, rubble = stones, topple = tips over like a tree
export const KINDS = {
  hedgeLow:   { kmh: 5,   keep: 0.97, push: 0.1,  look: 'flat',   de: 'low box hedge' },
  hedge:      { kmh: 13,  keep: 0.91, push: 0.4,  look: 'flat',   de: 'garden or cemetery hedge' },
  hedgeTall:  { kmh: 22,  keep: 0.84, push: 0.9,  look: 'flat',   de: 'hedge over 2.2 m' },
  fenceWood:  { kmh: 12,  keep: 0.93, push: 0.4,  look: 'panel',  de: 'picket fence' },
  fenceMesh:  { kmh: 18,  keep: 0.90, push: 0.8,  look: 'panel',  de: 'welded mesh garden fence' },
  fenceChain: { kmh: 24,  keep: 0.86, push: 1.2,  look: 'panel',  de: 'chain-link fence' },
  fenceBars:  { kmh: 36,  keep: 0.78, push: 2.0,  look: 'panel',  de: 'steel bar fence' },
  fencePlant: { kmh: 48,  keep: 0.68, push: null, look: 'panel',  de: 'Mercedes plant fence, 2.4 m with barbed wire' },
  chain:      { kmh: 8,   keep: 0.97, push: 0.2,  look: 'panel',  de: 'chain between posts' },
  guardRail:  { kmh: 85,  keep: 0.50, push: null, look: 'panel',  de: 'crash barrier (made to stop cars)' },
  wall:       { kmh: 55,  keep: 0.50, push: null, look: 'rubble', de: 'garden wall up to 1.6 m' },
  grave:      { kmh: 15,  keep: 0.88, push: 0.6,  look: 'topple', de: 'gravestone' },
  graveCross: { kmh: 7,   keep: 0.96, push: 0.2,  look: 'topple', de: 'grave cross' },
  sign:       { kmh: 14,  keep: 0.94, push: 0.4,  look: 'topple', de: 'bus stop sign, small sign post' },
  pedLight:   { kmh: 22,  keep: 0.87, push: 1.0,  look: 'topple', de: 'pedestrian light' },
  light:      { kmh: 30,  keep: 0.80, push: 1.6,  look: 'topple', de: 'traffic light' },
  crossing:   { kmh: 28,  keep: 0.82, push: 1.4,  look: 'topple', de: 'level-crossing post' },
  shelter:    { kmh: 28,  keep: 0.74, push: 1.8,  look: 'topple', de: 'bus shelter (glass and steel)' },
  planter:    { kmh: 24,  keep: 0.80, push: 1.0,  look: 'topple', de: 'heavy plant tub, small pole at a shop' },
  pylon:      { kmh: 45,  keep: 0.60, push: null, look: 'topple', de: 'tall sign pylon' },
  // trees have their own rule in city.html (breakTree): 30 km/h, more for tall ones.
  // chairs, tables, parasols, market stands, bins: props.js, they move at any speed.
  // Never: buildings, city walls and retaining walls (earth behind them), concrete crash walls, garages, arcade columns,
  // boulders, large sculptures and fountains, round tree beds (5 t of soil), power pylons, the diving tower, car wash frames.
};
export const BRK = { segs: [], broken: 0, byKind: {}, count: {}, KINDS, log: [] };
if (typeof window !== 'undefined') window.__brk = BRK;
let E = null, T = null;
const NCH = 420, chunks = [], panels = [], topples = [];
let cm = null, ci = 0, live = 0;
export function initBreak(env) {                                               // { THREE, scene, ground(x, z), noise, offSeg(id), offCircle(id), hedgeMatrix }
  E = env; T = env.THREE;
  cm = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), NCH); cm.frustumCulled = false; cm.castShadow = true; cm.name = 'debris'; cm.userData.moves = 1; cm.visible = false;
  const z = new T.Matrix4().makeScale(0, 0, 0), c = new T.Color(1, 1, 1);
  for (let i = 0; i < NCH; i++) { cm.setMatrixAt(i, z); cm.setColorAt(i, c); chunks.push({ on: false, p: new T.Vector3(), v: new T.Vector3(), q: new T.Quaternion(), ax: new T.Vector3(), w: 0, s: new T.Vector3(), t: 0 }); }
  E.scene.add(cm);
}
export function brkAdd(k, o) { if (!KINDS[k]) throw new Error('no breakable kind ' + k); BRK.count[k] = (BRK.count[k] || 0) + 1; return { k, K: KINDS[k], segs: [], circles: [], parts: [], inst: [], push: 0, dead: false, ...o }; }
const _c = { m: null };
function throwChunks(n, x, y, z, spanX, spanZ, h, vx, vz, size, cols, flat = 1) {
  if (!cm) return; cm.visible = true; _c.m = _c.m || new T.Color();
  for (let i = 0; i < n; i++) {
    const id = ci; ci = (ci + 1) % NCH; const o = chunks[id], r = Math.random, f = r() - 0.5; if (!o.on) live++;
    o.on = true; o.t = 0; o.p.set(x + spanX * f, y + 0.1 + r() * h, z + spanZ * f); const k = 0.25 + r() * 0.55;
    o.v.set(vx * k + (r() - 0.5) * 2.5, 1 + r() * 2.6, vz * k + (r() - 0.5) * 2.5); o.ax.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); o.w = (r() - 0.5) * 14;
    const s = size * (0.5 + r()); o.s.set(s, s * (0.5 + r() * 0.5) * flat, s * (0.5 + r() * 0.5)); o.q.identity();
    cm.setColorAt(id, _c.m.set(cols[(r() * cols.length) | 0]).multiplyScalar(0.8 + r() * 0.35));
  }
  cm.instanceColor.needsUpdate = true;
}
function cutPart(P) {                                                          // take a piece's triangles out of a merged mesh; returns them as a geometry
  const a = P.geo.attributes, pos = a.position, g = new T.BufferGeometry();
  for (const k in a) g.setAttribute(k, new T.BufferAttribute(a[k].array.slice(P.a * a[k].itemSize, (P.a + P.n) * a[k].itemSize), a[k].itemSize, a[k].normalized));
  const i0 = P.a * 3, x = pos.array[i0], y = pos.array[i0 + 1] - 50, z = pos.array[i0 + 2];
  for (let v = 0; v < P.n; v++) { pos.array[i0 + v * 3] = x; pos.array[i0 + v * 3 + 1] = y; pos.array[i0 + v * 3 + 2] = z; }   // all in one point: draws nothing
  pos.addUpdateRange(i0, P.n * 3); pos.needsUpdate = true; return g;
}
function fall(objs, x, y, z, vx, vz, o) {                                      // objs tip over about (x, y, z) along the car's direction
  const sp = Math.hypot(vx, vz) || 1, piv = new T.Group(); piv.position.set(x, y, z); piv.userData.moves = 1; piv.userData.movable = true; E.scene.add(piv); piv.updateMatrixWorld(true);
  for (const m of objs) piv.attach(m);
  const f = { piv, ax: new T.Vector3(vz / sp, 0, -vx / sp), a: 0, w: 0.8 + sp * (o.spin ?? 0.16), vx: vx * (o.carry ?? 0.45), vz: vz * (o.carry ?? 0.45), lift: o.lift ?? 0.04, t: 0 };
  topples.push(f); panels.push(piv);
  if (panels.length > 90) { const old = panels.shift(); E.scene.remove(old); old.traverse((m) => { if (m.userData.ownGeo) m.geometry.dispose(); }); const i = topples.findIndex((q) => q.piv === old); if (i >= 0) topples.splice(i, 1); }
}
const _m = { a: null };
export function breakIt(B, vx, vz) {
  if (B.dead) return; B.dead = true; BRK.broken++; BRK.byKind[B.k] = (BRK.byKind[B.k] || 0) + 1;
  for (const id of B.segs) E.offSeg(id); for (const id of B.circles) E.offCircle(id);
  const sp = Math.hypot(vx, vz), look = B.K.look, M = (_m.a = _m.a || new T.Matrix4()), y = B.y ?? E.ground(B.x, B.z);
  if (look === 'flat') {
    for (const [im, j] of B.hedge) { E.hedgeMatrix(M, B.H, 0.13, 1.5); im.setMatrixAt(j, M); im.instanceMatrix.needsUpdate = true; }
    throwChunks(Math.min(16, 5 + B.H[4] * 5) | 0, B.x, y, B.z, B.H[2] - B.H[0], B.H[3] - B.H[1], B.H[4], vx, vz, 0.13, ['#3f5a2a', '#4f6d33', '#34491f', '#5a4a33'], 0.4);
    E.noise(0.3, 0.16, 1500); return;
  }
  const meshes = [];
  for (const P of B.parts) { const g = cutPart(P); if (look !== 'rubble') { const m = new T.Mesh(g, P.mat); m.userData.ownGeo = 1; m.castShadow = P.shadow !== false; m.receiveShadow = true; E.scene.add(m); meshes.push(m); } else g.dispose(); }
  for (const r of B.inst) {                                                    // instances: [mesh, index] (posts, stones, lamps); the mesh may have been re-cut into tiles since
    const [im, j] = r; im.getMatrixAt(j, M); if (look === 'topple' || look === 'panel') { const m = new T.Mesh(im.geometry, im.material); if (im.instanceColor) { m.material = im.material.clone(); const c = new T.Color(); im.getColorAt(j, c); m.material.color.multiply(c); }
      m.matrixAutoUpdate = true; M.decompose(m.position, m.quaternion, m.scale); if (m.scale.x > 1e-6) { m.castShadow = im.castShadow; E.scene.add(m); m.updateMatrixWorld(true); meshes.push(m); } }
    M.makeScale(0, 0, 0); im.setMatrixAt(j, M); im.instanceMatrix.needsUpdate = true;
  }
  for (const ob of B.obj ? [].concat(B.obj) : []) { ob.traverse((o) => { o.matrixAutoUpdate = true; o.userData.moves = 1; }); meshes.push(ob); }
  if (B.onBreak) B.onBreak();
  if (look === 'rubble') {
    throwChunks(26, B.x, y, B.z, B.dx || 0, B.dz || 0, B.h || 1.2, vx, vz, 0.3, B.cols || ['#a99c84', '#9a9284', '#8d8a82', '#b9a888']); E.noise(0.6, 0.5, 220);
  } else if (meshes.length) {
    fall(meshes, B.x, y, B.z, vx, vz, B.K === KINDS.grave ? { carry: 0.15, spin: 0.1, lift: 0.08 } : look === 'panel' ? { carry: 0.5 } : { carry: 0.25, spin: 0.08, lift: B.lift ?? 0.08 });
    if (B.k === 'shelter') { throwChunks(40, B.x, y, B.z, B.dx || 0, B.dz || 0, 2, vx, vz, 0.07, ['#bcd8e4', '#d8e8ee', '#9fc4d6'], 0.2); E.noise(0.7, 0.4, 3200); }
    else if (B.k === 'fenceWood') { throwChunks(6, B.x, y, B.z, B.dx || 0, B.dz || 0, 0.9, vx, vz, 0.2, ['#8a6a48', '#7e6142'], 0.3); E.noise(0.25, 0.3, 700); }
    else E.noise(0.35, Math.min(0.45, 0.15 + sp * 0.015), B.k.startsWith('grave') ? 300 : 900);
  }
}
// the car (moving vx, vz) touches handles `hits`, contact normal (nx, nz) pointing at the car. Returns how much speed is kept
// (1 = nothing broke). throttle + dt: leaning on it.
export function tryBreak(hits, vx, vz, nx, nz, throttle, dt) {
  let keep = 1; const vn = Math.max(0, -(vx * nx + vz * nz)) * 3.6, sp = Math.hypot(vx, vz) * 3.6;
  for (const B of hits) {
    if (B.dead) continue; const K = B.K, v = Math.max(vn, sp * 0.45);             // a corner that scrapes along still carries some of the speed into it
    let go = v >= K.kmh; if (!go && K.push !== null && throttle) { B.push += dt; if (B.push > K.push) go = true; }
    if (go) { const f = Math.max(3, Math.hypot(vx, vz)) / (Math.hypot(vx, vz) || 1); breakIt(B, vx ? vx * f : -nx * 3, vz ? vz * f : -nz * 3); keep *= 1 - (1 - K.keep) * Math.min(1, K.kmh / Math.max(1, v) + 0.25); }
  }
  return keep;
}
const _q = { r: null, m: null, o: null };
export function breakTick(dt) {
  if (!cm || dt <= 0) return;
  for (let i = topples.length - 1; i >= 0; i--) {
    const f = topples[i]; f.t += dt; f.w += dt * 7 * Math.sin(Math.max(0.2, f.a)); f.a = Math.min(1.5, f.a + f.w * dt); f.piv.quaternion.setFromAxisAngle(f.ax, f.a);
    const d = Math.exp(-2.6 * dt); f.vx *= d; f.vz *= d; f.piv.position.x += f.vx * dt; f.piv.position.z += f.vz * dt; f.piv.position.y = E.ground(f.piv.position.x, f.piv.position.z) + f.lift;
    if (f.a >= 1.5 && Math.hypot(f.vx, f.vz) < 0.25) topples.splice(i, 1);
  }
  if (!live) return;
  const R = (_q.r = _q.r || new T.Quaternion()), M = (_q.m = _q.m || new T.Matrix4());
  for (let i = 0; i < NCH; i++) {
    const o = chunks[i]; if (!o.on) continue; o.t += dt; o.v.y -= 9.81 * dt; o.p.addScaledVector(o.v, dt); R.setFromAxisAngle(o.ax, o.w * dt); o.q.premultiply(R);
    const g = E.ground(o.p.x, o.p.z) + o.s.y * 0.45; if (o.p.y < g) { o.p.y = g; if (o.v.y < -1) o.v.y *= -0.25; else o.v.y = 0; const k = Math.exp(-7 * dt); o.v.x *= k; o.v.z *= k; o.w *= k; if (o.t > 1 && Math.hypot(o.v.x, o.v.z) < 0.1) { o.on = false; live--; } }
    M.compose(o.p, o.q, o.s); cm.setMatrixAt(i, M);
  }
  cm.instanceMatrix.needsUpdate = true;
}
