/* Projets dataviz : des dataviz sans factsheet, ouvertes dans l'éditeur de dataviz (option `solo` d'`openVizEditor`).
   Un projet = { id, schemaVersion, name, at, active, palette, items: [{ id, name, width, viz }] } : plusieurs dataviz nommées, chacune
   avec sa largeur. `palette` = { theme, colors, colorNames, cmyk } : les couleurs du projet, enregistrées avec lui (copiées du document
   actif à la création, ou à la première ouverture d'un projet d'avant) ; « Couleurs du document » de l'éditeur les modifie, jamais la
   factsheet ouverte. Police, densité et réglages du texte : ceux du document actif.
   Enregistrement : chaque modification écrit le projet dans IndexedDB (magasin `vizprojects` de `factsheet-creator`, wsstore.js),
   anti-rebond `SAVE_DELAY`, et tout de suite quand la page se ferme. Sans IndexedDB : `localStorage` `factsheet-creator-dataviz-projects-v1`.
   Les projets sont dans l'export des réglages (`vizProjectsExport`, menus.js).
   Ancienne dataviz seule (`localStorage` `factsheet-creator-dataviz-v1` = { schemaVersion, savedAt, width, viz }) : devenue le premier
   projet au premier passage (drapeau `factsheet-creator-dataviz-migrated`), la clé reste en place. */
import { newViz, VIZ_TYPES } from './viz/index.js';
import { migrateViz, uid } from './state.js';
import { openVizEditor } from './vizeditor.js';
import { pickVizType } from './viztypepicker.js';
import { colWidth, densityGaps, textSetOf, TYPE, baseType, cssVars, applyVars, paletteOf, textSetFor } from './tokens.js';
import { renderVizFull } from './viz/index.js';
import { renderCtx } from './renderctx.js';
import { buildPalette } from './palette.js';
import { lookOf } from './look.js';
import { VIZ } from './tokens.js';
import { paletteOptions } from './editor.js';
import { richSelect } from './colorselect.js';
import { stripMk } from './viz/util.js';
import { confirmBox } from './dialogs.js';
import { h, ico } from './render.js';
import * as store from './wsstore.js';
import { t } from './i18n.js';

export const SOLO_KEY = 'factsheet-creator-dataviz-v1';
const MIGRATED_KEY = 'factsheet-creator-dataviz-migrated';
const LS_KEY = 'factsheet-creator-dataviz-projects-v1';
const SCHEMA = 1;
const SAVE_DELAY = 300;

