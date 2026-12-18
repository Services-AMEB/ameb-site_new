/** Démos simulées (ADR-012) : toutes en onglets sur l'accueil (tâche 039), une par page de service; aucune requête réseau. */
import { test, expect } from '@playwright/test';
import { PUBLIC_KEYS, ROUTES } from './support/urls.ts';
import { DEMO_KEYS } from '../src/lib/services.ts';

test('accueil : toutes les démos en onglets, au clavier (choix du propriétaire, tâche 039)', async ({ page }) => {
  await page.goto('/');
  const tabs = page.locator('[data-demo-tabs]').getByRole('tab');
  await expect(tabs).toHaveCount(DEMO_KEYS.length);
  await expect(page.locator('#demo-panel-triage')).toBeVisible();
  await expect(page.locator('#demo-panel-journey')).toBeHidden();
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#demo-panel-journey')).toBeVisible();
  await expect(page.locator('#demo-panel-triage')).toBeHidden();
  await page.keyboard.press('End');
  await expect(page.locator('#demo-panel-dashboard')).toBeVisible();
  await tabs.first().click();
  await expect(page.locator('#demo-panel-triage')).toBeVisible();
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
    await expect(page.locator('[data-triage], [data-journey-demo], [data-dashboard]'), key).toHaveCount(1);
  }
});

test('tri par IA : exemple et texte libre, sans requête réseau', async ({ page }) => {
  const requests: string[] = [];
  await page.goto('/services/ia-appliquee/');
  page.on('request', (r) => requests.push(r.url()));
  const demo = page.locator('[data-triage]');
  await expect(demo.locator('[data-v="category"]')).toHaveText('Demande de devis');
  await demo.locator('.dt__msg').nth(1).click();
  await expect(demo.locator('[data-v="category"]')).toHaveText('Facturation');
  await expect(demo.locator('[data-v="priority"]')).toHaveAttribute('data-prio', 'urgent');
  await expect(demo.locator('[data-announce]')).toContainText('Facturation');
  await demo.getByLabel('Écrire ma propre demande').fill('Bonjour, pouvez-vous déplacer mon rendez-vous de jeudi ?');
  await demo.getByRole('button', { name: 'Analyser la demande' }).click();
  await expect(demo.locator('[data-v="category"]')).toHaveText('Rendez-vous');
  await demo.getByRole('button', { name: 'Approuver le brouillon' }).click();
  await expect(demo.locator('[data-approved]')).toBeVisible();
  expect(requests).toEqual([]);
});

test('parcours marketing : chemin « si non » et journal', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/services/marketing-automatise/');
  const demo = page.locator('[data-journey-demo]');
  await demo.locator('[data-opens]').uncheck({ force: true });
  await demo.locator('[data-run]').click();
  const log = demo.locator('[data-log]');
  await expect(log).toContainText('Relance avec un autre objet');
  await expect(log).not.toContainText('Tâche créée pour les ventes');
  await expect(demo.locator('[data-journey-announce]')).toHaveText('Parcours terminé pour Alex.');
});

test('tableau de bord : période et nouvelle demande', async ({ page }) => {
  await page.goto('/en/services/dashboards-data/');
  const demo = page.locator('[data-dashboard]');
  const visibleRequests = demo.locator('[data-kpi="requests"]:visible');
  await expect(visibleRequests).toHaveText('46');
  await demo.getByText('30 days').click();
  await expect(visibleRequests).toHaveText('189');
  await demo.getByRole('button', { name: 'Simulate a new request' }).click();
  await expect(visibleRequests).toHaveText('190');
  await expect(demo.locator('[data-feed] li').first()).toContainText('triaged by AI');
});
