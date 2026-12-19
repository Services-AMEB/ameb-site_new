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

  // Premier exemple, rendu au build : appel d'offres. La date limite de dépôt est l'échéance citée,
  // la date des questions est une autre échéance, plus proche : c'est elle qui fixe la tâche.
  await expect(v('category')).toHaveText('Appel d’offres');
  await expect(v('stage')).toContainText('En attente de premier contact');
  await expect(v('contact')).toHaveText('approvisionnement@exemple.ca');
  await expect(v('org')).toHaveText('Organisme fictif');
  await expect(v('team')).toHaveText('Ventes');
  await expect(v('text').locator('mark.k-c').first()).toBeVisible();
  await expect(v('fields').locator('div', { hasText: /^Échéance/ })).toContainText('vendredi 12 mars');
  await expect(v('fields').locator('div', { hasText: 'Autre échéance' })).toContainText('vendredi 26 février');
  await expect(v('fields')).not.toContainText('Date mentionnée');
  await expect(v('reply')).toContainText('Échéance notée : vendredi 12 mars.');
  await expect(v('due')).toContainText('vendredi 26 février');
  // Références insécables (jamais coupées à leur trait d'union)
  await expect(v('fields').locator('.nw')).toHaveText('AO-2027-014');
  await expect(v('reply').locator('.nw')).toHaveText('AO-2027-014');

  // Facture prélevée deux fois : urgente, ton frustré, étape « Payé », comptabilité
  await demo.locator('.dt__msg').nth(2).click();
  await expect(v('category')).toHaveText('Facturation et paiement');
  await expect(v('priority')).toHaveAttribute('data-prio', 'urgent');
  await expect(v('meta')).toContainText('frustré');
  await expect(v('stage')).toContainText('Payé');
  await expect(v('team')).toHaveText('Comptabilité');
  await expect(v('contact')).toHaveText('comptabilite@exemple.ca');
  await expect(v('fields')).toContainText('1 250 $');
  await expect(v('reply')).toContainText(/^Bonjour,/);
  await expect(demo.locator('[data-announce]')).toContainText('Facturation et paiement');

  // Message en anglais sur la page française : brouillon en anglais
  await demo.locator('.dt__msg').nth(1).click();
  await expect(v('category')).toHaveText('Exposant / kiosque');
  await expect(v('meta')).toContainText('Langue : anglais');
  await expect(v('reply')).toHaveAttribute('lang', 'en');
  await expect(v('reply')).toContainText(/^Hello,/);
  await expect(v('contact')).toHaveText('marketing@exemple.ca');
  await expect(v('fields')).toContainText('2 booths');

  // Accès au portail : soutien, attente de retour; le contact est une adresse, pas une personne
  await demo.locator('.dt__msg').nth(3).click();
  await expect(v('category')).toHaveText('Soutien technique');
  await expect(v('stage')).toContainText('Attente de retour');
  await expect(v('contact')).toHaveText('membre.4821@exemple.ca');
  await expect(v('reply')).toContainText(/^Bonjour,/);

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

test('texte libre : nom composé, date de paiement passée, organisation « de la part de »', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-02-08T10:00:00'));
  await page.goto(FR);
  const demo = page.locator('[data-triage]');
  const v = (k: string) => demo.locator(`[data-v="${k}"]`);
  await demo
    .getByLabel('Écrire ma propre demande')
    .fill('Bonjour, je vous écris de la part de Groupe Exemple : nous avons payé la facture F-1033 par virement le 2 février. Pouvez-vous confirmer ?\n— Jean-François Côté');
  await demo.getByRole('button', { name: 'Analyser la demande' }).click();
  await expect(v('category')).toHaveText('Facturation et paiement');
  await expect(v('contact')).toHaveText('Jean-François Côté');
  await expect(v('org')).toHaveText('Groupe Exemple');
  await expect(v('stage')).toContainText('Payé');
  await expect(v('fields').locator('div', { hasText: 'Date mentionnée' })).toContainText('mardi 2 février');
  await expect(v('fields')).not.toContainText('2028');
  await expect(v('fields')).not.toContainText('Échéance');
  await expect(v('reply')).toContainText('Bonjour Jean-François,');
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
  await expect(demo.locator('[data-v="category"]')).toHaveText('Facturation et paiement');
});

test('version anglaise : message en français, brouillon en français', async ({ page }) => {
  await page.goto(EN);
  const demo = page.locator('[data-triage]');
  await expect(demo.locator('[data-v="category"]')).toHaveText('Call for tenders');
  await demo.locator('.dt__msg').nth(1).click();
  await expect(demo.locator('[data-v="category"]')).toHaveText('Exhibitor / booth');
  await expect(demo.locator('[data-v="meta"]')).toContainText('Language: French');
  await expect(demo.locator('[data-v="reply"]')).toHaveAttribute('lang', 'fr');
  await expect(demo.locator('[data-v="reply"]')).toContainText(/^Bonjour,/);
});

test('sans JS : premier exemple analysé, champ libre et approbation masqués', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(FR);
  const demo = page.locator('[data-triage]');
  await expect(demo.locator('[data-v="category"]')).toHaveText('Appel d’offres');
  await expect(demo.locator('[data-v="reply"]')).toContainText(/^Bonjour,/);
  await expect(demo.locator('[data-triage-form]')).toBeHidden();
  await expect(demo.locator('[data-approve]')).toBeHidden();
  await context.close();
});

test('densité : indices repliés, boîte de réception collante sur grand écran', async ({ page }) => {
  await page.goto('/');
  const demo = page.locator('#demo-panel-triage [data-triage]');
  const more = demo.locator('details.dt__more');
  await expect(more).not.toHaveAttribute('open');
  await expect(demo.locator('[data-v="bars"]')).toBeHidden();
  await expect(demo.locator('[data-v="prio"]')).toBeVisible();
  await more.locator('summary').click();
  await expect(demo.locator('[data-v="bars"] li').first()).toBeVisible();
  // En défilant vers les fiches, la boîte de réception reste entière à l'écran, à côté de l'analyse.
  const panel = demo.locator('.dt__panel');
  const top = await panel.evaluate((el) => el.getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => scrollTo(0, y + 400), top);
  const inbox = (await demo.locator('.dt__inbox').boundingBox())!;
  expect((await panel.boundingBox())!.y).toBeLessThan(0);
  expect(inbox.y).toBeGreaterThanOrEqual(0);
  expect(inbox.y + inbox.height).toBeLessThanOrEqual(900);
});

test('axe : résultat d’une analyse (surlignage, barres, fiches)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(FR);
  const demo = page.locator('[data-triage]');
  await demo.locator('.dt__msg').nth(2).click();
  await expect(demo.locator('[data-v="category"]')).toHaveText('Facturation et paiement');
  await demo.locator('details.dt__more summary').click();
  const results = await new AxeBuilder({ page }).include('[data-triage]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const blocking = results.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical');
  expect(blocking.map((x) => `${x.id} : ${x.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
