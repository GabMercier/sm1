import { useState, useMemo } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useMultipleFamilyMembers } from "@/hooks/use-family-members";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getDocumentViewUrl } from "@/services/documentService";
import { canViewMemberDocuments, type FamilyMember as PermissionFamilyMember } from "@/services/familyPermissionService";
import { usePermissions } from "@/hooks/use-permissions";
import { ProfileDocumentUploadModal } from "@/components/profile/ProfileDocumentUploadModal";
import { logger } from "@/lib/logger";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FileText,
  Upload,
  Eye,
  RefreshCw,
  CheckCircle,
  Clock,
  AlertTriangle,
  FileImage,
  File,
  Shield,
  CreditCard,
  User,
  Users
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import type { NormalizedContactData } from "@/types/contact";

interface Document {
  id: string;
  name: string;
  nameEn: string;
  type: "identity" | "coverage" | "submitted";
  status: "validated" | "analyzing" | "missing" | "issued";
  uploadDate?: Date;
  fileType?: string;
  isHealthCard?: boolean;
}

interface ProfileDocumentsTabProps {
  contactData?: NormalizedContactData;
}

export const ProfileDocumentsTab = ({ contactData }: ProfileDocumentsTabProps) => {
  const { language } = useLanguage();
  const { isHidden } = usePermissions();
  const [healthCardDialogOpen, setHealthCardDialogOpen] = useState(false);

  const handleViewDocument = (documentId: string | undefined) => {
    if (!documentId) {
      logger.warn('No document ID available for viewing');
      return;
    }

    // Get the environment-aware document URL
    const documentUrl = getDocumentViewUrl(documentId);

    // Open in new tab
    window.open(documentUrl, '_blank', 'noopener,noreferrer');
  };

  // Get ALL unique family IDs and fetch detailed family members with their documents
  const familyIds = useMemo(() => {
    const ids = new Set<string>();
    contactData?.familyMembers?.forEach(m => {
      if (m.vos_famille) {
        ids.add(m.vos_famille);
      }
    });
    return Array.from(ids);
  }, [contactData?.familyMembers]);
  const { familyMembers: detailedFamilyMembers, isLoading: isLoadingFamilyMembers, refetch } = useMultipleFamilyMembers(familyIds);

  // Upload modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedMemberForUpload, setSelectedMemberForUpload] = useState<{
    contactId: string;
    memberName: string;
    memberInfo: {
      firstName: string;
      lastName: string;
      dateOfBirth?: string;
      email?: string;
    };
  } | null>(null);

  const handleOpenUploadModal = (
    contactId: string,
    memberName: string,
    memberInfo: { firstName: string; lastName: string; dateOfBirth?: string; email?: string }
  ) => {
    setSelectedMemberForUpload({ contactId, memberName, memberInfo });
    setUploadModalOpen(true);
  };

  const handleUploadSuccess = () => {
    refetch(); // Refresh documents list
    setUploadModalOpen(false);
    setSelectedMemberForUpload(null);
  };

  // Map document type codes to our internal types
  const getDocType = (typeCode?: number): Document['type'] => {
    if (!typeCode) return "submitted";
    // Common document types based on vos_typededocument
    // 951780002 = Passeport, 951780000 = CSQ, 951780001 = Point d'entrée (PDE), etc.
    if (typeCode === 951780002 || typeCode === 951780000 || typeCode === 951780001 || typeCode === 951780003) {
      return "identity";
    }
    return "submitted";
  };

  // Map status codes to our internal status
  const getDocStatus = (statuscode?: number, statecode?: number): Document['status'] => {
    if (statecode === 1) return "validated"; // Active
    if (statuscode === 1) return "validated"; // Active
    if (statuscode === 2) return "analyzing"; // Inactive or processing
    return "validated";
  };

  // Get file type from filename
  const getFileType = (filename?: string): string | undefined => {
    if (!filename) return undefined;
    const ext = filename.split('.').pop()?.toLowerCase();
    return ext;
  };

  // Convert real documents to Document format
  const uploadedDocuments: Document[] = contactData?.documents.map((doc) => ({
    id: doc.vos_documentid,
    name: doc.vos_typededocumentname || doc.vos_fichier_name || "Document",
    nameEn: doc.vos_typededocumentname || doc.vos_fichier_name || "Document",
    type: getDocType(doc.vos_typededocument),
    status: getDocStatus(doc.statuscode, doc.statecode),
    uploadDate: doc.createdon ? new Date(doc.createdon) : undefined,
    fileType: getFileType(doc.vos_fichier_name),
    isHealthCard: false,
  })) || [];

  // Add health card if exists
  const healthCardDocs: Document[] = contactData?.ramqCards.map((card) => ({
    id: card.vos_carteramqid,
    name: "Carte d'assurance maladie",
    nameEn: "Health Insurance Card",
    type: "coverage" as const,
    status: card.statecode === 0 ? "issued" : "missing",
    isHealthCard: true,
  })) || [];

  const documents: Document[] = [...uploadedDocuments, ...healthCardDocs];

  // Get current user info for permission checking
  const currentUserId = contactData?.contactId || "";
  const currentUserIsRep = contactData?.isRepresentant || false;

  // Group documents by contact with permission filtering
  // Use a more stable memoization to prevent re-renders during accordion animations
  const documentsByContact = useMemo(() => {
    const groups: Record<string, {
      memberName: string;
      contactId: string;
      documents: Document[];
      canUpload: boolean;
      memberInfo: {
        firstName: string;
        lastName: string;
        dateOfBirth?: string;
        email?: string;
      };
    }> = {};

    // Group documents by their associated contact
    detailedFamilyMembers.forEach(member => {
      // Skip members hidden by backend permissions
      if (isHidden(member.memberId)) return;

      const firstName = member.contact.fullName?.split(' ')[0] || '';
      const lastName = member.contact.fullName?.split(' ').slice(1).join(' ') || '';

      // Check if current user has permission to view this member's documents
      // Convert numeric consent code to ConsentLevel string
      // Note: contactData.familyMembers only has the logged-in user's records, not other members
      // For other members in the same family, if user is a representative, default to 'full' access
      const rawConsent = contactData?.familyMembers?.find(fm => fm.vos_contact === member.contactId)?.vos_consentement;
      const consentLevel = rawConsent === 951780000 ? 'full' as const
        : rawConsent === 951780001 ? 'viewonly' as const
        : rawConsent === 951780002 ? 'limited' as const
        : currentUserIsRep ? 'full' as const  // Representatives can view family members
        : null;

      const permissionMember: PermissionFamilyMember = {
        contactid: member.contactId,
        firstname: firstName,
        lastname: lastName,
        birthdate: member.contact.birthdate,
        vos_consentement: consentLevel,
        vos_representantfamilial: member.isRepresentative === true,
        vos_famille: member.familyId,
      };

      const canView = canViewMemberDocuments({
        currentUserId,
        currentUserIsRep,
        currentUserFamilyIds: [member.familyId || ''],
        targetMember: permissionMember,
      });

      // Skip this member if user doesn't have permission to view their documents
      if (!canView) {
        return;
      }

      // Get documents for this member from the detailed data
      // Check if documents is an array (it should be after normalization in familyDataService)
      const memberDocuments = Array.isArray(member.documents) ? member.documents : [];

      const memberDocs: Document[] = memberDocuments.map((doc) => ({
        id: doc.vos_documentid,
        name: doc.vos_typededocumentname || doc.vos_fichier_name || "Document",
        nameEn: doc.vos_typededocumentname || doc.vos_fichier_name || "Document",
        type: getDocType(doc.vos_typededocument),
        status: getDocStatus(doc.statuscode, doc.statecode),
        uploadDate: doc.createdon ? new Date(doc.createdon) : undefined,
        fileType: getFileType(doc.vos_fichier_name),
        isHealthCard: false,
      }));

      // Add health cards for this member
      const memberHealthCards: Document[] = (contactData?.ramqCards || [])
        .filter(card => card.vos_contactproprietaire === member.contactId)
        .map((card) => ({
          id: card.vos_carteramqid,
          name: "Carte d'assurance maladie",
          nameEn: "Health Insurance Card",
          type: "coverage" as const,
          status: (card.statecode === 0 ? "issued" : "missing") as Document["status"],
          isHealthCard: true,
        }));

      const allMemberDocs = [...memberDocs, ...memberHealthCards];

      // Include member even if they have no documents (so they can upload)
      groups[member.contactId] = {
        memberName: member.contact.fullName,
        contactId: member.contactId,
        documents: allMemberDocs,
        canUpload: true, // Permission already checked above
        memberInfo: {
          firstName,
          lastName,
          dateOfBirth: member.contact.birthdate,
          email: member.contact.email,
        },
      };
    });

    return groups;
  }, [detailedFamilyMembers, contactData?.ramqCards, currentUserId, currentUserIsRep, contactData?.familyMembers, isHidden]);

  // Memoize the accordion entries to prevent re-creation during collapse
  const accordionEntries = useMemo(() => {
    return Object.entries(documentsByContact);
  }, [documentsByContact]);

  const content = {
    fr: {
      title: "Mes documents",
      description: "Gérez vos documents d'identité et pièces justificatives.",
      missingAlert: "Des documents sont manquants pour finaliser votre couverture RAMQ.",
      identityDocs: "Documents d'identité",
      identityDocsDesc: "Passeport, lettre d'introduction, CSQ, etc.",
      coverageDocs: "Documents de couverture",
      coverageDocsDesc: "Carte d'assurance maladie et preuves d'assurance.",
      submittedDocs: "Documents soumis",
      submittedDocsDesc: "Pièces justificatives téléversées.",
      status: {
        validated: "Validé",
        analyzing: "En analyse",
        missing: "Manquant",
        issued: "Émise",
      },
      uploadDate: "Déposé le",
      view: "Consulter",
      replace: "Remplacer",
      upload: "Téléverser",
      openInPopup: "Ouvrir",
      healthCardTitle: "Carte d'assurance maladie",
    },
    en: {
      title: "My Documents",
      description: "Manage your identity documents and supporting documents.",
      missingAlert: "Documents are missing to finalize your RAMQ coverage.",
      identityDocs: "Identity Documents",
      identityDocsDesc: "Passport, introduction letter, CSQ, etc.",
      coverageDocs: "Coverage Documents",
      coverageDocsDesc: "Health insurance card and insurance proofs.",
      submittedDocs: "Submitted Documents",
      submittedDocsDesc: "Uploaded supporting documents.",
      status: {
        validated: "Validated",
        analyzing: "Analyzing",
        missing: "Missing",
        issued: "Issued",
      },
      uploadDate: "Uploaded on",
      view: "View",
      replace: "Replace",
      upload: "Upload",
      openInPopup: "Open",
      healthCardTitle: "Health Insurance Card",
    },
  };

  const t = content[language];

  const hasMissingDocs = documents.some(d => d.status === "missing");

  const getStatusIcon = (status: Document["status"]) => {
    switch (status) {
      case "validated":
      case "issued":
        return <CheckCircle className="w-4 h-4 text-success" />;
      case "analyzing":
        return <Clock className="w-4 h-4 text-warning" />;
      case "missing":
        return <AlertTriangle className="w-4 h-4 text-destructive" />;
    }
  };

  const getStatusVariant = (status: Document["status"]): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case "validated":
      case "issued":
        return "default";
      case "analyzing":
        return "secondary";
      case "missing":
        return "destructive";
      default:
        return "outline";
    }
  };

  const getFileIcon = (fileType?: string) => {
    if (fileType === "pdf") return <FileText className="w-8 h-8 text-destructive" />;
    if (fileType === "jpg" || fileType === "png") return <FileImage className="w-8 h-8 text-primary" />;
    return <File className="w-8 h-8 text-muted-foreground" />;
  };

  const getCategoryIcon = (type: Document["type"]) => {
    switch (type) {
      case "identity":
        return <CreditCard className="w-5 h-5 text-primary" />;
      case "coverage":
        return <Shield className="w-5 h-5 text-primary" />;
      case "submitted":
        return <FileText className="w-5 h-5 text-primary" />;
    }
  };

  const renderHealthCard = () => (
    <div 
      className="relative w-full aspect-[1.6/1] rounded-lg overflow-hidden"
      style={{
        background: "linear-gradient(135deg, #e8d5a0 0%, #c9b896 30%, #a8c4a0 60%, #7ba888 100%)",
      }}
    >
      {/* Header */}
      <div className="absolute top-3 left-4 right-4 flex items-start justify-between">
        <div>
          <p className="text-[10px] text-gray-700 font-medium">Régie de l'assurance maladie</p>
          <p className="text-xl font-bold text-[#003366]">Québec</p>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-lg">⚜</span>
        </div>
      </div>

      {/* NAM */}
      <div className="absolute top-14 left-4">
        <p className="text-[8px] text-gray-600 uppercase">NUMÉRO D'ASSURANCE MALADIE</p>
        <p className="text-lg font-mono font-bold text-[#003366] tracking-wider">BENM 8503 1512</p>
      </div>

      {/* Member Name */}
      <div className="absolute top-24 left-4">
        <p className="text-[8px] text-gray-600 uppercase">⚡ PRÉNOM ET NOM À LA NAISSANCE ⚡</p>
        <p className="text-sm font-semibold text-[#003366]">ANISA BEN MANSOUR</p>
      </div>

      {/* Birth Date & Sex Row */}
      <div className="absolute bottom-12 left-4 flex gap-8">
        <div>
          <p className="text-[8px] text-gray-600 uppercase">NOM DE L'ÉPOUX ET/OU NO SÉQUENTIEL À</p>
          <p className="text-sm font-mono text-[#003366]">85 03 15 F</p>
        </div>
      </div>

      {/* Expiration */}
      <div className="absolute bottom-3 right-4 text-right">
        <p className="text-[8px] text-gray-600 uppercase">EXPIRATION</p>
        <p className="text-sm font-mono font-bold text-[#003366]">2026 01</p>
      </div>
    </div>
  );

  const renderDocumentCard = (doc: Document) => {
    if (doc.isHealthCard) {
      return (
        <div
          key={doc.id}
          className="flex items-center gap-4 p-4 border border-border rounded-lg hover:border-primary/30 transition-colors bg-success/5"
        >
          <div className="flex-shrink-0">
            <div className="w-12 h-12 rounded-lg bg-success/20 flex items-center justify-center">
              <CreditCard className="w-6 h-6 text-success" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-foreground truncate">
              {language === "en" ? doc.nameEn : doc.name}
            </p>
            <p className="text-sm text-success">
              {language === "fr" ? "Carte disponible" : "Card available"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="default" className="gap-1 bg-success">
              {getStatusIcon(doc.status)}
              {t.status[doc.status]}
            </Badge>
            <Button size="sm" onClick={() => setHealthCardDialogOpen(true)}>
              <Eye className="w-4 h-4 mr-1" />
              {t.openInPopup}
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div
        key={doc.id}
        className="flex items-center gap-4 p-4 border border-border rounded-lg hover:border-primary/30 transition-colors"
      >
        <div className="flex-shrink-0">
          {doc.status === "missing" ? (
            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
              <Upload className="w-6 h-6 text-muted-foreground" />
            </div>
          ) : (
            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
              {getFileIcon(doc.fileType)}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-foreground truncate">
            {language === "en" ? doc.nameEn : doc.name}
          </p>
          {doc.uploadDate && (
            <p className="text-sm text-muted-foreground">
              {t.uploadDate} {format(doc.uploadDate, "d MMM yyyy", { locale: language === "fr" ? fr : undefined })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {doc.status === "validated" || doc.status === "issued" ? (
            <span className="flex items-center gap-1.5 text-sm text-green-600">
              <CheckCircle className="w-4 h-4" />
              {t.status[doc.status]}
            </span>
          ) : (
            <Badge variant={getStatusVariant(doc.status)} className="gap-1">
              {getStatusIcon(doc.status)}
              {t.status[doc.status]}
            </Badge>
          )}
          {doc.status === "missing" ? (
            <Button size="sm">
              <Upload className="w-4 h-4 mr-1" />
              {t.upload}
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => handleViewDocument(doc.id)}>
              <Eye className="w-4 h-4 mr-1" />
              {t.view}
            </Button>
          )}
        </div>
      </div>
    );
  };

  // Keep these for backwards compatibility if needed
  // const identityDocs = documents.filter(d => d.type === "identity");
  // const coverageDocs = documents.filter(d => d.type === "coverage");
  // const submittedDocs = documents.filter(d => d.type === "submitted");

  // Show loading state while fetching family members
  if (isLoadingFamilyMembers) {
    return (
      <div className="flex items-center justify-center py-8">
        <RefreshCw className="w-6 h-6 animate-spin text-primary" />
        <span className="ml-2 text-muted-foreground">
          {language === "fr" ? "Chargement des documents..." : "Loading documents..."}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {hasMissingDocs && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{t.missingAlert}</AlertDescription>
        </Alert>
      )}

      {/* Documents grouped by family member */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            {language === "fr" ? "Documents par membre de la famille" : "Documents by Family Member"}
          </CardTitle>
          <CardDescription>
            {language === "fr"
              ? "Voir les documents organisés par membre de la famille"
              : "View documents organized by family member"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {accordionEntries.length > 0 ? (
            <Accordion type="multiple" className="w-full">
              {accordionEntries.map(([contactId, { memberName, documents: memberDocs, canUpload, memberInfo }]) => {
                // Pre-filter documents by type to avoid recreating arrays on each render
                const identityDocs = memberDocs.filter(d => d.type === "identity");
                const coverageDocs = memberDocs.filter(d => d.type === "coverage");
                const submittedDocs = memberDocs.filter(d => d.type === "submitted");

                return (
                  <AccordionItem key={contactId} value={contactId}>
                    <AccordionTrigger className="hover:no-underline">
                      <div className="flex items-center justify-between w-full pr-4">
                        <div className="flex items-center gap-3">
                          <User className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium">{memberName}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">
                            {memberDocs.length} {language === "fr" ? "document(s)" : "document(s)"}
                          </Badge>
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-6 pt-4">
                        {/* Upload Button */}
                        {canUpload && (
                          <div className="flex justify-end pb-4">
                            <Button
                              onClick={() => handleOpenUploadModal(contactId, memberName, memberInfo)}
                              size="sm"
                            >
                              <Upload className="w-4 h-4 mr-2" />
                              {language === "fr" ? "Téléverser" : "Upload"}
                            </Button>
                          </div>
                        )}

                        {/* Identity Documents for this member */}
                        {identityDocs.length > 0 && (
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 px-2">
                              {getCategoryIcon("identity")}
                              <h4 className="font-medium text-sm">{t.identityDocs}</h4>
                            </div>
                            <div className="space-y-2">
                              {identityDocs.map(renderDocumentCard)}
                            </div>
                          </div>
                        )}

                        {/* Coverage Documents for this member */}
                        {coverageDocs.length > 0 && (
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 px-2">
                              {getCategoryIcon("coverage")}
                              <h4 className="font-medium text-sm">{t.coverageDocs}</h4>
                            </div>
                            <div className="space-y-2">
                              {coverageDocs.map(renderDocumentCard)}
                            </div>
                          </div>
                        )}

                        {/* Submitted Documents for this member */}
                        {submittedDocs.length > 0 && (
                          <div className="space-y-3">
                            <div className="flex items-center gap-2 px-2">
                              {getCategoryIcon("submitted")}
                              <h4 className="font-medium text-sm">{t.submittedDocs}</h4>
                            </div>
                            <div className="space-y-2">
                              {submittedDocs.map(renderDocumentCard)}
                            </div>
                          </div>
                        )}

                        {/* No documents message */}
                        {memberDocs.length === 0 && (
                          <p className="text-muted-foreground text-center py-4 text-sm">
                            {language === "fr" ? "Aucun document pour ce membre" : "No documents for this member"}
                          </p>
                        )}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          ) : (
            <p className="text-muted-foreground text-center py-8">
              {language === "fr" ? "Aucun document trouvé" : "No documents found"}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Health Card Dialog */}
      <Dialog open={healthCardDialogOpen} onOpenChange={setHealthCardDialogOpen}>
        <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle>{t.healthCardTitle}</DialogTitle>
          </DialogHeader>
          <div className="p-4">
            {renderHealthCard()}
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Document Modal */}
      {selectedMemberForUpload && (
        <ProfileDocumentUploadModal
          open={uploadModalOpen}
          onOpenChange={setUploadModalOpen}
          contactId={selectedMemberForUpload.contactId}
          memberName={selectedMemberForUpload.memberName}
          memberInfo={selectedMemberForUpload.memberInfo}
          onUploadSuccess={handleUploadSuccess}
        />
      )}
    </div>
  );
};
