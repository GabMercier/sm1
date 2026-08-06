import React, { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/hooks/use-language';
import { Upload, FileText, X, Loader2, AlertCircle } from 'lucide-react';
import { uploadDocumentToContact } from '@/services/documentService';
import { cn } from '@/lib/utils';

interface ProfileDocumentUploadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contactId: string;
  memberName: string;
  memberInfo: {
    firstName: string;
    lastName: string;
    dateOfBirth?: string;
    email?: string;
  };
  onUploadSuccess: () => void;
}

const DOCUMENT_TYPES: Record<number, { fr: string; en: string }> = {
  951780000: { fr: 'Certificat de sélection du Québec (CSQ)', en: 'Quebec Selection Certificate (CSQ)' },
  951780001: { fr: "Point d'entrée (PDE)", en: 'Point of Entry (POE)' },
  951780002: { fr: 'Passeport', en: 'Passport' },
  951780003: { fr: 'Certificat de naissance', en: 'Birth Certificate' },
  951780004: { fr: 'Autre', en: 'Other' }
};

export const ProfileDocumentUploadModal: React.FC<ProfileDocumentUploadModalProps> = ({
  open,
  onOpenChange,
  contactId,
  memberName,
  memberInfo,
  onUploadSuccess
}) => {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [selectedDocumentType, setSelectedDocumentType] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const content = {
    fr: {
      title: 'Téléverser un document',
      titleFor: 'pour',
      description: 'Sélectionnez le type de document et le fichier à téléverser',
      documentTypeLabel: 'Type de document',
      documentTypePlaceholder: 'Sélectionnez un type',
      fileLabel: 'Fichier',
      dragDrop: 'Glissez-déposez votre fichier ici ou',
      browse: 'Parcourir',
      formats: 'Formats acceptés : PDF, JPG, PNG',
      maxSize: 'Taille maximum : 10 MB',
      selectedFile: 'Fichier sélectionné',
      remove: 'Supprimer',
      cancel: 'Annuler',
      upload: 'Téléverser',
      uploading: 'Téléversement en cours...',
      successTitle: 'Document téléversé',
      successMessage: 'Le document a été téléversé avec succès',
      errorTitle: 'Erreur',
      invalidFormat: 'Format de fichier non accepté. Seuls les fichiers PDF, JPG et PNG sont acceptés.',
      fileTooBig: 'Le fichier est trop volumineux. La taille maximum est de 10 MB.',
    },
    en: {
      title: 'Upload Document',
      titleFor: 'for',
      description: 'Select document type and file to upload',
      documentTypeLabel: 'Document type',
      documentTypePlaceholder: 'Select a type',
      fileLabel: 'File',
      dragDrop: 'Drag and drop your file here or',
      browse: 'Browse',
      formats: 'Accepted formats: PDF, JPG, PNG',
      maxSize: 'Maximum size: 10 MB',
      selectedFile: 'Selected file',
      remove: 'Remove',
      cancel: 'Cancel',
      upload: 'Upload',
      uploading: 'Uploading...',
      successTitle: 'Document uploaded',
      successMessage: 'Document uploaded successfully',
      errorTitle: 'Error',
      invalidFormat: 'File format not accepted. Only PDF, JPG and PNG files are accepted.',
      fileTooBig: 'File is too large. Maximum size is 10 MB.',
    }
  };

  const t = content[language];

  const validateFile = (file: File): string | null => {
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png'];
    const maxSize = 10 * 1024 * 1024; // 10 MB

    const fileExtension = `.${file.name.split('.').pop()?.toLowerCase()}`;
    const isValidType = allowedTypes.includes(file.type.toLowerCase());
    const hasValidExtension = allowedExtensions.some(ext =>
      fileExtension === ext.toLowerCase()
    );

    if (!isValidType && !hasValidExtension) {
      return t.invalidFormat;
    }

    if (file.size > maxSize) {
      return t.fileTooBig;
    }

    return null;
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (file: File) => {
    setError(null);
    const validationError = validateFile(file);

    if (validationError) {
      setError(validationError);
      return;
    }

    setSelectedFile(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !selectedDocumentType) return;

    setIsUploading(true);
    setError(null);

    try {
      const result = await uploadDocumentToContact(
        selectedFile,
        contactId,
        parseInt(selectedDocumentType),
        memberInfo,
        language
      );

      if (result.success) {
        toast({
          title: t.successTitle,
          description: `${selectedFile.name} - ${memberName}`,
        });
        onUploadSuccess();
        // Reset and close
        setSelectedFile(null);
        setSelectedDocumentType(null);
        onOpenChange(false);
      } else {
        setError(result.error || result.message || t.errorTitle);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorTitle);
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = (newOpen: boolean) => {
    if (!isUploading) {
      if (!newOpen) {
        // Reset state when closing
        setSelectedFile(null);
        setSelectedDocumentType(null);
        setError(null);
      }
      onOpenChange(newOpen);
    }
  };

  const canUpload = selectedFile && selectedDocumentType && !isUploading;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{t.title} {t.titleFor} {memberName}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Document Type Selector */}
          <div className="space-y-2">
            <Label htmlFor="document-type">{t.documentTypeLabel}</Label>
            <Select
              value={selectedDocumentType || undefined}
              onValueChange={setSelectedDocumentType}
              disabled={isUploading}
            >
              <SelectTrigger id="document-type">
                <SelectValue placeholder={t.documentTypePlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DOCUMENT_TYPES).map(([code, labels]) => (
                  <SelectItem key={code} value={code}>
                    {labels[language]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* File Upload Area */}
          <div className="space-y-2">
            <Label>{t.fileLabel}</Label>

            {!selectedFile ? (
              <div
                className={cn(
                  "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
                  dragActive ? "border-primary bg-primary/5" : "border-gray-300 hover:border-primary/50",
                  isUploading && "opacity-50 cursor-not-allowed"
                )}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => !isUploading && document.getElementById('profile-doc-file-input')?.click()}
              >
                <Upload className="w-8 h-8 mx-auto mb-4 text-gray-400" />
                <p className="text-sm text-gray-600 mb-1">
                  {t.dragDrop}{' '}
                  <span className="text-primary font-medium">{t.browse}</span>
                </p>
                <p className="text-xs text-gray-500">{t.formats}</p>
                <p className="text-xs text-gray-500">{t.maxSize}</p>
                <input
                  id="profile-doc-file-input"
                  type="file"
                  className="hidden"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFileInputChange}
                  disabled={isUploading}
                />
              </div>
            ) : (
              <div className="flex items-center gap-3 p-3 border rounded-lg">
                <FileText className="w-8 h-8 text-blue-500 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{selectedFile.name}</p>
                  <p className="text-xs text-gray-500">
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedFile(null)}
                  disabled={isUploading}
                  title={t.remove}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>

          {/* Error Alert */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleClose(false)}
            disabled={isUploading}
          >
            {t.cancel}
          </Button>
          <Button
            onClick={handleUpload}
            disabled={!canUpload}
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {t.uploading}
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                {t.upload}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
