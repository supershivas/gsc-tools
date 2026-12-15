// Végétation et particules de saison, hors de l'atrium (sous la verrière il ne neige pas).
// Arbres en volumes simples (tronc et branches, houppier à facettes) le long de la rue de la
// Loi, autour du rond-point Schuman et dans le jardin de la Résidence Palace.
// Printemps : feuillage tendre et arbres en fleurs, pétales ; été : vert profond ;
// automne : roux et jaunes, feuilles qui tombent ; hiver : branches nues, neige.
// Repère de la scène : nord = −z, est = +x.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from './atrium.js';

const FOLIAGE = {
  printemps: [0x9fcf6a, 0x8cc25a, 0xb3d97a, 0xf2b8c9, 0xa8d16f],
  ete: [0x4f8a3a, 0x3f7a33, 0x5a9443, 0x467f37],
  automne: [0xd9822b, 0xc4552a, 0xe0b23a, 0xa8642e, 0xcf6d2f],
  hiver: [],
};
const PARTICLES = {   // couleurs, nombre, vitesse de chute (m/s), taille (m)
  printemps: { colors: [0xf7c6d4, 0xffffff, 0xf3a9c0], n: 500, fall: .7, size: .32, drift: 1.2 },
  ete: { colors: [], n: 0 },
  automne: { colors: [0xd9822b, 0xc4552a, 0xe0b23a, 0x8f5a2b], n: 900, fall: 1.1, size: .45, drift: 1.6 },
  hiver: { colors: [0xffffff], n: 4200, fall: 1.5, size: .26, drift: .6 },
};

export function buildNature({ atriumBox, zRoad }) {
  const group = new THREE.Group();
  const rand = seeded(23);

  // ---- Arbres ----
  const spots = [];
  for (let x = -150; x <= 150; x += 11) if (Math.abs(x - 175) > 45) spots.push([x + rand() * 3, zRoad - 13]);         // trottoir nord
  for (let x = -150; x <= 140; x += 12) if (x < atriumBox.x0 - 6 || x > atriumBox.x1 + 8) spots.push([x + rand() * 3, zRoad + 11]); // trottoir sud
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; spots.push([175 + Math.cos(a) * 42, zRoad + Math.sin(a) * 42]); }  // rond-point Schuman
  for (let k = 0; k < 22; k++) spots.push([-60 + rand() * 110, 70 + rand() * 45]);                                   // jardin de la Résidence Palace
  const n = spots.length;
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3b2e, roughness: .9, flatShading: true });
  const part = (g, x, y, z, rx = 0, rz = 0) => { g.rotateZ(rz); g.rotateX(rx); g.translate(x, y, z); return g; };
  const skeleton = mergeGeometries([
    part(new THREE.CylinderGeometry(.14, .24, 4.2, 6), 0, 2.1, 0),
    part(new THREE.CylinderGeometry(.05, .1, 2.6, 5), .55, 4.4, 0, 0, -.55),
    part(new THREE.CylinderGeometry(.05, .1, 2.4, 5), -.5, 4.3, .2, .3, .6),
    part(new THREE.CylinderGeometry(.04, .09, 2.2, 5), 0, 4.5, -.55, -.55, 0),
    part(new THREE.CylinderGeometry(.04, .08, 1.8, 5), 0, 5.2, 0),
  ]);
  const trunks = new THREE.InstancedMesh(skeleton, wood, n);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: .85, flatShading: true }), n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const scales = spots.map(() => .85 + rand() * .45);
  spots.forEach(([x, z], i) => {
    const k = scales[i];
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28);
    trunks.setMatrixAt(i, m4.compose(v.set(x, 0, z), q, s.set(k, k, k)));
    crowns.setMatrixAt(i, m4.compose(v.set(x, 5.6 * k, z), q, s.set(3 * k, 2.6 * k, 3 * k)));
  });
  [trunks, crowns].forEach(m => { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m); });
  const crownColor = new THREE.Color();
  const tone = spots.map(() => rand());

  // ---- Particules (neige, feuilles, pétales) ----
  const MAX = 4200;
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), phase = new Float32Array(MAX);
  const X0 = -130, X1 = 190, Z0 = -170, Z1 = 120, Y1 = 70;
  const inside = (x, z) => x > atriumBox.x0 - 1 && x < atriumBox.x1 + 1 && z > atriumBox.z0 - 1 && z < atriumBox.z1 + 1;
  for (let i = 0; i < MAX; i++) {
    let x, z;
    do { x = X0 + rand() * (X1 - X0); z = Z0 + rand() * (Z1 - Z0); } while (inside(x, z));
    pos.set([x, rand() * Y1, z], i * 3); phase[i] = rand() * 6.28;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  { const g = dot.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(.6, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }
  const pMat = new THREE.PointsMaterial({ size: .3, vertexColors: true, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, alphaTest: .05 });
  const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false;
  group.add(points);
  let P = PARTICLES.ete, t = 0;

  function setSeason(season) {
    const pal = FOLIAGE[season];
    crowns.visible = pal.length > 0;
    spots.forEach((_, i) => {
      if (!pal.length) return;
      // au printemps, environ un arbre sur cinq est en fleurs (rose)
      const c = pal[Math.floor(tone[i] * pal.length)];
      crowns.setColorAt(i, crownColor.set(c).offsetHSL(0, 0, (tone[i] - .5) * .06));
    });
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    P = PARTICLES[season];
    points.visible = P.n > 0;
    pGeo.setDrawRange(0, P.n);
    pMat.size = P.size || .3;
    for (let i = 0; i < P.n; i++) crownColor.set(P.colors[i % P.colors.length]).toArray(col, i * 3);
    pGeo.attributes.color.needsUpdate = true;
  }
  function setNight(k) { pMat.opacity = 1 - .45 * k; }
  function update(dt) {
    if (!points.visible) return;
    t += dt;
    for (let i = 0; i < P.n; i++) {
      const j = i * 3;
      pos[j + 1] -= P.fall * dt * (.75 + .5 * Math.sin(phase[i]) ** 2);
      pos[j] += Math.sin(t * .7 + phase[i]) * P.drift * dt;
      pos[j + 2] += Math.cos(t * .5 + phase[i] * 1.3) * P.drift * dt * .6;
      if (pos[j + 1] < 0) pos[j + 1] += Y1;
    }
    pGeo.attributes.position.needsUpdate = true;
  }
  return { group, setSeason, setNight, update };
}
