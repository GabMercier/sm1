/**
 * Service for managing RAMQ Demande (Case/Incident) operations
 * Handles creation and updates of demande records in Dynamics via Power Automate Flows
 */

import { DemandeCreationPayload, Step1FormData, FamilyMemberPayload, FamilyMemberContactMapping } from '@/types/demande';
import { COUNTRY_CODES, STATUT_ACTUEL, SITUATION_ACTUELLE, CASE_STATUS, CASE_TYPE, SEXE_BIOLOGIQUE, GENDER_CODE, NATIONALITE, ROLE_FAMILLE, REPRESENTANT_FAMILIALE } from '@/constants/dynamics-choices';
import { logger } from '@/lib/logger';
import { AppEnvironment, detectAppEnvironment } from '@/config/environment';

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

class DemandeService {
  private createDemandeFlowUrl: string;
  private updateDemandeFlowUrl: string;
  private createFamilleFlowUrl: string;
  private updateFamilleFlowUrl: string;
  private environment: AppEnvironment;

  constructor() {
    this.environment = detectAppEnvironment();

    if (this.environment !== 'unknown') {
      // Flow trigger GUIDs are identical across environments — the flows
      // kept their IDs when the site was copied between environments.
      this.createDemandeFlowUrl = '/_api/cloudflow/v1.0/trigger/ee17975b-53d1-f011-8543-000d3ae98a3f';
      this.updateDemandeFlowUrl = '/_api/cloudflow/v1.0/trigger/8dd3561d-54d1-f011-8543-000d3ae98a3f';
      this.createFamilleFlowUrl = '/_api/cloudflow/v1.0/trigger/347b7a54-04d5-f011-8543-7ced8ddfd253';
      this.updateFamilleFlowUrl = '/_api/cloudflow/v1.0/trigger/db0015ac-7fd9-f011-8406-000d3ae9a534';
    } else {
      this.createDemandeFlowUrl = '';
      this.updateDemandeFlowUrl = '';
      this.createFamilleFlowUrl = '';
      this.updateFamilleFlowUrl = '';
      logger.warn('Unknown environment, demande creation Flow URL not configured');
    }

    logger.debug(`Demande Service initialized for environment: ${this.environment}`);
  }

