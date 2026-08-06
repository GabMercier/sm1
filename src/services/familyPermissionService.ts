/**
 * Family Permission Service
 * Centralized service for managing family member permissions and access control
 */

import type { ConsentLevel } from './consentService';
import type { BackendPermissionRecord, BackendAccessLevelLabel, EffectivePermission } from '../types/backendPermission';
import { BACKEND_ACCESS_LEVEL } from '../types/backendPermission';

export interface FamilyMember {
  contactid: string;
  firstname?: string;
  lastname?: string;
  birthdate?: string;
  vos_age?: number;
  vos_consentement?: ConsentLevel;
  vos_representantfamilial?: boolean;
  vos_famille?: string; // Family ID
}

export interface PermissionContext {
  currentUserId: string;
  currentUserIsRep: boolean;
  currentUserFamilyIds: string[]; // User can be in multiple families
  targetMember?: FamilyMember;
}

/**
 * Calculate age from birthdate
 */
function calculateAge(birthdate?: string): number | null {
  if (!birthdate) return null;

  const birth = new Date(birthdate);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }

  return age;
}

/**
 * Check if a member is a minor (14 years old or younger)
 */
export function isMinor(member: FamilyMember): boolean {
  const age = member.vos_age ?? calculateAge(member.birthdate);
  return age !== null && age <= 14;
}

/**
 * Check if user can view a family member's documents
 */
export function canViewMemberDocuments(context: PermissionContext): boolean {
  const { currentUserId, currentUserIsRep, targetMember } = context;

  // User can always view their own documents
  if (targetMember?.contactid === currentUserId) {
    return true;
  }

  // Non-representative members can ONLY see their own documents
  if (!currentUserIsRep) {
    return false;
  }

  // Representatives can view based on consent level
  if (!targetMember) return false;

  const consentLevel = targetMember.vos_consentement;

  // Full or view-only consent allows viewing
  return consentLevel === 'full' || consentLevel === 'viewonly';
}

/**
 * Check if user can create a conversation on behalf of a family member
 */
export function canCreateConversationFor(context: PermissionContext): boolean {
  const { currentUserId, currentUserIsRep, targetMember } = context;

  // User can always create conversation for themselves
  if (targetMember?.contactid === currentUserId) {
    return true;
  }

  if (!targetMember) return false;

  // SPECIAL RULE: Any family member can create conversation for minors (≤14)
  if (isMinor(targetMember)) {
    return true;
  }

  // Non-representative members CANNOT create conversations for other adults
  if (!currentUserIsRep) {
    return false;
  }

  // Representatives can create conversations based on consent level
  const consentLevel = targetMember.vos_consentement;
  return consentLevel === 'full';
}

/**
 * Check if user can edit a family member's personal information
 */
export function canEditMemberInfo(context: PermissionContext): boolean {
  const { currentUserId, currentUserIsRep, targetMember } = context;

  // User can always edit their own info
  if (targetMember?.contactid === currentUserId) {
    return true;
  }

  // Non-representative members CANNOT edit others' info (even minors)
  if (!currentUserIsRep) {
    return false;
  }

  if (!targetMember) return false;

  // Representatives can edit based on consent level
  const consentLevel = targetMember.vos_consentement;
  return consentLevel === 'full';
}

/**
 * Check if user can view a family member's full personal information
 */
export function canViewMemberFullInfo(context: PermissionContext): boolean {
  const { currentUserId, currentUserIsRep, targetMember } = context;

  // User can always view their own info
  if (targetMember?.contactid === currentUserId) {
    return true;
  }

  // Non-representative members can only see names (based on consent 'limited')
  if (!currentUserIsRep) {
    return false;
  }

  if (!targetMember) return false;

  // Representatives can view based on consent level
  const consentLevel = targetMember.vos_consentement;
  return consentLevel === 'full' || consentLevel === 'viewonly';
}

/**
 * Get filtered documents based on permissions
 * Returns only documents the user has permission to see
 */
export function filterDocumentsByPermission(
  documents: any[],
  currentUserId: string,
  currentUserIsRep: boolean,
  familyMembers: FamilyMember[]
): any[] {
  // If user is not a representative, only show their own documents
  if (!currentUserIsRep) {
    return documents.filter(doc =>
      doc._vos_contactproprietaire_value === currentUserId
    );
  }

  // Representatives can see documents based on consent
  return documents.filter(doc => {
    const ownerId = doc._vos_contactproprietaire_value;

    // Always show own documents
    if (ownerId === currentUserId) {
      return true;
    }

    // Check consent for other members' documents
    const member = familyMembers.find(m => m.contactid === ownerId);
    if (!member) return false;

    const consentLevel = member.vos_consentement;
    return consentLevel === 'full' || consentLevel === 'viewonly';
  });
}

/**
 * Get permission summary for a family member
 * Useful for UI to show what actions are available
 */
export function getMemberPermissions(context: PermissionContext) {
  return {
    canViewDocuments: canViewMemberDocuments(context),
    canCreateConversation: canCreateConversationFor(context),
    canEditInfo: canEditMemberInfo(context),
    canViewFullInfo: canViewMemberFullInfo(context),
    isMinor: context.targetMember ? isMinor(context.targetMember) : false,
    isSelf: context.targetMember?.contactid === context.currentUserId,
  };
}

/**
 * Group family members by family ID
 * Returns a map of family ID to members in that family
 */
