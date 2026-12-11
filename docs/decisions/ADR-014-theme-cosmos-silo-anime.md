# ADR-014 — Thème « cosmos » sur tout le site et scène silo animée

- Statut : Accepté (demande du propriétaire, 2026-12-11). Étend l'ADR-013 (hero) à l'ensemble du site; remplace le §6 du brief.
- Thème sombre par défaut : les jetons sémantiques de `:root` (`--bg`, `--surface`, `--color-text`, `--color-link`…) pointent vers la palette cosmos. La classe `.theme-light` rétablit le thème clair dans une zone (fenêtres des démos simulées : elles imitent une application).
- En-tête en verre sombre (rail de navigation en pastille, transparent en haut de page quand `animation-timeline: scroll()` est pris en charge); le hero et les en-têtes de page (`.page-hero`) se glissent dessous : un seul ciel, sans couture. Utilitaire `.cosmos` (étoiles + horizon) pour les en-têtes de page et l'appel final.
- Verre (`--glass`, `backdrop-filter`) et parallaxe au pointeur désormais permis partout, aux mêmes conditions que l'ADR-013 : pointeur fin seulement, jamais sur un titre ni un texte courant, coupés par `prefers-reduced-motion` et par `html[data-motion="paused"]`.
- Scène silo : une seule scène HTML/SVG pilotée par quatre boutons radio et `:has()` (utilisable sans JS, dans tous les navigateurs récents). Les étapes ne posent que des drapeaux hérités (`--scatter`, `--noise`, `--friction`, `--linked`, `--auto`); les transitions CSS emboîtent les briques. Avec JS : lecture automatique en boucle tant que la scène est à l'écran, arrêtée dès qu'on choisit une étape, bouton « Rejouer ». Plus de section collante de 400 vh ni de `view-timeline` pour cette scène.
- État par défaut (sans JS, mouvement réduit, pause) : étape 4, aucun mouvement. Budget inchangé : scène (HTML + CSS) ≤ 10 Ko gzip.
- Interrupteur des animations : retiré du hero et de la scène à la demande du propriétaire, mais conservé (WCAG 2.2.2) dans le pied de page de toutes les pages (`[data-motion-toggle]`, mémorisé, événement `ameb:motion`).
- Mention des marques de tiers : retirée du hero, déplacée dans « Mentions légales » (FR et EN).
- Contraste : vérifié par axe sur tout le plan du site (texte ≥ 4,5:1 sur fond sombre); `--jade-400` devient la couleur des liens, `--jade-700` celle des boutons.
