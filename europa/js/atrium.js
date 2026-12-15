// Atrium de l'Europa building : cube vitré autour de la lanterne.
// - Résille d'acier des quatre faces (poteaux, traverses, croix de Saint-André par travée)
//   et de la verrière (diagonales à 45°), en un seul InstancedMesh ordonné de bas en haut :
//   la construction affiche les barres par nombre croissant.
// - Double façade en fenêtres anciennes récupérées (patchwork de tailles, bois et vitrages
//   variés), à l'extérieur de la résille. Les faces tournées vers la caméra s'estompent
//   (vue en écorché) pour laisser voir la lanterne.
// - Anneaux blancs suspendus sous la verrière, autour du sommet de la lanterne.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export function buildAtrium({ envTex, S = 28, YT = 44 } = {}) {
  const group = new THREE.Group();
  const rand = seeded(11);

  // ---- Résille d'acier ----
  const bars = [];   // { a, b, r, key, wall } ; wall 0-3 = faces, 4 = verrière
  let curWall = 0;
  const add = (a, b, r, key) => bars.push({ a, b, r, key, wall: curWall });
  const BAY = 7, LEVELS = 6, dy = YT / LEVELS;
  const walls = [
    { n: new THREE.Vector3(0, 0, 1), u: new THREE.Vector3(1, 0, 0) },
    { n: new THREE.Vector3(1, 0, 0), u: new THREE.Vector3(0, 0, -1) },
    { n: new THREE.Vector3(0, 0, -1), u: new THREE.Vector3(-1, 0, 0) },
    { n: new THREE.Vector3(-1, 0, 0), u: new THREE.Vector3(0, 0, 1) },
  ];
  const P = (w, s, y) => w.n.clone().multiplyScalar(S).addScaledVector(w.u, s).setY(y);
  walls.forEach((w, wi) => {
    curWall = wi;
    for (let j = 0; j < LEVELS; j++) {
      const y0 = j * dy, y1 = (j + 1) * dy;
      for (let i = -S; i < S; i += BAY) {
        const i1 = i + BAY;
        add(P(w, i, y0), P(w, i, y1), .17, y0 + .1 + wi * .02);                 // poteau
        add(P(w, i, y0), P(w, i1, y1), .075, y0 + dy * .6 + (i + S) * .01);      // croix
        add(P(w, i1, y0), P(w, i, y1), .075, y0 + dy * .6 + (i + S) * .01 + .05);
        add(P(w, i, y1), P(w, i1, y1), .12, y1 - .05);                           // traverse
      }
    }
  });
  // Verrière : diagonales à 45° bornées au carré.
  curWall = 4;
  for (let c = -2 * S + BAY; c < 2 * S; c += BAY) {
    for (const sg of [1, -1]) {
      // droite x + sg*z = c, coupée par le carré [-S, S]²
      const pts = [];
      for (const x of [-S, S]) { const z = (c - x) * sg; if (Math.abs(z) <= S) pts.push(new THREE.Vector3(x, YT, z)); }
      for (const z of [-S, S]) { const x = c - sg * z; if (Math.abs(x) <= S) pts.push(new THREE.Vector3(x, YT, z)); }
      if (pts.length >= 2) add(pts[0], pts[1], .07, YT + 1 + Math.abs(c) * .02 + (sg > 0 ? 0 : .5));
    }
  }
  bars.sort((p, q) => p.key - q.key);
  const keyMax = bars[bars.length - 1].key;
  const steelBase = new THREE.MeshStandardMaterial({ color: 0xc9d0d3, metalness: .55, roughness: .38, envMap: envTex, envMapIntensity: .6, transparent: true });
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), mid = new THREE.Vector3(), d = new THREE.Vector3();
  // Un maillage par face (pour l'écorché) et un pour la verrière ; clés triées dans chacun.
  const lattices = [0, 1, 2, 3, 4].map(wi => {
    const list = bars.filter(b => b.wall === wi);
    const mat = steelBase.clone();
    const mesh = new THREE.InstancedMesh(cyl, mat, list.length);
    list.forEach((bar, k) => {
      d.subVectors(bar.b, bar.a); mid.addVectors(bar.a, bar.b).multiplyScalar(.5);
      q.setFromUnitVectors(UP, d.clone().normalize()); sc.set(bar.r, d.length(), bar.r);
      mesh.setMatrixAt(k, m4.compose(mid, q, sc));
    });
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh);
    return { mesh, mat, keys: list.map(b => b.key) };
  });

  // ---- Double façade en fenêtres récupérées ----
  const FRAME_COLORS = [0xeae5da, 0xe2dccd, 0x6b4a2f, 0x4a3423, 0x9a7046, 0x8a8f8c, 0x56604f, 0x7a3b2a, 0xd9d2c1, 0x5d4a3a].map(c => new THREE.Color(c));
  const GLASS_COLORS = [0x93a9ae, 0xa9bcba, 0x84979f, 0xb4c2c4, 0x9aa79c, 0xb8a985].map(c => new THREE.Color(c));
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const facades = walls.map((w, wi) => {
    const items = [];
    let y = .25;
    while (y < YT - .6) {
      const h = Math.min(YT - .2 - y, [1.1, 1.35, 1.6, 1.85, 2.2][Math.floor(rand() * 5)]);
      let x = -S;
      while (x < S - .3) {
        const wdt = Math.min(S - x, .65 + rand() * .95);
        const hh = h - rand() * .35;                       // tailles irrégulières dans la rangée
        items.push({ x: x + wdt / 2, y: y + hh / 2, w: wdt - .05, h: hh - .05 });
        x += wdt;
      }
      y += h;
    }
    const n = items.length;
    const frameMat = new THREE.MeshStandardMaterial({ roughness: .75, metalness: 0, transparent: true });
    const glassMat = new THREE.MeshStandardMaterial({ roughness: .12, metalness: .55, envMap: envTex, envMapIntensity: 1.1, transparent: true });
    const frames = new THREE.InstancedMesh(boxGeo, frameMat, n), panes = new THREE.InstancedMesh(boxGeo, glassMat, n);
    const zero = new THREE.Quaternion();
    items.forEach((it, k) => {
      frames.setMatrixAt(k, m4.compose(mid.set(it.x, it.y, 0), zero, sc.set(it.w, it.h, .1)));
      panes.setMatrixAt(k, m4.compose(mid.set(it.x, it.y, 0), zero, sc.set(Math.max(.1, it.w - .14), Math.max(.1, it.h - .14), .12)));
      frames.setColorAt(k, FRAME_COLORS[Math.floor(rand() * FRAME_COLORS.length)]);
      panes.setColorAt(k, GLASS_COLORS[Math.floor(rand() * GLASS_COLORS.length)]);
    });
    const g = new THREE.Group();
    g.position.copy(w.n).multiplyScalar(S + .9);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(w.u, UP, w.n));
    g.add(frames, panes);
    group.add(g);
    return { n, frames, panes, frameMat, glassMat, steelMat: lattices[wi].mat, normal: w.n, fade: 1 };
  });

  // ---- Verrière ----
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe8f0f2, roughness: .1, metalness: .2, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(2 * S, 2 * S), roofMat);
  roof.rotation.x = -Math.PI / 2; roof.position.y = YT + .15;
  group.add(roof);

  // ---- Anneaux suspendus ----
  const rings = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f1, roughness: .4, metalness: .2, transparent: true });
  [[8.2, 40.6], [10.6, 41.7], [13, 42.6]].forEach(([r, y]) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(1, .09, 8, 160), ringMat);
    t.scale.set(r, r * .78, 1); t.rotation.x = Math.PI / 2; t.position.y = y; rings.add(t);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r * .78;
      const h = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, YT - y, 4), ringMat);
      h.position.set(x, (YT + y) / 2, z); rings.add(h);
    }
  });
  group.add(rings);

  // Construction : p de 0 à 1. Résille 0→0,55 ; façades 0,2→0,85 ; verrière et anneaux à la fin.
  function build(p) {
    const th = ease(clamp01(p / .55)) * (keyMax + 1e-3);
    lattices.forEach(l => { let n = 0; while (n < l.keys.length && l.keys[n] <= th) n++; l.mesh.count = n; });
    const fp = ease(clamp01((p - .2) / .65));
    facades.forEach(f => { const c = Math.round(f.n * fp); f.frames.count = c; f.panes.count = c; });
    roofMat.userData.build = clamp01((p - .55) / .3);
    const rp = clamp01((p - .8) / .2);
    rings.visible = rp > 0; rings.scale.setScalar(.7 + .3 * ease(rp)); ringMat.opacity = rp;
    ringMat.transparent = rp < 1;
  }
  // Écorché : estompe les façades que la caméra voit de l'extérieur.
  function update(camera, dt) {
    facades.forEach(f => {
      const outside = camera.position.dot(f.normal) > S + 1.5;
      const goal = outside ? 0 : 1;
      f.fade += (goal - f.fade) * (1 - Math.exp(-dt * 5));
      const o = f.fade;
      f.frameMat.opacity = .06 + .94 * o; f.glassMat.opacity = .02 + .98 * o;
      f.steelMat.opacity = .14 + .86 * o;
      const solid = o > .98; f.frameMat.depthWrite = solid; f.glassMat.depthWrite = solid; f.steelMat.depthWrite = solid;
    });
    roofMat.opacity = .16 * (roofMat.userData.build ?? 1);
  }
  build(1);
  return { group, build, update, S, YT };
}

export const clamp01 = v => Math.max(0, Math.min(1, v));
export const ease = v => v * v * (3 - 2 * v);
export function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
