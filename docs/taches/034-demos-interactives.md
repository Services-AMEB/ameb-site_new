# Tâche 034 — Démos interactives (IA, marketing, tableau de bord)

- Statut : fait
- Branche : `claude/magical-curie-2l5j6q`

## Objectif
Démontrer, et non seulement décrire, nos capacités en IA, en automatisation marketing et en données, par trois simulations côté navigateur (ADR-012).

## Fichiers
- `src/lib/triage.ts` (moteur de tri par règles, partagé client/serveur) + `tests/unit/triage.test.ts`
- `src/data/demos/{triage,parcours,tableau}.json` (exemples et données fictives FR/EN)
- `src/components/DemoTriage.astro`, `DemoJourney.astro`, `DemoDashboard.astro`, `DemoLab.astro`; `src/styles/demos.css`
- `src/views/HomeView.astro` (section « Voyez-le en action » après la scène silo), `src/views/ServiceView.astro` (démo associée : IA appliquée et service client → tri; marketing et événements → parcours; tableaux de bord et ventes-CRM → tableau de bord)
- `src/i18n/ui.ts` (clés `demo.*`, `triage.*`, `journey.*`, `dash.*`)

## Critères d’acceptation
- Aucun appel réseau; « Simulation » et « Données fictives » affichés; aucun chiffre de résultat.
- Sans JS : premier exemple de tri rendu côté serveur; choix du parcours et de la période en CSS (`:has`); les trois démos empilées avec leur titre.
- Clavier : onglets ARIA (flèches, Début, Fin); régions `aria-live="polite"` pour les résultats; données de l’histogramme aussi en tableau.
- Mouvement réduit ou pause : aucune animation, états finaux immédiats.
- Budgets respectés (accueil : JS < 6 Ko gzip).

## Vérification
```bash
npm run check && npm run lint && npm run build && npm run verify:dist && npm test
```
