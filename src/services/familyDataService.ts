/**
 * Family Data Service
 * Handles fetching comprehensive family member data via Power Automate flow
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

interface GetFamilyDataRequest {
  FamilleID: string;
}

export interface FamilyMemberContact {
  fullName: string;
  birthdate: string;
  email: string;
  phone: string;
}

export interface FamilyMemberDocument {
  vos_documentid: string;
  vos_fichier_name?: string;
  vos_typededocumentname?: string;
  createdon: string;
  [key: string]: any;
}

export interface FamilyMemberIncident {
  incidentid: string;
  ticketnumber?: string;
  title?: string;
  createdon: string;
  [key: string]: any;
}

export interface FamilyMemberCoverage {
  vos_couvertureid: string;
  vos_typedecouverturename?: string;
  vos_dateadmissibilite?: string;
  vos_entreevigueurcouverture_calc?: string;
  statuscode?: number;
  statecode?: number;
  [key: string]: any;
}

export interface FamilyMemberData {
  memberId: string;
  contactId: string;
  familyId?: string; // Extracted from incidents/coverages
  role: string;
  isRepresentative: boolean | string; // Can come as string "True" or "False" from flow
  status: number | string; // Can come as string from flow
  contact: FamilyMemberContact;
  documents: FamilyMemberDocument[] | string; // Can come as JSON string from flow
  incidents: FamilyMemberIncident[] | string; // Can come as JSON string from flow
  coverages: FamilyMemberCoverage[] | string; // Can come as JSON string from flow
}

export interface GetFamilyDataResponse {
  members?: FamilyMemberData[];
  success?: boolean;
  error?: string;
  message?: string;
}

interface UpdateMemberRequest {
  membreID: string;
  Rep: boolean;
}

export interface UpdateMemberResponse {
  success?: boolean;
  error?: string;
  message?: string;
}

/**
 * Update a family member's representative status
 *
 * @param membreId - The membre famille ID
 * @param isRepresentative - Whether the member should be a representative
 * @returns Promise indicating success or failure
 */
export async function updateMemberRepresentative(
  membreId: string,
  isRepresentative: boolean
): Promise<UpdateMemberResponse> {
  if (!membreId) {
    throw new Error('Membre ID is required');
  }

  logger.debug('Updating member representative status:', { membreId, isRepresentative });

  try {
    // Call Flow - Web - Update membre
    const flowUrl = '/_api/cloudflow/v1.0/trigger/7eb0843b-7ce0-f011-8406-000d3ae9a534';

    const requestBody: UpdateMemberRequest = {
      membreID: membreId,
      Rep: isRepresentative,
    };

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
      logger.error('Update member flow request failed:', { status: response.status, statusText: response.statusText, body: errorText });
      throw new Error(`Failed to update member: ${response.status} - ${response.statusText}`);
    }

    const responseData = await response.json();
    logger.debug('Update member flow response:', responseData);

    // Parse response - Power Pages wraps it in a "response" property
    let parsedResponse = responseData;

    // If response has a "response" property (Power Pages format)
    if (responseData && typeof responseData === 'object' && 'response' in responseData) {
      try {
        parsedResponse = JSON.parse(responseData.response);
      } catch (error) {
        logger.warn('Failed to parse nested response, using original');
      }
    }
    // If response is a string
    else if (typeof responseData === 'string') {
      try {
        parsedResponse = JSON.parse(responseData);
      } catch (error) {
        logger.warn('Failed to parse string response, using original');
      }
    }

    logger.debug('Parsed update member response:', parsedResponse);
    const result = parsedResponse || { success: true };
    logger.debug('Member representative status updated successfully:', result);
    return result;
  } catch (error) {
    logger.error('Error updating member representative status:', error);
    throw error;
  }
}

/**
 * Get comprehensive family member data including contacts, documents, and incidents
 *
 * @param familleId - The famille ID
 * @returns Promise with array of family members and their data
 */
