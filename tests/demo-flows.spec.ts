/**
 * Démos « flux » (WorkflowCanvas, façon n8n / Zoho Flow) : appel d'offres au paiement et parcours marketing.
 * Exécution simulée nœud par nœud, scénarios, inspection d'un nœud, clavier, sans JS, téléphone; aucune requête réseau.
 */
import { test, expect, type Locator, type Page } from '@playwright/test';

const PIPELINE = '/services/ventes-crm/';
const JOURNEY = '/services/marketing-automatise/';

/** Entrées du journal réellement affichées, dans l'ordre (nœud exécuté). */
const executed = (demo: Locator) => demo.locator('[data-log] > li:visible');
const node = (demo: Locator, id: string) => demo.locator(`[data-node="${id}"]`);
const done = async (demo: Locator, id: string) => (await node(demo, id).getAttribute('data-st')) === 'done';

async function track(page: Page) {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  return requests;
}

test.describe('appel d’offres au paiement', () => {
  test('accepté tout de suite, payé à l’échéance : flux complet jusqu’à « Payé », sans requête réseau', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(PIPELINE);
    const requests = await track(page);
    const demo = page.locator('[data-pipeline]');
    await demo.getByRole('button', { name: 'Exécuter le flux' }).click();
    await expect(demo.locator('[data-pipeline-announce]')).toHaveText('Flux terminé : facture payée, étape CRM « Payé ».');
    await expect(demo.locator('[data-stage-name]')).toHaveText('Payé');
    await expect(executed(demo)).toHaveCount(12);
    await expect(executed(demo).last()).toContainText('Marquer payée et mettre à jour le tableau de bord');
    // Ni négociation ni rappel dans ce scénario
    expect(await done(demo, 'tache')).toBe(false);
    expect(await done(demo, 'rappel')).toBe(false);
    await expect(demo.locator('[data-log] > li[data-n="tache"], [data-log] > li[data-n="rappel"]')).toHaveCount(0);
    for (const id of ['ao', 'crm', 'devis', 'envoi', 'attente', 'c1', 'contrat', 'signature', 'facture', 'echeance', 'c2', 'paye']) {
      expect(await done(demo, id), id).toBe(true);
    }
    await expect(demo.locator('[data-stage-bar] [aria-current="step"]')).toHaveText('Payé');
    expect(requests).toEqual([]);
  });

  test('après négociation, paiement en retard : la boucle de négociation et le rappel s’exécutent une fois', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(PIPELINE);
    const requests = await track(page);
    const demo = page.locator('[data-pipeline]');
    await demo.getByText('Après négociation').click();
    await demo.getByText('En retard (un rappel)').click();
    await demo.getByRole('button', { name: 'Exécuter le flux' }).click();
    await expect(demo.locator('[data-stage-name]')).toHaveText('Payé');
    await expect(executed(demo)).toHaveCount(18);
    const log = demo.locator('[data-log]');
    await expect(log.locator('li[data-n="tache"]')).toHaveCount(1);
    await expect(log.locator('li[data-n="attente"]')).toHaveCount(2);
    await expect(log.locator('li[data-n="rappel"]')).toHaveCount(1);
    await expect(log.locator('li[data-n="echeance"]')).toHaveCount(2);
    // Condition : d'abord « Non », puis « Oui » au second passage
    await expect(log.locator('li[data-n="c1"] .wf-chip')).toHaveText(['Non', 'Oui']);
    await expect(log.locator('li[data-n="c2"] .wf-chip')).toHaveText(['Non', 'Oui']);
    // Jours relatifs décalés par la négociation (+3) puis par le rappel (+7)
    await expect(log.locator('li[data-n="contrat"]')).toContainText('Jour 7', { useInnerText: true });
    await expect(log.locator('li[data-n="paye"]')).toContainText('Jour 46', { useInnerText: true });
    await expect(log.locator('li[data-n="c1"]').first()).toContainText('Étape CRM\u00a0: En négociation');
    await expect(log.locator('li[data-n="tache"]')).toContainText('Devis révisé, version 2');
    expect(await done(demo, 'tache')).toBe(true);
    expect(await done(demo, 'rappel')).toBe(true);
    expect(requests).toEqual([]);
  });

  test('exécution animée : nœud en cours, puis annonce de fin', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(PIPELINE);
    const requests = await track(page);
    const demo = page.locator('[data-pipeline]');
    await demo.getByRole('button', { name: 'Exécuter le flux' }).click();
    await expect(demo.locator('[data-pipeline-announce]')).toHaveText('Exécution du flux en cours.');
    await expect(demo.locator('[data-node][data-st="run"]')).toHaveCount(1);
    await expect(executed(demo).first()).toContainText('Appel d’offres reçu');
    await expect(demo.locator('[data-pipeline-announce]')).toHaveText(/Flux terminé/, { timeout: 15_000 });
    await expect(demo.locator('[data-node][data-st="run"]')).toHaveCount(0);
    await expect(executed(demo)).toHaveCount(12);
    expect(requests).toEqual([]);
  });

  test('au clavier : Tab jusqu’à « Exécuter le flux », Entrée; pas à pas annoncé; réinitialiser', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(PIPELINE);
    const demo = page.locator('[data-pipeline]');
    const live = demo.locator('[data-pipeline-announce]');
    await demo.getByRole('radio', { name: 'À l’échéance' }).focus();
    await page.keyboard.press('Tab');
    const run = demo.getByRole('button', { name: 'Exécuter le flux' });
    await expect(run).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(live).toContainText('Flux terminé');

    await page.keyboard.press('Tab');
    const step = demo.getByRole('button', { name: 'Pas à pas' });
    await expect(step).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(executed(demo)).toHaveCount(1);
    await expect(live).toHaveText('Nœud 1 sur 12 exécuté : Jour 0 Appel d’offres reçu');
    await page.keyboard.press('Enter');
    await expect(executed(demo)).toHaveCount(2);
    await expect(live).toContainText('Nœud 2 sur 12 exécuté');
    await expect(demo.locator('[data-stage-name]')).toHaveText('À solliciter');
    await expect(node(demo, 'crm').getByRole('button')).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('Tab');
    await expect(demo.getByRole('button', { name: 'Réinitialiser' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(executed(demo)).toHaveCount(0);
    await expect(demo.locator('[data-log-empty]')).toBeVisible();
    await expect(demo.locator('[data-node][data-st]')).toHaveCount(0);
    await expect(live).toHaveText('Flux réinitialisé. Aucun nœud exécuté.');
  });

  test('inspection d’un nœud : paramètres et dernière sortie', async ({ page }) => {
    await page.goto(PIPELINE);
    const demo = page.locator('[data-pipeline]');
    const quote = node(demo, 'devis').getByRole('button');
    await quote.click();
    await expect(quote).toHaveAttribute('aria-pressed', 'true');
    await expect(node(demo, 'ao').getByRole('button')).toHaveAttribute('aria-pressed', 'false');
    await expect(demo.locator('[data-dtitle]')).toHaveText('Générer le devis');
    const params = demo.locator(`#${await quote.getAttribute('aria-describedby')}`);
    await expect(params).toBeVisible();
    await expect(params).toContainText('Devis de service');
    await expect(demo.locator('[data-out]')).toContainText('D-2041');
    await expect(demo.locator('[data-out]')).toContainText('48\u00a0600\u00a0$ avant taxes');
    // Nœud que le scénario coché n'exécute pas
    await node(demo, 'tache').getByRole('button').click();
    await expect(demo.locator('[data-out-empty]')).toBeVisible();
    await expect(demo.locator('[data-out] dl')).toHaveCount(0);
  });

  test('sans JS : état final du scénario coché, journal prérempli, scénario modifiable', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(PIPELINE);
    const demo = page.locator('[data-pipeline]');
    await expect(demo.locator('[data-tools]')).toBeHidden();
    await expect(executed(demo)).toHaveCount(12);
    await expect(demo.locator('[data-stage-name]')).toHaveText('Payé');
    await expect(node(demo, 'paye').locator('.wf-ok')).toBeVisible();
    await expect(node(demo, 'tache').locator('.wf-ok')).toBeHidden();
    await expect(demo.locator('[data-out]')).toContainText('AO-2026-117');
    await demo.getByText('Après négociation').click();
    await expect(executed(demo)).toHaveCount(15);
    await expect(node(demo, 'tache').locator('.wf-ok')).toBeVisible();
    await expect(demo.locator('[data-log] > li[data-n="contrat"]')).toContainText('Jour 7', { useInnerText: true });
    await context.close();
  });

  test('accueil : la démo s’exécute dans son onglet', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('#demo-tab-pipeline').click();
    const demo = page.locator('#demo-panel-pipeline [data-pipeline]');
    await demo.getByRole('button', { name: 'Exécuter le flux' }).click();
    await expect(demo.locator('[data-stage-name]')).toHaveText('Payé');
    await expect(executed(demo)).toHaveCount(12);
  });
});

