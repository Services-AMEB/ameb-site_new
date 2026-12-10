import { test } from 'node:test';
import assert from 'node:assert/strict';
import { triage, classify, extract, type TriageRules } from '../../src/lib/triage.ts';
import data from '../../src/data/demos/triage.json' with { type: 'json' };

const rules = data.rules as TriageRules;

test('chaque exemple est classé dans sa catégorie, en FR et en EN', () => {
  for (const s of data.samples) {
    assert.equal(classify(s.body.fr, rules).category, s.id, `fr : ${s.id}`);
    assert.equal(classify(s.body.en, rules).category, s.id, `en : ${s.id}`);
  }
});

test('priorités : urgent, normal, faible', () => {
  const by = Object.fromEntries(data.samples.map((s) => [s.id, s]));
  assert.equal(classify(by.facturation!.body.fr, rules).priority, 'urgent');
  assert.equal(classify(by.soutien!.body.en, rules).priority, 'urgent');
  assert.equal(classify(by.devis!.body.fr, rules).priority, 'normal');
  assert.equal(classify(by.inscription!.body.fr, rules).priority, 'faible');
  assert.equal(classify(by.inscription!.body.en, rules).priority, 'faible');
});

test('texte libre sans indice : « à qualifier »', () => {
  assert.equal(classify('Bonjour, une petite question en passant.', rules).category, 'autre');
});

test('extraction : courriel, téléphone, montant, date, référence', () => {
  const fr = extract('Facture n° F-2118 de 1 250 $, écrivez à compta@exemple.ca ou au 514 555-0142 avant le 14 mai.');
  assert.equal(fr.email, 'compta@exemple.ca');
  assert.equal(fr.phone, '514 555-0142');
  assert.equal(fr.amount, '1 250 $');
  assert.equal(fr.date, '14 mai');
  assert.equal(fr.reference, 'F-2118');
  const en = extract('Invoice no. F-2118 for $1,250 — no rush, by Friday.');
  assert.equal(en.amount, '$1,250');
  assert.equal(en.reference, 'F-2118');
  assert.equal(en.date, 'by Friday');
});

test('résultat complet', () => {
  const r = triage('Impossible de me connecter depuis ce matin', rules);
  assert.deepEqual([r.category, r.priority], ['soutien', 'urgent']);
});
