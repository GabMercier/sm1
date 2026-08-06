import { useEffect } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { logger } from '@/lib/logger';

const SESSION_KEY = 'ramq_lastLoginTracked';
const LAST_LOGIN_FLOW_URL = '/_api/cloudflow/v1.0/trigger/34958241-2408-f111-8407-000d3ae9a534';

/**
 * Helper function to get anti-forgery token from Power Pages shell
 */
async function getToken(): Promise<string> {
  const shell = (window as any).shell;
  if (!shell || typeof shell.getTokenDeferred !== 'function') {
    throw new Error('Power Pages shell.getTokenDeferred is not available');
  }
  const token = await shell.getTokenDeferred();
  if (!token || typeof token !== 'string') {
    throw new Error('Invalid token received from shell.getTokenDeferred');
  }
  return token;
}

/**
 * Hook to track user's last login timestamp.
 * Calls a Power Automate flow once per session to update adx_identity_lastsuccessfullogin.
 * Fire-and-forget - does not block or show errors to the user.
 */
export function useLastLoginTracker() {
  const { user, isAuthenticated } = useAuth();

  useEffect(() => {
    // Only track for authenticated users with contactId
    if (!isAuthenticated || !user?.contactId) return;

    // Only track once per session
    if (sessionStorage.getItem(SESSION_KEY)) return;

    // Fire and forget - async function that we don't await
    const trackLogin = async () => {
      try {
        // Get anti-forgery token
        const token = await getToken();

        // Build form data following Power Pages pattern
        // See: src/services/FLOW_TRIGGER_INSTRUCTIONS.md
        const formData = new URLSearchParams();
        formData.append('__RequestVerificationToken', token);
        formData.append('eventData', JSON.stringify({
          contactId: user.contactId  // Use the TITLE from the flow trigger schema
        }));

        await fetch(LAST_LOGIN_FLOW_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formData.toString()
        });
      } catch (err) {
        // Silent fail - non-critical operation
        logger.warn('Last login tracking failed:', err);
      }
    };

    trackLogin();

    // Mark as tracked for this session
    sessionStorage.setItem(SESSION_KEY, new Date().toISOString());

  }, [isAuthenticated, user?.contactId]);
}
