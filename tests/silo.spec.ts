/** Scène « Du silo au pilote automatique » (ADR-014, ADR-018) : lecture automatique douce, parallaxe au défilement, aucune commande. */
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const stage = '[data-silo-stage]';
const current = '.silo__step[aria-current="step"]';

/** Fait défiler la page pour que le haut de la scène soit à `offset` px du haut de l'écran. */
async function scrollStageTo(page: Page, offset: number) {
  await page.evaluate(
    ([sel, off]) => {
      const el = document.querySelector(sel as string)!;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (off as number));
    },
    [stage, offset],
  );
}

test('silo : lecture automatique, les briques s’emboîtent toutes seules, puis la boucle repart en fondu', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  const silo = page.locator('[data-silo]');
  // Avant d'arriver à la scène : étape 1 prête, rien ne défile hors écran.
  await expect(silo).toHaveAttribute('data-step', '1');
  await expect(page.locator(current)).toContainText('Le silo');
  await expect(silo).toHaveClass(/is-auto/);
  await expect(silo).not.toHaveClass(/is-playing/);
  await scrollStageTo(page, 200);
  await expect(silo).toHaveClass(/is-playing/);
  await expect(silo).toHaveAttribute('data-step', '2', { timeout: 8000 });
  await expect(silo).toHaveAttribute('data-step', '3', { timeout: 8000 });
  // Étape 3 : briques alignées (aucune rotation), liens tracés, source unique visible.
  const brick = page.locator('.silo-brick').first();
  await expect(brick).toHaveCSS('rotate', /^(none|0deg)$/, { timeout: 4000 });
  await expect(page.locator('.silo-hub')).toHaveCSS('opacity', '1');
  await expect(silo).toHaveAttribute('data-step', '4', { timeout: 8000 });
  await expect(page.locator(current)).toContainText('Le pilote automatique');
  // Fin de la boucle : la scène s'efface, repart de l'étape 1, puis réapparaît (aucun saut à l'écran).
  // Le fondu ne dure que --dur-slow : on l'enregistre dans la page plutôt que d'essayer de l'attraper au vol.
  await page.evaluate(() => {
    const root = document.querySelector('[data-silo]')!;
    new MutationObserver(() => {
      if (root.classList.contains('is-fading')) document.documentElement.dataset.sawFading = 'true';
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  });
  await expect(silo).toHaveAttribute('data-step', '1', { timeout: 14_000 });
  await expect(page.locator('html')).toHaveAttribute('data-saw-fading', 'true');
  await expect(silo).not.toHaveClass(/is-fading/);
  await expect(page.locator('.silo-loop')).toHaveCSS('opacity', '1');
});

test('silo : aucune commande dans la scène, la lecture ne s’arrête pas au clic', async ({ page }) => {
  await page.goto('/');
  const silo = page.locator('[data-silo]');
  await expect(silo.locator('button, input, [tabindex]')).toHaveCount(0);
  await expect(silo.locator('.silo__step')).toHaveCount(4);
  await scrollStageTo(page, 200);
  await expect(silo).toHaveClass(/is-playing/);
  await page.locator('.silo__step').nth(2).click();
  await expect(silo).toHaveClass(/is-auto/);
  await expect(silo).toHaveAttribute('data-step', '2', { timeout: 8000 });
});

/** Animations et transitions en cours dans la scène (hors animations liées au défilement). */
const running = (page: Page) =>
  page.evaluate(
    () =>
      document.getAnimations().filter((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target;
        return a.timeline instanceof DocumentTimeline && a.playState === 'running' && !!target?.closest('[data-silo]');
      }).length,
  );

test('silo : figée tant qu’elle est hors écran, animée une fois visible', async ({ page }) => {
  await page.goto('/');
  const silo = page.locator('[data-silo]');
  // Au chargement, la scène est sous le hero : aucune transition ni boucle ne doit tourner dans le vide
  // (elles occupaient le fil principal pendant l'affichage de la page : Lighthouse à 75 en CI).
  await expect(silo).toHaveClass(/is-offscreen/);
  await page.waitForTimeout(600);
  expect(await running(page)).toBe(0);
  await page.locator(stage).scrollIntoViewIfNeeded();
  await expect(silo).not.toHaveClass(/is-offscreen/);
  await expect.poll(() => running(page)).toBeGreaterThan(0);
  // De retour en haut de page : tout s'arrête de nouveau.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(silo).toHaveClass(/is-offscreen/);
  await expect.poll(() => running(page)).toBe(0);
});

test('silo : parallaxe au défilement, couches à des profondeurs différentes, fondu à l’entrée et à la sortie', async ({ page }) => {
  // Parallaxe pilotée par script (ADR-020) : aucune dépendance à animation-timeline, tous les navigateurs.
  await page.goto('/');
  const read = () =>
    page.evaluate(() => {
      const y = (sel: string) => new DOMMatrix(getComputedStyle(document.querySelector(sel)!).transform).m42;
      return {
        veil: Number(getComputedStyle(document.querySelector('.silo-scene')!).opacity),
        sky: y('.silo-sky'),
        bricks: y('.silo-bricks'),
        noise: y('.silo-noise'),
      };
    });
  const viewport = page.viewportSize()!.height;
  // La scène entre par le bas : encore effacée, premier plan décalé vers le bas, fond vers le haut.
  await scrollStageTo(page, viewport - 4);
  await expect.poll(async () => (await read()).veil).toBeLessThan(0.1);
  const entering = await read();
  expect(entering.bricks).toBeGreaterThan(0);
  expect(entering.noise).toBeGreaterThan(entering.bricks);
  expect(entering.sky).toBeLessThan(0);
  // Au milieu de sa traversée : pleinement visible, couches presque alignées.
  await scrollStageTo(page, 200);
  await expect.poll(async () => (await read()).veil).toBe(1);
  const middle = await read();
  expect(Math.abs(middle.bricks)).toBeLessThan(Math.abs(entering.bricks));
  // En sortant par le haut : elle s'efface, le premier plan file vers le haut.
  await scrollStageTo(page, -400);
  await expect.poll(async () => (await read()).veil).toBeLessThan(0.5);
  expect((await read()).bricks).toBeLessThan(0);
});

test.describe('silo sur téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('silo : le défilement fait avancer les étapes, aucune minuterie, retour en arrière en remontant', async ({ page }) => {
    // Demande du propriétaire : sous 1024 px, la scène avance au défilement plutôt qu'à la minuterie.
    await page.goto('/');
    const silo = page.locator('[data-silo]');
    await expect(silo).not.toHaveClass(/is-auto/);
    // Scène qui entre par le bas : étape 1, et elle n'avance pas toute seule.
    await scrollStageTo(page, 600);
    await expect(silo).toHaveClass(/is-scrolled/);
    await expect(silo).toHaveAttribute('data-step', '1');
    await page.waitForTimeout(4000);
    await expect(silo).toHaveAttribute('data-step', '1');
    await expect(silo).not.toHaveClass(/is-playing/);
    // Plus bas dans la page : étapes 2, 3 puis 4.
    await scrollStageTo(page, 250);
    await expect(silo).toHaveAttribute('data-step', '2');
    await scrollStageTo(page, 120);
    await expect(silo).toHaveAttribute('data-step', '3');
    await scrollStageTo(page, -150);
    await expect(silo).toHaveAttribute('data-step', '4');
    await expect(page.locator(current)).toContainText('Le pilote automatique');
    // La barre de l'étape en cours suit la position de la page.
    await expect
      .poll(() => page.locator(current).evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--step-progress'))))
      .toBe(1);
    // En remontant, la scène revient à l'étape 1.
    await scrollStageTo(page, 600);
    await expect(silo).toHaveAttribute('data-step', '1');
  });

  test('silo : en mouvement réduit, état final et aucun défilement d’étapes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const silo = page.locator('[data-silo]');
    await scrollStageTo(page, 600);
    await expect(silo).toHaveAttribute('data-step', '4');
    await expect(silo).not.toHaveClass(/is-scrolled/);
  });
});

test.describe('silo sans JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('état final affiché, aucune commande', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator(current)).toContainText('Le pilote automatique');
    await expect(page.locator('.silo-hub')).toHaveCSS('opacity', '1');
    await expect(page.locator('[data-silo] button')).toHaveCount(0);
  });
});

for (const step of [1, 2, 3, 4]) {
  test(`silo : contrastes à l'étape ${step}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    // Mouvement réduit : aucune lecture, on pose l'étape comme le ferait le script.
    await page.evaluate((n) => {
      const root = document.querySelector<HTMLElement>('[data-silo]')!;
      root.dataset.step = String(n);
      root.querySelectorAll('.silo__step').forEach((item, k) => {
        if (k === n - 1) item.setAttribute('aria-current', 'step');
        else item.removeAttribute('aria-current');
      });
    }, step);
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
