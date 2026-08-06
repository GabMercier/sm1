import { useState, useMemo } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/hooks/use-auth";
import { logger } from "@/lib/logger";
import { useMultipleFamilyMembers } from "@/hooks/use-family-members";
import { usePermissions } from "@/hooks/use-permissions";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Shield,
  CheckCircle,
  Clock,
  XCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Loader2,
  Download,
  Plus,
  Upload,
  FileText,
  Trash2,
  QrCode
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { contactService } from "@/services/contactService";
import { useToast } from "@/hooks/use-toast";
import type { NormalizedContactData } from "@/types/contact";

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

interface ProfileCoverageTabProps {
  contactData?: NormalizedContactData;
}

export const ProfileCoverageTab = ({ contactData }: ProfileCoverageTabProps) => {
  const { language } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const { canView } = usePermissions();
  const isMobile = useIsMobile();

  // Fetch detailed family members from all families (for member selection)
  const familyIds = useMemo(() => {
    const ids = new Set<string>();
    contactData?.familyMembers?.forEach(m => {
      if (m.vos_famille) ids.add(m.vos_famille);
    });
    return Array.from(ids);
  }, [contactData?.familyMembers]);
  const { familyMembers: detailedFamilyMembers } = useMultipleFamilyMembers(familyIds);
  const [expandedCoverages, setExpandedCoverages] = useState<Record<string, boolean>>({});
  const [loadingCard, setLoadingCard] = useState<string | null>(null);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [cardImageData, setCardImageData] = useState<string | null>(null);

  // QR Code state
  const [loadingQR, setLoadingQR] = useState<string | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrImageData, setQrImageData] = useState<string | null>(null);

  // Private coverage dialog state
  const [privateCoverageDialogOpen, setPrivateCoverageDialogOpen] = useState(false);
  const [coverageName, setCoverageName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isSubmittingPrivateCoverage, setIsSubmittingPrivateCoverage] = useState(false);

  // Remove private coverage dialog state
  const [removePrivateCoverageDialogOpen, setRemovePrivateCoverageDialogOpen] = useState(false);
  const [isRemovingPrivateCoverage, setIsRemovingPrivateCoverage] = useState(false);

  // Get all coverages and filter out RAMQ cards (only keep actual coverages)
  const allCoverages = (contactData?.coverages || []).filter(coverage =>
    coverage.vos_typedecouverture !== undefined && coverage.vos_typedecouverture !== null
  );
  const ramqCard = contactData?.ramqCards?.[0];

  logger.debug('All coverages:', allCoverages);
  logger.debug('RAMQ Card:', ramqCard);

  // Map coverage type code to French name
  const getCoverageTypeName = (typeCode?: number): string => {
    if (typeCode === 951780000) return "Maladie";
    if (typeCode === 951780001) return "Médicament";
    if (typeCode === 951780002) return "Privée";
    return "Couverture"; // Fallback
  };

  // Map coverage type code to English name
  const getCoverageTypeNameEn = (typeCode?: number): string => {
    if (typeCode === 951780000) return "Health";
    if (typeCode === 951780001) return "Medication";
    if (typeCode === 951780002) return "Private";
    return "Coverage"; // Fallback
  };

  // Map status code to our internal status (accepts both Couverture and FamilyMemberCoverage)
  const getCoverageStatus = (coverage: any): "active" | "waiting" | "suspended" | "expired" => {
    if (!coverage) return "waiting";

    // statuscode 951780000 = "Admissible - Non couvert (carence en cours)" = waiting period
    if (coverage.statuscode === 951780000) return "waiting";

    // statuscode 951780001 = "Admissible - Couvert" = active coverage
    if (coverage.statuscode === 951780001) return "active";

    // statecode 1 = Inactive = expired
    if (coverage.statecode === 1) return "expired";

    // statecode 0 = Active
    if (coverage.statecode === 0) {
      // Check if we're still in waiting period based on effective date
      if (coverage.vos_entreevigueurcouverture_calc) {
        const effectiveDate = new Date(coverage.vos_entreevigueurcouverture_calc);
        if (effectiveDate > new Date()) {
          return "waiting";
        }
      }
      return "active";
    }

    return "waiting";
  };

  // Handler to fetch and display RAMQ card image (also caches QR code)
  const handleViewCard = async (contactId: string, loadingKey: string) => {
    if (!contactId) {
      toast({
        title: language === "fr" ? "Erreur" : "Error",
        description: language === "fr"
          ? "ID de contact non disponible"
          : "Contact ID not available",
        variant: "destructive",
      });
      return;
    }

    setLoadingCard(loadingKey);

    try {
      const { cardBlobUrl, qrBlobUrl } = await contactService.fetchRAMQCardData(contactId);
      setCardImageData(cardBlobUrl);
      setQrImageData(qrBlobUrl); // Cache QR for when user clicks QR button
      setCardModalOpen(true);
    } catch (error) {
      logger.error("Failed to fetch card data:", error);
      toast({
        title: language === "fr" ? "Erreur" : "Error",
        description: language === "fr"
          ? "Impossible de charger les données de la carte"
          : "Failed to load card data",
        variant: "destructive",
      });
    } finally {
      setLoadingCard(null);
    }
  };

  // Handler to fetch and display QR code
  const handleViewQR = async (contactId: string, loadingKey: string) => {
    // If QR already cached, show it directly
    if (qrImageData) {
      setQrModalOpen(true);
      return;
    }

    if (!contactId) {
      toast({
        title: language === "fr" ? "Erreur" : "Error",
        description: language === "fr"
          ? "ID de contact non disponible"
          : "Contact ID not available",
        variant: "destructive",
      });
      return;
    }

    setLoadingQR(loadingKey);

    try {
      const { cardBlobUrl, qrBlobUrl } = await contactService.fetchRAMQCardData(contactId);
      setCardImageData(cardBlobUrl); // Also cache card
      setQrImageData(qrBlobUrl);
      setQrModalOpen(true);
    } catch (error) {
      logger.error("Failed to fetch QR code:", error);
      toast({
        title: language === "fr" ? "Erreur" : "Error",
        description: language === "fr"
          ? "Impossible de charger le code QR"
          : "Failed to load QR code",
        variant: "destructive",
      });
    } finally {
      setLoadingQR(null);
    }
  };

  // Handler to download the card as PDF
  const handleDownloadCard = () => {
    if (!cardImageData) return;

    // Download using the blob URL or data URL
    const link = document.createElement('a');
    link.href = cardImageData;
    link.download = `carte-ramq-${Date.now()}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Clean up blob URL when card modal closes
  const handleModalClose = (open: boolean) => {
    if (!open && cardImageData) {
      // Revoke blob URL to free memory
      if (cardImageData.startsWith('blob:')) {
        URL.revokeObjectURL(cardImageData);
      }
      setCardImageData(null);
    }
    setCardModalOpen(open);
  };

  // Handler to download the QR code as image
  const handleDownloadQR = () => {
    if (!qrImageData) return;

    const link = document.createElement('a');
    link.href = qrImageData;
    link.download = `qr-ramq-${Date.now()}.webp`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Clean up blob URL when QR modal closes
  const handleQRModalClose = (open: boolean) => {
    if (!open && qrImageData) {
      // Revoke blob URL to free memory
      if (qrImageData.startsWith('blob:')) {
        URL.revokeObjectURL(qrImageData);
      }
      setQrImageData(null);
    }
    setQrModalOpen(open);
  };

  // Handle file upload for private coverage
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: language === 'fr' ? 'Fichier trop volumineux' : 'File too large',
          description: language === 'fr'
            ? 'La taille maximale du fichier est de 10 MB'
            : 'Maximum file size is 10 MB',
          variant: 'destructive',
        });
        return;
      }
      setUploadedFile(file);
    }
  };

  // Toggle member selection (current user cannot be deselected)
  const handleToggleMember = (memberId: string) => {
    if (memberId === currentUserId) return;
    setSelectedMembers(prev =>
      prev.includes(memberId)
        ? prev.filter(id => id !== memberId)
        : [...prev, memberId]
    );
  };

  // Submit private coverage
  const handleSubmitPrivateCoverage = async () => {
    // Validation
    if (!coverageName.trim()) {
      toast({
        title: language === 'fr' ? 'Nom requis' : 'Name required',
        description: language === 'fr'
          ? 'Veuillez entrer le nom de la couverture'
          : 'Please enter the coverage name',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmittingPrivateCoverage(true);

    try {
      logger.debug('Submitting private coverage:', {
        coverageName,
        selectedMembers,
        fileName: uploadedFile?.name,
        fileSize: uploadedFile?.size,
      });

      const flowUrl = '/_api/cloudflow/v1.0/trigger/e3bd2bb9-87fb-f011-8407-000d3ae9a534';

      // Convert file to base64 (if provided)
      const fileContentBytes = uploadedFile ? await fileToBase64(uploadedFile) : null;

      // Get anti-forgery token
      const token = await getToken();

      // Prepare data according to flow schema
      // Flow expects: coverageName (string), selectedMemberIds (string), file (object - optional)
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        coverageName: coverageName.trim(),
        selectedMemberIds: JSON.stringify(selectedMembers), // Convert array to JSON string
        ...(uploadedFile && fileContentBytes && {
          file: {
            name: uploadedFile.name,
            contentBytes: fileContentBytes,
          },
        }),
      }));

      // Call the flow
      const response = await fetch(flowUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString(),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Failed to create private coverage:', {
          status: response.status,
          statusText: response.statusText,
          body: errorText,
        });
        throw new Error(`Flow call failed: ${response.status} - ${response.statusText}`);
      }

      const responseData = await response.json();
      logger.debug('Private coverage created successfully:', responseData);

      // Parse response (Power Pages may wrap it in a "response" property)
      let parsedResponse = responseData;
      if (responseData && typeof responseData === 'object' && 'response' in responseData) {
        try {
          parsedResponse = JSON.parse(responseData.response);
        } catch (e) {
          // Use original response if parsing fails
        }
      }

      // Show success message
      toast({
        title: language === 'fr' ? 'Couverture ajoutée' : 'Coverage added',
        description: language === 'fr'
          ? 'La couverture privée a été ajoutée avec succès'
          : 'Private coverage has been added successfully',
      });

      // Reset form and close dialog
      setCoverageName('');
      setSelectedMembers([]);
      setUploadedFile(null);
      setPrivateCoverageDialogOpen(false);

      // Reload page to refresh data
      window.location.reload();
    } catch (error) {
      logger.error('Error submitting private coverage:', error);
      toast({
        title: language === 'fr' ? 'Erreur' : 'Error',
        description: language === 'fr'
          ? 'Une erreur est survenue lors de l\'ajout de la couverture'
          : 'An error occurred while adding the coverage',
        variant: 'destructive',
      });
    } finally {
      setIsSubmittingPrivateCoverage(false);
    }
  };

  // Close private coverage dialog and reset form
  const handleClosePrivateCoverageDialog = () => {
    setCoverageName('');
    setSelectedMembers([]);
    setUploadedFile(null);
    setPrivateCoverageDialogOpen(false);
  };

  // Build coverage pairs for removal (private → médicament)
  const buildCoveragePairs = () => {
    const seenPrivateCoverageIds = new Set<string>();
    const pairs: { contactId: string; privateCoverageId: string; medicamentCoverageId: string | null }[] = [];

    const userContactId = contactData?.contactId || '';

    // Current user's private coverages
    const userPrivateCoverages = allCoverages.filter(c => c.vos_typedecouverture === 951780002);
    userPrivateCoverages.forEach(pc => {
      if (seenPrivateCoverageIds.has(pc.vos_couvertureid)) return;
      seenPrivateCoverageIds.add(pc.vos_couvertureid);

      // Find inactive médicament coverage for same contact
      const medicamentCov = allCoverages.find(c =>
        c.vos_contact === userContactId &&
        c.vos_typedecouverture === 951780001 && // Médicament
        c.statecode === 1 // Inactive
      );

      pairs.push({
        contactId: userContactId,
        privateCoverageId: pc.vos_couvertureid,
        medicamentCoverageId: medicamentCov?.vos_couvertureid || null
      });
    });

    // Family members' private coverages (if any)
    detailedFamilyMembers.forEach(member => {
      // Skip current user (already handled above)
      if (member.contactId === userContactId) return;
      if (!canView(member.memberId)) return;

      const memberCoverages = Array.isArray(member.coverages) ? member.coverages : [];

      memberCoverages
        .filter((c: any) => c.vos_typedecouverture === 951780002) // Private
        .forEach((pc: any) => {
          // Deduplicate by private coverage ID
          if (seenPrivateCoverageIds.has(pc.vos_couvertureid)) return;
          seenPrivateCoverageIds.add(pc.vos_couvertureid);

          const medicamentCov = memberCoverages.find((c: any) =>
            c.vos_typedecouverture === 951780001 && // Médicament
            c.statecode === 1 // Inactive
          );

          pairs.push({
            contactId: member.contactId,
            privateCoverageId: pc.vos_couvertureid,
            medicamentCoverageId: medicamentCov?.vos_couvertureid || null
          });
        });
    });

    return pairs;
  };

  // Handle private coverage removal
  const handleRemovePrivateCoverage = async () => {
    setIsRemovingPrivateCoverage(true);

    try {
      // Build coverage pairs: private → médicament for each affected contact
      const coveragePairs = buildCoveragePairs();

      logger.debug('Removing private coverages, pairs:', coveragePairs);

      const token = await getToken();
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify({
        selectedCoverages: JSON.stringify(coveragePairs)
      }));

      const response = await fetch(
        '/_api/cloudflow/v1.0/trigger/29f53f76-3f02-f111-8407-7ced8ddfd200',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formData.toString()
        }
      );

      if (!response.ok) {
        throw new Error(`Flow returned ${response.status}`);
      }

      const responseData = await response.json();
      logger.debug('Private coverage removal response:', responseData);

      toast({
        title: language === 'fr' ? 'Couverture retirée' : 'Coverage removed',
        description: language === 'fr'
          ? 'La couverture privée a été retirée avec succès.'
          : 'Private coverage has been removed successfully.',
      });

      setRemovePrivateCoverageDialogOpen(false);
      window.location.reload();
    } catch (error) {
      logger.error('Error removing private coverage:', error);
      toast({
        title: language === 'fr' ? 'Erreur' : 'Error',
        description: language === 'fr'
          ? 'Une erreur est survenue lors du retrait de la couverture.'
          : 'An error occurred while removing the coverage.',
        variant: 'destructive',
      });
    } finally {
      setIsRemovingPrivateCoverage(false);
    }
  };

  // Determine the single RAMQ card number to use for ALL coverages
  // Priority: main RAMQ card, then first coverage's card, then first non-empty card from any coverage
  // Helper to get card number from either field name format
  const getCardNumberFromCoverage = (c: any) =>
    c.vos_carteramqassocieename ||
    c['_vos_carteramqassociee_value@OData.Community.Display.V1.FormattedValue'];

  let primaryCardNumber = ramqCard?.vos_nocarte;
  if (!primaryCardNumber) {
    // Find first coverage with a card number
    const coverageWithCard = allCoverages.find(c => getCardNumberFromCoverage(c));
    primaryCardNumber = coverageWithCard ? getCardNumberFromCoverage(coverageWithCard) : 'N/A';
  }

  logger.debug('Primary RAMQ card number for all coverages:', primaryCardNumber);

  // Build coverage data for each coverage - ALL use the same card number
  const coveragesData = allCoverages.map((coverage) => {
    logger.debug('Coverage:', coverage.vos_identifiantcouverture, 'Card from coverage:', getCardNumberFromCoverage(coverage), 'Using primary card:', primaryCardNumber);

    return {
      coverage,
      status: getCoverageStatus(coverage),
      admissibilityDate: coverage.vos_dateadmissibilite ? new Date(coverage.vos_dateadmissibilite) : undefined,
      effectiveDate: coverage.vos_entreevigueurcouverture_calc ? new Date(coverage.vos_entreevigueurcouverture_calc) : undefined,
      waitingPeriodDays: coverage.vos_delaidecarence,
      endDate: undefined, // Not typically stored for RAMQ coverage
      ramqCardNumber: primaryCardNumber,
      coverageId: coverage.vos_identifiantcouverture,
      coverageType: getCoverageTypeName(coverage.vos_typedecouverture),
      coverageTypeEn: getCoverageTypeNameEn(coverage.vos_typedecouverture),
      memberName: contactData?.firstname && contactData?.lastname ? `${contactData.firstname} ${contactData.lastname}` : undefined,
    };
  });

  // Remove duplicates based on coverage ID
  const uniqueCoveragesData = coveragesData.filter((coverage, index, self) =>
    index === self.findIndex((c) => c.coverage.vos_couvertureid === coverage.coverage.vos_couvertureid)
  );

  logger.debug('Unique coverages:', uniqueCoveragesData);

  // Separate RAMQ coverages (Maladie/Médicament) from private coverages (Privée)
  // 951780000 = Maladie, 951780001 = Médicament, 951780002 = Privée
  const ramqCoverages = uniqueCoveragesData.filter(c =>
    c.coverage.vos_typedecouverture === 951780000 || c.coverage.vos_typedecouverture === 951780001
  );
  // Only show active private coverages (not expired/inactive)
  const privateCoverages = uniqueCoveragesData.filter(c =>
    c.coverage.vos_typedecouverture === 951780002 &&
    (c.status === 'active' || c.status === 'waiting')
  );

  logger.debug('RAMQ coverages (Maladie/Médicament):', ramqCoverages);
  logger.debug('Private coverages (Privée, active only):', privateCoverages);

  // Group RAMQ coverages by RAMQ card number
  const coveragesByCard = ramqCoverages.reduce((acc, coverageData) => {
    const cardNumber = coverageData.ramqCardNumber;
    if (!acc[cardNumber]) {
      acc[cardNumber] = [];
    }
    acc[cardNumber].push(coverageData);
    return acc;
  }, {} as Record<string, typeof coveragesData>);

  logger.debug('RAMQ coverages grouped by card:', coveragesByCard);

  const currentUserId = user?.contactId || contactData?.contactId || '';

  // Build per-member coverage sections (current user + permitted family members)
  const memberCoverageSections = useMemo(() => {
    const sections: { contactId: string; memberName: string; isCurrentUser: boolean; cardNumber: string; ramqCoverages: typeof ramqCoverages }[] = [];

    // 1. Current user's RAMQ coverages
    if (ramqCoverages.length > 0) {
      sections.push({
        contactId: currentUserId,
        memberName: contactData?.firstname && contactData?.lastname
          ? `${contactData.firstname} ${contactData.lastname}`
          : (language === 'fr' ? 'Vous' : 'You'),
        isCurrentUser: true,
        cardNumber: primaryCardNumber || 'N/A',
        ramqCoverages,
      });
    }

    // 2. Family members with permission
    if (contactData?.hasFamily && detailedFamilyMembers.length > 0) {
      detailedFamilyMembers.forEach(member => {
        if (member.contactId === currentUserId) return;
        if (!canView(member.memberId)) return;

        const rawCoverages = Array.isArray(member.coverages) ? member.coverages : [];

        // Filter to RAMQ types (Maladie/Médicament), handling missing type code gracefully
        const memberRamqRaw = rawCoverages.filter((c: any) => {
          if (c.vos_typedecouverture !== undefined) {
            return c.vos_typedecouverture === 951780000 || c.vos_typedecouverture === 951780001;
          }
          // Fall back to type name if code is missing
          if (c.vos_typedecouverturename) {
            const name = c.vos_typedecouverturename.toLowerCase();
            return !name.includes('priv');
          }
          return true; // No type info — include by default
        });

        if (memberRamqRaw.length === 0) return;

        // Get card number from coverage records
        // Check both field names: vos_carteramqassocieename (transformed) and
        // _vos_carteramqassociee_value@OData.Community.Display.V1.FormattedValue (raw Dynamics)
        const getCardNumber = (c: any) =>
          c.vos_carteramqassocieename ||
          c['_vos_carteramqassociee_value@OData.Community.Display.V1.FormattedValue'];
        const cardCov = memberRamqRaw.find((c: any) => getCardNumber(c));
        const cardNum = cardCov ? getCardNumber(cardCov) : 'N/A';

        // Process coverages into the same shape as the current user's
        const processed = memberRamqRaw.map((coverage: any) => ({
          coverage,
          status: getCoverageStatus(coverage),
          admissibilityDate: coverage.vos_dateadmissibilite ? new Date(coverage.vos_dateadmissibilite) : undefined,
          effectiveDate: coverage.vos_entreevigueurcouverture_calc ? new Date(coverage.vos_entreevigueurcouverture_calc) : undefined,
          waitingPeriodDays: coverage.vos_delaidecarence,
          endDate: undefined as Date | undefined,
          ramqCardNumber: cardNum,
          coverageId: coverage.vos_identifiantcouverture,
          coverageType: coverage.vos_typedecouverture !== undefined
            ? getCoverageTypeName(coverage.vos_typedecouverture)
            : (coverage.vos_typedecouverturename || 'Couverture'),
          coverageTypeEn: coverage.vos_typedecouverture !== undefined
            ? getCoverageTypeNameEn(coverage.vos_typedecouverture)
            : (coverage.vos_typedecouverturename || 'Coverage'),
          memberName: member.contact.fullName,
        }));

        // Deduplicate by coverage ID
        const unique = processed.filter((c, i, self) =>
          i === self.findIndex(x => x.coverage.vos_couvertureid === c.coverage.vos_couvertureid)
        );

        sections.push({
          contactId: member.contactId,
          memberName: member.contact.fullName || member.contactId.substring(0, 8),
          isCurrentUser: false,
          cardNumber: cardNum,
          ramqCoverages: unique,
        });
      });
    }

    return sections;
  }, [ramqCoverages, primaryCardNumber, currentUserId, contactData, detailedFamilyMembers, language, canView]);

  const totalRamqCoverages = memberCoverageSections.reduce((sum, s) => sum + s.ramqCoverages.length, 0);

  // Build list of selectable family members from detailed data (includes all families)
  const selectableMembers = useMemo(() => {
    const members: { id: string; name: string; isCurrentUser: boolean }[] = [];
    const seenContactIds = new Set<string>();

    // Always add current user first
    if (currentUserId) {
      seenContactIds.add(currentUserId);
      members.push({
        id: currentUserId,
        name: contactData?.firstname && contactData?.lastname
          ? `${contactData.firstname} ${contactData.lastname}`
          : language === 'fr' ? 'Vous' : 'You',
        isCurrentUser: true,
      });
    }

    // Add other family members from the detailed flow data
    detailedFamilyMembers.forEach(member => {
      if (!member.contactId || seenContactIds.has(member.contactId)) return;
      // Skip members hidden by backend permissions
      if (!canView(member.memberId)) return;
      seenContactIds.add(member.contactId);
      members.push({
        id: member.contactId,
        name: member.contact.fullName || `${member.contactId.substring(0, 8)}`,
        isCurrentUser: false,
      });
    });

    return members;
  }, [currentUserId, contactData?.firstname, contactData?.lastname, detailedFamilyMembers, language, canView]);

  const content = {
    fr: {
      currentCoverage: "Statut actuel de la couverture",
      familyCoverageTitle: "Couvertures par membre de votre cellule familiale",
      coverageDetails: "Détails de la couverture",
      noCoverage: "Aucune couverture",
      noCoverageMessage: "Aucune couverture n'a encore été créée pour ce contact.",
      ramqCardNumber: "Numéro de carte RAMQ :",
      status: {
        active: "Actif",
        waiting: "En carence",
        suspended: "Suspendu",
        expired: "Expiré",
      },
      startDate: "Date d'entrée en vigueur",
      endDate: "Date de fin",
      notApplicable: "Non applicable",
      pending: "En attente",
      namProvisional: "NAM provisoire",
      namDefinitive: "NAM définitif",
      coverageType: "Type de couverture",
      member: "Membre concerné",
      viewDocuments: "Voir documents (preuve d'assurance)",
      viewCard: "Voir la carte",
      viewQR: "Code QR",
      cardModalTitle: "Carte RAMQ",
      cardModalDescription: "Votre carte d'assurance maladie du Québec",
      qrModalTitle: "Code QR RAMQ",
      qrModalDescription: "Code QR de votre carte d'assurance maladie",
      download: "Télécharger",
      close: "Fermer",
      addPrivateCoverage: "Ajouter une couverture privée",
      privateCoverageTitle: "Ajouter une couverture privée",
      privateCoverageDescription: "Ajoutez une couverture d'assurance privée (employeur, assurance personnelle, etc.)",
      coverageNameLabel: "Nom de la couverture",
      coverageNamePlaceholder: "Ex: Assurance employeur, Sun Life, etc.",
      selectMembersLabel: "Membres couverts",
      selectMembersDescription: "Sélectionnez les membres de la famille couverts par cette assurance",
      currentUserLabel: "(Vous)",
      attachDocumentLabel: "Joindre un document (optionnel)",
      attachDocumentDescription: "Document justificatif (preuve d'assurance, carte, etc.) - Max 10 MB",
      chooseFile: "Choisir un fichier",
      fileSelected: "Fichier sélectionné",
      submit: "Soumettre",
      submitting: "Envoi en cours...",
      cancel: "Annuler",
      privateCoveragesTitle: "Couvertures privées",
      privateCoveragesDescription: "Assurances complémentaires (employeur, personnelle, etc.)",
      noPrivateCoverages: "Aucune couverture privée",
      removePrivateCoverage: "Retirer la couverture privée",
      removePrivateCoverageTitle: "Retirer la couverture privée ?",
      removePrivateCoverageDescription: "Cette action retirera la couverture d'assurance privée et réactivera la couverture médicament RAMQ pour les membres concernés.",
      coverageRemovedTitle: "Couverture retirée",
      coverageRemovedDescription: "La couverture privée a été retirée avec succès.",
      errorRemoving: "Une erreur est survenue lors du retrait de la couverture.",
      confirm: "Confirmer",
    },
    en: {
      currentCoverage: "Current Coverage Status",
      familyCoverageTitle: "Coverage by family member",
      coverageDetails: "Coverage Details",
      noCoverage: "No Coverage",
      noCoverageMessage: "No coverage has been created for this contact yet.",
      ramqCardNumber: "RAMQ Card Number:",
      status: {
        active: "Active",
        waiting: "Waiting Period",
        suspended: "Suspended",
        expired: "Expired",
      },
      startDate: "Effective Date",
      endDate: "End Date",
      notApplicable: "Not applicable",
      pending: "Pending",
      namProvisional: "Provisional HIN",
      namDefinitive: "Definitive HIN",
      coverageType: "Coverage Type",
      member: "Member",
      viewDocuments: "View documents (insurance proof)",
      viewCard: "View Card",
      viewQR: "QR Code",
      cardModalTitle: "RAMQ Card",
      cardModalDescription: "Your Quebec Health Insurance Card",
      qrModalTitle: "RAMQ QR Code",
      qrModalDescription: "QR code for your health insurance card",
      download: "Download",
      close: "Close",
      addPrivateCoverage: "Add Private Coverage",
      privateCoverageTitle: "Add Private Coverage",
      privateCoverageDescription: "Add private insurance coverage (employer, personal insurance, etc.)",
      coverageNameLabel: "Coverage Name",
      coverageNamePlaceholder: "Ex: Employer insurance, Sun Life, etc.",
      selectMembersLabel: "Covered Members",
      selectMembersDescription: "Select family members covered by this insurance",
      currentUserLabel: "(You)",
      attachDocumentLabel: "Attach Document (Optional)",
      attachDocumentDescription: "Supporting document (proof of insurance, card, etc.) - Max 10 MB",
      chooseFile: "Choose File",
      fileSelected: "File selected",
      submit: "Submit",
      submitting: "Submitting...",
      cancel: "Cancel",
      privateCoveragesTitle: "Private Coverages",
      privateCoveragesDescription: "Supplemental insurance (employer, personal, etc.)",
      noPrivateCoverages: "No private coverages",
      removePrivateCoverage: "Remove private coverage",
      removePrivateCoverageTitle: "Remove private coverage?",
      removePrivateCoverageDescription: "This will remove the private insurance coverage and reactivate RAMQ medication coverage for affected members.",
      coverageRemovedTitle: "Coverage removed",
      coverageRemovedDescription: "Private coverage has been removed successfully.",
      errorRemoving: "An error occurred while removing the coverage.",
      confirm: "Confirm",
    },
  };

  const t = content[language];

  const getStatusConfig = (status: "active" | "waiting" | "suspended" | "expired") => {
    switch (status) {
      case "active":
        return { color: "bg-success", icon: CheckCircle, variant: "default" as const };
      case "waiting":
        return { color: "bg-warning", icon: Clock, variant: "secondary" as const };
      case "suspended":
        return { color: "bg-destructive", icon: AlertTriangle, variant: "destructive" as const };
      case "expired":
        return { color: "bg-muted-foreground", icon: XCircle, variant: "outline" as const };
    }
  };

  // If no coverage exists at all (current user + family members), show empty state
  if (totalRamqCoverages === 0 && privateCoverages.length === 0) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" />
              {t.currentCoverage}
            </CardTitle>
            {/* Show add or remove button based on whether private coverage exists */}
            {privateCoverages.length === 0 ? (
              <Button
                variant="outline"
                onClick={() => { setSelectedMembers([currentUserId]); setPrivateCoverageDialogOpen(true); }}
                className="gap-2"
              >
                <Plus className="w-4 h-4" />
                {t.addPrivateCoverage}
              </Button>
            ) : (
              <Button
                variant="outline"
                onClick={() => setRemovePrivateCoverageDialogOpen(true)}
                className="gap-2"
              >
                <Trash2 className="w-4 h-4" />
                {t.removePrivateCoverage}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
              <Shield className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="font-medium text-foreground">{t.noCoverage}</p>
            <p className="text-sm text-muted-foreground mt-1">{t.noCoverageMessage}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* RAMQ Coverages Section — per-member */}
      {totalRamqCoverages > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5 text-primary" />
                  {contactData?.hasFamily ? t.familyCoverageTitle : t.currentCoverage}
                </CardTitle>
                <CardDescription>
                  {totalRamqCoverages} {totalRamqCoverages === 1
                    ? (language === "fr" ? "couverture RAMQ" : "RAMQ coverage")
                    : (language === "fr" ? "couvertures RAMQ" : "RAMQ coverages")}
                  {memberCoverageSections.length > 1 && (
                    <> — {memberCoverageSections.length} {language === "fr" ? "membres" : "members"}</>
                  )}
                </CardDescription>
              </div>
              {/* Show add or remove button based on whether private coverage exists */}
              {privateCoverages.length === 0 ? (
                <Button
                  variant="outline"
                  onClick={() => { setSelectedMembers([currentUserId]); setPrivateCoverageDialogOpen(true); }}
                  className="gap-2"
                >
                  <Plus className="w-4 h-4" />
                  {t.addPrivateCoverage}
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => setRemovePrivateCoverageDialogOpen(true)}
                  className="gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  {t.removePrivateCoverage}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {memberCoverageSections.map((section) => {
                const sectionKey = section.contactId;
                const isExpanded = expandedCoverages[sectionKey] || false;
                // Get the most critical status from all coverages for this member
                const hasActive = section.ramqCoverages.some(c => c.status === "active");
                const hasWaiting = section.ramqCoverages.some(c => c.status === "waiting");
                const hasSuspended = section.ramqCoverages.some(c => c.status === "suspended");
                const cardStatus = hasActive ? "active" : hasWaiting ? "waiting" : hasSuspended ? "suspended" : "expired";
                const statusConfig = getStatusConfig(cardStatus);
                const StatusIcon = statusConfig.icon;

                return (
                  <Collapsible
                    key={sectionKey}
                    open={isExpanded}
                    onOpenChange={(open) => setExpandedCoverages(prev => ({ ...prev, [sectionKey]: open }))}
                  >
                    <div className="border border-border rounded-lg overflow-hidden">
                      <CollapsibleTrigger className="w-full hover:bg-muted/50 transition-colors">
                        <div className="flex flex-col p-4 gap-3">
                          {/* Row 1: Info + Status */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3 md:gap-4">
                              <div className="flex items-center gap-2">
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                <Shield className="w-5 h-5 text-primary" />
                              </div>
                              <div className="text-left">
                                <p className="font-semibold text-sm md:text-base">
                                  <span className="hidden sm:inline">{t.ramqCardNumber}</span>
                                  <span className="sm:hidden">#</span> {section.cardNumber}
                                </p>
                                <p className="text-xs md:text-sm text-muted-foreground">
                                  {section.memberName}{section.isCurrentUser ? ` ${t.currentUserLabel}` : ''}
                                </p>
                              </div>
                            </div>
                            <Badge
                              variant={statusConfig.variant}
                              className={`gap-1 ${cardStatus === 'waiting' ? 'bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100' : ''}`}
                            >
                              <StatusIcon className="w-3 h-3" />
                              <span className="hidden sm:inline">{t.status[cardStatus]}</span>
                            </Badge>
                          </div>

                          {/* Row 2: Action buttons - responsive layout */}
                          <div className="flex gap-2 md:justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleViewCard(section.contactId, section.contactId);
                              }}
                              disabled={loadingCard === section.contactId}
                              className="flex-1 md:flex-none h-10"
                            >
                              {loadingCard === section.contactId ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <>
                                  <CreditCard className="w-4 h-4 mr-1.5" />
                                  <span className="hidden sm:inline">{t.viewCard}</span>
                                  <span className="sm:hidden">{language === "fr" ? "Carte" : "Card"}</span>
                                </>
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="default"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleViewQR(section.contactId, section.contactId);
                              }}
                              disabled={loadingQR === section.contactId}
                              className="flex-1 md:flex-none h-10"
                            >
                              {loadingQR === section.contactId ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <>
                                  <QrCode className="w-4 h-4 mr-1.5" />
                                  <span className="hidden sm:inline">{t.viewQR}</span>
                                  <span className="sm:hidden">QR</span>
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <div className="border-t border-border bg-muted/30 p-4 space-y-4">
                          {/* List of coverage types */}
                          <div className="space-y-3">
                            {section.ramqCoverages.map((coverageData) => {
                              const covStatusConfig = getStatusConfig(coverageData.status);
                              const CovStatusIcon = covStatusConfig.icon;

                              return (
                                <div key={coverageData.coverage.vos_couvertureid} className="bg-card border border-border rounded-lg p-4">
                                  <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                      <Shield className="w-4 h-4 text-primary" />
                                      <p className="font-semibold">
                                        {language === "en" ? coverageData.coverageTypeEn : coverageData.coverageType}
                                      </p>
                                    </div>
                                    <Badge
                                      variant={covStatusConfig.variant}
                                      className={`gap-1 ${coverageData.status === 'waiting' ? 'bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100' : ''}`}
                                    >
                                      <CovStatusIcon className="w-3 h-3" />
                                      {t.status[coverageData.status]}
                                    </Badge>
                                  </div>

                                  {/* Coverage details */}
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3 text-sm">
                                    {coverageData.admissibilityDate && (
                                      <div>
                                        <p className="text-muted-foreground">{language === 'fr' ? "Date d'admissibilité" : "Admissibility Date"}</p>
                                        <p className="font-medium">
                                          {format(coverageData.admissibilityDate, "d MMMM yyyy", { locale: language === "fr" ? fr : undefined })}
                                        </p>
                                      </div>
                                    )}
                                    {coverageData.effectiveDate && (
                                      <div>
                                        <p className="text-muted-foreground">{t.startDate}</p>
                                        <p className="font-medium">
                                          {format(coverageData.effectiveDate, "d MMMM yyyy", { locale: language === "fr" ? fr : undefined })}
                                        </p>
                                      </div>
                                    )}
                                    {coverageData.waitingPeriodDays && String(coverageData.waitingPeriodDays) !== '0' && (
                                      <div>
                                        <p className="text-muted-foreground">{language === 'fr' ? "Délai de carence" : "Waiting Period"}</p>
                                        <p className="font-medium">
                                          {coverageData.waitingPeriodDays} {language === 'fr' ? 'jours' : 'days'}
                                        </p>
                                      </div>
                                    )}
                                    {coverageData.coverageId && (
                                      <div>
                                        <p className="text-muted-foreground">{language === 'fr' ? "Identifiant de couverture" : "Coverage ID"}</p>
                                        <p className="font-mono text-muted-foreground">
                                          {coverageData.coverageId}
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </CollapsibleContent>
                    </div>
                  </Collapsible>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Private Coverages Section */}
      {privateCoverages.length > 0 && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-primary" />
                {t.privateCoveragesTitle}
              </CardTitle>
              <CardDescription>
                {t.privateCoveragesDescription}
              </CardDescription>
            </div>
            {/* No button here - only 1 private coverage allowed and this section only shows when one exists */}
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {privateCoverages.map((coverageData) => {
                const covStatusConfig = getStatusConfig(coverageData.status);
                const CovStatusIcon = covStatusConfig.icon;

                return (
                  <div key={coverageData.coverage.vos_couvertureid} className="border border-border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-primary" />
                        <p className="font-semibold">
                          {coverageData.coverage.vos_typedecouverturename || (language === "fr" ? "Couverture privée" : "Private coverage")}
                        </p>
                      </div>
                      <Badge
                        variant={covStatusConfig.variant}
                        className={`gap-1 ${coverageData.status === 'waiting' ? 'bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100' : ''}`}
                      >
                        <CovStatusIcon className="w-3 h-3" />
                        {t.status[coverageData.status]}
                      </Badge>
                    </div>

                    {/* Coverage details (excluding waiting period for private coverages) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      {coverageData.admissibilityDate && (
                        <div>
                          <p className="text-muted-foreground">{language === 'fr' ? "Date d'admissibilité" : "Admissibility Date"}</p>
                          <p className="font-medium">
                            {format(coverageData.admissibilityDate, "d MMMM yyyy", { locale: language === "fr" ? fr : undefined })}
                          </p>
                        </div>
                      )}
                      {coverageData.effectiveDate && (
                        <div>
                          <p className="text-muted-foreground">{t.startDate}</p>
                          <p className="font-medium">
                            {format(coverageData.effectiveDate, "d MMMM yyyy", { locale: language === "fr" ? fr : undefined })}
                          </p>
                        </div>
                      )}
                      {/* Note: We intentionally don't show waiting period for private coverages as it's always 0 */}
                      {coverageData.coverageId && (
                        <div>
                          <p className="text-muted-foreground">{language === 'fr' ? "Identifiant de couverture" : "Coverage ID"}</p>
                          <p className="font-mono text-muted-foreground">
                            {coverageData.coverageId}
                          </p>
                        </div>
                      )}
                      {coverageData.memberName && (
                        <div>
                          <p className="text-muted-foreground">{t.member}</p>
                          <p className="font-medium">{coverageData.memberName}</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* RAMQ Card Image Modal - Full screen on mobile, larger on desktop */}
      <Dialog open={cardModalOpen} onOpenChange={handleModalClose}>
        <DialogContent className={cn(
          isMobile
            ? "w-screen max-w-none h-screen m-0 rounded-none p-4 flex flex-col"
            : "max-w-6xl w-[90vw]"
        )}>
          <DialogHeader className={isMobile ? "pb-2 flex-shrink-0" : ""}>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary" />
              {t.cardModalTitle}
            </DialogTitle>
            {!isMobile && (
              <DialogDescription>{t.cardModalDescription}</DialogDescription>
            )}
          </DialogHeader>

          {/* PDF Viewer */}
          <div className={cn(
            "w-full border border-border rounded-lg overflow-hidden bg-muted/30",
            isMobile ? "flex-1 min-h-0" : "h-[75vh]"
          )}>
            {cardImageData ? (
              <iframe
                src={cardImageData}
                className="w-full h-full"
                title={t.cardModalTitle}
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            )}
          </div>

          {/* Action Buttons - Prominent on mobile */}
          <div className={cn(
            "flex gap-2 pt-4",
            isMobile ? "flex-col flex-shrink-0" : "justify-end"
          )}>
            <Button
              onClick={handleDownloadCard}
              disabled={!cardImageData}
              className={isMobile ? "w-full h-12" : ""}
              size={isMobile ? "lg" : "default"}
            >
              <Download className="w-4 h-4 mr-2" />
              {t.download}
            </Button>
            <Button
              variant="outline"
              onClick={() => handleModalClose(false)}
              className={isMobile ? "w-full h-12" : ""}
              size={isMobile ? "lg" : "default"}
            >
              {t.close}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* RAMQ QR Code Modal - Full screen on mobile */}
      <Dialog open={qrModalOpen} onOpenChange={handleQRModalClose}>
        <DialogContent className={cn(
          isMobile
            ? "w-screen max-w-none h-screen m-0 rounded-none p-4 flex flex-col"
            : "max-w-2xl"
        )}>
          <DialogHeader className={isMobile ? "pb-2 flex-shrink-0" : ""}>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-primary" />
              {t.qrModalTitle}
            </DialogTitle>
            {!isMobile && (
              <DialogDescription>{t.qrModalDescription}</DialogDescription>
            )}
          </DialogHeader>

          {/* QR Code - Large and centered */}
          <div className={cn(
            "flex items-center justify-center bg-white rounded-lg border border-border",
            isMobile ? "flex-1 min-h-[55vh]" : "h-[50vh]"
          )}>
            {qrImageData ? (
              <img
                src={qrImageData}
                alt={t.qrModalTitle}
                className="max-w-full max-h-full object-contain p-4"
              />
            ) : (
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            )}
          </div>

          {/* Action Buttons - Prominent on mobile */}
          <div className={cn(
            "flex gap-2 pt-4",
            isMobile ? "flex-col flex-shrink-0" : "justify-end"
          )}>
            <Button
              onClick={handleDownloadQR}
              disabled={!qrImageData}
              className={isMobile ? "w-full h-12" : ""}
              size={isMobile ? "lg" : "default"}
            >
              <Download className="w-4 h-4 mr-2" />
              {t.download}
            </Button>
            <Button
              variant="outline"
              onClick={() => handleQRModalClose(false)}
              className={isMobile ? "w-full h-12" : ""}
              size={isMobile ? "lg" : "default"}
            >
              {t.close}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Private Coverage Dialog */}
      <Dialog open={privateCoverageDialogOpen} onOpenChange={handleClosePrivateCoverageDialog}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t.privateCoverageTitle}</DialogTitle>
            <DialogDescription>{t.privateCoverageDescription}</DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Coverage Name */}
            <div className="space-y-2">
              <Label htmlFor="coverage-name">{t.coverageNameLabel}</Label>
              <Input
                id="coverage-name"
                placeholder={t.coverageNamePlaceholder}
                value={coverageName}
                onChange={(e) => setCoverageName(e.target.value)}
              />
            </div>

            {/* Select Family Members */}
            <div className="space-y-3">
              <Label>{t.selectMembersLabel}</Label>
              <p className="text-sm text-muted-foreground">{t.selectMembersDescription}</p>
              <div className="space-y-2 border border-border rounded-lg p-4">
                {selectableMembers.map((member) => (
                  <div key={member.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`member-${member.id}`}
                      checked={selectedMembers.includes(member.id)}
                      onCheckedChange={() => handleToggleMember(member.id)}
                      disabled={member.isCurrentUser}
                    />
                    <label
                      htmlFor={`member-${member.id}`}
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      {member.name} {member.isCurrentUser && `${t.currentUserLabel}`}
                    </label>
                  </div>
                ))}
                {selectableMembers.length === 0 && (
                  <p className="text-sm text-muted-foreground italic">
                    {language === 'fr'
                      ? 'Aucun membre disponible'
                      : 'No members available'}
                  </p>
                )}
              </div>
            </div>

            {/* File Upload */}
            <div className="space-y-2">
              <Label htmlFor="coverage-document">{t.attachDocumentLabel}</Label>
              <p className="text-sm text-muted-foreground mb-2">{t.attachDocumentDescription}</p>
              <div className="flex items-center gap-2">
                <Input
                  id="coverage-document"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => document.getElementById('coverage-document')?.click()}
                  className="gap-2"
                >
                  <Upload className="w-4 h-4" />
                  {t.chooseFile}
                </Button>
                {uploadedFile && (
                  <div className="flex items-center gap-2 text-sm">
                    <FileText className="w-4 h-4 text-primary" />
                    <span className="text-muted-foreground">
                      {t.fileSelected}: <strong>{uploadedFile.name}</strong>
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={handleClosePrivateCoverageDialog}
              disabled={isSubmittingPrivateCoverage}
            >
              {t.cancel}
            </Button>
            <Button
              onClick={handleSubmitPrivateCoverage}
              disabled={isSubmittingPrivateCoverage}
            >
              {isSubmittingPrivateCoverage ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t.submitting}
                </>
              ) : (
                t.submit
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Private Coverage Confirmation Dialog */}
      <AlertDialog open={removePrivateCoverageDialogOpen} onOpenChange={setRemovePrivateCoverageDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.removePrivateCoverageTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.removePrivateCoverageDescription}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRemovingPrivateCoverage}>
              {t.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemovePrivateCoverage}
              disabled={isRemovingPrivateCoverage}
            >
              {isRemovingPrivateCoverage ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t.submitting}
                </>
              ) : (
                t.confirm
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
