// Ambiances : saison et moment de la journée, d'après la position réelle du soleil à
// Bruxelles (50,85° N, 4,35° E). Tout l'éclairage est une fonction de la hauteur du soleil
// (jour, heure dorée, crépuscule, nuit) teintée par la saison ; on passe d'une ambiance à
// l'autre en douceur (les réglages courants rejoignent la cible à chaque image).
// Repère de la scène : −z = nord de l'atrium (rue de la Loi), au cap NORTH_DEG.
import * as THREE from 'three';
import { NORTH_DEG } from './city-data.js';

const LAT = 50.85 * Math.PI / 180, LON = 4.35;
export const SEASONS = [
  { id: 'printemps', label: 'Printemps', icon: 'flower', day: 80, utc: 1 },    // 21 mars, heure d'hiver
  { id: 'ete', label: 'Été', icon: 'sun', day: 172, utc: 2 },                 // 21 juin, heure d'été
  { id: 'automne', label: 'Automne', icon: 'leaf', day: 266, utc: 2 },         // 23 septembre
  { id: 'hiver', label: 'Hiver', icon: 'snowflake', day: 355, utc: 1 },        // 21 décembre
];
export const MOMENTS = [
  { id: 'aube', label: 'Aube', icon: 'sunrise' },
  { id: 'jour', label: 'Jour', icon: 'sun-high' },
  { id: 'crepuscule', label: 'Crépuscule', icon: 'sunset' },
  { id: 'nuit', label: 'Nuit', icon: 'moon' },
];