export async function getFamilyData(
  familleId: string
): Promise<FamilyMemberData[]> {
  if (!familleId) {
    throw new Error('Famille ID is required');
  }

  logger.debug('Fetching family data for famille:', familleId);

  try {
    // Call Flow - Web - Get famille
    const flowUrl = '/_api/cloudflow/v1.0/trigger/872b0082-0cdb-f011-8406-000d3ae9a71c';

    const requestBody: GetFamilyDataRequest = {
      FamilleID: familleId,
    };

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
      logger.error('Family data flow request failed:', { status: response.status, statusText: response.statusText, body: errorText });
      throw new Error(`Failed to fetch family data: ${response.status} - ${response.statusText}`);
    }

    const responseData = await response.json();
    logger.debug('Family data flow response:', responseData);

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

    logger.debug('Parsed family data response:', parsedResponse);
    const result: string | GetFamilyDataResponse = parsedResponse;

    // The flow returns a string array that needs to be parsed
    let familyMembers: FamilyMemberData[];

    if (typeof result === 'string') {
      try {
        familyMembers = JSON.parse(result);
      } catch (error) {
        logger.error('Failed to parse family data string:', error);
        throw new Error('Invalid family data format received from flow');
      }
    } else if (result && typeof result === 'object' && 'familymembersarray' in result) {
      // Handle the case where the flow returns {familymembersarray: "[...]"}
      try {
        const arrayString = (result as any).familymembersarray;
        familyMembers = JSON.parse(arrayString);
      } catch (error) {
        logger.error('Failed to parse familymembersarray string:', error);
        throw new Error('Invalid family data format received from flow');
      }
    } else if (result && typeof result === 'object' && 'members' in result) {
      familyMembers = result.members || [];
    } else if (Array.isArray(result)) {
      familyMembers = result;
    } else {
      logger.error('Unexpected response format:', result);
      throw new Error('Unexpected family data format received from flow');
    }

    // Parse nested JSON strings in documents, incidents, and coverages, and normalize data types
    familyMembers = familyMembers.map(member => {
      let documents = member.documents;
      let incidents = member.incidents;
      let coverages = member.coverages;

      // Parse documents if it's a string
      if (typeof member.documents === 'string') {
        try {
          documents = JSON.parse(member.documents);
        } catch (error) {
          logger.warn('Failed to parse documents for member:', member.memberId, error);
          documents = [];
        }
      }

      // Parse incidents if it's a string
      if (typeof member.incidents === 'string') {
        try {
          incidents = JSON.parse(member.incidents);
        } catch (error) {
          logger.warn('Failed to parse incidents for member:', member.memberId, error);
          incidents = [];
        }
      }

      // Parse coverages if it's a string (check both 'couvertures' French and 'coverages' English)
      const coveragesField = (member as any).couvertures || member.coverages;
      if (typeof coveragesField === 'string') {
        try {
          coverages = JSON.parse(coveragesField);
          logger.debug(`Parsed ${coverages.length} coverage(s) for member ${member.memberId}`);
        } catch (error) {
          logger.warn('Failed to parse coverages for member:', member.memberId, error);
          coverages = [];
        }
      } else if (Array.isArray(coveragesField)) {
        coverages = coveragesField;
        logger.debug(`Found ${coverages.length} coverage(s) array for member ${member.memberId}`);
      }

      // Convert isRepresentative from string to boolean if needed
      let isRepresentative = member.isRepresentative;
      if (typeof isRepresentative === 'string') {
        isRepresentative = isRepresentative.toLowerCase() === 'true';
      }

      // Convert status from string to number if needed
      let status = member.status;
      if (typeof status === 'string') {
        status = parseInt(status, 10);
      }

      // Assign the familleId parameter to this member
      // Since we called getFamilyData(familleId) for this specific family,
      // all members returned belong to that family
      logger.debug(`Assigned famille ID ${familleId} to member ${member.memberId} (${member.contact.fullName})`);

      return {
        ...member,
        familyId: familleId, // Use the famille ID we queried with
        isRepresentative: isRepresentative as boolean,
        status: status as number,
        documents: documents || [],
        incidents: incidents || [],
        coverages: coverages || [],
      };
    });

    logger.debug(`Family data fetched successfully for ${familleId}: ${familyMembers.length} members`);
    return familyMembers;
  } catch (error) {
    logger.error('Error fetching family data:', error);
    throw error;
  }
}
