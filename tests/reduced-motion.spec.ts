/** Mouvement réduit : aucun élément animé; interrupteur du pied de page : arrête tout et persiste. */
import { test, expect, type Page } from '@playwright/test';

const PAGES = ['/', '/en/', '/services/ventes-crm/', '/enjeux/', '/diagnostic/', '/approche/', '/styleguide/'];

async function animated(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll('*')) {
      for (const pseudo of [null, '::before', '::after'] as const) {
        const name = getComputedStyle(el, pseudo).animationName;
        if (name && name !== 'none') out.push(`${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}${pseudo ?? ''} → ${name}`);
      }
    }
    return out;
  });
}

for (const path of PAGES) {
  test(`mouvement réduit ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await page.mouse.wheel(0, 1500);
    expect(await animated(page)).toEqual([]);
  });
}

test('mouvement réduit : FlowLine tout allumé, scène silo à l’état final', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/styleguide/');
  await expect(page.locator('main .flow').first()).not.toHaveClass(/is-armed/);
  await page.goto('/');
  await expect(page.locator('[data-silo]')).toHaveAttribute('data-step', '4');
  await expect(page.locator('.silo__step[aria-current="step"]')).toContainText('Le pilote automatique');
  await expect(page.locator('[data-silo]')).not.toHaveClass(/is-auto/);
  // Briques emboîtées, source unique visible, bruit masqué.
  await expect(page.locator('.silo-hub')).toHaveCSS('opacity', '1');
  await expect(page.locator('.silo-chip').first()).toHaveCSS('opacity', '0');
});

test('interrupteur du pied de page : arrête toutes les animations et persiste', async ({ page }) => {
  await page.goto('/');
  // Le réseau du hero s'anime (signaux déplacés par script, ADR-020 et ADR-021).
  await expect(page.locator('.hero')).toHaveClass(/is-flowing/);
  const pause = page.locator('[data-motion-toggle]');
  await expect(pause).toHaveCount(1);
  await expect(pause).toHaveText(/Mettre les animations en pause/);
  await expect(pause).toHaveAttribute('aria-pressed', 'false');
  await pause.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused');
  expect(await animated(page)).toEqual([]);
  await expect(page.locator('.hero')).not.toHaveClass(/is-flowing/);
  await expect(page.locator('.conf-pulse[r]:not([r="0"])')).toHaveCount(0);
  await expect(pause).toHaveText(/Reprendre les animations/);
  await expect(pause).toHaveAttribute('aria-pressed', 'true');
  // La scène silo revient à l'état final et ne défile plus.
  await expect(page.locator('[data-silo]')).toHaveAttribute('data-step', '4');
  await expect(page.locator('[data-silo]')).not.toHaveClass(/is-auto/);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused');
  expect(await animated(page)).toEqual([]);
  await page.locator('[data-motion-toggle]').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'paused');
});

test('hero : plus de mention de marques ni de bouton pause', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.hero');
  await expect(hero.locator('[data-motion-toggle]')).toHaveCount(0);
  await expect(hero).not.toContainText(/aucune affiliation/i);
  await page.goto('/mentions-legales/');
  await expect(page.locator('main')).toContainText(/ni affiliation ni partenariat/i);
});