// Hauteur et azimut (depuis le nord, sens horaire) du soleil, en radians.
export function sunAt(dayOfYear, utcHours) {
  const decl = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 + dayOfYear) / 365);
  const H = (utcHours + LON / 15 - 12) * 15 * Math.PI / 180;
  const el = Math.asin(Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(LAT) - Math.tan(decl) * Math.cos(LAT)) + Math.PI;
  return { el, az };
}
const deg = r => r * 180 / Math.PI;
// Heure locale (décimale) d'un moment pour une saison : aube = lever + 25 min, crépuscule = coucher − 15 min.
export function hourOf(season, moment) {
  if (moment === 'jour') return 14;
  if (moment === 'nuit') return 23;
  const s = SEASONS.find(x => x.id === season);
  let rise = 6, set = 18;
  for (let h = 3; h < 12; h += 1 / 60) if (deg(sunAt(s.day, h - s.utc).el) > 0) { rise = h; break; }
  for (let h = 23; h > 12; h -= 1 / 60) if (deg(sunAt(s.day, h - s.utc).el) > 0) { set = h; break; }
  return moment === 'aube' ? rise + .42 : set - .25;
}
export function momentOf(elDeg, hour) {
  if (elDeg < -7) return 'nuit';
  if (elDeg < 7) return hour < 13 ? 'aube' : 'crepuscule';
  return 'jour';
}
// Bruxelles maintenant : saison météorologique, jour de l'année, heure locale et UTC.
export function brusselsNow(date = new Date(), loc = 'fr-BE') {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(date).map(p => [p.type, p.value]));
  const month = +parts.month, hour = +parts.hour + +parts.minute / 60;
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const day = Math.floor((date.getTime() - start) / 864e5);
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60;
  const season = month >= 3 && month <= 5 ? 'printemps' : month >= 6 && month <= 8 ? 'ete' : month >= 9 && month <= 11 ? 'automne' : 'hiver';
  return { season, day, hour, utcHours, label: new Intl.DateTimeFormat(loc, { timeZone: 'Europe/Brussels', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(date) };
}

const C = c => new THREE.Color(c);
const SKY = {   // [haut, horizon]
  night: [C(0x04070e), C(0x152036)], twilight: [C(0x1b2850), C(0xc98a76)],
  gold: [C(0x5f86bd), C(0xf2c49a)], day: [C(0x6fa3d6), C(0xdde6ee)],
};
const TINT = {  // teinte de saison appliquée au ciel de jour et au soleil
  printemps: { top: C(0x78acd9), hor: C(0xe2ebef), sun: C(0xfff3e0) },
  ete: { top: C(0x5f9be0), hor: C(0xdbe7f2), sun: C(0xfff2d6) },
  automne: { top: C(0x7a9fc4), hor: C(0xe8dfd2), sun: C(0xffe3bd) },
  hiver: { top: C(0x9db2c6), hor: C(0xd8dee3), sun: C(0xf2f4ff) },
};
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildAmbiance({ scene, renderer, sun, hemi, fill, shellMats, atrium, decor, nature }) {
  // Ciel en dégradé (dôme) et étoiles.
  const skyU = { uTop: { value: C(0x6fa3d6) }, uHor: { value: C(0xdde6ee) }, uBot: { value: C(0xb9bdbd) } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 uTop,uHor,uBot; varying vec3 vP; void main(){ float h=vP.y; vec3 c=h>0.0?mix(uHor,uTop,pow(smoothstep(0.0,0.55,h),0.8)):mix(uHor,uBot,smoothstep(0.0,0.08,-h)); gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}',
  }));
  // Le ciel suit la caméra : il reste toujours en deçà du plan lointain (600).
  const sky = new THREE.Group(); scene.add(sky);
  dome.renderOrder = -10; dome.frustumCulled = false; sky.add(dome);
  dome.onBeforeRender = (r, sc, cam) => { sky.position.copy(cam.position); sky.updateMatrixWorld(); };
  scene.background = null;
  const starGeo = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 900; i++) { const a = Math.random() * Math.PI * 2, y = .08 + Math.random() * .92, r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 460, y * 460, Math.sin(a) * r * 460); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  stars.frustumCulled = false; stars.renderOrder = -9; sky.add(stars);

  const cur = { el: .6, az: Math.PI, night: 0, ready: false };   // valeurs courantes, lissées
  const goal = { el: .6, az: Math.PI };
  let season = 'hiver';
  const tmp = { top: C(0), hor: C(0), sun: C(0) };

  function set({ day, utcHours, season: s }) {
    const p = sunAt(day, utcHours);
    goal.el = p.el; goal.az = p.az;
    if (s !== season || !cur.ready) { season = s; nature?.setSeason(s); decor.setSeason?.(s); atrium.setSeason?.(s); }
    if (!cur.ready) { cur.el = goal.el; cur.az = goal.az; cur.ready = true; }
  }

  function apply() {
    const el = deg(cur.el), tint = TINT[season];
    // ciel : nuit → crépuscule → heure dorée → jour
    const kTw = smooth(-14, -4, el), kGold = smooth(-3, 2.5, el), kDay = smooth(5, 22, el);
    tmp.top.copy(SKY.night[0]).lerp(SKY.twilight[0], kTw).lerp(SKY.gold[0], kGold).lerp(tint.top, kDay);
    tmp.hor.copy(SKY.night[1]).lerp(SKY.twilight[1], kTw).lerp(SKY.gold[1], kGold).lerp(tint.hor, kDay);
    skyU.uTop.value.copy(tmp.top); skyU.uHor.value.copy(tmp.hor);
    skyU.uBot.value.copy(tmp.hor).multiplyScalar(.75);
    scene.fog.color.copy(tmp.hor);
    const night = 1 - smooth(-9, 1, el);
    cur.night = night;
    scene.fog.near = 120 - 30 * night; scene.fog.far = 340 - 60 * night;
    stars.material.opacity = smooth(-6, -14, el) * .9;
    // soleil : direction réelle, couleur de plus en plus chaude près de l'horizon
    // la scène est tournée : sa direction −z pointe au cap NORTH_DEG (façade de la rue de la Loi)
    const azS = cur.az - NORTH_DEG * Math.PI / 180;
    const dir = new THREE.Vector3(Math.sin(azS) * Math.cos(cur.el), Math.sin(cur.el), -Math.cos(azS) * Math.cos(cur.el));
    const lit = Math.max(.12, dir.y);   // sous l'horizon : lumière de lune, venue d'en haut
    sun.position.copy(sun.target.position).add(dir.clone().setY(lit).normalize().multiplyScalar(130));
    const kSun = smooth(-1, 14, el);
    sun.color.set(0xff8a4a).lerp(tint.sun, smooth(2, 28, el));
    sun.intensity = 2.9 * kSun + .18 * night;
    if (night > .5) sun.color.set(0x9db4e6);
    hemi.intensity = .18 + 1.35 * smooth(-6, 16, el);
    hemi.color.copy(tmp.top).lerp(C(0xffffff), .45);
    hemi.groundColor.set(0x8a8170).lerp(C(0x15151c), night);
    fill.intensity = 30 + 270 * smooth(0, 18, el);
    fill.color.copy(tmp.hor).lerp(C(0x9ec8e0), kDay);
    // la lanterne s'allume franchement la nuit (la page applique ces valeurs, modulées par la construction) ;
    // les reflets du ciel s'éteignent
    cur.led = 1 + .45 * night; cur.inner = 340 + 140 * night;
    shellMats.forEach(m => { m.envMapIntensity = 1.05 * (1 - .8 * night); });
    renderer.toneMappingExposure = 1 - .08 * night;
    decor.setNight?.(night);
    atrium.setNight?.(night);
    nature?.setNight(night);
  }

  function update(dt) {
    const k = 1 - Math.exp(-dt * 2.2);
    cur.el += (goal.el - cur.el) * k;
    let da = goal.az - cur.az; da = Math.atan2(Math.sin(da), Math.cos(da));
    cur.az += da * k;
    apply();
    const moving = Math.abs(goal.el - cur.el) > 1e-4 || Math.abs(Math.atan2(Math.sin(goal.az - cur.az), Math.cos(goal.az - cur.az))) > 1e-4;
    return { bloom: .5 * cur.night, night: cur.night, led: cur.led, inner: cur.inner, moving };
  }
  return { set, update, get season() { return season; }, get night() { return cur.night; } };
}
