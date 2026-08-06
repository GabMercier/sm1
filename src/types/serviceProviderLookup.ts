// API search types - what gets sent to the Power Automate flow
export type SearchType = 'email' | 'nam';

// UI search types - the different input methods on the page
// These map to SearchType when calling the API:
//   email → email
//   cardNumber, qrCode, cardScan → nam
export type UISearchType = 'email' | 'cardNumber' | 'qrCode' | 'cardScan';

export interface ServiceProviderSearchRequest {
  searchType: SearchType;
  searchValue: string;
}

// Coverage summary for family members
export interface PublicCoverageSummary {
  coverageId: string;
  coverageType: string;
  startDate?: string;
  status?: string;
}

// Public contact summary - limited data for privacy
export interface PublicContactSummary {
  contactId: string;
  firstName: string;
  lastName: string;
  birthdate?: string;
  cardNumber?: string;
  hasCoverage: boolean;
  coverageType?: string; // Legacy single coverage type
  coverageStartDate?: string;
  coverageEndDate?: string | null;
  entityImage?: string; // Base64 profile picture
  coverages?: PublicCoverageSummary[]; // All coverages for this contact
}

// Family member summary
export interface PublicFamilyMemberSummary {
  firstName: string;
  lastName: string;
  birthdate?: string;
  relationship: string;
  cardNumber?: string;
  hasCoverage: boolean;
  coverages?: PublicCoverageSummary[];
}

// API response wrapper
export interface ServiceProviderLookupResponse {
  success: boolean;
  errorCode?: 'NOT_FOUND' | 'RATE_LIMITED' | 'INVALID_INPUT' | 'ERROR';
  errorMessage?: string;
  contact?: PublicContactSummary;
  familyMembers?: PublicFamilyMemberSummary[];
  searchTimestamp: string;
}

// Demo tenant for simulating hospital/clinic context
export interface DemoTenant {
  id: string;
  name: {
    fr: string;
    en: string;
  };
  type: 'hospital' | 'clinic';
  logo?: string;
}

// Demo tenants for POC
export const DEMO_TENANTS: Record<string, DemoTenant> = {
  maisonneuve: {
    id: 'maisonneuve',
    name: {
      fr: 'Hopital Maisonneuve-Rosemont',
      en: 'Maisonneuve-Rosemont Hospital'
    },
    type: 'hospital'
  },
  cliniquemedic: {
    id: 'cliniquemedic',
    name: {
      fr: 'Clinique Medicale du Quartier',
      en: 'Neighborhood Medical Clinic'
    },
    type: 'clinic'
  }
};
