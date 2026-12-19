# Tâche 042 — Passe « unslop » : thème encre et hero « plan du processus »

- Statut : faite (en attente de revue)
- Branche : `claude/wonderful-pascal-4iadhm`
- Décisions : ADR-017 (remplace l'ADR-013 et le décor de l'ADR-014)

## Objectif

Demande du propriétaire (2026-12-19) : retirer l'allure « générée par IA » de l'accueil sans changer ce que dit le site ni l'ordre des sections. Choix du propriétaire : plan du processus à la place des orbes, thème sombre « encre » sans décor, titre précis, scène silo laissée telle quelle.

1. Thème : paliers d'encre teintés de jade, filets à 9 %, jade seul accent; plus d'étoiles, d'horizon, de verre, de lueur ni de dégradé de teinte (en-tête, sections, CTA final, en-têtes de page, onglets, boutons).
2. Hero : texte à gauche, une action principale et une secondaire; à droite, le plan clair « De l'appel d'offres au paiement » (six étapes sur le fil, jours fictifs) et les douze outils en tuiles plates avec leur fiche.
3. Titre : « On structure vos processus, puis on automatise ce qui se répète » / « We structure your processes, then automate what repeats »; sous-titre réécrit à partir des faits de la page; pastille en capitales et ligne de preuve sous les boutons retirées.
4. Typographie : Sora 600 pour les titres (fichiers 700 retirés), Inter 500 pour boutons, liens et onglets; étiquettes en casse de phrase; titres sans point final.
5. Signature « le fil » : aussi sur les trois temps de « Comment ameb vous aide » et sur `Steps`.

## Fichiers

`src/styles/{tokens,base,components,layout,motion}.css`, `src/components/{Hero,Header,FinalCta,DemoLab,DemoTriage,Footer}.astro`, `src/layouts/{Base,Page}.astro`, `src/views/HomeView.astro`, `src/content/pages/{fr,en}/accueil.md`, `src/content.config.ts` (`hero.proof` retiré), `src/i18n/ui.ts` (`orbit.*` → `tools.*`, `hero.map.meta`, `final.title`), `src/data/integrations.json` (positions retirées, `word`), `src/data/demos/pipeline.json` (`hero`), `public/fonts/sora-*-700.woff2` (retirés), `tests/hero.spec.ts` (remplace `hero-orbit.spec.ts`), `tests/unit/contrast.test.ts`, `docs/decisions/ADR-0{13,14,17}*.md`, `CLAUDE.md`.

## Critères d'acceptation

- Aucune lueur, étoile, verre ni dégradé de teinte hors de la scène silo; aucun `text-transform: uppercase` dans `src/`.
- Hero : H1 visible immédiatement, deux boutons sur une rangée dès 1024 px, aucune tuile recouverte de 390 à 1920 px, fiches au clavier (FR et EN), aucune boucle.
- Contraste ≥ 4,5:1 pour chaque texte sur chaque palier (`tests/unit/contrast.test.ts`); axe sans violation grave.
- Captures de référence régénérées en CI (Actions → CI → « Run workflow », case « captures »).

## Vérification
```bash
npm run check && npm run lint && npm test
npm run build && npm run verify:dist
```
