# Tâche 039 — Démos en onglets sur l'accueil et aperçu des branches

- Statut : faite (en attente de revue)
- Branche : `claude/magical-curie-2l5j6q`
- Décisions : ADR-016 (modifiée), ADR-011

## Objectif

1. Demande du propriétaire : remettre sur l'accueil toutes les démos en onglets (tri des demandes par IA, parcours marketing, tableau de bord), au choix du visiteur. La tâche 038 n'en gardait qu'une. D'autres démos viendront : l'ajout doit être simple.
2. Pouvoir voir les changements d'une branche en ligne avant la pull request et la fusion.

## Changements

- `src/components/DemoLab.astro` (rétabli et réécrit) : onglets accessibles au clavier (flèches, Début, Fin), une démo affichée à la fois; sans JS, toutes les démos l'une sous l'autre. Liste pilotée par `DEMO_KEYS` (`src/lib/services.ts`) : ajouter une démo = une clé, un composant `Demo*`, une entrée dans `DEMOS` et un libellé `demo.tab.<clé>`.
- Accueil : section « Voyez-le en action » avec les onglets; les pages de service gardent chacune leur démo.
- Aperçus : `"preview_urls": true` dans `wrangler.jsonc` donne une adresse par branche (`https://<branche>-ameb-site-new.<sous-domaine>.workers.dev`); `astro.config.ts` met en préproduction (`noindex`, `robots.txt` « Disallow: / ») tout build Cloudflare d'une branche autre que `main` (`WORKERS_CI_BRANCH`).

## Fichiers

`src/components/DemoLab.astro`, `src/views/HomeView.astro`, `src/content/pages/{fr,en}/accueil.md`, `src/i18n/ui.ts`, `src/lib/services.ts`, `tests/demos.spec.ts`, `wrangler.jsonc`, `astro.config.ts`, `README.md`, `CLAUDE.md`, ADR-011, ADR-016.

## Critères d'acceptation

- Accueil : un onglet par démo (`DEMO_KEYS`), une seule démo visible, navigation au clavier; sans JS, toutes visibles (tests « onglets » et « sans JS »).
- Une démo sur chaque page de service.
- Build d'une branche : `noindex` et `robots.txt` « Disallow: / »; build de `main` : indexable.
- Lighthouse ≥ 95 sur l'accueil (99 mesuré, TBT 0 ms).

## Vérification

```bash
npm run lint && npm run check && npm run build && npm run verify:dist && npm test
WORKERS_CI_BRANCH=essai npm run build && head -2 dist/robots.txt
```