/* ---------- Lecture et migration ---------- */
function migrateItem(it, i) {
  if (!it || typeof it !== 'object' || !it.viz || !VIZ_TYPES[it.viz.kind]) return null;
  return {
    id: typeof it.id === 'string' && it.id ? it.id : uid('v'),
    name: String(it.name || '').trim() || `Dataviz ${i + 1}`,
    width: +it.width > 0 ? +it.width : null,
    viz: migrateViz(it.viz),
  };
}
/** Projet lu (base, fichier d'export), migré ; null s'il est illisible */
export function migrateProject(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.items)) return null;
  const items = p.items.map(migrateItem).filter(Boolean);
  if (!items.length) return null;
  return {
    id: typeof p.id === 'string' && p.id ? p.id : uid('p'),
    schemaVersion: SCHEMA,
    name: String(p.name || '').trim() || newProjectName(),
    at: +p.at || Date.now(),
    active: items.some((x) => x.id === p.active) ? p.active : items[0].id,
    palette: p.palette && typeof p.palette === 'object' ? palOf(p.palette) : null,
    /* réglages du texte du projet (même format que `doc.textSet`) ; absent = ceux du document actif (projet d'avant l'accueil) */
    ...(p.textSet && typeof p.textSet === 'object' ? { textSet: textSetOf(p.textSet) } : {}),
    bg: typeof p.bg === 'string' && /^[a-z][\w-]*$/.test(p.bg) ? p.bg : 'none', // fond des dataviz du projet (clé de couleur, `none` = blanc)
    look: lookOf(p.look), // couleurs de texte, contours et arrondis du projet (look.js)
    items,
  };
}
/** Ancienne dataviz seule ({ viz, width }), migrée, ou null */
export function readSolo() {
  try {
    const j = JSON.parse(localStorage.getItem(SOLO_KEY) || 'null');
    if (!j || typeof j !== 'object' || !j.viz || !VIZ_TYPES[j.viz.kind]) return null;
    return { viz: migrateViz(j.viz), width: +j.width > 0 ? +j.width : null };
  } catch (e) {
    return null;
  }
}
const lsRead = () => {
  try {
    const a = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
    return Array.isArray(a) ? a : [];
  } catch (e) {
    return [];
  }
};
const lsWrite = (list) => {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(list));
  } catch (e) {
    /* stockage plein : le projet reste ouvert, l'export reste possible */
  }
};
let idbOk = true;
async function rawAll() {
  if (idbOk)
    try {
      return await store.readVizProjects();
    } catch (e) {
      idbOk = false;
    }
  return lsRead().sort((a, b) => (b.at || 0) - (a.at || 0));
}
async function rawPut(p) {
  if (idbOk)
    try {
      return await store.putVizProject(JSON.parse(JSON.stringify(p)));
    } catch (e) {
      idbOk = false;
    }
  lsWrite([p, ...lsRead().filter((x) => x.id !== p.id)]);
}
async function rawDelete(id) {
  if (idbOk)
    try {
      return await store.deleteVizProject(id);
    } catch (e) {
      idbOk = false;
    }
  lsWrite(lsRead().filter((x) => x.id !== id));
}
/** Tous les projets, du plus récent au plus ancien (migrés) ; l'ancienne dataviz seule devient un projet au premier appel */
export async function listVizProjects() {
  let all = await rawAll();
  /* copie de secours laissée par un rechargement avant la fin de l'écriture */
  try {
    const pend = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
    if (pend && pend.id && Array.isArray(pend.items)) {
      const db = all.find((x) => x.id === pend.id);
      if (!db || (+pend.at || 0) >= (+db.at || 0)) {
        await rawPut(pend);
        all = [pend, ...all.filter((x) => x.id !== pend.id)];
      }
    }
    localStorage.removeItem(PENDING_KEY);
  } catch (e) {}
  let flag = null;
  try {
    flag = localStorage.getItem(MIGRATED_KEY);
  } catch (e) {}
  if (!flag) {
    const solo = readSolo();
    if (solo) {
      const p = makeProject([{ id: uid('v'), name: 'Dataviz 1', width: solo.width, viz: solo.viz }]);
      await rawPut(p);
      all = [p, ...all];
    }
    try {
      localStorage.setItem(MIGRATED_KEY, '1');
    } catch (e) {}
  }
  return all.map(migrateProject).filter(Boolean);
}
/** Export des réglages : les projets tels qu'enregistrés */
export async function vizProjectsExport() {
  return { schemaVersion: SCHEMA, projects: await listVizProjects() };
}
export async function deleteVizProject(id) {
  await rawDelete(id);
}

/* ---------- Couleurs du projet ---------- */
const PAL_KEYS = ['theme', 'colors', 'colorNames', 'cmyk'];
/** copie des réglages de couleur d'un document (ou d'une palette enregistrée) */
export const palOf = (d) => ({
  colors: {},
  ...JSON.parse(JSON.stringify(Object.fromEntries(PAL_KEYS.filter((k) => d && d[k] !== undefined).map((k) => [k, d[k]])))),
});
/** document de rendu du projet : celui du document actif (police, densité, texte) avec les couleurs du projet ; ni sections ni
    header partagés, pour qu'aucune opération sur les couleurs (`remapColors`) ne touche la factsheet ouverte */
const projectDoc = (real, p) => ({
  ...real,
  sections: [],
  header: { ...(real.header || {}) },
  colors: {},
  ...palOf(p.palette),
  textSet: p.textSet !== undefined ? p.textSet : real.textSet, // styles de texte du projet (accueil du projet)
  look: p.look || null, // apparence du projet (rc.look)
});

