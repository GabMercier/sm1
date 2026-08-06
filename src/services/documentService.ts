/**
 * Document Upload Service
 * Handles uploading documents for family members to Power Automate flow
 *
 * IMPORTANT: When adding new flow calls, read FLOW_TRIGGER_INSTRUCTIONS.md first!
 * Key rule: Use TITLES from flow schema, NOT property names.
 * Example: Use "ContactID" (title), not "text" (property name)
 */

import { UploadedDocument } from "@/components/PersonDocumentUpload";
import { logger } from "@/lib/logger";
import { getDynamicsBaseUrl as getEnvironmentDynamicsBaseUrl } from "@/config/environment";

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
 * Map document type code to label
 */
const mapDocumentType = (typeCode: number | undefined, language: 'fr' | 'en'): string | undefined => {
  if (!typeCode) return undefined;

  const typeMap: Record<number, { fr: string; en: string }> = {
    951780000: { fr: 'Certificat de sélection du Québec (CSQ)', en: 'Quebec Selection Certificate (CSQ)' },
    951780001: { fr: "Point d'entrée (PDE)", en: 'Point of Entry (POE)' },
    951780002: { fr: 'Passeport', en: 'Passport' },
    951780003: { fr: 'Certificat de naissance', en: 'Birth Certificate' },
    951780004: { fr: 'Autre', en: 'Other' },
  };

  return typeMap[typeCode]?.[language];
};

/**
 * Map validity status code to label and status
 */
const mapValidityStatus = (validityCode: number | undefined): {
  label: string;
  status: 'confirmed' | 'pending' | 'invalid' | 'na';
} => {
  const validityMap: Record<number, { label: string; status: 'confirmed' | 'pending' | 'invalid' | 'na' }> = {
    951780000: { label: 'confirmé', status: 'confirmed' },
    951780001: { label: 'à valider', status: 'pending' },
    951780002: { label: 'non valide', status: 'invalid' },
    951780003: { label: 'N/A', status: 'na' },
  };

  return validityMap[validityCode ?? 951780001] ?? { label: 'en attente', status: 'pending' };
};

interface DocumentUploadRequest {
  uploadBatchId: string;
  demandeId: string;
  contactId: string;
  memberIndex: number;
  totalMembers: number;
  isApplicant: boolean;
  memberId: string;
  memberInfo: {
    firstName: string;
    lastName: string;
    dateOfBirth?: string;
    email?: string;
  };
  documents: {
    fileName: string;
    contentType: string;
    content: string; // base64
    size: number;
  }[];
}

interface DocumentUploadResponse {
  success: boolean;
  uploadBatchId: string;
  memberId: string;
  memberName: string;
  memberIndex: number;
  totalMembers: number;
  documentsProcessed: number;
  successfulUploads: number;
  failedUploads: number;
  uploadedDocuments: {
    fileName: string;
    documentId: string;
    documentType?: number | string; // Numeric code from Dataverse (can be string)
    validityStatus?: number | string; // Numeric code from Dataverse (can be string)
    analyseComplete: boolean | string; // Flow returns "True" as string (French spelling!)
    AI?: string; // AI explanation for N/A status
    status: string;
  }[];
  failedDocuments: {
    fileName: string;
    error: string;
    status: string;
  }[];
  timestamp: string;
}

/**
 * Convert File to base64 string
 */
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Remove the data:image/png;base64, prefix
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};

/**
 * Upload documents for a single family member
 */
