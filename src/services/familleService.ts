/**
 * Service for fetching famille (family) and documents data from Microsoft Dynamics
 * Handles parsing of OData responses from FetchXML queries with flattened structure
 */

import { logger } from '@/lib/logger';

// OData Response Structure from Flow
interface ODataResponse {
  '@odata.context': string;
  '@Microsoft.Dynamics.CRM.totalrecordcount': number;
  '@Microsoft.Dynamics.CRM.totalrecordcountlimitexceeded': boolean;
  '@Microsoft.Dynamics.CRM.globalmetadataversion': string;
  value: ODataRow[];
}

// Flattened row from FetchXML with link-entities
interface ODataRow {
  '@odata.etag': string;
  contactid: string;
  firstname?: string;
  lastname?: string;
  emailaddress1?: string;
  birthdate?: string;
  gendercode?: number;
  vos_sexebiologique?: number;
  vos_nas?: string;
  vos_nationalite?: number;
  vos_doublenationalite?: number;
  [key: string]: any; // For all flattened properties like "FamilyMemberContact.contactid"
}

// Normalized Family Member (Contact from famille)
export interface FamilyMemberContact {
  contactid: string;
  firstname?: string;
  lastname?: string;
  emailaddress1?: string;
  birthdate?: string;
  gendercode?: number;
  vos_sexebiologique?: number;
  vos_nas?: string;
  vos_nationalite?: number;
  vos_doublenationalite?: number;
  // From vos_membrefamille link
  vos_membrefamilleid?: string;
  vos_roledanslafamille?: number;
  vos_representantfamilial?: boolean;
}

// Normalized Document
export interface FamilleDocument {
  vos_documentid: string;
  vos_contactproprietaire?: string;
  createdon?: string;
  vos_nodoc?: string;
  vos_fichier_name?: string;
  statuscode?: number;
  statecode?: number;
  vos_typededocument?: number;
  vos_statutvaliditedocument?: number;
  vos_ai_matchscore?: number;
  vos_ai_explanation?: string;
}

// Normalized Demande/Incident
export interface DemandeInfo {
  incidentid: string;
  ticketnumber?: string;
  title?: string;
  statuscode?: number;
  statecode?: number;
  createdon?: string;
  casetypecode?: number;
}

// Normalized Famille
export interface FamilleInfo {
  vos_familleid: string;
  vos_codefamille?: string;
}

// Complete parsed response
export interface ParsedFamilleData {
  contact: {
    contactid: string;
    firstname?: string;
    lastname?: string;
    emailaddress1?: string;
    birthdate?: string;
    gendercode?: number;
    vos_sexebiologique?: number;
    vos_nas?: string;
    vos_nationalite?: number;
    vos_doublenationalite?: number;
  };
  address?: {
    customeraddressid?: string;
    line1?: string;
    line2?: string;
    city?: string;
    stateorprovince?: string;
    postalcode?: string;
    country?: string;
    addressnumber?: number;
  };
  famille?: FamilleInfo;
  demande?: DemandeInfo;
  familyMembers: FamilyMemberContact[];
  documents: FamilleDocument[];
}

/**
 * Parse the OData response from the famille/documents flow
 *
 * The flow returns a Cartesian product (flattened rows) with:
 * - Contact data (same in all rows)
 * - Address data (same in all rows, prefixed with "Contact_CustomerAddress.")
 * - Famille data (same in all rows, prefixed with "Famille.")
 * - Demande data (same in all rows, prefixed with "ActiveIncident.")
 * - Family members (duplicated, prefixed with "FamilyMemberContact." and "AllMembreFamille.")
 * - Documents (duplicated, prefixed with "DemandeDocument.")
 *
 * Example: 2 family members × 2 documents = 4 rows in the value array
 */
