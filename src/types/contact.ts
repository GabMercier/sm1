// TypeScript interfaces for Microsoft Dynamics Contact Data Response

export interface DynamicsMetadata {
  '@OData.Community.Display.V1.AttributeName': string;
  '@OData.Community.Display.V1.FormattedValue'?: string;
  '@Microsoft.Dynamics.CRM.lookuplogicalname'?: string;
}

export interface CustomerAddress {
  customeraddressid: string;
  composite?: string;
  postofficebox?: string;
  postalcode?: string;
  county?: string;
  freighttermscode?: number;
  primarycontactname?: string;
  createdon: string;
  createdby: string;
  modifiedon: string;
  modifiedby: string;
  stateorprovince?: string;
  latitude?: number;
  longitude?: number;
  shippingmethodcode?: number;
  name?: string;
  versionnumber: number;
  addressnumber: number;
  country?: string;
  line1?: string;
  line2?: string;
  line3?: string;
  addresstypecode?: number;
  objecttypecode?: string;
  fax?: string;
  telephone1?: string;
  telephone2?: string;
  telephone3?: string;
  city?: string;
  upszone?: string;
}

export interface MembreFamille {
  vos_membrefamilleid: string;
  vos_contact: string;
  vos_contactname?: string;
  createdon: string;
  createdby: string;
  modifiedon: string;
  modifiedby: string;
  vos_famille: string;
  vos_famillename?: string;
  vos_identifiantmembrefamille: string;
  statuscode: number;
  statuscodename?: string;
  vos_roledanslafamille: number;
  vos_roledanslafamillename?: string;
  statecode: number;
  statecodename?: string;
  vos_profilacces: number;
  vos_profilaccesname?: string;
  vos_representantfamilial?: boolean;
  vos_consentement?: number; // Consent level option set value
  versionnumber: number;

  // Detailed contact information from FamilyMemberContact.*
  firstname?: string;
  middlename?: string;
  lastname?: string;
  birthdate?: string;
  emailaddress1?: string;
  telephone1?: string;
  mobilephone?: string;
  gendercode?: number;
  vos_sexebiologique?: number;
  vos_nas?: string;
  vos_nationalite?: number;
  vos_doublenationalite?: number;
  vos_nomusage?: string;
  vos_nomnaissance?: string;
  vos_languecommunication?: number;
  preferredcontactmethodcode?: number;
  vos_arriveauquebec?: boolean;
  donotemail?: boolean;
  donotphone?: boolean;
  donotpostalmail?: boolean;

  // Address fields
  address1_line1?: string;
  address1_line2?: string;
  address1_line3?: string;
  address1_city?: string;
  address1_stateorprovince?: string;
  address1_postalcode?: string;
  address1_country?: string;
  address1_telephone1?: string;
  address1_composite?: string;
  address1_addresstypecode?: number;

  address2_line1?: string;
  address2_line2?: string;
  address2_line3?: string;
  address2_city?: string;
  address2_stateorprovince?: string;
  address2_postalcode?: string;
  address2_country?: string;
  address2_addresstypecode?: number;

  // Photo requirement flag (set by Dynamics when child approaches age 14)
  vos_prisedephotorequise?: boolean;
  // Email requirement flag (set when child approaches account age)
  vos_courrielrequis?: boolean;
}

export interface CarteRAMQ {
  vos_carteramqid: string;
  vos_contactproprietaire: string;
  vos_contactproprietairename?: string;
  createdon: string;
  createdby: string;
  modifiedon: string;
  modifiedby: string;
  vos_nocarte?: string;
  versionnumber: number;
  statuscode: number;
  statuscodename?: string;
  statecode: number;
  statecodename?: string;
}

export interface Couverture {
  vos_couvertureid: string;
  vos_carteramqassociee?: string;
  vos_carteramqassocieename?: string;
  vos_contact: string;
  vos_contactname?: string;
  createdon?: string;
  createdby?: string;
  modifiedon?: string;
  modifiedby?: string;
  vos_dateadmissibilite?: string;
  vos_entreevigueurcouverture_calc?: string;
  vos_demandeassociee?: string;
  vos_demandeassocieename?: string;
  owningbusinessunit?: string;
  owningbusinessunitname?: string;
  vos_delaidecarence?: string;
  overriddencreatedon?: string;
  vos_identifiantcouverture?: string;
  versionnumber?: number;
  statecode: number;
  statecodename?: string;
  statuscode: number;
  statuscodename?: string;
  vos_typedecouverture?: number;
  vos_typedecouverturename?: string;
}

export interface Incident {
  incidentid: string;
  title?: string;
  ticketnumber?: string;
  casetypecode?: number;
  casetypecodename?: string;
  statuscode: number;
  statuscodename?: string;
  statecode: number;
  statecodename?: string;
  createdon: string;
  createdby: string;
  modifiedon: string;
  modifiedby: string;
  customerid?: string;
  customeridname?: string;
  vos_contactresponsable?: string;
  vos_contactresponsablename?: string;
  vos_datearriveequebec?: string;
  vos_dateetablissementquebec?: string;
  vos_dernierpaysderesidence?: number;
  vos_dernierpaysderesidencename?: string;
  vos_statutactuel?: number;
  vos_statutactuelname?: string;
  vos_situationactuelle?: number;
  vos_situationactuellename?: string;
}

