import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addBusinessDays,
  detectLang,
  draftReply,
  extract,
  findDates,
  formatDate,
  highlight,
  normalize,
  triage,
  type ReplyKit,
  type TriageRules,
} from '../../src/lib/triage.ts';
import { typo } from '../../src/lib/typo.ts';
import data from '../../src/data/demos/triage.json' with { type: 'json' };

const rules = data.rules as unknown as TriageRules;
/** Brouillons typographiés dans leur langue, comme le fait le composant. */
const deep = (o: unknown, l: 'fr' | 'en'): unknown =>
  typeof o === 'string' ? typo(o, l) : Object.fromEntries(Object.entries(o as object).map(([k, x]) => [k, deep(x, l)]));
const kits = { fr: deep(data.reply.fr, 'fr'), en: deep(data.reply.en, 'en') } as Record<'fr' | 'en', ReplyKit>;
/** Date de réception fixe des exemples : lundi 8 février 2027. */
const ref = data.inboxDate;
const run = (text: string, at = ref) => triage(text, rules, { ref: at });
const sample = (id: string) => data.samples.find((s) => s.id === id)!.body;

const EXPECTED: Record<string, [category: string, priority: string, stage: string, team: string]> = {
  ao: ['appel-offres', 'normal', 'fournisseur', 'ventes'],
  exposant: ['exposant', 'normal', 'salon', 'evenements'],
  commandite: ['commandite', 'normal', 'rencontre', 'ventes'],
  facturation: ['facturation', 'urgent', 'paye', 'comptabilite'],
  soutien: ['soutien', 'urgent', 'retour', 'soutien'],
  inscription: ['inscription', 'faible', 'facturer', 'evenements'],
};

test('chaque exemple : catégorie, priorité, étape du CRM et équipe, en FR et en EN', () => {
  assert.deepEqual(Object.keys(EXPECTED), data.samples.map((s) => s.id));
  for (const s of data.samples) {
    for (const lang of ['fr', 'en'] as const) {
      const r = run(s.body[lang]);
      assert.deepEqual([r.category, r.priority, r.stage, r.team], EXPECTED[s.id], `${s.id} ${lang}`);
      assert.equal(r.lang, lang, `${s.id} : langue détectée`);
      assert.ok(r.confidence >= 80, `${s.id} ${lang} : confiance ${r.confidence}`);
    }
  }
});

test('chaque étape et chaque équipe ont un libellé, chaque catégorie un brouillon', () => {
  for (const k of Object.keys(data.categories)) {
    const [stage, team] = rules.route[k as keyof typeof rules.route].split(' ');
    assert.ok(data.stages[stage as keyof typeof data.stages], `étape de ${k}`);
    assert.ok(data.teams[team as keyof typeof data.teams], `équipe de ${k}`);
    for (const lang of ['fr', 'en'] as const) assert.ok(kits[lang].cat[k as keyof ReplyKit['cat']], `brouillon ${lang} de ${k}`);
  }
});

test('négation : « pas urgent », « aucune urgence », « no rush » abaissent la priorité', () => {
  assert.equal(run('Bonjour, ce dossier est urgent.').priority, 'urgent');
  assert.equal(run('Bonjour, ce n’est pas urgent, mais pouvez-vous m’envoyer un devis ?').priority, 'faible');
  assert.equal(run('Aucune urgence : j’aimerais un devis pour deux kiosques.').priority, 'faible');
  assert.equal(run('Hi, could you send a quote? No rush.').priority, 'faible');
  const r = run('Pas urgent du tout.');
  const neg = r.signals.find((s) => s.k === 'p')!;
  assert.equal(r.text.slice(neg.s, neg.e), 'Pas urgent', 'le surlignage couvre la négation');
  assert.equal(neg.w, -2);
});

test('plusieurs intentions : devis et rencontre', () => {
  const r = run('Bonjour, pouvez-vous m’envoyer un devis et me proposer une rencontre la semaine prochaine ?');
  assert.equal(r.category, 'devis');
  assert.deepEqual(r.secondary, ['rendez-vous']);
  assert.equal(r.stage, 'rencontre');
  const c = run(sample('commandite').fr);
  assert.deepEqual(c.secondary, ['rendez-vous']);
  assert.match(draftReply(c, kits.fr), /plan de commandite[\s\S]*rencontre/);
});

