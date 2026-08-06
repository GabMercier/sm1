import { useState, useEffect } from 'react';
import { logger } from '@/lib/logger';

interface PowerPagesUser {
  userName?: string;
  firstName?: string;
  lastName?: string;
  contactId?: string;
  emailAddress1?: string;
  [key: string]: any;
}

interface UseAuthResult {
  user: PowerPagesUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

/**
 * Hook to access Power Pages user authentication state
 * Reads user information from window.Microsoft.Dynamic365.Portal.User
 */
export const useAuth = (): UseAuthResult => {
  const [user, setUser] = useState<PowerPagesUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Function to get user from Power Pages context
    const getUserFromPowerPages = (): PowerPagesUser | null => {
      try {
        const powerPagesUser = (window as any)['Microsoft']?.Dynamic365?.Portal?.User;

        if (powerPagesUser && powerPagesUser.userName) {
          return {
            userName: powerPagesUser.userName || '',
            firstName: powerPagesUser.firstName || '',
            lastName: powerPagesUser.lastName || '',
            contactId: powerPagesUser.contactId || '',
            emailAddress1: powerPagesUser.emailAddress1 || powerPagesUser.userName || '',
            ...powerPagesUser
          };
        }

        return null;
      } catch (error) {
        logger.error('Error reading Power Pages user:', error);
        return null;
      }
    };

    // Try to get user immediately
    const currentUser = getUserFromPowerPages();
    setUser(currentUser);
    setIsLoading(false);

    // Also try after a short delay in case Power Pages context loads late
    const timeout = setTimeout(() => {
      const delayedUser = getUserFromPowerPages();
      if (delayedUser && !currentUser) {
        setUser(delayedUser);
      }
    }, 500);

    return () => clearTimeout(timeout);
  }, []);

  return {
    user,
    isAuthenticated: !!user?.userName,
    isLoading
  };
};

/**
 * Logout function - redirects to Power Pages logout
 */
export const logout = (returnUrl: string = '/') => {
  window.location.href = `/Account/Login/LogOff?returnUrl=${encodeURIComponent(returnUrl)}`;
};

/**
 * Login function - redirects to Power Pages login
 */
export const login = (returnUrl: string = '/') => {
  window.location.href = `/Account/Login/LocalLogin?returnUrl=${encodeURIComponent(returnUrl)}`;
};
