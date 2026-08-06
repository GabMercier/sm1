import { useQuery } from '@tanstack/react-query';
import { getFamilyData, FamilyMemberData } from '../services/familyDataService';
import { logger } from '@/lib/logger';

/**
 * Custom hook to fetch comprehensive family member data via Power Automate flow
 *
 * This hook fetches detailed information for all family members including:
 * - Member ID, contact ID, role, representative status
 * - Contact details (name, birthdate, email, phone)
 * - Associated documents
 * - Associated incidents/demandes
 *
 * @param familleId - The famille ID
 * @param enabled - Whether to enable the query (default: true if familleId exists)
 */
export function useFamilyMembers(familleId: string | undefined, enabled: boolean = true) {
  const query = useQuery<FamilyMemberData[], Error>({
    queryKey: ['familyMembers', familleId],
    queryFn: async () => {
      if (!familleId) {
        throw new Error('Famille ID is required');
      }
      return await getFamilyData(familleId);
    },
    enabled: enabled && !!familleId,
    staleTime: 60 * 1000, // Data fresh for 60 seconds - prevents duplicate calls on tab switches
    gcTime: 30 * 60 * 1000, // Keep in cache for 30 minutes
    retry: 1, // Retry once on failure
    refetchOnWindowFocus: false, // Don't refetch when window regains focus
    refetchOnMount: true, // Refetch on mount only if data is stale (respects staleTime)
    refetchOnReconnect: false, // Don't refetch on network reconnect
  });

  return {
    familyMembers: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    isSuccess: query.isSuccess,
  };
}

/**
 * Custom hook to fetch family member data for multiple families
 *
 * Useful when a user is part of multiple families (e.g., as a representative)
 *
 * @param familleIds - Array of famille IDs
 * @param enabled - Whether to enable the query (default: true if familleIds has items)
 */
export function useMultipleFamilyMembers(familleIds: string[], enabled: boolean = true) {
  const query = useQuery<FamilyMemberData[], Error>({
    queryKey: ['multipleFamilyMembers', ...familleIds.sort()], // Sort for consistent cache key
    queryFn: async () => {
      if (!familleIds || familleIds.length === 0) {
        throw new Error('At least one famille ID is required');
      }

      logger.debug(`Fetching data for ${familleIds.length} families:`, familleIds);

      // Fetch data for all families in parallel
      const results = await Promise.all(
        familleIds.map(familleId => getFamilyData(familleId))
      );

      // Flatten the results into a single array
      const allMembers = results.flat();

      logger.debug(`Fetched ${allMembers.length} total members across ${familleIds.length} families`);

      return allMembers;
    },
    enabled: enabled && familleIds.length > 0,
    staleTime: 60 * 1000, // Data fresh for 60 seconds - prevents duplicate calls on tab switches
    gcTime: 30 * 60 * 1000, // Keep in cache for 30 minutes
    retry: 1, // Retry once on failure
    refetchOnWindowFocus: false, // Don't refetch when window regains focus
    refetchOnMount: true, // Refetch on mount only if data is stale (respects staleTime)
    refetchOnReconnect: false, // Don't refetch on network reconnect
  });

  return {
    familyMembers: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    isSuccess: query.isSuccess,
  };
}
