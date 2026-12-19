/**
 * Clés partagées par le schéma de contenu des services et les vues (tâche 038).
 */
import type { IconName } from '../components/icons/lucide';

/** Familles de services : la page Services présente quatre groupes au lieu de neuf cartes. */
export const FAMILY_KEYS = ['ventes-marketing', 'service-operations', 'finances-donnees', 'ia-ti'] as const;
export type FamilyKey = (typeof FAMILY_KEYS)[number];

/** Icône de chaque famille (sous-menu Services de l'en-tête, tâche 039). */
export const FAMILY_ICONS: Record<FamilyKey, IconName> = {
  'ventes-marketing': 'megaphone',
  'service-operations': 'life-buoy',
  'finances-donnees': 'chart-column',
  'ia-ti': 'bot',
};

/** Démos simulées (ADR-012) : toutes en onglets sur l'accueil (DemoLab), une par page de service. */
export const DEMO_KEYS = ['triage', 'pipeline', 'journey', 'attribution', 'dashboard'] as const;
export type DemoKey = (typeof DEMO_KEYS)[number];