export function parseFamilleDataResponse(response: any): ParsedFamilleData {
  logger.debug('Parsing famille data response...');

  // Handle different response formats
  let odataResponse: ODataResponse;

  // If response is a string, parse it
  if (typeof response === 'string') {
    try {
      odataResponse = JSON.parse(response);
    } catch (error) {
      logger.error('Failed to parse response string:', error);
      throw new Error('Invalid response format');
    }
  }
  // If response has a "response" property (Power Pages wrapper)
  else if (response && typeof response === 'object' && 'response' in response) {
    try {
      odataResponse = JSON.parse(response.response);
    } catch (error) {
      logger.error('Failed to parse response.response:', error);
      throw new Error('Invalid response format');
    }
  }
  // Response is already parsed
  else if (response && response.value && Array.isArray(response.value)) {
    odataResponse = response;
  }
  else {
    logger.error('Unknown response format:', response);
    throw new Error('Unknown response format');
  }

  logger.debug('OData response:', odataResponse);
  logger.debug('Total rows in value array:', odataResponse.value.length);

  // If no data, return empty result
  if (!odataResponse.value || odataResponse.value.length === 0) {
    logger.warn('No data found in response');
    return {
      contact: { contactid: '' },
      familyMembers: [],
      documents: [],
    };
  }

  // Extract contact data (same in all rows, take first)
  const firstRow = odataResponse.value[0];

  const contact = {
    contactid: firstRow.contactid,
    firstname: firstRow.firstname,
    lastname: firstRow.lastname,
    emailaddress1: firstRow.emailaddress1,
    birthdate: firstRow.birthdate,
    gendercode: firstRow.gendercode,
    vos_sexebiologique: firstRow.vos_sexebiologique,
    vos_nas: firstRow.vos_nas,
    vos_nationalite: firstRow.vos_nationalite,
    vos_doublenationalite: firstRow.vos_doublenationalite,
  };

  logger.debug('Extracted contact:', contact);

  // Extract address (same in all rows, prefixed with "Contact_CustomerAddress.")
  let address: ParsedFamilleData['address'] = undefined;

  if (firstRow['Contact_CustomerAddress.customeraddressid']) {
    address = {
      customeraddressid: firstRow['Contact_CustomerAddress.customeraddressid'],
      line1: firstRow['Contact_CustomerAddress.line1'],
      line2: firstRow['Contact_CustomerAddress.line2'],
      city: firstRow['Contact_CustomerAddress.city'],
      stateorprovince: firstRow['Contact_CustomerAddress.stateorprovince'],
      postalcode: firstRow['Contact_CustomerAddress.postalcode'],
      country: firstRow['Contact_CustomerAddress.country'],
      addressnumber: firstRow['Contact_CustomerAddress.addressnumber'],
    };
    logger.debug('Extracted address:', address);
  }

  // Extract famille (same in all rows, prefixed with "Famille.")
  let famille: FamilleInfo | undefined = undefined;

  if (firstRow['Famille.vos_familleid']) {
    famille = {
      vos_familleid: firstRow['Famille.vos_familleid'],
      vos_codefamille: firstRow['Famille.vos_codefamille'],
    };
    logger.debug('Extracted famille:', famille);
  }

  // Extract demande/incident (same in all rows, prefixed with "ActiveIncident.")
  let demande: DemandeInfo | undefined = undefined;

  if (firstRow['ActiveIncident.incidentid']) {
    demande = {
      incidentid: firstRow['ActiveIncident.incidentid'],
      ticketnumber: firstRow['ActiveIncident.ticketnumber'],
      title: firstRow['ActiveIncident.title'],
      statuscode: firstRow['ActiveIncident.statuscode'],
      statecode: firstRow['ActiveIncident.statecode'],
      createdon: firstRow['ActiveIncident.createdon'],
      casetypecode: firstRow['ActiveIncident.casetypecode'],
    };
    logger.debug('Extracted demande:', demande);
  }

  // Extract unique family members (deduplicate by FamilyMemberContact.contactid)
  const familyMemberMap = new Map<string, FamilyMemberContact>();

  odataResponse.value.forEach((row) => {
    const memberContactId = row['FamilyMemberContact.contactid'];

    // Skip if no family member in this row
    if (!memberContactId) {
      return;
    }

    // Skip if already processed
    if (familyMemberMap.has(memberContactId)) {
      return;
    }

    // Extract family member data
    const familyMember: FamilyMemberContact = {
      contactid: memberContactId,
      firstname: row['FamilyMemberContact.firstname'],
      lastname: row['FamilyMemberContact.lastname'],
      emailaddress1: row['FamilyMemberContact.emailaddress1'],
      birthdate: row['FamilyMemberContact.birthdate'],
      gendercode: row['FamilyMemberContact.gendercode'],
      vos_sexebiologique: row['FamilyMemberContact.vos_sexebiologique'],
      vos_nas: row['FamilyMemberContact.vos_nas'],
      vos_nationalite: row['FamilyMemberContact.vos_nationalite'],
      vos_doublenationalite: row['FamilyMemberContact.vos_doublenationalite'],
      // From vos_membrefamille
      vos_membrefamilleid: row['AllMembreFamille.vos_membrefamilleid'],
      vos_roledanslafamille: row['AllMembreFamille.vos_roledanslafamille'],
      vos_representantfamilial: row['AllMembreFamille.vos_representantfamilial'],
    };

    familyMemberMap.set(memberContactId, familyMember);
  });

  const familyMembers = Array.from(familyMemberMap.values());
  logger.debug(`Extracted ${familyMembers.length} unique family members:`, familyMembers);

  // Extract unique documents (deduplicate by DemandeDocument.vos_documentid)
  const documentMap = new Map<string, FamilleDocument>();

  odataResponse.value.forEach((row) => {
    const documentId = row['DemandeDocument.vos_documentid'];

    // Skip if no document in this row
    if (!documentId) {
      return;
    }

    // Skip if already processed
    if (documentMap.has(documentId)) {
      return;
    }

    // Extract document data
    const document: FamilleDocument = {
      vos_documentid: documentId,
      vos_contactproprietaire: row['DemandeDocument.vos_contactproprietaire'],
      createdon: row['DemandeDocument.createdon'],
      vos_nodoc: row['DemandeDocument.vos_nodoc'],
      vos_fichier_name: row['DemandeDocument.vos_fichier_name'],
      statuscode: row['DemandeDocument.statuscode'],
      statecode: row['DemandeDocument.statecode'],
      vos_typededocument: row['DemandeDocument.vos_typededocument'],
      vos_statutvaliditedocument: row['DemandeDocument.vos_statutvaliditedocument'],
      vos_ai_matchscore: row['DemandeDocument.vos_ai_matchscore'],
      vos_ai_explanation: row['DemandeDocument.vos_ai_explanation'],
    };

    documentMap.set(documentId, document);
  });

  const documents = Array.from(documentMap.values());
  logger.debug(`Extracted ${documents.length} unique documents:`, documents);

  return {
    contact,
    address,
    famille,
    demande,
    familyMembers,
    documents,
  };
}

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

