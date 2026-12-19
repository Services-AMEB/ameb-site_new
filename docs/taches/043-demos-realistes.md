# Tâche 043 — Démos plus proches des systèmes réellement livrés

- Statut : faite (en attente de revue)
- Branche : `claude/magical-curie-2l5j6q`
- Décisions : ADR-012 (démos simulées), ADR-022 (canevas de flux et styles globaux préfixés)

## Objectif

Demande du propriétaire (2026-12-19), avec trois captures de ses vrais tableaux de bord : les démos « font maquette ». Les rapprocher des systèmes livrés, sans reprendre aucun nom, montant ni pourcentage réel.

1. Flux (`DemoPipeline`, `DemoJourney`) : présentés comme un outil d'automatisation à nœuds (façon n8n ou Zoho Flow) sur un composant commun, `WorkflowCanvas` : déclencheur, actions, délais, conditions Oui / Non, boucles (négociation, rappel de paiement), journal d'exécution avec les sorties de chaque nœud, inspecteur des paramètres, exécution animée ou pas à pas. L'indicateur CRM suit les étapes de vente du propriétaire jusqu'à « Payé ».
2. Tri par IA (`DemoTriage`) : moteur plus fin et explicable (`src/lib/triage.ts`) : dix catégories liées à une étape du CRM et à une équipe, lexique pondéré FR / EN, confiance par catégorie, intention secondaire, négation, langue et ton, entités (nom composé, organisation, références, quantités, dates relatives résolues), échéance distinguée d'une simple date mentionnée; panneau « Pourquoi ce classement » (indices surlignés), fiche CRM, tâche datée, brouillon de réponse dans la langue du message. Toujours local, sans modèle d'IA ni réseau.
3. Tableaux de bord (`DemoDashboard`, `DemoAttribution`) : panneaux repris des tableaux livrés : facturé cumulé par édition et par semaine, dossiers par étape de vente, dépense et clics par mois, dépense par campagne et par plateforme, coût par conversion, ouvertures et clics des infolettres. Vue « Vue d'ensemble / Campagnes » sans JS pour garder la hauteur de la démo.

## Fichiers

`src/components/{WorkflowCanvas,DemoPipeline,DemoJourney,DemoTriage,DemoDashboard,DemoAttribution}.astro`, `src/lib/{flow-model,flow-run,triage,triage-view}.ts`, `src/data/demos/{workflow,pipeline,parcours,triage,tableau,attribution}.json`, `src/i18n/ui.ts` (clés retirées), `tests/demo-{flows,triage,dashboards}.spec.ts`, `tests/unit/triage.test.ts`, `tests/demos.spec.ts` (tests remplacés retirés).

## Critères d'acceptation

- Aucune donnée des captures du propriétaire (nom d'événement, campagnes, montants, pourcentages); « Simulation » / « Données fictives »; aucune requête réseau.
- Canevas affiché seulement s'il tient en entier (requête de conteneur), sinon liste verticale; géométrie proportionnelle à la police; sans JS, état final du scénario coché.
- Tri : noms composés intacts, aucune formule de politesse prise pour un nom, date passée jamais présentée comme échéance; texte saisi toujours échappé.
- Graphiques : aucun `<text>` SVG, données lisibles en tableau, lisibles de 360 à 1280 px.
- Budgets de l'accueil respectés (HTML 50, CSS 30, JS 20 Ko gzip).

## Vérification

```bash
npm run lint && npm run check && npm run build && npm run verify:dist && npm run validate:html && npm test
```
