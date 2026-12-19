/**
 * Effets au défilement sans animation-timeline (ADR-020) : révélations, trait des étapes et en-tête
 * pilotés par IntersectionObserver et un écouteur de défilement, pour un même rendu dans Safari, Firefox et Chrome.
 */
import { test, expect } from '@playwright/test';

test('révélations : seul ce qui est sous la ligne de flottaison attend, puis apparaît au défilement', async ({ page }) => {
  await page.goto('/');
  const states = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.reveal')].map((el) => ({
        pending: el.classList.contains('is-pending'),
        inView: el.getBoundingClientRect().top < window.innerHeight,
        opacity: Number(getComputedStyle(el).opacity),
      })),
    );
  const before = await states();
  expect(before.length).toBeGreaterThan(0);
  // Rien de ce qui est déjà à l'écran n'est caché (aucun clignotement au chargement).
  for (const s of before.filter((s) => s.inView)) expect(s.opacity).toBe(1);
  expect(before.some((s) => s.pending && s.opacity === 0)).toBe(true);
  // Au défilement, tout finit révélé.
  for (let y = 0; y < 6000; y += 600) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(80);
  }
  await expect.poll(async () => (await states()).every((s) => !s.pending || s.opacity === 1)).toBe(true);
});

test('trait des étapes : tracé quand il arrive à l’écran', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  // Le composant Steps ne vit plus que dans le guide de style (visible en aperçu, 404 en production).
  await page.goto('/styleguide/');
  const line = page.locator('.steps__line').first();
  await expect(line).toHaveClass(/is-pending/);
  await line.scrollIntoViewIfNeeded();
  await expect.poll(() => line.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
});

test('en-tête : transparent en haut de page, opaque avec son filet après défilement', async ({ page }) => {
  await page.goto('/');
  const header = page.locator('.site-header');
  await expect(header).toHaveClass(/is-top/);
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect(header).not.toHaveClass(/is-top/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(header).toHaveClass(/is-top/);
});

test('mouvement réduit : aucune révélation en attente', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.reveal.is-pending')).toHaveCount(0);
});
