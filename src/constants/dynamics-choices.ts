/**
 * Dynamics CRM Choice Field Values
 * These numeric values map to choice fields in Dynamics
 */

// vos_dernierpaysderesidence - Last Country of Residence
export const COUNTRY_CODES = {
  'FR': 951780000,  // France
  'US': 951780001,  // États-Unis
  'CN': 951780002,  // Chine
  'IN': 951780003,  // Inde
  'MX': 951780004,  // Mexique
  'BR': 951780005,  // Brésil
  'GB': 951780006,  // Royaume-Uni
  'DE': 951780007,  // Allemagne
  'IT': 951780008,  // Italie
  'ES': 951780009,  // Espagne
  'MA': 951780010,  // Maroc
  'DZ': 951780011,  // Algérie
  'TN': 951780012,  // Tunisie
  'SN': 951780013,  // Sénégal
  'CI': 951780014,  // Côte d'Ivoire
  'HT': 951780015,  // Haiti
} as const;

// vos_statutactuel - Current Status (Statut actuel)
export const STATUT_ACTUEL = {
  CITOYEN_CANADIEN: 951780000,                      // Citoyen canadien ou résident permanent
  INDIEN_RECONNU: 951780001,                        // Indien reconnu, né à l'extérieur du Canada
  REFUGIE: 951780002,                               // Ressortissant étranger - Réfugié
  DEMANDEUR_ASILE: 951780003,                       // Ressortissant étranger - Demandeur du statut de réfugié
  DEMANDEUR_RESIDENCE_PERMANENTE: 951780004,        // Ressortissant étranger - Demandeur de résidence permanente détenant une lettre d'approbation de principe d'IRCC
} as const;

// vos_situationactuelle - Current Situation (Situation actuelle)
export const SITUATION_ACTUELLE = {
  INSTALLATION_PERMANENTE: 951780000,      // Installation permanente au Québec
  TRAVAIL_AGRICOLE: 951780001,             // Travail dans le secteur agricole
  SEJOUR_TEMPORAIRE: 951780002,            // Séjour temporaire au Québec
  ACCOMPAGNANT_RESIDENT: 951780003,        // Accompagnant d'un résident temporaire
} as const;

// statuscode - Case Status Code
export const CASE_STATUS = {
  OUVERTURE_NOUVEAU_DOSSIER: 1,        // Ouverture d'un nouveau dossier (Draft/Opening new file)
  EN_TRAITEMENT: 2,                     // En traitement (In processing)
  EN_ATTENTE_INFO_COMPLEMENTAIRE: 3,   // En attente d'information complémentaire (Waiting for additional info)
  RECHERCHE_EN_COURS: 4,               // Recherche en cours (Search in progress)
  AUTORISE: 5,                          // Autorisé (Authorized)
  INFORMATIONS_FOURNIES: 1000,         // Informations fournies (Information provided)
  NON_AUTORISE: 6,                     // Non-autorisée (refusée) (Not authorized/Refused)
  ANNULEE_RAMQ: 2000,                  // Annulée - RAMQ (Cancelled by RAMQ)
  ANNULEE_CLIENT: 951780001,           // Annulée - Client (Cancelled by client)
} as const;

// casetypecode - Case Type Code
export const CASE_TYPE = {
  DEMANDE_RAMQ: 3,  // RAMQ Application
} as const;

// vos_sexebiologique - Biological Sex
export const SEXE_BIOLOGIQUE = {
  FEMININ: 951780000,  // Féminin
  MASCULIN: 951780001, // Masculin
} as const;

// vos_nationalite - Nationality
export const NATIONALITE = {
  CANADIENNE: 951780000,    // Canadienne
  FRANCAISE: 951780001,     // Française
  ALGERIENNE: 951780002,    // Algérienne
  MAROCAINE: 951780003,     // Marocaine
  HAITIENNE: 951780004,     // Haïtienne
  INDIENNE: 951780005,      // Indienne
  ITALIENNE: 951780006,     // Italienne
  MEXICAINE: 951780007,     // Mexicaine
  BRITANNIQUE: 951780008,   // Britannique
  CHINOISE: 951780009,      // Chinoise
  LIBANAISE: 951780010,     // Libanaise
  NIGERIANE: 951780011,     // Nigériane
  BRESILIENNE: 951780012,   // Brésilienne
  PORTUGAISE: 951780013,    // Portugaise
  VIETNAMIENNE: 951780014,  // Vietnamienne
  UKRAINIENNE: 951780015,   // Ukrainienne
  ESPAGNOLE: 951780016,     // Espagnole
  TUNISIENNE: 951780017,    // Tunisienne
  ETATS_UNIS: 951780018,    // États-Unis
} as const;

// vos_languecommunication - Communication Language
export const LANGUE_COMMUNICATION = {
  ENGLISH: 100000001,  // English
  FRANCAIS: 100000002, // Français
} as const;

// vos_doublenationalite - Second Nationality (same values as vos_nationalite)
export const DOUBLE_NATIONALITE = {
  CANADIENNE: 951780000,    // Canadienne
  FRANCAISE: 951780001,     // Française
  ALGERIENNE: 951780002,    // Algérienne
  MAROCAINE: 951780003,     // Marocaine
  HAITIENNE: 951780004,     // Haïtienne
  INDIENNE: 951780005,      // Indienne
  ITALIENNE: 951780006,     // Italienne
  MEXICAINE: 951780007,     // Mexicaine
  BRITANNIQUE: 951780008,   // Britannique
  CHINOISE: 951780009,      // Chinoise
  LIBANAISE: 951780010,     // Libanaise
  NIGERIANE: 951780011,     // Nigériane
  BRESILIENNE: 951780012,   // Brésilienne
  PORTUGAISE: 951780013,    // Portugaise
  VIETNAMIENNE: 951780014,  // Vietnamienne
  UKRAINIENNE: 951780015,   // Ukrainienne
  ESPAGNOLE: 951780016,     // Espagnole
  TUNISIENNE: 951780017,    // Tunisienne
  ETATS_UNIS: 951780018,    // États-Unis
} as const;

// gendercode - Gender Code (standard Dynamics field)
export const GENDER_CODE = {
  FEMININ: 1,  // Féminin
  MASCULIN: 2, // Masculin
  AUTRE: 3,    // Autre
} as const;

// preferredcontactmethodcode - Preferred Contact Method (standard Dynamics field)
export const PREFERRED_CONTACT_METHOD = {
  ANY: 1,        // Sans préférence
  EMAIL: 2,      // Courrier électronique
  PHONE: 3,      // Téléphone
  FAX: 4,        // Télécopie
  MAIL: 5,       // Courrier postal
} as const;

// donotemail, donotphone, donotpostalmail - Boolean fields (0 = Allow, 1 = Do not allow)
export const COMMUNICATION_PERMISSION = {
  ALLOW: 0,           // Autoriser
  DO_NOT_ALLOW: 1,    // Ne pas autoriser
} as const;

// vos_roledanslafamille - Family Role (Rôle dans la famille)
export const ROLE_FAMILLE = {
  PARENT: 951780000,                    // Parent
  TUTEUR_LEGAL: 951780001,              // Tuteur légal
  ENFANT: 951780002,                    // Enfant
  REPRESENTANT_AUTORISE: 951780003,     // Représentant autorisé
  CONJOINT_DU_PARENT: 951780004,        // Conjoint du parent
} as const;

// vos_representantfamiliale - Family Representative (Représentant familiale)
export const REPRESENTANT_FAMILIALE = {
  NON: 0,   // Non
  OUI: 1,   // Oui
} as const;
