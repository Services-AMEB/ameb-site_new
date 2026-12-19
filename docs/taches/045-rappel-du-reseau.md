# Tâche 045 — Rappel du réseau du hero dans l'accueil

- Statut : essai sur l'aperçu (trois variantes, choix du propriétaire attendu)
- Branche : `claude/magical-curie-2l5j6q`

## Objectif

Demande du propriétaire (2026-12-19) : répéter subtilement le graphique du hero dans le reste de l'accueil, en points (effet tramé), avec une parallaxe très légère. Trois variantes à comparer sur l'aperçu, sélecteur `?echo=none|a|b|c` (aperçu seulement, SITE_ENV=dev) :

- A, réseau en pointillés : à droite du titre de chaque section, le réseau éparpillé (liaisons interrompues), puis relié, puis convergent derrière l'appel final; parallaxe légère.
- B, fondus : en haut de chaque section, le sol se dissout en rangées de points; immobile.
- C, explosion : le réseau découpé en fragments qui s'écartent (trois profondeurs, trois vitesses), reformé derrière l'appel final.

La variante retenue remplacera l'essai (composant `EchoNet`, géométrie `src/lib/echo.ts`); les autres et le sélecteur seront retirés avant la PR, et les règles (parallaxe, points) mises à jour dans `CLAUDE.md` et un ADR.