  /**
   * Creates a new demande (case/incident) in Dynamics
   * @param payload - The demande creation data
   * @param isDraft - Whether to create as draft (brouillon) or active
   * @returns Promise resolving to the created demande ID
   */
  async createDemande(payload: DemandeCreationPayload, isDraft: boolean = false): Promise<string> {
    if (!this.createDemandeFlowUrl) {
      throw new Error('Create demande Flow URL not configured for current environment');
    }

    logger.debug(`Creating demande (${isDraft ? 'brouillon' : 'active'}) for contact: ${payload.contactId}`);

    // Prepare the Flow payload
    const flowPayload = {
      contactId: payload.contactId,
      statuscode: isDraft ? CASE_STATUS.OUVERTURE_NOUVEAU_DOSSIER : CASE_STATUS.EN_TRAITEMENT,
      casetypecode: CASE_TYPE.DEMANDE_RAMQ,
      vos_datearriveequebec: payload.vos_datearriveequebec,
      vos_dateetablissementquebec: payload.vos_dateetablissementquebec,
      vos_dernierpaysderesidence: payload.vos_dernierpaysderesidence,
      vos_statutactuel: payload.vos_statutactuel,
      vos_situationactuelle: payload.vos_situationactuelle,
    };

    logger.debug('Sending demande creation request to Flow:', flowPayload);

    try {
      // Get anti-forgery token using Microsoft official pattern
      const token = await getToken();

      // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        UserID: flowPayload.contactId,
        Demande: JSON.stringify(flowPayload)
      }));

      const fetchResponse = await fetch(this.createDemandeFlowUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString()
      });

      if (!fetchResponse.ok) {
        const errorText = await fetchResponse.text();
        logger.error('Failed to create demande:', { status: fetchResponse.status, statusText: fetchResponse.statusText, body: errorText });
        throw new Error(`Failed to create demande: ${fetchResponse.status} - ${fetchResponse.statusText}`);
      }

      const response = await fetchResponse.json();
      logger.debug('Demande created successfully', response);

      // Parse response to get demande ID
      let demandeId: string | undefined;

      if (typeof response === 'string') {
        try {
          const parsedResponse = JSON.parse(response);
          // Try multiple possible field names for the demande ID
          demandeId = parsedResponse.demandeid || parsedResponse.incidentid || parsedResponse.body?.incidentid || parsedResponse.body?.demandeid;
        } catch (error) {
          logger.warn('Could not parse demande ID from response');
        }
      } else if (response?.demandeid) {
        demandeId = response.demandeid;
      } else if (response?.incidentid) {
        demandeId = response.incidentid;
      } else if (response?.body?.incidentid) {
        demandeId = response.body.incidentid;
      } else if (response?.body?.demandeid) {
        demandeId = response.body.demandeid;
      }

      if (!demandeId) {
        logger.warn('Demande created but ID not found in response');
      }

      return demandeId || '';
    } catch (error) {
      logger.error('Error creating demande:', error);
      throw error;
    }
  }

  /**
   * Updates an existing demande (case/incident) in Dynamics
   * @param demandeId - The ID of the demande to update
   * @param payload - The demande update data (partial)
   * @returns Promise resolving when update is complete
   */
  async updateDemande(demandeId: string, payload: Partial<DemandeCreationPayload>): Promise<void> {
    if (!this.updateDemandeFlowUrl) {
      throw new Error('Update demande Flow URL not configured for current environment');
    }

    logger.debug(`Updating demande ${demandeId} with data:`, payload);

    // Prepare the Flow payload
    const flowPayload = {
      incidentid: demandeId,
      ...payload,
    };

    logger.debug('Sending demande update request to Flow:', flowPayload);

    try {
      // Get anti-forgery token using Microsoft official pattern
      const token = await getToken();

      // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        DemandeID: demandeId,
        UpdateData: JSON.stringify(flowPayload)
      }));

      const response = await fetch(this.updateDemandeFlowUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString()
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to update demande:', { status: response.status, statusText: response.statusText, body: errorText });
        throw new Error(`Failed to update demande: ${response.status} - ${response.statusText}`);
      }

      const responseData = await response.json();
      logger.debug('Demande updated successfully', responseData);
    } catch (error) {
      logger.error('Error updating demande:', error);
      throw error;
    }
  }

  /**
   * Maps form data for a family member to Dynamics format
   * @param memberFormData - The form data from familyMembersPersonalInfo
   * @param familyRole - The family role (parent, child, legalGuardian, etc.)
   * @param isFamilyRepresentative - Whether this person is the family representative
   * @param contactId - Optional contact ID if updating existing contact
   * @param membrefamilleId - Optional vos_membrefamille ID if updating existing membership
   * @param demandeData - Optional Step1FormData containing demande information to pre-fill
   * @returns Mapped family member payload for Dynamics
   */
  mapFamilyMemberToDynamics(
    memberFormData: any,
    familyRole: string,
    isFamilyRepresentative: boolean,
    contactId?: string,
    membrefamilleId?: string,
    demandeData?: Step1FormData
  ): FamilyMemberPayload {
    // Map biological sex
    const biologicalSexMap: Record<string, number> = {
      'female': SEXE_BIOLOGIQUE.FEMININ,
      'male': SEXE_BIOLOGIQUE.MASCULIN,
    };

    // Map gender
    const genderMap: Record<string, number> = {
      'female': GENDER_CODE.FEMININ,
      'male': GENDER_CODE.MASCULIN,
      'other': GENDER_CODE.AUTRE,
    };

    // Map nationality keys to Dynamics codes
    const nationalityMap: Record<string, number> = {
      'canadian': NATIONALITE.CANADIENNE,
      'french': NATIONALITE.FRANCAISE,
      'algerian': NATIONALITE.ALGERIENNE,
      'moroccan': NATIONALITE.MAROCAINE,
      'haitian': NATIONALITE.HAITIENNE,
      'indian': NATIONALITE.INDIENNE,
      'italian': NATIONALITE.ITALIENNE,
      'mexican': NATIONALITE.MEXICAINE,
      'british': NATIONALITE.BRITANNIQUE,
      'chinese': NATIONALITE.CHINOISE,
      'lebanese': NATIONALITE.LIBANAISE,
      'nigerian': NATIONALITE.NIGERIANE,
      'brazilian': NATIONALITE.BRESILIENNE,
      'portuguese': NATIONALITE.PORTUGAISE,
      'vietnamese': NATIONALITE.VIETNAMIENNE,
      'ukrainian': NATIONALITE.UKRAINIENNE,
      'spanish': NATIONALITE.ESPAGNOLE,
      'tunisian': NATIONALITE.TUNISIENNE,
      'american': NATIONALITE.ETATS_UNIS,
    };

    // Map family role to Dynamics codes
    const familyRoleMap: Record<string, number> = {
      'parent': ROLE_FAMILLE.PARENT,
      'child': ROLE_FAMILLE.ENFANT,
      'legalGuardian': ROLE_FAMILLE.TUTEUR_LEGAL,
      'authorizedRepresentative': ROLE_FAMILLE.REPRESENTANT_AUTORISE,
      'parentSpouse': ROLE_FAMILLE.CONJOINT_DU_PARENT,
    };

    const payload: FamilyMemberPayload = {
      contactid: contactId, // Include contact ID if updating
      membrefamilleid: membrefamilleId, // Include membre famille ID if updating
      firstname: memberFormData.firstName,
      lastname: memberFormData.lastName,
      middlename: memberFormData.middleNames || undefined,
      vos_nomnaissance: memberFormData.birthName || undefined,
      vos_nomusage: memberFormData.usageName || undefined,
      birthdate: memberFormData.dateOfBirth ? new Date(memberFormData.dateOfBirth).toISOString() : new Date().toISOString(),
      vos_sexebiologique: biologicalSexMap[memberFormData.biologicalSex] || SEXE_BIOLOGIQUE.FEMININ,
      gendercode: genderMap[memberFormData.gender] || GENDER_CODE.FEMININ,
      vos_nas: memberFormData.sin || undefined,
      vos_nationalite: nationalityMap[memberFormData.nationality] || NATIONALITE.CANADIENNE,
      vos_doublenationalite: memberFormData.secondNationality ? nationalityMap[memberFormData.secondNationality] : undefined,
      emailaddress1: memberFormData.email || undefined,
      vos_roledanslafamille: familyRoleMap[familyRole] || ROLE_FAMILLE.ENFANT,
      vos_representantfamiliale: isFamilyRepresentative, // Send as boolean (true/false)
    };

    // Map addresses to address1_* and address2_* fields (flatten instead of nested array)
    if (memberFormData.addresses && memberFormData.addresses.length > 0) {
      // Principal address (address1)
      const principalAddress = memberFormData.addresses[0];
      payload.address1_line1 = principalAddress.addressLine1;
      payload.address1_line2 = principalAddress.addressLine2 || undefined;
      payload.address1_city = principalAddress.city;
      payload.address1_stateorprovince = principalAddress.province;
      payload.address1_postalcode = principalAddress.postalCode;
      payload.address1_country = principalAddress.country;

      // Secondary address (address2) if exists
      if (memberFormData.addresses.length > 1) {
        const secondaryAddress = memberFormData.addresses[1];
        payload.address2_line1 = secondaryAddress.addressLine1;
        payload.address2_line2 = secondaryAddress.addressLine2 || undefined;
        payload.address2_city = secondaryAddress.city;
        payload.address2_stateorprovince = secondaryAddress.province;
        payload.address2_postalcode = secondaryAddress.postalCode;
        payload.address2_country = secondaryAddress.country;
      }
    }

    // Map phones to telephone1 and mobilephone fields
    if (memberFormData.phones && memberFormData.phones.length > 0) {
      payload.telephone1 = memberFormData.phones[0].number;

      if (memberFormData.phones.length > 1) {
        payload.mobilephone = memberFormData.phones[1].number;
      }
    }

    // Add demande-related fields if provided (pre-filled from représentant familial)
    if (demandeData) {
      // Map dates
      if (demandeData.datearriveequebec) {
        payload.vos_datearriveequebec = demandeData.datearriveequebec;
      }
      if (demandeData.dateetablissementquebec) {
        payload.vos_dateetablissementquebec = demandeData.dateetablissementquebec;
      }

      // Map country code
      if (demandeData.dernierpaysderesidence && demandeData.dernierpaysderesidence in COUNTRY_CODES) {
        payload.vos_dernierpaysderesidence = COUNTRY_CODES[demandeData.dernierpaysderesidence as keyof typeof COUNTRY_CODES];
      }

      // Map statut actuel (Situation)
      if (demandeData.statutactuel && demandeData.statutactuel in STATUT_ACTUEL) {
        payload.vos_statutactuel = STATUT_ACTUEL[demandeData.statutactuel as keyof typeof STATUT_ACTUEL];
      }

      // Map situation actuelle (Statut preinscription)
      if (demandeData.situationactuelle && demandeData.situationactuelle in SITUATION_ACTUELLE) {
        payload.vos_situationactuelle = SITUATION_ACTUELLE[demandeData.situationactuelle as keyof typeof SITUATION_ACTUELLE];
      }
    }

    return payload;
  }

  /**
   * Creates a famille and family members in Dynamics
   * @param contactId - The ID of the logged-in contact (family representative)
   * @param demandeId - The ID of the demande to associate with the famille
   * @param membres - Array of family member data to create
   * @returns Promise resolving to array of contact mappings (contactId, memberId, firstname, birthdate)
   */
  async createFamille(contactId: string, demandeId: string, membres: FamilyMemberPayload[]): Promise<FamilyMemberContactMapping[]> {
    if (!this.createFamilleFlowUrl) {
      throw new Error('Create famille Flow URL not configured for current environment');
    }

    logger.debug(`Creating famille for contact: ${contactId}, demande: ${demandeId} with ${membres.length} member(s)`);
    logger.debug('Membres data:', membres);

    try {
      // Get anti-forgery token using Microsoft official pattern
      const token = await getToken();

      // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        ContactID: contactId,
        DemandeID: demandeId,
        Membres: JSON.stringify(membres)
      }));

      const fetchResponse = await fetch(this.createFamilleFlowUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString()
      });

      if (!fetchResponse.ok) {
        const errorText = await fetchResponse.text();
        logger.error('Failed to create famille:', { status: fetchResponse.status, statusText: fetchResponse.statusText, body: errorText });
        throw new Error(`Failed to create famille: ${fetchResponse.status} - ${fetchResponse.statusText}`);
      }

      const response = await fetchResponse.json();
      logger.debug('Famille created successfully', response);

      // Extract and parse the contacts array from the Flow response
      // The response is an object, but contacts property is a JSON string
      let contacts: FamilyMemberContactMapping[] = [];

      try {
        // First parse response if it's a string
        let parsedResponse = response;
        if (typeof response === 'string') {
          parsedResponse = JSON.parse(response);
        }

        // Now parse the contacts property which is a JSON string
        if (parsedResponse?.contacts) {
          contacts = JSON.parse(parsedResponse.contacts);
          logger.debug('Contact mappings parsed from Flow:', contacts);
        } else if (parsedResponse?.Contacts) {
          contacts = JSON.parse(parsedResponse.Contacts);
          logger.debug('Contact mappings from Flow:', contacts);
        } else {
          logger.warn('No contacts returned from Flow response');
        }
      } catch (parseError) {
        logger.error('Error parsing contacts from Flow response:', parseError, response);
      }

      return contacts;
    } catch (error) {
      logger.error('Error creating famille:', error);
      throw error;
    }
  }

  /**
   * Updates an existing famille and family members in Dynamics
   * @param contactId - The ID of the logged-in contact (family representative)
   * @param familleId - The ID of the famille record to update
   * @param membres - Array of family member data to update
   * @returns Promise resolving when famille update is complete
   */
  async updateFamille(contactId: string, familleId: string, membres: FamilyMemberPayload[]): Promise<void> {
    if (!this.updateFamilleFlowUrl) {
      throw new Error('Update famille Flow URL not configured for current environment');
    }

    logger.debug(`Updating famille ${familleId} for contact: ${contactId} with ${membres.length} member(s)`);
    logger.debug('Membres data:', membres);

    try {
      // Get anti-forgery token using Microsoft official pattern
      const token = await getToken();

      // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        Membres: JSON.stringify(membres),
        familleId: familleId
      }));

      const response = await fetch(this.updateFamilleFlowUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString()
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to update famille:', { status: response.status, statusText: response.statusText, body: errorText });
        throw new Error(`Failed to update famille: ${response.status} - ${response.statusText}`);
      }

      const responseData = await response.json();
      logger.debug('Famille updated successfully', responseData);
    } catch (error) {
      logger.error('Error updating famille:', error);
      throw error;
    }
  }

  /**
   * Submit demande for final processing (changes status)
   * @param userId - The contact ID of the user
   * @param demandeId - The demande/incident ID
   * @returns Promise resolving to the confirmation number
   */
  async submitDemande(userId: string, demandeId: string): Promise<string> {
    if (!this.updateDemandeFlowUrl) {
      throw new Error('Update demande Flow URL not configured for current environment');
    }

    logger.debug(`Submitting demande ${demandeId} for user ${userId}`);

    try {
      // Get anti-forgery token using Microsoft official pattern
      const token = await getToken();

      // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        UserID: userId,
        Demande: demandeId
      }));

      const response = await fetch(this.updateDemandeFlowUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString()
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to submit demande:', { status: response.status, statusText: response.statusText, body: errorText });
        throw new Error(`Failed to submit demande: ${response.status} - ${response.statusText}`);
      }

      const responseData = await response.json();
      logger.debug('Demande submitted successfully', responseData);

      // Parse response - Power Pages may wrap it
      let parsedResponse = responseData;
      if (responseData && typeof responseData === 'object' && 'response' in responseData) {
        try {
          parsedResponse = JSON.parse(responseData.response);
        } catch (error) {
          // Silent fallback to original response
        }
      } else if (typeof responseData === 'string') {
        try {
          parsedResponse = JSON.parse(responseData);
        } catch (error) {
          // Silent fallback to original response
        }
      }

      const result = parsedResponse;

      // Extract confirmation number from response
      const confirmationNumber = result.Confirmation || result.confirmation || '';
      logger.debug('Confirmation number:', confirmationNumber);

      return confirmationNumber;
    } catch (error) {
      logger.error('Error submitting demande:', error);
      throw error;
    }
  }

  /**
   * Submits multiple demandes for final processing via Update Demande Flow
   * Sends demande IDs as a JSON stringified array in the Demande parameter
   * The flow will use Parse JSON to detect if it's an array and loop through them
   *
   * @param userId - The contact ID of the user
   * @param demandeIds - Array of demande/incident IDs
   * @returns Promise resolving to array of confirmation numbers
   */
  async submitMultipleDemandes(userId: string, demandeIds: string[]): Promise<string[]> {
    if (!this.updateDemandeFlowUrl) {
      throw new Error('Update demande Flow URL not configured for current environment');
    }

    logger.debug(`Submitting ${demandeIds.length} demandes for user ${userId}`, demandeIds);

    try {
      // Get anti-forgery token using Microsoft official pattern
      const token = await getToken();

      // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        UserID: userId,
        Demande: JSON.stringify(demandeIds) // Sending array as JSON string
      }));

      const response = await fetch(this.updateDemandeFlowUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString()
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to submit multiple demandes:', { status: response.status, statusText: response.statusText, body: errorText });
        throw new Error(`Failed to submit multiple demandes: ${response.status} - ${response.statusText}`);
      }

      const responseData = await response.json();
      logger.debug('Multiple demandes submitted successfully', responseData);

      // Parse response - Power Pages may wrap it
      let parsedResponse = responseData;
      if (responseData && typeof responseData === 'object' && 'response' in responseData) {
        try {
          parsedResponse = JSON.parse(responseData.response);
        } catch (error) {
          // Silent fallback to original response
        }
      } else if (typeof responseData === 'string') {
        try {
          parsedResponse = JSON.parse(responseData);
        } catch (error) {
          // Silent fallback to original response
        }
      }

      const result = parsedResponse;

      // Extract confirmation numbers from response
      // The flow should return an array of confirmations
      let confirmations: string[] = [];

      if (Array.isArray(result)) {
        // If result is already an array of confirmation numbers
        confirmations = result;
      } else if (result.Confirmations || result.confirmations) {
        // If result has a Confirmations array property
        const confirmationsData = result.Confirmations || result.confirmations;
        if (typeof confirmationsData === 'string') {
          try {
            // First try standard JSON parse
            confirmations = JSON.parse(confirmationsData);
          } catch (error) {
            // If that fails, try to parse a string with single quotes (non-standard JSON)
            try {
              // Replace single quotes with double quotes and parse
              const fixedJson = confirmationsData.replace(/'/g, '"');
              confirmations = JSON.parse(fixedJson);
            } catch (secondError) {
              logger.warn('Failed to parse confirmations string, using as single value');
              confirmations = [confirmationsData];
            }
          }
        } else if (Array.isArray(confirmationsData)) {
          confirmations = confirmationsData;
        }
      } else if (result.Confirmation || result.confirmation) {
        // Fallback: single confirmation number
        confirmations = [result.Confirmation || result.confirmation];
      }

      logger.debug('Confirmation numbers:', confirmations);

      return confirmations;
    } catch (error) {
      logger.error('Error submitting multiple demandes:', error);
      throw error;
    }
  }

  /**
   * Saves Step 1 form data to localStorage
   */
  saveStep1Data(data: Step1FormData): void {
    try {
      localStorage.setItem('ramq_step1_data', JSON.stringify(data));
      logger.debug('Step 1 data saved to localStorage');
    } catch (error) {
      logger.error('Failed to save Step 1 data to localStorage:', error);
      throw new Error('Failed to save form data');
    }
  }

  /**
   * Retrieves Step 1 form data from localStorage
   */
  getStep1Data(): Step1FormData | null {
    try {
      const data = localStorage.getItem('ramq_step1_data');
      if (!data) {
        return null;
      }
      return JSON.parse(data) as Step1FormData;
    } catch (error) {
      logger.error('Failed to retrieve Step 1 data from localStorage:', error);
      return null;
    }
  }

  /**
   * Clears Step 1 form data from localStorage
   */
  clearStep1Data(): void {
    try {
      localStorage.removeItem('ramq_step1_data');
      logger.debug('Step 1 data cleared from localStorage');
    } catch (error) {
      logger.error('Failed to clear Step 1 data from localStorage:', error);
    }
  }

  /**
   * Creates demande payload from Step 1 form data
   */
  createPayloadFromStep1Data(contactId: string, step1Data: Step1FormData): DemandeCreationPayload {
    const payload: DemandeCreationPayload = {
      contactId,
      statuscode: CASE_STATUS.EN_TRAITEMENT, // Will be overridden by isDraft parameter
      casetypecode: CASE_TYPE.DEMANDE_RAMQ,
    };

    // Map dates
    if (step1Data.datearriveequebec) {
      payload.vos_datearriveequebec = step1Data.datearriveequebec;
    }
    if (step1Data.dateetablissementquebec) {
      payload.vos_dateetablissementquebec = step1Data.dateetablissementquebec;
    }

    // Map country code
    if (step1Data.dernierpaysderesidence && step1Data.dernierpaysderesidence in COUNTRY_CODES) {
      payload.vos_dernierpaysderesidence = COUNTRY_CODES[step1Data.dernierpaysderesidence as keyof typeof COUNTRY_CODES];
    }

    // Map statut actuel (Situation)
    if (step1Data.statutactuel && step1Data.statutactuel in STATUT_ACTUEL) {
      payload.vos_statutactuel = STATUT_ACTUEL[step1Data.statutactuel as keyof typeof STATUT_ACTUEL];
    }

    // Map situation actuelle (Statut preinscription)
    if (step1Data.situationactuelle && step1Data.situationactuelle in SITUATION_ACTUELLE) {
      payload.vos_situationactuelle = SITUATION_ACTUELLE[step1Data.situationactuelle as keyof typeof SITUATION_ACTUELLE];
    }

    return payload;
  }
}

export const demandeService = new DemandeService();
