/**
 * Captures de référence des 4 gabarits (accueil, service, secteur, diagnostic), desktop + mobile.
 *
 * Le rendu (polices, anticrénelage) diffère d'une machine à l'autre : les captures sont produites par
 * le job « captures » de la CI (Actions → CI → Run workflow, case « captures ») et comparées en CI
 * seulement. Des captures produites ailleurs feraient échouer la CI : ne pas en committer.
 */
import { test, expect } from '@playwright/test';

test.skip(!process.env.CI, 'captures de référence : produites et comparées en CI seulement');

const TEMPLATES = {
  accueil: '/',
  service: '/services/ventes-crm/',
  secteur: '/secteurs/evenementiel-associations/',
  diagnostic: '/diagnostic/',
};

for (const [name, path] of Object.entries(TEMPLATES)) {
  test(`visuel ${name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  });
}
