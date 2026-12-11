# ADR-015 — Captures de référence produites et comparées en CI

- Statut : Accepté (2026-12-11).
- Constat : la CI est en échec sur `main` depuis la première PR. Sur la dernière exécution (fusion de la PR 3), tout passe sauf six comparaisons de `tests/visual.spec.ts` (hauteurs de page et pixels différents) : les captures de référence étaient produites sur un poste dont le rendu des polices n'est pas celui des machines de GitHub. Conséquence : Pa11y CI et Lighthouse CI, placés après Playwright, ne s'exécutaient jamais.
- Décision : les captures appartiennent à un seul environnement, celui de la CI. Le job « captures » de `ci.yml` (lancement manuel, case « captures ») les régénère sur la branche choisie et les pousse; le job « qualite » les compare. Hors CI, `tests/visual.spec.ts` est ignoré (`test.skip(!process.env.CI)`).
- Droits : `contents: write` pour le job « captures » seulement, jamais sur `main`; le jeton n'est utilisé qu'à l'étape de poussée (`persist-credentials: false`). Le job « qualite » reste en lecture seule.
- Lancement manuel sans la case : mêmes vérifications que sur une PR, sur n'importe quelle branche (utile après la poussée du robot, qui ne relance pas la CI).
- Pa11y : axe classe « à vérifier » tout texte posé sur un dégradé (il ne peut pas en mesurer le contraste) et Pa11y en faisait une erreur. `levelCapWhenNeedsReview: "warning"` dans `.pa11yci.json`; les vraies violations restent des erreurs.
- Contrepartie : `tests/unit/contrast.test.ts` calcule le contraste des jetons de texte sur le point le plus clair de chaque fond sombre (dégradés compris). Il a révélé un reflet trop clair sur les briques de la scène silo (3,66:1), corrigé à 4,65:1.
- Décalage de mise en page : les trois polices du premier écran sont préchargées (CLS mesuré à 0 sur les 8 URL de Lighthouse CI, contre 0,045 sur l'accueil).
- Lighthouse CI, enfin exécuté, a donné 75 en performance sur l'accueil : la scène silo s'animait hors écran pendant le chargement. Corrigé à la source (ADR-014), seuil de 95 inchangé.
- Non retenu : tolérance plus large (masquerait de vraies régressions); conteneur Docker local identique à la CI (dépendance et étape de plus pour chaque poste).
