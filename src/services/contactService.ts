import type {
  ContactDataResponse,
  ContactDataValue,
  NormalizedContactData,
  CustomerAddress,
  MembreFamille,
  CarteRAMQ,
  Couverture,
  Document,
  Incident,
  PortalComment,
  Note,
} from '../types/contact';
import { logger } from '@/lib/logger';
import { detectAppEnvironment } from '@/config/environment';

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
 * Service for fetching contact data from Microsoft Dynamics via Power Automate Flow
 * For Power Pages deployment using pac CLI
 */
class ContactService {
  private flowUrl: string;
  private updateFlowUrl: string;
  private createAccountFlowUrl: string;
  private ramqCardImageFlowUrl: string;

  constructor() {
    const environment = detectAppEnvironment();

    switch (environment) {
      case 'sm1-qa':
      case 'sm4-dev':
        // Flow trigger GUIDs are identical across environments (flows keep
        // their IDs when the site is copied); the sm4 "Web - Inscription"
        // consumer uses the QA GUID, not the sm1-dev one.
        this.flowUrl = '/_api/cloudflow/v1.0/trigger/d7f3845a-550b-f111-8342-000d3ae9a534';
        this.createAccountFlowUrl = '/_api/cloudflow/v1.0/trigger/81e515cc-8cce-f011-8543-7c1e5254a652';
        this.updateFlowUrl = '/_api/cloudflow/v1.0/trigger/8d7f4e9d-44d1-f011-8543-7c1e5254a652';
        this.ramqCardImageFlowUrl = '/_api/cloudflow/v1.0/trigger/be44442c-21dc-f011-8406-7ced8ddfd253';
        break;
      case 'sm1-dev':
        // Dev Environment Flow URLs
        this.flowUrl = '/_api/cloudflow/v1.0/trigger/d7f3845a-550b-f111-8342-000d3ae9a534';
        this.createAccountFlowUrl = '/_api/cloudflow/v1.0/trigger/f857f11e-03c6-f011-8543-7c1e5254a7b4';
        this.updateFlowUrl = '/_api/cloudflow/v1.0/trigger/8d7f4e9d-44d1-f011-8543-7c1e5254a652';
        this.ramqCardImageFlowUrl = '/_api/cloudflow/v1.0/trigger/be44442c-21dc-f011-8406-7ced8ddfd253';
        break;
      default:
        // Default to Dev if environment cannot be determined
        logger.warn('Unknown environment, defaulting to Dev Flow URLs');
        this.flowUrl = '/_api/cloudflow/v1.0/trigger/d7f3845a-550b-f111-8342-000d3ae9a534';
        this.createAccountFlowUrl = '/_api/cloudflow/v1.0/trigger/f857f11e-03c6-f011-8543-7c1e5254a7b4';
        this.updateFlowUrl = '/_api/cloudflow/v1.0/trigger/8d7f4e9d-44d1-f011-8543-7c1e5254a652';
        this.ramqCardImageFlowUrl = '/_api/cloudflow/v1.0/trigger/be44442c-21dc-f011-8406-7ced8ddfd253';
    }
  }

