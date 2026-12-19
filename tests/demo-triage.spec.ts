/**
 * Démo « Tri des demandes par IA » (simulation, ADR-012) : exemples réalistes, texte libre,
 * échéances relatives, surlignage des indices, brouillon approuvé par une personne, aucune requête réseau.
 */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const FR = '/services/ia-appliquee/';
const EN = '/en/services/applied-ai/';

test('exemples : catégorie, étape du CRM, équipe et brouillon, sans requête réseau', async ({ page }) => {
  const requests: string[] = [];
  await page.goto(FR);
  page.on('request', (r) => requests.push(r.url()));
  const demo = page.locator('[data-triage]');
  const v = (k: string) => demo.locator(`[data-v="${k}"]`);

  // Premier exemple, rendu au build : appel d'offres
  await expect(v('category')).toHaveText('Appel d’offres');
  await expect(v('stage')).toContainText('Signature et processus fournisseur');
  await expect(v('team')).toHaveText('Ventes');
  await expect(v('text').locator('mark.k-c').first()).toBeVisible();

  // Facture prélevée deux fois : urgente, ton frustré, étape « Payé », comptabilité
  await demo.locator('.dt__msg').nth(3).click();
  await expect(v('category')).toHaveText('Facturation et paiement');
  await expect(v('priority')).toHaveAttribute('data-prio', 'urgent');
  await expect(v('meta')).toContainText('frustré');
  await expect(v('stage')).toContainText('Payé');
  await expect(v('team')).toHaveText('Comptabilité');
  await expect(v('contact')).toHaveText('Marc Lefebvre');
  await expect(v('fields')).toContainText('1 250 $');
  await expect(v('reply')).toContainText('Bonjour Marc,');
  await expect(demo.locator('[data-announce]')).toContainText('Facturation et paiement');

  // Message en anglais sur la page française : brouillon en anglais
  await demo.locator('.dt__msg').nth(1).click();
  await expect(v('category')).toHaveText('Exposant / kiosque');
  await expect(v('meta')).toContainText('Langue : anglais');
  await expect(v('reply')).toHaveAttribute('lang', 'en');
  await expect(v('reply')).toContainText('Hello Daniel,');
  await expect(v('fields')).toContainText('2 booths');

  // Commandite et rencontre : deux intentions
  await demo.locator('.dt__msg').nth(2).click();
  await expect(v('meta')).toContainText('Aussi : Rendez-vous');
  await expect(v('stage')).toContainText('En attente de rencontre');

  expect(requests).toEqual([]);
});

