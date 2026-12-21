// Langue de la visite (français / anglais). Les textes du code sont en français et servent
// de clés : `t('Passer')` renvoie la traduction anglaise si la visite est en anglais.
// Choix : ?lang=en|fr, sinon le dernier choix (localStorage, préférence locale), sinon la
// langue du navigateur (français si elle commence par « fr », anglais sinon).
const KEY = 'europa-3d-lang';

function initial() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'fr' || q === 'en') return q;
  try { const s = localStorage.getItem(KEY); if (s === 'fr' || s === 'en') return s; } catch { /* sans stockage */ }
  return (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en';
}
let lang = initial();
const listeners = new Set();
export const getLang = () => lang;
export const locale = () => (lang === 'fr' ? 'fr-BE' : 'en-GB');
export function setLang(l) {
  if (l === lang || (l !== 'fr' && l !== 'en')) return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* sans stockage */ }
  document.documentElement.lang = l;
  listeners.forEach(f => f(l));
}
export const onLang = f => listeners.add(f);
export const t = fr => (lang === 'en' ? EN[fr] ?? fr : fr);
// Nombre décimal à la mode de la langue (virgule en français, point en anglais).
export const num = (x, d) => { const s = x.toFixed(d); return lang === 'fr' ? s.replace('.', ',') : s; };

// Textes de la page marqués data-i18n (texte) et data-i18n-aria (aria-label).
export function translatePage(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach(e => { e.setAttribute('aria-label', t(e.dataset.i18nAria)); });
  document.title = t('Europa — la lanterne');
}

const EN = {
  'Europa — la lanterne': 'Europa — the lantern',
  'Bruxelles · Conseil de l’UE': 'Brussels · Council of the EU',
  'La lanterne d’Europa': 'The Europa lantern',
  'Préparation de la maquette…': 'Preparing the model…',
  'Langue': 'Language',
  'Construction': 'Construction',
  'Passer': 'Skip',
  'Cliquez sur un étage ou sur un repère pour explorer': 'Click a floor or a marker to explore',
  'Étages': 'Floors',
  'Étages de la lanterne': 'Floors of the lantern',
  'Vue d’ensemble': 'Overview',
  'Revoir la construction': 'Replay the construction',
  'Plein écran': 'Full screen',
  'Quitter le plein écran': 'Exit full screen',
  'Fermer': 'Close',
  'Étage en dessous': 'Floor below',
  'Étage au-dessus': 'Floor above',
  'Refermer la lanterne': 'Close the lantern',
  '↑ ↓ pour changer d’étage · Échap pour refermer': '↑ ↓ to change floor · Esc to close',
  'Exploration · niveau sélectionné': 'Exploration · selected level',
  'Altitude': 'Height',
  'Surface approx.': 'Approx. area',
  // construction
  'Le tracé au sol': 'Setting out on the ground',
  'La structure d’acier': 'The steel structure',
  'Les plateaux et les salles': 'Floors and rooms',
  'Le vitrage sérigraphié': 'The screen-printed glazing',
  'La lumière intérieure': 'The inner light',
  'L’atrium et sa résille': 'The atrium and its lattice',
  'Parquet, tapis rouge et drapeaux': 'Parquet, red carpet and flags',
  // ambiance
  'Ambiance': 'Ambience',
  'Maintenant à Bruxelles': 'Now in Brussels',
  'En direct': 'Live',
  'Saison': 'Season',
  'Moment': 'Time of day',
  'Heure': 'Time',
  'Heure à Bruxelles': 'Time in Brussels',
  'Printemps': 'Spring', 'Été': 'Summer', 'Automne': 'Autumn', 'Hiver': 'Winter',
  'Aube': 'Dawn', 'Jour': 'Day', 'Crépuscule': 'Dusk', 'Nuit': 'Night',
  // échecs du chargement
  'Le chargement a échoué. Vérifiez la connexion puis rechargez la page.': 'Loading failed. Check your connection, then reload the page.',
  'Le chargement prend trop de temps. Vérifiez la connexion puis rechargez la page.': 'Loading is taking too long. Check your connection, then reload the page.',
  'Votre navigateur ne peut pas afficher la 3D (WebGL indisponible).': 'Your browser cannot display 3D (WebGL unavailable).',
};

// Étages : [titre, description, mention], dans l'ordre de floorDetails (lantern.js).
export const FLOORS_EN = [
  ['Base and reception', 'Lowest level of the lantern, a transition between the building and the central atrium.', 'Level 0 · ground floor'],
  ['Workspaces', 'Peripheral floor shown schematically, with partitioned spaces around the central void.', 'Level 1 · offices'],
  ['Meeting rooms', 'A meeting and circulation level, arranged around the inner volume of the lantern.', 'Level 2 · meetings'],
  ['Office floor', 'Workspace in the lower part of the lantern, where the volume starts to flare out.', 'Level 3 · offices'],
  ['Conference spaces', 'The volume gradually widens. The floors gain area and open up towards the atrium.', 'Level 4 · conference'],
  ['Circular meeting room', 'The heart of the lantern, at its widest. A room inspired by the European Council room: ring-shaped table, multicoloured carpet, desks around the edge and a white lattice ceiling. An interpretation.', 'Level 5 · Council room (interpretation)'],
  ['Central floor', 'A level in the widest part of the lantern, with a strong visual link to the glass envelope.', 'Level 6 · shared spaces'],
  ['Workspaces', 'The profile begins to narrow above the heart of the lantern.', 'Level 7 · offices'],
  ['Meetings and delegations', 'Upper floor, in the top part of the elliptical volume.', 'Level 8 · meetings'],
  ['Upper part', 'The volume tapers towards the top, leaving the structure more visible.', 'Level 9 · technical spaces / offices'],
  ['Crown', 'Last schematic floor, against the top of the envelope.', 'Level 10 · top'],
];
