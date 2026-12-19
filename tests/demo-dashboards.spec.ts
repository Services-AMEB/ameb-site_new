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
    await expect(demo.locator('.dd__cur-label')).toBeVisible();
    await expect(demo.locator('[data-stage]')).toHaveCount(11);
    const tables = demo.locator('details table');
    await expect(tables).toHaveCount(2);
    await expect(tables.nth(0).locator('tbody tr')).toHaveCount(42);
    await expect(tables.nth(1).locator('tbody tr')).toHaveCount(11);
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
    const cur = (await texts(rows.locator('td:nth-of-type(4)'))).filter(Boolean).map(num);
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
    await expect(demo.locator('.dd__dot--cmp:visible')).toHaveAttribute('data-ed', '2026');
    const gap2026 = await demo.locator('.dd__gap:visible .dd__kpi-value').textContent();
    await demo.locator('.dd__cmp').getByText('2024', { exact: true }).click();
    await expect(demo.locator('.dd__gap:visible')).toContainText('2024');
    await expect(demo.locator('.dd__dot--cmp:visible')).toHaveAttribute('data-ed', '2024');
    expect(num(await demo.locator('.dd__gap:visible .dd__kpi-value').textContent())).toBeGreaterThan(num(gap2026));
    await expect(demo.locator('.dd__line[data-ed="2024"]')).toHaveCSS('stroke-opacity', '1');
    await expect(demo.locator('.dd__line[data-ed="2026"]')).not.toHaveCSS('stroke-opacity', '1');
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
    for (const period of ['Mois', 'Trimestre']) {
      await demo.locator('.da__controls').getByText(period, { exact: true }).click();
      const kpis = (await texts(demo.locator('.da__kpi-value:visible'))).map(num);
      const rows = demo.locator('.da__table tbody tr:visible');
      const spend = (await texts(rows.locator('td:nth-of-type(1)'))).map((s) => num(s) || 0);
      const sales = (await texts(rows.locator('td:nth-of-type(2)'))).map(num);
      expect(kpis[0], period).toBe(sum(sales));
      expect(kpis[1], period).toBe(sum(spend));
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

  test('période et filtre des médias pilotent aussi les graphiques, sans JS', async ({ browser }) => {
    const { context, page } = await noJs(browser);
    await page.goto(ATTR_FR);
    const demo = page.locator('[data-attribution]');
    await expect(demo.locator('[data-band="30"]')).toBeVisible();
    await expect(demo.locator('[data-band="90"]')).toBeHidden();
    await demo.getByText('Trimestre', { exact: true }).click();
    await expect(demo.locator('[data-band="90"]')).toBeVisible();
    await expect(demo.locator('[data-band="30"]')).toBeHidden();
    await demo.getByText('Payants', { exact: true }).click();
    await expect(demo.locator('[data-chart="newsletters"]')).toBeHidden();
    await expect(demo.locator('[data-chart="trend"]')).toBeVisible();
    await demo.getByText('Organiques', { exact: true }).click();
    await expect(demo.locator('[data-chart="newsletters"]')).toBeVisible();
    for (const chart of ['trend', 'campaigns', 'cpc']) await expect(demo.locator(`[data-chart="${chart}"]`)).toBeHidden();
    await context.close();
  });
});

async function overlaps(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((els) => {
    const boxes = els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => e.getBoundingClientRect());
    const hits: string[] = [];
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b, j) => {
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) hits.push(`${i}×${i + j + 1}`);
      }),
    );
    return hits;
  });
}

for (const width of [390, 1280]) {
  test(`${width} px : aucun débordement, libellés du facturé cumulé sans chevauchement`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [DASH_FR, ATTR_FR, DASH_EN]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
    }
    await page.goto(DASH_FR);
    expect(await overlaps(page, '[data-dashboard] :is(.dd__end, .dd__cur-label, .dd__today span)')).toEqual([]);
    expect(await overlaps(page, '[data-dashboard] .dd__yaxis span')).toEqual([]);
    expect(await overlaps(page, '[data-dashboard] .dd__xaxis span')).toEqual([]);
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
  await page.locator('[data-attribution] details summary').click();
  expect(await scan('[data-attribution]')).toEqual([]);
});
