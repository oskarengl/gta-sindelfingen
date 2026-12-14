// Surface materials for the public-art sculptures (city.html `publicArt()`, artlab.html).
// The GLBs only carry flat colours; here every GLB material name is mapped to a KIND (bronze, travertine, granite, ...) and gets
// a MeshStandardMaterial patched with a procedural solid-noise shader: colour, roughness, metalness and a bump all come from 3D
// noise on the object-space position (no UVs needed, no textures to download). Raised/lower parts, rain streaks, grime at the
// base and wear are all in the shader. Octaves fade out with the pixel footprint, so far away it is a smooth mean colour.
// ?noartmat (city.html) = old flat Lambert look.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

// GLB material name (without .001) -> [kind, patina/aging 0..1, smooth(crease deg, 0 = keep facets)]
const MAP = [
  [/bronze|patina/, 'bronze', 0, 55],
  [/^met_sand/, 'travertine', 0, 0],
  [/^met_stone|^met_dark|^fl_rock/, 'rock', 0, 50],
  [/pu_sand|pu_sheaf/, 'sandstone', 0, 40],
  [/bsp_gran|sc_light|sc_pil|sc_step/, 'granite', 0, 0],
  [/sc_black/, 'polished', 0, 0],
  [/_setts/, 'setts', 0, 0],
  [/mn_plate|pu_plinth|dorf_block|ul_base|ul_edge|ul_light|ul_dark|mn_base|hk_plate|^pad_|^ns_c\d/, 'concrete', 0, 0],
  [/hk_steel/, 'brushed', 0, 0],
  [/gb_red|ns_red|ns_blue|hk_bench/, 'paintsteel', 0, 0],
  [/dorf_(yellow|rust|teal|slate)/, 'paintwood', 0, 0],
  [/cb_wood|ns_fence/, 'wood', 0, 0],
  [/ns_rust/, 'rust', 0, 0],
  [/ul_gold/, 'gold', 0, 0],
  [/ul_hedge/, 'hedge', 0, 40],
];
export const artKind = (name) => { const n = name.replace(/\.\d+$/, ''); for (const [re, k, a, s] of MAP) if (re.test(n)) return { kind: k, aging: a, crease: s }; return { kind: 'concrete', aging: 0, crease: 0 }; };

// small sky / ground environment for the metals (same idea as the hero car)
let ENV = null;
export function artEnv(renderer) {
  if (ENV) return ENV;
  const s = new THREE.Scene(), geo = new THREE.SphereGeometry(50, 32, 16), col = [], P = geo.attributes.position, c = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 50;
    if (y > 0) c.set('#e6eef5').lerp(new THREE.Color('#6c9ad0'), Math.pow(y, 0.6)); else c.set('#8f8c80').lerp(new THREE.Color('#3b3d3a'), Math.min(1, -y * 3));
    col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff4dd' })); sun.position.set(-20, 32, 16); s.add(sun);
  const pm = new THREE.PMREMGenerator(renderer); ENV = pm.fromScene(s, 0.02).texture; pm.dispose(); return ENV;
}

const LIB = /* glsl */`
varying vec3 vOP; varying vec3 vON;
#ifdef GRAIN
varying vec3 vGR;
#endif
float ah(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ah(i), ah(i + vec3(1,0,0)), f.x), mix(ah(i + vec3(0,1,0)), ah(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(ah(i + vec3(0,0,1)), ah(i + vec3(1,0,1)), f.x), mix(ah(i + vec3(0,1,1)), ah(i + vec3(1,1,1)), f.x), f.y), f.z); }
// fbm whose octaves fade out when one pixel covers more than the octave's wavelength (fp = pixel footprint in noise units)
float fb(vec3 p, float fp){ float a = 0.5, s = 0.0, w = 0.0; for (int i = 0; i < 4; i++) { float k = 1.0 - smoothstep(0.35, 0.85, fp); s += a * k * vn(p); w += a * k; p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; fp *= 2.03; } return w > 0.0 ? s / w : 0.5; }
float aaw(float fp){ return 1.0 - smoothstep(0.3, 0.9, fp); }
vec3 sg(vec3 c){ return pow(c, vec3(2.2)); }
vec3 artBump(vec3 sp, vec3 sn, float h, float fd){
  vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1) * fd; vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * sn - g);
}
`;

