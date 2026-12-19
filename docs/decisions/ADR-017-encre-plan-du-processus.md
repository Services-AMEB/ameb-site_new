# ADR-017 — Thème « encre » et hero « plan du processus »

- Statut : Accepté (demande du propriétaire, 2026-12-19, passe « unslop »). Remplace l'ADR-013 (orbite) et la partie décor de l'ADR-014 (étoiles, horizon, verre, lueurs); la scène silo de l'ADR-014 reste telle quelle.
- Constat : sphères brillantes, halos colorés, planète lumineuse, étoiles, titre en lueur, pastille en capitales espacées, boutons-pilules lumineux, boucles et parallaxe : l'accueil ressemblait à un gabarit généré et ne montrait pas ce que fait ameb.
- Thème : sombre par défaut, mais en paliers d'encre à peine teintés de jade (`--ink-1000` à `--ink-800`); profondeur par paliers de surface et filets (`--line`, 9 %), jamais de lueur, de verre ni de dégradé de teinte. Jade (`--jade-400`, `--jade-700`) est le seul accent.
- Hero : texte à gauche (« On structure vos processus, puis on automatise ce qui se répète »), une action principale et une secondaire; à droite, un plan clair (`.theme-light`) du système livré « De l'appel d'offres au paiement » avec les données fictives de la démo pipeline, puis les douze outils en tuiles plates à la couleur de leur marque, chacune avec sa fiche `popover`.
- Signature : « le fil », une ligne jade avec des nœuds (`--fil-w`, `--node`), dans le plan du hero et dans les étapes numérotées (accueil, `Steps`), nulle part ailleurs.
- Typographie : Sora 600 pour les titres (le 700 et ses fichiers sont retirés), Inter 500 pour les boutons, liens et onglets; étiquettes en casse de phrase, sans espacement.
- Mouvement : une seule entrée (étapes du plan, 50 ms d'écart), aucune boucle ni parallaxe dans le hero.
- Garde-fous inchangés : H1 visible immédiatement (LCP), contraste calculé par `tests/unit/contrast.test.ts`, aucun chiffre inventé (jours et étapes viennent de `src/data/demos/pipeline.json`, étiquetés « données fictives »).
