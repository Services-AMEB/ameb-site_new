# ADR-018 — Scène silo : lecture douce, parallaxe en fondu, aucune commande

- Statut : Accepté (demande du propriétaire, 2026-12-19). Remplace la partie « commandes et mouvement » de l'ADR-014 pour la scène silo; son décor reste tel quel (ADR-017).
- Demande : une scène animée en douceur, avec une parallaxe en fondu, sans bouton pour arrêter l'animation.
- Commandes retirées : plus de boutons radio ni de bouton « Rejouer »; la liste des quatre étapes devient une légende (`<ol>`, `aria-current="step"`) qui suit la lecture, avec sa barre de progression. Le script pose `data-step` sur la section; sans JS, étape 4.
- Mouvement : une seule courbe (`--ease-in-out`), passages de `--dur-scene` (1,2 s) sans rebond, départs décalés (`--stagger`); plus de secousse ni de pulsation, les silos flottent doucement; à la fin de la boucle, la scène s'efface, repart de l'étape 1 sans mouvement et réapparaît en fondu.
- Parallaxe au défilement (`view-timeline: --silo-stage`, là où `animation-timeline` est pris en charge) : chaque couche glisse selon `--depth` × `--depth-step`, la scène apparaît en fondu à l'entrée et s'efface à la sortie. La parallaxe au pointeur et `src/lib/parallax.ts` sont retirés. Section en `overflow: clip` : en `hidden`, elle deviendrait le conteneur de défilement et la parallaxe resterait immobile.
- Accessibilité (WCAG 2.2.2) : l'interrupteur global du pied de page reste le moyen d'arrêter la lecture (exigence non négociable, CLAUDE.md); mouvement réduit et pause : étape 4, aucun mouvement. La parallaxe ne bouge qu'au défilement.
- Garde-fous inchangés : scène figée hors écran (`.is-offscreen`), libellés en HTML, contraste vérifié à chaque étape (`tests/silo.spec.ts`).
