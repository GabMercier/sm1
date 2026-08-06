import { useQuery } from '@tanstack/react-query';
import { fetchFamilleData, ParsedFamilleData } from '../services/familleService';

/**
 * Custom hook to fetch famille (family) and documents data from Microsoft Dynamics
 *
 * This hook automatically fetches famille data when a contactId is provided
 * and caches the result using React Query
 *
 * The data includes:
 * - Contact information
 * - Address information
 * - Famille information
 * - Active demande/incident
 * - All family members (unique, deduplicated)
 * - All documents associated with the demande (unique, deduplicated)
 *
 * @param contactId - The Dynamics contact ID (usually from useAuth)
 * @param enabled - Whether to enable the query (default: true if contactId exists)
 */
export function useFamilleData(contactId: string | undefined, enabled: boolean = true) {
  const query = useQuery<ParsedFamilleData, Error>({
    queryKey: ['familleData', contactId],
    queryFn: async () => {
      if (!contactId) {
        throw new Error('Contact ID is required');
      }
      return await fetchFamilleData(contactId);
    },
    enabled: enabled && !!contactId,
    staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
    gcTime: 30 * 60 * 1000, // Keep in cache for 30 minutes
    retry: false, // Don't retry on failure
    refetchOnWindowFocus: false, // Don't refetch when window regains focus
    refetchOnMount: false, // Don't refetch when component mounts if data exists
    refetchOnReconnect: false, // Don't refetch on network reconnect
  });

  return {
    familleData: query.data,
    contact: query.data?.contact,
    address: query.data?.address,
    famille: query.data?.famille,
    demande: query.data?.demande,
    familyMembers: query.data?.familyMembers ?? [],
    documents: query.data?.documents ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    isSuccess: query.isSuccess,
  };
}
