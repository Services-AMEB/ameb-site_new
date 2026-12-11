# 035 — Hero « orbite des intégrations »

## Objectif
Remplacer le visuel du hero de l'accueil par une scène sombre inspirée d'un composant 21st.dev (« App Integration Celestial Hero »), réécrite en Astro + CSS natif (aucun React, aucun Tailwind) : horizon lumineux, étoiles, sphères de verre portant les logos des outils qu'on relie. Voir ADR-013.

## Fichiers
- `src/components/Hero.astro` (réécrit), `src/components/icons/brands.ts`, `src/data/integrations.json`
- `src/styles/tokens.css` (jetons cosmos, marques, sphères, parallaxe), `src/i18n/ui.ts` (`orbit.*`)
- `src/content.config.ts`, `src/content/pages/{fr,en}/accueil.md` (retrait de `hero.window`)
- `docs/interdits.txt`, `scripts/check-content.ts`, `CLAUDE.md`, `docs/brief.md` (le nom « Zoho » est permis comme outil parmi d'autres)
- `tests/hero-orbit.spec.ts`, `tests/interactions.spec.ts`, captures visuelles de l'accueil

## Critères d'acceptation
- 12 outils, chacun ouvrant une fiche (`popover` natif) : ce qu'on automatise + lien vers le service; utilisable au clavier, fermeture par Échap.
- Le H1 et le sous-titre ne sont ni animés ni déplacés par la parallaxe.
- Aucune animation sous `prefers-reduced-motion: reduce` ni quand `html[data-motion="paused"]`; bouton pause visible.
- Aucun chiffre dans les fiches; mention « marques de commerce, aucune affiliation ».
- Sous 1024 px : grille de sphères sous le texte, sans parallaxe.
- Budgets respectés (HTML, CSS, JS de l'accueil); aucune ressource tierce.

## Vérification
`npm run lint && npm run check && npm run build && npm run verify:dist && npm test`

## À valider par un humain
- Logos Microsoft, Teams et Slack : dessins simplifiés; Rewst : mot-symbole en texte, couleur approximative.
- Usage des marques de tiers (risque accepté par le propriétaire, voir ADR-013).
