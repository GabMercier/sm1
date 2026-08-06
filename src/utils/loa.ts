import type { ExternalIdentity } from '../types/contact';

/**
 * Level of Assurance (LOA) levels for authentication
 */
export enum LOALevel {
  LOA1 = 'LOA1', // Guest account (no external authentication)
  LOA2 = 'LOA2', // Basic authentication (has external identity)
  LOA3 = 'LOA3', // Enhanced authentication (future)
  LOA4 = 'LOA4', // Highest authentication (future)
}

/**
 * Determine the LOA level for a contact based on their external identities
 *
 * @param externalIdentities - Array of external identities for the contact
 * @returns LOALevel enum value
 */
export function determineLOALevel(externalIdentities: ExternalIdentity[]): LOALevel {
  // If there are no external identities, it's LOA1 (guest account)
  if (!externalIdentities || externalIdentities.length === 0) {
    return LOALevel.LOA1;
  }

  // If there is at least one external identity, it's LOA2
  // In the future, we can add more sophisticated logic here to determine LOA3/LOA4
  // based on the identity provider or other factors
  return LOALevel.LOA2;
}

/**
 * Get display text and tooltip for a given LOA level
 *
 * @param level - LOA level
 * @param language - Language code ('fr' or 'en')
 * @returns Object with badge text and tooltip text
 */
export function getLOADisplay(level: LOALevel, language: 'fr' | 'en') {
  const displays = {
    LOA1: {
      fr: {
        badge: "Statut d'identité : Compte invité",
        tooltip: "Compte invité : Vous avez créé un compte pour débuter votre demande de couverture RAMQ. Ce niveau d'accès temporaire vous permet de soumettre votre demande et vos documents. Pour accéder à tous les services en ligne du gouvernement, vous devrez confirmer votre identité en personne une fois arrivé sur le territoire du Québec.",
      },
      en: {
        badge: "Identity Status: Guest Account",
        tooltip: "Guest Account: You have created an account to start your RAMQ coverage application. This temporary access level allows you to submit your application and documents. To access all government online services, you will need to verify your identity in person once you arrive in Quebec.",
      },
    },
    LOA2: {
      fr: {
        badge: "Statut d'identité : Sécurité forte",
        tooltip: "Sécurité forte : Votre identité a été confirmée en personne via le Service d'authentification gouvernementale (SAG). Ce niveau de sécurité vous permet d'accéder à l'ensemble des services en ligne du gouvernement du Québec. Cette vérification est débloquée une fois que vous êtes arrivé sur le territoire du Québec et avez complété la validation officielle d'identité en personne.",
      },
      en: {
        badge: "Identity Status: Strong Security",
        tooltip: "Strong Security: Your identity has been confirmed in person through the Government Authentication Service (SAG). This security level gives you access to all Quebec government online services. This verification is unlocked once you have arrived in Quebec and completed the official in-person identity validation.",
      },
    },
    LOA3: {
      fr: {
        badge: "Statut d'identité : Compte vérifié (LOA3)",
        tooltip: "LOA3 (Level of Assurance 3) signifie que votre identité a été vérifiée avec un niveau de confiance élevé. Vous avez accès aux services avancés.",
      },
      en: {
        badge: "Identity Status: Verified Account (LOA3)",
        tooltip: "LOA3 (Level of Assurance 3) means your identity has been verified with a high level of confidence. You have access to advanced services.",
      },
    },
    LOA4: {
      fr: {
        badge: "Statut d'identité : Compte hautement sécurisé (LOA4)",
        tooltip: "LOA4 (Level of Assurance 4) signifie que votre identité a été vérifiée avec le plus haut niveau de confiance. Vous avez accès à tous les services.",
      },
      en: {
        badge: "Identity Status: Highly Secure Account (LOA4)",
        tooltip: "LOA4 (Level of Assurance 4) means your identity has been verified with the highest level of confidence. You have access to all services.",
      },
    },
  };

  return displays[level][language];
}
