/**
 * Menu principal (tâche 039, demande du propriétaire) : « Services » ouvre ses quatre familles,
 * « Démos » mène aux onglets de l'accueil. Bureau dès 1024 px; en dessous, menu mobile.
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { FAMILY_KEYS } from '../src/lib/services.ts';

test.describe('bureau', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('Services : quatre familles au clavier, Échap rend le focus', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const toggle = page.locator('[data-subnav-toggle]');
    const sub = page.locator('#subnav-services');
    await expect(sub).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(sub).toBeVisible();
    const links = sub.locator('.subnav__link');
    await expect(links).toHaveCount(FAMILY_KEYS.length);
    for (const [i, key] of FAMILY_KEYS.entries()) await expect(links.nth(i)).toHaveAttribute('href', `/services/#${key}`);

    const results = await new AxeBuilder({ page }).include('#subnav-services').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(sub).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('Services : une famille mène à sa section de la page Services', async ({ page }) => {
    await page.goto('/approche/');
    await page.locator('[data-subnav-toggle]').click();
    await page.locator('#subnav-services .subnav__link').first().click();
    await expect(page).toHaveURL(/\/services\/#ventes-marketing$/);
    await expect(page.locator('#ventes-marketing h2')).toBeInViewport();
  });

  test('Services au survol : visible, Échap le masque sans bouger le pointeur (WCAG 1.4.13)', async ({ page }) => {
    await page.goto('/');
    const sub = page.locator('#subnav-services');
    await page.locator('.site-nav__item--sub > .site-nav__link').hover();
    await expect(sub).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sub).toBeHidden();
    await page.mouse.move(0, 600);
    await page.locator('.site-nav__item--sub > .site-nav__link').hover();
    await expect(sub).toBeVisible();
  });

  test('Démos : depuis une autre page, mène aux onglets de l’accueil (FR et EN)', async ({ page }) => {
    await page.goto('/enjeux/');
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Démos' }).click();
    await expect(page).toHaveURL(/\/#demos$/);
    await expect(page.locator('#h-demo')).toBeInViewport();
    await expect(page.locator('[data-demo-tabs]')).toBeVisible();
    await page.goto('/en/challenges/');
    await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Demos' })).toHaveAttribute('href', '/en/#demos');
  });
});

test('menu mobile : familles de services et Démos; un lien referme le menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('[data-menu-open]').click();
  const dialog = page.locator('#menu-mobile');
  await expect(dialog.locator('.menu__sublink')).toHaveCount(FAMILY_KEYS.length);
  await dialog.getByRole('link', { name: 'Démos' }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/#demos$/);
  await expect(page.locator('#h-demo')).toBeInViewport();
});
