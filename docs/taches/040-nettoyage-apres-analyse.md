# Tâche 040 — Nettoyage après l'analyse du site

- Statut : faite (en attente de revue)
- Branche : `claude/magical-curie-2l5j6q`
- Décisions : ADR-011 (guide de style), ADR-016

## Objectif

Corrections approuvées par le propriétaire le 2026-12-19, après l'analyse du site :

1. Article « Sortir d'Excel » : retirer « on ne revend pas de logiciel » et « sans parti pris pour une plateforme », qui contredisaient « Zoho, notre plateforme de prédilection » (FR et EN).
2. Guide de style : introuvable (404) en production; visible dans les aperçus de branche et en dev.
3. Pages légales : date de mise à jour au 18 décembre 2026 (modifiées à la tâche 038).
4. Page Confiance : retrait du comparatif « Avant, et avec ameb », hors sujet sur une page d'engagements.

Décisions du propriétaire consignées (`docs/a-confirmer.md`, `CLAUDE.md`) : pas de prix ni de format du diagnostic, pas de téléphone, de LinkedIn, d'années d'expérience, de certifications ni de témoignages; formulaires reliés plus tard au CRM par Zoho Forms.

## Fichiers

`src/content/blogue/{fr,en}/sortir-d-excel.md`, `worker/index.ts`, `wrangler.jsonc`, `src/content/pages/{fr,en}/{confidentialite,mentions-legales,accessibilite,confiance}.md`, `src/views/ConfianceView.astro`, `src/content.config.ts`, `tests/unit/worker.test.ts`, `tests/interactions.spec.ts`, `docs/a-confirmer.md`, `CLAUDE.md`, ADR-011.

## Critères d'acceptation

- Aucun texte ne dit qu'ameb ne revend pas de logiciel ni qu'elle n'a pas de plateforme de prédilection.
- En production, `/styleguide/` et `/en/styleguide/` répondent 404 avec la page introuvable de leur langue (`tests/unit/worker.test.ts`; vérifié avec `wrangler dev`); en aperçu, la page s'affiche.
- Page Confiance : engagements, renseignements sensibles, responsable de la protection; plus de comparatif. BeforeAfter reste testé dans le guide de style.

## Vérification

```bash
npm run lint && npm run check && npm run build && npm run verify:dist && npm test
```
