// Décor de l'atrium et du quartier. Repère de la scène : lanterne à l'origine, nord = −z
// (rue de la Loi), est = +x ; l'atrium va de x = −S à S et de z = −2S + wallGap à wallGap.
// - sol (plan de chantier puis parquet révélé en cercle), socle gris de la lanterne ;
// - tapis rouge en pans droits : part du mur sud côté est, contourne la lanterne par le nord
//   et revient au mur sud côté ouest ;
// - drapeaux en arc côté est (deux séries : les 27 puis l'UE), 4 drapeaux européens sur
//   socle en bois, poteaux à cordon, panneau du Conseil européen ;
// - zone presse côté ouest : banque blanche, journalistes et caméras, portique d'éclairage ;
// - quartier en volumes simples : Résidence Palace, Lex, Justus Lipsius, Charlemagne,
//   Berlaymont, rue de la Loi et rond-point Schuman.
// Chaque élément expose un réglage de construction (0 → 1) utilisé par la séquence d'arrivée.
import * as THREE from 'three';
import { MEMBER_FLAGS, drawFlag } from './flags.js';
import { clamp01, ease, seeded } from './atrium.js';

export function buildDecor({ S, wallGap, offsetX = 0, radii }) {
  const group = new THREE.Group();
  const rand = seeded(5);
  const zN = wallGap - 2 * S, zS = wallGap, zC = (zN + zS) / 2;   // limites de l'atrium en z
  const xC = offsetX, xW = offsetX - S;                              // centre et mur ouest
  const shadowy = m => { m.castShadow = true; m.receiveShadow = true; return m; };

  // ---- Sol extérieur, rue de la Loi, plan de chantier ----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0xbfc2c1, roughness: .95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.05; ground.receiveShadow = true;
  group.add(ground);
  const grid = new THREE.GridHelper(2 * S, S, 0x6f8790, 0x93a5ab);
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
  const parquet = new THREE.Mesh(new THREE.PlaneGeometry(2 * S, 2 * S), parquetMat);
  parquet.rotation.x = -Math.PI / 2; parquet.position.set(xC, 0, zC); parquet.receiveShadow = true;
  group.add(parquet);

  // ---- Socle de la lanterne : bandeau de panneaux gris ----
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.07, 1, 1.5, 40, 1, true).translate(0, .75, 0),
    new THREE.MeshStandardMaterial({ color: 0x7a7773, roughness: .55, metalness: .2, flatShading: true, side: THREE.DoubleSide }));
  plinth.scale.set(rx0 * 1.015, 1, rz0 * 1.015); shadowy(plinth);
  group.add(plinth);

  // ---- Tapis rouge : pans droits, du mur sud côté est au mur sud côté ouest ----
  const CW = 2.6;
  const path = [[11.6, zS - .5], [11.6, 0], [10, -6.8], [4.6, -10.4], [-4.6, -10.4], [-10, -6.8], [-11.6, 0], [-11.6, zS - .5]]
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
  for (let i = 0; i <= 400; i++) { const a = THREE.MathUtils.degToRad(22 - i / 400 * 150); arc.push(new THREE.Vector3(Math.cos(a) * 16.2, 0, Math.sin(a) * 15)); }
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
    const pts = [[-9.4, -9.6], [-5.5, -12.2], [5.5, -12.2], [9.4, -9.6]].map(([x, z]) => new THREE.Vector3(x, 0, z));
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
    const runs = [[[-15.2, zS - 1], [-15.2, -8]], [[-15.2, -8], [xW + .5, -14]]];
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
      const z = zS - 3 - k * 1.6, x = -16.1 - (k % 2) * .5 - (z < -8 ? (-8 - z) * .55 : 0);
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
    for (const z of [zS - 1.5, -13]) { const t = truss(hT); t.position.set(-16.6, 0, z); press.add(t); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(.4, .4, zS - 1.5 + 13), trussMat); beam.position.set(-16.6, hT, (zS - 1.5 - 13) / 2); press.add(beam);
    for (let z = zS - 3; z > -12; z -= 2.2) { const l = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, .45), lampMat); l.position.set(-16.2, hT - .4, z); press.add(l); }
    group.add(press);
  }

  // ---- Silhouettes dans l'atrium ----
  const people = new THREE.Group();
  [[11.4, -3], [-4.5, -10.6], [-14, -30], [-4, -38], [6, -27], [16, -35], [26, -20], [-15, -42], [3, -44], [21, -44], [30, -5], [24, -30], [32, -40]]
    .forEach(([x, z], k) => people.add(person(x, z, SUITS[k % SUITS.length], .95 + rand() * .12)));
  group.add(people);

  // ---- Quartier : volumes simples, d'après le plan réel (approximatif) ----
  const city = new THREE.Group();
  const cityMats = {};
  const mat = c => (cityMats[c] ??= new THREE.MeshStandardMaterial({ color: c, roughness: .9, flatShading: true, transparent: true }));
  const box = (x, z, w, h, dd, c, ry = 0) => { const b = shadowy(new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat(c))); b.position.set(x + xC, h / 2, z); b.rotation.y = ry; city.add(b); return b; };
  // rue de la Loi (chaussée et trottoirs) et rond-point Schuman
  const road = new THREE.Mesh(new THREE.PlaneGeometry(700, 18), new THREE.MeshStandardMaterial({ color: 0x8b8f92, roughness: .95 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, -.03, zN - 14); road.receiveShadow = true; city.add(road);
  const rond = new THREE.Mesh(new THREE.RingGeometry(18, 34, 48), road.material); rond.rotation.x = -Math.PI / 2; rond.position.set(175, -.025, zN - 14); city.add(rond);
  // Résidence Palace (au sud, derrière le mur en bois) : pierre claire
  box(0, zS + 26, 96, 30, 50, 0xd9cfbf); box(-36, zS + 26, 24, 36, 30, 0xd4c9b8);
  // Lex (à l'ouest, rue de la Loi 145) : verre
  box(-62, zN + 22, 52, 52, 40, 0xb7c3c9); box(-100, zN + 20, 26, 30, 36, 0xc9cccb);
  // Justus Lipsius (à l'est) : grand ensemble en granit rose
  box(78, zN + 34, 92, 40, 64, 0xc8b0a3); box(95, zS + 30, 60, 34, 60, 0xc2ab9f);
  // Côté nord de la rue de la Loi : Charlemagne, puis le Berlaymont au rond-point Schuman
  box(70, zN - 52, 110, 50, 24, 0xbcc6cb, -.05); box(20, zN - 72, 24, 50, 40, 0xbcc6cb);
  const ber = new THREE.Group();
  for (const r of [.35, .35 + Math.PI / 2, .35 + Math.PI, .35 + 3 * Math.PI / 2]) {
    const wing = shadowy(new THREE.Mesh(new THREE.BoxGeometry(62, 56, 17), mat(0xd3d8da)));
    wing.position.set(Math.cos(r) * 31, 28, -Math.sin(r) * 31); wing.rotation.y = r; ber.add(wing);
  }
  ber.position.set(165, 0, zN - 105); city.add(ber);
  // autres immeubles de la rue de la Loi, plus bas
  [[-70, zN - 45, 60, 34, 30], [-150, zN - 45, 70, 30, 30], [-150, zN + 25, 60, 28, 40], [-40, zN - 95, 50, 26, 40], [120, zS + 80, 50, 26, 40]]
    .forEach(([x, z, w, h, dd]) => box(x, z, w, h, dd, 0xd0d3d4));
  // Neige sur les toits (hiver) et fenêtres allumées (nuit).
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: .8, transparent: true });
  const caps = [];
  const roofs = []; city.traverse(o => { if (o.isMesh && o.geometry.type === 'BoxGeometry') roofs.push(o); });
  roofs.forEach(o => {
    const { width, height, depth } = o.geometry.parameters;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(width + .3, .45, depth + .3), capMat);
    cap.position.y = height / 2 + .2; cap.visible = false; o.add(cap); caps.push(cap);
  });
  const winTex = windowTexture(rand);
  Object.values(cityMats).forEach(m => { m.emissiveMap = winTex; m.emissive.set(0xffd49a); m.emissiveIntensity = 0; m.needsUpdate = true; });
  cityMats.snow = capMat;
  group.add(city);

  // ---- Construction ----
  const tmpQ = new THREE.Quaternion();
  const allFlags = flags;
  const state = {
    plan(p) { footprint.geometry.setDrawRange(0, Math.round(161 * ease(clamp01(p)))); },
    parquet(p) {
      reveal.value = ease(clamp01(p)) * S * 2.4;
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
      const o = ease(clamp01(p)); Object.values(cityMats).forEach(m => { m.opacity = o; }); city.visible = o > 0;
    },
  };
  Object.values(state).forEach(f => f(1));
  // Saison : sol et toits enneigés en hiver. Nuit : fenêtres du quartier et projecteurs de la presse.
  const groundMat = ground.material;
  function setSeason(season) {
    const snow = season === 'hiver';
    groundMat.color.set(snow ? 0xe6eaed : 0xbfc2c1);
    caps.forEach(c => { c.visible = snow; });
  }
  function setNight(k) {
    Object.entries(cityMats).forEach(([key, m]) => { if (key !== 'snow') m.emissiveIntensity = 1.1 * k; });
    lampMat.emissiveIntensity = 2 + 2.5 * k;
  }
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

// Façades du quartier la nuit : une fenêtre sur trois environ est allumée.
function windowTexture(rand) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256);
  for (let y = 6; y < 250; y += 14) for (let x = 5; x < 124; x += 10) {
    const r = rand();
    if (r < .34) { g.fillStyle = r < .08 ? '#9fb7d8' : `rgba(255,${200 + Math.floor(r * 120)},${120 + Math.floor(r * 200)},1)`; g.fillRect(x, y, 6, 8); }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
