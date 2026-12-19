/**
 * Démos simulées (ADR-012) : toutes en onglets sur l'accueil (tâches 039, 041 et 044), une par page de service; aucune requête réseau.
 * Détail de chaque démo (tâches 043 et 044) : demo-flows.spec.ts (appel d'offres), demo-triage.spec.ts, demo-dashboards.spec.ts.
 */
import { test, expect } from '@playwright/test';
import { PUBLIC_KEYS, ROUTES } from './support/urls.ts';
import { DEMO_KEYS } from '../src/lib/services.ts';

test('accueil : toutes les démos en onglets, au clavier (choix du propriétaire, tâche 039)', async ({ page }) => {
  await page.goto('/');
  const tabs = page.locator('[data-demo-tabs]').getByRole('tab');
  await expect(tabs).toHaveCount(DEMO_KEYS.length);
  const [first, second] = DEMO_KEYS;
  const lastKey = DEMO_KEYS[DEMO_KEYS.length - 1];
  await expect(page.locator(`#demo-panel-${first}`)).toBeVisible();
  await expect(page.locator(`#demo-panel-${second}`)).toBeHidden();
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator(`#demo-panel-${second}`)).toBeVisible();
  await expect(page.locator(`#demo-panel-${first}`)).toBeHidden();
  await page.keyboard.press('End');
  await expect(page.locator(`#demo-panel-${lastKey}`)).toBeVisible();
  await tabs.first().click();
  await expect(page.locator(`#demo-panel-${first}`)).toBeVisible();
});

test('accueil sans JS : toutes les démos visibles, l’une sous l’autre', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('[data-demo-tabs]')).toBeHidden();
  for (const key of DEMO_KEYS) await expect(page.locator(`#demo-panel-${key}`)).toBeVisible();
  await context.close();
});

test('une démo sur chaque page de service', async ({ page }) => {
  for (const key of PUBLIC_KEYS.filter((k) => k.startsWith('services/'))) {
    await page.goto(ROUTES[key].fr);
    await expect(page.locator('[data-triage], [data-dashboard], [data-pipeline], [data-attribution]'), key).toHaveCount(1);
  }
});

test('publicité et ventes : période et filtre des médias, sans JS', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/services/tableaux-de-bord-donnees/');
  const demo = page.locator('[data-attribution]');
  const rows = demo.locator('tbody tr:visible');
  await expect(rows).toHaveCount(6);
  await expect(demo.locator('.da__kpi-value:visible').first()).toHaveText('212');
  await demo.getByText('Trimestre', { exact: true }).click();
  await expect(demo.locator('.da__kpi-value:visible').first()).toHaveText('623');
  await demo.getByText('Payants', { exact: true }).click();
  await expect(rows).toHaveCount(3);
  await expect(demo.locator('tbody tr:visible[data-type="organic"]')).toHaveCount(0);
  await demo.getByText('Organiques', { exact: true }).click();
  await expect(demo.locator('tbody tr:visible[data-type="paid"]')).toHaveCount(0);
  await context.close();
});

