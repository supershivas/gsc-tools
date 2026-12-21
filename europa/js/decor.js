// Décor de l'atrium et du quartier. Repère de la scène : lanterne à l'origine, nord = −z
// (rue de la Loi), est = +x ; l'atrium va de x = offsetX − Sx à offsetX + Sx et de
// z = wallGap − 2Sz à wallGap (mur sud).
// - sol (plan de chantier puis parquet révélé en cercle), socle gris de la lanterne ;
// - tapis rouge en pans droits : part du mur sud côté est, contourne la lanterne par le nord
//   et revient au mur sud côté ouest ;
// - drapeaux en arc côté est (deux séries : les 27 puis l'UE), 4 drapeaux européens sur
//   socle en bois, poteaux à cordon, panneau du Conseil européen ;
// - zone presse côté ouest : banque blanche, journalistes et caméras, portique d'éclairage ;
// Le quartier (bâtiments réels d'OpenStreetMap) est dans city.js.
// Chaque élément expose un réglage de construction (0 → 1) utilisé par la séquence d'arrivée.
import * as THREE from 'three';
import { MEMBER_FLAGS, drawFlag } from './flags.js';
import { clamp01, ease, seeded } from './atrium.js';

export function buildDecor({ Sx, Sz, wallGap, offsetX = 0, radii }) {
  const group = new THREE.Group();
  const rand = seeded(5);
  const zN = wallGap - 2 * Sz, zS = wallGap, zC = (zN + zS) / 2;   // limites de l'atrium en z
  const xC = offsetX, xW = offsetX - Sx, xE = offsetX + Sx;          // centre, murs ouest et est
  const shadowy = m => { m.castShadow = true; m.receiveShadow = true; return m; };

  // ---- Sol extérieur, plan de chantier ----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0xbfc2c1, roughness: .95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.3; ground.receiveShadow = true;
  group.add(ground);
  const grid = new THREE.GridHelper(2 * Math.max(Sx, Sz), Math.round(Math.max(Sx, Sz)), 0x6f8790, 0x93a5ab);
  grid.scale.set(Sx / Math.max(Sx, Sz), 1, Sz / Math.max(Sx, Sz));
  grid.position.set(xC, -.01, zC); grid.material.transparent = true; group.add(grid);
  const [rx0, rz0] = radii(0);
  const fpPts = [];
  for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2; fpPts.push(new THREE.Vector3(Math.cos(a) * rx0, .02, Math.sin(a) * rz0)); }
  const footprint = new THREE.Line(new THREE.BufferGeometry().setFromPoints(fpPts), new THREE.LineBasicMaterial({ color: 0xc8102e, transparent: true }));
  group.add(footprint);

  // ---- Parquet clair, révélé en cercle depuis la lanterne ----
  const parquetMat = new THREE.MeshStandardMaterial({ map: parquetTexture(rand), roughness: .55, metalness: 0 });
  const reveal = { value: 0 };
  parquetMat.onBeforeCompile = sh => {
    sh.uniforms.uReveal = reveal;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform float uReveal;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(length(vWP.xz)>uReveal) discard;');
  };
  const parquet = new THREE.Mesh(new THREE.PlaneGeometry(2 * Sx, 2 * Sz), parquetMat);
  parquet.rotation.x = -Math.PI / 2; parquet.position.set(xC, 0, zC); parquet.receiveShadow = true;
  group.add(parquet);

  // ---- Socle de la lanterne : bandeau de panneaux gris ----
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.07, 1, 1.5, 40, 1, true).translate(0, .75, 0),
    new THREE.MeshStandardMaterial({ color: 0x7a7773, roughness: .55, metalness: .2, flatShading: true, side: THREE.DoubleSide }));
  plinth.scale.set(rx0 * 1.015, 1, rz0 * 1.015); shadowy(plinth);
  group.add(plinth);

  // ---- Tapis rouge : pans droits, du mur sud côté est au mur sud côté ouest ----
  const CW = 2.6;
  // à mi-chemin entre le pied de la lanterne et les murs (est, nord, ouest)
  const exE = (rx0 + xE) / 2, exW = (rx0 - xW) / 2, ez = (rz0 - zN) / 2, ex = exE;
  const xP = -exW - 2.4;   // banque presse, à l'ouest du tapis
  const path = [[exE, zS - .5], [exE, 0], [exE - 2.2, -ez * .66], [exE * .42, -ez], [-exW * .42, -ez], [-exW + 2.2, -ez * .66], [-exW, 0], [-exW, zS - .5]]
    .map(([x, z]) => new THREE.Vector3(x, 0, z));
  const ribbon = ribbonAlong(path, CW, .25);
  const carpetGeo = ribbon.geometry;
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0xa80f2a, roughness: .97, side: THREE.DoubleSide });
  const carpet = new THREE.Mesh(carpetGeo, carpetMat); carpet.receiveShadow = true; group.add(carpet);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, CW, 24), carpetMat); roll.castShadow = true; group.add(roll);

  // ---- Drapeaux ----
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd8dadb, metalness: .85, roughness: .25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: .9, roughness: .3 });
  const clothGeo = (() => {
    const g = new THREE.PlaneGeometry(.8, 1.5, 20, 1); g.translate(.4, 0, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 16) * .05 * (.4 + x)); }
    g.computeVertexNormals(); return g;
  })();
  const poleGeo = new THREE.CylinderGeometry(.02, .02, 2.75, 8).translate(0, 1.375, 0);
  const baseGeo = new THREE.CylinderGeometry(.19, .22, .06, 20).translate(0, .03, 0);
  const tipGeo = new THREE.SphereGeometry(.045, 10, 8).translate(0, 2.8, 0);
  const texCache = {};
  function makeFlag(code) {
    let tex = texCache[code];
    if (!tex) { tex = texCache[code] = new THREE.CanvasTexture(drawFlag(code)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
    const g = new THREE.Group();
    g.add(new THREE.Mesh(baseGeo, poleMat), new THREE.Mesh(poleGeo, poleMat), new THREE.Mesh(tipGeo, goldMat));
    const cloth = new THREE.Mesh(clothGeo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .85 }));
    cloth.position.y = 1.95; g.add(cloth);
    g.children.forEach(c => { c.castShadow = true; });
    return g;
  }
  const flags = [];
  // Arc côté est : deux séries (les 27 dans l'ordre protocolaire, puis le drapeau européen).
  const series = [...MEMBER_FLAGS, 'EU', ...MEMBER_FLAGS, 'EU'];
  const arc = [];
  for (let i = 0; i <= 400; i++) { const a = THREE.MathUtils.degToRad(22 - i / 400 * 150); arc.push(new THREE.Vector3(Math.cos(a) * (exE - 2.6), 0, Math.sin(a) * (ez - 2.6))); }
  const arcCurve = new THREE.CatmullRomCurve3(arc);
  series.forEach((code, i) => {
    const u = i / (series.length - 1), p = arcCurve.getPointAt(u), t = arcCurve.getTangentAt(u);
    const g = makeFlag(code);
    g.position.copy(p);
    // tissu tourné vers la lanterne (et le tapis)
    g.userData.yaw = Math.atan2(-t.z, t.x) + Math.PI;
    group.add(g); flags.push(g);
  });
  // Quatre drapeaux européens sur un socle en bois, entre la lanterne et le tapis (nord-ouest).
  const euStand = new THREE.Group();
  {
    const a = THREE.MathUtils.degToRad(-128);
    euStand.position.set(Math.cos(a) * (rx0 + 1.9), 0, Math.sin(a) * (rz0 + 1.9));
    euStand.rotation.y = -a - Math.PI / 2 + Math.PI;
    const wood = shadowy(new THREE.Mesh(new THREE.BoxGeometry(2.6, .22, .7), new THREE.MeshStandardMaterial({ color: 0xc9a06a, roughness: .6 })));
    wood.position.y = .11; euStand.add(wood);
    for (let k = 0; k < 4; k++) { const g = makeFlag('EU'); g.position.set(-.95 + k * .63, .22, 0); g.userData.yaw = 0; euStand.add(g); flags.push(g); }
    group.add(euStand);
  }
  // Panneau bleu du Conseil européen, au nord-est contre la lanterne.
  const panel = new THREE.Group();
  {
    const a = THREE.MathUtils.degToRad(-62);
    panel.position.set(Math.cos(a) * (rx0 + 1.6), 0, Math.sin(a) * (rz0 + 1.6));
    panel.rotation.y = -a + Math.PI / 2;
    const tex = new THREE.CanvasTexture(councilPanel()); tex.colorSpace = THREE.SRGBColorSpace;
    const board = shadowy(new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.3, .12), [0, 1, 2, 3, 4, 5].map(i => new THREE.MeshStandardMaterial(i === 4 || i === 5 ? { map: tex, roughness: .7 } : { color: 0x1d4fa3 }))));
    board.position.y = 1.15; panel.add(board);
    group.add(panel);
  }
  // Poteaux à cordon le long du tapis, côté nord.
  const stanchions = new THREE.Group();
  {
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe2e4e5, metalness: .95, roughness: .18 });
    const rope = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: .8 });
    const pts = [[-exW + 1.2, -ez * .66 + 1.9], [-exW * .42 + .4, -ez + 1.7], [exE * .42 - .4, -ez + 1.7], [exE - 1.2, -ez * .66 + 1.9]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) curve.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const n = Math.round(curve.getLength() / 1.6);
    const posts = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      const post = new THREE.Group();
      post.add(new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .04, 16).translate(0, .02, 0), chrome), new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .95, 8).translate(0, .5, 0), chrome));
      post.position.copy(p); stanchions.add(post); posts.push(p);
    }
    for (let i = 0; i < posts.length - 1; i++) {
      const a = posts[i].clone().setY(.9), b = posts[i + 1].clone().setY(.9), m = a.clone().lerp(b, .5).setY(.62);
      stanchions.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 10, .022, 5), rope));
    }
    group.add(stanchions);
  }

  // ---- Zone presse, côté ouest ----
  let lampMat;
  const press = new THREE.Group();
  {
    const white = new THREE.MeshStandardMaterial({ color: 0xeeeeec, roughness: .6 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: .6 });
    const trussMat = new THREE.MeshStandardMaterial({ color: 0xc8cbcd, metalness: .8, roughness: .3 });
    lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 2 });
    const logoTex = new THREE.CanvasTexture(counterTexture()); logoTex.colorSpace = THREE.SRGBColorSpace; logoTex.wrapS = THREE.RepeatWrapping; logoTex.repeat.set(4, 1);
    // banque : un long pan parallèle au tapis puis un retour vers le nord-ouest
    const runs = [[[xP, zS - 1], [xP, -8]], [[xP, -8], [xW + .5, -15]]];
    runs.forEach(([a, b]) => {
      const A = new THREE.Vector3(a[0], 0, a[1]), B = new THREE.Vector3(b[0], 0, b[1]), L = A.distanceTo(B);
      const logo = new THREE.MeshStandardMaterial({ map: logoTex, roughness: .6 });
      const c = shadowy(new THREE.Mesh(new THREE.BoxGeometry(L, 1.15, .45), [white, white, white, white, logo, logo]));   // faces ±z = longues faces
      c.position.copy(A).lerp(B, .5).setY(.575); c.rotation.y = Math.atan2(-(B.z - A.z), B.x - A.x);
      press.add(c);
    });
    // estrade des photographes
    const riser = shadowy(new THREE.Mesh(new THREE.BoxGeometry(2.4, .6, 14), dark)); riser.position.set(xW + 1.6, .3, -2); press.add(riser);
    // journalistes et caméras sur trépied
    const tri = new THREE.CylinderGeometry(.02, .02, 1.5, 5);
    for (let k = 0; k < 9; k++) {
      const z = zS - 3 - k * 2.2, x = xP - .9 - (k % 2) * .5 - (z < -8 ? (-8 - z) * .9 : 0);
      press.add(person(x, z, SUITS[k % SUITS.length], 1));
      if (k % 2 === 0) {
        const cam = new THREE.Group();
        for (let j = 0; j < 3; j++) { const leg = new THREE.Mesh(tri, dark); const a = j / 3 * Math.PI * 2; leg.position.set(Math.cos(a) * .2, .72, Math.sin(a) * .2); leg.rotation.set(Math.sin(a) * .15, 0, -Math.cos(a) * .15); cam.add(leg); }
        const body = new THREE.Mesh(new THREE.BoxGeometry(.5, .28, .22), dark); body.position.y = 1.55; cam.add(body);
        cam.position.set(x + .9, 0, z - .6); cam.rotation.y = 0; press.add(cam);
      }
    }
    for (let k = 0; k < 5; k++) press.add(person(xW + 1.2 + (k % 2) * .8, -7 + k * 2.6, SUITS[(k + 2) % SUITS.length], 1, .6));
    // portique d'éclairage : deux tours en treillis et une poutre de projecteurs
    const truss = (h) => { const g = new THREE.Group(); for (const [x, z] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, h, 5), trussMat); m.position.set(x, h / 2, z); g.add(m); } for (let y = .5; y < h; y += .5) { const m = new THREE.Mesh(new THREE.BoxGeometry(.42, .025, .42), trussMat); m.position.y = y; g.add(m); } return g; };
    const hT = 6.5;
    const xT = xP - 1.4;
    for (const z of [zS - 1.5, -13]) { const t = truss(hT); t.position.set(xT, 0, z); press.add(t); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(.4, .4, zS - 1.5 + 13), trussMat); beam.position.set(xT, hT, (zS - 1.5 - 13) / 2); press.add(beam);
    for (let z = zS - 3; z > -12; z -= 2.2) { const l = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, .45), lampMat); l.position.set(xT + .4, hT - .4, z); press.add(l); }
    group.add(press);
  }

  // ---- Silhouettes dans l'atrium ----
  const people = new THREE.Group();
  // quelques personnes réparties dans l'atrium, hors du pied de la lanterne et du tapis
  for (let k = 0, tries = 0; k < 14 && tries < 400; tries++) {
    const x = xW + 2 + rand() * (2 * Sx - 4), z = zN + 2 + rand() * (2 * Sz - 6);
    const e = (x / ((x > 0 ? exE : exW) + 2)) ** 2 + (z / (ez + 2)) ** 2;
    if (e < 1.15 || (x < xP + 1 && z > -16)) continue;
    people.add(person(x, z, SUITS[k % SUITS.length], .95 + rand() * .12)); k++;
  }
  group.add(people);

  // ---- Construction ----
  const tmpQ = new THREE.Quaternion();
  const allFlags = flags;
  const state = {
    plan(p) { footprint.geometry.setDrawRange(0, Math.round(161 * ease(clamp01(p)))); },
    parquet(p) {
      reveal.value = ease(clamp01(p)) * Math.max(Sx, Sz) * 2.6;
      parquet.visible = p > 0;
      const g = 1 - clamp01(p * 1.4); grid.material.opacity = g; grid.visible = g > 0;
      footprint.material.opacity = 1 - clamp01(p * 2); footprint.visible = p < .5;
      plinth.visible = p > 0; plinth.scale.y = Math.max(.001, ease(clamp01(p * 2)));
    },
    carpet(p) {
      const e = clamp01(p), f = ribbon.at(e);
      carpetGeo.setDrawRange(0, f.count);
      carpet.visible = f.count > 0;
      roll.visible = e > 0 && e < 1;
      if (roll.visible) {
        const r = .08 + .3 * (1 - e);
        roll.scale.set(r, 1, r);
        roll.position.copy(f.p).setY(r + .02);
        roll.quaternion.copy(tmpQ.setFromUnitVectors(new THREE.Vector3(0, 1, 0), f.side));
      }
    },
    flags(p) {
      euStand.visible = p > 0; euStand.scale.y = Math.max(.001, ease(clamp01(p * 4)));
      panel.visible = p > .1; panel.scale.setScalar(Math.max(.001, ease(clamp01((p - .1) * 4))));
      stanchions.visible = p > .3; stanchions.scale.y = Math.max(.001, ease(clamp01((p - .3) * 3)));
      allFlags.forEach((g, i) => {
        const k = clamp01(p * 1.6 - i / allFlags.length * .6);
        g.visible = k > 0;
        g.rotation.set(0, g.userData.yaw, 0);
        g.rotateX(-(1 - backOut(k)) * Math.PI / 2);      // le drapeau se lève depuis le sol
      });
    },
    people(p) {
      [...people.children, ...press.children].forEach((g, i, all) => {
        if (!g.userData.person && g.parent === press) return;
        const k = ease(clamp01(p * 2 - i / all.length)); g.visible = k > 0; g.scale.y = Math.max(.001, k) * (g.userData.s || 1);
      });
      press.visible = p > 0;
    },
  };
  Object.values(state).forEach(f => f(1));
  // Saison : sol enneigé en hiver. Nuit : projecteurs de la presse.
  const groundMat = ground.material;
  function setSeason(season) { groundMat.color.set(season === 'hiver' ? 0xe6eaed : 0xbfc2c1); }
  function setNight(k) { lampMat.emissiveIntensity = 2 + 2.5 * k; }
  return { group, build: state, setSeason, setNight };
}

