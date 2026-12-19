/** Hero « confluence » (ADR-019) : scène dessinée en code, étiquettes lisibles, flux lent qui s'arrête au besoin. */
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const pulses = '.hero :is(.conf-pulse, .conf-main-pulse)';

test('Hero : la confluence remplace les logos, trois étiquettes tirées du site', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const scene = page.locator('.hero__scene');
  await expect(scene).toHaveAttribute('role', 'img');
  await expect(scene).toHaveAttribute('aria-label', /un seul canal/);
  await expect(page.locator('.conf-main')).toHaveCount(1);
  await expect(page.locator('.conf-tag')).toHaveText(['Courriel trié par l’IA', 'Fiche client à jour', 'Facture envoyée']);
  // Plus de logos d'éditeurs ni de fiches d'outils dans le hero.
  await expect(page.locator('.hero :is(.tool, .tool-pop, [popover])')).toHaveCount(0);
  // Une action principale, une secondaire.
  await expect(page.locator('.hero .btn--primary')).toHaveCount(1);
  await expect(page.locator('.hero .btn--secondary')).toHaveCount(1);
  const results = await new AxeBuilder({ page }).include('.hero').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual([]);
});

test('Hero (EN) : étiquettes traduites', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('.conf-tag')).toHaveText(['Email triaged by AI', 'Customer record updated', 'Invoice sent']);
  await expect(page.locator('.hero__scene')).toHaveAttribute('aria-label', /single channel/);
});

/** Boîtes visibles des étiquettes et du texte du hero. */
const boxes = (page: Page) =>
  page.evaluate(() => {
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    const text = [...document.querySelectorAll('.hero__text > *, .hero__actions > *')].map(rect);
    const tags = [...document.querySelectorAll<HTMLElement>('.conf-tag')].filter((el) => el.offsetParent !== null).map(rect);
    return { text, tags, width: document.documentElement.clientWidth };
  });

for (const path of ['/', '/en/']) {
  for (const [width, height] of [
    [390, 844],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    test(`Hero ${path} à ${width} px : étiquettes dans l'écran, jamais sur le texte; boutons sur une rangée dès 640 px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      const { text, tags, width: vw } = await boxes(page);
      expect(tags.length).toBeGreaterThanOrEqual(2);
      for (const tag of tags) {
        expect(tag.left).toBeGreaterThanOrEqual(0);
        expect(tag.right).toBeLessThanOrEqual(vw);
        for (const t of text) {
          const overlap = tag.left < t.right && tag.right > t.left && tag.top < t.bottom && tag.bottom > t.top;
          expect(overlap).toBe(false);
        }
      }
      if (width >= 640) {
        const tops = await page.locator('.hero__actions .btn').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
        expect(new Set(tops).size).toBe(1);
      }
    });
  }
}

test('Hero : aucun mouvement sous prefers-reduced-motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const names = await page.locator(pulses).evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
  expect(names.length).toBeGreaterThan(0);
  expect(new Set(names)).toEqual(new Set(['none']));
});

test('Hero : le flux démarre une fois la page chargée et s’arrête hors écran', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.hero');
  await expect(hero).toHaveClass(/is-flowing/);
  const states = () => page.locator(pulses).evaluateAll((els) => els.map((el) => el.getAnimations()[0]?.playState ?? 'none'));
  await expect.poll(async () => new Set(await states())).toEqual(new Set(['running']));
  // Hero sorti de l'écran : les impulsions sont en pause (rien ne s'anime dans le vide).
  await page.locator('#demos').scrollIntoViewIfNeeded();
  await expect(hero).toHaveClass(/is-offscreen/);
  await expect.poll(async () => new Set(await states())).toEqual(new Set(['paused']));
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(async () => new Set(await states())).toEqual(new Set(['running']));
});