/**
 * Fetch famille and documents data for the logged-in contact
 *
 * @param contactId - The Dynamics contact ID (logged-in user)
 * @returns Parsed famille data with unique family members and documents
 */
export async function fetchFamilleData(contactId: string): Promise<ParsedFamilleData> {
  if (!contactId) {
    throw new Error('Contact ID is required');
  }

  try {
    // [TEMPLATE] Replace YOUR_FLOW_ID with your Power Automate flow GUID
    // Get the flow ID from Power Automate > Flow details > see "Run flow from URL" section
    const flowUrl = '/_api/cloudflow/v1.0/trigger/YOUR_FLOW_ID';

    // Get anti-forgery token using Microsoft official pattern
    const token = await getToken();

    // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
    const formData = new URLSearchParams();
    formData.append('__RequestVerificationToken', token);
    formData.append('text', contactId); // Flow expects contactId in "text" field

    const response = await fetch(flowUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString()
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error('Flow request failed:', { status: response.status, statusText: response.statusText, body: errorText });
      throw new Error(`Flow request failed: ${response.status} - ${response.statusText}`);
    }

    const responseData = await response.json();
    logger.debug('Flow response received:', responseData);

    // Parse the response
    return parseFamilleDataResponse(responseData);
  } catch (error) {
    logger.error('Error fetching famille data:', error);
    throw error;
  }
}