const SUITS = [0x23262e, 0x2f3440, 0x45413b, 0x1d2a3a, 0x6b6156, 0x8b2f3b];
const bodyGeo = new THREE.CapsuleGeometry(.21, 1.05, 4, 10).translate(0, .74, 0);
const headGeo = new THREE.SphereGeometry(.12, 12, 10).translate(0, 1.6, 0);
const skin = new THREE.MeshStandardMaterial({ color: 0xc9a185, roughness: .7 });
const suitMats = {};
function person(x, z, color, s = 1, y = 0) {
  const p = new THREE.Group();
  const body = new THREE.Mesh(bodyGeo, suitMats[color] ??= new THREE.MeshStandardMaterial({ color, roughness: .8 }));
  const head = new THREE.Mesh(headGeo, skin);
  body.castShadow = head.castShadow = true;
  p.add(body, head); p.position.set(x, y, z); p.scale.setScalar(s);
  p.userData.person = true; p.userData.s = s;
  return p;
}

// Ruban le long d'une ligne brisée (angles en onglet), sommets rangés dans l'ordre du trajet :
// le drawRange déroule le tapis. at(e) donne le nombre d'indices et la position du rouleau.
function ribbonAlong(pts, width, step) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], t = b.clone().sub(a).normalize();
    segs.push({ a, b, t, side: new THREE.Vector3(-t.z, 0, t.x), len: a.distanceTo(b) });
  }
  const samples = [];
  segs.forEach((s, i) => {
    const n = Math.max(1, Math.round(s.len / step));
    for (let k = i === 0 ? 0 : 1; k <= n; k++) {
      let side = s.side, scale = 1;
      if (k === n && i < segs.length - 1) {                       // onglet avec le pan suivant
        side = s.side.clone().add(segs[i + 1].side).normalize();
        scale = 1 / Math.max(.4, side.dot(s.side));
      }
      samples.push({ p: s.a.clone().lerp(s.b, k / n), side, scale });
    }
  });
  const pos = [], idx = [];
  samples.forEach(f => {
    const o = f.side.clone().multiplyScalar(width / 2 * f.scale);
    pos.push(f.p.x + o.x, .018, f.p.z + o.z, f.p.x - o.x, .018, f.p.z - o.z);
  });
  for (let i = 0; i < samples.length - 1; i++) { const a = 2 * i; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setIndex(idx); geometry.computeVertexNormals();
  const N = samples.length - 1;
  return {
    geometry,
    at(e) { const n = Math.round(N * e), f = samples[Math.min(N, n)]; return { count: n * 6, p: f.p, side: f.side }; },
  };
}