test.describe('parcours marketing', () => {
  test('déclencheur et branche oui / non, sans requête réseau', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(JOURNEY);
    const requests = await track(page);
    const demo = page.locator('[data-journey-demo]');
    const titleOf = (id: string) => node(demo, id).locator('.wf-title');
    await expect(titleOf('declencheur')).toHaveText('Nouvel abonné', { useInnerText: true });
    await demo.getByText('Client inactif depuis plusieurs mois').click();
    await expect(titleOf('declencheur')).toHaveText('Client inactif', { useInnerText: true });
    await expect(titleOf('oui1')).toHaveText('Alerte au responsable', { useInnerText: true });
    await expect(demo.getByText('Alex clique dans le courriel')).toBeVisible();

    await demo.getByRole('button', { name: 'Exécuter le flux' }).click();
    await expect(demo.locator('[data-journey-announce]')).toHaveText('Parcours terminé pour Alex.');
    await expect(executed(demo)).toHaveCount(7);
    await expect(demo.locator('[data-log]')).toContainText('Alerte au responsable', { useInnerText: true });
    expect(await done(demo, 'non1')).toBe(false);

    await demo.locator('[data-opens]').uncheck({ force: true });
    await demo.getByRole('button', { name: 'Exécuter le flux' }).click();
    const log = demo.locator('[data-log]');
    await expect(log).toContainText('Préférences de communication', { useInnerText: true });
    await expect(log).not.toContainText('Alerte au responsable', { useInnerText: true });
    await expect(log.locator('li[data-n="condition"] .wf-chip')).toHaveText('Non');
    expect(await done(demo, 'non1')).toBe(true);
    expect(await done(demo, 'oui1')).toBe(false);
    await expect(demo.locator('[data-journey-announce]')).toHaveText('Parcours terminé pour Alex.');
    expect(requests).toEqual([]);
  });

  test('sans JS : le déclencheur change les libellés, la réaction change la branche', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(JOURNEY);
    const demo = page.locator('[data-journey-demo]');
    await expect(executed(demo)).toHaveCount(7);
    await demo.getByText('Inscription à un événement').click();
    await expect(node(demo, 'non1').locator('.wf-title')).toHaveText('Infos pratiques par texto', { useInnerText: true });
    await demo.locator('.dj__switch').click();
    await expect(executed(demo)).toHaveCount(7);
    await expect(demo.locator('[data-log] > li[data-n="non2"]')).toBeVisible();
    await expect(demo.locator('[data-log] > li[data-n="oui2"]')).toBeHidden();
    await context.close();
  });
});

test.describe('téléphone (390 px)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of [PIPELINE, JOURNEY, '/en/services/sales-crm/']) {
    test(`aucun débordement horizontal : ${path}`, async ({ page }) => {
      await page.goto(path);
      const demo = page.locator('[data-pipeline], [data-journey-demo]');
      await demo.getByRole('button', { name: /Exécuter le flux|Run the workflow/ }).click();
      const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(scroll).toBeLessThanOrEqual(client);
      // Liste verticale : pas de canevas SVG, nœuds empilés
      await expect(demo.locator('.wf__svg')).toBeHidden();
    });
  }

  test('accueil : aucun débordement horizontal avec chaque démo flux', async ({ page }) => {
    await page.goto('/');
    for (const key of ['pipeline', 'journey']) {
      await page.evaluate((k) => document.getElementById(`demo-tab-${k}`)?.click(), key);
      await expect(page.locator(`#demo-panel-${key}`)).toBeVisible();
      const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(scroll, key).toBeLessThanOrEqual(client);
    }
  });
});
