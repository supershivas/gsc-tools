const { test, expect } = require('@playwright/test');

/* Contrat commun des dataviz (audit du 29 nov. 2026, lot 0) : pour chaque type,
   - grid      : les données se saisissent dans la grille tableur (`t: 'table'` ou `data`) ;
   - text      : chaque libellé d'élément est cliquable dans l'aperçu (`data-text="<liste>.<i>"`), pas seulement « Tous les libellés » ;
   - color     : au moins une couleur se choisit dans l'aperçu (`data-color`) ;
   - noStyle   : aucun champ de réglage dans la carte Textes (elle ne porte que les textes) : le style se règle dans l'aperçu.
   GAPS liste les manques connus, type par type. Le test exige l'égalité exacte : un manque corrigé doit être retiré de la liste
   (elle se vide lot après lot), un nouveau type ou une régression la fait échouer. */
const GAPS = {
  bars: [],
  hbars: [],
  line: [],
  heatmap: [],
  donut: [],
  waffle: [],
  pictoH: [],
  pictoV: [],
  pictoBars: [],
  pictoCols: [],
  scatter: [],
  survey: [],
  timeline: [],
  sankey: [],
  sunburst: [],
  bubbles: [],
  treemap: [],
  icons: ['grid', 'color'],
};

test('contrat des dataviz : grille, libellés et couleurs dans l’aperçu, pas de style dans Textes', async ({ page }) => {
  await page.goto('/factsheet/tests/blank.html');
  await page.addScriptTag({ url: '/factsheet/tests/entry.bundle.js' });
  const gaps = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const out = {};
    for (const [kind, ty] of Object.entries(VIZ_TYPES)) {
      const o = { ...ty.defaults(), showLabels: true, legend: true }; // noms et légende affichés (masqués par défaut dans certains types)
      const res = ty.render(o, 400, { locale: 'en-GB', ui: { sel: -1, drag: null }, rc });
      const host = document.createElement('div');
      if (res && res.node) host.append(res.node);
      document.body.append(host);
      const texts = [...host.querySelectorAll('[data-text]')].map((n) => n.getAttribute('data-text'));
      const miss = [];
      if (!(ty.data || (ty.fields || []).some((f) => f.t === 'table'))) miss.push('grid');
      if (!texts.some((p) => /^([\w.]+\.\d+(@\w+)?|node:.+)$/.test(p))) miss.push('text'); // élément, élément@canal ou nœud calculé
      if (!host.querySelector('[data-color]')) miss.push('color');
      if ((ty.fields || []).some((f) => f.g === 'texts')) miss.push('noStyle'); // la carte Textes ne porte que le titre, la source et les textes (`textItems`)
      out[kind] = miss;
      host.remove();
    }
    return out;
  });
  expect(gaps).toEqual(GAPS);
});

/* Cartes harmonisées (lot 1) : accolade « évolution » des barres horizontales, valeurs dans la légende de la gaufre */
test('barres horizontales : accolade réservée à droite et texte dessiné ; absente en panneaux', async ({ page }) => {
  await page.goto('/factsheet/tests/blank.html');
  await page.addScriptTag({ url: '/factsheet/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const d = VIZ_TYPES.hbars.defaults(),
      co = { on: true, value: '+64 %', text: 'texte' };
    const texts = (o) =>
      [...VIZ_TYPES.hbars.render(o, 460, { locale: 'fr-FR', rc }).node.querySelectorAll('text')].map((t) => t.textContent);
    const fields = VIZ_TYPES.hbars.fields
      .filter((f) => f.g === 'bracket')
      .map((f) => [f.k, f.when({ ...d, callout: co, style: 'panels' })]);
    return { on: texts({ ...d, callout: co }), off: texts(d), panels: texts({ ...d, style: 'panels', callout: co }), fields };
  });
  expect(r.on).toContain('+64 %');
  expect(r.off).not.toContain('+64 %');
  expect(r.panels).not.toContain('+64 %');
  expect(r.fields).toEqual([
    ['callout.on', false],
    ['callout.calc', false],
    ['callout.value', false],
    ['callout.text', false],
  ]);
});

test('gaufre : valeurs, décimales et unité dans la légende', async ({ page }) => {
  await page.goto('/factsheet/tests/blank.html');
  await page.addScriptTag({ url: '/factsheet/tests/entry.bundle.js' });
  const txt = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const o = { ...VIZ_TYPES.waffle.defaults(), legend: true, showValues: true, decimals: 1, suffix: ' %' };
    return VIZ_TYPES.waffle.render(o, 300, { locale: 'fr-FR', rc }).node.textContent;
  });
  expect(txt).toMatch(/14,0 %/);
  expect(txt).toMatch(/86,0 %/);
});

/* Comparaisons : décochées pour une nouvelle dataviz ; valeur calculée entre la 1re et la dernière ligne (% ou brut), le texte saisi prime */
test('accolade : décochée par défaut, écart calculé en % ou brut, valeur saisie prioritaire', async ({ page }) => {
  await page.goto('/factsheet/tests/blank.html');
  await page.addScriptTag({ url: '/factsheet/tests/entry.bundle.js' });
  const r = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc, newViz } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const txt = (kind, o) => VIZ_TYPES[kind].render(o, 460, { locale: 'en-GB', rc }).node.textContent;
    const rows = [
      { label: 'A', v: [50] },
      { label: 'B', v: [60] },
      { label: 'C', v: [75] },
    ];
    const base = (kind, callout) => ({
      ...VIZ_TYPES[kind].defaults(),
      rows,
      series: [{ name: 'S', color: 'blue' }],
      decimals: 0,
      suffix: ' M€',
      callout,
    });
    return {
      offBars: !!(newViz('bars').opts.callout || {}).on,
      offHbars: !!(newViz('hbars').opts.callout || {}).on,
      donutLink: newViz('donut').opts.linkExtra,
      pct: txt('bars', base('bars', { on: true, calc: 'pct', value: '', text: '' })),
      abs: txt('hbars', base('hbars', { on: true, calc: 'abs', value: '', text: '' })),
      manual: txt('bars', base('bars', { on: true, calc: 'pct', value: 'x2', text: '' })),
    };
  });
  expect(r.offBars).toBe(false);
  expect(r.offHbars).toBe(false);
  expect(r.donutLink).toBe(0);
  expect(r.pct).toContain('+50%');
  expect(r.abs).toContain('+25 M€');
  expect(r.manual).toContain('x2');
  expect(r.manual).not.toContain('+50%');
});
