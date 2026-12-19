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
6. Ajout (demande du propriétaire, même jour, ADR-018) : la scène « Du silo au pilote automatique » s'anime en douceur avec une parallaxe en fondu, sans bouton pour l'arrêter : légende des étapes à la place des boutons radio et de « Rejouer », transitions sans rebond, retour à l'étape 1 en fondu, couches qui glissent à des profondeurs différentes au défilement et scène qui apparaît puis s'efface en fondu. Parallaxe au pointeur retirée.
7. Ajout (demande du propriétaire, même jour, ADR-019) : le plan et les douze logos d'outils du hero sont remplacés par une « confluence » dessinée en code : des flux d'encre qui rejoignent un seul canal jade, trois étiquettes d'automatisations du site, impulsions lentes après le chargement. Référence fournie (composant React « Data Confluence ») réinterprétée sans React, sans lueur ni texte lime.
8. Ajout (demande du propriétaire, même jour, ADR-020) : rien ne bougeait dans Safari, et la confluence ressemblait à un motif répété. Le hero devient un flux à plat façon n8n (dix nœuds, onze liaisons, chemin jade) qui s'exécute par script; tout le mouvement du site (scène silo, révélations, trait des étapes, en-tête) passe par des mécanismes pris en charge par Chrome, Firefox et Safari (plus de `pathLength`, `offset-path` ni `animation-timeline`).
9. Correction (propriétaire, même jour, ADR-021) : le flux à plat ne convenait pas. Le hero reprend la scène 3D de la confluence, avec un motif de réseau (cinq rangées de nœuds qui se ramifient et se rejoignent, chemin jade qui serpente), signaux animés par script.
10. Ajout (propriétaire, même jour, ADR-021) : bas de la scène flouté puis fondu dans la couleur du fond; animation rendue compatible avec Safari (SVG immobile, signaux et nœuds allumés en HTML animés par transform et opacité).
11. Correction (propriétaire : toujours figé dans Safari, réglage de mouvement désactivé; ADR-021) : plus aucun élément animé sous un masque ou un filtre; fondus de bord par un voile dans la couleur du fond; vérifié dans WebKitGTK. En mouvement réduit, le réseau s'exécute en fondus (choix du propriétaire).
12. Cause trouvée dans WebKitGTK (même moteur que Safari) : scripts exécutés avant la feuille de style, durée CSS lue trop tôt (`NaN`), exception de `getPointAtLength(NaN)` qui arrêtait la boucle. Lectures CSS différées avec repli, boucles protégées, sonde `scripts/webkit-probe.py` et test `tests/webkit-timing.spec.ts`.
13. Toujours figé chez le propriétaire : imbrication CSS native (Safari 16.5+) déroulée à la compilation (`vite.build.cssTarget`, Safari 15.4+); panneau « Diagnostic du navigateur » dans le guide de style pour mesurer le problème dans le Safari concerné.
14. Ajout (propriétaire, ADR-018) : scène silo 30 % plus rapide; sous 1024 px, les étapes avancent et reculent au défilement, sans minuterie.

## Fichiers

`src/styles/{tokens,base,components,layout,motion}.css`, `src/components/{Hero,Header,FinalCta,DemoLab,DemoTriage,Footer}.astro`, `src/layouts/{Base,Page}.astro`, `src/views/HomeView.astro`, `src/content/pages/{fr,en}/accueil.md`, `src/content.config.ts` (`hero.proof` retiré), `src/i18n/ui.ts` (`orbit.*` → `tools.*`, `hero.map.meta`, `final.title`), `src/data/integrations.json` (positions retirées, `word`), `src/data/demos/pipeline.json` (`hero`), `public/fonts/sora-*-700.woff2` (retirés), `tests/hero.spec.ts` (remplace `hero-orbit.spec.ts`), `tests/unit/contrast.test.ts`, `docs/decisions/ADR-0{13,14,17,18}*.md`, `CLAUDE.md`. Scène silo : `src/components/SectionSilo.astro`, `src/lib/parallax.ts` (retiré), `tests/silo.spec.ts`, `tests/reduced-motion.spec.ts`. Confluence : `src/components/Hero.astro`, `src/data/integrations.json` et `src/components/icons/brands.ts` (retirés), `docs/decisions/ADR-019-hero-confluence.md`. Flux à plat et compatibilité : `src/components/Hero.astro`, `src/components/SectionSilo.astro`, `src/components/Header.astro`, `src/layouts/Base.astro`, `src/styles/motion.css`, `scripts/check-dist.ts`, `tests/{hero,silo,reduced-motion,scroll-effects}.spec.ts`, `docs/decisions/ADR-020-flux-a-plat-et-mouvement-tous-navigateurs.md`. Réseau en perspective : `src/components/Hero.astro`, `docs/decisions/ADR-021-hero-reseau-en-perspective.md`. Safari : `src/components/SectionSilo.astro`, `scripts/webkit-probe.py`, `tests/webkit-timing.spec.ts`. `astro.config.ts` (`vite.build.cssTarget`), `src/views/StyleguideView.astro` (diagnostic du navigateur).

## Critères d'acceptation

- Aucune lueur, étoile, verre ni dégradé de teinte hors de la scène silo; aucun `text-transform: uppercase` dans `src/`.
- Hero : H1 visible immédiatement, deux boutons sur une rangée dès 640 px, aucun logo d'éditeur; scène 3D en perspective avec un réseau (au moins 15 nœuds, 30 liaisons, 8 jonctions); étiquettes dans l'écran, ni sur le texte ni entre elles, de 390 à 1920 px (FR et EN); signaux après le chargement, arrêtés hors écran, en mouvement réduit et avec l'interrupteur. Bas de la scène flouté et fondu dans le fond; aucun élément SVG animé ni aucun élément animé sous un masque ou un filtre (Safari); fondus seulement en mouvement réduit.
- Compatibilité : aucun `pathLength`, `offset-path`, `animation-timeline` ni `view-timeline` dans `src/`; mouvement vérifié dans Safari sur l'aperçu.
- Contraste ≥ 4,5:1 pour chaque texte sur chaque palier (`tests/unit/contrast.test.ts`); axe sans violation grave.
- Scène silo : aucun bouton ni champ dans la section; lecture en boucle (1 → 4, puis retour en fondu); couches décalées selon leur profondeur et fondu d'entrée et de sortie au défilement; figée hors écran; étape 4 sans mouvement en mouvement réduit, en pause et sans JS. Une étape dure 3,2 s en lecture automatique (dès 1024 px); en dessous, la position de la page fixe l'étape (1 → 4 en descendant, retour en remontant) et rien n'avance tout seul.
- WebKit : `scripts/webkit-probe.py` sans erreur, hero et scène silo animés (pixels qui changent > 0), en mouvement normal comme réduit.
- Captures de référence régénérées en CI (Actions → CI → « Run workflow », case « captures »).

## Vérification
```bash
npm run check && npm run lint && npm test
npm run build && npm run verify:dist
```
