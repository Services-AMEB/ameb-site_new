# CLAUDE.md — site ameb (Services AMEB inc.)

Site vitrine bilingue (FR d'abord, EN équivalent) : Astro 7 statique, CSS natif, Cloudflare Pages.
Référence : `docs/brief.md` (fait foi) et `docs/plan-implementation.md`. Décisions : `docs/decisions/`.

## Commandes
- `npm run dev` — serveur de développement (formulaires : voir `npm run preview`)
- `npm run build` — compile `dist/` (+ images OG, pages 404)
- `npm run preview` — sert `dist/` + `/api/contact` comme en production (`node scripts/serve.ts`)
- `npm run check` — `astro check` + `check-content` + `check-parity`
- `npm run lint` — ESLint + Stylelint (jetons obligatoires)
- `npm test` — tests unitaires (`node --test`) + Playwright (a11y, privacy, forms, i18n, reduced-motion; captures visuelles comparées en CI seulement)
- `npm run test:a11y` — axe sur tout le plan du site + Pa11y CI (serveur `preview` sur le port 4324)
- `npm run test:lh` — Lighthouse CI mobile (8 URL × 3 passes, passe médiane ≥ 95 ×4, budgets)
- `xvfb-run -a python3.12 scripts/webkit-probe.py <url>` — sonde WebKit (moteur de Safari, via WebKitGTK; installation en tête du fichier) : erreurs JS, état du hero et de la scène silo, pixels qui changent. À lancer avant d'affirmer qu'un mouvement marche dans Safari.
- `npm run verify:dist` — liens, ancres, budgets gzip, H1 unique, parité H2, typographie FR
- `npm run a-confirmer` — régénère `docs/a-confirmer.md` (la CI vérifie qu'il est à jour)
- `npm run cf:dev` — build de préproduction + `wrangler dev` (runtime Cloudflare local; secrets dans `.dev.vars`)
- `npm run deploy:dev` / `npm run deploy` — Worker « ameb-site-dev » (noindex) / « ameb-site » (production)

## Règles absolues (brief §1)
1. Aucun nom de client ni de concurrent, aucun produit de l'éditeur principal (voir `docs/interdits.txt`) dans `src/` ou `public/`. « Zoho » est permis comme outil parmi d'autres (ADR-013) et comme « plateforme de prédilection » (ADR-016), jamais comme partenariat ni affiliation.
2. Aucun chiffre inventé (résultat, taux, délai, prix). Rien d'inachevé à l'écran (ADR-016) : si une information manque, retirer la phrase; `[À CONFIRMER]` n'est qu'un brouillon et `verify:dist` refuse toute page publique qui en affiche un. Inscrire ce qui manque dans `docs/a-confirmer.md` (`npm run a-confirmer`).
3. Le site décrit les problèmes des entreprises et la réponse d'ameb (processus d'abord, outils ensuite), jamais une personne : aucun fondateur nommé (ADR-016).
4. Français québécois, vouvoiement, titres en phrase, aucun emoji; les espaces insécables sont ajoutées par `src/lib/typo.ts` (jamais « : » en dur dans un gabarit : utiliser `colon(lang)` ou `t()`).
5. Chaque page FR a son équivalent EN (mêmes sections, mêmes H2); l'EN n'est jamais plus complet.
6. Couleurs, tailles, espacements, durées : jetons `var(--…)` de `src/styles/tokens.css` uniquement (Stylelint l'impose).
7. Aucune dépendance nouvelle sans justification dans la PR; pas de framework client, pas de Tailwind.
8. Aucune ressource tierce au premier rendu (sauf analytics sans témoins); Turnstile chargé à la première interaction d'un formulaire.

## Organisation
- Une tâche = une branche = une PR, décrite dans `docs/taches/NNN-titre.md` (objectif, fichiers, critères d'acceptation, commandes de vérification).
- Lance `npm run check && npm test` avant de déclarer une tâche terminée (et `npm run build && npm run verify:dist`).
- Toute décision d'architecture → `docs/decisions/ADR-NNN-titre.md` (10 lignes).
- Toute correction humaine devient une règle ici ou un test.

## Où vit quoi
- Textes : `src/content/<collection>/{fr,en}/<clé>.md` (même nom de fichier dans les deux langues, schémas zod dans `src/content.config.ts`); chaînes d'interface : `src/i18n/ui.ts`.
- URL : `src/i18n/routes.ts` (table unique FR ↔ EN; ajouter une page = ajouter une clé). Page retirée : redirection 301 dans `public/_redirects` (testée).
- Plan du site (ADR-016) : Accueil, Enjeux (PME, grandes entreprises, systèmes réellement livrés de `src/content/situations/`, sans client ni chiffre, tâche 041), Approche, Services (quatre familles, `src/lib/services.ts`), Diagnostic, Contact; Outils, Ressources, Confiance et pages légales en pied de page (choix du propriétaire : pas dans le menu).
- Menu (tâche 039) : Enjeux, Approche, Services (sous-menu des quatre familles → `/services/#<famille>`), Démos (→ `/#demos`), bouton de diagnostic; complet dès 1024 px, menu mobile en dessous (`tests/nav.spec.ts`).
- Pages : `src/pages/**` (3 lignes) → vues `src/views/*View.astro` partagées par les deux langues.
- Composants : `src/components/` (SectionSilo = concept A, scène animée à quatre étapes, ADR-014 et ADR-018; FlowLine = B, BeforeAfter = C; Demo* = démos simulées, données dans `src/data/demos/`, ADR-012 : jamais d’appel réseau, toujours « Simulation » / « Données fictives »).
- API : `worker/index.ts` (Cloudflare Workers, `wrangler.jsonc`) ou `functions/api/contact.ts` (Pages) → `src/server/contact.ts` (Turnstile → zod → n8n signé HMAC).
- Styles : `@layer reset, tokens, base, layout, components, utilities, motion`. Styles de composant : toujours dans `@layer components` ou `@layer motion`.
- Thème (ADR-017) : sombre « encre » par défaut (paliers `--bg`, `--bg-alt`, `--surface`, `--surface-2`, `--bg-deep`); n'utiliser que les jetons sémantiques (`--bg`, `--surface`, `--color-text`, `--color-link`, `--color-action`…), jamais `--jade-900` ou `--slate-*` en direct pour du texte. `.theme-light` rétablit le thème clair dans une zone (fenêtres `Demo*`). `.page-hero` : en-tête de page sous l'en-tête (transparent en haut de page).
- Sobriété (ADR-017, passe « unslop ») : profondeur par paliers de surface et filets, jamais de lueur (`text-shadow`, halo), de verre (`backdrop-filter`), d'étoiles ni de dégradé d'une teinte à l'autre; jade est le seul accent, un bouton principal par écran. Titres en Sora 600 (pas de 700), boutons, liens et onglets en Inter 500, étiquettes en casse de phrase sans `text-transform: uppercase` ni espacement. Boutons et onglets : `--radius-control`, jamais en pilule. Les jetons `--glass`, `--glow-soft`, `--stars`, `--grad-band` valent `none` et ne servent plus qu'à la scène silo (décor conservé, mouvement revu par l'ADR-018).
- Signature « le fil » (ADR-017) : ligne jade (`--fil-w`) et nœuds dans le chemin jade du réseau du hero (ADR-021) et les étapes numérotées (accueil, `Steps`), nulle part ailleurs.

## Pièges connus
- Densité (ADR-016) : une page = une histoire (problème → réponse d'ameb → prochaine étape). Trois colonnes au plus, `.points` (filet fin) plutôt que des cartes bordées, un seul bouton d'action par écran.
- Mouvement : état final écrit par défaut; animations sous `prefers-reduced-motion: no-preference`, coupées par `html[data-motion="paused"]`. Seule exception (choix du propriétaire, ADR-021) : en mouvement réduit, le réseau du hero s'exécute en fondus (nœuds qui s'allument, rien ne traverse l'écran); l'interrupteur du pied de page l'arrête aussi.
- Compatibilité (ADR-020, correction du propriétaire : rien ne bougeait dans Safari) : tout mouvement doit avoir le même rendu dans Chrome, Firefox et Safari. Jamais comme seul moyen : `pathLength` et `stroke-dashoffset` négatif (bogues WebKit), `offset-path`, `animation-timeline` / `view-timeline` (absents de Firefox et des Safari d'avant 26). Utiliser : transitions et animations CSS ordinaires, longueurs de tracé réelles, IntersectionObserver, écouteur de défilement passif (une mise à jour par image), getPointAtLength + transform. Un élément créé par script n'a pas l'attribut de portée d'Astro : le styler avec `:global()`. Correction du propriétaire (ADR-021, l'animation du hero restait figée dans Safari alors qu'elle tournait dans WebKitGTK) : jamais d'élément animé (attribut SVG, transform ou opacité) sous un ancêtre en `mask-image` ou en `filter` (Safari, qui compose avec Core Animation, ne le redessine pas); préférer des éléments HTML animés par `transform` et `opacity`, dans un calque sans masque ni filtre, et faire les fondus de bord avec un voile peint dans la couleur du fond (`tests/hero.spec.ts` vérifie les ancêtres). Vérifier dans un vrai moteur WebKit avant de dire « compatible Safari ». Pas de `Array.at` ni de `matchMedia().addEventListener` sans repli (anciens Safari). WebKit exécute les scripts de module avant d'appliquer la feuille de style (mesuré : `--dur-loop` vide à l'état « interactive ») : ne jamais lire un jeton CSS, une taille ou une position au démarrage d'un script sans relecture au moment de s'en servir et sans valeur de repli; WebKit lève une exception sur `getPointAtLength(NaN)` là où Chromium l'accepte : vérifier `Number.isFinite` et protéger chaque boucle d'animation par `try / finally` (`tests/webkit-timing.spec.ts` reproduit ce minutage).
- `html[data-motion="paused"]` coupe toute animation (interrupteur `[data-motion-toggle]` du pied de page, mémorisé, événement `ameb:motion`). Ne pas le supprimer : exigence WCAG 2.2.2. Il n'a pas sa place dans le hero ni dans la scène silo (demande du propriétaire) : aucune commande dans la scène silo, ni bouton ni étape à cliquer (ADR-018).
- Démos de l'accueil (tâches 039 et 041, choix du propriétaire) : toutes en onglets dans `DemoLab` (tri par IA, appel d'offres au paiement, parcours marketing, publicité et ventes, tableau de bord), une visible à la fois; ne pas les réduire à une seule. Ajouter une démo : clé dans `DEMO_KEYS` (`src/lib/services.ts`), composant `Demo*`, entrée dans `DEMOS` de `DemoLab.astro`, libellé `demo.tab.<clé>`.
- Décisions du propriétaire (2026-12-19) : ne pas afficher ni proposer de prix ou de format du diagnostic, de téléphone, de LinkedIn, d'années d'expérience, de certifications ni de témoignages ou cas clients. Les formulaires seront reliés au CRM par Zoho Forms une fois le site terminé : ne pas configurer Turnstile ni n8n d'ici là.
- Guide de style (`/styleguide/`) : outil interne, 404 en production (Worker, ADR-011), visible en aperçu; FlowLine et BeforeAfter n'y vivent plus que pour les tests.
- Aperçu d'une branche avant la PR : chaque poussée est publiée par Cloudflare sur `https://<branche, « / » → « - »>-ameb-site-new.mute-snow-ddc6.workers.dev` (`preview_urls`, ADR-011), en `noindex`. Donner cette adresse au propriétaire avant de proposer une PR.
- Jamais de révélation (`.reveal`) sur le H1, le sous-titre du hero ni la première section sous l'en-tête.
- Libellés de schéma : HTML positionné avec un fond propre (contraste vérifiable par axe), jamais de `<text>` SVG.
- Scène silo (ADR-018) : le script pose `data-step` sur la section et `aria-current="step"` sur la légende; les étapes ne posent que des drapeaux (`--scatter`, `--noise`, `--friction`, `--linked`, `--auto`); état par défaut = étape 4 (sans JS, mouvement réduit, pause). Lecture en boucle sans commande, passages doux (`--ease-in-out`, `--dur-scene`, jamais de rebond ni de secousse), retour à l'étape 1 en fondu (`.is-fading`, `.is-reset`).
- Rien ne s'anime hors écran : la scène silo est figée (`.is-offscreen`, ni transition ni boucle) tant qu'elle n'est pas visible. Animée dans le vide au chargement, elle occupait le fil principal et faisait tomber Lighthouse à 75 sur l'accueil en CI (test « figée tant qu'elle est hors écran »). Même règle pour toute nouvelle scène animée sous la ligne de flottaison.
- Hero (ADR-021, correction du propriétaire : garder la scène 3D en perspective, ne jamais la remplacer par un schéma à plat; aucun logo d'éditeur) : réseau sur un sol en perspective, calculé dans `Hero.astro` (nœuds `NODES`, liaisons `LINKS`, chemin jade `MAIN`), derrière le texte dès 1024 px, sous le texte en dessous. Le motif reste un réseau (plusieurs rangées, ramifications et jonctions), pas un canal unique nourri par des affluents. Rien à gauche au-dessus des boutons. Bas de la scène flouté puis fondu dans la couleur du fond (demande du propriétaire) : dessin immobile en calque net et copie floue (`--blur-depth`) fondus par masque, voile `.conf-veil` dans la couleur du fond à gauche et en bas. Ce qui bouge vit dans `.conf-live` (aucun masque ni filtre sur ses ancêtres) : signaux `.conf-signal` (transform, flou propre `.is-soft` / `.is-softer` dans la bande du bas) et nœuds allumés `.conf-flash` (opacité), après le chargement (ou 3 s au plus), en pause hors écran, onglet caché et pause; fondus seulement en mouvement réduit (`.is-calm`). Étiquettes dans l'écran, ni sur les lignes de texte ni entre elles, de 390 à 1920 px; la plus éloignée seulement dès 1280 px; deux boutons sur une rangée dès 640 px (`tests/hero.spec.ts`).
- Parallaxe : au défilement seulement, dans la scène silo : le script écrit `--scroll` (0 → 1) sur la scène, les couches `.silo-layer` glissent selon `--depth`, `.silo-scene` apparaît puis s'efface; jamais au pointeur, jamais sur un titre ni un texte courant. Révélations (`.reveal`) et trait des étapes : `.is-pending` puis `.is-in` (Base.astro); en-tête : `.is-top` (`tests/scroll-effects.spec.ts`).
- Mention sur les marques de tiers : dans « Mentions légales », pas dans le hero.
- Plages unicode des polices : « œ » doit rester dans le sous-ensemble latin (sinon 85 Ko de plus).
- Markdown : processeur Sätteri (Astro 7) — plugin `src/lib/remark-typo.ts`.
- Captures visuelles (ADR-015) : produites et comparées en CI seulement (le rendu diffère d'une machine à l'autre). Après un changement visuel voulu : Actions → CI → « Run workflow » sur la branche, case « captures » cochée; le robot pousse les captures; relancer ensuite sans la case. Ne jamais committer des captures produites ailleurs.
- Contraste sur un dégradé : axe ne peut pas le mesurer (« à vérifier », plafonné à un avertissement dans `.pa11yci.json`). C'est `tests/unit/contrast.test.ts` qui le calcule à partir des jetons : tout nouveau fond sombre ou nouvelle couleur de texte s'y ajoute.
- Pas de `content-visibility: auto` pour gagner du temps de rendu : les captures pleine page (CI, outil de capture du navigateur) montrent les sections différées vides.
- Polices du premier écran (Sora 600, Inter) préchargées dans `Base.astro` : sans cela, le texte se décale à l'arrivée des polices (CLS, limite 0,05 dans Lighthouse CI).
