// Génère js/city-data.js (bâtiments, rues, arbres, espaces verts du quartier européen) à partir
// d'un extrait OpenStreetMap (© contributeurs OpenStreetMap, licence ODbL).
//   curl -o /tmp/eu.osm "https://api.openstreetmap.org/api/0.6/map?bbox=4.3755,50.8395,4.3880,50.8455"
//   node europa/tools/city-osm.mjs /tmp/eu.osm
// Repère de la scène : lanterne à l'origine, nord de l'atrium = −z (rue de la Loi), est = +x.
// L'emprise OSM de l'Europa (way 235593434) cale le repère : son angle nord-est (façade de
// fenêtres) tombe sur l'angle nord-est de l'atrium et sa façade nord sur l'axe x.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
if (!src) { console.error('usage : node europa/tools/city-osm.mjs extrait.osm'); process.exit(1); }
const xml = fs.readFileSync(src, 'utf8');

// ---- Lecture (sans dépendance) ----
const attr = (s, k) => { const m = (" " + s).match(new RegExp(`\\s${k}="([^"]*)"`)); return m ? m[1] : null; };
const unesc = s => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const tagsOf = body => Object.fromEntries([...body.matchAll(/<tag k="([^"]*)" v="([^"]*)"\/>/g)].map(m => [unesc(m[1]), unesc(m[2])]));
const nodes = new Map(), trees = [];
for (const m of xml.matchAll(/<node ([^>]*?)(\/>|>([\s\S]*?)<\/node>)/g)) {
  const id = attr(m[1], 'id'), lat = +attr(m[1], 'lat'), lon = +attr(m[1], 'lon');
  nodes.set(id, [lat, lon]);
  if (m[3] && tagsOf(m[3]).natural === 'tree') trees.push([lat, lon]);
}
const ways = new Map();
for (const m of xml.matchAll(/<way ([^>]*)>([\s\S]*?)<\/way>/g)) {
  ways.set(attr(m[1], 'id'), { refs: [...m[2].matchAll(/<nd ref="(\d+)"\/>/g)].map(x => x[1]), tags: tagsOf(m[2]) });
}
const rels = [];
for (const m of xml.matchAll(/<relation ([^>]*)>([\s\S]*?)<\/relation>/g)) {
  rels.push({ id: attr(m[1], 'id'), tags: tagsOf(m[2]), outer: [...m[2].matchAll(/<member type="way" ref="(\d+)" role="outer"\/>/g)].map(x => x[1]) });
}

