/** Hero « plan du processus » (ADR-017) : fiches des outils au clavier, fil lisible, sans mouvement si demandé. */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('Hero : le plan suit le dossier de l’appel d’offres au paiement, sur le fil', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const map = page.locator('.hero-map');
  await expect(map).toContainText('De l’appel d’offres au paiement');
  await expect(map).toContainText(/données fictives/);
  await expect(map.locator('.hero-map__step')).toHaveCount(6);
  await expect(map.locator('.hero-map__step.is-done')).toContainText('Paiement reçu');
  // Un seul bouton principal dans le hero (une action principale, une secondaire).
  await expect(page.locator('.hero .btn--primary')).toHaveCount(1);
  await expect(page.locator('.hero .btn--secondary')).toHaveCount(1);
});

test('Hero : chaque outil ouvre une fiche avec un lien vers le service', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.hero .tool')).toHaveCount(12);
  const gmail = page.getByRole('button', { name: /Gmail/ });
  await gmail.focus();
  await page.keyboard.press('Enter');
  const pop = page.locator('.tool-pop:popover-open');
  await expect(pop).toHaveCount(1);
  await expect(pop.getByRole('link')).toHaveAttribute('href', /\/services\//);
  // La fiche reste dans l'écran et ne cache pas la tuile qui l'a ouverte.
  const [box, tile] = await Promise.all([pop.boundingBox(), gmail.boundingBox()]);
  expect(box && tile && (box.y + box.height <= tile.y || box.y >= tile.y + tile.height)).toBe(true);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('.tool-pop:popover-open')).toHaveCount(0);
});

test('Hero : aucune animation sous prefers-reduced-motion, aucune boucle sinon', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const name = await page.locator('.hero-map__step').first().evaluate((el) => getComputedStyle(el).animationName);
  expect(name).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  const loops = await page.evaluate(() =>
    document.getAnimations().filter((a) => {
      const target = (a.effect as KeyframeEffect | null)?.target;
      return !!target?.closest('.hero') && a.effect?.getTiming().iterations === Infinity;
    }).length,
  );
  expect(loops).toBe(0);
});

test('Hero (EN) : fiches traduites', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/');
  await expect(page.locator('.hero-map')).toContainText('From tender to payment');
  await page.getByRole('button', { name: /HubSpot/ }).click();
  await expect(page.locator('.tool-pop:popover-open')).toContainText('What we automate');
});

for (const path of ['/', '/en/']) {
  for (const width of [390, 1024, 1280, 1920]) {
    test(`Hero ${path} à ${width} px : boutons sur une rangée dès 640 px, aucune tuile recouverte`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      const covered = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.hero .tool')]
          .filter((tile) => {
            tile.scrollIntoView({ block: 'center' });
            const r = tile.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return !hit || !tile.contains(hit);
          })
          .map((tile) => tile.getAttribute('aria-label')),
      );
      expect(covered).toEqual([]);
      if (width >= 640) {
        const tops = await page.locator('.hero__actions .btn').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
        expect(new Set(tops).size).toBe(1);
      }
    });
  }
}
