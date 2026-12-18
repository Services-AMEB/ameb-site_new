# ADR-016 — Allègement du site et positionnement « processus d'abord »

- Statut : Accepté (demande du propriétaire, 2026-12-18). Assouplit le brief (plan du site) et modifie l'ADR-013 (mention de Zoho).
- Constat (analyse du 2026-12-18) : site jugé trop dense et peu sérieux; accueil de 12 sections (11 écrans sur bureau, 15 sur mobile), 84 marqueurs « À CONFIRMER » visibles, aucune personne ni preuve, positionnement absent et contredit par « Agnostiques, par principe ».
- Positionnement : ameb est une firme-conseil. Elle aide d'abord les entreprises à développer et à standardiser leurs processus, puis intègre les outils qui les facilitent et les automatisent; pour les PME comme pour les grandes entreprises. Le site décrit les problèmes des entreprises, jamais une personne (aucun fondateur nommé).
- Zoho : nommé comme « plateforme de prédilection », recommandée quand elle convient aux processus du client; jamais présenté comme un partenariat ni une affiliation. Ses noms de produits restent interdits (`docs/interdits.txt`). Les passages « agnostiques » et « on ne revend pas de licences » sont retirés.
- Plan du site : Secteurs (4 pages) et Réalisations (4 pages) deviennent la page « Enjeux » (PME, grandes entreprises, trois situations types présentées comme des exemples); « À propos » est fusionné dans « Approche ». 33 → 25 pages publiques par langue. Anciennes adresses : redirections 301 (`public/_redirects`, testées par `tests/unit/redirects.test.ts`).
- Menu : Enjeux, Approche, Services + bouton de diagnostic. Pied de page : 11 liens au lieu de 21.
- Rien d'inachevé à l'écran : une information manquante se retire au lieu d'afficher `[À CONFIRMER]`; `verify:dist` échoue si une page publique en affiche un. Le registre `docs/a-confirmer.md` garde la trace de ce qui reste à fournir.
- Mise en page : moins de cartes bordées (liste `.points` à filet fin), trois colonnes au plus, une démo sur l'accueil au lieu de trois, une démo sur chaque page de service.
- Non retenu : garder les pages de secteur en les vidant (contenu mince, pénalisant); afficher les cas avec des résultats « à confirmer » (effet amateur, risque juridique sans approbation écrite).
