// TypeScript interfaces for RAMQ Demande (Case/Incident) Creation

export interface FamilyMemberPayload {
  contactid?: string; // Contact ID (if updating existing contact)
  membrefamilleid?: string; // vos_membrefamilleid (if updating existing membre famille record)
  firstname: string;
  lastname: string;
  middlename?: string;
  vos_nomnaissance?: string;
  vos_nomusage?: string;
  birthdate: string;
  vos_sexebiologique: number;
  gendercode: number;
  vos_nas?: string;
  vos_nationalite: number;
  vos_doublenationalite?: number;
  emailaddress1?: string;
  vos_roledanslafamille: number; // Family role (Rôle dans la famille)
  vos_representantfamiliale?: boolean; // Family representative (Représentant familiale) - true or false

  // Address 1 fields (principal address)
  address1_line1?: string;
  address1_line2?: string;
  address1_city?: string;
  address1_stateorprovince?: string;
  address1_postalcode?: string;
  address1_country?: string;

  // Address 2 fields (secondary address)
  address2_line1?: string;
  address2_line2?: string;
  address2_city?: string;
  address2_stateorprovince?: string;
  address2_postalcode?: string;
  address2_country?: string;

  // Phone fields
  telephone1?: string;
  mobilephone?: string;

  // Demande-related fields (for creating individual demandes for each family member)
  vos_datearriveequebec?: string; // Date d'arrivée au Québec
  vos_dateetablissementquebec?: string; // Date d'établissement au Québec
  vos_dernierpaysderesidence?: number; // Dernier pays de résidence (Country code)
  vos_statutactuel?: number; // Statut actuel (Current status/Situation)
  vos_situationactuelle?: number; // Situation actuelle (Current situation/Statut preinscription)
}

export interface DemandeCreationPayload {
  contactId: string;
  statuscode: number; // 1 = Active, 2 = Brouillon (Draft)
  casetypecode: number; // 3 = RAMQ Application
  vos_datearriveequebec?: string;
  vos_dateetablissementquebec?: string;
  vos_dernierpaysderesidence?: number; // Country code
  vos_statutactuel?: number; // Current status (Situation)
  vos_situationactuelle?: number; // Current situation (Statut preinscription)
}

export interface DemandeCreationResponse {
  statusCode: number;
  headers: {
    [key: string]: string;
  };
  body: {
    incidentid?: string;
    [key: string]: any;
  };
}

// Step 1 form data structure for localStorage
export interface Step1FormData {
  // From PersonalInformation or other Step 1 components
  datearriveequebec?: string;
  dateetablissementquebec?: string;
  dernierpaysderesidence?: string; // Country ISO code (FR, US, etc.)
  statutactuel?: 'CITOYEN_CANADIEN' | 'INDIEN_RECONNU' | 'REFUGIE' | 'DEMANDEUR_ASILE' | 'DEMANDEUR_RESIDENCE_PERMANENTE';
  situationactuelle?: 'INSTALLATION_PERMANENTE' | 'TRAVAIL_AGRICOLE' | 'SEJOUR_TEMPORAIRE' | 'ACCOMPAGNANT_RESIDENT';
}

// Family member contact mapping returned from createFamille Flow
export interface FamilyMemberContactMapping {
  contactId: string;
  memberId: string;
  firstname: string;
  birthdate: string;
  demandeId: string; // Demande ID created for this family member
}
