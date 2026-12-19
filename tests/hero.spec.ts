/** Hero « réseau » en perspective (ADR-021) : scène 3D dessinée en code, étiquettes lisibles, signaux animés par script. */
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Signaux visibles (éléments HTML du calque animé) et leur position (transform). */
const signals = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.conf-live .conf-signal.is-on')].map((el) => el.style.transform));

test('Hero : un réseau en perspective, chemin jade, trois étiquettes tirées du site, aucun logo', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const scene = page.locator('.hero__scene');
  await expect(scene).toHaveAttribute('role', 'img');
  await expect(scene).toHaveAttribute('aria-label', /réseau/);
  // Un vrai réseau : plusieurs rangées de nœuds, ramifications et jonctions, un seul chemin jade.
  expect(await page.locator('.conf-node').count()).toBeGreaterThanOrEqual(15);
  expect(await page.locator('.conf-edge').count()).toBeGreaterThanOrEqual(30);
  const fanIn = await page.evaluate(() => {
    const ins = new Map<string, number>();
    for (const e of document.querySelectorAll<SVGPathElement>('.conf-edge')) ins.set(e.dataset.to ?? '', (ins.get(e.dataset.to ?? '') ?? 0) + 1);
    return [...ins.values()].filter((n) => n > 1).length;
  });
  expect(fanIn).toBeGreaterThanOrEqual(8);
  await expect(page.locator('.conf-layer--sharp .conf-main')).toHaveCount(1);
  await expect(page.locator('.conf-tag')).toHaveText(['Courriel trié par l’IA', 'Fiche client à jour', 'Facture envoyée']);
  await expect(page.locator('.hero :is(.tool, .flow__node, [popover])')).toHaveCount(0);
  await expect(page.locator('.hero .btn--primary')).toHaveCount(1);
  await expect(page.locator('.hero .btn--secondary')).toHaveCount(1);
  const results = await new AxeBuilder({ page }).include('.hero').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))).toEqual([]);
});

test('Hero (EN) : étiquettes traduites', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('.conf-tag')).toHaveText(['Email triaged by AI', 'Customer record updated', 'Invoice sent']);
  await expect(page.locator('.hero__scene')).toHaveAttribute('aria-label', /network/);
});

/** Boîtes visibles des étiquettes et du texte du hero. */
const boxes = (page: Page) =>
  page.evaluate(() => {
    const rect = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    };
    // Le texte tel qu'on le voit : les lignes réelles (pas la boîte du bloc, plus large que les mots); les boutons entiers.
    const lines = [...document.querySelectorAll('.hero__eyebrow, .hero__text h1, .hero__lead')].flatMap((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].map((r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom }));
    });
    const text = [...lines, ...[...document.querySelectorAll('.hero__actions > *')].map(rect)];
    const tags = [...document.querySelectorAll<HTMLElement>('.conf-tag')].filter((el) => el.offsetParent !== null).map(rect);
    return { text, tags, width: document.documentElement.clientWidth };
  });
type Box = { left: number; right: number; top: number; bottom: number };
const overlap = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

