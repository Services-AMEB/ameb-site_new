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
  ao: ['appel-offres', 'normal', 'contact', 'ventes'],
  exposant: ['exposant', 'normal', 'contact', 'evenements'],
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
      // Part des indices : nette en tête, jamais saturée.
      assert.ok(r.confidence >= 75 && r.confidence <= 95, `${s.id} ${lang} : confiance ${r.confidence}`);
      // Aucun nom de personne dans les exemples (correction du propriétaire, tâche 044) : le contact est
      // un service ou une adresse générique, jamais un prénom et un nom qui pourraient exister.
      assert.equal(r.entities.name, undefined, `${s.id} ${lang} : nom de personne`);
      assert.match(draftReply(r, kits[r.lang]), /^(?:Bonjour|Hello),\n/, `${s.id} ${lang} : salutation sans nom`);
      assert.ok(r.scores.slice(1).every((x) => x.p * 2 <= r.confidence), `${s.id} ${lang} : ${JSON.stringify(r.scores)}`);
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
  assert.equal(run('Hi, there’s no urgency.').priority, 'faible');
  const en = run('Not urgent at all, whenever.');
  assert.deepEqual([en.priority, en.lang], ['faible', 'en']);
  const r = run('Pas urgent du tout.');
  const neg = r.signals.find((s) => s.k === 'p')!;
  assert.equal(r.text.slice(neg.s, neg.e), 'Pas urgent', 'le surlignage couvre la négation');
  assert.equal(neg.w, -2);
});

test('plusieurs intentions : devis et rencontre', () => {
  const r = run('Bonjour, pouvez-vous m’envoyer un devis et me proposer une rencontre la semaine prochaine ?');
  assert.equal(r.category, 'devis');
  assert.deepEqual(r.secondary, ['rendez-vous']);
  assert.equal(r.stage, 'negociation');
  assert.match(draftReply(r, kits.fr), /devis[\s\S]*Des plages sont ouvertes autour du lundi 15 février/);
});

test('confiance : part des indices, la catégorie retenue en tête, chaque indice dans une barre', () => {
  const r = run('Bonjour, pouvez-vous m’envoyer un devis et me proposer une rencontre la semaine prochaine ?');
  assert.equal(r.scores[0]!.c, 'devis');
  assert.ok(r.scores.reduce((a, s) => a + s.p, 0) <= 100 + r.scores.length / 2);
  // L'intention secondaire a sa barre; chaque catégorie surlignée aussi.
  assert.ok(r.scores.some((x) => x.c === 'rendez-vous' && x.p > 10));
  for (const g of r.signals) if (g.k === 'c') assert.ok(r.scores.some((x) => x.c === g.cat), `${g.cat} sans barre`);
  const ao = run(sample('ao').fr);
  assert.ok(ao.confidence < 95 && ao.scores.every((x) => x.p >= 1), JSON.stringify(ao.scores));
  const weak = run('Bonjour, une petite question en passant.');
  assert.equal(weak.category, 'autre');
  const none = run('Bonjour.');
  assert.deepEqual([none.category, none.confidence, none.scores.length], ['autre', 0, 0]);
});

test('le nom de l’expéditeur ne compte pas comme indice (« Price » n’est pas un prix)', () => {
  const r = run('Hello, could you send us the floor plan?\nThanks,\nPat Price, Example Outdoors Inc.');
  assert.equal(r.entities.name, 'Pat Price');
  assert.ok(!r.signals.some((s) => s.cat === 'devis'));
  // Ni le courriel (« approvisionnement@… », « comptabilite@… ») : jamais un indice surligné dans une adresse
  for (const id of ['ao', 'facturation']) {
    const x = run(sample(id).fr);
    const at = x.text.indexOf(x.entities.email!);
    assert.ok(at > 0 && !x.signals.some((g) => g.s >= at && g.s < at + x.entities.email!.length), id);
  }
});

