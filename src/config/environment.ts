/**
 * Central environment detection for the RAMQ SPA.
 *
 * The same build is deployed to several Power Pages portals; each portal
 * hostname maps to one deployment environment. All environment-specific
 * base URLs (portal, Dataverse org) live here — services keep their own
 * flow-trigger tables keyed by AppEnvironment.
 */

export type AppEnvironment = 'sm1-dev' | 'sm1-qa' | 'sm4-dev' | 'unknown';

export function detectAppEnvironment(
  hostname: string = window.location.hostname.toLowerCase()
): AppEnvironment {
  if (hostname.includes('ramq-qa-prototype.powerappsportals.com')) {
    return 'sm1-qa';
  }
  if (hostname.includes('ramq--prototype.powerappsportals.com')) {
    return 'sm1-dev';
  }
  if (hostname.includes('ramq-prototype-sm4-dev.powerappsportals.com')) {
    return 'sm4-dev';
  }
  // Local development targets the sm1 dev environment
  if (hostname.includes('localhost') || hostname.includes('127.0.0.1')) {
    return 'sm1-dev';
  }
  return 'unknown';
}

const PORTAL_BASE_URLS: Record<Exclude<AppEnvironment, 'unknown'>, string> = {
  'sm1-dev': 'https://ramq--prototype.powerappsportals.com',
  'sm1-qa': 'https://ramq-qa-prototype.powerappsportals.com',
  'sm4-dev': 'https://ramq-prototype-sm4-dev.powerappsportals.com',
};

const DYNAMICS_BASE_URLS: Record<Exclude<AppEnvironment, 'unknown'>, string> = {
  'sm1-dev': 'https://ramq-sm1.crm3.dynamics.com',
  'sm1-qa': 'https://ramq-sm1-qa.crm3.dynamics.com',
  'sm4-dev': 'https://sm4.crm3.dynamics.com',
};

/**
 * Power Pages portal base URL for the current (or given) environment.
 * Unknown hostnames fall back to the production portal URL.
 */
export function getPortalBaseUrl(environment: AppEnvironment = detectAppEnvironment()): string {
  if (environment === 'unknown') {
    // [TEMPLATE] Replace with your production Power Pages portal URL
    return 'https://ramq.powerappsportals.com';
  }
  return PORTAL_BASE_URLS[environment];
}

/**
 * Dataverse org base URL for the current (or given) environment.
 * Unknown hostnames fall back to the sm1 dev org.
 */
export function getDynamicsBaseUrl(environment: AppEnvironment = detectAppEnvironment()): string {
  if (environment === 'unknown') {
    return DYNAMICS_BASE_URLS['sm1-dev'];
  }
  return DYNAMICS_BASE_URLS[environment];
}
