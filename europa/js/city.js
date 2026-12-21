// Quartier européen d'après OpenStreetMap (js/city-data.js, généré par tools/city-osm.mjs) :
// bâtiments extrudés en volumes simples (une seule géométrie, un identifiant par bâtiment),
// chaussées, espaces verts. Un bâtiment qui se trouve entre la caméra et l'Europa s'efface
// (fondu en trame, sans tri de transparence) : il ne masque jamais l'atrium.
// Hiver : toits enneigés ; nuit : fenêtres allumées (motif calculé dans le shader).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILDINGS, ROADS, GREENS } from './city-data.js';

const NEUTRALS = [0xd3d4d1, 0xcbcdca, 0xd8d6cf, 0xc6cacb, 0xdcd8cf, 0xcfcfca];

export function buildCity({ targets }) {
  const group = new THREE.Group();
  const n = BUILDINGS.length;

  // ---- Bâtiments ----
  const info = [];   // { cx, cz, r, h, poly }
  const geos = BUILDINGS.map((b, i) => {
    const shape = new THREE.Shape();
    const pts = [];
    for (let k = 0; k < b.p.length; k += 2) pts.push(new THREE.Vector2(b.p[k], -b.p[k + 1]));
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    shape.setFromPoints(pts);
    const h = Math.max(3, b.h - b.mh);
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
    g.rotateX(-Math.PI / 2); g.translate(0, b.mh, 0);    // forme dans le plan (x, −z) → sol (x, z)
    const cnt = g.attributes.position.count;
    g.setAttribute('aBid', new THREE.Float32BufferAttribute(new Float32Array(cnt).fill(i), 1));
    const col = new THREE.Color(b.c ?? NEUTRALS[i % NEUTRALS.length]), ca = new Float32Array(cnt * 3);
    for (let k = 0; k < cnt; k++) ca.set([col.r, col.g, col.b], k * 3);
    g.setAttribute('color', new THREE.Float32BufferAttribute(ca, 3));
    g.deleteAttribute('uv');
    let cx = 0, cz = 0; const poly = [];
    for (let k = 0; k < b.p.length; k += 2) { cx += b.p[k]; cz += b.p[k + 1]; poly.push([b.p[k], b.p[k + 1]]); }
    cx /= poly.length; cz /= poly.length;
    const r = Math.max(...poly.map(([x, z]) => Math.hypot(x - cx, z - cz)));
    info.push({ cx, cz, r, h: b.h, poly });
    return g;
  });
  const geo = mergeGeometries(geos); geos.forEach(g => g.dispose());

  // visibilité par bâtiment (1 = visible), lue par le shader dans une texture d'une ligne
  const vis = new Float32Array(n).fill(1), goal = new Float32Array(n).fill(1);
  const visData = new Uint8Array(n * 4).fill(255);
  const visTex = new THREE.DataTexture(visData, n, 1, THREE.RGBAFormat); visTex.needsUpdate = true;
  const U = { uVis: { value: visTex }, uN: { value: n }, uFade: { value: 1 }, uSnow: { value: 0 }, uNight: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBid;\nvarying float vBid;\nvarying vec3 vWP;\nvarying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBid=aBid; vWP=(modelMatrix*vec4(transformed,1.0)).xyz; vUp=normal.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uVis; uniform float uN, uFade, uSnow, uNight;
varying float vBid; varying vec3 vWP; varying float vUp;
float hash3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float vk = texture2D(uVis, vec2((vBid + .5) / uN, .5)).r * uFade;
if (vk < .995 && hash3(vec3(floor(gl_FragCoord.xy), 1.0)) > vk) discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .96, .97), uSnow * step(.7, vUp));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uNight > .01 && abs(vUp) < .3 && vWP.y > 3.2) {
  float u = (vWP.x + vWP.z) / 2.7, v = vWP.y / 3.3;
  vec2 f = fract(vec2(u, v));
  float win = step(.22, f.x) * step(f.x, .78) * step(.3, f.y) * step(f.y, .78);
  float lit = step(hash3(vec3(floor(u), floor(v), vBid)), .32);
  totalEmissiveRadiance += vec3(1., .78, .5) * win * lit * uNight * 1.1;
}`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  // ombres : un bâtiment effacé n'en porte plus (même test dans la passe d'ombre)
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aBid;\nvarying float vBid;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBid=aBid;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uVis; uniform float uN, uFade; varying float vBid;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (texture2D(uVis, vec2((vBid + .5) / uN, .5)).r * uFade < .5) discard;');
  };
  mesh.customDepthMaterial = depth;
  group.add(mesh);

  // ---- Chaussées et espaces verts (à plat) ----
  const roadGeos = ROADS.map(({ w, p }) => ribbon(p, w));
  const roads = new THREE.Mesh(mergeGeometries(roadGeos), new THREE.MeshStandardMaterial({ color: 0x8a8e91, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1 }));
  roads.position.y = -.06; roads.receiveShadow = true; group.add(roads);
  const greenGeos = GREENS.map(p => {
    const pts = []; for (let k = 0; k < p.length; k += 2) pts.push(new THREE.Vector2(p[k], -p[k + 1]));
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts)); g.rotateX(-Math.PI / 2); return g;
  });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x8fa874, roughness: 1, polygonOffset: true, polygonOffsetFactor: -.5 });
  const greens = new THREE.Mesh(mergeGeometries(greenGeos), greenMat);
  greens.position.y = -.15; greens.receiveShadow = true; group.add(greens);

  // ---- Effacement : segments caméra → points de l'Europa ----
  const seg = (ax, ay, az, bx, by, bz, b) => {
    // le segment passe-t-il dans le volume (cercle englobant, puis emprise) sous le toit ?
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-6;
    const t = Math.max(0, Math.min(1, ((b.cx - ax) * dx + (b.cz - az) * dz) / L2));
    const px = ax + t * dx, pz = az + t * dz;
    if (Math.hypot(px - b.cx, pz - b.cz) > b.r + 1.5) return false;
    // échantillons le long du segment, dans l'emprise et sous la hauteur du toit
    for (let k = 0; k <= 24; k++) {
      const s = k / 24, x = ax + s * dx, z = az + s * dz, y = ay + s * (by - ay);
      if (y < b.h + 1 && Math.hypot(x - b.cx, z - b.cz) < b.r + 1.5 && inPoly(x, z, b.poly, 2)) return true;
    }
    return false;
  };
  let acc = 1;
  function update(camera, dt) {
    acc += dt;
    if (acc > .12) {   // inutile de refaire le test à chaque image
      acc = 0;
      const c = camera.position;
      info.forEach((b, i) => {
        let hide = Math.hypot(c.x - b.cx, c.z - b.cz) < b.r + 4 && c.y < b.h + 4;
        if (!hide) for (const p of targets) if (seg(c.x, c.y, c.z, p.x, p.y, p.z, b)) { hide = true; break; }
        goal[i] = hide ? 0 : 1;
      });
    }
    let dirty = false;
    const k = 1 - Math.exp(-dt * 6);
    for (let i = 0; i < n; i++) {
      if (vis[i] === goal[i]) continue;
      vis[i] = Math.abs(goal[i] - vis[i]) < .01 ? goal[i] : vis[i] + (goal[i] - vis[i]) * k;
      visData[i * 4] = Math.round(vis[i] * 255); dirty = true;
    }
    if (dirty) visTex.needsUpdate = true;
    return dirty;   // la page recalcule alors les ombres
  }

  return {
    group, update,
    build(p) { U.uFade.value = p; group.visible = p > 0; roads.visible = greens.visible = p > .3; },
    setSeason(season) { U.uSnow.value = season === 'hiver' ? 1 : 0; greenMat.color.set(season === 'hiver' ? 0xdfe4e3 : season === 'automne' ? 0xa3a46c : 0x8fa874); },
    setNight(k) { U.uNight.value = k; },
  };
}

// Point dans un polygone (règle pair-impair), avec une marge en mètres.
function inPoly(x, z, poly, margin) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  if (inside || !margin) return inside;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if (distSeg(x, z, poly[j], poly[i]) < margin) return true;
  return false;
}
function distSeg(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}
// Chaussée : ruban plat de largeur w le long d'une ligne [x, z, x, z…].
function ribbon(p, w) {
  const pos = [], idx = [], m = p.length / 2;
  for (let i = 0; i < m; i++) {
    const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1);
    let tx = p[b * 2] - p[a * 2], tz = p[b * 2 + 1] - p[a * 2 + 1]; const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
    pos.push(p[i * 2] - tz * w / 2, 0, p[i * 2 + 1] + tx * w / 2, p[i * 2] + tz * w / 2, 0, p[i * 2 + 1] - tx * w / 2);
    if (i < m - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}
