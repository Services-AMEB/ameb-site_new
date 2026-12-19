# Tâche 041 — Systèmes réels sur la page Enjeux et deux nouvelles démos

- Statut : faite (en attente de revue)
- Branche : `claude/magical-curie-2l5j6q`
- Décisions : ADR-012 (démos simulées), ADR-016 (modifiée)

## Objectif

Demande du propriétaire (2026-12-19) : rendre le site moins générique à partir de systèmes réellement livrés, sans témoignage, sans nom de client et sans chiffre.

1. Page Enjeux : les trois situations types fictives sont remplacées par deux systèmes livrés, décrits en trois colonnes (« Le parcours couvert », « Ce qu'on a automatisé », « Ce que l'équipe voit ») :
   - de l'appel d'offres au paiement (devis, négociation, signature du contrat, facture, rappels, encaissement, tableaux de bord);
   - publicité et ventes sur un même tableau de bord (médias organiques et payants reliés aux ventes, coût par achat global, modèle prédictif).
2. Deux nouvelles démos simulées, inspirées de ces systèmes, dans les onglets de l'accueil (cinq au total) :
   - `DemoPipeline` (« De l'appel d'offres au paiement ») : un dossier fictif avance d'étape en étape, le journal montre ce qui s'automatise; sans JS, état final;
   - `DemoAttribution` (« Publicité et ventes ») : période et filtre des médias en CSS (sans JS), indicateurs, tableau par média, prévision.
3. Pages de service : Ventes et CRM et Facturation et paiements montrent la démo du pipeline; Tableaux de bord et données, celle de la publicité.

Le travail d'automatisation pour un fournisseur de TI gérées n'est pas décrit (confidentialité d'un client).

## Fichiers

`src/content/situations/{fr,en}/{appel-offres-paiement,publicite-ventes}.md` (les trois anciennes retirées), `src/content.config.ts` (`scope`, `automated`, `visible`), `src/views/EnjeuxView.astro`, `src/content/pages/{fr,en}/{enjeux,accueil}.md`, `src/components/DemoPipeline.astro`, `src/components/DemoAttribution.astro`, `src/data/demos/{pipeline,attribution}.json`, `src/components/DemoLab.astro`, `src/lib/services.ts`, `src/views/ServiceView.astro`, `src/content/services/{fr,en}/{ventes-crm,facturation-paiements,tableaux-de-bord-donnees}.md`, `src/i18n/ui.ts`, `tests/demos.spec.ts`.

## Critères d'acceptation

- Aucun nom de client, aucun chiffre réel; les démos portent « Simulation » ou « Données fictives » et ne font aucun appel réseau.
- Pipeline : avance au clavier jusqu'au paiement, annonce chaque étape, le focus passe à « Recommencer » à la fin; sans JS, toutes les étapes terminées.
- Publicité : période et filtre fonctionnent sans JS; tableau lisible sans défilement de 360 px à 1280 px.
- Accueil : cinq onglets (`DEMO_KEYS`), navigation au clavier.

## Vérification

```bash
npm run lint && npm run check && npm run build && npm run verify:dist && npm test
```
