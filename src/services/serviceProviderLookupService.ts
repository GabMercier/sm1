import type {
  ServiceProviderSearchRequest,
  ServiceProviderLookupResponse,
} from '../types/serviceProviderLookup';
import { logger } from '@/lib/logger';

// Power Automate Flow URL for public lookup
// Flow: Web - Get requête externe
const PUBLIC_LOOKUP_FLOW_URL = '/_api/cloudflow/v1.0/trigger/9936ee14-1506-f111-8407-7ced8ddfd253';

// Set to true to use mock data for testing, false for real flow
const USE_MOCK_DATA = false;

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

// Mock data for demo purposes
const MOCK_RESPONSES: Record<string, ServiceProviderLookupResponse> = {
  // Mock response for email search
  'john.doe@email.com': {
    success: true,
    contact: {
      contactId: 'mock-contact-001',
      firstName: 'John',
      lastName: 'Doe',
      birthdate: '1985-03-15',
      cardNumber: 'DOEJ85031512',
      hasCoverage: true,
      coverageType: 'Assurance maladie',
      coverageStartDate: '2020-01-01',
      coverageEndDate: null,
    },
    familyMembers: [
      {
        firstName: 'Jane',
        lastName: 'Doe',
        birthdate: '2015-06-20',
        relationship: 'Enfant',
        hasCoverage: true,
        coverageType: 'Assurance maladie',
      },
      {
        firstName: 'Jack',
        lastName: 'Doe',
        birthdate: '2018-09-10',
        relationship: 'Enfant',
        hasCoverage: true,
        coverageType: 'Assurance maladie',
      },
    ],
    searchTimestamp: new Date().toISOString(),
  },
  // Mock response for card number search
  'DOEJ85031512': {
    success: true,
    contact: {
      contactId: 'mock-contact-001',
      firstName: 'John',
      lastName: 'Doe',
      birthdate: '1985-03-15',
      cardNumber: 'DOEJ85031512',
      hasCoverage: true,
      coverageType: 'Assurance maladie',
      coverageStartDate: '2020-01-01',
      coverageEndDate: null,
    },
    familyMembers: [
      {
        firstName: 'Jane',
        lastName: 'Doe',
        birthdate: '2015-06-20',
        relationship: 'Enfant',
        hasCoverage: true,
        coverageType: 'Assurance maladie',
      },
      {
        firstName: 'Jack',
        lastName: 'Doe',
        birthdate: '2018-09-10',
        relationship: 'Enfant',
        hasCoverage: true,
        coverageType: 'Assurance maladie',
      },
    ],
    searchTimestamp: new Date().toISOString(),
  },
  // Another mock user
  'marie.tremblay@gmail.com': {
    success: true,
    contact: {
      contactId: 'mock-contact-002',
      firstName: 'Marie',
      lastName: 'Tremblay',
      birthdate: '1990-11-22',
      cardNumber: 'TREM90112215',
      hasCoverage: true,
      coverageType: 'Assurance maladie',
      coverageStartDate: '2019-05-15',
      coverageEndDate: null,
    },
    familyMembers: [],
    searchTimestamp: new Date().toISOString(),
  },
  'TREM90112215': {
    success: true,
    contact: {
      contactId: 'mock-contact-002',
      firstName: 'Marie',
      lastName: 'Tremblay',
      birthdate: '1990-11-22',
      cardNumber: 'TREM90112215',
      hasCoverage: true,
      coverageType: 'Assurance maladie',
      coverageStartDate: '2019-05-15',
      coverageEndDate: null,
    },
    familyMembers: [],
    searchTimestamp: new Date().toISOString(),
  },
};

class ServiceProviderLookupService {
  /**
   * Search for a contact by email or card number (public, no auth required)
   */
  async lookup(request: ServiceProviderSearchRequest): Promise<ServiceProviderLookupResponse> {
    // Input validation
    if (!this.validateInput(request)) {
      return {
        success: false,
        errorCode: 'INVALID_INPUT',
        errorMessage: 'Invalid search criteria',
        searchTimestamp: new Date().toISOString(),
      };
    }

    // Use mock data for development
    if (USE_MOCK_DATA) {
      return this.getMockResponse(request);
    }

    try {
      // Get anti-forgery token from Power Pages shell
      const token = await getToken();

      // Power Pages requires form-encoded data with eventData wrapper
      const eventData = {
        searchType: request.searchType,
        searchValue: request.searchValue,
      };

      // Debug logging
      logger.debug('Service Provider Lookup - sending eventData:', eventData);

      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify(eventData));

      const response = await fetch(PUBLIC_LOOKUP_FLOW_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString(),
      });

