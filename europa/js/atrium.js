// Atrium de l'Europa building : cube vitré autour de la lanterne.
// Orientation de la scène : nord = −z (rue de la Loi), est = +x.
// - Faces nord et est : résille d'acier (poteaux, traverses, croix par travée) doublée, à
//   l'extérieur, de la façade en fenêtres anciennes récupérées (patchwork de tailles, bois
//   et vitrages variés).
// - Faces sud et ouest : grille de grands caissons en bois clair garnis de lames
//   horizontales, sur un socle sombre (rez-de-chaussée, portes). La lanterne est engagée
//   dans le mur sud : le mur s'arrête à son contour.
// - Verrière à diagonales à 45°, anneaux blancs suspendus autour du sommet de la lanterne.
// Les faces que la caméra voit de l'extérieur s'estompent (vue en écorché).
// Le groupe est placé pour que la lanterne reste à l'origine de la scène.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export function buildAtrium({ envTex, radii, S = 28, YT = 44, wallGap = 7, offsetX = 8 } = {}) {
  const group = new THREE.Group();
  const rand = seeded(11);
  const lanternZ = S - wallGap;          // centre de la lanterne dans le repère de l'atrium
  group.position.set(offsetX, 0, -lanternZ);   // lanterne plus près du mur ouest que du mur est
  const lanternX = -offsetX;

  const walls = [
    { id: 'S', n: new THREE.Vector3(0, 0, 1), u: new THREE.Vector3(1, 0, 0), kind: 'wood' },
    { id: 'E', n: new THREE.Vector3(1, 0, 0), u: new THREE.Vector3(0, 0, -1), kind: 'glass' },
    { id: 'N', n: new THREE.Vector3(0, 0, -1), u: new THREE.Vector3(-1, 0, 0), kind: 'glass' },
    { id: 'W', n: new THREE.Vector3(-1, 0, 0), u: new THREE.Vector3(0, 0, 1), kind: 'wood' },
  ];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), mid = new THREE.Vector3(), d = new THREE.Vector3();
  const zero = new THREE.Quaternion();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);

  // ---- Résille d'acier (faces vitrées + verrière) ----
  const bars = [];   // { a, b, r, key, wall }
  let curWall = 0;
  const add = (a, b, r, key) => bars.push({ a, b, r, key, wall: curWall });
  const BAY = 7, LEVELS = 6, dy = YT / LEVELS;
  const P = (w, s, y) => w.n.clone().multiplyScalar(S).addScaledVector(w.u, s).setY(y);
  walls.forEach((w, wi) => {
    if (w.kind !== 'glass') return;
    curWall = wi;
    for (let j = 0; j < LEVELS; j++) {
      const y0 = j * dy, y1 = (j + 1) * dy;
      for (let i = -S; i <= S; i += BAY) {
        add(P(w, i, y0), P(w, i, y1), .17, y0 + .1 + wi * .02);                  // poteau
        if (i === S) continue;
        const i1 = i + BAY;
        add(P(w, i, y0), P(w, i1, y1), .075, y0 + dy * .6 + (i + S) * .01);       // croix
        add(P(w, i1, y0), P(w, i, y1), .075, y0 + dy * .6 + (i + S) * .01 + .05);
        add(P(w, i, y1), P(w, i1, y1), .12, y1 - .05);                            // traverse
      }
    }
  });
  curWall = 4;
  for (let c = -2 * S + BAY; c < 2 * S; c += BAY) {
    for (const sg of [1, -1]) {
      const pts = [];   // droite x + sg*z = c, coupée par le carré [-S, S]²
      for (const x of [-S, S]) { const z = (c - x) * sg; if (Math.abs(z) <= S) pts.push(new THREE.Vector3(x, YT, z)); }
      for (const z of [-S, S]) { const x = c - sg * z; if (Math.abs(x) <= S) pts.push(new THREE.Vector3(x, YT, z)); }
      if (pts.length >= 2) add(pts[0], pts[1], .07, YT + 1 + Math.abs(c) * .02 + (sg > 0 ? 0 : .5));
    }
  }
  for (const [a, b] of [[[-S, -S], [S, -S]], [[S, -S], [S, S]], [[S, S], [-S, S]], [[-S, S], [-S, -S]]])
    add(new THREE.Vector3(a[0], YT, a[1]), new THREE.Vector3(b[0], YT, b[1]), .14, YT + .5);   // rive de la verrière
  bars.sort((p, r) => p.key - r.key);
  const keyMax = bars[bars.length - 1].key;
  const steelBase = new THREE.MeshStandardMaterial({ color: 0xd7dcde, metalness: .5, roughness: .38, envMap: envTex, envMapIntensity: .6, transparent: true });
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  const lattices = [0, 1, 2, 3, 4].map(wi => {
    const list = bars.filter(b => b.wall === wi);
    const mat = steelBase.clone();
    const mesh = new THREE.InstancedMesh(cyl, mat, Math.max(1, list.length));
    list.forEach((bar, k) => {
      d.subVectors(bar.b, bar.a); mid.addVectors(bar.a, bar.b).multiplyScalar(.5);
      q.setFromUnitVectors(UP, d.clone().normalize()); sc.set(bar.r, d.length(), bar.r);
      mesh.setMatrixAt(k, m4.compose(mid, q, sc));
    });
    mesh.count = list.length;
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.frustumCulled = false;   // la sphère englobante d'un InstancedMesh est celle d'une seule barre
    group.add(mesh);
    return { mesh, mat, keys: list.map(b => b.key) };
  });

  // ---- Revêtements des faces ----
  const FRAME_COLORS = [0xeae5da, 0xe2dccd, 0x6b4a2f, 0x4a3423, 0x9a7046, 0x8a8f8c, 0x56604f, 0x7a3b2a, 0xd9d2c1, 0x5d4a3a].map(c => new THREE.Color(c));
  const GLASS_COLORS = [0x93a9ae, 0xa9bcba, 0x84979f, 0xb4c2c4, 0x9aa79c, 0xb8a985].map(c => new THREE.Color(c));
  const WOOD = [0xc99a62, 0xd1a46c, 0xc4925a].map(c => new THREE.Color(c));
  const SLAT = [0xb98a55, 0xc29361].map(c => new THREE.Color(c));
  const BACK = new THREE.Color(0x3b3530), PLINTH = new THREE.Color(0x4a4a4c), DOOR = new THREE.Color(0x8d989b);

  const faces = walls.map((w, wi) => {
    const A = [], B = [];   // A : cadres / bois ; B : vitrages / fonds — { x, y, w, h, dz, depth, color, key }
    if (w.kind === 'glass') {
      let y = .25;
      while (y < YT - .6) {
        const h = Math.min(YT - .2 - y, [1.1, 1.35, 1.6, 1.85, 2.2][Math.floor(rand() * 5)]);
        let x = -S;
        while (x < S - .3) {
          const wdt = Math.min(S - x, .65 + rand() * .95), hh = h - rand() * .35;
          const it = { x: x + wdt / 2, y: y + hh / 2, w: wdt - .05, h: hh - .05, key: y };
          A.push({ ...it, dz: .9, depth: .1, color: FRAME_COLORS[Math.floor(rand() * FRAME_COLORS.length)] });
          B.push({ ...it, w: Math.max(.1, it.w - .14), h: Math.max(.1, it.h - .14), dz: .9, depth: .12, color: GLASS_COLORS[Math.floor(rand() * GLASS_COLORS.length)] });
          x += wdt;
        }
        y += h;
      }
    } else {
      // Demi-largeur du contour de la lanterne dans le mur sud, à la hauteur y.
      const cutAt = y => {
        if (w.id !== 'S') return 0;
        const [rx, rz] = radii(Math.max(0, Math.min(39, y)));
        return rz > wallGap ? rx * Math.sqrt(1 - (wallGap / rz) ** 2) + .3 : 0;
      };
      const cut = (y0, y1) => Math.max(cutAt(y0), cutAt((y0 + y1) / 2), cutAt(y1));
      const span = (a, b, hw) => (hw > 0 ? [[a, Math.min(b, lanternX - hw)], [Math.max(a, lanternX + hw), b]] : [[a, b]]).filter(([p, r]) => r - p > .05);
      // Socle sombre (rez-de-chaussée) avec portes vitrées.
      const BASE = 5.2;
      for (let y = 0; y < BASE - .01; y += BASE / 4) {
        for (const [a, b] of span(-S, S, cut(y, y + BASE / 4))) B.push({ x: (a + b) / 2, y: y + BASE / 8, w: b - a, h: BASE / 4, dz: .1, depth: .2, color: PLINTH, key: y * .1 });
      }
      for (let x = -S + 3; x < S - 3; x += 6.5) if (Math.abs(x - lanternX) > cut(0, BASE) + 2) A.push({ x, y: 1.4, w: 2.4, h: 2.8, dz: -.02, depth: .1, color: DOOR, key: .1 });
      A.push({ x: 0, y: BASE + .25, w: 2 * S, h: .5, dz: -.2, depth: .9, color: WOOD[0], key: BASE });   // bandeau bois
      // Caissons de 3,2 m : cadre en bois profond, lames horizontales, fond sombre.
      const C = 3.2, FR = .32;
      for (let y = BASE + .5; y < YT - .2; y += C) {
        const h = Math.min(C, YT - y), hw = cut(y, y + h);
        for (let x = -S; x < S - .01; x += C) {
          const xc = x + C / 2;
          if (hw > 0 && Math.abs(xc - lanternX) < hw + C / 2) continue;
          const key = y + (x + S) * .002;
          B.push({ x: xc, y: y + h / 2, w: C, h, dz: .75, depth: .05, color: BACK, key });
          A.push({ x, y: y + h / 2, w: FR, h, dz: -.15, depth: .95, color: WOOD[Math.floor(rand() * WOOD.length)], key });
          A.push({ x: xc, y: y + h - FR / 2, w: C, h: FR, dz: -.15, depth: .95, color: WOOD[0], key });
          for (let k = 1; k < 7; k++) A.push({ x: xc, y: y + k * (h - FR) / 7, w: C - FR, h: .07, dz: .15, depth: .55, color: SLAT[k % 2], key: key + .01 });
        }
      }
    }
    A.sort((a, b) => a.key - b.key); B.sort((a, b) => a.key - b.key);
    const matA = new THREE.MeshStandardMaterial({ roughness: w.kind === 'glass' ? .75 : .6, metalness: 0, transparent: true });
    const matB = w.kind === 'glass'
      ? new THREE.MeshStandardMaterial({ roughness: .12, metalness: .55, envMap: envTex, envMapIntensity: 1.1, transparent: true })
      : new THREE.MeshStandardMaterial({ roughness: .6, metalness: .1, transparent: true });
    const inst = (list, mat) => {
      const mesh = new THREE.InstancedMesh(boxGeo, mat, Math.max(1, list.length));
      list.forEach((it, k) => {
        mesh.setMatrixAt(k, m4.compose(mid.set(it.x, it.y, it.dz), zero, sc.set(it.w, it.h, it.depth)));
        mesh.setColorAt(k, it.color);
      });
      mesh.count = list.length;
      mesh.receiveShadow = true; mesh.castShadow = w.kind === 'wood';
      mesh.frustumCulled = false;
      return mesh;
    };
    const g = new THREE.Group();
    // Les vitrages sont posés à l'extérieur de la résille ; le bois forme la limite de l'atrium.
    g.position.copy(w.n).multiplyScalar(S + (w.kind === 'glass' ? .9 : .4));
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(w.u, UP, w.n));
    const mA = inst(A, matA), mB = inst(B, matB);
    g.add(mA, mB); group.add(g);
    return {
      kind: w.kind, normal: w.n, fade: 1, steelMat: lattices[wi].mat, mats: [matA, matB],
      parts: [{ mesh: mA, keys: A.map(i => i.key) }, { mesh: mB, keys: B.map(i => i.key) }],
    };
  });

  // ---- Verrière ----
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe8f0f2, roughness: .1, metalness: .2, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(2 * S, 2 * S), roofMat);
  roof.rotation.x = -Math.PI / 2; roof.position.y = YT + .15;
  group.add(roof);

  // ---- Anneaux suspendus autour du sommet de la lanterne ----
  const rings = new THREE.Group(); rings.position.set(lanternX, 0, lanternZ);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f1, roughness: .4, metalness: .2, transparent: true });
  [[7.4, 40.6], [9.2, 41.6], [11, 42.6]].forEach(([r, y]) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(1, .09, 8, 160), ringMat);
    t.scale.set(r, r * .62, 1); t.rotation.x = Math.PI / 2; t.position.y = y; rings.add(t);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2, h = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, YT - y, 4), ringMat);
      h.position.set(Math.cos(a) * r, (YT + y) / 2, Math.sin(a) * r * .62); rings.add(h);
    }
  });
  group.add(rings);

  const upTo = (keys, th) => { let n = 0; while (n < keys.length && keys[n] <= th) n++; return n; };
  // Construction : p de 0 à 1. Résille 0→0,55 ; revêtements 0,2→0,85 ; verrière et anneaux à la fin.
  function build(p) {
    const th = ease(clamp01(p / .55)) * (keyMax + 1e-3);
    lattices.forEach(l => { l.mesh.count = upTo(l.keys, th); });
    const fy = ease(clamp01((p - .2) / .65)) * (YT + 1);
    faces.forEach(f => f.parts.forEach(pt => { pt.mesh.count = upTo(pt.keys, fy); }));
    roofMat.userData.build = clamp01((p - .55) / .3);
    const rp = clamp01((p - .8) / .2);
    rings.visible = rp > 0; rings.scale.setScalar(.7 + .3 * ease(rp)); ringMat.opacity = rp;
    ringMat.transparent = rp < 1;
  }
  // Écorché : estompe les faces que la caméra voit de l'extérieur.
  const local = new THREE.Vector3();
  function update(camera, dt) {
    local.copy(camera.position); group.worldToLocal(local);
    faces.forEach(f => {
      const goal = local.dot(f.normal) > S + 1.5 ? 0 : 1;
      f.fade += (goal - f.fade) * (1 - Math.exp(-dt * 5));
      const o = f.fade, solid = o > .98;
      f.mats[0].opacity = .06 + .94 * o; f.mats[1].opacity = .02 + .98 * o;
      f.steelMat.opacity = .14 + .86 * o;
      [...f.mats, f.steelMat].forEach(m => { m.depthWrite = solid; });
    });
    roofMat.opacity = roofBase * (roofMat.userData.build ?? 1);
  }
  build(1);
  // Hiver : verrière enneigée (plus blanche, plus opaque). Nuit : vitrages éclairés de l'intérieur.
  let roofBase = .16;
  function setSeason(season) { const snow = season === 'hiver'; roofBase = snow ? .5 : .16; roofMat.color.set(snow ? 0xffffff : 0xe8f0f2); }
  const glassMats = faces.filter(f => f.kind === 'glass').map(f => f.mats[1]);
  glassMats.forEach(m => { m.emissive.set(0xffcf8a); });
  function setNight(k) { glassMats.forEach(m => { m.emissiveIntensity = .22 * k; }); }
  return { group, build, update, setSeason, setNight, S, YT, lanternZ, offsetX };
}

export const clamp01 = v => Math.max(0, Math.min(1, v));
export const ease = v => v * v * (3 - 2 * v);
export function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
