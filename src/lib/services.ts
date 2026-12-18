/**
 * Clés partagées par le schéma de contenu des services et les vues (tâche 038).
 */

/** Familles de services : la page Services présente quatre groupes au lieu de neuf cartes. */
export const FAMILY_KEYS = ['ventes-marketing', 'service-operations', 'finances-donnees', 'ia-ti'] as const;
export type FamilyKey = (typeof FAMILY_KEYS)[number];

/** Démos simulées (ADR-012) : toutes en onglets sur l'accueil (DemoLab), une par page de service. */
export const DEMO_KEYS = ['triage', 'journey', 'dashboard'] as const;
export type DemoKey = (typeof DEMO_KEYS)[number];
