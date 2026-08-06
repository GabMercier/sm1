/**
 * Backend Permission Types
 * Types for the vos_membrefamilleacces table managed by agents in Dynamics.
 * These represent backend-managed access levels that override/complement user consent.
 */

/**
 * Raw permission record from the "Web - Get - Permissions" flow response.
 * Represents a single row from vos_membrefamilleacces.
 */
export interface BackendPermissionRecord {
  subjectMemberId: string;   // MembreFamille ID of the subject (who has the access)
  targetMemberId: string;    // MembreFamille ID of the target (who is being accessed)
  targetMemberName: string;  // Display name of the target
  accessLevel: number;       // Option set value (951780000–951780003)
  accessLevelLabel: string;  // Formatted label from Dynamics (e.g., "Accès complet")
}

/**
 * Dynamics option set values for backend access levels.
 */
export const BACKEND_ACCESS_LEVEL = {
  FULL: 951780000,        // Accès complet
  VIEW_ONLY: 951780001,   // Consultation
  LIMITED: 951780002,      // Limité
  NONE: 951780003,        // Aucun - completely hidden from UI
} as const;

export type BackendAccessLevel = typeof BACKEND_ACCESS_LEVEL[keyof typeof BACKEND_ACCESS_LEVEL];

/**
 * Mapped backend access level label for easier comparison.
 */
export type BackendAccessLevelLabel = 'full' | 'viewonly' | 'limited' | 'none';

/**
 * The effective (resolved) permission for a subject→target member pair.
 * This is the result of combining backend permission with user consent.
 */
export interface EffectivePermission {
  targetMemberId: string;
  backendAccess: BackendAccessLevelLabel;
  consentAccess: 'full' | 'viewonly' | 'limited' | null;
  effectiveAccess: 'full' | 'viewonly' | 'limited' | 'none';
  isHidden: boolean; // true when effectiveAccess === 'none'
}
