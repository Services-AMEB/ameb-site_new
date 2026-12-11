# Tâche 033 — Refonte visuelle de l’accueil et du gabarit

- Statut : fait
- Branche : `worktree-agent-aa9d1669779915b7f`

## Objectif
Rendre l’accueil plus moderne et plus court sur mobile (ADR-012) : hero affirmé avec « fenêtre d’application », grille bento, rangées défilantes manuelles sur mobile, sections sombres cohérentes avec le pied de page.

## Fichiers
- `src/components/Hero.astro` : fond `--grad-hero`, étiquette `.eyebrow`, H1 `--fs-display` (jamais animé ni `.reveal`), fenêtre d’application (barre à 3 pastilles neutres, `--radius-xl`, `--shadow-2`) contenant le FlowLine et un journal d’activité fictif (étiqueté « Données fictives »), qui suit la lecture du FlowLine en mouvement permis.
- `src/content.config.ts`, `src/content/pages/{fr,en}/accueil.md` : `hero.eyebrow` et `hero.window` (titre, libellés, 3 à 4 lignes horodatées).
- `src/views/HomeView.astro` : bento « Ce qu’on automatise » (Marketing et IA en tuiles larges, Tableaux de bord en tuile haute avec barres décoratives sans donnée, fond `--grad-tile`); rangées défilantes `.rail` pour « Ça vous dit quelque chose ? » (avec `tabindex="0"`, `role="group"`, aucun lien dans les cartes), « Ce qu’on automatise » et « Par secteur »; « Agnostiques, par principe » en `.section--dark`.
- `src/components/SectionSilo.astro` : sous 1024 px, les 4 étapes deviennent une rangée défilante manuelle (scroll-snap, `tabindex="0"`); desktop et bouton pause inchangés; plus de révélation sur les cartes d’étape.
- `src/components/FinalCta.astro`, `src/components/Footer.astro` : `.section--dark` (au lieu de `.strong-band`).
- `src/components/Header.astro` : bordure inférieure qui apparaît au défilement (`animation-timeline: scroll()`, aucun écouteur; visible par défaut).
- `src/styles/components.css` : `.eyebrow` (petites capitales), `.section--dark` (redéfinit les couleurs sémantiques), cartes `--radius-lg`, survol `--shadow-2` sans translation.
- `src/styles/layout.css` : `.bento`, `.rail`.

## Critères d’acceptation
- H1 et sous-titre du hero sans animation ni révélation; aucun auto-défilement.
- Rangées défilantes accessibles au clavier (axe `scrollable-region-focusable` : 0 violation à 390 px, mouvement réduit ou non).
- Texte sur fond sombre : blanc, `--on-dark-2` ou `--jade-400` seulement; bouton `btn--light`.
- Budgets inchangés (accueil : HTML 16,8 · CSS 11,2 · JS 1,3 Ko gzip).

## Vérification
```bash
npm run lint && npm run check && npm run build && npm run verify:dist
npx playwright test tests/a11y.spec.ts tests/reduced-motion.spec.ts tests/i18n.spec.ts --trace off
```
Captures `tests/visual.spec.ts-snapshots` à régénérer après la fusion (le test visuel échoue d’ici là, c’est attendu).