// each KIND sets: col (diffuse), aR (roughness), aM (metalness), aH (bump height in metres), aE (env intensity)
const KIND = {
bronze: /* glsl */`
  float f1 = fb(p * 16.0, fw * 16.0), f2 = fb(p * 4.5 + 7.0, fw * 4.5), st = fb(vec3(p.x * 12.0, p.y * 1.4, p.z * 12.0) + 3.0, fw * 12.0);
  float pm = smoothstep(0.4, 0.74, 0.55 * (1.0 - f2) + 0.45 * st + 0.35 * dn + 0.5 * base - 0.25 * up) * PAT;      // patina collects in recesses, under edges, at the base, in rain streaks
  float hi = smoothstep(0.5, 0.8, f1 * 0.55 + f2 * 0.5 + up * 0.3) * (1.0 - pm);                                      // raised, rubbed parts shine
  vec3 tone = mix(col * vec3(1.5, 1.15, 0.9), col * vec3(2.8, 2.0, 1.3) + vec3(0.008, 0.005, 0.001), f2 * 0.6 + f1 * 0.4);
  col = mix(tone, sg(vec3(0.15, 0.33, 0.26)) * (0.6 + 0.7 * f1), pm * 0.85);
  col = mix(col, sg(vec3(0.3, 0.2, 0.1)), hi * 0.4);
  aM = mix(0.7, 0.15, pm); aR = mix(0.42, 0.8, pm) - hi * 0.12 + (f1 - 0.5) * 0.12;
  aH = (f1 - 0.5) * 0.0015 + (f2 - 0.5) * 0.006;`,
travertine: /* glsl */`
  float tn = fb(p * 5.0, fw * 5.0), band = sin(p.y * 31.0 + fb(p * 2.5, fw * 2.5) * 7.0) * 0.5 + 0.5;
  float pit = smoothstep(0.6, 0.72, vn(p * 34.0)) * (0.35 + 0.65 * smoothstep(0.35, 0.7, vn(p * 6.0))) * aaw(fw * 34.0);
  float pit2 = smoothstep(0.66, 0.76, vn(p * 90.0 + 4.0)) * aaw(fw * 90.0);
  col *= (0.78 + 0.44 * tn) * (0.92 + 0.14 * band);
  col = mix(col, col * vec3(0.5, 0.45, 0.4), pit * 0.75 + pit2 * 0.4);
  col = mix(col, col * vec3(0.78, 0.82, 0.62), base * 0.5 * tn);                                                      // algae / dirt at the foot
  aR = 0.96; aM = 0.0;
  aH = (fb(p * 26.0, fw * 26.0) - 0.5) * 0.006 + (tn - 0.5) * 0.014 - pit * 0.012 - pit2 * 0.004;`,
sandstone: /* glsl */`
  float tn = fb(p * 7.0, fw * 7.0), gr = vn(p * 120.0) * aaw(fw * 120.0);
  col *= (0.8 + 0.4 * tn) * (0.92 + 0.16 * gr);
  col = mix(col, col * vec3(0.6, 0.58, 0.5), base * 0.6);
  aR = 0.95; aM = 0.0; aH = (tn - 0.5) * 0.01 + (gr - 0.5) * 0.002;`,
rock: /* glsl */`
  float f1 = fb(p * 9.0, fw * 9.0), f2 = fb(p * 2.6 + 4.0, fw * 2.6), g1 = vn(p * 80.0) * aaw(fw * 80.0), g2 = vn(p * 150.0 + 3.0) * aaw(fw * 150.0);
  float cr = smoothstep(0.46, 0.5, abs(fb(p * 5.0 + 9.0, fw * 5.0) - 0.5) + 0.46);
  col *= (0.62 + 0.8 * f1) * (0.88 + 0.24 * f2);
  col = mix(col, col * 1.7, smoothstep(0.68, 0.8, g1) * 0.6);
  col = mix(col, col * 0.45, smoothstep(0.7, 0.8, g2) * 0.7);
  col = mix(col, col * vec3(0.9, 1.0, 0.7) * 0.8, up * smoothstep(0.55, 0.75, f2) * 0.4);                              // lichen on top
  col = mix(col, col * vec3(0.6, 0.62, 0.55), base * 0.5);
  aR = 0.9 - 0.12 * g1; aM = 0.0;
  aH = (f1 - 0.5) * 0.04 + (f2 - 0.5) * 0.05 + (g1 - 0.5) * 0.004;`,
granite: /* glsl */`
  float g1 = vn(p * 150.0) * aaw(fw * 150.0), g2 = vn(p * 95.0 + 5.0) * aaw(fw * 95.0), g3 = vn(p * 230.0 + 9.0) * aaw(fw * 230.0), tn = fb(p * 7.0, fw * 7.0);
  col *= 0.86 + 0.28 * tn;
  col = mix(col, col * 2.0, smoothstep(0.58, 0.7, g1) * 0.75);
  col = mix(col, col * 0.3, smoothstep(0.62, 0.74, g2) * 0.85);
  col = mix(col, col * vec3(1.6, 1.15, 1.05), smoothstep(0.64, 0.78, g3) * 0.5);
  col = mix(col, col * vec3(0.7, 0.72, 0.65), base * 0.45);
  float rain = smoothstep(0.55, 0.85, fb(vec3(p.x * 10.0, p.y * 0.8, p.z * 10.0), fw * 10.0)); col *= 1.0 - 0.22 * rain * (1.0 - up);
  aR = clamp(aR + (g1 - 0.5) * 0.22 + 0.1 * rain, 0.15, 1.0); aH = (g1 - 0.5) * 0.0012 + (tn - 0.5) * 0.002;`,
polished: /* glsl */`
  float g1 = vn(p * 150.0) * aaw(fw * 150.0), tn = fb(p * 6.0, fw * 6.0);
  col = mix(col, col * 4.0 + 0.004, smoothstep(0.64, 0.76, g1) * 0.5) * (0.85 + 0.3 * tn);
  aR = 0.3 + 0.1 * tn; aM = 0.0; aH = 0.0;`,
setts: /* glsl */`
  vec2 q = p.xz / 0.12; q.x += floor(q.y) * 0.5; vec2 id = floor(q), f = fract(q) - 0.5;
  float d = length(max(abs(f) - vec2(0.3, 0.32), 0.0)), stone = 1.0 - smoothstep(0.05, 0.13, d), hs = ah(vec3(id, 3.0)), hs2 = ah(vec3(id, 8.0));
  float cobbleW = (0.4 + 0.6 * abs(n.y)) * aaw(fw / 0.12 * 1.6);
  float tn = fb(p * 12.0, fw * 12.0);
  vec3 sc = col * (0.55 + 1.1 * hs) * mix(vec3(1.0), vec3(1.12, 0.98, 0.85), hs2 * 0.6) * (0.85 + 0.3 * tn);
  col = mix(col * 0.55 * (0.8 + 0.4 * tn), sc, mix(1.0, stone, cobbleW));
  aR = 0.93; aM = 0.0; aH = mix(0.0, (stone - 1.0) * 0.012 + (hs - 0.5) * 0.004, cobbleW);`,
concrete: /* glsl */`
  float m = fb(p * 3.6, fw * 3.6), m2 = fb(p * 21.0, fw * 21.0), pore = smoothstep(0.7, 0.8, vn(p * 58.0)) * aaw(fw * 58.0);
  col *= (0.78 + 0.44 * m) * (0.92 + 0.16 * m2);
  col *= 1.0 - 0.28 * pore;
  col *= 1.0 - 0.07 * smoothstep(0.93, 1.0, abs(sin(p.y * 9.7)));                                                  // formwork joints
  float rain = smoothstep(0.5, 0.82, fb(vec3(p.x * 8.0, p.y * 0.5, p.z * 8.0) + 2.0, fw * 8.0));
  col *= 1.0 - 0.34 * rain * (0.25 + 0.75 * (1.0 - up));
  col = mix(col, col * vec3(0.55, 0.6, 0.5), base * (0.4 + 0.5 * m));
  aR = 0.94; aM = 0.0; aH = (m2 - 0.5) * 0.004 + (m - 0.5) * 0.006 - pore * 0.003;`,
paintsteel: /* glsl */`
  float op = vn(p * 260.0) * aaw(fw * 260.0), f1 = fb(p * 12.0, fw * 12.0), f2 = fb(p * 3.0 + 1.0, fw * 3.0);
  float chip = smoothstep(0.7, 0.78, f1 * 0.7 + vn(p * 45.0) * 0.45 * aaw(fw * 45.0) - 0.1 + base * 0.15 - up * 0.1);          // paint chipped to the grey primer
  float rust = smoothstep(0.55, 0.8, fb(p * 6.0 + 5.0, fw * 6.0)) * (0.2 + 0.8 * base);
  col *= 0.9 + 0.2 * f2;
  col = mix(col, sg(vec3(0.2, 0.21, 0.22)), chip * 0.8);
  col = mix(col, sg(vec3(0.42, 0.2, 0.08)), rust * 0.6);
  float rain = smoothstep(0.55, 0.85, fb(vec3(p.x * 9.0, p.y * 0.7, p.z * 9.0), fw * 9.0)); col *= 1.0 - 0.18 * rain;
  aR = 0.42 + 0.3 * chip + 0.3 * rust + (op - 0.5) * 0.08; aM = 0.18 * (1.0 - chip) + 0.3 * chip;
  aH = (op - 0.5) * 0.0002 + (f1 - 0.5) * 0.002 - chip * 0.0012;`,
brushed: /* glsl */`
  float sc = vn(vec3(p.x * 500.0, p.y * 6.0, p.z * 500.0)) * aaw(fw * 400.0) + vn(vec3(p.x * 6.0, p.y * 500.0, p.z * 6.0)) * aaw(fw * 400.0) * 0.6, f2 = fb(p * 4.0, fw * 4.0);
  col *= 0.8 + 0.4 * f2; col = mix(col, col * vec3(1.2, 1.1, 0.95), smoothstep(0.55, 0.8, f2) * 0.5);
  col = mix(col, col * vec3(0.7, 0.72, 0.65), base * 0.6);
  float rain = smoothstep(0.55, 0.85, fb(vec3(p.x * 9.0, p.y * 0.7, p.z * 9.0), fw * 9.0)); col *= 1.0 - 0.25 * rain;
  aM = 0.86; aR = 0.34 + 0.12 * f2 + 0.1 * rain + (sc - 0.5) * 0.08; aH = (sc - 0.5) * 0.0004;`,
paintwood: /* glsl */`
  vec3 q = p * 55.0; q -= vGR * dot(q, vGR) * 0.96; float gr = fb(q + 3.0, fw * 55.0), gr2 = fb(q * 0.35, fw * 20.0);
  float peel = smoothstep(0.6, 0.72, 0.5 * fb(p * 9.0, fw * 9.0) + 0.5 * gr2 + base * 0.12 + 0.12 * dn - 0.06);
  float tn = fb(p * 3.0 + 2.0, fw * 3.0);
  col *= 0.86 + 0.28 * tn;
  vec3 wood = sg(vec3(0.5, 0.45, 0.38)) * (0.5 + 0.7 * gr);
  col = mix(col, wood, peel * 0.8);
  float rain = smoothstep(0.5, 0.85, fb(vec3(p.x * 8.0, p.y * 0.6, p.z * 8.0) + 6.0, fw * 8.0)); col *= 1.0 - 0.18 * rain;
  col = mix(col, col * vec3(0.6, 0.66, 0.5), base * 0.5);
  aR = 0.72 + 0.2 * peel; aM = 0.0; aH = (gr - 0.5) * 0.004 * (0.3 + peel) - peel * 0.0008;`,
wood: /* glsl */`
  vec3 q = p * 45.0; q -= vGR * dot(q, vGR) * 0.95; float gr = fb(q + 5.0, fw * 45.0), ring = sin(gr * 30.0 + fb(p * 3.0, fw * 3.0) * 8.0) * 0.5 + 0.5, tn = fb(p * 3.5, fw * 3.5);
  float crack = smoothstep(0.66, 0.76, fb(q * vec3(0.6) + 11.0, fw * 27.0));
  col *= (0.7 + 0.6 * tn) * (0.86 + 0.28 * ring); col = mix(col, col * vec3(1.3, 1.25, 1.2) + 0.01, smoothstep(0.55, 0.8, tn) * 0.4);   // silvered where weathered
  col *= 1.0 - 0.45 * crack;
  col = mix(col, col * vec3(0.55, 0.62, 0.45), base * 0.5);
  aR = 0.88; aM = 0.0; aH = (gr - 0.5) * 0.004 + (ring - 0.5) * 0.002 - crack * 0.003;`,
rust: /* glsl */`
  float f1 = fb(p * 14.0, fw * 14.0), f2 = fb(p * 4.0 + 8.0, fw * 4.0), fl = smoothstep(0.55, 0.7, vn(p * 50.0)) * aaw(fw * 50.0);
  col = mix(sg(vec3(0.3, 0.12, 0.06)), sg(vec3(0.5, 0.22, 0.09)), f1) * (0.6 + 0.8 * f2);
  col = mix(col, sg(vec3(0.16, 0.09, 0.06)), smoothstep(0.55, 0.8, f2) * 0.5);
  col *= 1.0 - 0.3 * fl;
  float rain = smoothstep(0.5, 0.85, fb(vec3(p.x * 10.0, p.y * 0.8, p.z * 10.0), fw * 10.0)); col = mix(col, col * vec3(1.3, 0.8, 0.5), rain * 0.5);
  aR = 0.9; aM = 0.25; aH = (f1 - 0.5) * 0.004 + (f2 - 0.5) * 0.004 - fl * 0.002;`,
gold: /* glsl */`
  float f1 = fb(p * 30.0, fw * 30.0); col *= 0.85 + 0.3 * f1; col = mix(col, col * vec3(0.7, 0.68, 0.55), base * 0.6);
  aR = 0.32 + 0.12 * f1; aM = 0.9; aH = (f1 - 0.5) * 0.0008;`,
hedge: /* glsl */`
  float l1 = vn(p * 34.0) * aaw(fw * 34.0), l2 = fb(p * 9.0, fw * 9.0), l3 = vn(p * 75.0 + 3.0) * aaw(fw * 75.0);
  col *= (0.45 + 1.2 * l2) * (0.7 + 0.6 * l1);
  col = mix(col, col * vec3(1.5, 1.35, 0.5), smoothstep(0.7, 0.85, l3) * 0.5);
  aR = 0.95; aM = 0.0; aH = (l1 - 0.5) * 0.02 + (l2 - 0.5) * 0.03;`,
};

