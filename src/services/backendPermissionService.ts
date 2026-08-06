/**
 * Backend Permission Service
 * Fetches agent-managed permissions from vos_membrefamilleacces via Power Automate flow.
 * Flow: "Web - Get - Permissions"
 */

import type { BackendPermissionRecord } from '../types/backendPermission';
import { logger } from '@/lib/logger';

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
 * Fetch backend permissions for a contact.
 *
 * Calls the "Web - Get - Permissions" flow which queries the vos_membrefamilleacces table
 * for all records where the user is either the subject or the target.
 *
 * @param contactId - The logged-in user's Contact ID
 * @param membreId  - The logged-in user's MembreFamille ID
 * @returns Array of BackendPermissionRecord
 */
export async function fetchBackendPermissions(
  contactId: string,
  membreId: string
): Promise<BackendPermissionRecord[]> {
  if (!contactId || !membreId) {
    throw new Error('ContactID and MembreID are required');
  }

  logger.debug('Fetching backend permissions for contact:', contactId, 'membre:', membreId);

  try {
    const flowUrl = '/_api/cloudflow/v1.0/trigger/36543504-0701-f111-8407-7ced8ddfd253';

    const token = await getToken();

    const formData = new URLSearchParams();
    formData.append('__RequestVerificationToken', token);
    formData.append('eventData', JSON.stringify({
      ContactID: contactId,   // Title from flow trigger schema (property: text)
      MembreID: membreId,     // Title from flow trigger schema (property: text_1)
    }));

    const response = await fetch(flowUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error('Permissions flow request failed:', {
        status: response.status,
        statusText: response.statusText,
        body: errorText,
      });
      throw new Error(`Failed to fetch permissions: ${response.status} - ${response.statusText}`);
    }

    const responseData = await response.json();
    logger.debug('Permissions flow raw response:', responseData);

    // Parse response - Power Pages wraps it in a "response" property
    let parsedResponse = responseData;

    if (responseData && typeof responseData === 'object' && 'response' in responseData) {
      try {
        parsedResponse = JSON.parse(responseData.response);
        // Check for double-wrapping
        if (parsedResponse && typeof parsedResponse === 'object' && 'response' in parsedResponse) {
          parsedResponse = JSON.parse(parsedResponse.response);
        }
      } catch {
        logger.warn('Failed to parse nested response, using original');
      }
    } else if (typeof responseData === 'string') {
      try {
        parsedResponse = JSON.parse(responseData);
        if (parsedResponse && typeof parsedResponse === 'object' && 'response' in parsedResponse) {
          parsedResponse = JSON.parse(parsedResponse.response);
        }
      } catch {
        logger.warn('Failed to parse string response, using original');
      }
    }

    logger.debug('Parsed permissions response:', parsedResponse);

    // Extract the Permissions field (string from Compose action)
    let permissions: BackendPermissionRecord[] = [];

    if (Array.isArray(parsedResponse)) {
      permissions = parsedResponse;
    } else if (typeof parsedResponse === 'string') {
      try {
        permissions = JSON.parse(parsedResponse);
      } catch {
        logger.warn('Failed to parse permissions string');
      }
    } else if (parsedResponse && typeof parsedResponse === 'object') {
      // The flow output has a "Permissions" string field from the Compose action
      const permissionsField = parsedResponse.Permissions || parsedResponse.permissions;
      if (typeof permissionsField === 'string') {
        try {
          permissions = JSON.parse(permissionsField);
        } catch {
          logger.warn('Failed to parse Permissions field');
        }
      } else if (Array.isArray(permissionsField)) {
        permissions = permissionsField;
      }
    }

    logger.debug(`Fetched ${permissions.length} permission record(s):`, permissions);
    return permissions;
  } catch (error) {
    logger.error('Error fetching backend permissions:', error);
    throw error;
  }
}
