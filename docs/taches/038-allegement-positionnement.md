# Tâche 038 — Allègement du site et positionnement « processus d'abord »

- Statut : faite (en attente de revue)
- Branche : `claude/magical-curie-2l5j6q`
- Décision : ADR-016

## Objectif

Rendre le site plus sérieux et plus léger : il décrit les problèmes des PME et des grandes entreprises et la façon dont ameb y répond (processus d'abord, outils ensuite, Zoho comme plateforme de prédilection), sans présenter personne et sans rien d'inachevé à l'écran.

## Changements

1. « À propos » fusionné dans « Approche » (positionnement, démarche, Zoho, ce que vous recevez); aucun fondateur.
2. Nouvelle page « Enjeux » (`/enjeux/`, `/en/challenges/`) : PME, grandes entreprises, comment ameb intervient, trois situations types. Les pages Secteurs (4) et Réalisations (4) sont retirées; redirections 301 dans `public/_redirects`.
3. Accueil de 12 à 6 sections : hero, ce qui ralentit vos équipes (+ coût du statu quo en une ligne), scène silo, comment ameb vous aide (trois temps), une démo (tri par IA), appel final.
4. Pages de service de 8 à 4 sections : ce qui coince, ce qu'on met en place, une démo (chaque service a la sienne), questions fréquentes. Page Services en quatre familles.
5. Situations types (`src/content/situations/`) : avant, ce qu'on met en place, après; présentées comme des exemples, sans client ni chiffre.
6. Rien d'inachevé : prix, durée, crédit et financement retirés du diagnostic; coordonnées réduites au courriel `info@ameb.ca`; RPRP `houssam.bouacha@ameb.ca`; marqueurs retirés des pages légales (formulations à valider par le juriste, `docs/a-confirmer.md` n° 14). `verify:dist` refuse désormais tout marqueur affiché.
7. Menu : Enjeux, Approche, Services + bouton de diagnostic (dès 900 px). Pied de page : 11 liens.
8. Mise en page : liste `.points` (filet fin, sans carte bordée), trois colonnes au plus.
9. Textes réécrits selon le positionnement; « Agnostiques, par principe » retiré.

## Fichiers

- Routes et contenu : `src/i18n/routes.ts`, `src/content.config.ts`, `src/lib/services.ts`, `src/content/pages/{fr,en}/*.md`, `src/content/services/*`, `src/content/situations/*`, `src/i18n/ui.ts`.
- Vues : `HomeView`, `EnjeuxView` (nouvelle), `ServiceView`, `IndexView`, `ApprocheView`, `DiagnosticView`, `ContactView`, `ConfianceView`, `ProseView`, `StyleguideView`.
- Composants : `Header`, `Footer`; retirés : `DemoLab`, `CaseCard`, `SecteurView`, `CasView`, `AProposView`.
- Styles : `.points` dans `src/styles/components.css`.
- Vérifications : `scripts/check-dist.ts` (marqueurs affichés), `scripts/a-confirmer.ts`, `tests/unit/redirects.test.ts` (nouveau), `tests/{demos,interactions,privacy,reduced-motion,visual}.spec.ts`, `lighthouserc.json`.

## Lighthouse en CI

Une passe unique donnait 93 à l'accueil sur la machine de CI (99 en local). À 8× de ralentissement, l'accueil d'avant la tâche variait déjà de 93 à 99 : c'est la mesure qui varie, pas une régression. `lighthouserc.json` fait désormais trois passes par URL et juge chacune sur sa passe médiane (ADR-009); seuil inchangé (95).

Essai écarté : `content-visibility: auto` sur les sections sous la ligne de flottaison réduisait le temps de blocage, mais les captures pleine page (Playwright, outil de capture du navigateur) montraient ces sections vides.

## Critères d'acceptation

- 25 pages publiques par langue; accueil d'environ 6 écrans sur bureau.
- Aucun `[À CONFIRMER]` / `[TO BE CONFIRMED]` affiché hors guide de style (`verify:dist`).
- Parité FR/EN, H1 unique, liens et ancres valides.
- Les anciennes adresses redirigent vers une page existante.
- Captures de référence régénérées par la CI (ADR-015) : `enjeux` remplace `secteur`.

## Vérification

```bash
npm run lint && npm run check && npm run build && npm run verify:dist && npm test
```