test('confiance normalisée : la catégorie retenue en tête, « Autre » sans indice suffisant', () => {
  const r = run(sample('commandite').fr);
  assert.equal(r.scores[0]!.c, 'commandite');
  assert.ok(r.scores.reduce((a, s) => a + s.p, 0) <= 101);
  const weak = run('Bonjour, une petite question en passant.');
  assert.equal(weak.category, 'autre');
  const none = run('Bonjour.');
  assert.deepEqual([none.category, none.confidence, none.scores.length], ['autre', 0, 0]);
});

test('le nom de l’expéditeur ne compte pas comme indice (« Daniel Price » n’est pas un prix)', () => {
  const r = run(sample('exposant').en);
  assert.ok(!r.signals.some((s) => s.cat === 'devis'));
});

test('dates relatives résolues depuis la date de réception (lundi 8 février 2027)', () => {
  const iso = (text: string) => findDates(normalize(text), ref).map((d) => d.iso);
  assert.deepEqual(iso('demain'), ['2027-02-09']);
  assert.deepEqual(iso('avant vendredi'), ['2027-02-12']);
  assert.deepEqual(iso('by Friday'), ['2027-02-12']);
  assert.deepEqual(iso("d'ici la fin du mois"), ['2027-02-28']);
  assert.deepEqual(iso('dans 2 semaines'), ['2027-02-22']);
  assert.deepEqual(iso('within 3 days'), ['2027-02-11']);
  assert.deepEqual(iso('la semaine prochaine'), ['2027-02-15']);
  assert.deepEqual(iso('lundi prochain'), ['2027-02-15']);
  assert.deepEqual(iso('le 12 mars à 14 h'), ['2027-03-12']);
  assert.deepEqual(iso('le 1er février'), ['2028-02-01'], 'date passée : l’an prochain');
  assert.deepEqual(iso('2027-03-01'), ['2027-03-01']);
  assert.deepEqual(iso('depuis ce matin, et lundi dernier'), [], 'passé : pas une échéance');
  assert.deepEqual(iso('maintenant 2 kiosques et 3 décisions'), [], 'ni « maintenant » ni « décisions » ne sont des mois');
  assert.deepEqual(iso('mardi 9 février'), ['2027-02-09'], 'jour suivi d’une date : la date fait foi');
  assert.equal(formatDate('2027-02-12', 'fr', ref), 'vendredi 12 février');
  assert.equal(formatDate('2027-03-01', 'fr', ref), 'lundi 1er mars');
  assert.equal(formatDate('2028-02-01', 'en', ref), 'Tuesday, February 1, 2028');
});

test('échéance, priorité et délai de réponse (règle de la démo)', () => {
  const r = run('Bonjour, je dois réserver deux kiosques. Pouvez-vous me répondre d’ici vendredi ?');
  assert.equal(r.due?.iso, '2027-02-12');
  assert.equal(r.taskDue, '2027-02-12', 'tâche : échéance du client');
  assert.equal(run('Pouvez-vous m’envoyer un devis ?').taskDue, '2027-02-09', 'sans échéance, priorité normale : un jour ouvrable');
  assert.equal(run('Pouvez-vous me rappeler demain ?').priority, 'urgent', 'échéance dans un jour');
  const late = run('Facture F-1234 : aucune urgence.');
  assert.equal(late.taskDue, '2027-02-11', 'priorité faible : trois jours ouvrables');
  assert.equal(addBusinessDays('2027-02-12', 1), '2027-02-15', 'vendredi + 1 jour ouvrable = lundi');
  assert.equal(addBusinessDays('2027-02-13', 0), '2027-02-15', 'samedi : prochain jour ouvrable');
  // Texte libre : la date du jour sert de référence.
  assert.equal(run('Réponse demain svp', '2026-12-31').due?.iso, '2027-01-01');
});

test('ton : frustré, neutre, positif', () => {
  assert.equal(run(sample('facturation').fr).tone, 'frustre');
  assert.equal(run('Toujours pas de réponse, c’est inacceptable !!').tone, 'frustre');
  assert.equal(run(sample('ao').fr).tone, 'neutre');
  assert.equal(run(sample('inscription').fr).tone, 'positif');
  assert.equal(run(sample('inscription').en).tone, 'positif');
});

