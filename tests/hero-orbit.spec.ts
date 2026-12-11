/** Hero « orbite » (ADR-013) : fiches des outils au clavier, sans mouvement si l'utilisateur le demande. */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';


test('Orbite : chaque outil ouvre une fiche avec un lien vers le service', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const orbs = page.locator('.hero .orb');
  await expect(orbs).toHaveCount(12);
  const gmail = page.getByRole('button', { name: /Gmail/ });
  await gmail.focus();
  await page.keyboard.press('Enter');
  const pop = page.locator('.tool-pop:popover-open');
  await expect(pop).toHaveCount(1);
  await expect(pop.getByRole('link')).toHaveAttribute('href', /\/services\//);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.locator('.tool-pop:popover-open')).toHaveCount(0);
});

test('Orbite : aucune animation sous prefers-reduced-motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const name = await page.locator('.hero .orb').first().evaluate((el) => getComputedStyle(el).animationName);
  expect(name).toBe('none');
});

test('Orbite (EN) : fiches traduites', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/');
  await page.getByRole('button', { name: /HubSpot/ }).click();
  await expect(page.locator('.tool-pop:popover-open')).toContainText('What we automate');
});

for (const path of ['/', '/en/']) {
  for (const width of [1024, 1280, 1920]) {
    test(`Orbite ${path} à ${width} px : aucun orbe recouvert par le texte`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      const covered = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.hero .orb')]
          .filter((orb) => {
            const r = orb.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return !hit || !orb.contains(hit);
          })
          .map((orb) => orb.getAttribute('aria-label')),
      );
      expect(covered).toEqual([]);
    });
  }
}
