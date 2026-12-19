# ADR-012 — Assouplissement visuel (modernisation et démos)

- Statut : Accepté (demande du propriétaire, 2026-12-10)
- Contexte : le site doit paraître plus moderne et *démontrer* l'automatisation, l'IA et le marketing, pas seulement les décrire.
- Permis désormais : sections sombres (`--ink-950`, `--ink-900`, accent `--jade-400` sur fond sombre seulement); dégradés subtils linéaires ou radiaux à deux arrêts (`--grad-*`); rayon `--radius-xl`; ombre `--shadow-2`; défilement horizontal **manuel** (scroll-snap) sur mobile; grille « bento ».
- Toujours interdits : photos de banque, 3D, dégradés maillés, grain, glassmorphism, carrousels automatiques, compteurs animés de résultats, chiffres inventés.
- Démos : simulations côté navigateur (aucun appel à un modèle d'IA, aucune donnée envoyée), étiquetées « Simulation » et « Données fictives ». Depuis la tâche 043, inspirées des systèmes réellement livrés (sans nom, montant ni pourcentage réels); depuis la tâche 044, sans nom de personne ni libellé qui permette à un client de s'y reconnaître; canevas de flux : ADR-022.
- Contraste : tout texte sur fond sombre ≥ 4,5:1 (blanc, `--on-dark-2`, `--jade-400`); boutons sur fond sombre en variante claire.
- Budgets inchangés (HTML 50, CSS 30, JS 20 Ko gzip par page); Lighthouse ≥ 95.
- Le brief §4 renvoie à cet ADR.
