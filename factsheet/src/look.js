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