test('dates relatives résolues depuis la date de réception (lundi 8 février 2027)', () => {
  const iso = (text: string, at = ref) => findDates(normalize(text), at).map((d) => d.iso);
  assert.deepEqual(iso('demain'), ['2027-02-09']);
  assert.deepEqual(iso('avant vendredi'), ['2027-02-12']);
  assert.deepEqual(iso('by Friday'), ['2027-02-12']);
  assert.deepEqual(iso("d'ici la fin du mois"), ['2027-02-28']);
  assert.deepEqual(iso('dans 2 semaines'), ['2027-02-22']);
  assert.deepEqual(iso('within 3 days'), ['2027-02-11']);
  assert.deepEqual(iso('la semaine prochaine'), ['2027-02-15']);
  assert.deepEqual(iso('lundi prochain'), ['2027-02-15']);
  assert.deepEqual(iso('le 12 mars à 14 h'), ['2027-03-12']);
  assert.deepEqual(iso('le 1er février'), ['2027-02-01'], 'date passée de quelques jours : même année');
  assert.deepEqual(iso('le 5 janvier', '2026-12-19'), ['2027-01-05'], 'passée de plus de six mois : l’an prochain');
  assert.deepEqual(iso('le 2 décembre', '2026-12-19'), ['2026-12-02']);
  assert.deepEqual(iso('le 20 avril. Puis le 3 janv. 2028.'), ['2027-04-20', '2028-01-03']);
  const span = findDates(normalize('Le 20 avril. Puis le 3 janv. 2028.'), ref).map((d) => [d.s, d.e]);
  assert.deepEqual(span, [[3, 11], [21, 33]], 'le point final n’est pris qu’après une abréviation');
  assert.deepEqual(iso('2027-03-01'), ['2027-03-01']);
  assert.deepEqual(iso('depuis ce matin, et lundi dernier'), [], 'passé : pas une échéance');
  assert.deepEqual(iso('maintenant 2 kiosques et 3 décisions'), [], 'ni « maintenant » ni « décisions » ne sont des mois');
  assert.deepEqual(iso('mardi 9 février'), ['2027-02-09'], 'jour suivi d’une date : la date fait foi');
  assert.equal(formatDate('2027-02-12', 'fr', ref), 'vendredi 12 février');
  assert.equal(formatDate('2027-03-01', 'fr', ref), 'lundi 1er mars');
  assert.equal(formatDate('2028-02-01', 'en', ref), 'Tuesday, February 1, 2028');
});

test('échéances : marqueur et force; date passée ou simple mention, jamais une échéance', () => {
  const ent = (text: string) => extract(text, ref, rules).dates.map((d) => [d.iso, d.w > 0]);
  assert.deepEqual(ent('Nous avons payé la facture F-1033 par virement le 2 février.'), [['2027-02-02', false]]);
  assert.deepEqual(ent('Payée avant le 2 février.'), [['2027-02-02', false]], 'passée : pas une échéance');
  assert.deepEqual(ent('Nous aimerions vous rencontrer la semaine prochaine.'), [['2027-02-15', false]]);
  assert.deepEqual(ent('Pas de souci pour vendredi.'), [['2027-02-12', false]]);
  assert.deepEqual(ent('Pouvez-vous répondre d’ici vendredi ?'), [['2027-02-12', true]]);
  assert.deepEqual(ent('Réponse demain svp'), [['2027-02-09', true]], '« demain » : échéance sans marqueur');
  assert.deepEqual(ent('Réponse d’ici 2 semaines'), [['2027-02-22', true]]);
  // Appel d'offres : la date limite de dépôt l'emporte sur la date des questions, la plus proche fixe la tâche.
  const ao = run(sample('ao').fr);
  assert.equal(ao.due?.iso, '2027-03-12');
  assert.equal(ao.taskDue, '2027-02-26');
  assert.match(draftReply(ao, kits.fr), /Échéance notée\u00a0: vendredi 12 mars\./);
  assert.equal(run(sample('ao').en).due?.iso, '2027-03-12');
  // Rencontre : une date mentionnée n'est pas « votre échéance ».
  const c = run('Bonjour, nous aimerions vous rencontrer la semaine prochaine pour discuter de notre projet.');
  assert.equal(c.due, undefined);
  assert.equal(c.priority, 'normal');
  const reply = draftReply(c, kits.fr);
  assert.doesNotMatch(reply, /[ÉE]chéance/);
  assert.match(reply, /Des plages sont ouvertes autour du lundi 15 février\./);
  assert.match(draftReply(run('Pouvez-vous déplacer mon rendez-vous de jeudi ?'), kits.fr), /autour du jeudi 11 février/);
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
  assert.match(reply, /^Hello,/);
  assert.match(reply, /2 booths/);
  assert.match(reply, /Friday, February 12/);
});

