import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { BackendPermissionRecord, EffectivePermission } from '../types/backendPermission';
import type { NormalizedContactData } from '../types/contact';
import type { FamilyMemberData } from '../services/familyDataService';
import { buildEffectivePermissions, filterVisibleMembers } from '../services/familyPermissionService';
import { logger } from '@/lib/logger';

// ============================================================================
// Types
// ============================================================================

export interface PermissionsContextType {
  /** Raw effective-permission map keyed by MembreFamille ID */
  effectivePermissions: Map<string, EffectivePermission>;
  /** True while backend permissions are still loading */
  isLoading: boolean;

  // --- Convenience functions ---
  /** Whether a member is completely hidden (effectiveAccess === 'none') */
  isHidden: (memberId: string) => boolean;
  /** Resolved effective access level for a member */
  getEffectiveAccess: (memberId: string) => 'full' | 'viewonly' | 'limited' | 'none';
  /** full or viewonly */
  canView: (memberId: string) => boolean;
  /** full only */
  canEdit: (memberId: string) => boolean;
  /** full or viewonly */
  canViewDocuments: (memberId: string) => boolean;
  /** full only */
  canCreateConversation: (memberId: string) => boolean;
  /** Remove hidden members from any array with a member-id property */
  filterVisible: <T extends Record<string, any>>(members: T[]) => T[];
}

// ============================================================================
// Default (permissive) fallback — used when outside a Provider
// ============================================================================

const DEFAULT_PERMISSIONS: PermissionsContextType = {
  effectivePermissions: new Map(),
  isLoading: false,
  isHidden: () => false,
  getEffectiveAccess: () => 'full',
  canView: () => true,
  canEdit: () => true,
  canViewDocuments: () => true,
  canCreateConversation: () => true,
  filterVisible: (members) => members,
};

// ============================================================================
// Context
// ============================================================================

const PermissionsContext = createContext<PermissionsContextType>(DEFAULT_PERMISSIONS);

// ============================================================================
// Provider
// ============================================================================

interface PermissionsProviderProps {
  children: ReactNode;
  contactData: NormalizedContactData | null;
  backendPermissions: BackendPermissionRecord[];
  detailedFamilyMembers: FamilyMemberData[];
  isLoadingPermissions?: boolean;
}

/**
 * Provides effective (backend × consent) permissions to the component tree.
 *
 * Wrap this around any subtree whose components need permission checks.
 * Components call `usePermissions()` to access convenience functions.
 */
export function PermissionsProvider({
  children,
  contactData,
  backendPermissions,
  detailedFamilyMembers,
  isLoadingPermissions = false,
}: PermissionsProviderProps) {
  // Build the effective-permission map whenever inputs change
  const effectivePermissions = useMemo(() => {
    if (!contactData?.contactId || backendPermissions.length === 0) {
      return new Map<string, EffectivePermission>();
    }

    // Collect ALL MembreFamille IDs that belong to the current user (one per family)
    const currentUserMemberIds: string[] = [];
    contactData.familyMembers.forEach(m => {
      if (m.vos_contact === contactData.contactId && m.vos_membrefamilleid) {
        currentUserMemberIds.push(m.vos_membrefamilleid);
      }
    });
    // Always include the primary membreFamilleId
    if (contactData.membreFamilleId && !currentUserMemberIds.includes(contactData.membreFamilleId)) {
      currentUserMemberIds.push(contactData.membreFamilleId);
    }

    if (currentUserMemberIds.length === 0) {
      return new Map<string, EffectivePermission>();
    }

    // --- Consent map: targetMemberId → consent label ---
    // vos_consentement is a Dynamics option-set number on each MembreFamille record.
    const consentMap = new Map<string, 'full' | 'viewonly' | 'limited' | null>();

    contactData.familyMembers.forEach(member => {
      const memberId = member.vos_membrefamilleid;
      if (!memberId) return;

      const raw = member.vos_consentement;
      let label: 'full' | 'viewonly' | 'limited' | null = null;
      if (raw === 951780000) label = 'full';
      else if (raw === 951780001) label = 'viewonly';
      else if (raw === 951780002) label = 'limited';

      consentMap.set(memberId, label);
    });

    // --- Collect every known member ID ---
    const allMemberIds = new Set<string>(currentUserMemberIds);

    contactData.familyMembers.forEach(m => {
      if (m.vos_membrefamilleid) allMemberIds.add(m.vos_membrefamilleid);
    });

    detailedFamilyMembers.forEach(m => {
      if (m.memberId) allMemberIds.add(m.memberId);
    });

    // Include any IDs only present in the backend records
    backendPermissions.forEach(p => {
      allMemberIds.add(p.subjectMemberId);
      allMemberIds.add(p.targetMemberId);
    });

    const result = buildEffectivePermissions(
      currentUserMemberIds,
      backendPermissions,
      consentMap,
      Array.from(allMemberIds),
    );

    logger.debug('Effective permissions computed:', Object.fromEntries(result));

    return result;
  }, [contactData, backendPermissions, detailedFamilyMembers]);

  // Build the context value (stable reference via useMemo)
  const value = useMemo<PermissionsContextType>(() => {
    const isHidden = (memberId: string): boolean => {
      if (effectivePermissions.size === 0) return false; // No data yet → permissive
      const perm = effectivePermissions.get(memberId);
      if (!perm) return true; // No record → fail-closed
      return perm.isHidden;
    };

    const getEffectiveAccess = (memberId: string): 'full' | 'viewonly' | 'limited' | 'none' => {
      if (effectivePermissions.size === 0) return 'full'; // No data yet → permissive
      const perm = effectivePermissions.get(memberId);
      if (!perm) return 'none'; // No record → fail-closed
      return perm.effectiveAccess;
    };

    return {
      effectivePermissions,
      isLoading: isLoadingPermissions,
      isHidden,
      getEffectiveAccess,
      canView: (memberId: string) => {
        const access = getEffectiveAccess(memberId);
        return access === 'full' || access === 'viewonly';
      },
      canEdit: (memberId: string) => {
        return getEffectiveAccess(memberId) === 'full';
      },
      canViewDocuments: (memberId: string) => {
        const access = getEffectiveAccess(memberId);
        return access === 'full' || access === 'viewonly';
      },
      canCreateConversation: (memberId: string) => {
        return getEffectiveAccess(memberId) === 'full';
      },
      filterVisible: <T extends Record<string, any>>(members: T[]) => {
        return filterVisibleMembers(members, effectivePermissions);
      },
    };
  }, [effectivePermissions, isLoadingPermissions]);

  return (
    <PermissionsContext.Provider value={value}>
      {children}
    </PermissionsContext.Provider>
  );
}

// ============================================================================
// Hook
// ============================================================================

/**
 * Access the effective permissions from the nearest PermissionsProvider.
 *
 * Safe to call outside a Provider — returns permissive defaults so
 * components that haven't been migrated yet continue to work.
 */
export function usePermissions(): PermissionsContextType {
  return useContext(PermissionsContext);
}
