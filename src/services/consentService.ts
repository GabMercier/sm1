/**
 * Consent Service
 * Handles consent management for family representatives
 */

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

// Consent level type definition
export type ConsentLevel = 'full' | 'viewonly' | 'limited' | null;

export interface ConsentData {
  hasFamily: boolean;
  consentLevel: ConsentLevel;
  isRepresentant: boolean;
}

interface UpdateConsentResponse {
  success: boolean;
  message?: string;
}

/**
 * Updates the consent level for a MembreFamille record
 */
export async function updateConsent(
  membreFamilleId: string,
  consentLevel: ConsentLevel
): Promise<UpdateConsentResponse> {
  try {
    logger.debug(`Updating consent for MembreFamille ${membreFamilleId} to level: ${consentLevel}`);

    const flowUrl = `/_api/cloudflow/v1.0/trigger/e9e42118-e2f6-f011-8407-7ced8ddfd253`;

    // Convert consent level to Dynamics option set value
    let consentValue = 951780002; // Default to Limited
    if (consentLevel === 'full') {
      consentValue = 951780000;
    } else if (consentLevel === 'viewonly') {
      consentValue = 951780001;
    } else if (consentLevel === 'limited') {
      consentValue = 951780002;
    }

    // Get anti-forgery token using Microsoft official pattern
    const token = await getToken();

    // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
    // Use the schema's "title" field names: MembreID (string) and Consentement (number)
    const formData = new URLSearchParams();
    formData.append('__RequestVerificationToken', token);
    formData.append('eventData', JSON.stringify({
      MembreID: membreFamilleId,
      Consentement: consentValue,
    }));

    const response = await fetch(flowUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    if (!response.ok) {
      logger.error('Failed to update consent:', response.statusText);
      return {
        success: false,
        message: 'Failed to update consent level',
      };
    }

    const data = await response.json();
    logger.debug('Consent updated successfully:', data);

    return {
      success: true,
    };
  } catch (error) {
    logger.error('Error updating consent:', error);
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Checks if consent dialog is required for the user
 */
export function checkConsentRequired(contactData: any): boolean {
  // No consent needed if not in a family
  if (!contactData?.hasFamily && !contactData?.ramq_familyid) {
    return false;
  }

  // IMPORTANT: Representatives don't need to give consent - they manage it
  // UNLESS they just became a rep and need to set consent for OTHER existing reps
  if (contactData?.isRepresentant) {
    // Check if this rep has set consent (for other reps to access their data)
    const consentLevel = contactData?.consentLevel;

    // New reps who haven't set consent should be prompted
    if (consentLevel === null || consentLevel === undefined) {
      // Check if there are other reps in the family
      const hasOtherReps = contactData?.familyMembers?.some(
        (member: any) => member.vos_representantfamilial === true &&
                         member.vos_contact !== contactData.contactId
      );

      // If there are other reps, this new rep needs to give consent to them
      return hasOtherReps;
    }

    return false;
  }

  // Consent required if user is in family but hasn't set consent level
  const consentLevel = contactData?.consentLevel;

  return consentLevel === null || consentLevel === undefined;
}

/**
 * Gets display text and description for consent level
 */
export function getConsentDisplay(level: ConsentLevel, language: 'fr' | 'en' = 'fr') {
  const translations = {
    fr: {
      full: {
        title: 'Accès complet',
        description: 'Les représentants peuvent consulter et modifier vos informations personnelles',
      },
      viewonly: {
        title: 'Consultation seulement',
        description: 'Les représentants peuvent consulter vos informations personnelles, mais ne peuvent pas les modifier',
      },
      limited: {
        title: 'Accès limité',
        description: 'Les représentants peuvent voir uniquement votre nom (même accès que les membres non-représentants)',
      },
    },
    en: {
      full: {
        title: 'Full Access',
        description: 'Representatives can view and edit your personal information',
      },
      viewonly: {
        title: 'View Only',
        description: 'Representatives can view your personal information, but cannot edit it',
      },
      limited: {
        title: 'Limited Access',
        description: 'Representatives can only see your name (same access as non-representative members)',
      },
    },
  };

  return translations[language][level || 'limited'];
}

/**
 * Determines if a representative can edit a family member's data
 */
export function canEditMemberData(memberConsentLevel: ConsentLevel): boolean {
  return memberConsentLevel === 'full';
}

/**
 * Determines if a representative can view a family member's full data
 */
export function canViewFullMemberData(memberConsentLevel: ConsentLevel): boolean {
  return memberConsentLevel === 'full' || memberConsentLevel === 'viewonly';
}

/**
 * Determines what fields a representative can see based on consent
 */
export function getVisibleFields(memberConsentLevel: ConsentLevel) {
  if (memberConsentLevel === 'full' || memberConsentLevel === 'viewonly') {
    return {
      canSeeName: true,
      canSeeDateOfBirth: true,
      canSeeAddress: true,
      canSeePhone: true,
      canSeeEmail: true,
      canSeeSIN: true,
      canSeeMedicalInfo: true,
      canSeeCoverages: true,
    };
  }

  // Limited access - only name
  return {
    canSeeName: true,
    canSeeDateOfBirth: false,
    canSeeAddress: false,
    canSeePhone: false,
    canSeeEmail: false,
    canSeeSIN: false,
    canSeeMedicalInfo: false,
    canSeeCoverages: false,
  };
}