test('entités : nom, organisation, courriel, téléphone, montants, quantités, références', () => {
  const e = extract(sample('facturation').fr, ref, rules);
  assert.deepEqual([e.name, e.email], [undefined, 'comptabilite@exemple.ca']);
  assert.equal(e.org, 'Association Exemple', 'signature sans nom : organisation trouvée dans les deux dernières lignes');
  assert.equal(e.phone, '514 555-0187');
  assert.deepEqual(e.amounts, ['1 250 $']);
  assert.deepEqual(e.refs.map((x) => [x.v, x.k]), [['F-2118', 'f']]);
  const ao = extract(sample('ao').fr, ref, rules);
  assert.deepEqual([ao.name, ao.org, ao.email], [undefined, 'Organisme fictif', 'approvisionnement@exemple.ca']);
  assert.deepEqual(ao.refs.map((x) => [x.v, x.k]), [['AO-2027-014', 'ao']]);
  const ex = extract(sample('exposant').fr, ref, rules);
  assert.deepEqual([ex.name, ex.org], [undefined, 'Plein Air Exemple inc.']);
  assert.deepEqual(ex.quantities, ['2 kiosques', '10 x 10']);
  const sp = extract(sample('soutien').fr, ref, rules);
  assert.deepEqual([sp.name, sp.email], [undefined, 'membre.4821@exemple.ca']);
  const ins = extract(sample('inscription').en, ref, rules);
  assert.deepEqual([ins.name, ins.org, ins.quantities[0]], [undefined, 'Example Nonprofit', '3 people']);
  const free = extract('Je m’appelle Julie Tremblay, Fondation Exemple. PO 4500123, $1,250.00 ou 514-555-0123 poste 22.', ref, rules);
  assert.deepEqual([free.name, free.org, free.phone], ['Julie Tremblay', 'Fondation Exemple', '514-555-0123 poste 22']);
  assert.deepEqual(free.amounts, ['$1,250.00']);
  assert.deepEqual(free.refs.map((x) => x.k), ['po']);
  assert.equal(extract('Merci ! Bonne journée', ref, rules).name, undefined, 'formule de politesse, pas un nom');
});

