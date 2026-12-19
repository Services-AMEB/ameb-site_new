# ADR-019 — Hero « confluence » à la place du plan et des logos d'outils

- Statut : Accepté (demande du propriétaire, 2026-12-19). Remplace le visuel du hero de l'ADR-017 (plan « De l'appel d'offres au paiement » et douze tuiles d'outils); le texte du hero ne change pas.
- Demande : retirer les logos d'éditeurs du hero et le remplacer par une scène de flux qui convergent (référence : composant React « Data Confluence »), sans allure générée par IA.
- Idée : les petits flux du travail quotidien rejoignent un seul canal qui vient vers la personne. C'est la promesse d'ameb (« on relie vos outils, une seule source de vérité ») en une image.
- Réalisation : SVG en ligne calculé dans `Hero.astro` (courbes de Bézier, 1600 × 900), sans React, sans dépendance, sans image; scène 16:9 calée en bas à droite derrière le texte dès 1024 px, sous le texte en dessous (`--scene-h`). La gauche s'efface (`mask-image`) pour que le texte reste sur un fond calme.
- Sobriété : affluents en filets d'encre, un seul élément en couleur (le canal jade, « le fil »), aucune lueur, aucun halo, aucun flou, pas de texte vert. Retenu de la référence : sol en perspective, affluents qui convergent, étiquettes au bout d'un trait fin. Écarté : soleil lumineux, points luminescents, texte en vert lime, pastilles, monospace.
- Étiquettes en HTML (contraste mesuré, jamais de `<text>` SVG) : trois automatisations déjà décrites par le site (tri des courriels par l'IA, fiche client à jour, facture envoyée); aucun chiffre ni nom d'outil.
- Mouvement : courtes impulsions lentes sur les flux et le canal, lancées après le chargement (`.is-flowing`), en pause hors écran (`.is-offscreen`), coupées en mouvement réduit et par l'interrupteur du pied de page (WCAG 2.2.2). Le H1 n'est jamais animé.
- Retirés : `src/data/integrations.json`, `src/components/icons/brands.ts`, jetons `--brand-*` et des tuiles, champ `hero` de `pipeline.json`. Accueil seulement : les en-têtes de page intérieurs restent sobres.
