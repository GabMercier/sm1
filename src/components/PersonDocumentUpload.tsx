import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { logger } from "@/lib/logger";
import { Upload, FileText, CheckCircle, Eye, Trash2, Loader2, AlertCircle, FileCheck, XCircle, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getDocumentViewUrl, deleteDocument } from "@/services/documentService";
import { useToast } from "@/hooks/use-toast";

export interface UploadedDocument {
  id: string;
  type?: 'csq' | 'introLetter' | 'passport' | 'birthCertificate' | 'other';
  fileName: string;
  uploadDate: Date;
  documentNumber?: string;
  // New fields from flow response
  documentId?: string;
  documentType?: string; // Human-readable label
  documentTypeCode?: number; // Numeric code from Dataverse
  validityStatus?: string; // Human-readable label
  validityStatusCode?: 'confirmed' | 'pending' | 'invalid' | 'na'; // For logic
  analysisComplete?: boolean;
  aiExplanation?: string; // AI explanation for N/A status
  uploadStatus?: 'pending' | 'uploading' | 'analyzing' | 'success' | 'error';
  errorMessage?: string;
}

interface PersonDocumentUploadProps {
  personId: string;
  personName: string;
  isMinor?: boolean;
  documents: UploadedDocument[];
  onDocumentsChange: (documents: UploadedDocument[]) => void;
  onUpload?: (files: File[]) => Promise<void>; // New upload handler
}

