/**
 * Démos « Tableau de bord » et « Publicité et ventes » (ADR-012) : graphiques calculés au build,
 * libellés en HTML (jamais de <text> SVG), vue tableau, sélecteurs en CSS (sans JS) et chiffres
 * cohérents d'un panneau à l'autre (données fictives : src/data/demos/tableau.json, attribution.json).
 */
import { test, expect, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const DASH_FR = '/services/projets-collaboration/';
const DASH_EN = '/en/services/projects-collaboration/';
const ATTR_FR = '/services/tableaux-de-bord-donnees/';

/** « 1 234 $ », « 553 k$ », « +20 % » → nombre (séparateurs et symboles retirés). */
const num = (s: string | null) => Number((s ?? '').replace(/[^\d,.-]/g, '').replace(',', '.'));
const texts = async (l: Locator) => (await l.allTextContents()).map((s) => s.trim());
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

async function noJs(browser: import('@playwright/test').Browser) {
  const context = await browser.newContext({ javaScriptEnabled: false });
  return { context, page: await context.newPage() };
}

test.describe('tableau de bord', () => {
  test('graphiques en HTML, aucun <text> SVG, une vue tableau par graphique', async ({ page }) => {
    await page.goto(DASH_FR);
    const demo = page.locator('[data-dashboard]');
    await expect(demo.locator('svg text')).toHaveCount(0);
    await expect(demo.locator('.dd__plot svg path')).toHaveCount(4);
    await expect(demo.locator('.dd__yaxis span')).toHaveText(['200 k$', '400 k$', '600 k$', '800 k$']);
    await expect(demo.locator('.dd__end:visible')).toHaveText(['2026', '2025', '2024']);
    await expect(demo.locator('.dd__cur-label')).toHaveText('2027, en cours');
    await expect(demo.locator('[data-stage]')).toHaveCount(11);
    const tables = demo.locator('details table');
    await expect(tables).toHaveCount(2);
    await expect(tables.nth(0).locator('tbody tr')).toHaveCount(42);
    await expect(tables.nth(1).locator('tbody tr')).toHaveCount(11);
    await expect(tables.locator('caption')).toHaveCount(2);
    // Semaines à venir de l'édition en cours : tiret visible et texte pour les lecteurs d'écran, jamais une cellule vide
    const future = tables.nth(0).locator('tbody tr').last().locator('td').last();
    await expect(future).toHaveText('—à venir');
    await expect(tables.nth(0).locator('td:empty')).toHaveCount(0);
    await demo.getByText('Voir les données en tableau').first().click();
    await expect(tables.nth(0).locator('tbody tr').first()).toBeVisible();
  });

  test('chiffres cohérents : indicateurs, entonnoir et facturé cumulé', async ({ page }) => {
    await page.goto(DASH_FR);
    const demo = page.locator('[data-dashboard]');
    const stageRows = demo.locator('details table').nth(1).locator('tbody tr');
    const counts = (await texts(stageRows.locator('td:nth-of-type(1)'))).map(num);
    expect(num(await demo.locator('[data-kpi="files"]').textContent())).toBe(sum(counts));
    expect(num(await demo.locator('[data-kpi="requests"]').textContent())).toBe(counts[0]);
    // Parts : somme ≈ 100 % et égales à celles de l'entonnoir
    const shares = (await texts(demo.locator('[data-share]'))).map(num);
    expect(Math.abs(sum(shares) - 100)).toBeLessThan(0.6);
    expect((await texts(stageRows.locator('td:nth-of-type(2)'))).map(num)).toEqual(shares);
    // Facturé à ce jour = dernière valeur de l'édition en cours; écart = même semaine de l'édition comparée
    const rows = demo.locator('details table').first().locator('tbody tr');
    // Semaines à venir : « — » (sans chiffre), écartées
    const cur = (await texts(rows.locator('td:nth-of-type(4)'))).filter((v) => /\d/.test(v)).map(num);
    const billed = cur[cur.length - 1] ?? 0;
    expect(num(await demo.locator('.dd__kpi-value').first().textContent())).toBe(billed);
    const prev = num(await rows.nth(cur.length - 1).locator('td:nth-of-type(3)').textContent());
    const gap = num(await demo.locator('.dd__gap:visible .dd__kpi-value').textContent());
    expect(gap).toBe(Math.round((billed / prev - 1) * 100));
    expect(gap).toBeGreaterThan(0);
  });

  test('édition comparée, sans JS', async ({ browser }) => {
    const { context, page } = await noJs(browser);
    await page.goto(DASH_FR);
    const demo = page.locator('[data-dashboard]');
    await expect(demo.locator('.dd__gap:visible')).toHaveCount(1);
    await expect(demo.locator('.dd__gap:visible')).toContainText('2026');
    // Éditions repérées par leur position (0 = la plus récente), pas par l'année
    await expect(demo.locator('.dd__dot--cmp:visible')).toHaveAttribute('data-ed', '0');
    await expect(demo.locator('.dd__end[data-ed="0"]')).toHaveText('2026');
    const gap2026 = await demo.locator('.dd__gap:visible .dd__kpi-value').textContent();
    await demo.locator('.dd__cmp').getByText('2024', { exact: true }).click();
    await expect(demo.locator('.dd__gap:visible')).toContainText('2024');
    await expect(demo.locator('.dd__dot--cmp:visible')).toHaveAttribute('data-ed', '2');
    await expect(demo.locator('.dd__end[data-ed="2"]')).toHaveText('2024');
    expect(num(await demo.locator('.dd__gap:visible .dd__kpi-value').textContent())).toBeGreaterThan(num(gap2026));
    // Édition comparée : 2 px; les autres : trait fin de couleur pleine (lisible, jamais estompé)
    await expect(demo.locator('.dd__line[data-ed="2"]')).toHaveCSS('stroke-width', '2px');
    await expect(demo.locator('.dd__line[data-ed="0"]')).toHaveCSS('stroke-width', '1px');
    await expect(demo.locator('.dd__line[data-ed="0"]')).toHaveCSS('stroke-opacity', '1');
    await expect(demo.locator('[data-simulate]')).toBeHidden();
    await context.close();
  });

  test('nouvelle demande : indicateurs, entonnoir, tableau et activité, sans requête réseau', async ({ page }) => {
    const requests: string[] = [];
    await page.goto(DASH_EN);
    page.on('request', (r) => requests.push(r.url()));
    const demo = page.locator('[data-dashboard]');
    await expect(demo.locator('[data-kpi="requests"]')).toHaveText('18');
    await expect(demo.locator('[data-kpi="files"]')).toHaveText('240');
    await demo.getByRole('button', { name: 'Simulate a new request' }).click();
    await expect(demo.locator('[data-kpi="requests"]')).toHaveText('19');
    await expect(demo.locator('[data-kpi="files"]')).toHaveText('241');
    await expect(demo.locator('[data-share]').first()).toHaveText('7.9%');
    const firstRow = demo.locator('details table').nth(1).locator('tbody tr').first();
    await expect(firstRow.locator('td').first()).toHaveText('19');
    await expect(demo.locator('[data-feed] li').first()).toContainText('triaged by AI');
    await expect(demo.locator('[data-dash-announce]')).toContainText('19');
    expect(requests).toEqual([]);
  });
});

test.describe('publicité et ventes', () => {
  test('graphiques en HTML, aucun <text> SVG, vue tableau des mois', async ({ page }) => {
    await page.goto(ATTR_FR);
    const demo = page.locator('[data-attribution]');
    await expect(demo.locator('svg text')).toHaveCount(0);
    await demo.locator('.da__controls').getByText('Campagnes', { exact: true }).click();
    await expect(demo.locator('[data-chart]')).toHaveCount(4);
    for (const chart of ['trend', 'newsletters', 'campaigns', 'cpc']) await expect(demo.locator(`[data-chart="${chart}"]`)).toBeVisible();
    await expect(demo.locator('.da__months span')).toHaveCount(6);
    await expect(demo.locator('[data-chart="trend"] details tbody tr')).toHaveCount(6);
    await expect(demo.locator('[data-chart="newsletters"] li')).toHaveCount(6);
    await expect(demo.locator('[data-chart="campaigns"] .da__group-head')).toHaveText([/Facebook/, /LinkedIn/]);
  });

  test('chiffres cohérents d’un panneau à l’autre, pour chaque période (sans JS)', async ({ browser }) => {
    const { context, page } = await noJs(browser);
    await page.goto(ATTR_FR);
    const demo = page.locator('[data-attribution]');
    const controls = demo.locator('.da__controls');
    for (const period of ['Mois', 'Trimestre']) {
      await controls.getByText(period, { exact: true }).click();
      await controls.getByText('Vue d’ensemble', { exact: true }).click();
      const kpis = (await texts(demo.locator('.da__kpi-value:visible'))).map(num);
      const rows = demo.locator('.da__table tbody tr:visible');
      const spend = (await texts(rows.locator('td:nth-of-type(1)'))).map((s) => num(s) || 0);
      const sales = (await texts(rows.locator('td:nth-of-type(2)'))).map(num);
      expect(kpis[0], period).toBe(sum(sales));
      expect(kpis[1], period).toBe(sum(spend));
      await controls.getByText('Campagnes', { exact: true }).click();
      // Dépense de la période (graphique par mois) = dépenses publicitaires
      const trendSpend = num(await demo.locator('[data-chart="trend"] .da__mini-head').first().locator('.da__v:visible').textContent());
      expect(trendSpend, period).toBe(kpis[1]);
      // Campagnes Facebook et LinkedIn = réseaux sociaux payants + vidéo payante du tableau des médias
      const camp = (await texts(demo.locator('[data-chart="campaigns"] li .da__v:visible'))).map(num);
      expect(sum(camp), period).toBe((spend[1] ?? 0) + (spend[2] ?? 0));
      const groups = (await texts(demo.locator('[data-chart="campaigns"] .da__group-head .da__v:visible'))).map(num);
      expect(sum(groups), period).toBe(sum(camp));
      // Coût par conversion trié du moins cher au plus cher; moyenne affichée
      const cpc = (await texts(demo.locator('[data-chart="cpc"] li .da__v:visible'))).map(num);
      expect(cpc, period).toEqual([...cpc].sort((a, b) => a - b));
      await expect(demo.locator('[data-chart="cpc"] .da__legend .da__v:visible')).toHaveCount(1);
    }
    await context.close();
  });

  test('vue, période et filtre des médias pilotent aussi les graphiques, sans JS', async ({ browser }) => {
    const { context, page } = await noJs(browser);
    await page.goto(ATTR_FR);
    const demo = page.locator('[data-attribution]');
    // Une vue à la fois : vue d'ensemble par défaut, graphiques dans « Campagnes »
    await expect(demo.locator('.da__overview')).toBeVisible();
    await expect(demo.locator('.da__charts')).toBeHidden();
    await demo.getByText('Campagnes', { exact: true }).click();
    await expect(demo.locator('.da__charts')).toBeVisible();
    await expect(demo.locator('.da__overview')).toBeHidden();
    await expect(demo.locator('[data-band="30"]')).toBeVisible();
    await expect(demo.locator('[data-band="90"]')).toBeHidden();
    await demo.getByText('Trimestre', { exact: true }).click();
    await expect(demo.locator('[data-band="90"]')).toBeVisible();
    await expect(demo.locator('[data-band="30"]')).toBeHidden();
    const width = (sel: string) => demo.locator(sel).evaluate((e) => Math.round(e.getBoundingClientRect().width));
    const full = await width('.da__charts');
    await demo.getByText('Payants', { exact: true }).click();
    await expect(demo.locator('[data-chart="newsletters"]')).toBeHidden();
    await expect(demo.locator('[data-chart="trend"]')).toBeVisible();
    // Trois panneaux sur deux colonnes : la tendance prend toute la largeur (aucune demi-rangée vide)
    expect(await width('[data-chart="trend"]')).toBe(full);
    expect(await width('[data-chart="cpc"]')).toBeLessThan(full);
    await demo.getByText('Organiques', { exact: true }).click();
    await expect(demo.locator('[data-chart="newsletters"]')).toBeVisible();
    expect(await width('[data-chart="newsletters"]')).toBe(full);
    for (const chart of ['trend', 'campaigns', 'cpc']) await expect(demo.locator(`[data-chart="${chart}"]`)).toBeHidden();
    // Infolettres seules : chaque valeur suit sa barre, les clics suivent l'ouverture (pistes plafonnées)
    const meters = demo.locator('[data-chart="newsletters"] li .da__meter');
    const gaps = await meters.evaluateAll((els) =>
      els.map((e) => {
        const bar = e.getBoundingClientRect().left + parseFloat(getComputedStyle(e, '::before').width);
        const range = document.createRange();
        range.selectNodeContents(e.lastChild as Node);
        return range.getBoundingClientRect().left - bar;
      }),
    );
    for (const g of gaps) expect(g).toBeLessThan(24);
    const [open, click] = await meters.evaluateAll((els) => els.slice(0, 2).map((e) => e.getBoundingClientRect().left));
    expect((click ?? 0) - (open ?? 0)).toBeLessThan(full / 2);
    await context.close();
  });
});

/** Paires de libellés qui se touchent (à `pad` px près : deux libellés collés se lisent comme un seul). */
async function overlaps(page: Page, selector: string, pad = 2) {
  return page.locator(selector).evaluateAll((els, p) => {
    const boxes = els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => ({ el: e.textContent?.trim(), r: e.getBoundingClientRect() }));
    const hits: string[] = [];
    boxes.forEach(({ el: x, r: a }, i) =>
      boxes.slice(i + 1).forEach(({ el: y, r: b }) => {
        if (a.left < b.right + p && b.left < a.right + p && a.top < b.bottom + p && b.top < a.bottom + p) hits.push(`${x} × ${y}`);
      }),
    );
    return hits;
  }, pad);
}