function backOut(k) { const c = 1.4; const x = k - 1; return k <= 0 ? 0 : 1 + (c + 1) * x * x * x + c * x * x; }

function parquetTexture(rand) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  g.fillStyle = '#c8a77e'; g.fillRect(0, 0, 512, 512);
  const rowH = 16;
  for (let y = 0; y < 512; y += rowH) {
    let x = -Math.floor(rand() * 120);
    while (x < 512) {
      const l = 70 + Math.floor(rand() * 110), t = rand();
      g.fillStyle = `hsl(${30 + t * 6}, ${40 + t * 10}%, ${68 + t * 9}%)`;
      g.fillRect(x + 1, y + 1, l - 2, rowH - 2);
      g.fillStyle = 'rgba(120,80,40,.07)';
      for (let k = 0; k < 3; k++) g.fillRect(x + 2, y + 3 + k * 4 + rand() * 2, l - 4, 1);
      x += l;
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(14, 14); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

// Panneau bleu : emblème simplifié (cercles concentriques et drapeau) du Conseil européen.
function councilPanel() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 226;
  const g = cv.getContext('2d');
  g.fillStyle = '#1d4fa3'; g.fillRect(0, 0, 256, 226);
  g.strokeStyle = '#ffffff'; g.lineWidth = 3;
  for (const r of [30, 22, 14]) { g.beginPath(); g.ellipse(100, 113, r * 1.15, r, 0, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = '#003399'; g.fillRect(140, 100, 36, 24); g.fillStyle = '#ffcc00';
  for (let k = 0; k < 12; k++) g.fillRect(158 + Math.cos(k / 12 * Math.PI * 2) * 7, 112 + Math.sin(k / 12 * Math.PI * 2) * 7, 2, 2);
  return cv;
}
// Face de la banque presse : blanc, un petit drapeau européen par module.
function counterTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#efefed'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#003399'; g.fillRect(118, 22, 20, 14); g.fillStyle = '#ffcc00';
  for (let k = 0; k < 12; k++) g.fillRect(127 + Math.cos(k / 12 * Math.PI * 2) * 4.5, 28.5 + Math.sin(k / 12 * Math.PI * 2) * 4.5, 1.5, 1.5);
  return cv;
}
