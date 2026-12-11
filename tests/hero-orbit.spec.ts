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