export function groupMembersByFamily(familyMembers: FamilyMember[]): Map<string, FamilyMember[]> {
  const familyGroups = new Map<string, FamilyMember[]>();

  familyMembers.forEach(member => {
    const familyId = member.vos_famille || 'unknown';

    if (!familyGroups.has(familyId)) {
      familyGroups.set(familyId, []);
    }

    familyGroups.get(familyId)!.push(member);
  });

  return familyGroups;
}

/**
 * Get representatives for a family group
 */
export function getFamilyRepresentatives(familyMembers: FamilyMember[]): FamilyMember[] {
  return familyMembers.filter(m => m.vos_representantfamilial === true);
}

// ============================================================================
// Backend Permission Resolution Logic
// ============================================================================

/**
 * Access level rank for comparison (lower = more restrictive).
 */
const ACCESS_RANK: Record<string, number> = {
  none: 0,
  limited: 1,
  viewonly: 2,
  full: 3,
};

/**
 * Map a Dynamics option-set access level number to a label string.
 */
export function mapAccessLevelToLabel(accessLevel: number): BackendAccessLevelLabel {
  switch (accessLevel) {
    case BACKEND_ACCESS_LEVEL.FULL:
      return 'full';
    case BACKEND_ACCESS_LEVEL.VIEW_ONLY:
      return 'viewonly';
    case BACKEND_ACCESS_LEVEL.LIMITED:
      return 'limited';
    case BACKEND_ACCESS_LEVEL.NONE:
      return 'none';
    default:
      return 'none'; // Unknown values treated as most restrictive
  }
}

/**
 * Resolve the effective access for a member pair.
 * Effective = most restrictive of (backend, consent).
 *
 * @param backend - Backend-managed access label
 * @param consent - User consent level (null = no consent set)
 * @returns The most restrictive of the two
 */
export function resolveEffectiveAccess(
  backend: BackendAccessLevelLabel,
  consent: 'full' | 'viewonly' | 'limited' | null
): 'full' | 'viewonly' | 'limited' | 'none' {
  // If backend is 'none', member is completely hidden regardless of consent
  if (backend === 'none') return 'none';

  // If consent is null (not set), backend is the sole authority
  if (consent === null) return backend === 'none' ? 'none' : backend;

  const backendRank = ACCESS_RANK[backend] ?? 0;
  const consentRank = ACCESS_RANK[consent] ?? 0;

  // Pick the more restrictive (lower rank)
  const effectiveRank = Math.min(backendRank, consentRank);

  // Map rank back to label
  const rankToLabel = ['none', 'limited', 'viewonly', 'full'] as const;
  return rankToLabel[effectiveRank];
}

/**
 * Build a map of effective permissions for every known target member.
 *
 * A contact can belong to multiple families, each with its own MembreFamille ID.
 * This function accepts either a single ID or an array of IDs so that permission
 * records from ALL families are considered.
 *
 * @param currentUserMemberIds - The logged-in user's MembreFamille ID(s) — one per family
 * @param backendPermissions   - All permission records from the flow(s)
 * @param consentMap           - Map of targetMemberId → consent level from the user's family data
 * @param allKnownMemberIds    - All member IDs the user should potentially see
 * @returns Map keyed by targetMemberId
 */
export function buildEffectivePermissions(
  currentUserMemberIds: string | string[],
  backendPermissions: BackendPermissionRecord[],
  consentMap: Map<string, 'full' | 'viewonly' | 'limited' | null>,
  allKnownMemberIds: string[]
): Map<string, EffectivePermission> {
  const result = new Map<string, EffectivePermission>();

  // Normalize to a Set for O(1) lookup
  const selfIds = new Set(
    Array.isArray(currentUserMemberIds) ? currentUserMemberIds : [currentUserMemberIds]
  );

  // Index backend permissions: subject ∈ selfIds → target access
  const backendByTarget = new Map<string, BackendAccessLevelLabel>();
  backendPermissions.forEach(record => {
    if (selfIds.has(record.subjectMemberId)) {
      backendByTarget.set(record.targetMemberId, mapAccessLevelToLabel(record.accessLevel));
    }
  });

  allKnownMemberIds.forEach(targetMemberId => {
    // Self always gets full access (any of the user's member IDs)
    if (selfIds.has(targetMemberId)) {
      result.set(targetMemberId, {
        targetMemberId,
        backendAccess: 'full',
        consentAccess: null,
        effectiveAccess: 'full',
        isHidden: false,
      });
      return;
    }

    // Fail-closed: no backend record → 'none' (hidden)
    const backendAccess = backendByTarget.get(targetMemberId) ?? 'none';
    const consentAccess = consentMap.get(targetMemberId) ?? null;
    const effectiveAccess = resolveEffectiveAccess(backendAccess, consentAccess);

    result.set(targetMemberId, {
      targetMemberId,
      backendAccess,
      consentAccess,
      effectiveAccess,
      isHidden: effectiveAccess === 'none',
    });
  });

  return result;
}

/**
 * Remove hidden members from any array that has a member/membre ID property.
 * Works with any object shape that has `memberId`, `id`, or `vos_membrefamilleid`.
 */
export function filterVisibleMembers<T extends Record<string, any>>(
  members: T[],
  effectivePermissions: Map<string, EffectivePermission>
): T[] {
  // If no permissions data yet, return all members (graceful degradation)
  if (effectivePermissions.size === 0) return members;

  return members.filter(member => {
    const memberId = member.memberId || member.id || member.vos_membrefamilleid;
    if (!memberId) return true; // Can't determine ID, keep it

    const perm = effectivePermissions.get(memberId);
    // If no permission record exists, fail-closed (hidden) — except self is always allowed
    if (!perm) return false;
    return !perm.isHidden;
  });
}