export const uploadMemberDocuments = async (
  files: File[],
  memberInfo: {
    memberId: string;
    firstName: string;
    lastName: string;
    dateOfBirth?: Date;
    email?: string;
    isApplicant: boolean;
  },
  batchInfo: {
    uploadBatchId: string;
    demandeId: string;
    contactId: string;
    memberIndex: number;
    totalMembers: number;
  },
  language: 'fr' | 'en' = 'fr'
): Promise<UploadedDocument[]> => {

  // Convert files to base64
  const documentsData = await Promise.all(
    files.map(async (file) => ({
      fileName: file.name,
      contentType: file.type,
      content: await fileToBase64(file),
      size: file.size,
    }))
  );

  const requestBody: DocumentUploadRequest = {
    uploadBatchId: batchInfo.uploadBatchId,
    demandeId: batchInfo.demandeId,
    contactId: batchInfo.contactId,
    memberIndex: batchInfo.memberIndex,
    totalMembers: batchInfo.totalMembers,
    isApplicant: memberInfo.isApplicant,
    memberId: memberInfo.memberId,
    memberInfo: {
      firstName: memberInfo.firstName,
      lastName: memberInfo.lastName,
      dateOfBirth: memberInfo.dateOfBirth?.toISOString(),
      email: memberInfo.email,
    },
    documents: documentsData,
  };

  // Call Power Pages flow - DEV environment
  // Flow name: Web - Create document

  // Get anti-forgery token using Microsoft official pattern
  const token = await getToken();

  // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
  const formData = new URLSearchParams();
  formData.append('__RequestVerificationToken', token);
  formData.append('eventData', JSON.stringify({
    UserID: batchInfo.contactId,
    Documents: JSON.stringify(requestBody),
  }));

  const response = await fetch('/_api/cloudflow/v1.0/trigger/4785938d-fdd4-f011-8543-7ced8ddfd253', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formData.toString()
  });

  if (!response.ok) {
    const errorText = await response.text();
    logger.error('Document upload flow request failed:', { status: response.status, statusText: response.statusText, body: errorText });
    throw new Error(`Upload failed: ${response.status} - ${response.statusText}`);
  }

  const responseData = await response.json();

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
      // Silent fallback to original response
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
      // Silent fallback to original response
    }
  }

  const result: DocumentUploadResponse = parsedResponse;

  // Convert flow response to UploadedDocument format
  const uploadedDocuments: UploadedDocument[] = result.uploadedDocuments.map((doc) => {
    // Convert string codes to numbers if needed
    const documentTypeCode = typeof doc.documentType === 'string' ? parseInt(doc.documentType) : doc.documentType;
    const validityStatusCode = typeof doc.validityStatus === 'string' ? parseInt(doc.validityStatus) : doc.validityStatus;

    const validityInfo = mapValidityStatus(validityStatusCode);

    return {
      id: doc.documentId,
      fileName: doc.fileName,
      uploadDate: new Date(),
      documentId: doc.documentId,
      documentType: mapDocumentType(documentTypeCode, language),
      documentTypeCode: documentTypeCode,
      validityStatus: validityInfo.label,
      validityStatusCode: validityInfo.status,
      analysisComplete: doc.analyseComplete === true || doc.analyseComplete === 'True' || doc.analyseComplete === 'true',
      aiExplanation: doc.AI,
      uploadStatus: 'success' as const,
    };
  });

  // Add failed documents
  const failedDocuments: UploadedDocument[] = result.failedDocuments.map((doc) => ({
    id: `failed-${Date.now()}-${Math.random()}`,
    fileName: doc.fileName,
    uploadDate: new Date(),
    uploadStatus: 'error',
    errorMessage: doc.error,
  }));

  return [...uploadedDocuments, ...failedDocuments];
};

/**
 * Generate a unique upload batch ID
 */
