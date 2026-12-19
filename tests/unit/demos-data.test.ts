/**
 * Données des démos (tâche 044, correction du propriétaire) : inspirées de systèmes livrés, mais sans rien
 * qui permette à un client de s'y reconnaître ni nom de personne. Les libellés propres à ce client sont
 * refusés par check-content (docs/interdits.txt); ici : étapes de vente communes et expéditeurs anonymes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pipeline from '../../src/data/demos/pipeline.json' with { type: 'json' };
import tableau from '../../src/data/demos/tableau.json' with { type: 'json' };
import triage from '../../src/data/demos/triage.json' with { type: 'json' };

/** Étapes de vente simples choisies par le propriétaire, dans l'ordre du processus. */
const STAGES = {
  fr: ['Demande d’information', 'En attente de premier contact', 'Attente de retour', 'En négociation', 'Contrat', 'Signature', 'À facturer', 'Payé'],
  en: ['Information request', 'Awaiting first contact', 'Awaiting reply', 'In negotiation', 'Contract', 'Signature', 'To invoice', 'Paid'],
};

test('mêmes étapes de vente dans le flux, le tableau de bord et le tri', () => {
  for (const lang of ['fr', 'en'] as const) {
    assert.deepEqual(
      pipeline.stages.map((s) => s[lang]),
      STAGES[lang],
      `flux ${lang}`,
    );
    assert.deepEqual(
      tableau.stages.map((s) => s[lang]),
      STAGES[lang],
      `tableau de bord ${lang}`,
    );
    assert.deepEqual(
      Object.values(triage.stages).map((s) => s[lang]),
      STAGES[lang],
      `tri ${lang}`,
    );
  }
});

test('exemples du tri : l’expéditeur est un service ou un rôle, jamais un prénom et un nom', () => {
  for (const s of triage.samples) {
    for (const lang of ['fr', 'en'] as const) {
      const who = s.from[lang].split(' · ')[0]!;
      assert.doesNotMatch(who, /^\p{Lu}\p{Ll}+(?:[-'’]\p{Lu}\p{Ll}+)* \p{Lu}\p{Ll}+/u, `${s.id} ${lang} : « ${who} »`);
    }
  }
});

test('le flux et le tri parlent du même appel d’offres', () => {
  const ref = /AO-\d{4}-\d{3}/.exec(triage.samples[0]!.subject.fr)?.[0];
  assert.ok(ref && pipeline.deal.fr.startsWith(ref), `${ref} / ${pipeline.deal.fr}`);
});