test('langue détectée : le brouillon suit la langue du message', () => {
  assert.equal(detectLang('Hello, could you send us the floor plan?', rules), 'en');
  assert.equal(detectLang('Bonjour, pouvez-vous nous envoyer le plan ?', rules), 'fr');
  const r = run(sample('exposant').en);
  const reply = draftReply(r, kits[r.lang]);
  assert.match(reply, /^Hello Daniel,/);
  assert.match(reply, /2 booths/);
  assert.match(reply, /Friday, February 12/);
});

test('entités : nom, organisation, courriel, téléphone, montants, quantités, références', () => {
  const e = extract(sample('facturation').fr, ref, rules);
  assert.equal(e.name, 'Marc Lefebvre');
  assert.equal(e.org, 'Association Exemple');
  assert.equal(e.phone, '514 555-0187');
  assert.deepEqual(e.amounts, ['1 250 $']);
  assert.deepEqual(e.refs.map((x) => [x.v, x.k]), [['F-2118', 'f']]);
  const ao = extract(sample('ao').fr, ref, rules);
  assert.deepEqual([ao.name, ao.org], ['Nadia Ferland', 'Organisme fictif']);
  assert.deepEqual(ao.refs.map((x) => [x.v, x.k]), [['AO-2027-014', 'ao']]);
  const ex = extract(sample('exposant').fr, ref, rules);
  assert.deepEqual([ex.name, ex.org], ['Daniel Price', 'Plein Air Exemple inc.']);
  assert.deepEqual(ex.quantities, ['2 kiosques', '10 x 10']);
  const sp = extract(sample('soutien').fr, ref, rules);
  assert.deepEqual([sp.name, sp.email], ['Sophie Roy', 'sophie.roy@exemple.ca']);
  const ins = extract(sample('inscription').en, ref, rules);
  assert.deepEqual([ins.name, ins.org, ins.quantities[0]], ['Karim Benali', 'Example Nonprofit', '3 people']);
  const free = extract('Je m’appelle Julie Tremblay, Fondation Exemple. PO 4500123, $1,250.00 ou 514-555-0123 poste 22.', ref, rules);
  assert.deepEqual([free.name, free.org, free.phone], ['Julie Tremblay', 'Fondation Exemple', '514-555-0123 poste 22']);
  assert.deepEqual(free.amounts, ['$1,250.00']);
  assert.deepEqual(free.refs.map((x) => x.k), ['po']);
  assert.equal(extract('Merci ! Bonne journée', ref, rules).name, undefined, 'formule de politesse, pas un nom');
});

test('surlignage : HTML échappé, indices dans des <mark>', () => {
  const html = highlight('<b>Facture</b> & "urgent"', [
    { s: 3, e: 10, k: 'c' },
    { s: 18, e: 24, k: 'p' },
  ]);
  assert.equal(html, '&#60;b&#62;<mark class="k-c">Facture</mark>&#60;/b&#62; &#38; &#34;<mark class="k-p">urgent</mark>&#34;');
  const r = run('<img src=x onerror=alert(1)> facture urgente');
  const out = highlight(r.text, r.signals);
  assert.ok(!out.includes('<img'), out);
  assert.match(out, /<mark class="k-c">facture<\/mark>/);
  assert.ok(highlight('a', [{ s: -1, e: -1, k: 't' }]) === 'a', 'indice sans passage ignoré');
});

test('brouillon personnalisé, typographie française', () => {
  const r = run(sample('facturation').fr);
  const reply = draftReply(r, kits.fr);
  assert.match(reply, /^Bonjour Marc,/);
  assert.match(reply, /excuses/);
  assert.match(reply, /F-2118/);
  assert.match(reply, /L’équipe de la comptabilité$/);
  assert.ok(!/ [;:!?]/.test(reply), 'espaces insécables avant la ponctuation haute');
  const anon = run('Bonjour, une question sur votre infolettre.');
  assert.match(draftReply(anon, kits.fr), /^Bonjour,\n/);
});

test('déterministe et local : même entrée, même résultat', () => {
  const text = sample('commandite').fr;
  assert.deepEqual(run(text), run(text));
});