// ---- Repère ----
const EUROPA = '235593434';
const eu = ways.get(EUROPA).refs.map(r => nodes.get(r));
const lat0 = eu.reduce((s, p) => s + p[0], 0) / eu.length, lon0 = eu.reduce((s, p) => s + p[1], 0) / eu.length;
const kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110574;
const local = ([lat, lon]) => [(lon - lon0) * kx, -(lat - lat0) * ky];   // x est, z sud
// façade nord : plus long côté orienté à moins de 30° de l'est ; angle nord-est = son extrémité est
const euL = eu.map(local);
let best = null;
for (let i = 0; i < euL.length - 1; i++) {
  const [a, b] = [euL[i], euL[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
  if (Math.abs(ang) < Math.PI / 6 && (!best || len > best.len)) best = { a, b, len, ang };
}
// Angle nord-est extérieur de l'atrium dans la scène (atrium intérieur : x ≤ 21,5, z ≥ −29,5 ; vitrages à ~1 m).
const NE = [22.5, -30.5];
const rot = -best.ang, c = Math.cos(rot), s = Math.sin(rot);
const toScene = p => { const [x, z] = local(p), dx = x - best.b[0], dz = z - best.b[1]; return [dx * c - dz * s + NE[0], dx * s + dz * c + NE[1]]; };
const NORTH_DEG = +(best.ang * 180 / Math.PI).toFixed(1);   // la direction −z de la scène pointe à ce cap (degrés depuis le nord)

const R = 400;   // rayon gardé autour de l'atrium
const near = pts => pts.some(([x, z]) => Math.hypot(x, z + 6) < R);
const r1 = v => Math.round(v * 10) / 10;
const flat = pts => pts.flatMap(([x, z]) => [r1(x), r1(z)]);

// ---- Bâtiments ----
const HEIGHTS = {   // hauteurs connues absentes d'OSM (m)
  'Charlemagne - Karel de Grote': 45, 'Residence Palace': 30, 'Justus Lipsius': 52,
};
const COLORS = {    // teintes de façade des bâtiments repérables
  'Justus Lipsius': 0xc8ada2, 'Berlaymont': 0xd6dbdd, 'Lex': 0xaab8bf, 'Charlemagne - Karel de Grote': 0xb9c4c9,
  'Residence Palace': 0xd9cdb8, 'The One': 0x9fb0b8, 'Europa': 0xd8d0c2,
};
const SKIP = new Set(['roof', 'bridge', 'carport', 'construction', 'ruins']);
function heightOf(t) {
  const n = t.name || '';
  if (HEIGHTS[n]) return HEIGHTS[n];
  const h = parseFloat(t.height); if (h > 0) return h;
  const l = parseFloat(t['building:levels']); if (l > 0) return l * 3.3 + 2;
  return ['office', 'commercial', 'public', 'government', 'hospital', 'hotel'].includes(t.building) ? 24 : 16;
}
const buildings = [];
function addBuilding(refs, t, id) {
  const pts = refs.map(r => nodes.get(r)).filter(Boolean).map(toScene);
  if (pts.length < 4 || !near(pts) || SKIP.has(t.building)) return;
  if (pts.length && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts.pop();
  buildings.push({ id, n: t.name || '', h: r1(heightOf(t)), mh: r1(parseFloat(t.min_height) || 0), c: COLORS[t.name] ?? null, pts });
}
for (const [id, w] of ways) if (w.tags.building && id !== EUROPA) addBuilding(w.refs, w.tags, 'w' + id);
for (const r of rels) if (r.tags.building) for (const o of r.outer) { const w = ways.get(o); if (w) addBuilding(w.refs, { ...w.tags, ...r.tags }, 'r' + r.id); }

// L'Europa lui-même : ses ailes hors de l'atrium (ouest : x < −27 ; sud : z > 26, derrière la
// partie de la lanterne engagée dans le bloc sud). Découpe par demi-plans (Sutherland-Hodgman).
const clip = (poly, inside, cut) => {
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], ip = inside(p), iq = inside(q);
    if (ip) out.push(p);
    if (ip !== iq) out.push(cut(p, q));
  });
  return out;
};
const atX = x0 => (p, q) => { const t = (x0 - p[0]) / (q[0] - p[0]); return [x0, p[1] + t * (q[1] - p[1])]; };
const atZ = z0 => (p, q) => { const t = (z0 - p[1]) / (q[1] - p[1]); return [p[0] + t * (q[0] - p[0]), z0]; };
const euPoly = ways.get(EUROPA).refs.map(r => nodes.get(r)).map(toScene); euPoly.pop();
const wingW = clip(euPoly, p => p[0] <= -27, atX(-27));
const wingS = clip(clip(euPoly, p => p[0] >= -27, atX(-27)), p => p[1] >= 26, atZ(26));
for (const [k, w] of [['W', wingW], ['S', wingS]]) if (w.length >= 3) buildings.push({ id: 'europa' + k, n: 'Europa', h: 44, mh: 0, c: COLORS.Europa, pts: w });

// ---- Rues (chaussées en surface), espaces verts, arbres ----
const WIDTH = { trunk: 18, primary: 16, secondary: 12, tertiary: 10, residential: 8, unclassified: 7, living_street: 6, pedestrian: 6, trunk_link: 7, service: 4.5 };
const roads = [], greens = [];
for (const [, w] of ways) {
  const t = w.tags;
  if (WIDTH[t.highway] && !t.tunnel && !(+t.layer < 0) && t.area !== 'yes') {
    const pts = w.refs.map(r => nodes.get(r)).filter(Boolean).map(toScene);
    if (pts.length >= 2 && near(pts)) roads.push({ w: WIDTH[t.highway], p: flat(pts) });
  }
  if ((t.leisure === 'park' || t.landuse === 'grass' || t.leisure === 'garden') && w.refs[0] === w.refs.at(-1)) {
    const pts = w.refs.map(r => nodes.get(r)).filter(Boolean).map(toScene); pts.pop();
    if (pts.length >= 3 && near(pts)) greens.push(flat(pts));
  }
}
const treePts = trees.map(toScene).filter(([x, z]) => Math.hypot(x, z + 6) < R);

const out = `// Généré par tools/city-osm.mjs depuis OpenStreetMap (© contributeurs OpenStreetMap, ODbL).
// Ne pas modifier à la main. Coordonnées en mètres dans le repère de la scène (nord de l'atrium = −z).
// buildings : { n: nom, h: hauteur, mh: hauteur du bas, c: teinte ou null, p: [x, z, x, z…] }
export const NORTH_DEG = ${NORTH_DEG};   // cap géographique de la direction −z
export const BUILDINGS = ${JSON.stringify(buildings.map(b => ({ n: b.n, h: b.h, mh: b.mh, c: b.c, p: flat(b.pts) })))};
export const ROADS = ${JSON.stringify(roads)};
export const GREENS = ${JSON.stringify(greens)};
export const TREES = ${JSON.stringify(flat(treePts))};
`;
const dest = fileURLToPath(new URL('../js/city-data.js', import.meta.url));
fs.writeFileSync(dest, out);
console.log(`${buildings.length} bâtiments, ${roads.length} rues, ${greens.length} espaces verts, ${treePts.length} arbres, cap ${NORTH_DEG}° → ${dest} (${(out.length / 1024).toFixed(0)} Ko)`);