test('nom : composés, particules, apostrophes; jamais coupé ni inventé', () => {
  const name = (text: string) => extract(text, ref, rules).name;
  assert.equal(name('Bonjour, voici notre demande.\n— Jean-François Côté'), 'Jean-François Côté');
  assert.equal(name('Merci, Marie-Ève Lavoie'), 'Marie-Ève Lavoie');
  assert.equal(name('Bonjour,\nHélène Bouchard-Desrosiers\nGroupe Exemple'), 'Hélène Bouchard-Desrosiers');
  assert.equal(name('Thanks,\nJohn O’Neil'), 'John O’Neil');
  assert.equal(name('Au plaisir,\nAnne de Tilly, Fondation Exemple'), 'Anne de Tilly');
  assert.equal(name('Je m’appelle Julie Tremblay de la Fondation Exemple.'), 'Julie Tremblay');
  for (const text of [
    'Thanks for the quick reply. Could you send the floor plan?',
    'Merci. Pouvez-vous m’envoyer le plan du salon?',
    'Merci pour votre retour rapide. Lundi nous convient.',
    'Merci, Montréal est parfait pour nous.',
    'Thank you! Microsoft Teams works for us.',
    'Merci,\nCordialement,\nGroupe Exemple',
  ]) {
    const r = run(text);
    assert.equal(r.entities.name, undefined, text);
    assert.match(draftReply(r, kits[r.lang]), /^(?:Bonjour|Hello),\n/, text);
  }
  for (const s of data.samples) {
    for (const lang of ['fr', 'en'] as const) {
      const r = run(s.body[lang]);
      assert.doesNotMatch(draftReply(r, kits[r.lang]).split('\n')[0]!, /[-'’] ?,$/, `${s.id} ${lang}`);
    }
  }
});

test('organisation : signature, « chez », « de la part de », « I work at »', () => {
  const org = (text: string) => extract(text, ref, rules).org;
  assert.equal(org('Bonjour, je vous écris de la part de Groupe Exemple pour une commandite.'), 'Groupe Exemple');
  assert.equal(org('Bonjour, je travaille chez Groupe Exemple et j’aimerais un devis.'), 'Groupe Exemple');
  assert.equal(org('Hi, my name is Anna Lee, I work at Example Foundation. Can we meet?'), 'Example Foundation');
  assert.equal(org('Merci,\nSophie Roy, Association Exemple.'), 'Association Exemple');
  assert.equal(org('Merci,\nPat Price, Plein Air Exemple inc.'), 'Plein Air Exemple inc.');
  assert.equal(org('Bonjour, une question.\n— Service de la comptabilité, Association Exemple'), 'Association Exemple');
  assert.equal(extract('Bonjour, une question.\n— Service de la comptabilité, Association Exemple', ref, rules).name, undefined, 'un service n’est pas un nom');
});

test('lexique : la demande explicite l’emporte sur le sujet; égalités départagées exprès', () => {
  const route = (text: string) => {
    const r = run(text);
    return [r.category, r.secondary, r.stage, r.team];
  };
  assert.deepEqual(route('Bonjour, nous aimerions un devis pour un gala de 200 personnes le 5 juin.'), ['devis', [], 'negociation', 'ventes']);
  assert.deepEqual(route('Hello, we’d like a quote for 200 attendees at our spring gala.'), ['devis', [], 'negociation', 'ventes']);
  assert.deepEqual(route('Avez-vous reçu notre paiement pour le kiosque ?'), ['facturation', [], 'facturer', 'comptabilite']);
  assert.deepEqual(route('Nous n’avons toujours pas reçu notre facture pour le kiosque.'), ['facturation', [], 'facturer', 'comptabilite']);
  assert.deepEqual(route('J’aimerais m’inscrire à votre infolettre.'), ['information', [], 'information', 'ventes']);
  assert.deepEqual(route('Please subscribe me to your newsletter.'), ['information', [], 'information', 'ventes']);
  // Égalité de score : l'ordre du lexique (facturation, devis, soutien, rendez-vous, puis les sujets).
  assert.deepEqual(Object.keys(rules.lexicon).slice(0, 4), ['facturation', 'devis', 'soutien', 'rendez-vous']);
  const tie = run('Une question : le kiosque et la facture.');
  assert.equal(tie.scores[0]!.p, tie.scores[1]!.p);
  assert.equal(tie.category, 'facturation');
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
  assert.match(reply, /^Bonjour,/);
  assert.match(reply, /excuses pour ce désagrément/);
  assert.match(reply, /Échéance notée\u00a0: aujourd’hui\./, 'échéance du jour');
  assert.match(reply, /F-2118/);
  assert.match(reply, /L’équipe de la comptabilité$/);
  assert.ok(!/ [;:!?]/.test(reply), 'espaces insécables avant la ponctuation haute');
  const anon = run('Bonjour, une question sur votre infolettre.');
  assert.match(draftReply(anon, kits.fr), /^Bonjour,\n/);
});

test('déterministe et local : même entrée, même résultat', () => {
  const text = sample('exposant').fr;
  assert.deepEqual(run(text), run(text));
});
