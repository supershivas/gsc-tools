// Décor de l'atrium : sol (chantier puis parquet), tracé au sol de la lanterne, tapis rouge
// qui se déroule autour de la base, drapeaux des 27 et de l'UE, silhouettes, et extérieur
// simplement suggéré (volumes clairs noyés dans la brume).
// Chaque élément expose un réglage de construction (0 → 1) utilisé par la séquence d'arrivée.
import * as THREE from 'three';
import { MEMBER_FLAGS, drawFlag } from './flags.js';
import { clamp01, ease, seeded } from './atrium.js';

export function buildDecor({ S, radii }) {
  const group = new THREE.Group();
  const rand = seeded(5);

  // ---- Sol extérieur (pierre claire) et plan de chantier ----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0xb9bdbd, roughness: .95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.03; ground.receiveShadow = true;
  group.add(ground);
  const grid = new THREE.GridHelper(2 * S, 2 * S / 2, 0x6f8790, 0x93a5ab);
  grid.position.y = -.01; grid.material.transparent = true; group.add(grid);
  // Tracé de l'empreinte de la lanterne (ellipse au sol), dessiné en premier.
  const [rx0, rz0] = radii(0);
  const fpPts = [];
  for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2; fpPts.push(new THREE.Vector3(Math.cos(a) * rx0, .02, Math.sin(a) * rz0)); }
  const footprint = new THREE.Line(new THREE.BufferGeometry().setFromPoints(fpPts), new THREE.LineBasicMaterial({ color: 0xc8102e, transparent: true }));
  group.add(footprint);

  // ---- Parquet (lames de chêne clair), révélé en cercle depuis la lanterne ----
  const parquetMat = new THREE.MeshStandardMaterial({ map: parquetTexture(rand), roughness: .55, metalness: 0 });
  const reveal = { value: 0 };
  parquetMat.onBeforeCompile = sh => {
    sh.uniforms.uReveal = reveal;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform float uReveal;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(length(vWP.xz)>uReveal) discard;');
  };
  const parquet = new THREE.Mesh(new THREE.PlaneGeometry(2 * S + 1.8, 2 * S + 1.8), parquetMat);
  parquet.rotation.x = -Math.PI / 2; parquet.position.y = 0; parquet.receiveShadow = true;
  group.add(parquet);

  // ---- Tapis rouge : de l'entrée, il contourne la base de la lanterne ----
  const CW = 3.2;
  const ell = (a, k) => new THREE.Vector3(Math.cos(a) * (rx0 + k), 0, Math.sin(a) * (rz0 + k));
  const center = [new THREE.Vector3(5, 0, S + .5), new THREE.Vector3(7.5, 0, 19)];
  for (let i = 0; i <= 16; i++) center.push(ell(THREE.MathUtils.degToRad(78 - i * 11), 5.2));
  const curve = new THREE.CatmullRomCurve3(center, false, 'centripetal');
  const N = 260, len = curve.getLength();
  const frames = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const side = new THREE.Vector3(-t.z, 0, t.x).normalize();
    frames.push({ u, p, t, side });
  }
  const pos = [], idx = [];
  frames.forEach(f => { pos.push(...f.p.clone().addScaledVector(f.side, CW / 2).setY(.018).toArray(), ...f.p.clone().addScaledVector(f.side, -CW / 2).setY(.018).toArray()); });
  for (let i = 0; i < N; i++) { const a = 2 * i; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const carpetGeo = new THREE.BufferGeometry();
  carpetGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); carpetGeo.setIndex(idx); carpetGeo.computeVertexNormals();
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0xb0102c, roughness: .96, side: THREE.DoubleSide });
  const carpet = new THREE.Mesh(carpetGeo, carpetMat); carpet.receiveShadow = true; group.add(carpet);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, CW, 24), carpetMat); roll.castShadow = true; group.add(roll);

  // Côté extérieur du tapis (opposé à la lanterne) pour les drapeaux.
  const outward = f => (f.side.dot(new THREE.Vector3(f.p.x, 0, f.p.z)) > 0 ? 1 : -1);

  // ---- Drapeaux ----
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xd8dadb, metalness: .85, roughness: .25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: .9, roughness: .3 });
  const clothGeo = (() => {
    const g = new THREE.PlaneGeometry(.95, 1.6, 20, 1); g.translate(.475, 0, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 15) * .055 * (.4 + x)); }
    g.computeVertexNormals(); return g;
  })();
  const poleGeo = new THREE.CylinderGeometry(.022, .022, 2.6, 8).translate(0, 1.3, 0);
  const baseGeo = new THREE.CylinderGeometry(.2, .24, .05, 20).translate(0, .025, 0);
  const tipGeo = new THREE.ConeGeometry(.045, .16, 10).translate(0, 2.68, 0);
  function makeFlag(code) {
    const tex = new THREE.CanvasTexture(drawFlag(code)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(baseGeo, poleMat), new THREE.Mesh(poleGeo, poleMat), new THREE.Mesh(tipGeo, goldMat));
    const cloth = new THREE.Mesh(clothGeo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .85 }));
    cloth.position.y = 1.65; cloth.castShadow = true; g.add(cloth);
    g.children.forEach(c => { c.castShadow = true; });
    return g;
  }
  const flags = [];
  const fu0 = .3, fu1 = .97;
  MEMBER_FLAGS.forEach((code, i) => {
    const u = fu0 + (fu1 - fu0) * i / (MEMBER_FLAGS.length - 1);
    const f = frames[Math.round(u * N)], o = outward(f);
    const g = makeFlag(code);
    g.position.copy(f.p).addScaledVector(f.side, o * (CW / 2 + .75));
    g.userData.yaw = Math.atan2(-f.t.z, f.t.x) + (o > 0 ? Math.PI : 0);  // tissu face au tapis
    group.add(g); flags.push(g);
  });
  // Quatre drapeaux européens sur un socle en bois, côté lanterne, en début de courbe.
  const plinth = new THREE.Group();
  {
    const f = frames[Math.round(.22 * N)], o = outward(f);
    plinth.position.copy(f.p).addScaledVector(f.side, -o * (CW / 2 + 1.6));
    plinth.rotation.y = Math.atan2(-f.t.z, f.t.x);
    const wood = new THREE.Mesh(new THREE.BoxGeometry(4.4, .28, .9), new THREE.MeshStandardMaterial({ color: 0xa0743f, roughness: .6 }));
    wood.position.y = .14; wood.castShadow = true; plinth.add(wood);
    for (let k = 0; k < 4; k++) { const g = makeFlag('EU'); g.position.set(-1.65 + k * 1.1, .28, 0); g.userData.yaw = o > 0 ? 0 : Math.PI; plinth.add(g); }
    group.add(plinth);
  }

  // ---- Silhouettes ----
  const people = new THREE.Group();
  const SUITS = [0x23262e, 0x2f3440, 0x45413b, 0x1d2a3a, 0x6b6156, 0x8b2f3b];
  const bodyGeo = new THREE.CapsuleGeometry(.21, 1.05, 4, 10).translate(0, .74, 0);
  const headGeo = new THREE.SphereGeometry(.12, 12, 10).translate(0, 1.6, 0);
  const skin = new THREE.MeshStandardMaterial({ color: 0xc9a185, roughness: .7 });
  const spots = [[-18, 9], [-14, 16], [-21, -6], [16, -17], [20, 4], [11, 21], [-6, 22], [-9, -20], [3, -22], [22, 15], [-23, 19], [14, 12.5]];
  spots.forEach(([x, z], k) => {
    const p = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: SUITS[k % SUITS.length], roughness: .8 }));
    const head = new THREE.Mesh(headGeo, skin);
    body.castShadow = head.castShadow = true;
    p.add(body, head); p.position.set(x, 0, z); p.scale.setScalar(.95 + rand() * .12);
    people.add(p);
  });
  group.add(people);

  // ---- Extérieur suggéré : volumes clairs du quartier européen, dans la brume ----
  const outside = new THREE.Group();
  const blockMat = new THREE.MeshStandardMaterial({ color: 0xd6d9da, roughness: .9, transparent: true });
  [[-70, -40, 30, 34, 26], [-62, 35, 24, 42, 30], [-20, -78, 48, 28, 22], [40, -74, 36, 40, 24], [78, -20, 22, 30, 40], [80, 42, 30, 24, 28], [25, 80, 50, 18, 20], [-40, 82, 30, 26, 24], [-100, 0, 30, 50, 60]]
    .forEach(([x, z, w, h, dd]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), blockMat); b.position.set(x, h / 2, z); b.receiveShadow = true; outside.add(b); });
  group.add(outside);

  // ---- Construction ----
  const tmpQ = new THREE.Quaternion();
  const state = {
    // tracé au sol + grille de chantier (début), puis disparition quand le parquet arrive
    plan(p) { footprint.geometry.setDrawRange(0, Math.round(161 * ease(clamp01(p)))); },
    parquet(p) {
      reveal.value = ease(clamp01(p)) * S * 1.5;
      parquet.visible = p > 0;
      const g = 1 - clamp01(p * 1.4); grid.material.opacity = g; grid.visible = g > 0;
      footprint.material.opacity = 1 - clamp01(p * 2); footprint.visible = p < .5;
    },
    carpet(p) {
      const e = clamp01(p), n = Math.round(N * e);
      carpetGeo.setDrawRange(0, n * 6);
      carpet.visible = n > 0;
      roll.visible = e > 0 && e < 1;
      if (roll.visible) {
        const f = frames[n], r = .08 + .32 * (1 - e);
        roll.scale.set(r, 1, r);
        roll.position.copy(f.p).setY(r + .02);
        roll.quaternion.copy(tmpQ.setFromUnitVectors(new THREE.Vector3(0, 1, 0), f.side));
      }
    },
    flags(p) {
      const all = [...flags, ...plinth.children.filter(c => c.isGroup)];
      plinth.visible = p > 0; plinth.scale.y = ease(clamp01(p * 4)) || .001;
      all.forEach((g, i) => {
        const k = clamp01(p * 1.6 - i / all.length * .6);
        const e = backOut(k);
        g.visible = k > 0;
        g.rotation.set(0, g.userData.yaw, 0);
        g.rotateX(-(1 - e) * Math.PI / 2);      // le drapeau se lève depuis le sol
      });
    },
    people(p) {
      people.children.forEach((g, i) => { const k = ease(clamp01(p * 2 - i / people.children.length)); g.visible = k > 0; g.scale.y = Math.max(.001, k); });
      const o = ease(clamp01(p)); blockMat.opacity = o; outside.visible = o > 0;
    },
  };
  Object.values(state).forEach(f => f(1));
  return { group, build: state };
}

function backOut(k) { const c = 1.4; const x = k - 1; return k <= 0 ? 0 : 1 + (c + 1) * x * x * x + c * x * x; }

function parquetTexture(rand) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  g.fillStyle = '#b8916a'; g.fillRect(0, 0, 512, 512);
  const rowH = 16;
  for (let y = 0; y < 512; y += rowH) {
    let x = -Math.floor(rand() * 120);
    while (x < 512) {
      const l = 70 + Math.floor(rand() * 110);
      const t = rand();
      g.fillStyle = `hsl(${32 + t * 6}, ${38 + t * 10}%, ${62 + t * 12}%)`;
      g.fillRect(x + 1, y + 1, l - 2, rowH - 2);
      g.fillStyle = 'rgba(120,80,40,.08)';
      for (let k = 0; k < 3; k++) g.fillRect(x + 2, y + 3 + k * 4 + rand() * 2, l - 4, 1);
      x += l;
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(14, 14); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}