for (const path of ['/', '/en/']) {
  for (const [width, height] of [
    [390, 844],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    test(`Hero ${path} à ${width} px : étiquettes dans l'écran, ni sur le texte ni entre elles; boutons sur une rangée dès 640 px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      const { text, tags, width: vw } = await boxes(page);
      expect(tags.length).toBeGreaterThanOrEqual(2);
      for (const [i, tag] of tags.entries()) {
        expect(tag.left).toBeGreaterThanOrEqual(0);
        expect(tag.right).toBeLessThanOrEqual(vw);
        for (const t of text) expect(overlap(tag, t)).toBe(false);
        for (const other of tags.slice(i + 1)) expect(overlap(tag, other)).toBe(false);
      }
      if (width >= 640) {
        const tops = await page.locator('.hero__actions .btn').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
        expect(new Set(tops).size).toBe(1);
      }
    });
  }
}

test('Hero : en mouvement réduit, le réseau s’exécute en fondus (aucun signal ne traverse l’écran)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const hero = page.locator('.hero');
  await expect(hero).toHaveClass(/is-calm/);
  // Les nœuds s'allument l'un après l'autre (opacité seulement)…
  await expect.poll(() => page.locator('.conf-flash.is-hit').count(), { timeout: 6000 }).toBeGreaterThan(0);
  // … mais aucun point ne se déplace.
  expect(await signals(page)).toEqual([]);
  // L'interrupteur du pied de page arrête aussi les fondus.
  await page.locator('[data-motion-toggle]').click();
  await expect(hero).not.toHaveClass(/is-flowing/);
  await expect(page.locator('.conf-flash.is-hit')).toHaveCount(0);
  await page.locator('[data-motion-toggle]').click();
});

test('Hero : le bas de la scène se floute et se fond dans la couleur du fond', async ({ page }) => {
  await page.goto('/');
  const css = await page.evaluate(() => {
    const get = (sel: string) => getComputedStyle(document.querySelector(sel)!);
    return {
      veil: get('.conf-veil').backgroundImage,
      sharp: get('.conf-layer--sharp').maskImage,
      soft: get('.conf-layer--soft').maskImage,
      blur: get('.conf-layer--soft').filter,
    };
  });
  // Voile dans la couleur du fond : à gauche et au bas de la scène (deux dégradés vers la transparence).
  expect(css.veil.match(/linear-gradient/g)?.length).toBe(2);
  expect(css.veil).toMatch(/transparent|rgba\(0, 0, 0, 0\)/);
  // Flou de profondeur dans la bande du bas : le calque net cède la place à sa copie floue.
  expect(css.sharp).toMatch(/linear-gradient/);
  expect(css.soft).toMatch(/linear-gradient/);
  expect(css.blur).toMatch(/blur\(/);
});

test('Hero : compatible Safari — SVG immobile, ce qui bouge n’est jamais sous un masque ni un filtre', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero')).toHaveClass(/is-flowing/);
  // Aucun élément SVG animé, signaux en HTML déplacés par transform.
  await expect(page.locator('.hero svg circle')).toHaveCount(0);
  const tags = await page.locator('.conf-signal').evaluateAll((els) => [...new Set(els.map((el) => el.tagName))]);
  expect(tags).toEqual(['SPAN']);
  await expect.poll(async () => (await signals(page)).some((t) => t.startsWith('translate('))).toBe(true);
  // Correction du propriétaire (rien ne bougeait dans Safari) : aucun ancêtre d'un élément animé n'a de masque ni de filtre.
  const masked = await page.evaluate(() =>
    [...document.querySelectorAll('.conf-signal, .conf-flash')].flatMap((el) => {
      const found: string[] = [];
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const c = getComputedStyle(a);
        if (c.maskImage !== 'none' || c.filter !== 'none') found.push(a.className);
      }
      return found;
    }),
  );
  expect(masked).toEqual([]);
});

test('Hero : les signaux circulent après le chargement, s’arrêtent hors écran et avec l’interrupteur', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.hero');
  await expect(hero).toHaveClass(/is-flowing/);
  // Des signaux se déplacent d'une image à l'autre et allument des nœuds (script : même rendu dans tous les navigateurs).
  await expect.poll(async () => (await signals(page)).length).toBeGreaterThan(0);
  const before = await signals(page);
  await expect.poll(async () => (await signals(page)).join(' ')).not.toBe(before.join(' '));
  await expect.poll(() => page.locator('.conf-flash.is-hit').count(), { timeout: 4000 }).toBeGreaterThan(0);
  // Hors écran : plus rien ne circule.
  await page.locator('#demos').scrollIntoViewIfNeeded();
  await expect(hero).not.toHaveClass(/is-flowing/);
  expect(await signals(page)).toEqual([]);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(hero).toHaveClass(/is-flowing/);
  // Interrupteur du pied de page : tout s'arrête.
  await page.locator('[data-motion-toggle]').click();
  await expect(hero).not.toHaveClass(/is-flowing/);
  expect(await signals(page)).toEqual([]);
  await page.locator('[data-motion-toggle]').click();
});
