# ADR-022 — Canevas de flux des démos et styles globaux préfixés

- Statut : Accepté (demande du propriétaire, 2026-12-19, tâche 043). Précise l'ADR-012 (démos simulées). Parcours marketing retiré par le propriétaire (tâche 044) : le canevas ne sert plus qu'à l'appel d'offres.
- Contexte : les démos « appel d'offres au paiement » et « parcours marketing » devaient ressembler à un vrai outil d'automatisation à nœuds (n8n, Zoho Flow), pas à une liste d'étapes.
- Composant : `WorkflowCanvas.astro`. Disposition et liaisons calculées à la compilation (`src/lib/flow-model.ts`), exécution simulée dans le navigateur (`src/lib/flow-run.ts`, aucun appel réseau). Nœuds en boutons HTML, liaisons en SVG, libellés « Oui » / « Non » en HTML positionné.
- Ce canevas est une interface d'outil simulée, pas la signature « le fil » (ADR-017) : liaisons grises, chemin exécuté en jade.
- Taille : le canevas ne s'affiche que s'il tient en entier dans sa fenêtre (`@container wf (min-inline-size: 71rem)`); sinon, les mêmes nœuds en liste verticale. Géométrie en `--wf-u` (rem), donc proportionnelle à la police choisie. Safari d'avant 16 (sans requêtes de conteneur) voit la liste.
- Sans JS : état final du scénario coché; le CSS suit les cases (`:has()`, `data-flag`, `data-vi`).
- Styles globaux : `<style is:global>` permis seulement pour les démos lourdes, avec un préfixe de classe propre au composant (`wf`, `dp`, `dt`), toujours dans `@layer components` ou `@layer motion`. Raison : l'attribut de portée d'Astro sur des centaines d'éléments dépassait le budget HTML de l'accueil.
- Budgets : l'accueil porte toutes les démos. Toute démo modifiée se mesure avec `npm run build` puis `node scripts/check-dist.ts --report`.