const cache = new Map();
export function artMaterial(src, env) {
  const { kind, aging } = artKind(src.name || '');
  const key = kind + '|' + src.color.getHexString() + '|' + src.roughness + '|' + src.metalness;
  if (cache.has(key)) return cache.get(key);
  const grain = kind === 'wood' || kind === 'paintwood';
  const pat = /fl_|bs_patina|bsp_/.test(src.name || '') ? 0.95 : /mn_|bs_bronze/.test(src.name || '') ? 0.35 : 0.6;
  const m = new THREE.MeshStandardMaterial({ color: src.color.clone(), roughness: src.roughness, metalness: src.metalness, envMap: env || null });
  m.name = 'art_' + kind;
  m.onBeforeCompile = (sh) => {
    const defs = (grain ? '#define GRAIN\n' : '') + `#define PAT ${pat.toFixed(2)}\n`;
    sh.vertexShader = defs + 'varying vec3 vOP; varying vec3 vON;\n' + (grain ? 'attribute vec3 aGrain; varying vec3 vGR;\n' : '')
      + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vOP = position; vON = normal;${grain ? ' vGR = aGrain;' : ''}`);
    sh.fragmentShader = defs + sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + LIB + '\nfloat aR, aM, aH;')
      .replace('#include <map_fragment>', `#include <map_fragment>
  { vec3 p = vOP, n = normalize(vON); vec3 col = diffuseColor.rgb;
    float fw = length(fwidth(p)) + 1e-5, up = clamp(n.y, 0.0, 1.0), dn = clamp(-n.y, 0.0, 1.0);
    float base = (1.0 - smoothstep(0.0, 0.55, p.y)) * (0.55 + 0.45 * vn(p * 7.0));
    aR = roughness; aM = metalness; aH = 0.0;
${KIND[kind]}
    diffuseColor.rgb = col; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(aR, 0.04, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = clamp(aM, 0.0, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = artBump(-vViewPosition, normal, aH, faceDirection);');
    m.userData.sh = sh;
  };
  m.customProgramCacheKey = () => 'art_' + kind + (grain ? 'g' : '') + pat;
  if (env) m.envMapIntensity = kind === 'bronze' || kind === 'brushed' || kind === 'gold' || kind === 'polished' ? 1.1 : 0.35;
  cache.set(key, m); return m;
}

// per-mesh grain axis (long axis of the mesh, PCA power iteration) so timber grain runs along each baulk
function grainAxis(geo) {
  const P = geo.attributes.position, n = P.count; let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < n; i++) { cx += P.getX(i); cy += P.getY(i); cz += P.getZ(i); } cx /= n; cy /= n; cz /= n;
  let a = 0, b = 0, c = 0, d = 0, e = 0, f = 0;
  for (let i = 0; i < n; i++) { const x = P.getX(i) - cx, y = P.getY(i) - cy, z = P.getZ(i) - cz; a += x * x; b += x * y; c += x * z; d += y * y; e += y * z; f += z * z; }
  let v = [0.57, 0.62, 0.53];
  for (let k = 0; k < 14; k++) { const x = a * v[0] + b * v[1] + c * v[2], y = b * v[0] + d * v[1] + e * v[2], z = c * v[0] + e * v[1] + f * v[2], l = Math.hypot(x, y, z) || 1; v = [x / l, y / l, z / l]; }
  return v;
}

// swap every mesh of a loaded GLB scene to the procedural materials. opts.env = envmap texture (artEnv)
export function dressArt(root, env) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const src = o.material, { kind, crease } = artKind(src.name || '');
    if (crease && o.geometry.attributes.normal) { try { const g = toCreasedNormals(o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, crease * Math.PI / 180); o.geometry = g; } catch (e) {} }
    if (kind === 'wood' || kind === 'paintwood') { const v = grainAxis(o.geometry), n = o.geometry.attributes.position.count, A = new Float32Array(n * 3); for (let i = 0; i < n; i++) { A[i * 3] = v[0]; A[i * 3 + 1] = v[1]; A[i * 3 + 2] = v[2]; } o.geometry.setAttribute('aGrain', new THREE.BufferAttribute(A, 3)); }
    o.userData.flatMat = new THREE.MeshLambertMaterial({ color: src.color.clone() }); o.userData.procMat = artMaterial(src, env);   // flat one only for fps A/B (__artMats)
    o.material = o.userData.procMat; o.castShadow = true; o.receiveShadow = true;
  });
}

// dev: switch every dressed mesh between the procedural and the flat material (fps A/B)
export function swapArt(root, proc) { root.traverse((o) => { if (o.isMesh && o.userData.procMat) o.material = proc ? o.userData.procMat : o.userData.flatMat; }); }
