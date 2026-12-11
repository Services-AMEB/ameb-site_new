/** Scène « Du silo au pilote automatique » (ADR-014) : lecture automatique, étapes au choix, sans JS. */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const stage = '[data-silo-stage]';

test('silo : lecture automatique, les briques s’emboîtent toutes seules', async ({ page }) => {
  await page.goto('/');
  const silo = page.locator('[data-silo]');
  // Avant d'arriver à la scène : étape 1 prête, rien ne défile hors écran.
  await expect(page.locator('#silo-step-1')).toBeChecked();
  await expect(silo).toHaveClass(/is-auto/);
  await page.locator(stage).scrollIntoViewIfNeeded();
  await expect(page.locator('#silo-step-2')).toBeChecked({ timeout: 8000 });
  await expect(page.locator('#silo-step-3')).toBeChecked({ timeout: 8000 });
  // Étape 3 : briques alignées (aucune rotation), liens tracés, source unique visible.
  const brick = page.locator('.silo-brick').first();
  await expect(brick).toHaveCSS('rotate', /^(none|0deg)$/, { timeout: 4000 });
  await expect(page.locator('.silo-hub')).toHaveCSS('opacity', '1');
  await expect(page.locator('#silo-step-4')).toBeChecked({ timeout: 8000 });
});

test('silo : choisir une étape arrête la lecture, « Rejouer » la relance', async ({ page }) => {
  await page.goto('/');
  const silo = page.locator('[data-silo]');
  await page.locator(stage).scrollIntoViewIfNeeded();
  await page.locator('label.silo__label[for="silo-step-2"]').click();
  await expect(page.locator('#silo-step-2')).toBeChecked();
  await expect(silo).not.toHaveClass(/is-auto/);
  // Étape 2 : briques dispersées, bruit visible.
  await expect(page.locator('.silo-chip').first()).toHaveCSS('opacity', '1');
  await page.waitForTimeout(4500);
  await expect(page.locator('#silo-step-2')).toBeChecked();
  await page.getByRole('button', { name: /Rejouer l’animation/ }).click();
  await expect(page.locator('#silo-step-1')).toBeChecked();
  await expect(silo).toHaveClass(/is-auto/);
});

test('silo : étapes au clavier', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('#silo-step-4').focus();
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#silo-step-3')).toBeChecked();
  await expect(page.locator('.silo__copy[for="silo-step-3"]')).toBeVisible();
});

test.describe('silo sans JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('état final affiché, étapes utilisables, pas de bouton « Rejouer »', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#silo-step-4')).toBeChecked();
    await expect(page.locator('.silo-hub')).toHaveCSS('opacity', '1');
    await expect(page.locator('[data-silo-replay]')).toBeHidden();
    await page.locator('label.silo__label[for="silo-step-1"]').click();
    await expect(page.locator('#silo-step-1')).toBeChecked();
    await expect(page.locator('.silo-hub')).toHaveCSS('opacity', '0');
  });
});

for (const step of [1, 2, 3, 4]) {
  test(`silo : contrastes à l'étape ${step}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator(`label.silo__label[for="silo-step-${step}"]`).click();
    const results = await new AxeBuilder({ page }).include('[data-silo]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual([]);
  });
}

test('silo : libellés en HTML, aucun texte SVG', async ({ page }) => {
  await page.goto('/en/');
  expect(await page.locator('[data-silo] svg text').count()).toBe(0);
  await expect(page.locator(stage)).toHaveAttribute('role', 'img');
  await expect(page.locator(stage)).toHaveAttribute('aria-label', /.+/);
  await expect(page.locator('.silo-brick__name').first()).toHaveText('Sales');
});
