const { test, expect } = require('@playwright/test');

/* Contrat commun des dataviz (audit du 29 nov. 2026, lot 0) : pour chaque type,
   - grid      : les données se saisissent dans la grille tableur (`t: 'table'` ou `data`) ;
   - text      : chaque libellé d'élément est cliquable dans l'aperçu (`data-text="<liste>.<i>"`), pas seulement « Tous les libellés » ;
   - color     : au moins une couleur se choisit dans l'aperçu (`data-color`) ;
   - noStyle   : la carte Textes ne porte aucun champ de style (corps, graisse, gras, style) : le style se règle dans l'aperçu.
   GAPS liste les manques connus, type par type. Le test exige l'égalité exacte : un manque corrigé doit être retiré de la liste
   (elle se vide lot après lot), un nouveau type ou une régression la fait échouer. */
const GAPS = {
  bars: [],
  hbars: [],
  line: [],
  heatmap: ['text', 'noStyle'],
  donut: ['text', 'noStyle'],
  waffle: ['text'],
  pictoH: ['color'],
  pictoV: ['color'],
  pictoBars: ['color'],
  pictoCols: ['color'],
  scatter: ['color'],
  survey: ['text', 'color'],
  timeline: ['text', 'color'],
  sankey: ['text', 'color'],
  sunburst: ['text', 'color'],
  bubbles: ['text', 'color'],
  treemap: ['text', 'color'],
  icons: ['grid', 'text', 'color'],
};

test('contrat des dataviz : grille, libellés et couleurs dans l’aperçu, pas de style dans Textes', async ({ page }) => {
  await page.goto('/factsheet/tests/blank.html');
  await page.addScriptTag({ url: '/factsheet/tests/entry.bundle.js' });
  const gaps = await page.evaluate(() => {
    const { VIZ_TYPES, renderCtx, defaultDoc } = window.FSTEST;
    const rc = renderCtx(defaultDoc()).forType('viz');
    const STYLE = /(Size|Weight|Bold|Style)$/;
    const out = {};
    for (const [kind, ty] of Object.entries(VIZ_TYPES)) {
      const o = { ...ty.defaults(), showLabels: true }; // noms affichés (nuage de points : masqués par défaut)
      const res = ty.render(o, 400, { locale: 'en-GB', ui: { sel: -1, drag: null }, rc });
      const host = document.createElement('div');
      if (res && res.node) host.append(res.node);
      document.body.append(host);
      const texts = [...host.querySelectorAll('[data-text]')].map((n) => n.getAttribute('data-text'));
      const miss = [];
      if (!(ty.data || (ty.fields || []).some((f) => f.t === 'table'))) miss.push('grid');
      if (!texts.some((p) => /^[\w.]+\.\d+$/.test(p))) miss.push('text');
      if (!host.querySelector('[data-color]')) miss.push('color');
      if ((ty.fields || []).some((f) => f.g === 'texts' && STYLE.test(f.k || ''))) miss.push('noStyle');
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
