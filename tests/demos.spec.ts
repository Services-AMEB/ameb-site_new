/** Démos simulées (ADR-012) : toutes en onglets sur l'accueil (tâches 039 et 041), une par page de service; aucune requête réseau. */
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
    await expect(page.locator('[data-triage], [data-journey-demo], [data-dashboard], [data-pipeline], [data-attribution]'), key).toHaveCount(1);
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
  await page.goto('/en/services/projects-collaboration/');
  const demo = page.locator('[data-dashboard]');
  const visibleRequests = demo.locator('[data-kpi="requests"]:visible');
  await expect(visibleRequests).toHaveText('46');
  await demo.getByText('30 days').click();
  await expect(visibleRequests).toHaveText('189');
  await demo.getByRole('button', { name: 'Simulate a new request' }).click();
  await expect(visibleRequests).toHaveText('190');
  await expect(demo.locator('[data-feed] li').first()).toContainText('triaged by AI');
});

test('appel d’offres au paiement : le dossier avance jusqu’au paiement, au clavier, sans requête réseau', async ({ page }) => {
  const requests: string[] = [];
  await page.goto('/services/ventes-crm/');
  page.on('request', (r) => requests.push(r.url()));
  const demo = page.locator('[data-pipeline]');
  const stages = demo.locator('[data-stage]');
  const total = await stages.count();
  await expect(stages.first()).toHaveAttribute('aria-current', 'step');
  await expect(demo.locator('[data-event]:visible')).toHaveCount(1);
  const advance = demo.getByRole('button', { name: 'Faire avancer le dossier' });
  await advance.focus();
  await page.keyboard.press('Enter');
  await expect(stages.nth(1)).toHaveAttribute('aria-current', 'step');
  await expect(stages.first()).toHaveAttribute('data-state', 'done');
  await expect(demo.locator('[data-pipeline-announce]')).toContainText('Devis');
  for (let i = 2; i < total; i++) await advance.click();
  await expect(stages.last()).toHaveAttribute('aria-current', 'step');
  await expect(demo.locator('[data-pipeline-progress]')).toContainText('Paiement reçu');
  const restart = demo.getByRole('button', { name: 'Recommencer' });
  await expect(restart).toBeFocused();
  await restart.press('Enter');
  await expect(stages.first()).toHaveAttribute('aria-current', 'step');
  expect(requests).toEqual([]);
});

test('appel d’offres au paiement sans JS : état final, journal complet', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/services/ventes-crm/');
  const demo = page.locator('[data-pipeline]');
  await expect(demo.locator('[data-stage][data-state="done"]')).toHaveCount(await demo.locator('[data-stage]').count());
  await expect(demo.locator('[data-event]:visible')).toHaveCount(await demo.locator('[data-event]').count());
  await expect(demo.locator('[data-advance]')).toBeHidden();
  await context.close();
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