test('texte libre : échéance relative calculée depuis la date du jour, indices surlignés', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-03T10:00:00'));
  const requests: string[] = [];
  await page.goto(FR);
  page.on('request', (r) => requests.push(r.url()));
  const demo = page.locator('[data-triage]');
  const v = (k: string) => demo.locator(`[data-v="${k}"]`);

  await demo.getByLabel('Écrire ma propre demande').fill('Bonjour, pouvez-vous m’envoyer un devis pour l’impression de nos affiches d’ici vendredi ?\nMerci, Julie Tremblay');
  await demo.getByRole('button', { name: 'Analyser la demande' }).click();

  await expect(v('category')).toHaveText('Devis');
  await expect(v('fields')).toContainText('aujourd’hui, mercredi 3 mars');
  await expect(v('fields')).toContainText('vendredi 5 mars');
  await expect(v('due')).toContainText('vendredi 5 mars');
  await expect(v('due')).toContainText('échéance du client');
  await expect(v('contact')).toHaveText('Julie Tremblay');
  await expect(v('text').locator('mark.k-c', { hasText: 'devis' })).toBeVisible();
  await expect(v('text').locator('mark.k-p', { hasText: 'vendredi' })).toBeVisible();
  await expect(v('prio')).toContainText('échéance dans 2 j');
  await expect(v('reply')).toContainText('Bonjour Julie,');
  await expect(v('reply')).toContainText('vendredi 5 mars');
  await expect(demo.locator('input[type="radio"]:checked')).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('texte libre : négation et « Autre » sans indice', async ({ page }) => {
  await page.goto(FR);
  const demo = page.locator('[data-triage]');
  const field = demo.getByLabel('Écrire ma propre demande');
  const run = demo.getByRole('button', { name: 'Analyser la demande' });

  await field.fill('Aucune urgence : pourriez-vous m’envoyer votre infolettre ?');
  await run.click();
  await expect(demo.locator('[data-v="category"]')).toHaveText('Demande d’information');
  await expect(demo.locator('[data-v="priority"]')).toHaveAttribute('data-prio', 'faible');
  await expect(demo.locator('[data-v="text"] mark.k-p')).toHaveText('Aucune urgence');

  await field.fill('Bonjour.');
  await run.click();
  await expect(demo.locator('[data-v="category"]')).toHaveText('Autre');
  await expect(demo.locator('[data-v="bars"]')).toContainText('aucun indice');
});

test('texte libre : le message est affiché tel quel, jamais interprété comme du HTML', async ({ page }) => {
  await page.goto(FR);
  const demo = page.locator('[data-triage]');
  await demo.getByLabel('Écrire ma propre demande').fill('<img src=x onerror="window.__xss=1"> facture <b>urgente</b>');
  await demo.getByRole('button', { name: 'Analyser la demande' }).click();
  await expect(demo.locator('[data-v="category"]')).toHaveText('Facturation et paiement');
  await expect(demo.locator('[data-v="text"]')).toContainText('<img src=x');
  await expect(demo.locator('[data-v="text"] img, [data-v="text"] b')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
});

test('brouillon : une personne approuve, un nouvel exemple remet l’approbation à zéro', async ({ page }) => {
  await page.goto(FR);
  const demo = page.locator('[data-triage]');
  const approve = demo.getByRole('button', { name: 'Approuver le brouillon' });
  await approve.click();
  await expect(approve).toBeDisabled();
  await expect(demo.locator('[data-approved]')).toBeVisible();
  await expect(demo.locator('[data-approved]')).toContainText('rien n’est envoyé');
  await demo.locator('.dt__msg').nth(4).click();
  await expect(approve).toBeEnabled();
  await expect(demo.locator('[data-approved]')).toBeHidden();
});

test('accueil : exemples au clavier dans l’onglet du tri', async ({ page }) => {
  await page.goto('/');
  const demo = page.locator('#demo-panel-triage [data-triage]');
  const first = demo.locator('input[type="radio"]').first();
  await first.focus();
  await page.keyboard.press('ArrowDown');
  await expect(demo.locator('input[type="radio"]').nth(1)).toBeChecked();
  await expect(demo.locator('[data-v="category"]')).toHaveText('Exposant / kiosque');
  await page.keyboard.press('ArrowDown');
  await expect(demo.locator('[data-v="category"]')).toHaveText('Commandite');
});

test('version anglaise : message en français, brouillon en français', async ({ page }) => {
  await page.goto(EN);
  const demo = page.locator('[data-triage]');
  await expect(demo.locator('[data-v="category"]')).toHaveText('Call for tenders');
  await demo.locator('.dt__msg').nth(1).click();
  await expect(demo.locator('[data-v="category"]')).toHaveText('Exhibitor / booth');
  await expect(demo.locator('[data-v="meta"]')).toContainText('Language: French');
  await expect(demo.locator('[data-v="reply"]')).toHaveAttribute('lang', 'fr');
  await expect(demo.locator('[data-v="reply"]')).toContainText('Bonjour Daniel,');
});

test('sans JS : premier exemple analysé, champ libre et approbation masqués', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(FR);
  const demo = page.locator('[data-triage]');
  await expect(demo.locator('[data-v="category"]')).toHaveText('Appel d’offres');
  await expect(demo.locator('[data-v="reply"]')).toContainText('Bonjour Nadia,');
  await expect(demo.locator('[data-triage-form]')).toBeHidden();
  await expect(demo.locator('[data-approve]')).toBeHidden();
  await context.close();
});

test('axe : résultat d’une analyse (surlignage, barres, fiches)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(FR);
  const demo = page.locator('[data-triage]');
  await demo.locator('.dt__msg').nth(3).click();
  await expect(demo.locator('[data-v="category"]')).toHaveText('Facturation et paiement');
  const results = await new AxeBuilder({ page }).include('[data-triage]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const blocking = results.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical');
  expect(blocking.map((x) => `${x.id} : ${x.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
