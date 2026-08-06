import { useQuery } from '@tanstack/react-query';
import { fetchBackendPermissions } from '../services/backendPermissionService';
import type { BackendPermissionRecord } from '../types/backendPermission';
import { logger } from '@/lib/logger';

/**
 * Custom hook to fetch backend-managed permissions for the logged-in user.
 *
 * A contact can belong to multiple families, each with its own MembreFamille ID.
 * The permissions flow is scoped to a single MembreFamille ID, so this hook
 * accepts an array of IDs, calls the flow for each, and merges the results.
 *
 * @param contactId  - The current user's Contact ID
 * @param membreIds  - All MembreFamille IDs belonging to the current user (one per family)
 * @param enabled    - Whether to enable the query (default: true)
 */
export function useBackendPermissions(
  contactId: string | undefined,
  membreIds: string[],
  enabled: boolean = true
) {
  const query = useQuery<BackendPermissionRecord[], Error>({
    queryKey: ['backendPermissions', contactId, ...membreIds],
    queryFn: async () => {
      if (!contactId || membreIds.length === 0) {
        throw new Error('ContactID and at least one MembreID are required');
      }

      // Call the flow for each MembreFamille ID in parallel and merge results
      const results = await Promise.all(
        membreIds.map(membreId => fetchBackendPermissions(contactId, membreId))
      );

      // Merge all permission records, deduplicating by subject+target pair
      const seen = new Set<string>();
      const merged: BackendPermissionRecord[] = [];

      results.flat().forEach(record => {
        const key = `${record.subjectMemberId}::${record.targetMemberId}`;
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(record);
        }
      });

      logger.debug(`Merged permissions from ${membreIds.length} family member(s): ${merged.length} unique record(s)`);
      return merged;
    },
    enabled: enabled && !!contactId && membreIds.length > 0,
    staleTime: 0,
    gcTime: 30 * 60 * 1000, // Keep in cache for 30 minutes
    retry: 1,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    refetchOnReconnect: false,
  });

  return {
    permissions: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    isSuccess: query.isSuccess,
  };
}
