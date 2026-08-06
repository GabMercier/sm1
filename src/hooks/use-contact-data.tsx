import { useQuery } from '@tanstack/react-query';
import { contactService } from '../services/contactService';
import type { NormalizedContactData } from '../types/contact';
import { logger } from '@/lib/logger';

/**
 * Custom hook to fetch and cache contact data from Microsoft Dynamics
 *
 * This hook automatically fetches contact data when a contactId is provided
 * and caches the result using React Query
 *
 * @param contactId - The Dynamics contact ID (usually from useAuth)
 * @param enabled - Whether to enable the query (default: true if contactId exists)
 */
export function useContactData(contactId: string | undefined, enabled: boolean = true) {
  const query = useQuery<NormalizedContactData, Error>({
    queryKey: ['contactData', contactId],
    queryFn: async () => {
      if (!contactId) {
        throw new Error('Contact ID is required');
      }
      return await contactService.fetchContactData(contactId);
    },
    enabled: enabled && !!contactId,
    staleTime: 0, // Always consider data stale to ensure fresh data on navigation
    gcTime: 30 * 60 * 1000, // Keep in cache for 30 minutes (formerly cacheTime)
    retry: false, // Don't retry on failure - contact data should be consistent
    refetchOnWindowFocus: false, // Don't refetch when window regains focus
    refetchOnMount: true, // Always refetch when component mounts to get latest data
    refetchOnReconnect: false, // Don't refetch on network reconnect
    refetchInterval: false, // Don't poll
  });

  return {
    contactData: query.data,
    isLoading: query.isLoading,
    isRefetching: query.isRefetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    isSuccess: query.isSuccess,
  };
}

/**
 * Hook to prefetch contact data (useful for preloading on login)
 */
export function usePrefetchContactData() {
  // This can be used to prefetch data without actually subscribing to it
  // Useful for warming up the cache on login
  return {
    prefetch: async (contactId: string) => {
      if (!contactId) return;
      try {
        await contactService.fetchContactData(contactId);
      } catch (error) {
        logger.error('Failed to prefetch contact data:', error);
      }
    },
  };
}
