/* Apparence d'un projet dataviz (`project.look`, réglée dans l'accueil du projet, vizsolo.js) ; lue au rendu par `rc.look` (renderctx.js).
   { text: { all, section, subsection, body, caption, captionNum, source, figure } (clés de couleur, vide = couleur du texte),
     stroke (clé de couleur des contours des formes, vide = couleur du texte), lineWidth (contour par défaut : none | thin | medium | thick),
     radius (arrondi des coins en px, null = celui du gabarit) }.
   Un document de factsheet n'a pas de `look` : rien ne change. Un réglage posé sur une dataviz (contour…) garde la priorité. */
export const LOOK_TEXT_KEYS = ['all', 'section', 'subsection', 'body', 'caption', 'captionNum', 'source', 'figure'];
const WIDTHS = ['none', 'thin', 'medium', 'thick'];
const key = (v) => (typeof v === 'string' && /^[a-z][\w-]*$/.test(v) ? v : '');

export function lookOf(l) {
  const o = l && typeof l === 'object' ? l : {},
    text = {};
  for (const k of LOOK_TEXT_KEYS) if (key((o.text || {})[k])) text[k] = o.text[k];
  const r = o.radius === '' || o.radius == null ? null : +o.radius;
  return {
    text,
    stroke: key(o.stroke),
    lineWidth: WIDTHS.includes(o.lineWidth) ? o.lineWidth : '',
    radius: Number.isFinite(r) ? Math.max(0, Math.min(24, r)) : null,
  };
}
const ref = (k) => `var(--c-${k})`;
/** Style de toutes les valeurs chiffrées d'une dataviz (`opts.namesOf.val` : { size pt, bold, italic, underline, color }, réglé
    au clic sur une valeur dans l'aperçu, vizeditor.js) : écrit sur les textes en police des chiffres (`--t-captionNum-family`).
    Passe avant `applyLookText` : une couleur posée ici l'emporte sur celle du projet. */
export function applyValStyle(node, o) {
  const st = ((o && o.namesOf) || {}).val;
  if (!node || !st || !Object.keys(st).length) return node;
  node.querySelectorAll('svg text').forEach((n) => {
    if (!/captionNum/.test(n.getAttribute('style') || '')) return;
    if (+st.size > 0) n.setAttribute('font-size', Math.round(((+st.size * 4) / 3) * 100) / 100); // pt → px
    if (st.bold === true || st.bold === false) n.setAttribute('font-weight', st.bold ? 700 : 400);
    if (st.italic) n.setAttribute('font-style', 'italic');
    if (st.underline) n.setAttribute('text-decoration', 'underline');
    if (st.color) n.setAttribute('fill', ref(st.color));
  });
  return node;
}
/** Style des textes de réglage dessinés dans le graphique (titres d'axes, repères, accolade, centre de l'anneau, titres comparés,
    chiffre à côté : `[data-opt=<clé>]`, posé par `tagOpt`) : `opts.namesOf['opt:<clé>']` (chiffre à côté : `namesOf.side`), réglé au
    clic dans l'aperçu. La taille agrandit ou réduit tous les textes de l'élément dans la même proportion (un centre d'anneau sur
    plusieurs niveaux garde sa hiérarchie) ; le chiffre à côté garde sa taille réglée par « Taille du chiffre ». */
export function applyOptStyle(node, o) {
  const N = (o && o.namesOf) || {};
  if (!node || !Object.keys(N).some((k) => k.startsWith('opt:') || k === 'side')) return node;
  node.querySelectorAll('[data-opt]').forEach((el) => {
    const key = el.getAttribute('data-opt'),
      st = key === 'side' ? N.side : N['opt:' + key];
    if (!st || !Object.keys(st).length) return;
    if (el instanceof SVGElement) {
      const sized = [el, ...el.querySelectorAll('[font-size]')].filter((n) => n.hasAttribute('font-size')),
        top = Math.max(0, ...sized.map((n) => +n.getAttribute('font-size') || 0));
      if (+st.size > 0 && top > 0) {
        const k = (+st.size * 4) / 3 / top; // pt → px, par rapport au plus grand texte
        sized.forEach((n) => n.setAttribute('font-size', Math.round(+n.getAttribute('font-size') * k * 100) / 100));
      }
      const texts = el.tagName === 'text' ? [el] : [...el.querySelectorAll('text')];
      texts.forEach((n) => {
        if (st.italic) n.setAttribute('font-style', 'italic');
        if (st.underline) n.setAttribute('text-decoration', 'underline');
        if (st.color) n.setAttribute('fill', ref(st.color));
      });
      if (st.bold === true || st.bold === false)
        [...texts, ...el.querySelectorAll('tspan')].forEach((n) => n.setAttribute('font-weight', st.bold ? 700 : 400));
      return;
    }
    /* élément HTML (chiffre à côté) : style hérité par ses textes */
    if (st.color) el.style.color = ref(st.color);
    if (st.italic) el.style.fontStyle = 'italic';
    if (st.underline) el.style.textDecoration = 'underline';
    if (st.bold === true || st.bold === false) el.querySelectorAll('*').forEach((n) => (n.style.fontWeight = st.bold ? '700' : '400'));
  });
  return node;
}
/** Couleurs de texte du projet écrites sur le rendu d'une dataviz (attributs réels : lus par l'export PDF, PNG et SVG).
    Un texte qui a déjà sa couleur (style posé dans l'aperçu, encre sur une barre foncée) la garde. */
export function applyLookText(node, look) {
  const T = (look && look.text) || {};
  if (!node || !Object.keys(T).length) return node;
  const pick = (k) => T[k] || T.all || '';
  const svgText = (n) => {
    const st = n.getAttribute('style') || '';
    return /captionNum/.test(st) ? 'captionNum' : /t-figure/.test(st) ? 'figure' : 'caption';
  };
  node.querySelectorAll('svg text').forEach((n) => {
    if (n.hasAttribute('fill')) return;
    const c = pick(svgText(n));
    if (c) n.setAttribute('fill', ref(c));
  });
  const html = (sel, k) =>
    node.querySelectorAll(sel).forEach((n) => {
      const c = pick(k);
      if (c && !n.style.color) n.style.color = ref(c);
    });
  html('.viz-title > .p-h1', 'section');
  html('.viz-title > .p-h2', 'subsection');
  html('.viz-title > .p-bold, .viz-title > .p-body, .vi-text', 'body');
  html('.viz-title > div:not([class])', 'caption');
  html('.viz-title > div[class=""]', 'caption');
  html('.viz-source', 'source');
  return node;
}
