# 036 — Thème « cosmos » sur tout le site et scène silo animée

## Objectif
Étendre le style du hero (ADR-013) à tout le site pour un effet d'ensemble : thème sombre par défaut, en-tête et menu en verre sombre, en-têtes de page et appel final « cosmos ». Refaire la section « Du silo au pilote automatique » en scène animée : les briques s'emboîtent toutes seules, avec une parallaxe légère. Retirer du hero le bouton pause et la mention sur les marques. Voir ADR-014.

## Fichiers
- `src/styles/tokens.css` (jetons sémantiques sombres, `.theme-light`, verre, étoiles, durées de scène, parallaxe), `base.css`, `layout.css` (`.cosmos`, `.page-hero`), `components.css`, `motion.css`
- `src/components/Header.astro`, `Footer.astro` (interrupteur des animations), `Hero.astro`, `FinalCta.astro`, `SectionSilo.astro` (réécrit), `src/lib/parallax.ts` (nouveau)
- `src/layouts/Base.astro` (script de l'interrupteur, `theme-color`), `src/layouts/Page.astro`
- Jetons sémantiques dans `Calculator`, `FlowLine`, `LangSwitch`, `DemoLab`, `Quiz`, `BeforeAfter`, `ContactForm`, `Logo` et les vues; `Demo*` en `.theme-light`
- Supprimés : `src/components/SiloScene.astro`, `src/components/icons/Sprite.astro`
- `src/i18n/ui.ts` (`silo.eyebrow`, `silo.replay`, `motion.*`; retrait de `silo.pause`, `silo.play`, `orbit.trademarks`, `silo.kpi*`), `src/content/pages/{fr,en}/mentions-legales.md`, `src/data/integrations.json`
- `scripts/check-dist.ts` (repérage de la nouvelle scène), `tests/silo.spec.ts` (nouveau), `tests/reduced-motion.spec.ts`, `tests/hero-orbit.spec.ts`, captures visuelles
- `docs/decisions/ADR-014-theme-cosmos-silo-anime.md`, `ADR-013`, `docs/brief.md`, `CLAUDE.md`

## Critères d'acceptation
- Toutes les pages sont en thème sombre; les fenêtres de démo restent claires; contrastes conformes (axe sur tout le plan du site).
- Scène silo : lecture automatique 1 → 4 quand elle est à l'écran, briques dispersées puis emboîtées, liens tracés, tableau de bord; choisir une étape arrête la lecture; « Rejouer » la relance.
- Sans JS, en mouvement réduit ou en pause : étape 4 affichée, aucune animation; les étapes restent utilisables (souris, clavier).
- Hero : plus de bouton pause ni de mention sur les marques; aucun orbe recouvert par le texte (1024, 1280, 1920 px); l'horizon ne traverse plus le texte.
- L'interrupteur des animations est dans le pied de page de chaque page, mémorisé; la mention sur les marques est dans « Mentions légales » (FR et EN).
- Budgets respectés (accueil : HTML, CSS, JS; scène ≤ 10 Ko gzip); aucune dépendance ajoutée.

## Vérification
`npm run lint && npm run check && npm run build && npm run verify:dist && npm test`

## À valider par un humain
- Rendu du thème sombre sur un vrai téléphone et sur un écran peu lumineux.
- Durée de chaque étape de la scène (`--dur-stage`, `--dur-stage-last` dans `tokens.css`).