      if (!response.ok) {
        if (response.status === 429) {
          return {
            success: false,
            errorCode: 'RATE_LIMITED',
            errorMessage: 'Too many requests. Please try again later.',
            searchTimestamp: new Date().toISOString(),
          };
        }
        const errorText = await response.text();
        logger.error('Flow request failed:', { status: response.status, body: errorText });
        throw new Error(`Lookup failed: ${response.status}`);
      }

      const data = await response.json();
      return this.parseResponse(data);
    } catch (error) {
      logger.error('Lookup error:', error);
      return {
        success: false,
        errorCode: 'ERROR',
        errorMessage: 'An error occurred during lookup',
        searchTimestamp: new Date().toISOString(),
      };
    }
  }

  private validateInput(request: ServiceProviderSearchRequest): boolean {
    if (!request.searchValue || request.searchValue.trim() === '') {
      return false;
    }

    if (request.searchType === 'email') {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(request.searchValue);
    }

    if (request.searchType === 'nam') {
      // NAM format: 4 letters + 8 digits (e.g., DOEJ85031512)
      return /^[A-Z]{4}\d{8}$/i.test(request.searchValue);
    }

    return false;
  }

  private getMockResponse(request: ServiceProviderSearchRequest): Promise<ServiceProviderLookupResponse> {
    return new Promise((resolve) => {
      // Simulate network delay
      setTimeout(() => {
        const searchKey = request.searchValue.toLowerCase();
        const uppercaseKey = request.searchValue.toUpperCase();

        // Check both lowercase (for email) and uppercase (for card number)
        const mockData = MOCK_RESPONSES[searchKey] || MOCK_RESPONSES[uppercaseKey];

        if (mockData) {
          resolve({
            ...mockData,
            searchTimestamp: new Date().toISOString(),
          });
        } else {
          resolve({
            success: false,
            errorCode: 'NOT_FOUND',
            errorMessage: 'No results found for this search.',
            searchTimestamp: new Date().toISOString(),
          });
        }
      }, 800); // 800ms delay to simulate network
    });
  }

  private parseResponse(data: any): ServiceProviderLookupResponse {
    // Parse the flow response
    // Flow returns: success (string "true"/"false"), contact (JSON string), familymembers (JSON string)
    // Power Pages only supports primitive return types, so objects are JSON stringified
    logger.debug('Parsing flow response:', data);

    try {
      // Check if search was successful - handle both string "true" and boolean true
      const isSuccess = data.success === true || data.success === 'true';

      if (!isSuccess) {
        return {
          success: false,
          errorCode: data.errorcode || 'NOT_FOUND',
          errorMessage: data.errormessage || 'No results found for this search.',
          searchTimestamp: data.searchtimestamp || new Date().toISOString(),
        };
      }

      // Parse the JSON strings from the flow (contact and familymembers are JSON strings)
      const contactStr = data.contact;
      const familyMembersStr = data.familymembers;

      const contact = contactStr ? JSON.parse(contactStr) : null;
      const familyMembers = familyMembersStr ? JSON.parse(familyMembersStr) : [];

      logger.debug('Parsed contact:', contact);
      logger.debug('Parsed family members:', familyMembers);

      // Contact data from flow is already in camelCase format
      return {
        success: true,
        contact: contact ? {
          contactId: contact.contactId,
          firstName: contact.firstName,
          lastName: contact.lastName,
          birthdate: contact.birthdate,
          cardNumber: contact.cardNumber,
          hasCoverage: contact.hasCoverage ?? true,
          coverageType: contact.coverageType,
          coverageStartDate: contact.coverageStartDate,
          coverageEndDate: contact.coverageEndDate || null,
          entityImage: contact.entityImage || undefined,
          coverages: contact.coverages || [],
        } : undefined,
        familyMembers: familyMembers?.map((m: any) => ({
          firstName: m.firstName,
          lastName: m.lastName,
          birthdate: m.birthdate,
          relationship: m.relationship,
          cardNumber: m.cardNumber,
          hasCoverage: m.hasCoverage ?? true,
          coverages: m.coverages || [],
        })),
        searchTimestamp: data.searchtimestamp || new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Error parsing response:', error);
      logger.error('Raw contact data:', data.contact);
      logger.error('Raw familymembers data:', data.familymembers);
      return {
        success: false,
        errorCode: 'ERROR',
        errorMessage: error instanceof Error ? error.message : 'Error parsing response',
        searchTimestamp: new Date().toISOString(),
      };
    }
  }
}

export const serviceProviderLookupService = new ServiceProviderLookupService();