for (const width of [360, 390, 1280]) {
  test(`${width} px : aucun débordement, libellés du facturé cumulé sans chevauchement`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [DASH_FR, ATTR_FR, DASH_EN]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
    }
    // Panneaux de la démo publicité : aucun défilement latéral, dans les deux vues
    await page.goto(ATTR_FR);
    for (const view of ['Vue d’ensemble', 'Campagnes']) {
      await page.locator('[data-attribution] .da__controls').getByText(view, { exact: true }).click();
      const scroll = await page.locator('[data-attribution] .da__panel:visible').evaluateAll((els) => els.map((e) => e.scrollWidth - e.clientWidth));
      expect(Math.max(...scroll), view).toBeLessThanOrEqual(0);
    }
    for (const path of [DASH_FR, DASH_EN]) {
      await page.goto(path);
      // Le libellé de l'édition en cours reste dans le tracé : jamais sur l'axe des montants
      expect(await overlaps(page, '[data-dashboard] :is(.dd__end, .dd__cur-label, .dd__today span, .dd__yaxis span)'), path).toEqual([]);
      expect(await overlaps(page, '[data-dashboard] .dd__xaxis span'), path).toEqual([]);
      const inside = await page.locator('[data-dashboard]').evaluate((d) => {
        const plot = d.querySelector('.dd__plot')!.getBoundingClientRect();
        const label = d.querySelector('.dd__cur-label')!.getBoundingClientRect();
        return label.left >= plot.left && label.right <= plot.right;
      });
      expect(inside, path).toBe(true);
    }
    // Accueil : les deux démos dans leurs onglets
    await page.goto('/');
    for (const tab of ['Publicité et ventes', 'Tableau de bord']) {
      await page.locator('[data-demo-tabs]').getByRole('tab', { name: tab }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), tab).toBeLessThanOrEqual(0);
    }
    await expect(page.locator('[data-dashboard] svg text, [data-attribution] svg text')).toHaveCount(0);
  });
}

test('axe : aucune violation grave dans les deux démos, dans leurs états modifiés', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const scan = async (selector: string) => {
    const results = await new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    return results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  };
  await page.goto(DASH_FR);
  await page.locator('[data-dashboard] .dd__cmp').getByText('2025', { exact: true }).click();
  await page.locator('[data-dashboard] details').first().locator('summary').click();
  expect(await scan('[data-dashboard]')).toEqual([]);
  await page.goto(ATTR_FR);
  await page.locator('[data-attribution]').getByText('Trimestre', { exact: true }).click();
  expect(await scan('[data-attribution]')).toEqual([]);
  await page.locator('[data-attribution]').getByText('Campagnes', { exact: true }).click();
  await page.locator('[data-attribution] details summary').click();
  expect(await scan('[data-attribution]')).toEqual([]);
});
