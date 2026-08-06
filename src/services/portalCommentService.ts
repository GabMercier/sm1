/**
 * Portal Comment Service
 * Handles creating portal comments (messages) via Power Automate flow
 */

import { logger } from '@/lib/logger';

// Power Pages shell interface for getTokenDeferred (Microsoft official pattern)
interface ShellTokenDeferred {
  done: (callback: (token: string) => void) => ShellTokenDeferred;
  fail: (callback: () => void) => ShellTokenDeferred;
}

/**
 * Helper function to get anti-forgery token from Power Pages shell
 * shell.getTokenDeferred() returns a native Promise in SPAs
 */
async function getToken(): Promise<string> {
  const shell = (window as any).shell;
  if (!shell || typeof shell.getTokenDeferred !== 'function') {
    throw new Error('Power Pages shell.getTokenDeferred is not available');
  }

  // shell.getTokenDeferred() returns a native Promise with the token value directly
  const token = await shell.getTokenDeferred();

  if (!token || typeof token !== 'string') {
    throw new Error('Invalid token received from shell.getTokenDeferred');
  }

  return token;
}

interface CreatePortalCommentResponse {
  idodata?: string; // OData URL returned by flow (e.g., "https://.../adx_portalcomments(guid)")
  IDOData?: string; // Alternative casing
  success?: boolean;
  portalCommentId?: string;
  message?: string;
  error?: string;
}

/**
 * Helper function to convert File to base64 with metadata
 */
async function fileToBase64WithMetadata(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      // Extract just the base64 part (remove "data:mime/type;base64," prefix)
      const base64Data = base64.split(',')[1];

      // Create file object matching Flow schema (only name and contentBytes)
      const fileData = {
        name: file.name,
        contentBytes: base64Data
      };

      resolve(JSON.stringify(fileData));
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Create a new portal comment (message) for a demande or contact
 *
 * @param contactId - The contact ID (logged-in user who is sending the message)
 * @param targetContactId - The contact ID this message is about (could be self or a family member)
 * @param incidentId - Optional incident/demande ID (if the target has an active demande)
 * @param body - The message body/content
 * @param file - Optional file attachment
 * @returns Promise with the created portal comment ID
 */
export async function createPortalComment(
  contactId: string,
  targetContactId: string,
  incidentId: string | undefined,
  body: string,
  file?: File | null
): Promise<CreatePortalCommentResponse> {
  if (!contactId) {
    throw new Error('Contact ID is required');
  }

  if (!targetContactId) {
    throw new Error('Target contact ID is required');
  }

  if (!body || !body.trim()) {
    throw new Error('Message body is required');
  }

  logger.debug('Creating portal comment:', { contactId, targetContactId, incidentId, bodyLength: body.length });

  try {
    // Call Flow - Web - Create portal comment
    // DEV: /_api/cloudflow/v1.0/trigger/2bf14f66-a1da-f011-8406-000d3ae9a71c
    const flowUrl = '/_api/cloudflow/v1.0/trigger/2bf14f66-a1da-f011-8406-000d3ae9a71c';

    // Convert file to base64 if provided
    let fileData: string | undefined;
    if (file) {
      logger.debug('Converting file to base64:', file.name);
      fileData = await fileToBase64WithMetadata(file);
    }

    // Build request body with separate parameters:
    // - ContactID: logged-in user (who is sending)
    // - TargetContactID: the contact this message is about
    // - DemandeID: optional incident ID (only if there's an active demande)
    // Flow should use DemandeID for regardingobjectid if provided, otherwise TargetContactID
    const requestBody: any = {
      ContactID: contactId,
      TargetContactID: targetContactId,
      Body: body
    };

    // Only add DemandeID if there's an actual incident
    if (incidentId) {
      requestBody.DemandeID = incidentId;
    }

    // Only add Doc parameter if file is provided (Flow can't accept null for file type)
    if (fileData) {
      requestBody.Doc = JSON.parse(fileData);
    }

    logger.debug('Sending to Flow:', {
      ContactID: contactId,
      TargetContactID: targetContactId,
      DemandeID: incidentId || '(none)',
      BodyLength: body.length,
      HasDoc: !!fileData
    });

    // Get anti-forgery token using Microsoft official pattern
    const token = await getToken();

    // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
    const formData = new URLSearchParams();
    formData.append('__RequestVerificationToken', token);
    formData.append('eventData', JSON.stringify(requestBody));

    const response = await fetch(flowUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString()
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error('Portal comment flow request failed:', { status: response.status, statusText: response.statusText, body: errorText });
      throw new Error(`Failed to create portal comment: ${response.status} - ${response.statusText}`);
    }

    const responseData = await response.json();
    logger.debug('Portal comment flow response:', responseData);

    // Parse response - Power Pages wraps it in a "response" property
    let parsedResponse = responseData;

    // If response has a "response" property (Power Pages format)
    if (responseData && typeof responseData === 'object' && 'response' in responseData) {
      try {
        parsedResponse = JSON.parse(responseData.response);
        // Check if it's still nested (sometimes Power Pages double-wraps)
        if (parsedResponse && typeof parsedResponse === 'object' && 'response' in parsedResponse) {
          parsedResponse = JSON.parse(parsedResponse.response);
        }
      } catch (error) {
        logger.warn('Failed to parse nested response, using original');
      }
    }
    // If response is a string
    else if (typeof responseData === 'string') {
      try {
        parsedResponse = JSON.parse(responseData);
        // Check if it's still nested
        if (parsedResponse && typeof parsedResponse === 'object' && 'response' in parsedResponse) {
          parsedResponse = JSON.parse(parsedResponse.response);
        }
      } catch (error) {
        logger.warn('Failed to parse string response, using original');
      }
    }

    logger.debug('Parsed portal comment response:', parsedResponse);
    logger.debug('Portal comment created successfully:', parsedResponse);
    return parsedResponse;
  } catch (error) {
    logger.error('Error creating portal comment:', error);
    throw error;
  }
}
