# Registre des éléments à confirmer

Tout `[À CONFIRMER]` affiché sur le site est inscrit ici, avec la page concernée. Rien ne se publie en production tant qu'un élément de la section « Bloquant au lancement » reste ouvert.

- Section 1 : tenue à la main (décisions, comptes, validations juridiques).
- Section 2 : générée par `npm run a-confirmer` à partir du contenu; la CI échoue si elle n'est pas à jour.

## 1. Éléments hors contenu

| # | Élément | Où | Responsable | Avant | Statut |
|---|---|---|---|---|---|
| 1 | Prix du diagnostic et conditions d'un éventuel crédit | Retiré du site (tâche 038) : la FAQ dit « prix fixe convenu d'avance » sans montant | Houssam | Phase 1 | Fermé : aucun prix sur le site (décision du propriétaire, 2026-12-19) |
| 2 | Durée du diagnostic; délais de mise en place | Retirés du site (tâche 038) : les FAQ renvoient au plan issu du diagnostic | Houssam | Phase 1 | Fermé : ni durée ni format sur le site (décision du propriétaire, 2026-12-19) |
| 3 | Vrais cas clients (résultats chiffrés, taille, délai) + **approbation écrite des clients** avant toute page « Réalisations » | Retirées (tâche 038); /enjeux/ montre trois situations types présentées comme des exemples | Houssam | Phase 2 | Fermé : aucun témoignage ni cas client publié (décision du propriétaire, 2026-12-19) |
| 4 | Courriel de contact (info@ameb.ca) et courriel du RPRP (houssam.bouacha@ameb.ca) : fournis le 2026-12-18. Adresse d'affaires, téléphone, LinkedIn et heures : non affichés | Pied de page, /contact/, /confiance/, pages légales | Houssam | Phase 1 | Fermé : ni téléphone ni LinkedIn pour l'instant (décision du propriétaire, 2026-12-19) |
| 5 | Portrait, nom et parcours du fondateur | Sans objet : le site ne présente personne (tâche 038, À propos fusionné dans Approche) | Houssam | — | Fermé |
| 6 | Domaine définitif (`SITE_URL`, défaut `https://ameb.ca`) et `robots.txt` (ligne Sitemap) | Configuration | Houssam | Phase 3 | Ouvert |
| 7 | Outil et lien de prise de rendez-vous (`PUBLIC_BOOKING_URL`) : la carte « Prendre rendez-vous » n'apparaît que si la variable est définie | /contact/ | Houssam | Phase 3 | Ouvert |
| 8 | Outil d'analytics sans témoins (Umami auto-hébergé ou Plausible) : `PUBLIC_ANALYTICS_SRC`, `PUBLIC_ANALYTICS_ID` | Toutes les pages | Houssam | Phase 3 | Ouvert |
| 9 | Formulaires : aujourd'hui sans clés (Turnstile, n8n), ils répondent « temporairement indisponible ». Ils seront reliés au CRM par Zoho Forms une fois le site terminé (décision du propriétaire, 2026-12-19) | Formulaires (/diagnostic/, /contact/, calculateur) | Houssam | Fin du site | Ouvert |
| 10 | Admissibilité ESSOR 1B; modalités; formulation | Retiré de /diagnostic/ (tâche 038) : à réintroduire une fois validé | Houssam + IQ | Phase 1 | Ouvert |
| 11 | Encadrement des mandats touchant des renseignements sensibles (santé : Loi 5) | /confiance/ (« Renseignements sensibles », formulation générale depuis la tâche 038) | Juriste | Phase 5 | Ouvert |
| 12 | Position « sans bannière » avec analytics sans témoins (voir ADR-007) | /confidentialite/ | Juriste | Phase 5 | Ouvert |
| 13 | Durée de conservation des soumissions (proposition : 24 mois) | /confidentialite/ | Juriste | Phase 5 | Ouvert |
| 14 | Relecture juridique des trois pages légales, y compris les formulations ajoutées à la tâche 038 à la place des marqueurs (décision automatisée, évaluation des facteurs relatifs à la vie privée, conservation « le temps nécessaire », mesure d'audience au conditionnel) | /confidentialite/, /accessibilite/, /mentions-legales/ | Juriste | Phase 5 | Ouvert |
| 15 | Hébergement de l'outil d'automatisation (n8n) et évaluation des facteurs relatifs à la vie privée (Cloudflare, n8n) | /confidentialite/ | Houssam + juriste | Phase 5 | Ouvert |
| 16 | Antériorité du slogan et de la marque « ameb » (registre des marques) | /mentions-legales/ | Houssam | Phase 5 | Ouvert |
| 17 | NEQ de Services AMEB inc. | Retiré de /mentions-legales/ (tâche 038) : à ajouter une fois fourni | Houssam | Phase 1 | Ouvert |
| 18 | Logo : le brief décrit un point « centré sur la hauteur d'x, 0,34 × x »; le logo fourni montre un point posé sur la ligne de base (≈ 0,45 × x). Le site reproduit le logo fourni (ADR-006) | Logo, favicon, OG | Houssam | Phase 2 | À trancher |
| 19 | Support de `offset-path: path()` sur Safari et Firefox récents (jetons de la scène silo) : testé sur Chromium seulement dans cet environnement (ADR-003) | Accueil | Test manuel | Tâche 030 | Ouvert |
| 20 | Libellés illustratifs de la scène silo (« Ressaisie × 4 → × 8 », « +3 jours ») : chiffres d'illustration, pas des résultats | Accueil | Houssam | Phase 1 | À valider |
| 21 | Date du dernier test manuel clavier et lecteur d'écran; délai de réponse à un signalement | /accessibilite/ (date retirée, « dans les meilleurs délais », courriel info@ameb.ca) | Houssam | Phase 5 | Ouvert |
| 22 | Volumes de recherche des mots-clés (titres et descriptions SEO à ajuster) | Toutes les pages | Houssam | Phase 0 | Ouvert |
| 23 | Compte Cloudflare : création des Workers `ameb-site-dev` et `ameb-site`, sous-domaine workers.dev, secrets par environnement (README, « Déployer ») | Configuration | Houssam | Avant le premier déploiement dev | Ouvert |
| 24 | Textes de la page Enjeux et des deux systèmes livrés décrits sans client ni chiffre (tâche 041, d'après la description du propriétaire du 2026-12-19) | /enjeux/ | Houssam | Phase 1 | À valider |
| 25 | Mention « Zoho, notre plateforme de prédilection » (ADR-016) : à revoir si un statut de partenaire est obtenu | Accueil, /approche/, /enjeux/, /services/ventes-crm/ | Houssam | Phase 1 | À valider |
| 26 | Années d'expérience et certifications : non affichées (aucune certification à ce jour; le mot « certifié » reste interdit, `docs/interdits.txt`) | — | Houssam | — | Fermé (décision du propriétaire, 2026-12-19) |

## 2. Marqueurs dans le contenu

<!-- DÉBUT : section générée par scripts/a-confirmer.ts — ne pas modifier à la main -->
0 marqueurs dans le contenu français (chacun a son pendant [TO BE CONFIRMED] en anglais).

| Page | Champ | Marqueur | Fichier |
|---|---|---|---|
<!-- FIN : section générée -->