export const generateUploadBatchId = (): string => {
  return `batch-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
};

/**
 * Get the Dynamics base URL based on the current environment
 */
export const getDynamicsBaseUrl = (): string => {
  return getEnvironmentDynamicsBaseUrl();
};

/**
 * Get the document view URL for a given document ID
 * @param documentId - The vos_documentid GUID
 * @returns Full URL to view/download the document
 */
export const getDocumentViewUrl = (documentId: string): string => {
  const baseUrl = getDynamicsBaseUrl();
  return `${baseUrl}/api/data/v9.0/vos_documents(${documentId})/vos_fichier/$value`;
};

/**
 * Delete a document from Dynamics
 * @param documentId - The vos_documentid GUID to delete
 * @returns Promise resolving when deletion is complete
 */
export const deleteDocument = async (documentId: string): Promise<void> => {
  const deleteFlowUrl = '/_api/cloudflow/v1.0/trigger/3906bf1a-cfd9-f011-8406-7ced8ddfd253';

  try {
    // Get anti-forgery token using Microsoft official pattern
    const token = await getToken();

    // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
    const formData = new URLSearchParams();
    formData.append('__RequestVerificationToken', token);
    formData.append('eventData', JSON.stringify({
      documentId: documentId
    }));

    const response = await fetch(deleteFlowUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString()
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error('Failed to delete document:', { documentId, status: response.status, statusText: response.statusText, body: errorText });
      throw new Error(`Failed to delete document: ${response.status} - ${response.statusText}`);
    }

    const responseData = await response.json();
    logger.debug('Document deleted successfully:', documentId);
    logger.debug('Response:', responseData);
  } catch (error) {
    logger.error('Failed to delete document:', { documentId, error });
    throw error;
  }
};

/**
 * Response type for uploading document directly to contact
 */
export interface ContactDocumentUploadResponse {
  success: boolean;
  documentId?: string;
  fileName?: string;
  message?: string;
  error?: string;
}

/**
 * Upload a document directly to a contact (not tied to a demande/case)
 * Uses the dedicated flow for profile document uploads
 *
 * @param file - The file to upload
 * @param contactId - The contact ID to associate the document with
 * @param documentTypeCode - The document type code (951780000-951780004)
 * @param memberInfo - Information about the family member
 * @param language - Current language for error messages
 * @returns Promise with upload result
 */
export const uploadDocumentToContact = async (
  file: File,
  contactId: string,
  documentTypeCode: number,
  memberInfo: {
    firstName: string;
    lastName: string;
    dateOfBirth?: string;
    email?: string;
  },
  language: 'fr' | 'en' = 'fr'
): Promise<ContactDocumentUploadResponse> => {
  try {
    // Get anti-forgery token
    const token = await getToken();

    // Convert file to base64
    const base64Content = await fileToBase64(file);

    // Flow uses TITLES not property names (like delete flow uses "documentId" not "text")
    // Titles: ContactID, FileType, File
    const formData = new URLSearchParams();
    formData.append('__RequestVerificationToken', token);
    formData.append('eventData', JSON.stringify({
      ContactID: contactId,
      FileType: documentTypeCode,
      File: {
        name: file.name,
        contentBytes: base64Content
      }
    }));

    // Call the dedicated profile document upload flow
    const response = await fetch('/_api/cloudflow/v1.0/trigger/a2f1e816-1001-f111-8407-000d3ae9a534', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString()
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error('Document upload to contact failed:', { status: response.status, statusText: response.statusText, body: errorText });
      throw new Error(`Upload failed: ${response.status} - ${response.statusText}`);
    }

    const data = await response.json();

    // Parse response (may be double-wrapped by Power Pages)
    let parsedResponse = data;
    if (data && typeof data === 'object' && 'response' in data) {
      try {
        parsedResponse = JSON.parse(data.response);
        // Check if it's still nested
        if (parsedResponse && typeof parsedResponse === 'object' && 'response' in parsedResponse) {
          parsedResponse = JSON.parse(parsedResponse.response);
        }
      } catch {
        // Keep original if parsing fails
      }
    }

    return {
      success: parsedResponse.success || parsedResponse.Success || false,
      documentId: parsedResponse.documentId || parsedResponse.DocumentId,
      fileName: file.name,
      message: parsedResponse.message || parsedResponse.Message,
      error: parsedResponse.error || parsedResponse.Error
    };

  } catch (error) {
    logger.error('Error uploading document to contact:', error);
    return {
      success: false,
      fileName: file.name,
      error: error instanceof Error ? error.message : (language === 'fr' ? 'Erreur inconnue' : 'Unknown error')
    };
  }
};