  /**
   * Fetch complete contact data including related records
   * @param contactId - The Dynamics contact ID
   * @returns Normalized contact data
   */
  async fetchContactData(contactId: string): Promise<NormalizedContactData> {
    if (!contactId) {
      throw new Error('Contact ID is required');
    }

    try {
      // Get anti-forgery token using Microsoft official pattern
      const token = await getToken();

      // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        User: contactId  // Use the schema's "title" field name
      }));

      const response = await fetch(this.flowUrl, {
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

      const data: ContactDataResponse = await response.json();

      // Normalize the response data
      return this.normalizeContactData(data);
    } catch (error) {
      logger.error('Error fetching contact data:', error);
      throw error;
    }
  }

  /**
   * Parse OData response with flattened famille/documents/comments/couvertures structure
   * Extracts unique family members, documents, portal comments, and couvertures from Cartesian product rows
   */
  private parseODataFlattenedResponse(odataResponse: any): {
    familyMembers: any[];
    documents: any[];
    portalComments: any[];
    couvertures: any[];
  } {
    if (!odataResponse.value || !Array.isArray(odataResponse.value) || odataResponse.value.length === 0) {
      return { familyMembers: [], documents: [], portalComments: [], couvertures: [] };
    }

    // Extract unique family members (deduplicate by vos_membrefamilleid to support multi-family scenarios)
    const familyMemberMap = new Map<string, any>();

    odataResponse.value.forEach((row: any) => {
      const membreFamilleId = row['AllMembreFamille.vos_membrefamilleid'];
      const memberContactId = row['FamilyMemberContact.contactid'];

      // Skip if no family member in this row or already processed
      // Use vos_membrefamilleid as key to allow same contact in multiple families
      if (!membreFamilleId || familyMemberMap.has(membreFamilleId)) {
        return;
      }

      // Extract family member data
      familyMemberMap.set(membreFamilleId, {
        vos_contact: memberContactId,
        firstname: row['FamilyMemberContact.firstname'],
        middlename: row['FamilyMemberContact.middlename'],
        lastname: row['FamilyMemberContact.lastname'],
        emailaddress1: row['FamilyMemberContact.emailaddress1'],
        birthdate: row['FamilyMemberContact.birthdate'],
        gendercode: row['FamilyMemberContact.gendercode'],
        vos_sexebiologique: row['FamilyMemberContact.vos_sexebiologique'],
        vos_nas: row['FamilyMemberContact.vos_nas'],
        vos_nationalite: row['FamilyMemberContact.vos_nationalite'],
        vos_doublenationalite: row['FamilyMemberContact.vos_doublenationalite'],
        vos_nomusage: row['FamilyMemberContact.vos_nomusage'],
        vos_nomnaissance: row['FamilyMemberContact.vos_nomnaissance'],
        vos_languecommunication: row['FamilyMemberContact.vos_languecommunication'],
        preferredcontactmethodcode: row['FamilyMemberContact.preferredcontactmethodcode'],
        vos_arriveauquebec: row['FamilyMemberContact.vos_arriveauquebec'],
        donotemail: row['FamilyMemberContact.donotemail'],
        donotphone: row['FamilyMemberContact.donotphone'],
        donotpostalmail: row['FamilyMemberContact.donotpostalmail'],
        vos_prisedephotorequise: row['FamilyMemberContact.vos_prisedephotorequise'],
        vos_courrielrequis: row['FamilyMemberContact.vos_courrielrequis'],
        telephone1: row['FamilyMemberContact.telephone1'],
        mobilephone: row['FamilyMemberContact.mobilephone'],

        // Address fields
        address1_line1: row['FamilyMemberContact.address1_line1'],
        address1_line2: row['FamilyMemberContact.address1_line2'],
        address1_line3: row['FamilyMemberContact.address1_line3'],
        address1_city: row['FamilyMemberContact.address1_city'],
        address1_stateorprovince: row['FamilyMemberContact.address1_stateorprovince'],
        address1_postalcode: row['FamilyMemberContact.address1_postalcode'],
        address1_country: row['FamilyMemberContact.address1_country'],
        address1_telephone1: row['FamilyMemberContact.address1_telephone1'],
        address1_composite: row['FamilyMemberContact.address1_composite'],
        address1_addresstypecode: row['FamilyMemberContact.address1_addresstypecode'],

        address2_line1: row['FamilyMemberContact.address2_line1'],
        address2_line2: row['FamilyMemberContact.address2_line2'],
        address2_line3: row['FamilyMemberContact.address2_line3'],
        address2_city: row['FamilyMemberContact.address2_city'],
        address2_stateorprovince: row['FamilyMemberContact.address2_stateorprovince'],
        address2_postalcode: row['FamilyMemberContact.address2_postalcode'],
        address2_country: row['FamilyMemberContact.address2_country'],
        address2_addresstypecode: row['FamilyMemberContact.address2_addresstypecode'],

        // From vos_membrefamille - prefer AllMembreFamille (actual member's record) over vos_MembreFamille_Contact (logged-in user's record)
        // vos_consentement and vos_profilacces are per-member fields — MUST NOT fall back to vos_MembreFamille_Contact
        // vos_famille is shared across all members in a family — safe to fall back
        vos_membrefamilleid: row['AllMembreFamille.vos_membrefamilleid'] || row['vos_MembreFamille_Contact.vos_membrefamilleid'],
        vos_roledanslafamille: row['AllMembreFamille.vos_roledanslafamille'] || row['vos_MembreFamille_Contact.vos_roledanslafamille'],
        vos_roledanslafamillename: row['AllMembreFamille.vos_roledanslafamille@OData.Community.Display.V1.FormattedValue'] || row['vos_MembreFamille_Contact.vos_roledanslafamille@OData.Community.Display.V1.FormattedValue'],
        vos_representantfamilial: row['AllMembreFamille.vos_representantfamilial'] || row['vos_MembreFamille_Contact.vos_representantfamilial'],
        vos_profilacces: row['AllMembreFamille.vos_profilacces'],
        vos_profilaccesname: row['AllMembreFamille.vos_profilacces@OData.Community.Display.V1.FormattedValue'],
        vos_consentement: row['AllMembreFamille.vos_consentement'],
        vos_famille: row['AllMembreFamille.vos_famille'] || row['vos_MembreFamille_Contact.vos_famille'],
        vos_famillename: row['AllMembreFamille.vos_famille@OData.Community.Display.V1.FormattedValue'] || row['vos_MembreFamille_Contact.vos_famille@OData.Community.Display.V1.FormattedValue'] || row['Famille.vos_codefamille'],
      });
    });

    const familyMembers = Array.from(familyMemberMap.values());

    // Extract unique documents (deduplicate by DemandeDocument.vos_documentid)
    const documentMap = new Map<string, any>();

    odataResponse.value.forEach((row: any) => {
      const documentId = row['DemandeDocument.vos_documentid'];

      // Skip if no document in this row or already processed
      if (!documentId || documentMap.has(documentId)) {
        return;
      }

      // Extract document data
      documentMap.set(documentId, {
        vos_documentid: documentId,
        vos_contactproprietaire: row['DemandeDocument.vos_contactproprietaire'],
        vos_contactproprietairename: row['DemandeDocument.vos_contactproprietaire@OData.Community.Display.V1.FormattedValue'],
        createdon: row['DemandeDocument.createdon'],
        createdby: row['DemandeDocument.createdby'],
        modifiedon: row['DemandeDocument.modifiedon'],
        modifiedby: row['DemandeDocument.modifiedby'],
        vos_demandeassociee: row['DemandeDocument.vos_demandeassociee'],
        vos_demandeassocieename: row['DemandeDocument.vos_demandeassociee@OData.Community.Display.V1.FormattedValue'],
        vos_fichier: row['DemandeDocument.vos_fichier'],
        vos_fichier_name: row['DemandeDocument.vos_fichier_name'],
        vos_lienfichierspo: row['DemandeDocument.vos_lienfichierspo'],
        versionnumber: row['DemandeDocument.versionnumber'],
        vos_nodoc: row['DemandeDocument.vos_nodoc'],
        statuscode: row['DemandeDocument.statuscode'],
        statuscodename: row['DemandeDocument.statuscode@OData.Community.Display.V1.FormattedValue'],
        statecode: row['DemandeDocument.statecode'],
        statecodename: row['DemandeDocument.statecode@OData.Community.Display.V1.FormattedValue'],
        vos_typededocument: row['DemandeDocument.vos_typededocument'],
        vos_typededocumentname: row['DemandeDocument.vos_typededocument@OData.Community.Display.V1.FormattedValue'],
        vos_statutvaliditedocument: row['DemandeDocument.vos_statutvaliditedocument'],
        vos_ai_matchscore: row['DemandeDocument.vos_ai_matchscore'],
        vos_ai_explanation: row['DemandeDocument.vos_ai_explanation'],
      });
    });

    const documents = Array.from(documentMap.values());

    // Extract unique couvertures (deduplicate by vos_couverture_Contact.vos_couvertureid)
    const couvertureMap = new Map<string, any>();

    odataResponse.value.forEach((row: any) => {
      const couvertureId = row['vos_couverture_Contact.vos_couvertureid'];

      // Skip if no couverture in this row or already processed
      if (!couvertureId || couvertureMap.has(couvertureId)) {
        return;
      }

      // Extract couverture data
      couvertureMap.set(couvertureId, {
        vos_couvertureid: couvertureId,
        vos_carteramqassociee: row['vos_couverture_Contact.vos_carteramqassociee'],
        vos_carteramqassocieename: row['vos_couverture_Contact.vos_carteramqassocieename'],
        vos_contact: row['vos_couverture_Contact.vos_contact'],
        vos_contactname: row['vos_couverture_Contact.vos_contactname'],
        vos_dateadmissibilite: row['vos_couverture_Contact.vos_dateadmissibilite'],
        vos_entreevigueurcouverture_calc: row['vos_couverture_Contact.vos_entreevigueurcouverture_calc'],
        vos_demandeassociee: row['vos_couverture_Contact.vos_demandeassociee'],
        vos_demandeassocieename: row['vos_couverture_Contact.vos_demandeassocieename'],
        owningbusinessunit: row['vos_couverture_Contact.owningbusinessunit'],
        owningbusinessunitname: row['vos_couverture_Contact.owningbusinessunitname'],
        vos_delaidecarence: row['vos_couverture_Contact.vos_delaidecarence'],
        overriddencreatedon: row['vos_couverture_Contact.overriddencreatedon'],
        vos_identifiantcouverture: row['vos_couverture_Contact.vos_identifiantcouverture'],
        statuscode: row['vos_couverture_Contact.statuscode'],
        statuscodename: row['vos_couverture_Contact.statuscodename'],
        vos_typedecouverture: row['vos_couverture_Contact.vos_typedecouverture'],
        vos_typedecouverturename: row['vos_couverture_Contact.vos_typedecouverturename'],
        statecode: row['vos_couverture_Contact.statecode'],
        statecodename: row['vos_couverture_Contact.statecodename'],
      });
    });

    const couvertures = Array.from(couvertureMap.values());

    // Extract unique portal comments (deduplicate by PortalComment.adx_portalcommentid)
    const portalCommentMap = new Map<string, any>();

    odataResponse.value.forEach((row: any) => {
      const commentId = row['PortalComment.adx_portalcommentid'];

      // Skip if no portal comment in this row or already processed
      if (!commentId || portalCommentMap.has(commentId)) {
        return;
      }

      // Extract portal comment data
      portalCommentMap.set(commentId, {
        adx_portalcommentid: commentId,
        adx_name: row['PortalComment.adx_name'],
        adx_description: row['PortalComment.adx_description'],
        adx_date: row['PortalComment.adx_date'],
        adx_direction: row['PortalComment.adx_direction'],
        adx_directionname: row['PortalComment.adx_direction@OData.Community.Display.V1.FormattedValue'],
        createdon: row['PortalComment.createdon'],
        createdby: row['PortalComment.createdby'],
        modifiedon: row['PortalComment.modifiedon'],
        modifiedby: row['PortalComment.modifiedby'],
        regardingobjectid: row['PortalComment._regardingobjectid_value'],
        regardingobjectidname: row['PortalComment._regardingobjectid_value@OData.Community.Display.V1.FormattedValue'],
        statuscode: row['PortalComment.statuscode'],
        statuscodename: row['PortalComment.statuscode@OData.Community.Display.V1.FormattedValue'],
        statecode: row['PortalComment.statecode'],
        statecodename: row['PortalComment.statecode@OData.Community.Display.V1.FormattedValue'],
      });
    });

    const portalComments = Array.from(portalCommentMap.values());

    return { familyMembers, documents, portalComments, couvertures };
  }

  /**
   * Check if the response is from the new optimized flow format
   * The optimized flow returns pre-structured JSON with separate arrays for each entity type
   */
  private isOptimizedFlowResponse(data: any): boolean {
    // The optimized flow returns an object with these specific properties
    // Support both old format (incidentsAsResponsible) and new format (incidents)
    const hasIncidents = Array.isArray(data.incidents) || Array.isArray(data.incidentsAsResponsible);
    return data !== null &&
           typeof data === 'object' &&
           data.contact !== undefined &&
           Array.isArray(data.couvertures) &&
           hasIncidents;
  }

  /**
   * Normalize the optimized flow response (pre-structured with separate arrays)
   * This is much simpler than the Cartesian product parsing since data is already organized
   */
  private normalizeOptimizedResponse(response: any): NormalizedContactData {
    logger.flow('Using optimized flow response parser');

    // Parse if string
    const data = typeof response === 'string' ? JSON.parse(response) : response;

    // Extract contact data from the contact object (Query 1 first() result)
    const contactData = data.contact || {};

    // Get contactid
    const contactId = contactData.contactid;
    if (!contactId) {
      throw new Error('Contact ID not found in optimized response');
    }

    // Extract addresses from contact (address1_* and address2_*)
    const addresses: CustomerAddress[] = [];

    if (contactData.address1_line1 || contactData.address1_city) {
      addresses.push({
        customeraddressid: contactData.address1_addressid || 'address1',
        addressnumber: 1,
        line1: contactData.address1_line1,
        line2: contactData.address1_line2,
        line3: contactData.address1_line3,
        city: contactData.address1_city,
        stateorprovince: contactData.address1_stateorprovince,
        postalcode: contactData.address1_postalcode,
        country: contactData.address1_country,
        addresstypecode: contactData.address1_addresstypecode,
        telephone1: contactData.address1_telephone1,
        createdon: contactData.createdon || '',
        createdby: contactData._createdby_value || '',
        modifiedon: contactData.modifiedon || '',
        modifiedby: contactData._modifiedby_value || '',
        versionnumber: contactData.versionnumber || 0,
      });
    }

    if (contactData.address2_line1 || contactData.address2_city) {
      addresses.push({
        customeraddressid: contactData.address2_addressid || 'address2',
        addressnumber: 2,
        line1: contactData.address2_line1,
        line2: contactData.address2_line2,
        line3: contactData.address2_line3,
        city: contactData.address2_city,
        stateorprovince: contactData.address2_stateorprovince,
        postalcode: contactData.address2_postalcode,
        country: contactData.address2_country,
        addresstypecode: contactData.address2_addresstypecode,
        createdon: contactData.createdon || '',
        createdby: contactData._createdby_value || '',
        modifiedon: contactData.modifiedon || '',
        modifiedby: contactData._modifiedby_value || '',
        versionnumber: contactData.versionnumber || 0,
      });
    }

    // Extract external identities from contact (adx_contact_externalidentity.* prefix)
    const externalIdentities: any[] = [];
    if (contactData['adx_contact_externalidentity.adx_externalidentityid']) {
      externalIdentities.push({
        adx_externalidentityid: contactData['adx_contact_externalidentity.adx_externalidentityid'],
        adx_identityprovidername: contactData['adx_contact_externalidentity.adx_identityprovidername'],
      });
    }

    // Extract family members from familyMembers array (Query 2)
    // Each row has FamilyMemberContact.* prefix for contact details
    const familyMembers: MembreFamille[] = (data.familyMembers || []).map((member: any) => ({
      vos_membrefamilleid: member.vos_membrefamilleid,
      vos_contact: member['FamilyMemberContact.contactid'],
      vos_contactname: `${member['FamilyMemberContact.firstname'] || ''} ${member['FamilyMemberContact.lastname'] || ''}`.trim(),
      createdon: '',
      createdby: '',
      modifiedon: '',
      modifiedby: '',
      vos_famille: member['_vos_famille_value'] || member.vos_famille || data.famille?.familleid || '',
      vos_famillename: data.famille?.codefamille || '',
      vos_identifiantmembrefamille: member.vos_membrefamilleid || '',
      statuscode: 1,
      statuscodename: 'Active',
      vos_roledanslafamille: member.vos_roledanslafamille || 0,
      vos_roledanslafamillename: member['vos_roledanslafamille@OData.Community.Display.V1.FormattedValue'] || '',
      statecode: 0,
      statecodename: 'Active',
      vos_profilacces: member.vos_profilacces || 0,
      vos_profilaccesname: member['vos_profilacces@OData.Community.Display.V1.FormattedValue'] || '',
      vos_consentement: member.vos_consentement,
      vos_representantfamilial: member.vos_representantfamilial,
      versionnumber: 0,

      // Contact details from FamilyMemberContact.* prefix
      firstname: member['FamilyMemberContact.firstname'],
      middlename: member['FamilyMemberContact.middlename'],
      lastname: member['FamilyMemberContact.lastname'],
      birthdate: member['FamilyMemberContact.birthdate'],
      emailaddress1: member['FamilyMemberContact.emailaddress1'],
      telephone1: member['FamilyMemberContact.telephone1'],
      mobilephone: member['FamilyMemberContact.mobilephone'],
      gendercode: member['FamilyMemberContact.gendercode'],
      vos_sexebiologique: member['FamilyMemberContact.vos_sexebiologique'],
      vos_nas: member['FamilyMemberContact.vos_nas'],
      vos_nationalite: member['FamilyMemberContact.vos_nationalite'],
      vos_doublenationalite: member['FamilyMemberContact.vos_doublenationalite'],
      vos_nomusage: member['FamilyMemberContact.vos_nomusage'],
      vos_nomnaissance: member['FamilyMemberContact.vos_nomnaissance'],
      vos_languecommunication: member['FamilyMemberContact.vos_languecommunication'],
      preferredcontactmethodcode: member['FamilyMemberContact.preferredcontactmethodcode'],
      vos_arriveauquebec: member['FamilyMemberContact.vos_arriveauquebec'],
      donotemail: member['FamilyMemberContact.donotemail'],
      donotphone: member['FamilyMemberContact.donotphone'],
      donotpostalmail: member['FamilyMemberContact.donotpostalmail'],
      vos_prisedephotorequise: member['FamilyMemberContact.vos_prisedephotorequise'],
      vos_courrielrequis: member['FamilyMemberContact.vos_courrielrequis'],

      // Address fields
      address1_line1: member['FamilyMemberContact.address1_line1'],
      address1_line2: member['FamilyMemberContact.address1_line2'],
      address1_line3: member['FamilyMemberContact.address1_line3'],
      address1_city: member['FamilyMemberContact.address1_city'],
      address1_stateorprovince: member['FamilyMemberContact.address1_stateorprovince'],
      address1_postalcode: member['FamilyMemberContact.address1_postalcode'],
      address1_country: member['FamilyMemberContact.address1_country'],
      address1_addresstypecode: member['FamilyMemberContact.address1_addresstypecode'],
      address2_line1: member['FamilyMemberContact.address2_line1'],
      address2_line2: member['FamilyMemberContact.address2_line2'],
      address2_line3: member['FamilyMemberContact.address2_line3'],
      address2_city: member['FamilyMemberContact.address2_city'],
      address2_stateorprovince: member['FamilyMemberContact.address2_stateorprovince'],
      address2_postalcode: member['FamilyMemberContact.address2_postalcode'],
      address2_country: member['FamilyMemberContact.address2_country'],
      address2_addresstypecode: member['FamilyMemberContact.address2_addresstypecode'],
    }));

    // Extract couvertures from couvertures array (Query 3)
    // New format uses direct fields (no prefix)
    if (data.couvertures?.length > 0) {
    }
    const coverages: Couverture[] = (data.couvertures || []).map((cov: any) => ({
      vos_couvertureid: cov.vos_couvertureid,
      // Handle both field naming conventions: direct (vos_carteramqassociee) and OData (_vos_carteramqassociee_value)
      vos_carteramqassociee: cov.vos_carteramqassociee || cov['_vos_carteramqassociee_value'],
      vos_carteramqassocieename: cov.vos_carteramqassocieename || cov['_vos_carteramqassociee_value@OData.Community.Display.V1.FormattedValue'],
      vos_contact: cov.vos_contact || cov['_vos_contact_value'],
      vos_contactname: cov.vos_contactname || cov['_vos_contact_value@OData.Community.Display.V1.FormattedValue'],
      vos_dateadmissibilite: cov.vos_dateadmissibilite,
      vos_entreevigueurcouverture_calc: cov.vos_entreevigueurcouverture_calc,
      vos_demandeassociee: cov.vos_demandeassociee || cov['_vos_demandeassociee_value'],
      vos_demandeassocieename: cov.vos_demandeassocieename || cov['_vos_demandeassociee_value@OData.Community.Display.V1.FormattedValue'],
      owningbusinessunit: cov.owningbusinessunit || cov['_owningbusinessunit_value'],
      owningbusinessunitname: cov.owningbusinessunitname || cov['_owningbusinessunit_value@OData.Community.Display.V1.FormattedValue'],
      vos_delaidecarence: cov.vos_delaidecarence,
      overriddencreatedon: cov.overriddencreatedon,
      vos_identifiantcouverture: cov.vos_identifiantcouverture,
      statuscode: cov.statuscode,
      statuscodename: cov.statuscodename || cov['statuscode@OData.Community.Display.V1.FormattedValue'],
      vos_typedecouverture: cov.vos_typedecouverture,
      vos_typedecouverturename: cov.vos_typedecouverturename || cov['vos_typedecouverture@OData.Community.Display.V1.FormattedValue'],
      statecode: cov.statecode,
      statecodename: cov.statecodename || cov['statecode@OData.Community.Display.V1.FormattedValue'],
    }));

    // Extract incidents - support both new format (incidents) and old format (incidentsAsResponsible + incidentsAsCustomer)
    // Deduplicate by incidentid since incident-document join may create multiple rows per incident
    const incidentMap = new Map<string, Incident>();

    // Helper to process incident records
    const processIncident = (inc: any) => {
      if (inc.incidentid && !incidentMap.has(inc.incidentid)) {
        incidentMap.set(inc.incidentid, {
          incidentid: inc.incidentid,
          title: inc.title,
          ticketnumber: inc.ticketnumber,
          casetypecode: inc.casetypecode,
          statuscode: inc.statuscode,
          statecode: inc.statecode,
          createdon: inc.createdon || '',
          createdby: '',
          modifiedon: '',
          modifiedby: '',
          // OData format uses _fieldname_value for lookups
          customerid: inc._customerid_value || inc.customerid,
          // Also capture who is responsible (useful for filtering)
          vos_contactresponsable: inc._vos_contactresponsable_value,
        });
      }
    };

    // New format: combined incidents array
    if (Array.isArray(data.incidents)) {
      data.incidents.forEach(processIncident);
    } else {
      // Old format: separate incidentsAsResponsible and incidentsAsCustomer arrays
      (data.incidentsAsResponsible || []).forEach(processIncident);
      (data.incidentsAsCustomer || []).forEach(processIncident);
    }

    const incidents = Array.from(incidentMap.values());

    // Extract documents from incidents (DemandeDocument.* prefix)
    // Deduplicate by vos_documentid since incident-document is 1:N
    const documentMap = new Map<string, Document>();

    // Use combined incidents array or fall back to incidentsAsResponsible (documents were only in that query)
    const incidentRowsForDocs = data.incidents || data.incidentsAsResponsible || [];
    incidentRowsForDocs.forEach((row: any) => {
      const docId = row['DemandeDocument.vos_documentid'];
      if (docId && !documentMap.has(docId)) {
        documentMap.set(docId, {
          vos_documentid: docId,
          vos_contactproprietaire: row['DemandeDocument.vos_contactproprietaire'],
          vos_contactproprietairename: '',
          createdon: row['DemandeDocument.createdon'] || '',
          createdby: '',
          modifiedon: '',
          modifiedby: '',
          vos_demandeassociee: row['DemandeDocument.vos_demandeassociee'] || '',
          vos_demandeassocieename: '',
          vos_fichier: '',
          vos_fichier_name: row['DemandeDocument.vos_fichier_name'] || '',
          vos_lienfichierspo: '',
          versionnumber: 0,
          vos_nodoc: row['DemandeDocument.vos_nodoc'] || '',
          statuscode: row['DemandeDocument.statuscode'],
          statuscodename: '',
          statecode: row['DemandeDocument.statecode'],
          statecodename: '',
          vos_typededocument: row['DemandeDocument.vos_typededocument'],
          vos_typededocumentname: '',
          vos_statutvaliditedocument: row['DemandeDocument.vos_statutvaliditedocument'],
          vos_ai_matchscore: row['DemandeDocument.vos_ai_matchscore'],
          vos_ai_explanation: row['DemandeDocument.vos_ai_explanation'],
        });
      }
    });

    const documents = Array.from(documentMap.values());

    // Extract portal comments from portalComments array (Query 6)
    // Uses all-attributes, so field names are direct (no prefix)
    const portalComments: PortalComment[] = (data.portalComments || []).map((comment: any) => ({
      adx_portalcommentid: comment.adx_portalcommentid || comment.activityid,
      adx_name: comment.subject,
      adx_description: comment.description,
      adx_date: comment.createdon,
      adx_direction: comment.adx_portalcommentdirectioncode,
      adx_directionname: comment['adx_portalcommentdirectioncode@OData.Community.Display.V1.FormattedValue'],
      createdon: comment.createdon || '',
      createdby: comment._createdby_value || '',
      modifiedon: comment.modifiedon || '',
      modifiedby: comment._modifiedby_value || '',
      regardingobjectid: comment._regardingobjectid_value || comment.regardingobjectid,
      regardingobjectidname: comment['_regardingobjectid_value@OData.Community.Display.V1.FormattedValue'],
      statuscode: comment.statuscode,
      statuscodename: comment['statuscode@OData.Community.Display.V1.FormattedValue'],
      statecode: comment.statecode,
      statecodename: comment['statecode@OData.Community.Display.V1.FormattedValue'],
    }));

    // Extract notes from notes array (Query 7)
    const notes: Note[] = (data.notes || []).map((note: any) => ({
      annotationid: note.annotationid,
      subject: note.subject,
      notetext: note.notetext,
      filename: note.filename,
      isdocument: note.isdocument || false,
      filesize: note.filesize,
      mimetype: note.mimetype,
      documentbody: note.documentbody,
      createdon: note.createdon || '',
      createdby: note._createdby_value || '',
      createdbyname: note['_createdby_value@OData.Community.Display.V1.FormattedValue'],
      modifiedon: note.modifiedon || '',
      modifiedby: note._modifiedby_value || '',
      modifiedbyname: note['_modifiedby_value@OData.Community.Display.V1.FormattedValue'],
      objectid: note._objectid_value || note.objectid,
      objecttypecode: note.objecttypecode,
    }));

    // Link annotations to portal comments
    portalComments.forEach((comment) => {
      const relatedAnnotations = notes.filter(
        (note) => note.objectid === comment.adx_portalcommentid
      );
      if (relatedAnnotations.length > 0) {
        comment.annotations = relatedAnnotations;
      }
    });

    // Determine family status and consent
    // First, try to find the logged-in user's own member record in the familyMembers array
    // The new flow returns familyMembers separately, so we need to find our own record there
    const ownMemberRecord = (data.familyMembers || []).find(
      (m: any) => m['FamilyMemberContact.contactid'] === contactId
    );

    // Debug: Log own member record lookup
    const hasFamily = !!(contactData['vos_MembreFamille_Contact.vos_famille'] ||
                         data.famille?.familleid ||
                         familyMembers.length > 0 ||
                         ownMemberRecord);

    // Get membreFamilleId from own member record OR from contact's prefixed field (legacy)
    const membreFamilleId = ownMemberRecord?.vos_membrefamilleid ||
                            contactData['vos_MembreFamille_Contact.vos_membrefamilleid'] ||
                            null;

    // Get consent level from own member record OR from contact's prefixed field (legacy)
    const rawConsentLevel = ownMemberRecord?.vos_consentement ||
                            contactData['vos_MembreFamille_Contact.vos_consentement'];
    let consentLevel: 'full' | 'viewonly' | 'limited' | null = null;
    if (rawConsentLevel === 'full' || rawConsentLevel === 951780000) {
      consentLevel = 'full';
    } else if (rawConsentLevel === 'viewonly' || rawConsentLevel === 951780001) {
      consentLevel = 'viewonly';
    } else if (rawConsentLevel === 'limited' || rawConsentLevel === 951780002) {
      consentLevel = 'limited';
    }

    // Get isRepresentant from own member record OR from contact's prefixed field (legacy)
    const isRepresentant = !!(ownMemberRecord?.vos_representantfamilial ||
                              contactData['vos_MembreFamille_Contact.vos_representantfamilial']);

    return {
      contactId,
      membreFamilleId,
      // Basic contact fields
      firstname: contactData.firstname,
      middlename: contactData.middlename,
      lastname: contactData.lastname,
      vos_nomnaissance: contactData.vos_nomnaissance,
      emailaddress1: contactData.emailaddress1,
      vos_nomusage: contactData.vos_nomusage,
      vos_nas: contactData.vos_nas,
      vos_sexebiologique: contactData.vos_sexebiologique,
      gendercode: contactData.gendercode,
      vos_languecommunication: contactData.vos_languecommunication,
      vos_nationalite: contactData.vos_nationalite,
      vos_doublenationalite: contactData.vos_doublenationalite,
      vos_age: contactData.vos_age,
      birthdate: contactData.birthdate,
      telephone1: contactData.telephone1,
      mobilephone: contactData.mobilephone,
      preferredcontactmethodcode: contactData.preferredcontactmethodcode,
      donotemail: contactData.donotemail,
      donotphone: contactData.donotphone,
      donotpostalmail: contactData.donotpostalmail,
      vos_prisedephotorequise: contactData.vos_prisedephotorequise,
      vos_courrielrequis: contactData.vos_courrielrequis,
      entityimage: contactData.entityimage,
      // Consent and family access control
      hasFamily,
      consentLevel,
      isRepresentant,
      // Related entities
      addresses,
      familyMembers,
      ramqCards: [], // Not included in optimized flow
      coverages,
      documents,
      incidents,
      portalComments,
      notes,
      externalIdentities,
    };
  }

  /**
   * Normalize the complex Dynamics response into a cleaner structure
   * @param response - Raw Dynamics API response
   * @returns Normalized contact data
   */
  private normalizeContactData(response: ContactDataResponse): NormalizedContactData {
    // Check for new optimized flow format first
    // Parse string if needed to check structure
    let checkData: any = response;

    // Handle Power Pages response: { body: "stringified JSON", status_code: ... }
    if ((response as any)?.body && typeof (response as any).body === 'string') {
      try {
        checkData = JSON.parse((response as any).body);
      } catch (e) {
        // Will be handled below
      }
    } else if (typeof response === 'string') {
      try {
        checkData = JSON.parse(response);
      } catch (e) {
        // Will be handled below
      }
    }

    // Use optimized parser if response matches the new structured format
    if (this.isOptimizedFlowResponse(checkData)) {
      return this.normalizeOptimizedResponse(checkData);
    }

    // Legacy flow parsing below (Cartesian product format)
    // The Flow now returns multiple outputs: outputjson (contact data), output (portal comments), Notes (annotations)
    let parsedData: any;
    let outputJsonData: any = null;
    let portalCommentsData: any = null;
    let notesData: any = null;

    // Check if response itself is a string (Flow returns raw JSON string)
    if (typeof response === 'string') {
      try {
        // First parse to get the wrapper object
        const wrapperObj = JSON.parse(response);

        // Try to parse outputjson first (new format with all related records including contact data)
        if (typeof wrapperObj.outputjson === 'string') {
          try {
            outputJsonData = JSON.parse(wrapperObj.outputjson);
            parsedData = outputJsonData; // Use outputjson as primary source for contact data
          } catch (e) {
            // Silent fallback
          }
        }

        // Parse portal comments from output field (separate query)
        if (typeof wrapperObj.output === 'string') {
          try {
            const outputData = JSON.parse(wrapperObj.output);
            // Check if output contains portal comments (has @odata.context with adx_portalcomments)
            if (outputData['@odata.context'] && outputData['@odata.context'].includes('adx_portalcomments')) {
              portalCommentsData = outputData;
            } else if (!parsedData) {
              // If no outputjson, use output as contact data
              parsedData = outputData;
            }
          } catch (e) {
            // Silent fallback
          }
        } else if (wrapperObj.output && !parsedData) {
          parsedData = wrapperObj.output;
        }

        // Parse notes from Notes field (check multiple possible field names)
        const notesFieldName = wrapperObj.Notes ? 'Notes' : wrapperObj.notes ? 'notes' : wrapperObj.Annotations ? 'Annotations' : null;

        if (notesFieldName) {
          const notesField = wrapperObj[notesFieldName];

          if (typeof notesField === 'string') {
            try {
              const parsedNotes = JSON.parse(notesField);
              if (parsedNotes['@odata.context'] && parsedNotes['@odata.context'].includes('annotations')) {
                notesData = parsedNotes;
              }
            } catch (e) {
              // Silent fallback
            }
          } else if (notesField && typeof notesField === 'object') {
            if (notesField['@odata.context'] && notesField['@odata.context'].includes('annotations')) {
              notesData = notesField;
            }
          }
        }

        // Last resort fallback
        if (!parsedData) {
          parsedData = wrapperObj;
        }
      } catch (error) {
        logger.error('Failed to parse Flow response string:', error);
        throw new Error('Invalid response format from Flow');
      }
    }
    // Check if response has an "outputjson" or "output" field (already parsed by ajaxSafePost)
    else if ((response as any).outputjson || (response as any).output) {
      try {
        // Try outputjson first - this is the primary source for contact data
        if (typeof (response as any).outputjson === 'string') {
          outputJsonData = JSON.parse((response as any).outputjson);
          parsedData = outputJsonData; // Use outputjson as primary data source
        } else if ((response as any).outputjson) {
          outputJsonData = (response as any).outputjson;
          parsedData = outputJsonData;
        }

        // Parse portal comments from output field
        if (typeof (response as any).output === 'string') {
          try {
            const outputData = JSON.parse((response as any).output);
            if (outputData['@odata.context'] && outputData['@odata.context'].includes('adx_portalcomments')) {
              portalCommentsData = outputData;
            } else if (!parsedData) {
              parsedData = outputData;
            }
          } catch (e) {
            // Silent fallback
          }
        } else if ((response as any).output) {
          const outputData = (response as any).output;
          if (outputData['@odata.context'] && outputData['@odata.context'].includes('adx_portalcomments')) {
            portalCommentsData = outputData;
          } else if (!parsedData) {
            parsedData = outputData;
          }
        }

        // Parse notes from Notes field (check multiple possible field names)
        const notesFieldName2 = (response as any).Notes ? 'Notes' : (response as any).notes ? 'notes' : (response as any).Annotations ? 'Annotations' : null;

        if (notesFieldName2) {
          const notesField2 = (response as any)[notesFieldName2];

          if (typeof notesField2 === 'string') {
            try {
              const parsedNotes = JSON.parse(notesField2);
              if (parsedNotes['@odata.context'] && parsedNotes['@odata.context'].includes('annotations')) {
                notesData = parsedNotes;
              }
            } catch (e) {
              // Silent fallback
            }
          } else if (notesField2 && typeof notesField2 === 'object') {
            if (notesField2['@odata.context'] && notesField2['@odata.context'].includes('annotations')) {
              notesData = notesField2;
            }
          }
        }
      } catch (error) {
        logger.error('Failed to parse Flow output:', error);
        throw new Error('Invalid response format from Flow');
      }
    }
    // Check if response.body.value exists (old format)
    else if (response.body?.value) {
      parsedData = response.body.value[0];
    }
    // Response might already be the parsed data
    else if ((response as any)['@odata.context']) {
      parsedData = response;
    }
    else {
      logger.error('No valid data format found in response');
      throw new Error('No contact data returned from Dynamics');
    }

    // Check if response is in OData flattened format (with value array)
    let odataFlattened: { familyMembers: any[]; documents: any[]; portalComments: any[]; couvertures: any[] } | null = null;
    if (parsedData['@odata.context'] && parsedData.value && Array.isArray(parsedData.value)) {
      odataFlattened = this.parseODataFlattenedResponse(parsedData);

      // In OData format, contact data is in the first row of value array
      if (parsedData.value.length > 0) {
        parsedData = parsedData.value[0];
      }
    }

    // Extract contactid - it might be in the data directly or in the @odata.id URL
    let contactId = parsedData.contactid;

    if (!contactId && parsedData['@odata.id']) {
      // Extract contactid from the @odata.id URL: contacts(guid)
      const match = parsedData['@odata.id'].match(/contacts\(([a-f0-9-]+)\)/i);
      if (match) {
        contactId = match[1];
      }
    }

    if (!contactId) {
      logger.error('No contactid found in response');
      throw new Error('Contact ID not found in response');
    }

    // Extract all related records from the response
    const addresses: CustomerAddress[] = [];
    const familyMembers: MembreFamille[] = [];
    const ramqCards: CarteRAMQ[] = [];
    const coverages: Couverture[] = [];
    const documents: Document[] = [];
    const incidents: Incident[] = [];

    // Check if contact has address1_* fields (primary address on contact record)
    if (parsedData.address1_addressid || parsedData.address1_line1 || parsedData.address1_city) {
      addresses.push({
        customeraddressid: parsedData.address1_addressid || 'address1',
        composite: parsedData.address1_composite,
        postofficebox: parsedData.address1_postofficebox,
        postalcode: parsedData.address1_postalcode,
        county: parsedData.address1_county,
        freighttermscode: parsedData.address1_freighttermscode,
        primarycontactname: parsedData.address1_primarycontactname,
        createdon: parsedData.createdon,
        createdby: parsedData._createdby_value,
        modifiedon: parsedData.modifiedon,
        modifiedby: parsedData._modifiedby_value,
        stateorprovince: parsedData.address1_stateorprovince,
        latitude: parsedData.address1_latitude,
        longitude: parsedData.address1_longitude,
        shippingmethodcode: parsedData.address1_shippingmethodcode,
        name: parsedData.address1_name,
        versionnumber: parsedData.versionnumber,
        addressnumber: 1, // Primary address
        country: parsedData.address1_country,
        line1: parsedData.address1_line1,
        line2: parsedData.address1_line2,
        line3: parsedData.address1_line3,
        addresstypecode: parsedData.address1_addresstypecode,
        objecttypecode: parsedData.address1_objecttypecode,
        fax: parsedData.address1_fax,
        telephone1: parsedData.address1_telephone1,
        telephone2: parsedData.address1_telephone2,
        telephone3: parsedData.address1_telephone3,
        city: parsedData.address1_city,
        upszone: parsedData.address1_upszone,
      });
    }

    // Check if contact has address2_* fields (secondary address on contact record)
    if (parsedData.address2_addressid || parsedData.address2_line1 || parsedData.address2_city) {
      addresses.push({
        customeraddressid: parsedData.address2_addressid || 'address2',
        composite: parsedData.address2_composite,
        postofficebox: parsedData.address2_postofficebox,
        postalcode: parsedData.address2_postalcode,
        county: parsedData.address2_county,
        freighttermscode: parsedData.address2_freighttermscode,
        primarycontactname: parsedData.address2_primarycontactname,
        createdon: parsedData.createdon,
        createdby: parsedData._createdby_value,
        modifiedon: parsedData.modifiedon,
        modifiedby: parsedData._modifiedby_value,
        stateorprovince: parsedData.address2_stateorprovince,
        latitude: parsedData.address2_latitude,
        longitude: parsedData.address2_longitude,
        shippingmethodcode: parsedData.address2_shippingmethodcode,
        name: parsedData.address2_name,
        versionnumber: parsedData.versionnumber,
        addressnumber: 2, // Secondary address
        country: parsedData.address2_country,
        line1: parsedData.address2_line1,
        line2: parsedData.address2_line2,
        line3: parsedData.address2_line3,
        addresstypecode: parsedData.address2_addresstypecode,
        objecttypecode: parsedData.address2_objecttypecode,
        fax: parsedData.address2_fax,
        telephone1: parsedData.address2_telephone1,
        telephone2: parsedData.address2_telephone2,
        telephone3: parsedData.address2_telephone3,
        city: parsedData.address2_city,
        upszone: parsedData.address2_upszone,
      });
      logger.debug('Extracted secondary address:', addresses[1]);
    }

    // Also store the raw contact data for basic fields
    (parsedData as any)._rawContactData = {
      firstname: parsedData.firstname,
      lastname: parsedData.lastname,
      emailaddress1: parsedData.emailaddress1,
      vos_nomusage: parsedData.vos_nomusage,
      vos_sexebiologique: parsedData.vos_sexebiologique,
      gendercode: parsedData.gendercode,
      // Add more fields as needed
    };

    // Check if data is in nested array format (from direct Dataverse API)
    if (Array.isArray(parsedData.Contact_CustomerAddress)) {
      parsedData.Contact_CustomerAddress.forEach((addr: any) => {
        if (addr.line1 || addr.city || addr.postalcode) {
          addresses.push({
            customeraddressid: addr.customeraddressid,
            composite: addr.composite,
            postofficebox: addr.postofficebox,
            postalcode: addr.postalcode,
            county: addr.county,
            freighttermscode: addr.freighttermscode,
            primarycontactname: addr.primarycontactname,
            createdon: addr.createdon,
            createdby: addr._createdby_value,
            modifiedon: addr.modifiedon,
            modifiedby: addr._modifiedby_value,
            stateorprovince: addr.stateorprovince,
            latitude: addr.latitude,
            longitude: addr.longitude,
            shippingmethodcode: addr.shippingmethodcode,
            name: addr.name,
            versionnumber: addr.versionnumber,
            addressnumber: addr.addressnumber,
            country: addr.country,
            line1: addr.line1,
            line2: addr.line2,
            line3: addr.line3,
            addresstypecode: addr.addresstypecode,
            objecttypecode: addr.objecttypecode,
            fax: addr.fax,
            telephone1: addr.telephone1,
            telephone2: addr.telephone2,
            telephone3: addr.telephone3,
            city: addr.city,
            upszone: addr.upszone,
          });
        }
      });
    } else {
      // Flattened format - check for the customeraddressid field
      const addressId = parsedData['Contact_CustomerAddress.customeraddressid'];

      if (addressId) {
        const extractedAddress = this.extractCustomerAddress(parsedData);

        // Check if address has meaningful data (not just metadata)
        if (extractedAddress.line1 || extractedAddress.city || extractedAddress.postalcode) {
          addresses.push(extractedAddress);
        }
      }
    }

    // Extract Family Member
    if (parsedData['vos_MembreFamille_Contact.vos_membrefamilleid']) {
      familyMembers.push(this.extractMembreFamille(parsedData));
    }

    // Extract RAMQ Card
    if (parsedData['vos_carteramq_contact.vos_carteramqid']) {
      ramqCards.push(this.extractCarteRAMQ(parsedData));
    }

    // Extract Coverage
    if (parsedData['vos_couverture_Contact.vos_couvertureid']) {
      coverages.push(this.extractCouverture(parsedData));
    }

    // Extract Document
    if (parsedData['vos_document_ContactProprietaire_contact.vos_documentid']) {
      documents.push(this.extractDocument(parsedData));
    }

    // Extract incidents from multiple sources with deduplication
    // Use a Map to ensure each incident appears only once (keyed by incidentid)
    const incidentMap = new Map<string, Incident>();

    // Helper function to extract incident from a data source with a given prefix
    const extractIncident = (data: any, prefix: string): Incident | null => {
      const incidentId = data[`${prefix}incidentid`];
      if (!incidentId) return null;

      return {
        incidentid: incidentId,
        title: data[`${prefix}title`],
        ticketnumber: data[`${prefix}ticketnumber`],
        casetypecode: data[`${prefix}casetypecode`],
        casetypecodename: data[`${prefix}casetypecode@OData.Community.Display.V1.FormattedValue`],
        statuscode: data[`${prefix}statuscode`],
        statuscodename: data[`${prefix}statuscode@OData.Community.Display.V1.FormattedValue`],
        statecode: data[`${prefix}statecode`],
        statecodename: data[`${prefix}statecode@OData.Community.Display.V1.FormattedValue`],
        createdon: data[`${prefix}createdon`],
        createdby: data[`${prefix}createdby`],
        modifiedon: data[`${prefix}modifiedon`],
        modifiedby: data[`${prefix}modifiedby`],
        customerid: data[`${prefix}customerid`],
        customeridname: data[`${prefix}customerid@OData.Community.Display.V1.FormattedValue`],
        vos_datearriveequebec: data[`${prefix}vos_datearriveequebec`],
        vos_dateetablissementquebec: data[`${prefix}vos_dateetablissementquebec`],
        vos_dernierpaysderesidence: data[`${prefix}vos_dernierpaysderesidence`],
        vos_dernierpaysderesidencename: data[`${prefix}vos_dernierpaysderesidence@OData.Community.Display.V1.FormattedValue`],
        vos_statutactuel: data[`${prefix}vos_statutactuel`],
        vos_statutactuelname: data[`${prefix}vos_statutactuel@OData.Community.Display.V1.FormattedValue`],
        vos_situationactuelle: data[`${prefix}vos_situationactuelle`],
        vos_situationactuellename: data[`${prefix}vos_situationactuelle@OData.Community.Display.V1.FormattedValue`],
      };
    };

    // Extract from ActiveIncident (incidents where user is vos_contactresponsable)
    const activeIncident = extractIncident(parsedData, 'ActiveIncident.');
    if (activeIncident && !incidentMap.has(activeIncident.incidentid)) {
      incidentMap.set(activeIncident.incidentid, activeIncident);
    }

    // Extract from CustomerIncident (incidents where user is customerid)
    const customerIncident = extractIncident(parsedData, 'CustomerIncident.');
    if (customerIncident && !incidentMap.has(customerIncident.incidentid)) {
      incidentMap.set(customerIncident.incidentid, customerIncident);
    }

    // Fallback: check outputJsonData with old prefix (vos_incident_ContactResponsable_contact)
    if (outputJsonData && outputJsonData['vos_incident_ContactResponsable_contact.incidentid']) {
      const oldFormatIncident = extractIncident(outputJsonData, 'vos_incident_ContactResponsable_contact.');
      if (oldFormatIncident && !incidentMap.has(oldFormatIncident.incidentid)) {
        incidentMap.set(oldFormatIncident.incidentid, oldFormatIncident);
      }
    }

    // Convert map to array
    incidents.push(...Array.from(incidentMap.values()));

    // Extract portal comments (linked to incident)
    const portalComments: PortalComment[] = [];

    // Check for portal comments in OData flattened format (PortalComment.* prefix)
    if (parsedData['PortalComment.adx_portalcommentid']) {
      const commentPrefix = 'PortalComment.';

      portalComments.push({
        adx_portalcommentid: parsedData[`${commentPrefix}adx_portalcommentid`],
        adx_name: parsedData[`${commentPrefix}adx_name`],
        adx_description: parsedData[`${commentPrefix}adx_description`],
        adx_date: parsedData[`${commentPrefix}adx_date`],
        adx_direction: parsedData[`${commentPrefix}adx_direction`],
        adx_directionname: parsedData[`${commentPrefix}adx_direction@OData.Community.Display.V1.FormattedValue`],
        createdon: parsedData[`${commentPrefix}createdon`],
        createdby: parsedData[`${commentPrefix}createdby`],
        modifiedon: parsedData[`${commentPrefix}modifiedon`],
        modifiedby: parsedData[`${commentPrefix}modifiedby`],
        regardingobjectid: parsedData[`${commentPrefix}_regardingobjectid_value`],
        regardingobjectidname: parsedData[`${commentPrefix}_regardingobjectid_value@OData.Community.Display.V1.FormattedValue`],
        statuscode: parsedData[`${commentPrefix}statuscode`],
        statuscodename: parsedData[`${commentPrefix}statuscode@OData.Community.Display.V1.FormattedValue`],
        statecode: parsedData[`${commentPrefix}statecode`],
        statecodename: parsedData[`${commentPrefix}statecode@OData.Community.Display.V1.FormattedValue`],
      });

    }
    // Check for portal comments from separate output field
    else if (portalCommentsData && portalCommentsData.value && Array.isArray(portalCommentsData.value)) {

      portalCommentsData.value.forEach((comment: any) => {
        portalComments.push({
          adx_portalcommentid: comment.activityid,
          adx_name: comment.subject,
          adx_description: comment.description,
          adx_date: comment.createdon,
          adx_direction: comment.adx_portalcommentdirectioncode,
          adx_directionname: comment['adx_portalcommentdirectioncode@OData.Community.Display.V1.FormattedValue'],
          createdon: comment.createdon,
          createdby: comment._createdby_value,
          modifiedon: comment.modifiedon,
          modifiedby: comment._modifiedby_value,
          regardingobjectid: comment._regardingobjectid_value,
          regardingobjectidname: comment['_regardingobjectid_value@OData.Community.Display.V1.FormattedValue'],
          statuscode: comment.statuscode,
          statuscodename: comment['statuscode@OData.Community.Display.V1.FormattedValue'],
          statecode: comment.statecode,
          statecodename: comment['statecode@OData.Community.Display.V1.FormattedValue'],
        });
      });
    }

    // Extract notes (annotations)
    const notes: Note[] = [];
    if (notesData && notesData.value && Array.isArray(notesData.value)) {

      notesData.value.forEach((note: any) => {
        notes.push({
          annotationid: note.annotationid,
          subject: note.subject,
          notetext: note.notetext,
          filename: note.filename,
          isdocument: note.isdocument || false,
          filesize: note.filesize,
          mimetype: note.mimetype,
          createdon: note.createdon,
          createdby: note._createdby_value || note.createdby,
          createdbyname: note['_createdby_value@OData.Community.Display.V1.FormattedValue'],
          modifiedon: note.modifiedon,
          modifiedby: note._modifiedby_value || note.modifiedby,
          modifiedbyname: note['_modifiedby_value@OData.Community.Display.V1.FormattedValue'],
          objectid: note._objectid_value,
          objecttypecode: note.objecttypecode,
        });
      });
    }

    // Extract external identities (for LOA determination)
    const externalIdentities: any[] = [];
    if (parsedData['adx_contact_externalidentity.adx_externalidentityid']) {
      const identityPrefix = 'adx_contact_externalidentity.';

      externalIdentities.push({
        adx_externalidentityid: parsedData[`${identityPrefix}adx_externalidentityid`],
        adx_identityprovidername: parsedData[`${identityPrefix}adx_identityprovidername`],
        adx_username: parsedData[`${identityPrefix}adx_username`],
        createdon: parsedData[`${identityPrefix}createdon`],
        modifiedon: parsedData[`${identityPrefix}modifiedon`],
      });
    }

    // Use OData flattened data for family members and documents if available
    if (odataFlattened) {

      // Add flattened family members to the array (converting to MembreFamille type)
      odataFlattened.familyMembers.forEach((member: any) => {
        familyMembers.push({
          vos_membrefamilleid: member.vos_membrefamilleid,
          vos_contact: member.vos_contact,
          vos_contactname: `${member.firstname || ''} ${member.lastname || ''}`.trim(),
          createdon: '',
          createdby: '',
          modifiedon: '',
          modifiedby: '',
          vos_famille: member.vos_famille || '',
          vos_famillename: member.vos_famillename || '',
          vos_identifiantmembrefamille: member.vos_membrefamilleid || '',
          statuscode: 1,
          statuscodename: 'Active',
          vos_roledanslafamille: member.vos_roledanslafamille || 0,
          vos_roledanslafamillename: member.vos_roledanslafamillename || '',
          statecode: 0,
          statecodename: 'Active',
          vos_profilacces: member.vos_profilacces || 0,
          vos_profilaccesname: member.vos_profilaccesname || '',
          vos_consentement: member.vos_consentement, // Consent level for representatives (null if not set)
          vos_representantfamilial: member.vos_representantfamilial,
          versionnumber: 0,

          // Detailed contact information from FamilyMemberContact.*
          firstname: member.firstname,
          middlename: member.middlename,
          lastname: member.lastname,
          birthdate: member.birthdate,
          emailaddress1: member.emailaddress1,
          telephone1: member.telephone1,
          mobilephone: member.mobilephone,
          gendercode: member.gendercode,
          vos_sexebiologique: member.vos_sexebiologique,
          vos_nas: member.vos_nas,
          vos_nationalite: member.vos_nationalite,
          vos_doublenationalite: member.vos_doublenationalite,
          vos_nomusage: member.vos_nomusage,
          vos_nomnaissance: member.vos_nomnaissance,
          vos_languecommunication: member.vos_languecommunication,
          preferredcontactmethodcode: member.preferredcontactmethodcode,
          vos_arriveauquebec: member.vos_arriveauquebec,
          donotemail: member.donotemail,
          donotphone: member.donotphone,
          donotpostalmail: member.donotpostalmail,
          vos_prisedephotorequise: member.vos_prisedephotorequise,
          vos_courrielrequis: member.vos_courrielrequis,

          // Address fields (from FamilyMemberContact.address1_* and address2_*)
          address1_line1: member.address1_line1,
          address1_line2: member.address1_line2,
          address1_line3: member.address1_line3,
          address1_city: member.address1_city,
          address1_stateorprovince: member.address1_stateorprovince,
          address1_postalcode: member.address1_postalcode,
          address1_country: member.address1_country,
          address1_telephone1: member.address1_telephone1,
          address1_composite: member.address1_composite,
          address1_addresstypecode: member.address1_addresstypecode,

          address2_line1: member.address2_line1,
          address2_line2: member.address2_line2,
          address2_line3: member.address2_line3,
          address2_city: member.address2_city,
          address2_stateorprovince: member.address2_stateorprovince,
          address2_postalcode: member.address2_postalcode,
          address2_country: member.address2_country,
          address2_addresstypecode: member.address2_addresstypecode,
        });
      });

      // Add flattened documents to the array (converting to Document type)
      odataFlattened.documents.forEach((doc: any) => {
        documents.push({
          vos_documentid: doc.vos_documentid,
          vos_contactproprietaire: doc.vos_contactproprietaire,
          vos_contactproprietairename: doc.vos_contactproprietairename || '',
          createdon: doc.createdon || '',
          createdby: doc.createdby || '',
          modifiedon: doc.modifiedon || '',
          modifiedby: doc.modifiedby || '',
          vos_demandeassociee: doc.vos_demandeassociee || '',
          vos_demandeassocieename: doc.vos_demandeassocieename || '',
          vos_fichier: doc.vos_fichier || '',
          vos_fichier_name: doc.vos_fichier_name || '',
          vos_lienfichierspo: doc.vos_lienfichierspo || '',
          versionnumber: doc.versionnumber || 0,
          vos_nodoc: doc.vos_nodoc || '',
          statuscode: doc.statuscode || 1,
          statuscodename: doc.statuscodename || '',
          statecode: doc.statecode || 0,
          statecodename: doc.statecodename || '',
          vos_typededocument: doc.vos_typededocument,
          vos_typededocumentname: doc.vos_typededocumentname || '',
        });
      });

      // Add flattened portal comments to the array (already in PortalComment type)
      odataFlattened.portalComments.forEach((comment: any) => {
        portalComments.push(comment);
      });

      // Add flattened couvertures to the array (already in Couverture type)
      odataFlattened.couvertures.forEach((couverture: any) => {
        coverages.push(couverture);
      });
    }

    // Deduplicate family members by vos_membrefamilleid
    // Prefer complete records (with vos_contact) over incomplete ones
    const memberMap = new Map<string, MembreFamille>();

    familyMembers.forEach((member) => {
      if (!member.vos_membrefamilleid) return;

      const existingMember = memberMap.get(member.vos_membrefamilleid);

      // If no existing member, add this one
      if (!existingMember) {
        memberMap.set(member.vos_membrefamilleid, member);
        return;
      }

      // If existing member is incomplete (no vos_contact) but current member is complete, replace it
      // BUT preserve vos_famille and vos_famillename from the incomplete record
      if (!existingMember.vos_contact && member.vos_contact) {
        const mergedMember = {
          ...member,
          // Preserve family info from incomplete record if missing in complete record
          vos_famille: member.vos_famille || existingMember.vos_famille,
          vos_famillename: member.vos_famillename || existingMember.vos_famillename,
        };
        memberMap.set(member.vos_membrefamilleid, mergedMember);
        return;
      }

      // Otherwise skip this duplicate
    });

    const uniqueFamilyMembers = Array.from(memberMap.values());

    const documentMap = new Map<string, Document>();

    documents.forEach((doc) => {
      if (!doc.vos_documentid) {
        return;
      }

      const existingDoc = documentMap.get(doc.vos_documentid);

      // If no existing document, add this one
      if (!existingDoc) {
        documentMap.set(doc.vos_documentid, doc);
        return;
      }

      // Otherwise skip this duplicate
    });

    const uniqueDocuments = Array.from(documentMap.values());

    // Determine consent and family access control fields
    // Check if user is part of a family (has a famille ID or has family members)
    const hasFamily = !!(parsedData['vos_MembreFamille_Contact.vos_famille'] ||
                         parsedData.ramq_familyid ||
                         uniqueFamilyMembers.length > 0);

    // Get user's own MembreFamille record ID (needed for consent updates)
    const membreFamilleId = parsedData['vos_MembreFamille_Contact.vos_membrefamilleid'] ||
                            parsedData.vos_membrefamilleid ||
                            null;

    // Get user's own consent level (check multiple possible field names)
    const rawConsentLevel = parsedData['vos_MembreFamille_Contact.vos_consentement'] ||
                            parsedData.vos_consentement ||
                            parsedData.ramq_consentlevel ||
                            parsedData.vos_consentlevel ||
                            null;

    // Normalize consent level value (Dynamics option set values)
    let consentLevel: 'full' | 'viewonly' | 'limited' | null = null;
    if (rawConsentLevel === 'full' || rawConsentLevel === 951780000) {
      consentLevel = 'full';
    } else if (rawConsentLevel === 'viewonly' || rawConsentLevel === 951780001) {
      consentLevel = 'viewonly';
    } else if (rawConsentLevel === 'limited' || rawConsentLevel === 951780002) {
      consentLevel = 'limited';
    }

    // Check if user is a family representative (check vos_representantfamilial field)
    const isRepresentant = !!(parsedData['vos_MembreFamille_Contact.vos_representantfamilial'] ||
                             parsedData.vos_representantfamilial);

    // Link annotations (notes) to their portal comments
    // Annotations are linked via objectid matching the portal comment ID
    portalComments.forEach((comment) => {
      const relatedAnnotations = notes.filter(
        (note) => note.objectid === comment.adx_portalcommentid
      );
      if (relatedAnnotations.length > 0) {
        comment.annotations = relatedAnnotations;
      }
    });

    return {
      contactId,
      membreFamilleId,
      // Basic contact fields
      firstname: parsedData.firstname,
      middlename: parsedData.middlename,
      lastname: parsedData.lastname,
      vos_nomnaissance: parsedData.vos_nomnaissance,
      emailaddress1: parsedData.emailaddress1,
      vos_nomusage: parsedData.vos_nomusage,
      vos_nas: parsedData.vos_nas,
      vos_sexebiologique: parsedData.vos_sexebiologique,
      gendercode: parsedData.gendercode,
      vos_languecommunication: parsedData.vos_languecommunication,
      vos_nationalite: parsedData.vos_nationalite,
      vos_doublenationalite: parsedData.vos_doublenationalite,
      vos_age: parsedData.vos_age,
      birthdate: parsedData.birthdate,
      telephone1: parsedData.telephone1,
      mobilephone: parsedData.mobilephone,
      preferredcontactmethodcode: parsedData.preferredcontactmethodcode,
      donotemail: parsedData.donotemail,
      donotphone: parsedData.donotphone,
      donotpostalmail: parsedData.donotpostalmail,
      vos_prisedephotorequise: parsedData.vos_prisedephotorequise,
      vos_courrielrequis: parsedData.vos_courrielrequis,
      entityimage: parsedData.entityimage,
      // Consent and family access control
      hasFamily,
      consentLevel,
      isRepresentant,
      // Related entities
      addresses,
      familyMembers: uniqueFamilyMembers,
      ramqCards,
      coverages,
      documents: uniqueDocuments,
      incidents,
      portalComments,
      notes,
      externalIdentities,
    };
  }

  /**
   * Convert base64 content to a blob URL
   * @param base64Content - The base64 encoded content
   * @param mimeType - The MIME type of the content
   * @returns The blob URL
   */
  private base64ToBlobUrl(base64Content: string, mimeType: string): string {
    // Remove any data URL prefix if present
    let cleanBase64 = base64Content;
    if (base64Content.startsWith('data:')) {
      cleanBase64 = base64Content.split(',')[1];
    }

    // Decode base64 to binary string
    const binaryString = window.atob(cleanBase64);

    // Convert binary string to byte array
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    // Create blob from binary data
    const blob = new Blob([bytes], { type: mimeType });
    const blobUrl = URL.createObjectURL(blob);

    logger.debug(`Created blob URL for ${mimeType}, size: ${bytes.length} bytes`);
    return blobUrl;
  }

  /**
   * Extract content from Flow response, handling different response formats
   * @param result - The Flow response
   * @param fieldName - The field name to extract (e.g., 'filecontent', 'qrcontent')
   * @returns The extracted content or null
   */
  private extractFlowContent(result: any, fieldName: string): string | null {
    const capitalizedField = fieldName.charAt(0).toUpperCase() + fieldName.slice(1);

    if (typeof result === 'string') {
      try {
        const parsed = JSON.parse(result);
        if (parsed.body && parsed.body[fieldName]) {
          return parsed.body[fieldName];
        }
        return parsed[capitalizedField] || parsed[fieldName] || null;
      } catch (e) {
        return null;
      }
    } else if (result && typeof result === 'object') {
      if (result.body && result.body[fieldName]) {
        return result.body[fieldName];
      }
      return result[capitalizedField] || result[fieldName] || null;
    }
    return null;
  }

  /**
   * Fetch RAMQ card and QR code for a contact from SharePoint via Power Automate Flow
   * Returns both as blob URLs for rendering
   * @param contactId - The contact ID to fetch the card for
   * @returns Promise resolving to blob URLs for the PDF and QR code
   */
  async fetchRAMQCardData(contactId: string): Promise<{ cardBlobUrl: string | null; qrBlobUrl: string | null }> {
    if (!contactId) {
      throw new Error('Contact ID is required');
    }

    logger.flow('Fetching RAMQ card and QR code for contact:', contactId);

    try {
      // Get anti-forgery token using Microsoft official pattern
      const token = await getToken();

      // Call Flow using fetch with form-encoded data
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        ContactID: contactId
      }));

      const response = await fetch(this.ramqCardImageFlowUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString()
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to fetch RAMQ card data:', { status: response.status, statusText: response.statusText, body: errorText });
        throw new Error(`Failed to fetch card data: ${response.status} - ${response.statusText}`);
      }

      const result = await response.json();
      logger.flow('RAMQ card data fetched successfully');

      // Extract card PDF content
      const fileContent = this.extractFlowContent(result, 'filecontent');
      // Extract QR code content
      const qrContent = this.extractFlowContent(result, 'qrcontent');

      let cardBlobUrl: string | null = null;
      let qrBlobUrl: string | null = null;

      // Process card PDF
      if (fileContent) {
        logger.debug('Card PDF content received, length:', fileContent.length);
        try {
          cardBlobUrl = this.base64ToBlobUrl(fileContent, 'application/pdf');
        } catch (error) {
          logger.error('Failed to create card blob URL:', error);
        }
      } else {
        logger.warn('No card content found in response');
      }

      // Process QR code image
      if (qrContent) {
        logger.debug('QR code content received, length:', qrContent.length);
        try {
          qrBlobUrl = this.base64ToBlobUrl(qrContent, 'image/webp');
        } catch (error) {
          logger.error('Failed to create QR blob URL:', error);
        }
      } else {
        logger.warn('No QR content found in response');
      }

      return { cardBlobUrl, qrBlobUrl };
    } catch (error) {
      logger.error('Error fetching RAMQ card data:', error);
      throw error;
    }
  }

  /**
   * @deprecated Use fetchRAMQCardData instead
   * Fetch RAMQ card image for a contact from SharePoint via Power Automate Flow
   */
  async fetchRAMQCardImage(contactId: string): Promise<string> {
    const { cardBlobUrl } = await this.fetchRAMQCardData(contactId);
    if (!cardBlobUrl) {
      throw new Error('No card image data returned from flow');
    }
    return cardBlobUrl;
  }

  /**
   * Update contact data in Dynamics via Power Automate Flow
   * @param contactData - Partial contact data with updates (must include contactid)
   * @returns Promise that resolves when update is complete
   */
  async updateContactData(contactData: Partial<NormalizedContactData> & { contactId: string }): Promise<void> {
    if (!contactData.contactId) {
      throw new Error('Contact ID is required for update');
    }

    // Prepare the contact data object to send to the Flow
    // The Flow will receive this as a JSON string and parse it
    const updatePayload: any = {
      contactid: contactData.contactId,
    };

    // Only include fields that are provided (not undefined)
    if (contactData.firstname !== undefined) updatePayload.firstname = contactData.firstname;
    if (contactData.middlename !== undefined) updatePayload.middlename = contactData.middlename;
    if (contactData.lastname !== undefined) updatePayload.lastname = contactData.lastname;
    if (contactData.vos_nomnaissance !== undefined) updatePayload.vos_nomnaissance = contactData.vos_nomnaissance;
    if (contactData.emailaddress1 !== undefined) updatePayload.emailaddress1 = contactData.emailaddress1;
    if (contactData.vos_nomusage !== undefined) updatePayload.vos_nomusage = contactData.vos_nomusage;
    if (contactData.vos_nas !== undefined) updatePayload.vos_nas = contactData.vos_nas;
    if (contactData.vos_sexebiologique !== undefined) updatePayload.vos_sexebiologique = contactData.vos_sexebiologique;
    if (contactData.gendercode !== undefined) updatePayload.gendercode = contactData.gendercode;
    if (contactData.vos_languecommunication !== undefined) updatePayload.vos_languecommunication = contactData.vos_languecommunication;
    if (contactData.vos_nationalite !== undefined) updatePayload.vos_nationalite = contactData.vos_nationalite;
    if (contactData.vos_doublenationalite !== undefined) updatePayload.vos_doublenationalite = contactData.vos_doublenationalite;
    if (contactData.birthdate !== undefined) updatePayload.birthdate = contactData.birthdate;
    if (contactData.telephone1 !== undefined) updatePayload.telephone1 = contactData.telephone1;
    if (contactData.mobilephone !== undefined) updatePayload.mobilephone = contactData.mobilephone;
    if (contactData.preferredcontactmethodcode !== undefined) updatePayload.preferredcontactmethodcode = contactData.preferredcontactmethodcode;
    if (contactData.donotemail !== undefined) updatePayload.donotemail = contactData.donotemail;
    if (contactData.donotphone !== undefined) updatePayload.donotphone = contactData.donotphone;
    if (contactData.donotpostalmail !== undefined) updatePayload.donotpostalmail = contactData.donotpostalmail;

    // Include address data if provided (using address1_* and address2_* fields on contact)
    if (contactData.addresses && contactData.addresses.length > 0) {
      // Process each address based on addressnumber (1 = address1_*, 2 = address2_*)
      contactData.addresses.forEach((address) => {
        const prefix = address.addressnumber === 2 ? 'address2_' : 'address1_';

        if (address.line1 !== undefined) updatePayload[`${prefix}line1`] = address.line1;
        if (address.line2 !== undefined) updatePayload[`${prefix}line2`] = address.line2;
        if (address.line3 !== undefined) updatePayload[`${prefix}line3`] = address.line3;
        if (address.city !== undefined) updatePayload[`${prefix}city`] = address.city;
        if (address.stateorprovince !== undefined) updatePayload[`${prefix}stateorprovince`] = address.stateorprovince;
        if (address.postalcode !== undefined) updatePayload[`${prefix}postalcode`] = address.postalcode;
        if (address.country !== undefined) updatePayload[`${prefix}country`] = address.country;
        if (address.addresstypecode !== undefined) updatePayload[`${prefix}addresstypecode`] = address.addresstypecode;
        if (address.postofficebox !== undefined) updatePayload[`${prefix}postofficebox`] = address.postofficebox;
        if (address.telephone1 !== undefined) updatePayload[`${prefix}telephone1`] = address.telephone1;
        if (address.telephone2 !== undefined) updatePayload[`${prefix}telephone2`] = address.telephone2;
        if (address.telephone3 !== undefined) updatePayload[`${prefix}telephone3`] = address.telephone3;
        if (address.fax !== undefined) updatePayload[`${prefix}fax`] = address.fax;
        if (address.name !== undefined) updatePayload[`${prefix}name`] = address.name;
        if (address.primarycontactname !== undefined) updatePayload[`${prefix}primarycontactname`] = address.primarycontactname;
        if (address.county !== undefined) updatePayload[`${prefix}county`] = address.county;
        if (address.latitude !== undefined) updatePayload[`${prefix}latitude`] = address.latitude;
        if (address.longitude !== undefined) updatePayload[`${prefix}longitude`] = address.longitude;
        if (address.upszone !== undefined) updatePayload[`${prefix}upszone`] = address.upszone;
        if (address.shippingmethodcode !== undefined) updatePayload[`${prefix}shippingmethodcode`] = address.shippingmethodcode;
        if (address.freighttermscode !== undefined) updatePayload[`${prefix}freighttermscode`] = address.freighttermscode;
      });
    }

    logger.flow('Updating contact with data:', updatePayload);

    try {
      // Get anti-forgery token using Microsoft official pattern
      const token = await getToken();

      // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        ContactData: JSON.stringify(updatePayload)  // Double-stringify: inner for the contact object, outer for eventData
      }));

      const response = await fetch(this.updateFlowUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString()
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Update failed:', { status: response.status, statusText: response.statusText, body: errorText });
        throw new Error(`Update failed: ${response.status} - ${response.statusText}`);
      }

      const responseData = await response.json();
      logger.flow('Contact updated successfully:', responseData);
    } catch (error) {
      logger.error('Error updating contact:', error);
      throw error;
    }
  }

  private extractCustomerAddress(record: ContactDataValue): CustomerAddress {
    return {
      customeraddressid: record['Contact_CustomerAddress.customeraddressid'],
      composite: record['Contact_CustomerAddress.composite'],
      postofficebox: record['Contact_CustomerAddress.postofficebox'],
      postalcode: record['Contact_CustomerAddress.postalcode'],
      county: record['Contact_CustomerAddress.county'],
      freighttermscode: record['Contact_CustomerAddress.freighttermscode'],
      primarycontactname: record['Contact_CustomerAddress.primarycontactname'],
      createdon: record['Contact_CustomerAddress.createdon'],
      createdby: record['Contact_CustomerAddress.createdby'],
      modifiedon: record['Contact_CustomerAddress.modifiedon'],
      modifiedby: record['Contact_CustomerAddress.modifiedby'],
      stateorprovince: record['Contact_CustomerAddress.stateorprovince'],
      latitude: record['Contact_CustomerAddress.latitude'],
      longitude: record['Contact_CustomerAddress.longitude'],
      shippingmethodcode: record['Contact_CustomerAddress.shippingmethodcode'],
      name: record['Contact_CustomerAddress.name'],
      versionnumber: record['Contact_CustomerAddress.versionnumber'],
      addressnumber: record['Contact_CustomerAddress.addressnumber'],
      country: record['Contact_CustomerAddress.country'],
      line1: record['Contact_CustomerAddress.line1'],
      line2: record['Contact_CustomerAddress.line2'],
      line3: record['Contact_CustomerAddress.line3'],
      addresstypecode: record['Contact_CustomerAddress.addresstypecode'],
      objecttypecode: record['Contact_CustomerAddress.objecttypecode'],
      fax: record['Contact_CustomerAddress.fax'],
      telephone1: record['Contact_CustomerAddress.telephone1'],
      telephone2: record['Contact_CustomerAddress.telephone2'],
      telephone3: record['Contact_CustomerAddress.telephone3'],
      city: record['Contact_CustomerAddress.city'],
      upszone: record['Contact_CustomerAddress.upszone'],
    };
  }

  private extractMembreFamille(record: ContactDataValue): MembreFamille {
    return {
      vos_membrefamilleid: record['vos_MembreFamille_Contact.vos_membrefamilleid'],
      vos_contact: record['vos_MembreFamille_Contact.vos_contact'],
      vos_contactname: record['vos_MembreFamille_Contact.vos_contactname@OData.Community.Display.V1.FormattedValue'],
      createdon: record['vos_MembreFamille_Contact.createdon'],
      createdby: record['vos_MembreFamille_Contact.createdby'],
      modifiedon: record['vos_MembreFamille_Contact.modifiedon'],
      modifiedby: record['vos_MembreFamille_Contact.modifiedby'],
      vos_famille: record['vos_MembreFamille_Contact.vos_famille'],
      vos_famillename: record['vos_MembreFamille_Contact.vos_famille@OData.Community.Display.V1.FormattedValue'],
      vos_identifiantmembrefamille: record['vos_MembreFamille_Contact.vos_identifiantmembrefamille'],
      statuscode: record['vos_MembreFamille_Contact.statuscode'],
      statuscodename: record['vos_MembreFamille_Contact.statuscode@OData.Community.Display.V1.FormattedValue'],
      vos_roledanslafamille: record['vos_MembreFamille_Contact.vos_roledanslafamille'],
      vos_roledanslafamillename: record['vos_MembreFamille_Contact.vos_roledanslafamille@OData.Community.Display.V1.FormattedValue'],
      statecode: record['vos_MembreFamille_Contact.statecode'],
      statecodename: record['vos_MembreFamille_Contact.statecode@OData.Community.Display.V1.FormattedValue'],
      vos_profilacces: record['vos_MembreFamille_Contact.vos_profilacces'],
      vos_profilaccesname: record['vos_MembreFamille_Contact.vos_profilacces@OData.Community.Display.V1.FormattedValue'],
      vos_consentement: record['vos_MembreFamille_Contact.vos_consentement'], // Consent level (null if not set)
      vos_representantfamilial: record['vos_MembreFamille_Contact.vos_representantfamilial'], // Is family representative
      versionnumber: record['vos_MembreFamille_Contact.versionnumber'],
    };
  }

  private extractCarteRAMQ(record: ContactDataValue): CarteRAMQ {
    return {
      vos_carteramqid: record['vos_carteramq_contact.vos_carteramqid'],
      vos_contactproprietaire: record['vos_carteramq_contact.vos_contactproprietaire'],
      vos_contactproprietairename: record['vos_carteramq_contact.vos_contactproprietaire@OData.Community.Display.V1.FormattedValue'],
      createdon: record['vos_carteramq_contact.createdon'],
      createdby: record['vos_carteramq_contact.createdby'],
      modifiedon: record['vos_carteramq_contact.modifiedon'],
      modifiedby: record['vos_carteramq_contact.modifiedby'],
      vos_nocarte: record['vos_carteramq_contact.vos_nocarte'],
      versionnumber: record['vos_carteramq_contact.versionnumber'],
      statuscode: record['vos_carteramq_contact.statuscode'],
      statuscodename: record['vos_carteramq_contact.statuscode@OData.Community.Display.V1.FormattedValue'],
      statecode: record['vos_carteramq_contact.statecode'],
      statecodename: record['vos_carteramq_contact.statecode@OData.Community.Display.V1.FormattedValue'],
    };
  }

  private extractCouverture(record: ContactDataValue): Couverture {
    return {
      vos_couvertureid: record['vos_couverture_Contact.vos_couvertureid'],
      vos_carteramqassociee: record['vos_couverture_Contact.vos_carteramqassociee'],
      vos_carteramqassocieename: record['vos_couverture_Contact.vos_carteramqassociee@OData.Community.Display.V1.FormattedValue'],
      vos_contact: record['vos_couverture_Contact.vos_contact'],
      vos_contactname: record['vos_couverture_Contact.vos_contact@OData.Community.Display.V1.FormattedValue'],
      createdon: record['vos_couverture_Contact.createdon'],
      createdby: record['vos_couverture_Contact.createdby'],
      modifiedon: record['vos_couverture_Contact.modifiedon'],
      modifiedby: record['vos_couverture_Contact.modifiedby'],
      vos_dateadmissibilite: record['vos_couverture_Contact.vos_dateadmissibilite'],
      vos_entreevigueurcouverture_calc: record['vos_couverture_Contact.vos_entreevigueurcouverture_calc'],
      vos_delaidecarence: record['vos_couverture_Contact.vos_delaidecarence'],
      vos_identifiantcouverture: record['vos_couverture_Contact.vos_identifiantcouverture'],
      versionnumber: record['vos_couverture_Contact.versionnumber'],
      statecode: record['vos_couverture_Contact.statecode'],
      statecodename: record['vos_couverture_Contact.statecode@OData.Community.Display.V1.FormattedValue'],
      statuscode: record['vos_couverture_Contact.statuscode'],
      statuscodename: record['vos_couverture_Contact.statuscode@OData.Community.Display.V1.FormattedValue'],
      vos_typedecouverture: record['vos_couverture_Contact.vos_typedecouverture'],
      vos_typedecouverturename: record['vos_couverture_Contact.vos_typedecouverture@OData.Community.Display.V1.FormattedValue'],
    };
  }

  private extractDocument(record: ContactDataValue): Document {
    return {
      vos_documentid: record['vos_document_ContactProprietaire_contact.vos_documentid'],
      vos_contactproprietaire: record['vos_document_ContactProprietaire_contact.vos_contactproprietaire'],
      vos_contactproprietairename: record['vos_document_ContactProprietaire_contact.vos_contactproprietaire@OData.Community.Display.V1.FormattedValue'],
      createdon: record['vos_document_ContactProprietaire_contact.createdon'],
      createdby: record['vos_document_ContactProprietaire_contact.createdby'],
      modifiedon: record['vos_document_ContactProprietaire_contact.modifiedon'],
      modifiedby: record['vos_document_ContactProprietaire_contact.modifiedby'],
      vos_demandeassociee: record['vos_document_ContactProprietaire_contact.vos_demandeassociee'],
      vos_demandeassocieename: record['vos_document_ContactProprietaire_contact.vos_demandeassociee@OData.Community.Display.V1.FormattedValue'],
      vos_fichier: record['vos_document_ContactProprietaire_contact.vos_fichier'],
      vos_fichier_name: record['vos_document_ContactProprietaire_contact.vos_fichier_name'],
      vos_lienfichierspo: record['vos_document_ContactProprietaire_contact.vos_lienfichierspo'],
      versionnumber: record['vos_document_ContactProprietaire_contact.versionnumber'],
      vos_nodoc: record['vos_document_ContactProprietaire_contact.vos_nodoc'],
      statuscode: record['vos_document_ContactProprietaire_contact.statuscode'],
      statuscodename: record['vos_document_ContactProprietaire_contact.statuscode@OData.Community.Display.V1.FormattedValue'],
      statecode: record['vos_document_ContactProprietaire_contact.statecode'],
      statecodename: record['vos_document_ContactProprietaire_contact.statecode@OData.Community.Display.V1.FormattedValue'],
      vos_typededocument: record['vos_document_ContactProprietaire_contact.vos_typededocument'],
      vos_typededocumentname: record['vos_document_ContactProprietaire_contact.vos_typededocument@OData.Community.Display.V1.FormattedValue'],
    };
  }
}

// Export singleton instance
export const contactService = new ContactService();
