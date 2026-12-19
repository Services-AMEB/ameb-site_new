# ADR-013 — Hero « orbite d'intégrations » et levée de l'interdiction « Zoho »

- Statut : Hero remplacé par l'ADR-017 (2026-12-19 : « plan du processus », outils en tuiles plates); la levée de l'interdiction « Zoho » reste en vigueur. Accepté à l'origine (demande du propriétaire, 2026-12-11); mention de Zoho modifiée par l'ADR-016, inspiré d'un composant 21st.dev (React + Tailwind) réécrit en Astro + CSS natif, sans dépendance.
- Hero de l'accueil : fond cosmique sombre, horizon lumineux, sphères en verre (flou d'arrière-plan, reflets) portant les logos des outils qu'on relie; clic = fenêtre `popover` native (ce qu'on automatise + lien vers le service).
- Exceptions au brief et à l'ADR-012, limitées à ce hero : glassmorphism (`backdrop-filter`), reflets « 3D » en dégradé, parallaxe au pointeur (pointeur fin seulement; jamais sur le H1 ni le texte).
- Garde-fous : H1 visible immédiatement (LCP); flottement et scintillement en boucle coupés par `prefers-reduced-motion`, par `html[data-motion="paused"]` et par l'interrupteur des animations (déplacé dans le pied de page, ADR-014); aucun chiffre (latence, disponibilité) : texte descriptif seulement.
- Logos : Simple Icons (CC0) ou tracés simplifiés dessinés (Microsoft, Teams, Slack; Rewst en mot-symbole texte), monochromes blancs; mention « marques de leurs propriétaires, ni affiliation ni partenariat » dans « Mentions légales » (retirée du hero, ADR-014).
- « Zoho » n'est plus bloqué par `check-content` : permis comme un outil parmi d'autres, jamais seul ni présenté comme partenariat. Ses noms de produits restent interdits (`docs/interdits.txt`).
- Positionnement « agnostique » conservé : l'orbite montre plusieurs éditeurs côte à côte.
