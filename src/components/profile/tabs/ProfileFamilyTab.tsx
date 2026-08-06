import { useState, useEffect, useMemo } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useMultipleFamilyMembers } from "@/hooks/use-family-members";
import { updateMemberRepresentative } from "@/services/familyDataService";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Users,
  User,
  Lock,
  Shield,
  CheckCircle,
  AlertTriangle,
  Eye,
  Edit,
  UserMinus,
  UserPlus,
  LogOut,
  Crown,
  HandshakeIcon,
  Info,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Mail,
  Phone,
  Calendar as CalendarIcon,
  FileText,
  Paperclip,
  CreditCard
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { NormalizedContactData } from "@/types/contact";
import type { FamilyMemberData } from "@/services/familyDataService";
import { CASE_STATUS } from "@/constants/dynamics-choices";
import { getConsentDisplay, canViewFullMemberData, type ConsentLevel } from "@/services/consentService";
import { ConsentDialog } from "@/components/ConsentDialog";
import { usePermissions } from "@/hooks/use-permissions";
import { logger } from "@/lib/logger";

interface FamilyMember {
  id: string;
  contactId: string; // The actual Dynamics contact ID
  familyId?: string; // The family ID this member belongs to
  firstName: string;
  lastName: string;
  relationship: "self" | "spouse" | "child";
  roleInFamily?: string; // Actual role name from Dynamics (e.g., "Titulaire", "Conjoint", "Enfant")
  hasOwnAccount: boolean;
  personalDataStatus: "complete" | "incomplete" | "locked";
  ramqStatus: "not_started" | "in_progress" | "under_review" | "active" | "waiting_period";
  isFamilyRepresentative: boolean;
  age?: number;
  consentLevel?: ConsentLevel; // Consent level for family representatives
}

type DialogType =
  | "remove_rep"
  | "leave_family"
  | "request_rep"
  | "add_rep"
  | "transfer_rep"
  | "revoke_own_rep";

interface ProfileFamilyTabProps {
  simulatedUser?: string;
  contactData?: NormalizedContactData;
}