export const PersonDocumentUpload = ({
  personId,
  personName,
  isMinor = false,
  documents,
  onDocumentsChange,
  onUpload,
}: PersonDocumentUploadProps) => {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [dragActive, setDragActive] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadPhase, setUploadPhase] = useState<'uploading' | 'reading' | 'analyzing'>('uploading');
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);

  const content = {
    fr: {
      dropZoneTitle: "Zone de dépôt des documents",
      dragDrop: "Glissez-déposez vos documents ici ou",
      browse: "Parcourir",
      formats: "Formats acceptés : PDF, JPG, PNG",
      maxSize: "Taille maximum : 10 MB par fichier",
      multipleFiles: "Vous pouvez sélectionner plusieurs fichiers à la fois",
      documentsFor: "Documents pour",
      uploadedDocuments: "Documents téléversés",
      pendingDocuments: "Documents en attente",
      noDocuments: "Aucun document téléversé",
      view: "Consulter",
      delete: "Supprimer",
      fileCount: "fichier(s)",
      uploadButton: "Téléverser les documents",
      uploading: "Téléversement en cours...",
      reading: "Lecture en cours...",
      analyzing: "Analyse en cours...",
      uploadSuccess: "Téléversement réussi",
      uploadError: "Erreur lors du téléversement",
      validityConfirmed: "Confirmé",
      validityPending: "En attente de confirmation",
      validityInvalid: "Non valide",
      validityNA: "N/A",
      documentType: "Type",
      clear: "Effacer",
      requiredDocuments: "Documents requis",
      allDocumentsComplete: "Tous les documents obligatoires sont téléversés !",
      allDocumentsCompleteDesc: "Votre dossier documentaire est complet. Vous pouvez passer à l'étape suivante.",
      deleteConfirm: "Êtes-vous sûr de vouloir supprimer ce document ?",
      deleteSuccess: "Document supprimé avec succès",
      deleteError: "Erreur lors de la suppression du document",
      deleting: "Suppression en cours...",
    },
    en: {
      dropZoneTitle: "Document Upload Area",
      dragDrop: "Drag and drop your documents here or",
      browse: "Browse",
      formats: "Accepted formats: PDF, JPG, PNG",
      maxSize: "Maximum size: 10 MB per file",
      multipleFiles: "You can select multiple files at once",
      documentsFor: "Documents for",
      uploadedDocuments: "Uploaded Documents",
      pendingDocuments: "Pending Documents",
      noDocuments: "No documents uploaded",
      view: "View",
      delete: "Delete",
      fileCount: "file(s)",
      uploadButton: "Upload Documents",
      uploading: "Uploading...",
      reading: "Reading...",
      analyzing: "Analyzing...",
      uploadSuccess: "Upload successful",
      uploadError: "Upload error",
      validityConfirmed: "Confirmed",
      validityPending: "Pending confirmation",
      validityInvalid: "Invalid",
      validityNA: "N/A",
      documentType: "Type",
      clear: "Clear",
      requiredDocuments: "Required Documents",
      allDocumentsComplete: "All required documents are uploaded!",
      allDocumentsCompleteDesc: "Your document file is complete. You can proceed to the next step.",
      deleteConfirm: "Are you sure you want to delete this document?",
      deleteSuccess: "Document deleted successfully",
      deleteError: "Error deleting document",
      deleting: "Deleting...",
    },
  };

  const t = content[language];

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(Array.from(e.target.files));
    }
  };

  const handleFiles = (files: File[]) => {
    // Filter only allowed file types: PDF, JPG, PNG
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png'];

    const validFiles = files.filter(file => {
      const isValidType = allowedTypes.includes(file.type.toLowerCase());
      const hasValidExtension = allowedExtensions.some(ext =>
        file.name.toLowerCase().endsWith(ext)
      );

      if (!isValidType && !hasValidExtension) {
        toast({
          title: language === 'fr' ? 'Type de fichier non accepté' : 'File type not accepted',
          description: language === 'fr'
            ? `Le fichier "${file.name}" n'est pas un format accepté. Seuls les fichiers PDF, JPG et PNG sont acceptés.`
            : `The file "${file.name}" is not an accepted format. Only PDF, JPG and PNG files are accepted.`,
          variant: 'destructive',
        });
        return false;
      }

      return true;
    });

    if (validFiles.length > 0) {
      setPendingFiles(prev => [...prev, ...validFiles]);
    }
  };

  const removePendingFile = (index: number) => {
    setPendingFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (!onUpload || pendingFiles.length === 0) return;

    setIsUploading(true);

    try {
      // Phase 1: Uploading
      setUploadPhase('uploading');
      await new Promise(resolve => setTimeout(resolve, 2500)); // Show uploading phase

      // Phase 2: Reading
      setUploadPhase('reading');
      await new Promise(resolve => setTimeout(resolve, 3500)); // Show reading phase

      // Phase 3: Analyzing
      setUploadPhase('analyzing');

      // Call the upload handler
      await onUpload(pendingFiles);

      // Clear pending files after successful upload
      setPendingFiles([]);
    } catch (error) {
      logger.error('Upload failed:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (doc: UploadedDocument) => {
    // Confirm deletion
    if (!window.confirm(t.deleteConfirm)) {
      return;
    }

    // If document has a documentId, call the Flow to delete from Dynamics
    if (doc.documentId) {
      setDeletingDocId(doc.id);

      try {
        await deleteDocument(doc.documentId);

        // Remove from local state
        onDocumentsChange(documents.filter(d => d.id !== doc.id));

        toast({
          title: t.deleteSuccess,
          description: doc.fileName,
        });
      } catch (error) {
        logger.error('Error deleting document:', error);
        toast({
          title: t.deleteError,
          description: error instanceof Error ? error.message : 'Unknown error',
          variant: 'destructive',
        });
      } finally {
        setDeletingDocId(null);
      }
    } else {
      // No documentId, just remove from local state
      onDocumentsChange(documents.filter(d => d.id !== doc.id));
    }
  };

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

  const getUploadPhaseText = () => {
    switch (uploadPhase) {
      case 'uploading':
        return t.uploading;
      case 'reading':
        return t.reading;
      case 'analyzing':
        return t.analyzing;
      default:
        return t.uploading;
    }
  };

  const getValidityBadge = (doc: UploadedDocument) => {
    // Use validityStatusCode if available, otherwise fall back to checking the label
    const statusCode = doc.validityStatusCode ||
      (doc.validityStatus === 'confirmé' ? 'confirmed' : 'pending');

    switch (statusCode) {
      case 'confirmed':
        return (
          <Badge variant="default" className="bg-success text-success-foreground">
            <CheckCircle className="w-3 h-3 mr-1" />
            {doc.validityStatus || t.validityConfirmed}
          </Badge>
        );
      case 'invalid':
        return (
          <Badge variant="destructive">
            <XCircle className="w-3 h-3 mr-1" />
            {doc.validityStatus || t.validityInvalid}
          </Badge>
        );
      case 'na':
        return (
          <Badge variant="secondary">
            <Info className="w-3 h-3 mr-1" />
            {doc.validityStatus || t.validityNA}
          </Badge>
        );
      case 'pending':
      default:
        return (
          <Badge variant="secondary">
            <AlertCircle className="w-3 h-3 mr-1" />
            {doc.validityStatus || t.validityPending}
          </Badge>
        );
    }
  };

  // Required document types - base documents for everyone
  const baseRequiredDocTypes = [
    { code: 951780000, label: { fr: 'Certificat de sélection du Québec (CSQ)', en: 'Quebec Selection Certificate (CSQ)' } },
    { code: 951780001, label: { fr: "Point d'entrée (PDE)", en: 'Point of Entry (POE)' } },
    { code: 951780002, label: { fr: 'Passeport', en: 'Passport' } },
  ];

  // Birth certificate is ONLY required for minors (children)
  const birthCertificateDocType = { code: 951780003, label: { fr: 'Certificat de naissance', en: 'Birth Certificate' } };

  // Build the required document types list based on whether person is a minor
  const requiredDocTypes = isMinor
    ? [...baseRequiredDocTypes, birthCertificateDocType]
    : baseRequiredDocTypes;

  // Check which required documents have confirmed or pending status (for checklist)
  const getDocumentStatus = (typeCode: number): boolean => {
    return documents.some(doc =>
      doc.documentTypeCode === typeCode && (doc.validityStatusCode === 'confirmed' || doc.validityStatusCode === 'pending')
    );
  };

  return (
    <div className="space-y-6 border border-border rounded-lg p-6 bg-card">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">
            {t.documentsFor} {personName}
          </h3>
        </div>
      </div>

      {/* Required Documents Checklist */}
      <div className="bg-muted/30 rounded-lg p-4">
        <h4 className="font-semibold text-sm text-foreground mb-3">{t.requiredDocuments}</h4>
        <div className="space-y-2">
          {requiredDocTypes.map((docType) => {
            const isComplete = getDocumentStatus(docType.code);
            return (
              <div
                key={docType.code}
                className="flex items-center gap-3"
              >
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0",
                  isComplete
                    ? "bg-success border-success"
                    : "border-muted-foreground"
                )}>
                  {isComplete && (
                    <CheckCircle className="w-4 h-4 text-white" />
                  )}
                </div>
                <span className={cn(
                  "text-sm",
                  isComplete ? "text-foreground font-medium" : "text-muted-foreground"
                )}>
                  {docType.label[language]}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upload Area */}
      <div
        className={cn(
          "border-2 border-dashed rounded-lg p-8 transition-colors",
          dragActive
            ? "border-primary bg-primary/5"
            : "border-input hover:border-primary/50"
        )}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <div className="flex flex-col items-center justify-center gap-4">
          <Upload className="w-12 h-12 text-muted-foreground" />
          <div className="text-center">
            <p className="text-sm text-foreground">
              {t.dragDrop}{" "}
              <label htmlFor={`file-upload-${personId}`} className="text-primary hover:underline cursor-pointer font-semibold">
                {t.browse}
              </label>
            </p>
            <input
              id={`file-upload-${personId}`}
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleChange}
              multiple
              disabled={isUploading}
            />
          </div>
          <div className="text-xs text-muted-foreground text-center space-y-1">
            <p>{t.formats}</p>
            <p>{t.maxSize}</p>
            <p className="font-medium text-primary">{t.multipleFiles}</p>
          </div>
        </div>
      </div>

      {/* Pending Files */}
      {pendingFiles.length > 0 && (
        <div className="space-y-3 bg-muted/30 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm text-foreground">{t.pendingDocuments}</h4>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPendingFiles([])}
              disabled={isUploading}
            >
              {t.clear}
            </Button>
          </div>

          <div className="space-y-2">
            {pendingFiles.map((file, index) => (
              <div
                key={`pending-${index}`}
                className="border border-border bg-card rounded-lg p-3 flex items-center justify-between"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removePendingFile(index)}
                  disabled={isUploading}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>

          {/* Upload Button with Loading States */}
          <Button
            onClick={handleUpload}
            disabled={isUploading || !onUpload}
            className="w-full"
            size="lg"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {getUploadPhaseText()}
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                {t.uploadButton} ({pendingFiles.length})
              </>
            )}
          </Button>
        </div>
      )}

      {/* Uploaded Documents List */}
      {documents.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-semibold text-sm text-foreground">{t.uploadedDocuments}</h4>
          <div className="space-y-2">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="border border-border rounded-lg p-3 hover:bg-muted/20 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <FileCheck className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <div>
                        <p className="text-sm font-medium text-foreground truncate">
                          {doc.fileName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {doc.uploadDate.toLocaleDateString(language === 'fr' ? 'fr-CA' : 'en-CA')}
                        </p>
                      </div>

                      {/* Analysis Results */}
                      {doc.analysisComplete && (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {doc.documentType && (
                              <Badge variant="outline" className="text-xs">
                                {t.documentType}: {doc.documentType}
                              </Badge>
                            )}
                            {getValidityBadge(doc)}
                          </div>

                          {/* AI Explanation for N/A or Invalid status */}
                          {(doc.validityStatusCode === 'na' || doc.validityStatusCode === 'invalid') && doc.aiExplanation && (
                            <Alert className="mt-2">
                              <Info className="h-4 w-4" />
                              <AlertDescription className="text-xs">
                                {doc.aiExplanation}
                              </AlertDescription>
                            </Alert>
                          )}
                        </div>
                      )}

                      {/* Error Message */}
                      {doc.uploadStatus === 'error' && doc.errorMessage && (
                        <Alert variant="destructive" className="mt-2">
                          <AlertCircle className="h-4 w-4" />
                          <AlertDescription className="text-xs">
                            {doc.errorMessage}
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleViewDocument(doc.documentId)}
                      disabled={!doc.documentId}
                      title={doc.documentId ? t.view : 'Document ID not available'}
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(doc)}
                      disabled={deletingDocId === doc.id}
                      className="text-destructive hover:text-destructive"
                    >
                      {deletingDocId === doc.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
