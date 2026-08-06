/**
 * Omnichannel Configuration
 * Provides environment-specific configuration for Microsoft Omnichannel Live Chat Widget
 */

import { logger } from '@/lib/logger';
import { AppEnvironment, detectAppEnvironment } from '@/config/environment';

export interface OmnichannelConfig {
  appId: string;
  orgId: string;
  orgUrl: string;
  environment: AppEnvironment;
}

/**
 * Get Omnichannel configuration for the current environment.
 * Returns null when no chat workstream is configured for the environment —
 * callers must skip loading the chat widget in that case.
 */
export function getOmnichannelConfig(): OmnichannelConfig | null {
  const environment = detectAppEnvironment();

  logger.debug(`Detected environment: ${environment}`);

  switch (environment) {
    case 'sm1-dev':
      return {
        appId: 'aa3b26c6-50cf-4fd4-949e-e882131d3f10',
        orgId: 'f8f97e0d-96c5-f011-89f5-6045bd5bd6f7',
        orgUrl: 'https://m-f8f97e0d-96c5-f011-89f5-6045bd5bd6f7.ca.omnichannelengagementhub.com',
        environment,
      };

    case 'sm1-qa':
      return {
        appId: 'f6b031a2-750c-42c0-9603-f998706925f0',
        orgId: '29d2152c-2ccb-f011-89f5-6045bd5bd6f5',
        orgUrl: 'https://m-29d2152c-2ccb-f011-89f5-6045bd5bd6f5.ca.omnichannelengagementhub.com',
        environment,
      };

    case 'sm4-dev':
      // [TEMPLATE] Fill in once a chat workstream is provisioned in sm4:
      // Dynamics 365 > Customer Service admin center > Workstreams > chat
      // widget code snippet (data-app-id, data-org-id, data-org-url), then
      // return { appId, orgId, orgUrl, environment } here.
      return null;

    default:
      // Unknown environment (e.g. production before configuration) — no chat.
      // [TEMPLATE] Add the production Omnichannel configuration here.
      return null;
  }
}
