# Tâche 044 — Démos sans nom de personne ni vocabulaire du client

- Statut : faite (en attente de revue)
- Branche : `claude/magical-curie-2l5j6q`
- Décisions : ADR-012 (démos simulées), ADR-022 (canevas de flux, parcours retiré)

## Objectif

Correction du propriétaire (2026-12-19) sur les démos de la tâche 043 :

1. Tri par IA : aucun nom de personne (des prénoms et noms plausibles existent toujours). L'expéditeur est un service ou un rôle (« Approvisionnement », « Comptabilité », « Membre du portail »), le contact de la fiche CRM est une adresse générique `@exemple.ca`, le brouillon commence par « Bonjour, ». L'exemple de commandite est retiré (et la catégorie); l'appel d'offres porte sur l'entretien de bâtiments, l'inscription sur une formation.
2. Étapes de vente simplifiées, les mêmes partout : Demande d'information, En attente de premier contact, Attente de retour, En négociation, Contrat, Signature, À facturer, Payé.
3. Flux de l'appel d'offres au paiement : mêmes étapes, même appel d'offres (AO-2027-014) que le premier exemple du tri.
4. Parcours marketing retiré (trop proche du flux de l'appel d'offres) : quatre onglets sur l'accueil; la page Marketing automatisé montre « Publicité et ventes », la page Événements le tri des demandes.
5. Publicité et ventes : campagnes aux noms génériques (aucun nom repris des tableaux du client).
6. Tableau de bord : « Ventes et facturation 2027 », facturé cumulé par année sur 52 semaines, « Occasions de l'année » au lieu des dossiers d'exposants, activité sans kiosque ni commandite.

## Fichiers

`src/data/demos/{triage,pipeline,tableau,attribution}.json`, `src/lib/{triage,triage-view,services,flow-model}.ts`, `src/components/{DemoLab,DemoTriage,DemoDashboard}.astro` (`DemoJourney.astro` et `parcours.json` retirés), `src/views/ServiceView.astro`, `src/content/services/{fr,en}/{marketing-automatise,evenements}.md`, `src/content/pages/{fr,en}/accueil.md`, `src/i18n/ui.ts`, `docs/interdits.txt`, `tests/unit/{triage,demos-data}.test.ts`, `tests/{demos,demo-flows,demo-triage,demo-dashboards}.spec.ts`.

## Critères d'acceptation

- Aucun nom de personne dans les exemples (le moteur n'en trouve aucun; salutation sans nom).
- `check-content` refuse les libellés des tableaux du client (salon des exposants, dossiers exposants, relance exposants, vidéo notoriété, inscriptions FR / EN, commandite, édition, saison).
- Les huit étapes identiques dans le flux, le tableau de bord et le tri (`tests/unit/demos-data.test.ts`).
- Quatre onglets de démo sur l'accueil; une démo par page de service.

## Vérification

```bash
npm run lint && npm run check && npm run build && npm run verify:dist && npm run validate:html && npm test
```