export interface Document {
  vos_documentid: string;
  vos_contactproprietaire: string;
  vos_contactproprietairename?: string;
  createdon?: string;
  createdby?: string;
  modifiedon?: string;
  modifiedby?: string;
  vos_demandeassociee?: string;
  vos_demandeassocieename?: string;
  vos_fichier?: string;
  vos_fichier_name?: string;
  vos_lienfichierspo?: string;
  versionnumber?: number;
  vos_nodoc?: string;
  statuscode?: number;
  statuscodename?: string;
  statecode?: number;
  statecodename?: string;
  vos_typededocument?: number;
  vos_typededocumentname?: string;
  vos_statutvaliditedocument?: number;
  vos_ai_matchscore?: number;
  vos_ai_explanation?: string;
}

export interface PortalComment {
  adx_portalcommentid: string;
  adx_name?: string;
  adx_description?: string;
  adx_date?: string;
  adx_direction?: number; // 1 = Incoming (from customer), 2 = Outgoing (from agent)
  adx_directionname?: string;
  createdon: string;
  createdby: string;
  modifiedon: string;
  modifiedby: string;
  regardingobjectid?: string; // Linked incident ID
  regardingobjectidname?: string;
  statuscode?: number;
  statuscodename?: string;
  statecode?: number;
  adx_attachmentfilename?: string; // Filename of attached file
  adx_hasattachment?: boolean; // Whether this comment has a file attachment
  statecodename?: string;
  annotations?: Note[]; // Related file attachments (annotations)
}

export interface Note {
  annotationid: string;
  subject?: string;
  notetext?: string;
  filename?: string;
  isdocument: boolean;
  filesize?: number;
  mimetype?: string;
  documentbody?: string; // Base64 encoded file content
  createdon: string;
  createdby: string;
  createdbyname?: string;
  modifiedon: string;
  modifiedby: string;
  modifiedbyname?: string;
  objectid?: string; // Linked entity ID (e.g., incident or portal comment)
  objecttypecode?: string; // Entity type (e.g., "incident", "adx_portalcomment")
}

export interface ExternalIdentity {
  adx_externalidentityid: string;
  adx_identityprovidername?: string;
  adx_username?: string;
  createdon?: string;
  modifiedon?: string;
}

export interface ContactDataValue {
  '@odata.etag': string;
  contactid: string;
  [key: string]: any; // For dynamic Dynamics attributes with prefixes
}

export interface ContactDataResponse {
  statusCode: number;
  headers: {
    [key: string]: string;
  };
  body: {
    '@odata.context': string;
    '@Microsoft.Dynamics.CRM.totalrecordcount': number;
    '@Microsoft.Dynamics.CRM.totalrecordcountlimitexceeded': boolean;
    '@Microsoft.Dynamics.CRM.globalmetadataversion': string;
    value: ContactDataValue[];
  };
}

// Parsed/Normalized Contact Data (for easier use in the app)
export interface NormalizedContactData {
  contactId: string;
  membreFamilleId?: string;  // User's own MembreFamille record ID (needed for consent updates)
  // Basic contact fields
  firstname?: string;
  middlename?: string;
  lastname?: string;
  vos_nomnaissance?: string;
  emailaddress1?: string;
  vos_nomusage?: string;
  vos_nas?: string;
  vos_sexebiologique?: number;
  gendercode?: number;
  vos_languecommunication?: number;
  vos_nationalite?: number;
  vos_doublenationalite?: number;
  vos_age?: number;
  birthdate?: string;
  telephone1?: string;
  mobilephone?: string;
  preferredcontactmethodcode?: number;
  donotemail?: number | boolean;  // Dynamics returns boolean on read, expects 0/1 on write
  donotphone?: number | boolean;  // Dynamics returns boolean on read, expects 0/1 on write
  donotpostalmail?: number | boolean;  // Dynamics returns boolean on read, expects 0/1 on write
  vos_prisedephotorequise?: boolean;  // True when a photo appointment is required
  vos_courrielrequis?: boolean;  // True when email is required (for children approaching account age)
  entityimage?: string;  // Base64-encoded profile photo from Dynamics
  // Consent and family access control
  hasFamily: boolean;  // Whether user is part of a family
  consentLevel?: 'full' | 'viewonly' | 'limited' | null;  // User's consent level for family representatives
  isRepresentant: boolean;  // Whether user has family representative role
  // Related entities
  addresses: CustomerAddress[];
  familyMembers: MembreFamille[];
  ramqCards: CarteRAMQ[];
  coverages: Couverture[];
  documents: Document[];
  incidents: Incident[];
  portalComments: PortalComment[];
  notes: Note[];
  externalIdentities: ExternalIdentity[];
}

// Helper type for API status
export interface ApiCallStatus {
  isLoading: boolean;
  isError: boolean;
  error?: Error;
  data?: NormalizedContactData;
}
