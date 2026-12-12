# Tâche 037 — CI verte : captures de référence, Pa11y, décalage de mise en page

- Statut : faite
- Branche : `claude/magical-curie-2l5j6q`

## Objectif

Faire passer la CI au vert, sans retirer de vérification. Elle est en échec sur `main` depuis la première PR : les captures de référence, produites sur un poste, ne correspondaient pas au rendu des machines de GitHub, et les étapes suivantes (Pa11y CI, Lighthouse CI) ne s'exécutaient donc jamais. Voir l'ADR-015.

## Fichiers

- `.github/workflows/ci.yml` : lancement manuel (`workflow_dispatch`), job « captures » (régénère et pousse les captures sur la branche).
- `tests/visual.spec.ts` : comparaison en CI seulement.
- `tests/visual.spec.ts-snapshots/` : captures produites par la CI.
- `.pa11yci.json` : `levelCapWhenNeedsReview`.
- `tests/unit/contrast.test.ts` (nouveau) : contraste des jetons sur les fonds sombres et les dégradés.
- `src/components/SectionSilo.astro` : reflet des briques emboîtées (contraste du texte blanc); scène figée hors écran (performance au chargement).
- `tests/silo.spec.ts` : test « figée tant qu'elle est hors écran, animée une fois visible ».
- `src/layouts/Base.astro` : préchargement des polices du premier écran.
- `docs/decisions/ADR-015-captures-de-reference-en-ci.md`, `CLAUDE.md`, `README.md`.

## Critères d’acceptation

- Le job « Qualité, build et tests » passe sur la branche, Playwright, Pa11y CI et Lighthouse CI compris.
- Aucun test retiré ni seuil abaissé; la comparaison visuelle reste active en CI.
- Pa11y CI : 66 pages sur 66; Lighthouse CI : ≥ 95 dans les quatre catégories, CLS ≤ 0,05 sur les 8 URL.
- Texte blanc des briques emboîtées ≥ 4,5:1 au point le plus clair.
- Aucune animation ni transition en cours dans la scène silo tant qu'elle est hors écran.

## Vérification
```bash
npm run lint && npm run check && npm run build && npm run verify:dist && npm test
node scripts/serve.ts 4324 & npm run test:a11y
npm run test:lh
```
Puis, sur GitHub : Actions → CI → « Run workflow » sur la branche, d'abord avec la case « captures », ensuite sans.
