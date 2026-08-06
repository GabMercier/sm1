/**
 * Annotation Service
 * Handles downloading of annotation (note) files from Dynamics
 */

import type { Note } from '@/types/contact';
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

/**
 * Downloads an annotation file
 * If the annotation already has documentbody, uses that
 * Otherwise, fetches from Dynamics OData API
 */
export async function downloadAnnotation(annotation: Note): Promise<void> {
  try {
    logger.debug(`Downloading annotation ${annotation.annotationid}: ${annotation.filename}`);

    let documentBody = annotation.documentbody;

    // If we don't have the document body, fetch it from Dynamics
    if (!documentBody) {
      logger.debug('Fetching annotation from Dynamics API...');

      const token = await getToken();
      const apiUrl = `/_api/annotations(${annotation.annotationid})?$select=documentbody,filename,mimetype`;

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          '__RequestVerificationToken': token,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch annotation: ${response.statusText}`);
      }

      const data = await response.json();
      documentBody = data.documentbody;

      if (!documentBody) {
        throw new Error('No document body found in annotation');
      }
    }

    // Convert base64 to blob and trigger download
    const byteCharacters = atob(documentBody);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: annotation.mimetype || 'application/octet-stream' });

    // Create download link and trigger
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = annotation.filename || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);

    logger.debug('Download complete');
  } catch (error) {
    logger.error('Error downloading annotation:', error);
    throw error;
  }
}
