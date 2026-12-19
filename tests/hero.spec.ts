/** Hero « flux à plat » (ADR-020) : nœuds et liaisons lisibles, flux qui s'exécute par script, partout pareil. */
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const NODES_FR = ['Courriel', 'Formulaire', 'Appel d’offres', 'Tableur', 'Tri par l’IA', 'Fiche client', 'Devis', 'Tâche assignée', 'Tableau de bord', 'Facture'];

test('Hero : un flux à plat, dix nœuds, le chemin jade de l’appel d’offres à la facture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const flow = page.locator('[data-flow]');
  await expect(flow).toHaveAttribute('role', 'img');
  await expect(flow).toHaveAttribute('aria-label', /tri par l’IA/);
  await expect(flow.locator('.flow__label')).toHaveText(NODES_FR);
  await expect(flow.locator('.flow__edge')).toHaveCount(11);
  await expect(flow.locator('.flow__edge.is-main')).toHaveCount(2);
  await expect(flow.locator('.flow__node.is-main')).toHaveCount(3);
  // Aucun logo d'éditeur; une action principale, une secondaire.
  await expect(page.locator('.hero :is(.tool, [popover])')).toHaveCount(0);
  await expect(page.locator('.hero .btn--primary')).toHaveCount(1);
  await expect(page.locator('.hero .btn--secondary')).toHaveCount(1);
  const results = await new AxeBuilder({ page }).include('.hero').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual([]);
});

test('Hero (EN) : libellés traduits', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('.flow__label').first()).toHaveText('Email');
  await expect(page.locator('.flow__label').last()).toHaveText('Invoice');
  await expect(page.locator('[data-flow]')).toHaveAttribute('aria-label', /AI triage/);
});

/** Boîtes des libellés, des nœuds et du texte du hero. */
const boxes = (page: Page) =>
  page.evaluate(() => {
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    return {
      text: [...document.querySelectorAll('.hero__text > *, .hero__actions > *')].map(rect),
      parts: [...document.querySelectorAll('.flow__label, .flow__box')].map(rect),
      width: document.documentElement.clientWidth,
    };
  });
const overlap = (a: DOMRectLike, b: DOMRectLike) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
type DOMRectLike = { left: number; right: number; top: number; bottom: number };

for (const path of ['/', '/en/']) {
  for (const [width, height] of [
    [390, 844],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    test(`Hero ${path} à ${width} px : nœuds et libellés dans l'écran, sans chevauchement; boutons sur une rangée dès 640 px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      const { text, parts, width: vw } = await boxes(page);
      for (const [i, part] of parts.entries()) {
        expect(part.left).toBeGreaterThanOrEqual(0);
        expect(part.right).toBeLessThanOrEqual(vw);
        for (const t of text) expect(overlap(part, t)).toBe(false);
        for (const other of parts.slice(i + 1)) expect(overlap(part, other)).toBe(false);
      }
      if (width >= 640) {
        const tops = await page.locator('.hero__actions .btn').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
        expect(new Set(tops).size).toBe(1);
      }
    });
  }
}

test('Hero : immobile sous prefers-reduced-motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForTimeout(2500);
  await expect(page.locator('.hero')).not.toHaveClass(/is-flowing/);
  await expect(page.locator('.flow__dot')).toHaveCount(0);
  await expect(page.locator('.flow__node.is-hit')).toHaveCount(0);
});

test('Hero : le flux s’exécute après le chargement, s’arrête hors écran et avec l’interrupteur', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.hero');
  await expect(hero).toHaveClass(/is-flowing/);
  // Un élément circule : sa position change d'une image à l'autre, et des nœuds s'allument.
  const where = () => page.locator('.flow__dot').first().evaluate((el) => (el as HTMLElement).style.transform);
  await expect(page.locator('.flow__dot').first()).toBeVisible();
  const a = await where();
  await expect.poll(where).not.toBe(a);
  await expect.poll(() => page.locator('.flow__node.is-hit').count(), { timeout: 4000 }).toBeGreaterThan(0);
  // Hors écran : plus rien ne circule.
  await page.locator('#demos').scrollIntoViewIfNeeded();
  await expect(hero).not.toHaveClass(/is-flowing/);
  await expect(page.locator('.flow__dot')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(hero).toHaveClass(/is-flowing/);
  // Interrupteur du pied de page : tout s'arrête.
  await page.locator('[data-motion-toggle]').click();
  await expect(hero).not.toHaveClass(/is-flowing/);
  await expect(page.locator('.flow__dot')).toHaveCount(0);
  await page.locator('[data-motion-toggle]').click();
});