/* ---------- Création ---------- */
export function newProjectName(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '_dataviz';
}
function makeProject(items, palette = null, textSet = null) {
  return {
    id: uid('p'),
    schemaVersion: SCHEMA,
    name: newProjectName(),
    at: Date.now(),
    active: items[0].id,
    palette,
    textSet: textSetOf(textSet), // copiés du document actif à la création, puis propres au projet
    bg: 'none',
    look: lookOf(null),
    items,
  };
}
const defaultWidth = (ctx) => colWidth('1-1', 0, densityGaps(ctx.getDoc().density).columns);
const newItem = (n, width, kind = 'bars') => ({ id: uid('v'), name: `Dataviz ${n}`, width, viz: newViz(kind) });

/* ---------- Nom de fichier ---------- */
const stamp = () => {
  const d = new Date(),
    p = (n) => String(n).padStart(2, '0');
  return String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes());
};
const clean = (s) =>
  stripMk(String(s || ''))
    .replace(/^#+\s*/, '')
    .replace(/[\\/:*?"<>|\n]+/g, '_')
    .replace(/\s+/g, '-')
    .trim()
    .slice(0, 60);
/** Nom de fichier : nom de la dataviz (sinon son titre, sinon « dataviz ») + type + AAMMJJ_HHMM ; l'export passe `_dataviz-<type>` */
const itemStem =
  (it) =>
  (suffix = '') =>
    (clean(it.name) || clean(it.viz.head && it.viz.head.title) || 'dataviz') + String(suffix).replace(/^_dataviz/, '') + '_' + stamp();

/* ---------- Session ouverte ---------- */
let session = null; // { ctx, p, ed, timer, switching }
function flush() {
  if (!session) return;
  clearTimeout(session.timer);
  session.timer = 0;
  session.p.at = Date.now();
  session.dirty = false;
  return rawPut(session.p).then(() => {
    try {
      localStorage.removeItem(PENDING_KEY);
    } catch (e) {}
  });
}
const touch = (now = false) => {
  if (!session) return;
  session.dirty = true;
  if (now) return flush(); // couleurs : enregistrées tout de suite
  clearTimeout(session.timer);
  session.timer = setTimeout(flush, SAVE_DELAY);
};
/* Fermeture ou rechargement de la page : une écriture IndexedDB n'a pas le temps de finir, donc copie de secours synchrone dans le
   localStorage ; `listVizProjects` la reprend si elle est plus récente que la base (puis l'efface). */
const PENDING_KEY = 'factsheet-creator-dataviz-pending';
const stash = () => {
  if (!session || !session.dirty) return;
  try {
    session.p.at = Date.now();
    localStorage.setItem(PENDING_KEY, JSON.stringify(session.p));
  } catch (e) {}
};
window.addEventListener('pagehide', stash);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && stash());

/** Ouvre un projet (`id`), ou un nouveau projet (sans `id`) ; `item` = dataviz à afficher (sinon la dernière ouverte) */
export async function openVizProject(ctx, id = null, { item } = {}) {
  if (document.querySelector('.ve')) return;
  let p = null;
  if (id) p = (await listVizProjects()).find((x) => x.id === id) || null;
  let fresh = false;
  if (!p) {
    /* nouveau projet : on choisit d'abord le type de la 1re dataviz (Annuler = pas de projet) */
    const kind = await pickVizType({ doc: ctx.getDoc() });
    if (!kind || document.querySelector('.ve')) return;
    p = makeProject([newItem(1, defaultWidth(ctx), kind)], palOf(ctx.getDoc()), ctx.getDoc().textSet);
    await rawPut(p);
    fresh = true;
  }
  if (!p.palette) p.palette = palOf(ctx.getDoc()); // projet d'avant les couleurs enregistrées : il garde celles d'aujourd'hui
  /* contexte de l'éditeur : le document du projet ; une modification des couleurs est enregistrée dans le projet */
  const pdoc = projectDoc(ctx.getDoc(), p);
  const savePal = () => {
    p.palette = palOf(pdoc);
    touch(true);
  };
  const vctx = { ...ctx, getDoc: () => pdoc, changed: savePal, restructure: savePal };
  session = { ctx, vctx, p, ed: null, timer: 0, switching: false };
  openItem(item || p.active, fresh ? 'data' : null);
}
/** Reprend le projet le plus récent (nouveau projet s'il n'y en a pas) */
export async function openLastVizProject(ctx) {
  const all = await listVizProjects();
  return openVizProject(ctx, all[0] ? all[0].id : null);
}

function openItem(itemId, startTab = null) {
  const { ctx, vctx, p } = session;
  const it = p.items.find((x) => x.id === itemId) || p.items[0];
  p.active = it.id;
  if (!it.width) it.width = defaultWidth(ctx);
  const col = { type: 'viz', viz: it.viz };
  touch();
  session.ed = openVizEditor({
    col,
    bg: p.bg || 'none',
    width: it.width,
    ctx: vctx,
    fileStem: (x) => itemStem(it)(x),
    startTab,
    solo: {
      save: (viz, w) => {
        it.viz = viz;
        it.width = w;
        touch();
      },
      side: () => sidebar(it),
      onClose: () => {
        if (session && session.switching) return;
        flush();
        session = null;
        if (ctx.workspace && ctx.workspace.empty() && ctx.home) ctx.home.show(); // aucun document ouvert : retour à l'accueil
      },
    },
  });
}
/** passe à une autre dataviz du projet : l'éditeur se referme (tout est déjà enregistré) et se rouvre sur elle */
function switchTo(itemId, startTab = null) {
  if (!session || !session.ed) return;
  session.switching = true;
  session.ed.close(true);
  session.switching = false;
  openItem(itemId, startTab);
}

/* ---------- Colonne de gauche : nom du projet et ses dataviz ---------- */
function sidebar(cur) {
  const { p } = session;
  const nameIn = h('input', {
    type: 'text',
    class: 'vp-name',
    value: p.name,
    'aria-label': t('Nom du projet'),
    title: t('Nom du projet'),
    oninput: (e) => {
      p.name = e.target.value;
      touch();
    },
  });
  const typeIco = (it) => ico((VIZ_TYPES[it.viz.kind] && VIZ_TYPES[it.viz.kind].icon) || 'chart-bar');
  const row = (it) => {
    if (it !== cur)
      return h(
        'li',
        {},
        h(
          'button',
          { type: 'button', class: 'vp-item', title: t('Ouvrir cette dataviz'), onclick: () => switchTo(it.id) },
          typeIco(it),
          h('span', { class: 'no-i18n', textContent: it.name }),
        ),
      );
    return h(
      'li',
      { class: 'on' },
      h(
        'div',
        { class: 'vp-item vp-cur' },
        typeIco(it),
        h('input', {
          type: 'text',
          value: it.name,
          'aria-label': t('Nom de la dataviz'),
          title: t('Nom de la dataviz (nom du fichier exporté)'),
          oninput: (e) => {
            it.name = e.target.value;
            touch();
          },
          onchange: (e) => {
            if (!e.target.value.trim()) {
              it.name = `Dataviz ${p.items.indexOf(it) + 1}`;
              e.target.value = it.name;
              touch();
            }
          },
        }),
      ),
      h(
        'div',
        { class: 'vp-acts' },
        h(
          'button',
          {
            type: 'button',
            class: 'mini',
            title: t('Dupliquer la dataviz'),
            'aria-label': t('Dupliquer la dataviz'),
            onclick: () => {
              const copy = { ...JSON.parse(JSON.stringify(it)), id: uid('v'), name: `${it.name} (${t('copie')})` };
              p.items.splice(p.items.indexOf(it) + 1, 0, copy);
              touch();
              switchTo(copy.id);
            },
          },
          ico('copy'),
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'mini danger',
            title: t('Supprimer la dataviz'),
            'aria-label': t('Supprimer la dataviz'),
            disabled: p.items.length < 2,
            onclick: async () => {
              if (p.items.length < 2) return;
              if (!(await confirmBox(t('Supprimer la dataviz « {} » ?').replace('{}', it.name), { ok: t('Supprimer'), danger: true })))
                return;
              const i = p.items.indexOf(it);
              p.items.splice(i, 1);
              touch();
              switchTo(p.items[Math.max(0, i - 1)].id);
            },
          },
          ico('trash'),
        ),
      ),
    );
  };
  return h(
    'div',
    { class: 'vp-side' },
    h('div', { class: 'vp-head' }, h('span', { class: 'hint', textContent: t('Projet dataviz') }), nameIn),
    h(
      'button',
      { type: 'button', class: 'pp-btn vp-home-btn', onclick: () => openHome(cur) },
      ico('home'),
      h('span', { textContent: t('Accueil du projet') }),
    ),
    h('ul', { class: 'vp-list', 'aria-label': t('Dataviz du projet') }, ...p.items.map(row)),
    h(
      'button',
      {
        type: 'button',
        class: 'pp-btn',
        onclick: async () => {
          const kind = await pickVizType({ doc: session.vctx.getDoc(), current: cur.viz.kind }); // couleurs du projet
          if (!kind || !session) return;
          const it = newItem(p.items.length + 1, cur.width, kind);
          p.items.push(it);
          touch();
          switchTo(it.id, 'data');
        },
      },
      ico('plus'),
      h('span', { textContent: t('Nouvelle dataviz') }),
    ),
  );
}

/* ---------- Accueil du projet : ses dataviz, ses couleurs, ses styles de texte, son fond ----------
   Panneau posé sur l'éditeur (pas une fenêtre modale : les éditeurs de couleur de la palette s'ouvrent par-dessus).
   Tout est enregistré dans le projet à chaque changement ; en refermant l'accueil, la dataviz se rouvre avec les nouveaux réglages. */
const HOME_STYLES = [
  ['section', 'Titre de section'],
  ['subsection', 'Sous-section'],
  ['body', 'Texte'],
  ['small', 'Texte petit'],
  ['caption', 'Légende (axes, libellés)'],
  ['source', 'Source'],
  ['figure', 'Chiffre clé'],
];
function openHome(cur) {
  if (!session || document.querySelector('.vp-home')) return;
  const { p, vctx } = session,
    pdoc = vctx.getDoc(),
    body = document.querySelector('.ve-body'),
    veRoot = document.querySelector('.ve');
  if (!body) return;
  const refreshVars = () => applyVars(veRoot, cssVars(pdoc.theme, pdoc.colors, pdoc.density, textSetFor(pdoc.textSet, 'viz')));
  let timer = 0;
  const changed = () => {
    refreshVars();
    p.palette = palOf(pdoc);
    p.textSet = pdoc.textSet;
    touch();
    clearTimeout(timer);
    timer = setTimeout(drawThumbs, 150);
  };
  /* dataviz du projet en vignettes : un clic l'ouvre */
  const grid = h('div', { class: 'vp-thumbs' });
  function drawThumbs() {
    const env = { locale: pdoc.locale || 'en-GB', pal: paletteOf(pdoc.theme, pdoc.colors), rc: renderCtx(pdoc).forType('viz') };
    grid.replaceChildren(
      ...p.items.map((it) => {
        const box = h('div', { class: 'vp-thumb-view' });
        try {
          const r = renderVizFull(it.viz, it.width, env),
            k = Math.min(1, 220 / (it.width + 24));
          if (r && r.node)
            box.append(
              h(
                'div',
                {
                  class: 'page viz-sheet vp-thumb-sheet',
                  style: {
                    width: it.width + 24 + 'px',
                    transform: `scale(${k})`,
                    background: p.bg && p.bg !== 'none' ? `var(--c-${p.bg})` : '#fff',
                  },
                },
                h('div', { class: 'col col-viz', style: { width: it.width + 'px' } }, r.node),
              ),
            );
        } catch (e) {
          /* vignette absente : le nom suffit */
        }
        return h(
          'button',
          {
            type: 'button',
            class: 'vp-thumb' + (it === cur ? ' on' : ''),
            'data-id': it.id,
            title: t('Ouvrir cette dataviz'),
            onclick: () => {
              close(false);
              switchTo(it.id);
            },
          },
          box,
          h('span', { class: 'no-i18n', textContent: it.name }),
        );
      }),
    );
  }
  /* couleurs : la palette du projet, modifiable sur place */
  const palBox = h('div', { class: 'vp-pal' });
  const palCtx = { getDoc: () => pdoc, changed, restructure: changed };
  const drawPal = () => palBox.replaceChildren(buildPalette(palCtx, drawPal));
  drawPal();
  /* styles de texte : corps (pt) et interlignage (px) par style, et taille de tous les textes */
  const ts = () => textSetOf(pdoc.textSet);
  const setTs = (fn) => {
    const d = JSON.parse(JSON.stringify(ts()));
    fn(d);
    pdoc.textSet = textSetOf(d);
    changed();
  };
  const numIn = (value, ph, onSet, attrs = {}) =>
    h('input', {
      type: 'number',
      class: 'pp-num vp-num',
      value: value ?? '',
      placeholder: String(ph),
      ...attrs,
      onchange: (e) => onSet(e.target.value === '' ? null : +e.target.value),
    });
  const scaleRow = h(
    'label',
    { class: 'vp-strow' },
    h('span', { textContent: t('Taille de tous les textes (%)') }),
    numIn(Math.round((ts().scale || 1) * 100), 100, (v) => setTs((d) => (d.scale = v ? v / 100 : 1)), { min: 50, max: 150, step: 5 }),
  );
  /* apparence (look.js) : couleur des textes par style ou pour tous, contours, arrondis */
  const look = () => lookOf(pdoc.look);
  const setLook = (fn) => {
    const d = JSON.parse(JSON.stringify(look()));
    fn(d);
    pdoc.look = p.look = lookOf(d);
    changed();
  };
  const colorPick = (cur, onPick, autoLabel, aria) =>
    richSelect({
      value: cur || '',
      options: { '': autoLabel, ...paletteOptions(pdoc) },
      lead: (k) => h('i', { class: 'cs-dot' + (k ? '' : ' auto'), style: k ? { background: `var(--c-${k})` } : {} }),
      onChange: onPick,
    });
  const textColor = (k, label) =>
    h(
      'span',
      { class: 'vp-col', title: `${t(label)} · ${t('Couleur')}` },
      colorPick(
        look().text[k],
        (v) =>
          setLook((d) => {
            if (v) d.text[k] = v;
            else delete d.text[k];
          }),
        t(k === 'all' ? 'Couleur du texte' : 'Comme tous les textes'),
      ),
    );
  const LOOK_OF_STYLE = {
    section: 'section',
    subsection: 'subsection',
    body: 'body',
    caption: 'caption',
    source: 'source',
    figure: 'figure',
  };
  const styleRows = HOME_STYLES.map(([k, label]) => {
    const st = ts().styles[k] || {},
      base = baseType(k, null);
    return h(
      'div',
      { class: 'vp-strow', 'data-style': k },
      h('span', { textContent: t(label) }),
      numIn(
        st.size,
        base.size,
        (v) =>
          setTs((d) => {
            const o = (d.styles[k] ||= {});
            if (v) o.size = v;
            else delete o.size;
          }),
        { 'aria-label': `${t(label)} · ${t('Corps (pt)')}`, step: 0.5 },
      ),
      numIn(
        st.lh,
        base.lh,
        (v) =>
          setTs((d) => {
            const o = (d.styles[k] ||= {});
            if (v) o.lh = v;
            else delete o.lh;
          }),
        { 'aria-label': `${t(label)} · ${t('Interlignage (px)')}`, step: 1.5 },
      ),
      LOOK_OF_STYLE[k] ? textColor(LOOK_OF_STYLE[k], label) : h('span'),
    );
  });
  const allRow = h(
    'div',
    { class: 'vp-strow', 'data-style': 'all' },
    h('span', { textContent: t('Tous les textes') }),
    h('span'),
    h('span'),
    textColor('all', 'Tous les textes'),
  );
  const numRow = h(
    'div',
    { class: 'vp-strow', 'data-style': 'captionNum' },
    h('span', { textContent: t('Valeurs (chiffres des graphiques)') }),
    h('span'),
    h('span'),
    textColor('captionNum', 'Valeurs (chiffres des graphiques)'),
  );
  /* contours des formes (barres, segments, cases, nœuds) et arrondis des coins */
  const L0 = look();
  const strokeColor = colorPick(L0.stroke, (v) => setLook((d) => (d.stroke = v)), t('Couleur du texte'));
  const strokeW = richSelect({
    value: L0.lineWidth || '',
    options: { '': t('Selon la dataviz (fin)'), none: t('Aucun'), thin: t('Fin'), medium: t('Moyen'), thick: t('Épais') },
    text: true,
    lead: () => ico('line'),
    onChange: (v) => setLook((d) => (d.lineWidth = v)),
  });
  const radiusIn = numIn(L0.radius, VIZ.barRadius, (v) => setLook((d) => (d.radius = v)), {
    min: 0,
    max: 24,
    step: 1,
    'aria-label': t('Arrondi des coins (px)'),
  });
  /* fond des dataviz du projet (aperçu et export) */
  const bgSel = richSelect({
    value: p.bg || 'none',
    options: { none: t('Aucun (blanc)'), ...paletteOptions(pdoc) },
    text: true,
    lead: (k) => h('i', { class: 'cs-dot', style: { background: k === 'none' ? '#fff' : `var(--c-${k})` } }),
    onChange: (k) => {
      p.bg = k;
      changed();
    },
  });
  const panel = h(
    'div',
    { class: 'vp-home', role: 'region', 'aria-label': t('Accueil du projet') },
    h(
      'div',
      { class: 'vp-home-head' },
      h('h2', { class: 'no-i18n', textContent: p.name }),
      h('span', { class: 'pp-sp' }),
      h(
        'button',
        { type: 'button', class: 'primary', onclick: () => close(true) },
        ico('arrow-back-up'),
        h('span', { textContent: t('Revenir à la dataviz') }),
      ),
    ),
    h('section', {}, h('h3', { textContent: t('Dataviz du projet') }), grid),
    h(
      'div',
      { class: 'vp-home-cols' },
      h('section', {}, h('h3', { textContent: t('Couleurs du projet') }), palBox),
      h(
        'section',
        {},
        h('h3', { textContent: t('Styles de texte') }),
        h('p', { class: 'hint', textContent: t('Vide = style du gabarit. Corps en pt, interlignage en px.') }),
        scaleRow,
        h(
          'div',
          { class: 'vp-strow vp-sthead' },
          h('span'),
          h('span', { textContent: t('Corps (pt)') }),
          h('span', { textContent: t('Interlignage (px)') }),
          h('span', { textContent: t('Couleur') }),
        ),
        allRow,
        ...styleRows,
        numRow,
        h('h3', { textContent: t('Contours et arrondis') }),
        h('p', {
          class: 'hint',
          textContent: t('Par défaut pour toutes les dataviz du projet ; un contour choisi dans une dataviz garde la priorité.'),
        }),
        h('div', { class: 'vp-strow vp-row2', 'data-look': 'stroke' }, h('span', { textContent: t('Couleur des contours') }), strokeColor),
        h('div', { class: 'vp-strow vp-row2', 'data-look': 'width' }, h('span', { textContent: t('Épaisseur des contours') }), strokeW),
        h('label', { class: 'vp-strow vp-row2', 'data-look': 'radius' }, h('span', { textContent: t('Arrondi des coins (px)') }), radiusIn),
        h('h3', { textContent: t('Fond') }),
        h('div', { class: 'vp-bg' }, bgSel),
      ),
    ),
  );
  function close(reopen) {
    clearTimeout(timer);
    panel.remove();
    if (reopen && session) switchTo(cur.id); // la dataviz se redessine avec les réglages du projet
  }
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.querySelector('.ce, .cs-pop, dialog[open]')) return;
    e.preventDefault();
    e.stopPropagation(); // Échap referme l'accueil, pas l'éditeur
    close(true);
  });
  body.append(panel);
  drawThumbs();
  panel.querySelector('button.primary').focus();
}