export const ProfileFamilyTab = ({ simulatedUser = "self", contactData }: ProfileFamilyTabProps) => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { filterVisible, isHidden, canView, canEdit } = usePermissions();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState<DialogType>("remove_rep");
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [selectedTargetMember, setSelectedTargetMember] = useState<string>("");
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [isUpdating, setIsUpdating] = useState(false);

  // Consent dialog state for when a new rep is added
  const [showConsentForNewRep, setShowConsentForNewRep] = useState(false);
  const [newRepName, setNewRepName] = useState<string>("");

  // Map coverage type code to display name
  const getCoverageTypeName = (typeCode?: number): string => {
    if (typeCode === 951780000) return language === "fr" ? "Maladie" : "Health";
    if (typeCode === 951780001) return language === "fr" ? "Médicament" : "Medication";
    if (typeCode === 951780002) return language === "fr" ? "Couverture privée" : "Private coverage";
    return language === "fr" ? "Couverture" : "Coverage";
  };

  // Helper function to get status display info from status code
  const getStatusInfo = (statuscode: number): {
    labelFr: string;
    labelEn: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    isWarning?: boolean;
  } => {
    switch (statuscode) {
      // Success/Completed states
      case CASE_STATUS.AUTORISE: // 5
        return { labelFr: "Autorisée", labelEn: "Authorized", variant: "default" };
      case CASE_STATUS.INFORMATIONS_FOURNIES: // 1000
        return { labelFr: "Informations fournies", labelEn: "Information Provided", variant: "secondary" };

      // In Progress states
      case CASE_STATUS.OUVERTURE_NOUVEAU_DOSSIER: // 1
        return { labelFr: "Nouveau dossier", labelEn: "New File", variant: "secondary" };
      case CASE_STATUS.EN_TRAITEMENT: // 2
        return { labelFr: "En traitement", labelEn: "Processing", variant: "secondary" };
      case CASE_STATUS.RECHERCHE_EN_COURS: // 4
        return { labelFr: "Recherche en cours", labelEn: "Research in Progress", variant: "secondary" };

      // Waiting/Warning states
      case CASE_STATUS.EN_ATTENTE_INFO_COMPLEMENTAIRE: // 3
        return { labelFr: "En attente d'information", labelEn: "Awaiting Information", variant: "outline", isWarning: true };

      // Failed/Cancelled states
      case CASE_STATUS.NON_AUTORISE: // 6
        return { labelFr: "Non-autorisée", labelEn: "Not Authorized", variant: "destructive" };
      case CASE_STATUS.ANNULEE_RAMQ: // 2000
        return { labelFr: "Annulée - RAMQ", labelEn: "Cancelled - RAMQ", variant: "destructive" };
      case CASE_STATUS.ANNULEE_CLIENT: // 951780001
        return { labelFr: "Annulée - Client", labelEn: "Cancelled - Client", variant: "destructive" };

      default:
        return { labelFr: "Statut inconnu", labelEn: "Unknown Status", variant: "outline" };
    }
  };

  // Get demande status for a family member (shows most critical status)
  const getDemandeStatus = (memberId: string): {
    status: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    isWarning?: boolean;
  } => {
    const memberData = detailedMemberData[memberId];
    const incidents = Array.isArray(memberData?.incidents) ? memberData.incidents : [];

    if (incidents.length === 0) {
      return {
        status: language === "fr" ? "Aucune" : "None",
        variant: "outline"
      };
    }

    // Priority order: Authorized > Cancelled/Refused > In Progress > Waiting > Info Provided
    const hasAuthorized = incidents.find((inc: any) => inc.statuscode === CASE_STATUS.AUTORISE);
    const hasCancelled = incidents.find((inc: any) =>
      inc.statuscode === CASE_STATUS.NON_AUTORISE ||
      inc.statuscode === CASE_STATUS.ANNULEE_RAMQ ||
      inc.statuscode === CASE_STATUS.ANNULEE_CLIENT
    );
    const hasInProgress = incidents.find((inc: any) =>
      inc.statuscode === CASE_STATUS.OUVERTURE_NOUVEAU_DOSSIER ||
      inc.statuscode === CASE_STATUS.EN_TRAITEMENT ||
      inc.statuscode === CASE_STATUS.RECHERCHE_EN_COURS
    );
    const hasWaiting = incidents.find((inc: any) => inc.statuscode === CASE_STATUS.EN_ATTENTE_INFO_COMPLEMENTAIRE);
    const hasInfoProvided = incidents.find((inc: any) => inc.statuscode === CASE_STATUS.INFORMATIONS_FOURNIES);

    // Return the most critical status
    const mostCritical = hasAuthorized || hasCancelled || hasInProgress || hasWaiting || hasInfoProvided;

    if (mostCritical) {
      const statusInfo = getStatusInfo(mostCritical.statuscode);
      return {
        status: language === "fr" ? statusInfo.labelFr : statusInfo.labelEn,
        variant: statusInfo.variant,
        isWarning: statusInfo.isWarning
      };
    }

    return {
      status: language === "fr" ? "Aucune" : "None",
      variant: "outline"
    };
  };

  // Get coverage statuses for a family member - returns both Maladie and Médicament
  const getCoverageStatuses = (memberId: string) => {
    const memberData = detailedMemberData[memberId];

    // Try to get coverages from member data first
    // Filter out inactive private coverage (type 951780002 = private, statecode 1 = inactive)
    let coverages = Array.isArray(memberData?.coverages)
      ? memberData.coverages.filter((cov: any) =>
          cov.vos_typedecouverture !== undefined &&
          cov.vos_typedecouverture !== null &&
          !(cov.vos_typedecouverture === 951780002 && cov.statecode === 1)
        )
      : [];

    // If no coverages in member data and this is the main contact, use contactData coverages
    if (coverages.length === 0 && memberData?.contactId === contactData?.contactId) {
      coverages = Array.isArray(contactData?.coverages)
        ? contactData.coverages.filter((cov: any) =>
            cov.vos_typedecouverture !== undefined &&
            cov.vos_typedecouverture !== null &&
            !(cov.vos_typedecouverture === 951780002 && cov.statecode === 1)
          )
        : [];
    }

    // Deduplicate coverages by vos_couvertureid (same logic as Coverage tab)
    const uniqueCoverages = coverages.filter((cov: any, index: number, self: any[]) =>
      index === self.findIndex((c: any) => c.vos_couvertureid === cov.vos_couvertureid)
    );

    if (uniqueCoverages.length === 0) {
      return [];
    }

    // Map each coverage to its type and status
    return uniqueCoverages.map((cov: any) => {
      const type = cov.vos_typedecouverture;
      const typeName = getCoverageTypeName(type);

      // Determine status and variant
      // Status codes from Dynamics:
      // 951780001 = Admissible - Couvert (Eligible - Covered)
      // 951780000 = Admissible - Non couvert / En carence (Eligible - Not covered / Waiting period)
      // statecode 1 = Inactive
      // Other values = Non admissible (Not eligible)
      let status: string;
      let variant: "default" | "secondary" | "destructive" | "outline";
      let isWaiting = false;

      if (cov.statuscode === 951780001) {
        // Admissible - Couvert (Covered)
        status = language === "fr" ? "Actif" : "Active";
        variant = "default";
      } else if (cov.statuscode === 951780000) {
        // Admissible - Non couvert (carence en cours / waiting period)
        status = language === "fr" ? "En carence" : "Waiting";
        variant = "secondary";
        isWaiting = true;
      } else if (cov.statecode === 1) {
        // Inactive coverage
        status = language === "fr" ? "Inactif" : "Inactive";
        variant = "outline";
      } else {
        // Non admissible - Non couvert (Not eligible)
        status = language === "fr" ? "Non admissible" : "Not eligible";
        variant = "outline";
      }

      return {
        type: typeName,
        status,
        variant,
        isWaiting, // Flag to apply yellow styling
        coverageId: cov.vos_couvertureid
      };
    });
  };

  // Get initial family IDs from contactData
  // This is just the starting point - we'll discover more families after fetching detailed data
  const initialFamilyIds = useMemo(() => {
    if (!contactData) return [];
    const ids = new Set<string>();

    // Extract from familyMembers
    if (contactData.familyMembers) {
      contactData.familyMembers.forEach(member => {
        if (member.vos_famille) {
          ids.add(member.vos_famille);
        }
      });
    }

    // ALSO extract from incidents - user might have incidents in other families
    if (contactData.incidents) {
      contactData.incidents.forEach(incident => {
        // Check for _vos_famille_value in the incident
        const famId = (incident as any)._vos_famille_value;
        if (famId) {
          ids.add(famId);
        }
      });
    }

    const familyIdArray = Array.from(ids);
    return familyIdArray;
  }, [contactData]);

  // For backward compatibility, get the "main" family
  const familyName = contactData?.familyMembers[0]?.vos_famillename || "";
  const familyId = contactData?.familyMembers[0]?.vos_famille || "";

  // Fetch detailed family members data for ALL families the user is part of
  // Uses initialFamilyIds directly (from contactData) - no transitive discovery
  const { familyMembers: detailedFamilyMembers, isLoading: isLoadingFamilyMembers, isError: isFamilyMembersError, refetch: refetchFamilyMembers } = useMultipleFamilyMembers(initialFamilyIds, initialFamilyIds.length > 0);

  // Map role numeric values to labels
  const getRoleLabel = (roleValue: string): string => {
    const roleMapping: Record<string, { fr: string; en: string }> = {
      '951780000': { fr: 'Parent', en: 'Parent' },
      '951780001': { fr: 'Tuteur légal', en: 'Legal Guardian' },
      '951780002': { fr: 'Enfant', en: 'Child' },
      '951780003': { fr: 'Représentant autorisé', en: 'Authorized Representative' },
      '951780004': { fr: 'Conjoint du parent', en: "Parent's Spouse" },
    };

    const role = roleMapping[roleValue];
    if (role) {
      return language === 'fr' ? role.fr : role.en;
    }
    return roleValue; // Return the value as-is if not found
  };

  // Calculate age from birthdate
  const calculateAge = (birthdate?: string): number | undefined => {
    if (!birthdate) return undefined;
    const today = new Date();
    const birth = new Date(birthdate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  // Map incident status to RAMQ status
  const getRAMQStatusFromIncidents = (incidents: any[]): FamilyMember['ramqStatus'] => {
    if (!incidents || incidents.length === 0) return "not_started";

    // Get the most recent incident
    const latestIncident = incidents[0];
    const statuscode = latestIncident.statuscode;

    // Map all possible status codes
    if (statuscode === CASE_STATUS.AUTORISE) return "active"; // 5 - Autorisée
    if (statuscode === CASE_STATUS.INFORMATIONS_FOURNIES) return "active"; // 1000 - Informations fournies
    if (statuscode === CASE_STATUS.RECHERCHE_EN_COURS || statuscode === CASE_STATUS.EN_TRAITEMENT) return "under_review"; // 4, 2
    if (statuscode === CASE_STATUS.OUVERTURE_NOUVEAU_DOSSIER) return "in_progress"; // 1
    if (statuscode === CASE_STATUS.EN_ATTENTE_INFO_COMPLEMENTAIRE) return "waiting_period"; // 3
    if (statuscode === CASE_STATUS.NON_AUTORISE || statuscode === CASE_STATUS.ANNULEE_RAMQ || statuscode === CASE_STATUS.ANNULEE_CLIENT) {
      return "not_started"; // 6, 2000, 951780001 - Cancelled/Refused
    }
    return "waiting_period";
  };

  // Fallback to contactData family members if detailed data is not available
  const fallbackFamilyMembers: FamilyMember[] = (contactData?.familyMembers || [])
    .filter((member) => {
      return member.vos_contactname && member.vos_contactname.trim() !== '';
    })
    .map((member) => {
      const isMainContact = member.vos_contact === contactData?.contactId;
      const getRAMQStatus = (contactId: string): FamilyMember['ramqStatus'] => {
        const incident = contactData?.incidents.find(inc => inc.customerid === contactId);
        if (!incident) return "not_started";
        const statuscode = incident.statuscode;

        // Map all possible status codes
        if (statuscode === CASE_STATUS.AUTORISE) return "active"; // 5 - Autorisée
        if (statuscode === CASE_STATUS.INFORMATIONS_FOURNIES) return "active"; // 1000 - Informations fournies
        if (statuscode === CASE_STATUS.RECHERCHE_EN_COURS || statuscode === CASE_STATUS.EN_TRAITEMENT) return "under_review"; // 4, 2
        if (statuscode === CASE_STATUS.OUVERTURE_NOUVEAU_DOSSIER) return "in_progress"; // 1
        if (statuscode === CASE_STATUS.EN_ATTENTE_INFO_COMPLEMENTAIRE) return "waiting_period"; // 3
        if (statuscode === CASE_STATUS.NON_AUTORISE || statuscode === CASE_STATUS.ANNULEE_RAMQ || statuscode === CASE_STATUS.ANNULEE_CLIENT) {
          return "not_started"; // 6, 2000, 951780001 - Cancelled/Refused
        }
        return "waiting_period";
      };

      return {
        id: member.vos_membrefamilleid || member.vos_contact,
        contactId: member.vos_contact,
        firstName: member.vos_contactname?.split(' ')[0] || "",
        lastName: member.vos_contactname?.split(' ').slice(1).join(' ') || "",
        relationship: "self" as const,
        roleInFamily: member.vos_roledanslafamillename || "",
        hasOwnAccount: isMainContact,
        personalDataStatus: "complete" as const,
        ramqStatus: getRAMQStatus(member.vos_contact),
        isFamilyRepresentative: member.vos_profilacces === 951780001,
        age: isMainContact ? calculateAge(contactData?.birthdate) : undefined,
      };
    });

  // Start with empty array to show loading state
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [hasLoadedDetailedData, setHasLoadedDetailedData] = useState(false);
  // Store full detailed data for accordion views
  const [detailedMemberData, setDetailedMemberData] = useState<Record<string, FamilyMemberData>>({});

  // Update family members when detailed data is loaded OR use fallback if error
  useEffect(() => {
    if (detailedFamilyMembers.length > 0) {
      // Store full detailed data indexed by memberId
      const detailedDataMap: Record<string, FamilyMemberData> = {};
      detailedFamilyMembers.forEach(member => {
        detailedDataMap[member.memberId] = member;
      });
      setDetailedMemberData(detailedDataMap);

      const updatedMembers = detailedFamilyMembers.map((member) => {
        const isMainContact = member.contactId === contactData?.contactId;
        const age = calculateAge(member.contact.birthdate);

        // Ensure incidents is an array
        const incidents = Array.isArray(member.incidents) ? member.incidents : [];

        return {
          id: member.memberId,
          contactId: member.contactId,
          familyId: member.familyId, // Include the extracted family ID
          firstName: member.contact.fullName?.split(' ')[0] || "",
          lastName: member.contact.fullName?.split(' ').slice(1).join(' ') || "",
          relationship: "self" as const,
          roleInFamily: getRoleLabel(member.role || ""),
          hasOwnAccount: isMainContact,
          personalDataStatus: "complete" as const,
          ramqStatus: getRAMQStatusFromIncidents(incidents),
          isFamilyRepresentative: Boolean(member.isRepresentative) || member.status === 951780001,
          age: age,
        };
      });
      setFamilyMembers(updatedMembers);
      setHasLoadedDetailedData(true);
    } else if (isFamilyMembersError && !hasLoadedDetailedData) {
      // If there was an error and we haven't loaded detailed data yet, use fallback
      setFamilyMembers(fallbackFamilyMembers);
      setHasLoadedDetailedData(true);
    }
  }, [detailedFamilyMembers, isFamilyMembersError, contactData?.contactId, isLoadingFamilyMembers]);

  // Get current user based on simulation (find the member that matches the main contact)
  // NOTE: Use contactId for matching because the same contact can have multiple ids (one per family)
  const mainContactMember = familyMembers.find(m => m.hasOwnAccount);
  const currentUserContactId = simulatedUser === "self" ? (mainContactMember?.contactId || "") :
                               (familyMembers.find(m => m.id === simulatedUser)?.contactId || simulatedUser);
  const currentUser = mainContactMember; // For backward compatibility with single-family logic
  
  // Helper functions for representative eligibility
  const isEligibleForRepresentative = (member: FamilyMember) => {
    return member.age !== undefined && member.age >= 18 && 
           (member.relationship === "self" || member.relationship === "spouse");
  };
  
  const eligibleMembers = familyMembers.filter(isEligibleForRepresentative);
  const currentRepresentatives = familyMembers.filter(m => m.isFamilyRepresentative);
  const nonRepresentativeEligible = eligibleMembers.filter(m => !m.isFamilyRepresentative);

  const content = {
    fr: {
      familySituation: "Votre situation familiale RAMQ",
      familyDesc: "Vue d'ensemble de votre cellule familiale et des demandes de couverture associées.",
      member: "Membre",
      roleInFamily: "Rôle dans la famille",
      relationship: "Lien familial",
      demande: "Demande",
      couverture: "Couverture",
      ramqRequest: "Demande RAMQ",
      representative: "Représentant familial",
      actions: "Actions",
      relationships: {
        self: "Titulaire",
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
        in_progress: "En cours",
        under_review: "En révision",
        active: "Active",
        waiting_period: "En carence",
      },
      yes: "Oui",
      no: "Non",
      viewDetails: "Voir",
      editData: "Modifier",
      
      // Representative management
      repManagement: "Gestion des représentants familiaux",
      repManagementDesc: "Les représentants familiaux peuvent gérer les demandes et les données des membres de la cellule familiale.",
      currentReps: "Représentant(s) actuel(s)",
      eligibleMembers: "Membres éligibles",
      eligibleDesc: "Les conjoints et titulaires majeurs (18+) peuvent être représentants familiaux.",
      
      requestRep: "Demander le rôle de représentant",
      addRep: "Ajouter un représentant",
      transferRep: "Transférer le rôle",
      revokeOwnRep: "Renoncer à mon rôle",
      removeRepresentative: "Retirer le rôle de représentant",
      leaveFamily: "Quitter la famille",
      
      // Dialog titles and descriptions
      dialogRemoveRepTitle: "Retirer un représentant familial",
      dialogRemoveRepDesc: "Voulez-vous retirer le rôle de représentant familial à",
      dialogLeaveFamilyTitle: "Quitter la cellule familiale",
      dialogLeaveFamilyDesc: "Êtes-vous sûr de vouloir quitter cette cellule familiale? Cette action est irréversible.",
      
      dialogRequestRepTitle: "Demander le rôle de représentant familial",
      dialogRequestRepDesc: "En tant que conjoint majeur, vous pouvez demander à devenir représentant familial. Cette demande sera soumise pour approbation.",
      dialogRequestRepNote: "Note: En tant que représentant familial, vous pourrez gérer les demandes RAMQ et les données personnelles des membres de votre cellule familiale qui n'ont pas leur propre compte.",
      
      dialogAddRepTitle: "Ajouter un représentant familial",
      dialogAddRepDesc: "Sélectionnez un membre éligible à ajouter comme représentant familial:",
      
      dialogTransferRepTitle: "Transférer le rôle de représentant",
      dialogTransferRepDesc: "Transférez votre rôle de représentant familial à un autre membre éligible. Vous perdrez vos droits de gestion.",
      dialogTransferRepWarning: "Attention: Après le transfert, vous ne pourrez plus gérer les demandes et données des autres membres de la famille.",
      
      dialogRevokeOwnRepTitle: "Renoncer au rôle de représentant",
      dialogRevokeOwnRepDesc: "Êtes-vous sûr de vouloir renoncer à votre rôle de représentant familial?",
      dialogRevokeOwnRepWarning: "Vous perdrez la capacité de gérer les demandes et données des autres membres de la famille.",
      
      selectMember: "Sélectionner un membre",
      cancel: "Annuler",
      confirm: "Confirmer",
      submitRequest: "Soumettre la demande",
      transfer: "Transférer",
      revoke: "Renoncer",
      
      // Toast messages
      toastRequestSent: "Demande envoyée",
      toastRequestSentDesc: "Votre demande pour devenir représentant familial a été soumise.",
      toastRepAdded: "Représentant ajouté",
      toastRepAddedDesc: "a été ajouté comme représentant familial.",
      toastRepTransferred: "Rôle transféré",
      toastRepTransferredDesc: "Le rôle de représentant familial a été transféré à",
      toastRepRevoked: "Rôle retiré",
      toastRepRevokedDesc: "Vous n'êtes plus représentant familial.",
      toastRepRemoved: "Représentant retiré",
      toastRepRemovedDesc: "n'est plus représentant familial.",
      
      you: "(vous)",
      
      noOtherEligible: "Aucun autre membre éligible disponible.",
      mustHaveOneRep: "La cellule familiale doit avoir au moins un représentant.",
    },
    en: {
      familySituation: "Your RAMQ Family Situation",
      familyDesc: "Overview of your family unit and associated coverage applications.",
      member: "Member",
      roleInFamily: "Role in Family",
      relationship: "Family Relationship",
      demande: "Application",
      couverture: "Coverage",
      ramqRequest: "RAMQ Application",
      representative: "Family Representative",
      actions: "Actions",
      relationships: {
        self: "Account Holder",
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
        in_progress: "In Progress",
        under_review: "Under Review",
        active: "Active",
        waiting_period: "Waiting Period",
      },
      yes: "Yes",
      no: "No",
      viewDetails: "View",
      editData: "Edit",
      
      // Representative management
      repManagement: "Family Representative Management",
      repManagementDesc: "Family representatives can manage applications and data for family unit members.",
      currentReps: "Current Representative(s)",
      eligibleMembers: "Eligible Members",
      eligibleDesc: "Adult spouses and account holders (18+) can be family representatives.",
      
      requestRep: "Request representative role",
      addRep: "Add a representative",
      transferRep: "Transfer role",
      revokeOwnRep: "Renounce my role",
      removeRepresentative: "Remove representative role",
      leaveFamily: "Leave family",
      
      // Dialog titles and descriptions
      dialogRemoveRepTitle: "Remove Family Representative",
      dialogRemoveRepDesc: "Do you want to remove the family representative role from",
      dialogLeaveFamilyTitle: "Leave Family Unit",
      dialogLeaveFamilyDesc: "Are you sure you want to leave this family unit? This action is irreversible.",
      
      dialogRequestRepTitle: "Request Family Representative Role",
      dialogRequestRepDesc: "As an adult spouse, you can request to become a family representative. This request will be submitted for approval.",
      dialogRequestRepNote: "Note: As a family representative, you will be able to manage RAMQ applications and personal data for family members who do not have their own account.",
      
      dialogAddRepTitle: "Add a Family Representative",
      dialogAddRepDesc: "Select an eligible member to add as family representative:",
      
      dialogTransferRepTitle: "Transfer Representative Role",
      dialogTransferRepDesc: "Transfer your family representative role to another eligible member. You will lose your management rights.",
      dialogTransferRepWarning: "Warning: After the transfer, you will no longer be able to manage applications and data for other family members.",
      
      dialogRevokeOwnRepTitle: "Renounce Representative Role",
      dialogRevokeOwnRepDesc: "Are you sure you want to renounce your family representative role?",
      dialogRevokeOwnRepWarning: "You will lose the ability to manage applications and data for other family members.",
      
      selectMember: "Select a member",
      cancel: "Cancel",
      confirm: "Confirm",
      submitRequest: "Submit request",
      transfer: "Transfer",
      revoke: "Renounce",
      
      // Toast messages
      toastRequestSent: "Request Sent",
      toastRequestSentDesc: "Your request to become a family representative has been submitted.",
      toastRepAdded: "Representative Added",
      toastRepAddedDesc: "has been added as family representative.",
      toastRepTransferred: "Role Transferred",
      toastRepTransferredDesc: "The family representative role has been transferred to",
      toastRepRevoked: "Role Removed",
      toastRepRevokedDesc: "You are no longer a family representative.",
      toastRepRemoved: "Representative Removed",
      toastRepRemovedDesc: "is no longer a family representative.",
      
      you: "(you)",
      
      noOtherEligible: "No other eligible members available.",
      mustHaveOneRep: "The family unit must have at least one representative.",
    },
  };

  const t = content[language];

  const getStatusIcon = (status: FamilyMember["personalDataStatus"]) => {
    switch (status) {
      case "complete":
        return <CheckCircle className="w-4 h-4 text-success" />;
      case "incomplete":
        return <AlertTriangle className="w-4 h-4 text-warning" />;
      case "locked":
        return <Lock className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getRamqStatusVariant = (status: FamilyMember["ramqStatus"]): "default" | "secondary" | "outline" | "destructive" => {
    switch (status) {
      case "active":
        return "default";
      case "waiting_period":
      case "under_review":
        return "secondary";
      default:
        return "outline";
    }
  };

  // Dialog openers
  const openDialog = (type: DialogType, member?: FamilyMember) => {
    setDialogType(type);
    setSelectedMember(member || null);
    setSelectedTargetMember("");
    setDialogOpen(true);
  };

  // Action handlers
  const handleConfirmAction = async () => {
    const targetMember = familyMembers.find(m => m.id === selectedTargetMember);

    setIsUpdating(true);

    try {
      switch (dialogType) {
        case "request_rep":
          toast({
            title: t.toastRequestSent,
            description: t.toastRequestSentDesc,
          });
          break;

        case "add_rep":
          if (targetMember) {
            // Call the Flow to update the member
            await updateMemberRepresentative(targetMember.id, true);

            // Update local state optimistically
            setFamilyMembers(prev => prev.map(m =>
              m.id === targetMember.id ? { ...m, isFamilyRepresentative: true } : m
            ));

            // Refetch to ensure data is in sync
            await refetchFamilyMembers();

            toast({
              title: t.toastRepAdded,
              description: `${targetMember.firstName} ${t.toastRepAddedDesc}`,
            });

            // Show consent dialog for the current rep to give consent to the new rep
            setNewRepName(`${targetMember.firstName} ${targetMember.lastName}`.trim());
            setShowConsentForNewRep(true);
          }
          break;

        case "transfer_rep":
          if (targetMember && currentUser) {
            // Call the Flow to update both members
            await updateMemberRepresentative(currentUser.id, false);
            await updateMemberRepresentative(targetMember.id, true);

            // Update local state optimistically
            setFamilyMembers(prev => prev.map(m => {
              if (m.id === currentUser.id) return { ...m, isFamilyRepresentative: false };
              if (m.id === targetMember.id) return { ...m, isFamilyRepresentative: true };
              return m;
            }));

            // Refetch to ensure data is in sync
            await refetchFamilyMembers();

            toast({
              title: t.toastRepTransferred,
              description: `${t.toastRepTransferredDesc} ${targetMember.firstName}.`,
            });
          }
          break;

        case "revoke_own_rep":
          if (currentUser && currentRepresentatives.length > 1) {
            // Call the Flow to update the member
            await updateMemberRepresentative(currentUser.id, false);

            // Update local state optimistically
            setFamilyMembers(prev => prev.map(m =>
              m.id === currentUser.id ? { ...m, isFamilyRepresentative: false } : m
            ));

            // Refetch to ensure data is in sync
            await refetchFamilyMembers();

            toast({
              title: t.toastRepRevoked,
              description: t.toastRepRevokedDesc,
            });
          }
          break;

        case "remove_rep":
          if (selectedMember) {
            // Call the Flow to update the member
            await updateMemberRepresentative(selectedMember.id, false);

            // Update local state optimistically
            setFamilyMembers(prev => prev.map(m =>
              m.id === selectedMember.id ? { ...m, isFamilyRepresentative: false } : m
            ));

            // Refetch to ensure data is in sync
            await refetchFamilyMembers();

            toast({
              title: t.toastRepRemoved,
              description: `${selectedMember.firstName} ${t.toastRepRemovedDesc}`,
            });
          }
          break;

        case "leave_family":
          // Handle leave family
          break;
      }
    } catch (error) {
      logger.error('Error updating representative status:', error);
      toast({
        title: language === "fr" ? "Erreur" : "Error",
        description: language === "fr"
          ? "Une erreur s'est produite lors de la mise à jour du représentant."
          : "An error occurred while updating the representative.",
        variant: "destructive",
      });
    } finally {
      setIsUpdating(false);
      setDialogOpen(false);
      setSelectedMember(null);
      setSelectedTargetMember("");
    }
  };

  // Group family members by family ID for multi-family support
  const familyGroups = useMemo(() => {
    // Group members by their familyId
    const grouped = new Map<string, FamilyMember[]>();

    familyMembers.forEach(member => {
      const fId = member.familyId || familyId || 'unknown';

      if (!grouped.has(fId)) {
        grouped.set(fId, []);
      }

      grouped.get(fId)!.push(member);
    });

    // Convert to array format with family names
    const result: Array<{ familyId: string; familyName: string; members: FamilyMember[] }> = [];

    grouped.forEach((members, fId) => {
      // Strategy 1: Try to get family name from contactData.familyMembers
      let fName = "";
      if (contactData?.familyMembers) {
        const matchingFamilyMember = contactData.familyMembers.find(
          fm => fm.vos_famille === fId
        );
        if (matchingFamilyMember?.vos_famillename) {
          fName = matchingFamilyMember.vos_famillename;
        }
      }

      // Strategy 2: If not found, try to extract from incidents in detailedMemberData
      if (!fName) {
        // Look through all members in this family group
        for (const member of members) {
          const memberData = detailedMemberData[member.id];
          if (memberData && Array.isArray(memberData.incidents)) {
            // Find an incident that belongs to this family
            const incident = memberData.incidents.find((inc: any) => inc._vos_famille_value === fId);
            if (incident) {
              // Extract the formatted family name from OData
              const formattedName = (incident as any)['_vos_famille_value@OData.Community.Display.V1.FormattedValue'];
              if (formattedName) {
                fName = formattedName;
                break;
              }
            }
          }
        }
      }

      // Strategy 3: Fallback to generic name if still not found
      if (!fName) {
        fName = `${language === "fr" ? "Famille" : "Family"} ${fId.substring(0, 8)}`;
      }

      // Filter out hidden members (backend permission = 'none')
      const visibleMembers = filterVisible(members);

      result.push({
        familyId: fId,
        familyName: fName,
        members: visibleMembers,
      });
    });

    return result;
  }, [familyMembers, familyId, familyName, language, contactData?.familyMembers, detailedMemberData, filterVisible]);

  // Global Permissions (not family-specific)
  // NOTE: Representative permissions are calculated PER FAMILY inside the familyGroups.map() loop
  const canCurrentUserLeaveFamily = currentUser && currentUser.age && currentUser.age >= 18;

  // Render dialog content based on type
  const renderDialogContent = () => {
    switch (dialogType) {
      case "request_rep":
        return (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <HandshakeIcon className="w-5 h-5 text-primary" />
                {t.dialogRequestRepTitle}
              </DialogTitle>
              <DialogDescription>{t.dialogRequestRepDesc}</DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>{t.dialogRequestRepNote}</AlertDescription>
              </Alert>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isUpdating}>
                {t.cancel}
              </Button>
              <Button onClick={handleConfirmAction} disabled={isUpdating}>
                {isUpdating && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
                {t.submitRequest}
              </Button>
            </DialogFooter>
          </>
        );
        
      case "add_rep":
        return (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-primary" />
                {t.dialogAddRepTitle}
              </DialogTitle>
              <DialogDescription>{t.dialogAddRepDesc}</DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <RadioGroup value={selectedTargetMember} onValueChange={setSelectedTargetMember}>
                {nonRepresentativeEligible.map(member => (
                  <div key={member.id} className="flex items-center space-x-3 border border-border rounded-lg p-3 hover:bg-muted/50">
                    <RadioGroupItem value={member.id} id={`add-${member.id}`} />
                    <Label htmlFor={`add-${member.id}`} className="flex-1 cursor-pointer">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-primary" />
                        <span className="font-medium">{member.firstName} {member.lastName}</span>
                        <Badge variant="outline" className="text-xs">
                          {t.relationships[member.relationship]}
                        </Badge>
                      </div>
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isUpdating}>
                {t.cancel}
              </Button>
              <Button onClick={handleConfirmAction} disabled={!selectedTargetMember || isUpdating}>
                {isUpdating && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
                {t.confirm}
              </Button>
            </DialogFooter>
          </>
        );
        
      case "transfer_rep":
        return (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <HandshakeIcon className="w-5 h-5 text-warning" />
                {t.dialogTransferRepTitle}
              </DialogTitle>
              <DialogDescription>{t.dialogTransferRepDesc}</DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-4">
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{t.dialogTransferRepWarning}</AlertDescription>
              </Alert>
              <RadioGroup value={selectedTargetMember} onValueChange={setSelectedTargetMember}>
                {nonRepresentativeEligible.map(member => (
                  <div key={member.id} className="flex items-center space-x-3 border border-border rounded-lg p-3 hover:bg-muted/50">
                    <RadioGroupItem value={member.id} id={`transfer-${member.id}`} />
                    <Label htmlFor={`transfer-${member.id}`} className="flex-1 cursor-pointer">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-primary" />
                        <span className="font-medium">{member.firstName} {member.lastName}</span>
                        <Badge variant="outline" className="text-xs">
                          {t.relationships[member.relationship]}
                        </Badge>
                      </div>
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isUpdating}>
                {t.cancel}
              </Button>
              <Button variant="destructive" onClick={handleConfirmAction} disabled={!selectedTargetMember || isUpdating}>
                {isUpdating && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
                {t.transfer}
              </Button>
            </DialogFooter>
          </>
        );
        
      case "revoke_own_rep":
        return (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserMinus className="w-5 h-5 text-destructive" />
                {t.dialogRevokeOwnRepTitle}
              </DialogTitle>
              <DialogDescription>{t.dialogRevokeOwnRepDesc}</DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{t.dialogRevokeOwnRepWarning}</AlertDescription>
              </Alert>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isUpdating}>
                {t.cancel}
              </Button>
              <Button variant="destructive" onClick={handleConfirmAction} disabled={isUpdating}>
                {isUpdating && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
                {t.revoke}
              </Button>
            </DialogFooter>
          </>
        );
        
      case "remove_rep":
        return (
          <>
            <DialogHeader>
              <DialogTitle>{t.dialogRemoveRepTitle}</DialogTitle>
              <DialogDescription>
                {t.dialogRemoveRepDesc} {selectedMember?.firstName}?
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isUpdating}>
                {t.cancel}
              </Button>
              <Button onClick={handleConfirmAction} disabled={isUpdating}>
                {isUpdating && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
                {t.confirm}
              </Button>
            </DialogFooter>
          </>
        );

      case "leave_family":
        return (
          <>
            <DialogHeader>
              <DialogTitle>{t.dialogLeaveFamilyTitle}</DialogTitle>
              <DialogDescription>{t.dialogLeaveFamilyDesc}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isUpdating}>
                {t.cancel}
              </Button>
              <Button variant="destructive" onClick={handleConfirmAction} disabled={isUpdating}>
                {isUpdating && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
                {t.confirm}
              </Button>
            </DialogFooter>
          </>
        );
        
      default:
        return null;
    }
  };

  // Show loading state while fetching detailed family data
  if (isLoadingFamilyMembers) {
    return (
      <div className="flex items-center justify-center py-8">
        <RefreshCw className="w-6 h-6 animate-spin text-primary" />
        <span className="ml-2 text-muted-foreground">
          {language === "fr" ? "Chargement des données familiales..." : "Loading family data..."}
        </span>
      </div>
    );
  }

  // Show error state if family data fetch failed and no fallback data
  if (isFamilyMembersError && !hasLoadedDetailedData && familyMembers.length === 0) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="py-8">
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                {language === "fr"
                  ? "Erreur lors du chargement des données familiales. Affichage des données de base."
                  : "Error loading family data. Showing basic data."}
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Render a card for each family group */}
      {familyGroups.map((familyGroup) => {
        // Get representatives and eligible members for this specific family
        const familyReps = familyGroup.members.filter(m => m.isFamilyRepresentative);
        const familyEligible = familyGroup.members.filter(isEligibleForRepresentative);
        const familyNonRepEligible = familyEligible.filter(m => !m.isFamilyRepresentative);

        // IMPORTANT: Check if current user is a representative IN THIS SPECIFIC FAMILY
        // This ensures rep powers are scoped per-family (user can be rep in Family A but not in Family B)
        const currentUserInThisFamily = familyGroup.members.find(m => m.contactId === currentUserContactId);
        const isCurrentUserRepInThisFamily = currentUserInThisFamily?.isFamilyRepresentative || false;

        // Per-family permissions based on current user's role IN THIS FAMILY
        const canCurrentUserRequestRep = currentUserInThisFamily && isEligibleForRepresentative(currentUserInThisFamily) && !isCurrentUserRepInThisFamily;

        return (
          <Card key={familyGroup.familyId} className="border-primary/20">
            <CardHeader className="pb-4">
              <div className="space-y-3">
                {/* Family ID */}
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  {familyGroup.familyName}
                </CardTitle>

                {/* Representatives section - simplified */}
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                    {language === 'fr' ? 'Représentants familiaux :' : 'Family representatives:'}
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="w-3.5 h-3.5 text-muted-foreground/70 cursor-help hover:text-muted-foreground transition-colors" />
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          <p className="max-w-xs text-sm">{t.eligibleDesc}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {familyReps.map(rep => (
                      <Badge key={rep.id} variant="default" className="gap-1 py-1.5 px-3">
                        <Crown className="w-3 h-3" />
                        {rep.firstName} {rep.lastName}
                        {rep.contactId === currentUserContactId && <span className="text-xs opacity-75">{t.you}</span>}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Action Buttons - inline */}
                <div className="flex flex-wrap gap-2 pt-2">
                  {/* Request to become representative (for non-rep eligible users) */}
                  {canCurrentUserRequestRep && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => openDialog("request_rep")}
                            className="gap-2"
                          >
                            <HandshakeIcon className="w-4 h-4" />
                            {t.requestRep}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="max-w-xs">{t.eligibleDesc}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}

                  {/* Add another representative (for current reps) */}
                  {isCurrentUserRepInThisFamily && familyNonRepEligible.length > 0 && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openDialog("add_rep")}
                            className="gap-2"
                          >
                            <UserPlus className="w-4 h-4" />
                            {t.addRep}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="max-w-xs">{t.eligibleDesc}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}

                  {/* Transfer role (for current reps) */}
                  {isCurrentUserRepInThisFamily && familyNonRepEligible.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openDialog("transfer_rep")}
                      className="gap-2"
                    >
                      <HandshakeIcon className="w-4 h-4" />
                      {t.transferRep}
                    </Button>
                  )}

                  {/* Revoke own role (for current reps with multiple reps) */}
                  {isCurrentUserRepInThisFamily && familyReps.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openDialog("revoke_own_rep")}
                      className="gap-2 text-destructive hover:text-destructive"
                    >
                      <UserMinus className="w-4 h-4" />
                      {t.revokeOwnRep}
                    </Button>
                  )}

                  {/* Show message if only one rep and trying to revoke */}
                  {isCurrentUserRepInThisFamily && familyReps.length === 1 && (
                    <p className="text-sm text-muted-foreground italic">
                      {t.mustHaveOneRep}
                    </p>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">

              {/* Family Members Table - Desktop */}
              <div className="hidden md:block rounded-lg border border-border/50 overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30 hover:bg-muted/30">
                      <TableHead className="font-semibold">{t.member}</TableHead>
                      <TableHead className="font-semibold">{t.roleInFamily}</TableHead>
                      <TableHead className="font-semibold">{t.representative}</TableHead>
                      <TableHead className="font-semibold">{t.demande}</TableHead>
                      <TableHead className="font-semibold">{t.couverture}</TableHead>
                      <TableHead className="text-right font-semibold">{t.actions}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {familyGroup.members.map((member) => {
                  const isCurrentUser = member.contactId === currentUserContactId;
                  const isExpanded = expandedRows[member.id] || false;
                  const memberDetailedData = detailedMemberData[member.id];
                  // Non-reps should not be able to expand rep member rows
                  // Backend permissions can further restrict: 'limited' blocks expansion, 'viewonly' allows read
                  const canExpandRow = (isCurrentUser || isCurrentUserRepInThisFamily || !member.isFamilyRepresentative)
                    && (isCurrentUser || canView(member.id));

                  return (
                    <>
                      <TableRow key={member.id} className={`transition-colors ${isCurrentUser ? "bg-primary/5 border-l-4 border-l-primary" : "hover:bg-muted/50"}`}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {canExpandRow ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-10 w-10 p-0"
                                onClick={() => setExpandedRows(prev => ({ ...prev, [member.id]: !prev[member.id] }))}
                              >
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </Button>
                            ) : (
                              <div className="h-10 w-10" />
                            )}
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isCurrentUser ? "bg-primary/20" : "bg-primary/10"}`}>
                              <User className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                              <p className="font-medium flex items-center gap-2">
                                {member.firstName} {member.lastName}
                                {isCurrentUser && (
                                  <span className="text-xs text-primary">{t.you}</span>
                                )}
                              </p>
                              {member.hasOwnAccount && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Lock className="w-3 h-3" />
                                  {language === "fr" ? "Compte personnel" : "Personal account"}
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {member.roleInFamily || t.relationships[member.relationship]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {member.isFamilyRepresentative ? (
                            <Badge className="bg-primary/10 text-primary border-primary/20 gap-1">
                              <Crown className="w-3 h-3" />
                              {t.yes}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">
                              {t.no}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const demandeStatus = getDemandeStatus(member.id);
                            return (
                              <Badge
                                variant={demandeStatus.variant}
                                className={demandeStatus.isWarning ? 'bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100' : ''}
                              >
                                {demandeStatus.status}
                              </Badge>
                            );
                          })()}
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const coverageStatuses = getCoverageStatuses(member.id);

                            if (coverageStatuses.length === 0) {
                              return (
                                <Badge variant="outline">
                                  {language === "fr" ? "Aucune" : "None"}
                                </Badge>
                              );
                            }

                            return (
                              <div className="flex flex-col gap-1">
                                {coverageStatuses.map((coverage, index) => (
                                  <div key={coverage.coverageId || index} className="flex items-center gap-2">
                                    <span className="text-xs text-muted-foreground w-[110px] shrink-0">
                                      {coverage.type}:
                                    </span>
                                    <Badge
                                      variant={coverage.variant}
                                      className={`text-xs ${coverage.isWaiting ? 'bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100' : ''}`}
                                    >
                                      {coverage.status}
                                    </Badge>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {member.personalDataStatus !== "locked" && isCurrentUserRepInThisFamily && (isCurrentUser || canEdit(member.id)) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate(`/personal-information?contactId=${member.contactId}`)}
                                title={language === 'fr' ? 'Modifier les informations' : 'Edit information'}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                            )}
                            {/* Remove rep role (only for current rep managing other reps) */}
                            {isCurrentUserRepInThisFamily && member.isFamilyRepresentative && !isCurrentUser && familyReps.length > 1 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openDialog("remove_rep", member)}
                              >
                                <UserMinus className="w-4 h-4" />
                              </Button>
                            )}
                            {/* Only current user can leave the family */}
                            {isCurrentUser && canCurrentUserLeaveFamily && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openDialog("leave_family")}
                                className="text-destructive hover:text-destructive"
                              >
                                <LogOut className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                      {/* Expanded Row Content */}
                      {canExpandRow && isExpanded && memberDetailedData && (
                        <TableRow key={`${member.id}-details`}>
                          <TableCell colSpan={5} className="bg-muted/30 p-6">
                            <div className="space-y-6">
                              {/* Personal Information Section */}
                              <div>
                                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                  <User className="w-4 h-4" />
                                  {language === "fr" ? "Informations personnelles" : "Personal Information"}
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                  <div className="flex items-center gap-2 text-muted-foreground">
                                    <Mail className="w-4 h-4" />
                                    <span>{memberDetailedData.contact.email || (language === "fr" ? "Non renseigné" : "Not provided")}</span>
                                  </div>
                                  <div className="flex items-center gap-2 text-muted-foreground">
                                    <Phone className="w-4 h-4" />
                                    <span>{memberDetailedData.contact.phone || (language === "fr" ? "Non renseigné" : "Not provided")}</span>
                                  </div>
                                  <div className="flex items-center gap-2 text-muted-foreground">
                                    <CalendarIcon className="w-4 h-4" />
                                    <span>
                                      {memberDetailedData.contact.birthdate
                                        ? format(new Date(memberDetailedData.contact.birthdate), "d MMMM yyyy", { locale: language === "fr" ? fr : undefined })
                                        : (language === "fr" ? "Non renseigné" : "Not provided")}
                                    </span>
                                  </div>
                                </div>
                                {(isCurrentUser || canEdit(member.id)) && (
                                <div className="mt-4">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => navigate(`/personal-information?contactId=${member.contactId}`)}
                                    className="gap-2"
                                  >
                                    <Edit className="w-4 h-4" />
                                    {language === "fr" ? "Modifier le profil complet" : "Edit Full Profile"}
                                  </Button>
                                </div>
                                )}
                              </div>

                              {/* Documents Section */}
                              {Array.isArray(memberDetailedData.documents) && memberDetailedData.documents.length > 0 && (
                                <div>
                                  <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                    <Paperclip className="w-4 h-4" />
                                    {language === "fr" ? "Documents" : "Documents"} ({memberDetailedData.documents.length})
                                  </h4>
                                  <div className="space-y-2">
                                    {memberDetailedData.documents.slice(0, 3).map((doc: any) => (
                                      <div key={doc.vos_documentid} className="flex items-center gap-2 text-sm p-2 bg-background rounded border">
                                        <FileText className="w-4 h-4 text-muted-foreground" />
                                        <span className="flex-1">{doc.vos_fichier_name || doc.vos_typededocumentname || "Document"}</span>
                                        <span className="text-xs text-muted-foreground">
                                          {doc.createdon ? format(new Date(doc.createdon), "d MMM yyyy") : ""}
                                        </span>
                                      </div>
                                    ))}
                                    {memberDetailedData.documents.length > 3 && (
                                      <p className="text-xs text-muted-foreground">
                                        {language === "fr"
                                          ? `+ ${memberDetailedData.documents.length - 3} autres documents`
                                          : `+ ${memberDetailedData.documents.length - 3} more documents`}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}

                              {/* Incidents Section */}
                              {Array.isArray(memberDetailedData.incidents) && memberDetailedData.incidents.length > 0 && (
                                <div>
                                  <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                    <FileText className="w-4 h-4" />
                                    {language === "fr" ? "Demandes RAMQ" : "RAMQ Applications"} ({memberDetailedData.incidents.length})
                                  </h4>
                                  <div className="space-y-2">
                                    {memberDetailedData.incidents.slice(0, 2).map((incident: any) => (
                                      <div key={incident.incidentid} className="flex items-center justify-between p-2 bg-background rounded border text-sm">
                                        <div>
                                          <p className="font-medium">{incident.title || `Demande ${incident.ticketnumber || ""}`}</p>
                                          <p className="text-xs text-muted-foreground">
                                            {incident.ticketnumber ? `#${incident.ticketnumber}` : ""}
                                          </p>
                                        </div>
                                        <Badge
                                          variant={(() => {
                                            const statusInfo = getStatusInfo(incident.statuscode);
                                            return statusInfo.variant;
                                          })()}
                                          className={(() => {
                                            const statusInfo = getStatusInfo(incident.statuscode);
                                            return statusInfo.isWarning ? 'bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100' : '';
                                          })()}
                                        >
                                          {(() => {
                                            const statusInfo = getStatusInfo(incident.statuscode);
                                            return language === "fr" ? statusInfo.labelFr : statusInfo.labelEn;
                                          })()}
                                        </Badge>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Couvertures Section */}
                              {(() => {
                                const validCoverages = Array.isArray(memberDetailedData.coverages)
                                  ? memberDetailedData.coverages.filter((coverage: any) => coverage.vos_typedecouverture !== undefined && coverage.vos_typedecouverture !== null)
                                  : [];
                                return validCoverages.length > 0 && (
                                  <div>
                                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                                      <CreditCard className="w-4 h-4" />
                                      {language === "fr" ? "Couvertures" : "Coverage"} ({validCoverages.length})
                                    </h4>
                                    <div className="space-y-2">
                                      {validCoverages.map((coverage: any) => (
                                      <div key={coverage.vos_couvertureid} className="flex items-center justify-between p-2 bg-background rounded border text-sm">
                                        <div className="flex-1">
                                          <p className="font-medium">
                                            {getCoverageTypeName(coverage.vos_typedecouverture)}
                                          </p>
                                          <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                                            {coverage.vos_dateadmissibilite && (
                                              <span>
                                                {language === "fr" ? "Admissibilité: " : "Admissibility: "}
                                                {format(new Date(coverage.vos_dateadmissibilite), "d MMM yyyy")}
                                              </span>
                                            )}
                                            {coverage.vos_entreevigueurcouverture_calc && (
                                              <span>
                                                {language === "fr" ? "En vigueur: " : "Effective: "}
                                                {format(new Date(coverage.vos_entreevigueurcouverture_calc), "d MMM yyyy")}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                        <Badge variant={coverage.statuscode === 951780001 ? "default" : coverage.statuscode === 951780000 ? "secondary" : "outline"}>
                                          {coverage.statuscode === 951780001 ? (language === "fr" ? "Couvert" : "Covered") :
                                           coverage.statuscode === 951780000 ? (language === "fr" ? "En carence" : "Waiting Period") :
                                           (language === "fr" ? "Inactif" : "Inactive")}
                                        </Badge>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                                );
                              })()}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  );
                })}
              </TableBody>
            </Table>
          </div>

              {/* Family Members Cards - Mobile */}
              <div className="md:hidden space-y-4">
                {familyGroup.members.map((member) => {
                  const isCurrentUser = member.contactId === currentUserContactId;
                  const isExpanded = expandedRows[member.id] || false;
                  const memberDetailedData = detailedMemberData[member.id];
                  const canExpandRow = (isCurrentUser || isCurrentUserRepInThisFamily || !member.isFamilyRepresentative)
                    && (isCurrentUser || canView(member.id));

                  const demandeStatus = getDemandeStatus(member.id);
                  const coverageStatuses = getCoverageStatuses(member.id);

                  return (
                    <Card
                      key={member.id}
                      className={`overflow-hidden transition-all ${isCurrentUser ? 'border-l-4 border-l-primary bg-primary/5' : 'hover:shadow-md'}`}
                    >
                      <div className="p-4">
                        {/* Header: Avatar + Name + Role */}
                        <div className="flex items-center gap-3 mb-3">
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isCurrentUser ? "bg-primary/20" : "bg-primary/10"}`}>
                            <User className="w-6 h-6 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold">{member.firstName} {member.lastName}</span>
                              {member.isFamilyRepresentative && <Crown className="w-4 h-4 text-amber-500" />}
                              {isCurrentUser && (
                                <Badge className="bg-primary/10 text-primary text-xs">{t.you}</Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="outline" className="text-xs">
                                {member.roleInFamily || t.relationships[member.relationship]}
                              </Badge>
                              {member.hasOwnAccount && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Lock className="w-3 h-3" />
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Coverage status pills */}
                        <div className="flex flex-wrap gap-2 mb-3">
                          {coverageStatuses.length > 0 ? (
                            coverageStatuses.map((coverage, index) => (
                              <span
                                key={coverage.coverageId || index}
                                className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                                  coverage.variant === 'default' ? 'bg-green-100 text-green-700' :
                                  coverage.isWaiting ? 'bg-yellow-100 text-yellow-700' :
                                  'bg-gray-100 text-gray-600'
                                }`}
                              >
                                {coverage.type}: {coverage.status}
                              </span>
                            ))
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                              {language === "fr" ? "Aucune couverture" : "No coverage"}
                            </span>
                          )}
                        </div>

                        {/* Demande status */}
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-xs text-muted-foreground">{t.demande}:</span>
                          <Badge
                            variant={demandeStatus.variant}
                            className={`text-xs ${demandeStatus.isWarning ? 'bg-yellow-100 text-yellow-800 border-yellow-200' : ''}`}
                          >
                            {demandeStatus.status}
                          </Badge>
                        </div>

                        {/* Quick contact info */}
                        {memberDetailedData && (
                          <div className="space-y-1 text-sm text-muted-foreground mb-3 border-t pt-3">
                            {memberDetailedData.contact.email && (
                              <div className="flex items-center gap-2">
                                <Mail className="w-3 h-3 flex-shrink-0" />
                                <span className="truncate">{memberDetailedData.contact.email}</span>
                              </div>
                            )}
                            {memberDetailedData.contact.phone && (
                              <div className="flex items-center gap-2">
                                <Phone className="w-3 h-3 flex-shrink-0" />
                                <span>{memberDetailedData.contact.phone}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Expandable details trigger */}
                        {canExpandRow && (
                          <Collapsible open={isExpanded} onOpenChange={() => setExpandedRows(prev => ({ ...prev, [member.id]: !prev[member.id] }))}>
                            <CollapsibleTrigger asChild>
                              <Button variant="ghost" size="sm" className="w-full justify-between mt-2">
                                <span className="text-sm">
                                  {language === "fr" ? "Voir les détails" : "View details"}
                                </span>
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </Button>
                            </CollapsibleTrigger>
                            <CollapsibleContent className="pt-3 space-y-4">
                              {memberDetailedData && (
                                <>
                                  {/* Personal Info */}
                                  <div className="space-y-2">
                                    <h5 className="text-xs font-semibold uppercase text-muted-foreground">
                                      {language === "fr" ? "Informations" : "Information"}
                                    </h5>
                                    <div className="text-sm text-muted-foreground">
                                      <div className="flex items-center gap-2">
                                        <CalendarIcon className="w-3 h-3" />
                                        <span>
                                          {memberDetailedData.contact.birthdate
                                            ? format(new Date(memberDetailedData.contact.birthdate), "d MMMM yyyy", { locale: language === "fr" ? fr : undefined })
                                            : (language === "fr" ? "Non renseigné" : "Not provided")}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Documents */}
                                  {memberDetailedData.documents && memberDetailedData.documents.length > 0 && (
                                    <div className="space-y-2">
                                      <h5 className="text-xs font-semibold uppercase text-muted-foreground flex items-center gap-2">
                                        <Paperclip className="w-3 h-3" />
                                        {language === "fr" ? "Documents" : "Documents"} ({memberDetailedData.documents.length})
                                      </h5>
                                      <div className="space-y-1">
                                        {memberDetailedData.documents.slice(0, 3).map((doc, idx) => (
                                          <div key={idx} className="text-xs text-muted-foreground truncate">
                                            {doc.vos_typededocumentname || doc.vos_fichier_name}
                                          </div>
                                        ))}
                                        {memberDetailedData.documents.length > 3 && (
                                          <span className="text-xs text-primary">
                                            +{memberDetailedData.documents.length - 3} {language === "fr" ? "autres" : "more"}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}

                                  {/* Incidents */}
                                  {memberDetailedData.incidents && memberDetailedData.incidents.length > 0 && (
                                    <div className="space-y-2">
                                      <h5 className="text-xs font-semibold uppercase text-muted-foreground flex items-center gap-2">
                                        <FileText className="w-3 h-3" />
                                        {language === "fr" ? "Demandes" : "Requests"} ({memberDetailedData.incidents.length})
                                      </h5>
                                      <div className="space-y-1">
                                        {memberDetailedData.incidents.slice(0, 2).map((inc, idx) => (
                                          <div key={idx} className="flex items-center justify-between text-xs">
                                            <span className="truncate">{inc.title || inc.ticketnumber}</span>
                                            <Badge variant="outline" className="text-xs ml-2">
                                              {inc.statuscodename}
                                            </Badge>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </>
                              )}
                            </CollapsibleContent>
                          </Collapsible>
                        )}

                        {/* Actions */}
                        <div className="flex gap-2 mt-3 pt-3 border-t">
                          {member.personalDataStatus !== "locked" && isCurrentUserRepInThisFamily && (isCurrentUser || canEdit(member.id)) && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1"
                              onClick={() => navigate(`/personal-information?contactId=${member.contactId}`)}
                            >
                              <Edit className="w-3 h-3 mr-1" />
                              {language === 'fr' ? 'Modifier' : 'Edit'}
                            </Button>
                          )}
                          {isCurrentUserRepInThisFamily && member.isFamilyRepresentative && !isCurrentUser && familyReps.length > 1 && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openDialog("remove_rep", member)}
                            >
                              <UserMinus className="w-3 h-3" />
                            </Button>
                          )}
                          {isCurrentUser && canCurrentUserLeaveFamily && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openDialog("leave_family")}
                              className="text-destructive border-destructive/30 hover:bg-destructive/10"
                            >
                              <LogOut className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
        </CardContent>
      </Card>
        );
      })}

      {/* Dynamic Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          {renderDialogContent()}
        </DialogContent>
      </Dialog>

      {/* Consent Dialog for New Rep Assignment */}
      {showConsentForNewRep && contactData && (
        <ConsentDialog
          contactData={contactData}
          onConsentSubmitted={() => {
            setShowConsentForNewRep(false);
            // Optionally refetch to update consent level
            window.location.reload();
          }}
          language={language}
        />
      )}
    </div>
  );
};
