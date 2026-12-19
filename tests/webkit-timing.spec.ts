/**
 * WebKit (Safari) exécute les scripts de module avant d'appliquer les feuilles de style, et lève une exception
 * là où Chromium tolère une valeur non finie (getPointAtLength(NaN)). Correction du propriétaire (ADR-021) :
 * rien ne bougeait dans Safari. On reproduit ici ce minutage en retardant le CSS : aucune erreur, et le hero
 * comme la scène silo doivent s'animer quand même.
 */
import { test, expect, type Page } from '@playwright/test';

/**
 * Comme WebKit : les feuilles de style ne s'appliquent qu'au chargement de la page, après l'exécution des
 * scripts (mesuré dans WebKitGTK : `--dur-loop` vaut "" à l'état interactive, "2.4s" à l'état complete).
 */
async function slowCss(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const held: (HTMLLinkElement | HTMLStyleElement)[] = [];
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if ((node instanceof HTMLLinkElement && node.rel === 'stylesheet') || node instanceof HTMLStyleElement) {
            node.media = 'print';
            held.push(node);
          }
        }
      }
    }).observe(document, { childList: true, subtree: true });
    addEventListener('load', () => {
      for (const node of held) node.media = 'all';
    });
  });
  return errors;
}

test('CSS en retard (comme dans WebKit) : le hero s’anime sans erreur', async ({ page }) => {
  const errors = await slowCss(page);
  await page.goto('/');
  await expect(page.locator('.hero')).toHaveClass(/is-flowing/, { timeout: 8000 });
  const where = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.conf-live .conf-signal.is-on')].map((el) => el.style.transform).join(' '));
  await expect.poll(where).not.toBe('');
  const a = await where();
  await expect.poll(where).not.toBe(a);
  expect(errors).toEqual([]);
});

test('CSS en retard (comme dans WebKit) : les jetons de la scène silo circulent à l’étape 4, sans erreur', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = await slowCss(page);
  await page.goto('/');
  await page.locator('[data-silo-stage]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect(page.locator('[data-silo]')).toHaveAttribute('data-step', '4', { timeout: 30_000 });
  const toks = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<SVGCircleElement>('.silo-links--wide .silo-tok')]
        .filter((t) => Number(t.style.opacity) > 0)
        .map((t) => `${t.getAttribute('cx')},${t.getAttribute('cy')}`)
        .join(' '),
    );
  await expect.poll(toks, { timeout: 5000 }).not.toBe('');
  const a = await toks();
  await expect.poll(toks).not.toBe(a);
  expect(errors).toEqual([]);
});

test('CSS livré sans imbrication native (ignorée par Safari avant 16.5)', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const sheets = [...html.matchAll(/href="(\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]!);
  const inline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]!);
  const css = [...inline, ...(await Promise.all(sheets.map(async (href) => (await request.get(href)).text())))].join('\n');
  // Une règle imbriquée commence par « & » à l'intérieur d'un bloc : vite.build.cssTarget doit la dérouler.
  expect(css.match(/\{[^{}]*&[.:[ ]/g) ?? []).toEqual([]);
});

test('diagnostic du navigateur (guide de style, aperçu seulement) : verdict affiché', async ({ page }) => {
  await page.goto('/styleguide/');
  await expect(page.locator('[data-diag-verdict]')).toHaveText('Le hero s’anime dans ce navigateur.', { timeout: 15_000 });
  await expect(page.locator('[data-diag-list]')).toContainText('Imbrication CSS native');
});
