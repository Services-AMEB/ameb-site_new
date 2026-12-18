/**
 * Clés partagées par le schéma de contenu des services et les vues (tâche 038).
 */

/** Familles de services : la page Services présente quatre groupes au lieu de neuf cartes. */
export const FAMILY_KEYS = ['ventes-marketing', 'service-operations', 'finances-donnees', 'ia-ti'] as const;
export type FamilyKey = (typeof FAMILY_KEYS)[number];

/** Démo simulée affichée sur chaque page de service (ADR-012). */
export const DEMO_KEYS = ['triage', 'journey', 'dashboard'] as const;
