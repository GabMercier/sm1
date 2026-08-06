import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ProgressiveLoadingScreen } from "@/components/ProgressiveLoadingScreen";
import type { LoadingStage } from "@/components/ProgressiveLoadingScreen";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SimpleTooltip } from "@/components/SimpleTooltip";
import { useLanguage } from "@/hooks/use-language";
import { useAuth, logout } from "@/hooks/use-auth";
import { useContactData } from "@/hooks/use-contact-data";
import { useMultipleFamilyMembers } from "@/hooks/use-family-members";
import { useBackendPermissions } from "@/hooks/use-backend-permissions";
import { PermissionsProvider } from "@/hooks/use-permissions";
import { mapAccessLevelToLabel } from "@/services/familyPermissionService";
import { CASE_STATUS, CASE_TYPE } from "@/constants/dynamics-choices";
import { determineLOALevel, getLOADisplay } from "@/utils/loa";
import {
  User,
  Lock,
  Shield,
  ArrowRight,
  CheckCircle,
  AlertTriangle,
  Edit,
  Info,
  Users,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Heart,
  ClipboardList,
  MessageSquare,
  Clock,
  Home,
  Calendar
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { logger } from "@/lib/logger";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from "@/components/ui/collapsible";
import { ProfileSummaryTab } from "@/components/profile/tabs/ProfileSummaryTab";
import { ProfileFamilyTab } from "@/components/profile/tabs/ProfileFamilyTab";
import { ProfileDocumentsTab } from "@/components/profile/tabs/ProfileDocumentsTab";
import { ProfileCoverageTab } from "@/components/profile/tabs/ProfileCoverageTab";
import { ProfileRequestsTab } from "@/components/profile/tabs/ProfileRequestsTab";
import { ProfileMessagingTab } from "@/components/profile/tabs/ProfileMessagingTab";
import { ProfileHistoriqueTab } from "@/components/profile/tabs/ProfileHistoriqueTab";
import { ProfileAppointmentsTab } from "@/components/profile/tabs/ProfileAppointmentsTab";
import { ChatBubble } from "@/components/ChatBubble";
import { ConsentDialog } from "@/components/ConsentDialog";
import { ConsentSettings } from "@/components/ConsentSettings";
import { DashboardNotifications } from "@/components/dashboard/DashboardNotifications";
import { checkConsentRequired } from "@/services/consentService";
import { fetchAppointments, type DynamicsAppointment } from "@/services/appointmentService";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

interface FamilyMember {
  id: string;
  firstName: string;
  lastName: string;
  relationship: "self" | "spouse" | "child";
  hasOwnAccount: boolean;
  personalDataStatus: "complete" | "incomplete" | "locked";
  ramqStatus:
    | "not_started"
    | "in_progress_missing_docs"
    | "under_review"
    | "awaiting_identity"
    | "waiting_period"
    | "active";
  isRepresentedBy?: string;
  // Eligibility and coverage data (visible when application is submitted)
  eligibility?: {
    health: {
      status: "eligible" | "not_eligible" | "pending";
      startDate?: Date;
      endDate?: Date;
      note?: string;
    };
    medication: {
      status: "eligible" | "not_eligible" | "private_insurance";
      provider?: string;
      note?: string;
    };
  };
}

const Dashboard = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading } = useAuth();

  // Fetch contact data from Dynamics when user is authenticated
  const {
    contactData,
    isLoading: isLoadingContactData,
    isRefetching: isRefetchingContactData,
    isError: isContactDataError,
    error: contactDataError
  } = useContactData(user?.contactId, isAuthenticated);

  // Extract family IDs from contactData for fetching detailed family data
  const [familyIds, setFamilyIds] = useState<string[]>([]);

  useEffect(() => {
    if (contactData) {
      const ids = new Set<string>();

      // Extract from familyMembers
      if (contactData.familyMembers) {
        contactData.familyMembers.forEach(member => {
          if (member.vos_famille) {
            ids.add(member.vos_famille);
          }
        });
      }

      // Also extract from incidents - user might have incidents in other families
      if (contactData.incidents) {
        contactData.incidents.forEach(incident => {
          const famId = (incident as any)._vos_famille_value;
          if (famId) {
            ids.add(famId);
          }
        });
      }

      const familyIdArray = Array.from(ids);
      setFamilyIds(familyIdArray);
    }
  }, [contactData]);

  // Fetch detailed family data for ALL families the user is part of (for consent dialog)
  const {
    familyMembers: detailedFamilyMembers,
    isLoading: isLoadingFamilyData
  } = useMultipleFamilyMembers(familyIds, familyIds.length > 0);

  // Collect ALL MembreFamille IDs for the current user (one per family)
  const currentUserMembreIds = useMemo(() => {
    if (!contactData?.familyMembers || !contactData?.contactId) return [];
    const ids = new Set<string>();
    contactData.familyMembers.forEach(m => {
      if (m.vos_contact === contactData.contactId && m.vos_membrefamilleid) {
        ids.add(m.vos_membrefamilleid);
      }
    });
    // Always include the primary membreFamilleId (in case it's not in familyMembers)
    if (contactData.membreFamilleId) ids.add(contactData.membreFamilleId);
    return Array.from(ids);
  }, [contactData?.familyMembers, contactData?.contactId, contactData?.membreFamilleId]);

  // Fetch backend-managed permissions (vos_membrefamilleacces) for ALL families
  const {
    permissions: backendPermissions,
    isLoading: isLoadingPermissions
  } = useBackendPermissions(contactData?.contactId, currentUserMembreIds, !!contactData);

  // Log backend permissions for testing
  useEffect(() => {
    if (backendPermissions.length > 0) {
      logger.debug('Backend permissions loaded:', backendPermissions);
      logger.debug('Permission count:', backendPermissions.length);
      backendPermissions.forEach(p => {
        logger.debug(`  Subject: ${p.subjectMemberId} → Target: ${p.targetMemberId} (${p.targetMemberName}) = ${p.accessLevelLabel} (${p.accessLevel})`);
      });
    }
  }, [backendPermissions]);

  // Appointments for alert dismissal logic and chatbot context
  // Fetch for main user + all family members if user is a representative
  const [appointments, setAppointments] = useState<DynamicsAppointment[]>([]);

  useEffect(() => {
    if (contactData?.contactId) {
      // Build list of contact IDs to fetch appointments for
      const contactIds: string[] = [contactData.contactId];

      // If user is a representative, also fetch appointments for family members
      if (contactData.isRepresentant && contactData.familyMembers) {
        contactData.familyMembers.forEach(member => {
          if (member.vos_contact && member.vos_contact !== contactData.contactId) {
            contactIds.push(member.vos_contact);
          }
        });
      }

      logger.debug(`Fetching appointments for ${contactIds.length} contact(s):`, contactIds);

      fetchAppointments(contactIds)
        .then(response => {
          if (response.success) {
            setAppointments(response.appointments);
            logger.debug(`Fetched ${response.appointments.length} appointments total`);
          }
        })
        .catch(err => {
          logger.error('Failed to fetch appointments:', err);
        });
    }
  }, [contactData?.contactId, contactData?.isRepresentant, contactData?.familyMembers]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      window.location.href = `/${language === 'fr' ? 'fr-FR' : 'en-US'}/SignIn?ReturnUrl=%2F`;
    }
  }, [isLoading, isAuthenticated, language]);

  // Log errors if contact data fetch fails
  useEffect(() => {
    if (isContactDataError) {
      logger.error('Failed to load contact data:', contactDataError);
    }
  }, [isContactDataError, contactDataError]);

  // Create enhanced contactData with detailed family members for consent dialog
  // This replaces the basic familyMembers from contactService with detailed data from the flow
  const enhancedContactData = useMemo(() => {
    if (!contactData) return null;

    // If we have detailed family data, convert it to MembreFamille format and merge it
    if (detailedFamilyMembers.length > 0) {

      // Create a map of original family members by contactId to preserve consent data
      const originalMembersMap = new Map(
        contactData.familyMembers.map(m => [m.vos_contact, m])
      );

      // Create a map of family names by family ID to preserve vos_famillename from OData
      const familyNameMap = new Map(
        contactData.familyMembers
          .filter(m => m.vos_famillename)
          .map(m => [m.vos_famille, m.vos_famillename])
      );

      // Convert FamilyMemberData to MembreFamille format
      const enhancedFamilyMembers = detailedFamilyMembers.map(member => {
        // Find the original member record to get consent data
        const originalMember = originalMembersMap.get(member.contactId);

        return {
          vos_membrefamilleid: member.memberId,
          vos_contact: member.contactId,
          vos_contactname: member.contact.fullName,
          vos_famille: member.familyId || '', // This has the proper family ID from the flow!
          vos_famillename: familyNameMap.get(member.familyId || '') || originalMember?.vos_famillename || '',
          vos_representantfamilial: Boolean(member.isRepresentative),
          vos_consentement: originalMember?.vos_consentement, // Preserve consent from original OData response
          vos_prisedephotorequise: originalMember?.vos_prisedephotorequise, // Preserve photo requirement flag
          vos_roledanslafamille: member.role ? parseInt(member.role, 10) : undefined,
          vos_roledanslafamillename: '', // Not provided by flow, leave empty
          vos_profilacces: typeof member.status === 'string' ? parseInt(member.status, 10) : member.status,
          vos_profilaccesname: '',
          vos_identifiantmembrefamille: member.memberId || '', // Use memberId as identifier
          firstname: member.contact.fullName?.split(' ')[0] || '',
          lastname: member.contact.fullName?.split(' ').slice(1).join(' ') || '',
          emailaddress1: member.contact.email,
          birthdate: member.contact.birthdate,
          telephone1: member.contact.phone,
          createdon: '',
          createdby: '',
          modifiedon: '',
          modifiedby: '',
          statuscode: 0,
          statuscodename: '',
          statecode: 0,
          statecodename: '',
          versionnumber: 0,
        };
      });

      // Aggregate all documents from detailed family members
      const allDocuments = detailedFamilyMembers.flatMap(member => {
        // Parse documents if it's a JSON string
        const docs = typeof member.documents === 'string'
          ? JSON.parse(member.documents || '[]')
          : (member.documents || []);

        // Convert to Document format with contactId for ownership tracking
        return docs.map((doc: any) => ({
          vos_documentid: doc.vos_documentid,
          vos_contactproprietaire: member.contactId,
          vos_contactproprietairename: member.contact?.fullName || '',
          createdon: doc.createdon || '',
          createdby: '',
          modifiedon: '',
          modifiedby: '',
          vos_fichier_name: doc.vos_fichier_name || '',
          vos_typededocument: doc.vos_typededocument,
          vos_typededocumentname: doc.vos_typededocumentname || '',
          statuscode: doc.statuscode,
          statuscodename: doc.statuscodename || '',
          statecode: doc.statecode,
          statecodename: doc.statecodename || '',
        }));
      });

      // Deduplicate documents by vos_documentid
      const uniqueDocsMap = new Map();
      allDocuments.forEach(doc => {
        if (doc.vos_documentid && !uniqueDocsMap.has(doc.vos_documentid)) {
          uniqueDocsMap.set(doc.vos_documentid, doc);
        }
      });

      // Aggregate all coverages from detailed family members
      const allCoverages = detailedFamilyMembers.flatMap(member => {
        // Parse coverages if it's a JSON string
        const covs = typeof member.coverages === 'string'
          ? JSON.parse(member.coverages || '[]')
          : (member.coverages || []);

        // Convert to Couverture format with contactId for ownership tracking
        return covs.map((cov: any) => ({
          vos_couvertureid: cov.vos_couvertureid,
          vos_contact: member.contactId,
          vos_contactname: member.contact?.fullName || '',
          vos_dateadmissibilite: cov.vos_dateadmissibilite || '',
          vos_entreevigueurcouverture_calc: cov.vos_entreevigueurcouverture_calc || '',
          vos_typedecouverture: cov.vos_typedecouverture,
          vos_typedecouverturename: cov.vos_typedecouverturename || '',
          statuscode: cov.statuscode || 0,
          statuscodename: cov.statuscodename || '',
          statecode: cov.statecode || 0,
          statecodename: cov.statecodename || '',
        }));
      });

      // Deduplicate coverages by vos_couvertureid
      const uniqueCovsMap = new Map();
      allCoverages.forEach(cov => {
        if (cov.vos_couvertureid && !uniqueCovsMap.has(cov.vos_couvertureid)) {
          uniqueCovsMap.set(cov.vos_couvertureid, cov);
        }
      });

      return {
        ...contactData,
        familyMembers: enhancedFamilyMembers,
        documents: Array.from(uniqueDocsMap.values()),
        coverages: Array.from(uniqueCovsMap.values()),
      };
    }

    // Otherwise, return the original contactData
    return contactData;
  }, [contactData, detailedFamilyMembers]);

  // Build a filtered contactData for the ChatBubble (exclude hidden family members)
  // Uses enhancedContactData (which has ALL family members from the detailed flow)
  // instead of raw contactData (which only has self entries from OData)
  const chatBubbleContactData = useMemo(() => {
    if (!enhancedContactData || backendPermissions.length === 0) return enhancedContactData;

    return {
      ...enhancedContactData,
      familyMembers: enhancedContactData.familyMembers.filter(m => {
        // Always keep self
        if (m.vos_contact === enhancedContactData.contactId) return true;
        // Check backend permission for this member
        const record = backendPermissions.find(
          p => p.targetMemberId === m.vos_membrefamilleid
        );
        if (!record) return false; // fail-closed
        return mapAccessLevelToLabel(record.accessLevel) !== 'none';
      }),
    };
  }, [enhancedContactData, backendPermissions]);

  // State to track if user has initiated a request and if it's a draft
  const [hasInitiatedRequest, setHasInitiatedRequest] = useState(false);
  const [hasDraftCase, setHasDraftCase] = useState(false);
  const [activeDemande, setActiveDemande] = useState<any>(null);

  // State to track if consent dialog should be shown
  const [showConsentDialog, setShowConsentDialog] = useState(false);

  // State to track if consent settings modal should be shown
  const [showConsentSettings, setShowConsentSettings] = useState(false);

  // Check if consent is required when enhanced contact data loads
  useEffect(() => {
    // Wait for both contactData and detailed family data to load
    if (enhancedContactData && !isLoadingFamilyData) {
      const consentRequired = checkConsentRequired(enhancedContactData);

      // Get representative names to check if they exist
      const repNames = enhancedContactData.familyMembers
        ?.filter(member => member.vos_representantfamilial === true)
        .map(member => {
          const firstName = member.firstname || '';
          const lastName = member.lastname || '';
          return `${firstName} ${lastName}`.trim();
        })
        .filter(name => name.length > 0) || [];

      // Only show consent dialog if:
      // 1. Consent is required (user is in family and hasn't set consent)
      // 2. There are actually representatives in the family (otherwise consent makes no sense)
      const hasRepresentatives = repNames.length > 0;

      // Only show dialog if consent is required AND there are representatives
      setShowConsentDialog(consentRequired && hasRepresentatives);
    }
  }, [enhancedContactData, isLoadingFamilyData]);

  // Prepare family consent data for multi-family consent management
  const familyConsents = useMemo(() => {
    if (!enhancedContactData?.familyMembers) return [];

    // Group family members by family ID
    const familyGroups = new Map<string, any[]>();
    enhancedContactData.familyMembers.forEach(member => {
      const famId = member.vos_famille;
      if (famId) {
        if (!familyGroups.has(famId)) {
          familyGroups.set(famId, []);
        }
        familyGroups.get(famId)!.push(member);
      }
    });

    // Create FamilyConsent objects for each family
    const families: Array<{
      membreFamilleId: string;
      familyId: string;
      familyName: string;
      currentConsentLevel: any;
      representativeNames: string[];
    }> = [];

    familyGroups.forEach((members, familyId) => {
      // Find the current user's MembreFamille record in this family
      const currentUserMember = members.find(m => m.vos_contact === contactData.contactId);

      if (currentUserMember) {
        // Get representatives for this family
        const reps = members
          .filter(m => m.vos_representantfamilial === true)
          .map(m => {
            const firstName = m.firstname || '';
            const lastName = m.lastname || '';
            return `${firstName} ${lastName}`.trim();
          })
          .filter(name => name.length > 0);

        // Get actual family name from data
        const familyName = currentUserMember.vos_famillename ||
          `${language === 'fr' ? 'Famille' : 'Family'} ${families.length + 1}`;

        // Map consent value from Dynamics option set to ConsentLevel
        // The consent value might be in vos_consentement or we need to use the contactData.consentLevel
        const rawConsentValue = currentUserMember.vos_consentement;
        let consentLevel: any = null;

        if (rawConsentValue === 951780000) {
          consentLevel = 'full';
        } else if (rawConsentValue === 951780001) {
          consentLevel = 'viewonly';
        } else if (rawConsentValue === 951780002) {
          consentLevel = 'limited';
        } else if (currentUserMember.vos_membrefamilleid === contactData.membreFamilleId) {
          // This is the main user's MembreFamille record, use contactData.consentLevel
          consentLevel = contactData.consentLevel || 'limited';
        }

        families.push({
          membreFamilleId: currentUserMember.vos_membrefamilleid,
          familyId: familyId,
          familyName: familyName,
          currentConsentLevel: consentLevel,
          representativeNames: reps,
        });
      }
    });

    return families;
  }, [enhancedContactData, contactData, language]);

  // Extract representative names from family members for ConsentDialog
  const getRepresentativeNames = (): string[] => {
    if (!contactData?.familyMembers) return [];

    return contactData.familyMembers
      .filter(member => member.vos_representantfamilial === true)
      .map(member => {
        const firstName = member.firstname || '';
        const lastName = member.lastname || '';
        return `${firstName} ${lastName}`.trim();
      })
      .filter(name => name.length > 0);
  };

  // Detect if user has an open RAMQ case and determine if it's draft or submitted
  // Also show full dashboard for users with complete profiles (family members or couvertures)
  useEffect(() => {
    if (contactData) {
      // Find RAMQ application cases
      const ramqCases = (contactData.incidents || []).filter(incident =>
        incident.casetypecode === CASE_TYPE.DEMANDE_RAMQ
      );

      logger.debug(`Checking for RAMQ cases: Found ${ramqCases.length}, incidents: ${(contactData.incidents || []).length}, family members: ${(contactData.familyMembers || []).length}, coverages: ${(contactData.coverages || []).length}`);

      // User has a complete profile if they have:
      // - RAMQ incidents, OR
      // - Family members (indicating they're in a family unit), OR
      // - Active coverages (indicating they have RAMQ coverage)
      const hasCompleteProfile =
        ramqCases.length > 0 ||
        (contactData.familyMembers && contactData.familyMembers.length > 0) ||
        (contactData.coverages && contactData.coverages.length > 0);

      if (ramqCases.length > 0) {
        // Get the most recent case
        const latestCase = ramqCases[0];
        setActiveDemande(latestCase);

        // Check if it's a draft (status = "Ouverture d'un nouveau dossier" = 1)
        // Draft (1): User can resume and continue filling out the form
        // Submitted (2-5, 1000): Case is being processed, show citizen profile dashboard
        // Closed (6, 2000, 951780001): Case is refused/cancelled, show citizen profile dashboard
        const isDraft = latestCase.statuscode === CASE_STATUS.OUVERTURE_NOUVEAU_DOSSIER;

        setHasInitiatedRequest(true);
        setHasDraftCase(isDraft);

        // Store the demande ID in localStorage for easy access
        localStorage.setItem('ramq_demande_id', latestCase.incidentid);
      } else if (hasCompleteProfile) {
        // User has a complete profile but no active RAMQ case
        // Show the full dashboard (not the "Initier ma demande" view)
        setHasInitiatedRequest(true);
        setHasDraftCase(false);
        setActiveDemande(null);
      } else {
        // New user with no data - show "Initier ma demande"
        setHasInitiatedRequest(false);
        setHasDraftCase(false);
        setActiveDemande(null);
      }
    }
  }, [contactData, navigate]);

  // Calculate LOA level based on external identities (dynamic, not from localStorage)
  const loaLevel = contactData ? determineLOALevel(contactData.externalIdentities || []) : null;
  const loaDisplay = loaLevel ? getLOADisplay(loaLevel, language) : null;

  const [anisaDataComplete, setAnisaDataComplete] = useState(() => {
    const saved = localStorage.getItem("ramq_anisa_data_complete");
    return saved !== "false";
  });
  const [rachidHasAccount, setRachidHasAccount] = useState(() => {
    const saved = localStorage.getItem("ramq_rachid_has_account");
    return saved === "true";
  });
  const [applicationsSubmitted, setApplicationsSubmitted] = useState(() => {
    const saved = localStorage.getItem("ramq_applications_submitted");
    return saved === "true";
  });
  const [expandedEligibility, setExpandedEligibility] = useState<string | null>(null);

  // State for active tab - default to "summary"
  const [activeTab, setActiveTab] = useState<string>("summary");

  // State for chat bubble - persists across tab navigation
  const [chatIsOpen, setChatIsOpen] = useState(false);
  const [chatIsMinimized, setChatIsMinimized] = useState(false);

  // Persist state changes
  const handleSetHasInitiatedRequest = (value: boolean) => {
    setHasInitiatedRequest(value);
    localStorage.setItem("ramq_request_initiated", String(value));
  };

  const handleSetAnisaDataComplete = (value: boolean) => {
    setAnisaDataComplete(value);
    localStorage.setItem("ramq_anisa_data_complete", String(value));
  };

  const handleSetRachidHasAccount = (value: boolean) => {
    setRachidHasAccount(value);
    localStorage.setItem("ramq_rachid_has_account", String(value));
  };

  const handleSetApplicationsSubmitted = (value: boolean) => {
    setApplicationsSubmitted(value);
    localStorage.setItem("ramq_applications_submitted", String(value));
  };

  // Get user name for greeting
  const userName = user?.firstName || user?.userName?.split('@')[0] || 'User';

  // Handler for initiating demande process (just navigates to Step 1)
  const handleInitiateDemande = () => {
    // Update state to show the family dashboard view
    handleSetHasInitiatedRequest(true);

    // Navigate to pre-filter (Step 1)
    // The demande will be created when user completes Step 1 and clicks "Suivant" or "Enregistrer en brouillon"
    navigate("/pre-filter");
  };

  const content = {
    fr: {
      greeting: `Bonjour ${userName}`,
      verifiedNotice: "Votre identité a bien été vérifiée. Vous pouvez désormais accéder à la gestion de votre compte au Service d'authentification gouvernementale.",
      accessTitle: "Accès aux services en ligne",
      accessDesc: "Votre compte au Service d'authentification gouvernementale vous permet notamment d'accéder à plusieurs services en ligne du gouvernement. Vous pouvez",
      accessLink: "consulter la liste des services disponibles",
      accessSite: "sur Québec.ca.",
      
      // Before request initiated
      ramqTitle: "Démarrer ma demande RAMQ",
      ramqDesc: "Initiez votre inscription et suivez vos démarches pour vous et votre famille.",
      ramqButton: "Initier ma demande de couverture à la RAMQ",

      // Draft case - Resume application
      draftCaseTitle: "Reprendre ma demande",
      draftCaseDesc: "Vous avez une demande de couverture RAMQ en cours. Continuez là où vous vous êtes arrêté.",
      draftCaseNumber: "Numéro de demande",
      draftCaseStatus: "Statut",
      draftCaseCreated: "Créée le",
      resumeButton: "Reprendre ma demande",

      // After request initiated - Family Dashboard
      familyDashboardTitle: "Suivi de ma demande RAMQ",
      familyCell: "Votre cellule familiale",
      familyCellSubtitle: "Vue d'ensemble de votre demande de couverture RAMQ",
      familyRepresentative: "Représentant familiale",
      globalStatus: "Statut global de la demande familiale",
      globalStatusValues: {
        eligible: "Admissible",
        incomplete: "Incomplet — documents manquants",
        ineligible: "Non admissible — informations insuffisantes",
      },
      member: "Membre",
      relationship: "Lien familial",
      personalData: "Données personnelles",
      ramqRequest: "Demande RAMQ",
      actions: "Actions",
      relationships: {
        self: "Moi",
        spouse: "Conjoint",
        child: "Enfant",
      },
      personalDataStatuses: {
        complete: "Complètes",
        incomplete: "Incomplètes",
        locked: "Non accessibles",
      },
      ramqStatuses: {
        not_started: "Non démarrée",
        in_progress_missing_docs: "En cours — documents manquants",
        under_review: "En vérification",
        awaiting_identity: "En attente de validation d'identité",
        waiting_period: "Délai de carence",
        active: "Activée",
      },
      completePersonalInfo: "Compléter informations personnelles",
      completeRamqRequest: "Compléter la demande RAMQ",
      viewProgress: "Voir la progression",
      actingAsRepresentative: "Vous agissez en tant que représentante familiale",
      rachidAccountBanner: "Rachid est maintenant titulaire de son propre compte. Certaines données personnelles ne sont plus accessibles.",
      globalStatusTooltip: {
        title: "Résumé de votre demande",
        missingItems: "Éléments manquants :",
        rachidPersonalData: "Données personnelles de Rachid incomplètes",
        rachidDocuments: "Documents RAMQ de Rachid manquants",
        yousraDocuments: "Documents RAMQ de Yousra manquants",
        nextSteps: "Prochaines étapes :",
        completeData: "Compléter les informations manquantes",
        uploadDocs: "Téléverser les documents requis",
      },
      lockedDataTooltip: "Ce membre a créé son propre compte. Seules les données liées à la demande RAMQ familiale sont accessibles.",
      viewEditPersonal: "Voir / modifier mes informations personnelles",
      manageConsent: "Gérer le consentement familial",

      // Eligibility and Coverage
      eligibility: "Admissibilité",
      coverage: "Couverture",
      coverageStartDate: "Début de la couverture",
      coverageEndDate: "Fin de la couverture",
      healthEligibility: "Admissibilité maladie",
      medicationEligibility: "Admissibilité médicament",
      eligibilityStatus: {
        eligible: "Admissible",
        not_eligible: "Non admissible",
        pending: "En attente",
        private_insurance: "Assurance privée",
      },
      eligibilityDetails: "Détails de l'admissibilité",
      viewDetails: "Voir les détails",
      hideDetails: "Masquer les détails",
      privateInsuranceNote: "Couvert par une assurance privée",
      ramqNotEligible: "Non admissible RAMQ",
      childCoverageNote: "Couverture enfant spécifique",
      waitingPeriodNote: "En délai de carence — couverture à venir",
      learnMoreCoverage: "En savoir plus sur la couverture",
      
      // Account management
      manageTitle: "Gérer mon compte",
      profile: "Compléter mes données personnelles",
      profileDesc: "Gérer les renseignements associés à votre compte",
      security: "Mot de passe et sécurité",
      securityDesc: "Modifier le mot de passe",
      disconnect: "Se déconnecter",
    },
    en: {
      greeting: `Hello ${userName}`,
      verifiedNotice: "Your identity has been verified. You can now access the management of your Government Authentication Service account.",
      accessTitle: "Access to online services",
      accessDesc: "Your Government Authentication Service account allows you to access multiple government online services. You can",
      accessLink: "consult the list of available services",
      accessSite: "on Quebec.ca.",
      
      // Before request initiated
      ramqTitle: "Start my RAMQ application",
      ramqDesc: "Start your registration and track your steps for you and your family.",
      ramqButton: "Start my RAMQ coverage application",

      // Draft case - Resume application
      draftCaseTitle: "Resume my application",
      draftCaseDesc: "You have an RAMQ coverage application in progress. Continue where you left off.",
      draftCaseNumber: "Application number",
      draftCaseStatus: "Status",
      draftCaseCreated: "Created on",
      resumeButton: "Resume my application",

      // After request initiated - Family Dashboard
      familyDashboardTitle: "My RAMQ Application Follow-up",
      familyCell: "Your Family Unit",
      familyCellSubtitle: "Overview of your RAMQ coverage application",
      familyRepresentative: "Family Representative",
      globalStatus: "Overall Family Application Status",
      globalStatusValues: {
        eligible: "Eligible",
        incomplete: "Incomplete — missing documents",
        ineligible: "Ineligible — insufficient information",
      },
      member: "Member",
      relationship: "Family Relationship",
      personalData: "Personal Data",
      ramqRequest: "RAMQ Application",
      actions: "Actions",
      relationships: {
        self: "Me",
        spouse: "Spouse",
        child: "Child",
      },
      personalDataStatuses: {
        complete: "Complete",
        incomplete: "Incomplete",
        locked: "Not Accessible",
      },
      ramqStatuses: {
        not_started: "Not Started",
        in_progress_missing_docs: "In Progress — missing documents",
        under_review: "Under Review",
        awaiting_identity: "Awaiting Identity Validation",
        waiting_period: "Waiting Period",
        active: "Active",
      },
      completePersonalInfo: "Complete Personal Information",
      completeRamqRequest: "Complete RAMQ Application",
      viewProgress: "View Progress",
      actingAsRepresentative: "You are acting as family representative",
      rachidAccountBanner: "Rachid now has his own account. Some personal data is no longer accessible.",
      globalStatusTooltip: {
        title: "Application Summary",
        missingItems: "Missing items:",
        rachidPersonalData: "Rachid's personal data incomplete",
        rachidDocuments: "Rachid's RAMQ documents missing",
        yousraDocuments: "Yousra's RAMQ documents missing",
        nextSteps: "Next steps:",
        completeData: "Complete missing information",
        uploadDocs: "Upload required documents",
      },
      lockedDataTooltip: "This member has created their own account. Only family RAMQ application data is accessible.",
      viewEditPersonal: "View / Edit My Personal Information",
      manageConsent: "Manage Family Consent",

      // Eligibility and Coverage
      eligibility: "Eligibility",
      coverage: "Coverage",
      coverageStartDate: "Coverage Start Date",
      coverageEndDate: "Coverage End Date",
      healthEligibility: "Health Eligibility",
      medicationEligibility: "Medication Eligibility",
      eligibilityStatus: {
        eligible: "Eligible",
        not_eligible: "Not Eligible",
        pending: "Pending",
        private_insurance: "Private Insurance",
      },
      eligibilityDetails: "Eligibility Details",
      viewDetails: "View Details",
      hideDetails: "Hide Details",
      privateInsuranceNote: "Covered by private insurance",
      ramqNotEligible: "Not eligible for RAMQ",
      childCoverageNote: "Specific child coverage",
      waitingPeriodNote: "In waiting period — coverage upcoming",
      learnMoreCoverage: "Learn more about coverage",
      
      // Account management
      manageTitle: "Manage my account",
      profile: "Complete my personal information",
      profileDesc: "Manage the information associated with your account",
      security: "Password and Security",
      securityDesc: "Change password",
      disconnect: "Sign out",
    },
  };

  const t = content[language];

  // Helper to safely get translated note
  const getTranslatedNote = (note: string | undefined): string => {
    if (!note) return "";
    const translation = t[note as keyof typeof t];
    return typeof translation === "string" ? translation : note;
  };

  // Family members data (only used when request is initiated)
  const familyMembers: FamilyMember[] = [
    {
      id: "anisa",
      firstName: "Anisa",
      lastName: "Ben Mansour",
      relationship: "self",
      hasOwnAccount: true,
      personalDataStatus: anisaDataComplete ? "complete" : "incomplete",
      ramqStatus: applicationsSubmitted ? "waiting_period" : "in_progress_missing_docs",
      eligibility: applicationsSubmitted ? {
        health: {
          status: "eligible",
          startDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days waiting period
          note: "waitingPeriodNote",
        },
        medication: {
          status: "eligible",
        },
      } : undefined,
    },
    {
      id: "rachid",
      firstName: "Rachid",
      lastName: "Ben Mansour",
      relationship: "spouse",
      hasOwnAccount: rachidHasAccount,
      personalDataStatus: rachidHasAccount ? "locked" : "incomplete",
      ramqStatus: applicationsSubmitted ? "waiting_period" : "not_started",
      isRepresentedBy: rachidHasAccount ? undefined : "anisa",
      eligibility: applicationsSubmitted ? {
        health: {
          status: "eligible",
          startDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
          note: "waitingPeriodNote",
        },
        medication: {
          status: "private_insurance",
          provider: "Assurance privée",
          note: "privateInsuranceNote",
        },
      } : undefined,
    },
    {
      id: "yousra",
      firstName: "Yousra",
      lastName: "Ben Mansour",
      relationship: "child",
      hasOwnAccount: false,
      personalDataStatus: "incomplete",
      ramqStatus: applicationsSubmitted ? "active" : "not_started",
      isRepresentedBy: "anisa",
      eligibility: applicationsSubmitted ? {
        health: {
          status: "eligible",
          startDate: new Date(),
          note: "childCoverageNote",
        },
        medication: {
          status: "eligible",
          note: "childCoverageNote",
        },
      } : undefined,
    },
  ];

  const getGlobalStatus = (): "eligible" | "incomplete" | "ineligible" => {
    const allDataComplete = familyMembers.every(
      (m) => m.personalDataStatus === "complete" || m.personalDataStatus === "locked"
    );
    const allRamqProgressing = familyMembers.every(
      (m) => m.ramqStatus !== "not_started"
    );

    if (allDataComplete && allRamqProgressing) return "eligible";
    if (!allDataComplete) return "incomplete";
    return "ineligible";
  };

  const getStatusIcon = (status: FamilyMember["personalDataStatus"]) => {
    switch (status) {
      case "complete":
        return <CheckCircle className="w-5 h-5 text-success" />;
      case "incomplete":
        return <AlertTriangle className="w-5 h-5 text-warning" />;
      case "locked":
        return <Lock className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const getRamqStatusBadgeVariant = (
    status: FamilyMember["ramqStatus"]
  ): "default" | "secondary" | "outline" | "destructive" => {
    switch (status) {
      case "active":
        return "default";
      case "under_review":
      case "awaiting_identity":
      case "waiting_period":
        return "secondary";
      case "in_progress_missing_docs":
        return "outline";
      default:
        return "secondary";
    }
  };

  const globalStatus = getGlobalStatus();

  // Build loading stages for the progressive loading screen
  const loadingStages: LoadingStage[] = [
    {
      key: 'contactData',
      isLoading: isLoadingContactData || isRefetchingContactData,
      isComplete: !!contactData && !isLoadingContactData && !isRefetchingContactData,
    },
    {
      key: 'familyData',
      isLoading: isLoadingFamilyData,
      isComplete: !isLoadingFamilyData && familyIds.length > 0,
    },
    {
      key: 'permissions',
      isLoading: isLoadingPermissions,
      isComplete: !isLoadingPermissions && currentUserMembreIds.length > 0,
    },
  ];

  // Show progressive loading screen while data is being fetched
  if (isLoadingContactData || isRefetchingContactData || isLoadingFamilyData || isLoadingPermissions) {
    return <ProgressiveLoadingScreen stages={loadingStages} />;
  }

  // Handler for when consent is submitted
  const handleConsentSubmitted = () => {
    setShowConsentDialog(false);
    // Optionally refetch contact data to get the updated consent level
    window.location.reload();
  };

  // Show consent dialog if required (blocking)
  // Use enhancedContactData which has proper family IDs from the detailed family data
  if (showConsentDialog && enhancedContactData) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header
          customTitle={{
            fr: "Régie de l'assurance maladie",
            en: "Quebec Health Insurance Board"
          }}
        />
        <main className="flex-1 flex items-center justify-center container mx-auto px-4 py-8">
          <ConsentDialog
            contactData={enhancedContactData}
            onConsentSubmitted={handleConsentSubmitted}
            language={language}
          />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header 
        customTitle={{
          fr: "Régie de l'assurance maladie",
          en: "Quebec Health Insurance Board"
        }}
      />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-[1200px] mx-auto space-y-8">
          {/* Unified Identity Card - Always visible */}
          <Card className="border-primary/20 bg-card">
            <div className="p-6">
              <div className="flex items-start justify-between flex-wrap gap-4">
                <div className="flex items-start gap-4">
                  <Avatar className="w-16 h-16">
                    {contactData?.entityimage ? (
                      <AvatarImage
                        src={`data:image/${contactData.entityimage.startsWith('iVBORw0KGgo') ? 'png' : 'jpeg'};base64,${contactData.entityimage}`}
                        alt={`${contactData?.firstname || ''} ${contactData?.lastname || ''}`}
                      />
                    ) : null}
                    <AvatarFallback className="bg-primary/10 text-primary text-xl font-semibold">
                      {contactData?.firstname && contactData?.lastname
                        ? `${contactData.firstname.charAt(0)}${contactData.lastname.charAt(0)}`
                        : <User className="w-8 h-8" />}
                    </AvatarFallback>
                  </Avatar>
                  <div className="space-y-2">
                    <h1 className="text-2xl font-bold text-foreground">
                      {t.greeting}
                    </h1>
                    <div className="flex items-center gap-3 flex-wrap">
                      {loaDisplay && (
                        <SimpleTooltip content={loaDisplay.tooltip}>
                          <Badge
                            variant={loaLevel?.toString() === "LOA2" ? "default" : "secondary"}
                            className="gap-1 cursor-help"
                          >
                            <Shield className="w-3 h-3" />
                            {loaDisplay.badge}
                          </Badge>
                        </SimpleTooltip>
                      )}
                    </div>
                    {contactData?.isRepresentant && (
                      <Badge variant="secondary" className="gap-1 text-xs">
                        <Users className="w-3 h-3" />
                        {t.familyRepresentative}
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <Button
                    variant="outline"
                    onClick={() => navigate("/personal-information")}
                    className="gap-2"
                  >
                    <Edit className="w-4 h-4" />
                    {t.viewEditPersonal}
                  </Button>
                  {/* Consent management button - only show for family members */}
                  {contactData?.hasFamily && (
                    <Button
                      variant="outline"
                      onClick={() => setShowConsentSettings(true)}
                      className="gap-2"
                    >
                      <Shield className="w-4 h-4" />
                      {t.manageConsent}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => logout('/')}
                  >
                    {t.disconnect}
                  </Button>
                </div>
              </div>
            </div>
          </Card>

          {/* Notification Section - Photo requirement alerts */}
          {contactData && (
            <DashboardNotifications
              contactData={contactData}
              onNavigateToAppointments={() => setActiveTab("appointments")}
              hasTabsView={hasInitiatedRequest && !hasDraftCase}
              appointments={appointments}
            />
          )}

          {/* Conditional Content - Before Request, Draft Resume, or Family Dashboard */}
          {!hasInitiatedRequest ? (
            /* RAMQ Card - Before Request Initiated (No case exists) */
            <div className="bg-primary text-primary-foreground rounded-lg p-8 shadow-lg">
              <h2 className="text-2xl font-bold mb-3">{t.ramqTitle}</h2>
              <p className="mb-6 text-primary-foreground/90">
                {t.ramqDesc}
              </p>
              <Button
                size="lg"
                className="bg-white text-primary hover:bg-white/90 gap-2"
                onClick={handleInitiateDemande}
              >
                {t.ramqButton}
                <ArrowRight className="w-5 h-5" />
              </Button>
            </div>
          ) : hasDraftCase ? (
            /* Draft Case - Resume Application */
            <Card className="border-warning/20 bg-warning/5">
              <div className="p-8 space-y-6">
                <div className="space-y-2">
                  <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
                    <AlertTriangle className="w-6 h-6 text-warning" />
                    {t.draftCaseTitle}
                  </h2>
                  <p className="text-muted-foreground">
                    {t.draftCaseDesc}
                  </p>
                </div>

                {activeDemande && (
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{t.draftCaseNumber}:</span>
                      <Badge variant="outline">{activeDemande.ticketnumber}</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{t.draftCaseStatus}:</span>
                      <Badge variant="secondary">{activeDemande.statuscodename}</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{t.draftCaseCreated}:</span>
                      <span className="text-muted-foreground">
                        {new Date(activeDemande.createdon).toLocaleDateString(language === 'fr' ? 'fr-CA' : 'en-CA')}
                      </span>
                    </div>
                  </div>
                )}

                <Button
                  size="lg"
                  className="gap-2"
                  onClick={() => navigate("/ramq-application")}
                >
                  {t.resumeButton}
                  <ArrowRight className="w-5 h-5" />
                </Button>
              </div>
            </Card>
          ) : (
            /* Dashboard with Tabs - After Request Submitted */
            <PermissionsProvider
              contactData={enhancedContactData}
              backendPermissions={backendPermissions}
              detailedFamilyMembers={detailedFamilyMembers}
              isLoadingPermissions={isLoadingPermissions}
            >
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
              {/* Show "Return to Dashboard" button when NOT on summary view */}
              {activeTab !== "summary" && (
                <div className="flex items-center gap-2 mb-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab("summary")}
                    className="gap-2"
                  >
                    <Home className="w-4 h-4" />
                    {language === 'fr' ? 'Retour au tableau de bord' : 'Back to Dashboard'}
                  </Button>
                </div>
              )}

              {/* Only show tabs when NOT on summary view */}
              {activeTab !== "summary" && (
                <TabsList className="grid w-full grid-cols-7">
                  <TabsTrigger value="family" className="gap-2">
                    <Users className="w-4 h-4" />
                    <span className="hidden sm:inline">{language === 'fr' ? 'Famille' : 'Family'}</span>
                  </TabsTrigger>
                  <TabsTrigger value="coverage" className="gap-2">
                    <Shield className="w-4 h-4" />
                    <span className="hidden sm:inline">{language === 'fr' ? 'Couvertures' : 'Coverage'}</span>
                  </TabsTrigger>
                  <TabsTrigger value="historique" className="gap-2">
                    <Clock className="w-4 h-4" />
                    <span className="hidden sm:inline">{language === 'fr' ? 'Historique' : 'History'}</span>
                  </TabsTrigger>
                  <TabsTrigger value="documents" className="gap-2">
                    <FileText className="w-4 h-4" />
                    <span className="hidden sm:inline">{language === 'fr' ? 'Documents' : 'Documents'}</span>
                  </TabsTrigger>
                  <TabsTrigger value="requests" className="gap-2">
                    <ClipboardList className="w-4 h-4" />
                    <span className="hidden sm:inline">{language === 'fr' ? 'Demandes' : 'Requests'}</span>
                  </TabsTrigger>
                  <TabsTrigger value="messaging" className="gap-2">
                    <MessageSquare className="w-4 h-4" />
                    <span className="hidden sm:inline">{language === 'fr' ? 'Messagerie' : 'Messaging'}</span>
                  </TabsTrigger>
                  <TabsTrigger value="appointments" className="gap-2">
                    <Calendar className="w-4 h-4" />
                    <span className="hidden sm:inline">{language === 'fr' ? 'Rendez-vous' : 'Appointments'}</span>
                  </TabsTrigger>
                </TabsList>
              )}

              <TabsContent value="summary">
                <ProfileSummaryTab contactData={contactData} onNavigateToTab={setActiveTab} />
              </TabsContent>

              <TabsContent value="family">
                <ProfileFamilyTab contactData={contactData} />
              </TabsContent>

              <TabsContent value="coverage">
                <ProfileCoverageTab contactData={contactData} />
              </TabsContent>

              <TabsContent value="historique">
                <ProfileHistoriqueTab contactData={contactData} />
              </TabsContent>

              <TabsContent value="documents">
                <ProfileDocumentsTab contactData={contactData} />
              </TabsContent>

              <TabsContent value="requests">
                <ProfileRequestsTab contactData={contactData} />
              </TabsContent>

              <TabsContent value="messaging">
                <ProfileMessagingTab contactData={contactData} />
              </TabsContent>

              <TabsContent value="appointments">
                <ProfileAppointmentsTab contactData={contactData} />
              </TabsContent>
            </Tabs>
            </PermissionsProvider>
          )}

          {/* Old family dashboard code removed */}
          {false && (
            <>
              {/* Family Cell Section - OLD CODE */}
              <div className="space-y-4">
                <div className="flex items-start justify-between flex-wrap gap-4">
                  <div>
                    <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
                      <Users className="w-6 h-6" />
                      {t.familyCell}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      {t.familyCellSubtitle}
                    </p>
                  </div>

                  {/* Global Status with Tooltip */}
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="flex items-center gap-2 cursor-help">
                          <span className="text-sm font-medium text-foreground">
                            {t.globalStatus}:
                          </span>
                          <Badge
                            variant={
                              globalStatus === "eligible"
                                ? "default"
                                : globalStatus === "incomplete"
                                ? "outline"
                                : "destructive"
                            }
                            className="gap-1"
                          >
                            {globalStatus === "eligible" && (
                              <CheckCircle className="w-3 h-3" />
                            )}
                            {globalStatus === "incomplete" && (
                              <AlertTriangle className="w-3 h-3" />
                            )}
                            {t.globalStatusValues[globalStatus]}
                          </Badge>
                          <Info className="w-4 h-4 text-muted-foreground" />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm p-4" side="left">
                        <div className="space-y-2">
                          <p className="font-semibold">
                            {t.globalStatusTooltip.title}
                          </p>
                          <div className="space-y-1 text-sm">
                            <p className="font-medium">
                              {t.globalStatusTooltip.missingItems}
                            </p>
                            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                              {!rachidHasAccount && (
                                <li>{t.globalStatusTooltip.rachidPersonalData}</li>
                              )}
                              <li>{t.globalStatusTooltip.rachidDocuments}</li>
                              <li>{t.globalStatusTooltip.yousraDocuments}</li>
                            </ul>
                            <p className="font-medium mt-2">
                              {t.globalStatusTooltip.nextSteps}
                            </p>
                            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                              <li>{t.globalStatusTooltip.completeData}</li>
                              <li>{t.globalStatusTooltip.uploadDocs}</li>
                            </ul>
                          </div>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>

                {/* Family Members Table */}
                <div className="border border-border rounded-lg overflow-hidden">
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left p-4 font-semibold text-foreground">
                            {t.member}
                          </th>
                          <th className="text-left p-4 font-semibold text-foreground">
                            {t.relationship}
                          </th>
                          <th className="text-left p-4 font-semibold text-foreground">
                            {t.personalData}
                          </th>
                          <th className="text-left p-4 font-semibold text-foreground">
                            {t.ramqRequest}
                          </th>
                          {applicationsSubmitted && (
                            <>
                              <th className="text-left p-4 font-semibold text-foreground">
                                {t.healthEligibility}
                              </th>
                              <th className="text-left p-4 font-semibold text-foreground">
                                {t.medicationEligibility}
                              </th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {familyMembers.map((member, index) => (
                          <>
                            <tr
                              key={member.id}
                              className={cn(
                                "border-t border-border",
                                index % 2 === 1 && "bg-muted/20"
                              )}
                            >
                              <td className="p-4">
                                <div className="space-y-1">
                                  <div className="font-medium text-foreground">
                                    {member.firstName} {member.lastName}
                                  </div>
                                  {member.relationship === "self" && member.id !== "anisa" && (
                                    <Badge variant="secondary" className="gap-1 text-xs">
                                      <Users className="w-3 h-3" />
                                      {t.familyRepresentative}
                                    </Badge>
                                  )}
                                </div>
                              </td>
                              <td className="p-4">
                                <span className="text-sm text-muted-foreground">
                                  {t.relationships[member.relationship]}
                                </span>
                              </td>
                              <td className="p-4">
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <button
                                        onClick={() =>
                                          navigate(`/personal-information/${member.id}`)
                                        }
                                        className="flex items-center gap-2 hover:opacity-70 transition-opacity text-left"
                                      >
                                        {getStatusIcon(member.personalDataStatus)}
                                        <span
                                          className={cn(
                                            "text-sm underline decoration-dotted underline-offset-4",
                                            member.personalDataStatus === "complete" &&
                                              "text-success",
                                            member.personalDataStatus ===
                                              "incomplete" && "text-warning",
                                            member.personalDataStatus === "locked" &&
                                              "text-muted-foreground"
                                          )}
                                        >
                                          {
                                            t.personalDataStatuses[
                                              member.personalDataStatus
                                            ]
                                          }
                                        </span>
                                        {member.personalDataStatus === "locked" && (
                                          <Info className="w-3 h-3 text-muted-foreground" />
                                        )}
                                      </button>
                                    </TooltipTrigger>
                                    {member.personalDataStatus === "locked" && (
                                      <TooltipContent>
                                        <p className="max-w-xs">
                                          {t.lockedDataTooltip}
                                        </p>
                                      </TooltipContent>
                                    )}
                                  </Tooltip>
                                </TooltipProvider>
                              </td>
                              <td className="p-4">
                                <button
                                  onClick={() => navigate("/ramq-application")}
                                  className="flex items-center gap-2 hover:opacity-70 transition-opacity text-left"
                                >
                                  <Badge
                                    variant={getRamqStatusBadgeVariant(
                                      member.ramqStatus
                                    )}
                                    className="cursor-pointer"
                                  >
                                    {t.ramqStatuses[member.ramqStatus]}
                                  </Badge>
                                </button>
                              </td>
                              {applicationsSubmitted && member.eligibility && (
                                <>
                                  <td className="p-4">
                                    <div className="flex items-center gap-2">
                                      <Badge
                                        variant={
                                          member.eligibility.health.status === "eligible"
                                            ? "default"
                                            : "secondary"
                                        }
                                        className="gap-1"
                                      >
                                        {member.eligibility.health.status === "eligible" && (
                                          <CheckCircle className="w-3 h-3" />
                                        )}
                                        {t.eligibilityStatus[member.eligibility.health.status]}
                                      </Badge>
                                      <button
                                        onClick={() =>
                                          setExpandedEligibility(
                                            expandedEligibility === member.id ? null : member.id
                                          )
                                        }
                                        className="text-muted-foreground hover:text-foreground"
                                      >
                                        {expandedEligibility === member.id ? (
                                          <ChevronUp className="w-4 h-4" />
                                        ) : (
                                          <ChevronDown className="w-4 h-4" />
                                        )}
                                      </button>
                                    </div>
                                  </td>
                                  <td className="p-4">
                                    <Badge
                                      variant={
                                        member.eligibility.medication.status === "eligible"
                                          ? "default"
                                          : member.eligibility.medication.status === "private_insurance"
                                          ? "outline"
                                          : "secondary"
                                      }
                                      className="gap-1"
                                    >
                                      {(member.eligibility.medication.status === "eligible" ||
                                        member.eligibility.medication.status === "private_insurance") && (
                                        <CheckCircle className="w-3 h-3" />
                                      )}
                                      {t.eligibilityStatus[member.eligibility.medication.status]}
                                    </Badge>
                                  </td>
                                </>
                              )}
                            </tr>
                            {/* Eligibility Details Row */}
                            {applicationsSubmitted && member.eligibility && expandedEligibility === member.id && (
                              <tr className={cn("border-t border-border bg-muted/10", index % 2 === 1 && "bg-muted/30")}>
                                <td colSpan={6} className="p-4">
                                  <div className="space-y-3 text-sm">
                                    <div className="font-semibold text-foreground">
                                      {t.eligibilityDetails}
                                    </div>
                                    
                                    {/* Health Coverage Details */}
                                    <div className="space-y-2">
                                      <div className="font-medium text-foreground">
                                        {t.healthEligibility}
                                      </div>
                                      {member.eligibility.health.startDate && (
                                        <div className="flex items-start gap-2 text-muted-foreground">
                                          <span className="font-medium min-w-[140px]">
                                            {t.coverageStartDate}:
                                          </span>
                                          <span>
                                            {member.eligibility.health.startDate.toLocaleDateString(
                                              language === "fr" ? "fr-CA" : "en-CA",
                                              { year: "numeric", month: "long", day: "numeric" }
                                            )}
                                          </span>
                                        </div>
                                      )}
                                      {member.eligibility.health.note && (
                                        <Alert className="border-info bg-info/5">
                                          <Info className="h-4 w-4 text-info" />
                                          <AlertDescription>
                                            {getTranslatedNote(member.eligibility.health.note)}
                                          </AlertDescription>
                                        </Alert>
                                      )}
                                    </div>

                                    {/* Medication Coverage Details */}
                                    <div className="space-y-2">
                                      <div className="font-medium text-foreground">
                                        {t.medicationEligibility}
                                      </div>
                                      {member.eligibility.medication.status === "private_insurance" && (
                                        <Alert className="border-primary/20 bg-primary/5">
                                          <CheckCircle className="h-4 w-4 text-success" />
                                          <AlertDescription>
                                            <div className="space-y-1">
                                              <div className="font-medium">{t.privateInsuranceNote}</div>
                                              <div className="text-xs text-muted-foreground">
                                                {t.ramqNotEligible}
                                              </div>
                                            </div>
                                          </AlertDescription>
                                        </Alert>
                                      )}
                                      {member.eligibility.medication.note && 
                                       member.eligibility.medication.status !== "private_insurance" && (
                                        <div className="text-muted-foreground">
                                          {getTranslatedNote(member.eligibility.medication.note)}
                                        </div>
                                      )}
                                    </div>

                                    <div className="pt-2">
                                      <a
                                        href="https://www.ramq.gouv.qc.ca/fr/citoyens/assurance-maladie/informer-services-couverts"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
                                      >
                                        {t.learnMoreCoverage}
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="md:hidden divide-y divide-border">
                    {familyMembers.map((member) => (
                      <Collapsible
                        key={member.id}
                        open={expandedEligibility === member.id}
                        onOpenChange={(open) =>
                          setExpandedEligibility(open ? member.id : null)
                        }
                      >
                        <div className="p-4 space-y-3">
                          <div className="flex items-start justify-between">
                            <div className="space-y-1">
                              <div className="font-medium text-foreground">
                                {member.firstName} {member.lastName}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {t.relationships[member.relationship]}
                              </div>
                              {member.relationship === "self" && member.id !== "anisa" && (
                                <Badge variant="secondary" className="gap-1 text-xs">
                                  <Users className="w-3 h-3" />
                                  {t.familyRepresentative}
                                </Badge>
                              )}
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-sm text-muted-foreground">
                                {t.personalData}:
                              </span>
                              <button
                                onClick={() =>
                                  navigate(`/personal-information/${member.id}`)
                                }
                                className="flex items-center gap-2 hover:opacity-70 transition-opacity"
                              >
                                {getStatusIcon(member.personalDataStatus)}
                                <span
                                  className={cn(
                                    "text-sm underline decoration-dotted underline-offset-4",
                                    member.personalDataStatus === "complete" &&
                                      "text-success",
                                    member.personalDataStatus === "incomplete" &&
                                      "text-warning",
                                    member.personalDataStatus === "locked" &&
                                      "text-muted-foreground"
                                  )}
                                >
                                  {
                                    t.personalDataStatuses[
                                      member.personalDataStatus
                                    ]
                                  }
                                </span>
                              </button>
                            </div>

                            <div className="flex items-center justify-between">
                              <span className="text-sm text-muted-foreground">
                                {t.ramqRequest}:
                              </span>
                              <button
                                onClick={() => navigate("/ramq-application")}
                                className="hover:opacity-70 transition-opacity"
                              >
                                <Badge
                                  variant={getRamqStatusBadgeVariant(
                                    member.ramqStatus
                                  )}
                                  className="cursor-pointer"
                                >
                                  {t.ramqStatuses[member.ramqStatus]}
                                </Badge>
                              </button>
                            </div>

                            {applicationsSubmitted && member.eligibility && (
                              <>
                                <div className="flex items-center justify-between">
                                  <span className="text-sm text-muted-foreground">
                                    {t.healthEligibility}:
                                  </span>
                                  <Badge
                                    variant={
                                      member.eligibility.health.status === "eligible"
                                        ? "default"
                                        : "secondary"
                                    }
                                    className="gap-1"
                                  >
                                    {member.eligibility.health.status === "eligible" && (
                                      <CheckCircle className="w-3 h-3" />
                                    )}
                                    {t.eligibilityStatus[member.eligibility.health.status]}
                                  </Badge>
                                </div>

                                <div className="flex items-center justify-between">
                                  <span className="text-sm text-muted-foreground">
                                    {t.medicationEligibility}:
                                  </span>
                                  <Badge
                                    variant={
                                      member.eligibility.medication.status === "eligible"
                                        ? "default"
                                        : member.eligibility.medication.status === "private_insurance"
                                        ? "outline"
                                        : "secondary"
                                    }
                                    className="gap-1"
                                  >
                                    {(member.eligibility.medication.status === "eligible" ||
                                      member.eligibility.medication.status === "private_insurance") && (
                                      <CheckCircle className="w-3 h-3" />
                                    )}
                                    {t.eligibilityStatus[member.eligibility.medication.status]}
                                  </Badge>
                                </div>

                                <CollapsibleTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="w-full justify-center gap-2"
                                  >
                                    {expandedEligibility === member.id ? t.hideDetails : t.viewDetails}
                                    {expandedEligibility === member.id ? (
                                      <ChevronUp className="w-4 h-4" />
                                    ) : (
                                      <ChevronDown className="w-4 h-4" />
                                    )}
                                  </Button>
                                </CollapsibleTrigger>

                                <CollapsibleContent className="space-y-3 pt-2">
                                  <div className="text-sm space-y-3 border-t border-border pt-3">
                                    {/* Health Coverage Details */}
                                    <div className="space-y-2">
                                      <div className="font-medium text-foreground">
                                        {t.healthEligibility}
                                      </div>
                                      {member.eligibility.health.startDate && (
                                        <div className="text-muted-foreground">
                                          <span className="font-medium">
                                            {t.coverageStartDate}:
                                          </span>{" "}
                                          {member.eligibility.health.startDate.toLocaleDateString(
                                            language === "fr" ? "fr-CA" : "en-CA",
                                            { year: "numeric", month: "long", day: "numeric" }
                                          )}
                                        </div>
                                      )}
                                      {member.eligibility.health.note && (
                                        <Alert className="border-info bg-info/5">
                                          <Info className="h-4 w-4 text-info" />
                                          <AlertDescription className="text-xs">
                                            {getTranslatedNote(member.eligibility.health.note)}
                                          </AlertDescription>
                                        </Alert>
                                      )}
                                    </div>

                                    {/* Medication Coverage Details */}
                                    <div className="space-y-2">
                                      <div className="font-medium text-foreground">
                                        {t.medicationEligibility}
                                      </div>
                                      {member.eligibility.medication.status === "private_insurance" && (
                                        <Alert className="border-primary/20 bg-primary/5">
                                          <CheckCircle className="h-4 w-4 text-success" />
                                          <AlertDescription className="text-xs">
                                            <div className="space-y-1">
                                              <div className="font-medium">{t.privateInsuranceNote}</div>
                                              <div className="text-muted-foreground">
                                                {t.ramqNotEligible}
                                              </div>
                                            </div>
                                          </AlertDescription>
                                        </Alert>
                                      )}
                                      {member.eligibility.medication.note && 
                                       member.eligibility.medication.status !== "private_insurance" && (
                                        <div className="text-muted-foreground">
                                          {getTranslatedNote(member.eligibility.medication.note)}
                                        </div>
                                      )}
                                    </div>

                                    <a
                                      href="https://www.ramq.gouv.qc.ca/fr/citoyens/assurance-maladie/informer-services-couverts"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-primary hover:underline text-sm"
                                    >
                                      {t.learnMoreCoverage}
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </div>
                                </CollapsibleContent>
                              </>
                            )}

                            {member.isRepresentedBy && (
                              <div className="pt-2">
                                <Badge variant="secondary" className="gap-1 text-xs">
                                  <Users className="w-3 h-3" />
                                  {t.actingAsRepresentative}
                                </Badge>
                              </div>
                            )}
                          </div>
                        </div>
                      </Collapsible>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Manage Account */}
          <div className="bg-card rounded-lg border border-border overflow-hidden">
            <div className="p-6 border-b border-border">
              <h2 className="text-xl font-bold">{t.manageTitle}</h2>
            </div>
            <div className="divide-y divide-border">
              <Link
                to="/personal-information"
                className="flex items-center gap-4 p-6 hover:bg-accent transition-colors group"
              >
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <User className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-primary">{t.profile}</h3>
                  <p className="text-sm text-muted-foreground">{t.profileDesc}</p>
                </div>
                <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
              </Link>
              <Link
                to="/security"
                className="flex items-center gap-4 p-6 hover:bg-accent transition-colors group"
              >
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <Lock className="w-6 h-6 text-primary" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-primary">{t.security}</h3>
                  <p className="text-sm text-muted-foreground">{t.securityDesc}</p>
                </div>
                <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
              </Link>
            </div>
          </div>

          {/* Dev Controls (for testing scenarios) - Hidden by default, uncomment to show */}
          {/*
          <Card className="bg-muted/30 border-dashed">
            <div className="p-4">
              <p className="text-xs text-muted-foreground mb-3">
                Contrôles de développement (pour tester les scénarios)
              </p>
              <div className="flex gap-2 flex-wrap">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleSetHasInitiatedRequest(!hasInitiatedRequest)}
                >
                  Demande initiée: {hasInitiatedRequest ? "Oui" : "Non"}
                </Button>
                <Badge variant="secondary" className="gap-1 px-3 py-1">
                  LOA: {loaLevel?.toString() || 'N/A'} (Auto)
                </Badge>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleSetRachidHasAccount(!rachidHasAccount)}
                >
                  Rachid compte: {rachidHasAccount ? "Oui" : "Non"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleSetAnisaDataComplete(!anisaDataComplete)}
                >
                  Données Anisa: {anisaDataComplete ? "Complètes" : "Incomplètes"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleSetApplicationsSubmitted(!applicationsSubmitted)}
                >
                  Dossiers déposés: {applicationsSubmitted ? "Oui" : "Non"}
                </Button>
              </div>
            </div>
          </Card>
          */}
        </div>
      </main>
      <Footer />

      {/* Omnichannel chat bubble - hidden during loading, shown once data is ready */}
      {!hasDraftCase && !isLoadingContactData && !isLoadingFamilyData && !isLoadingPermissions && (
        <ChatBubble
          onNavigateToMessaging={() => setActiveTab("messaging")}
          isOpen={chatIsOpen}
          setIsOpen={setChatIsOpen}
          isMinimized={chatIsMinimized}
          setIsMinimized={setChatIsMinimized}
          contactData={chatBubbleContactData}
          appointments={appointments}
        />
      )}

      {/* Consent Settings Dialog */}
      {showConsentSettings && contactData && (
        <Dialog open={showConsentSettings} onOpenChange={setShowConsentSettings}>
          <DialogContent className="sm:max-w-[700px] max-h-[80vh] overflow-y-auto">
            <DialogTitle className="sr-only">
              {language === 'fr' ? 'Gestion du consentement familial' : 'Family Consent Management'}
            </DialogTitle>
            <ConsentSettings
              families={familyConsents}
              onConsentUpdated={() => {
                // Reload page to refresh contact data
                window.location.reload();
              }}
              language={language}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default Dashboard;
