import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLanguage } from "@/hooks/use-language";
import { Upload, FileText, CheckCircle, XCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface UploadedFile {
  id: string;
  name: string;
  type: string;
  status: "uploading" | "success" | "error";
  progress: number;
  errorMessage?: string;
}

interface DocumentUploadProps {
  title: string;
  description?: string;
  required?: boolean;
  acceptedFormats?: string[];
  maxSize?: number; // in MB
  onFileUpload?: (file: File) => void;
}

export const DocumentUpload = ({
  title,
  description,
  required = false,
  acceptedFormats = [".pdf", ".jpg", ".jpeg", ".png"],
  maxSize = 10,
  onFileUpload,
}: DocumentUploadProps) => {
  const { language } = useLanguage();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [dragActive, setDragActive] = useState(false);

  const content = {
    fr: {
      dragDrop: "Glissez-déposez votre fichier ici ou",
      browse: "Parcourir",
      formats: "Formats acceptés",
      maxSize: "Taille maximum",
      uploading: "Téléversement en cours...",
      success: "Téléversé avec succès",
      error: "Erreur lors du téléversement",
      remove: "Supprimer",
      required: "Obligatoire",
      optional: "Optionnel",
      fileTooBig: "Le fichier est trop volumineux",
      invalidFormat: "Format de fichier non accepté",
    },
    en: {
      dragDrop: "Drag and drop your file here or",
      browse: "Browse",
      formats: "Accepted formats",
      maxSize: "Maximum size",
      uploading: "Uploading...",
      success: "Uploaded successfully",
      error: "Error uploading",
      remove: "Remove",
      required: "Required",
      optional: "Optional",
      fileTooBig: "File is too large",
      invalidFormat: "File format not accepted",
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

  const validateFile = (file: File): string | null => {
    const fileExtension = `.${file.name.split(".").pop()?.toLowerCase()}`;
    
    // Check if the file extension is in the accepted formats
    const isValidFormat = acceptedFormats.some(format => 
      fileExtension === format.toLowerCase()
    );
    
    if (!isValidFormat) {
      return t.invalidFormat;
    }
    
    if (file.size > maxSize * 1024 * 1024) {
      return t.fileTooBig;
    }
    
    return null;
  };

  const processFile = (file: File) => {
    const error = validateFile(file);
    
    if (error) {
      const errorFile: UploadedFile = {
        id: `file-${Date.now()}`,
        name: file.name,
        type: file.type,
        status: "error",
        progress: 0,
        errorMessage: error,
      };
      setFiles((prev) => [...prev, errorFile]);
      return;
    }

    const newFile: UploadedFile = {
      id: `file-${Date.now()}`,
      name: file.name,
      type: file.type,
      status: "uploading",
      progress: 0,
    };

    setFiles((prev) => [...prev, newFile]);

    // Simulate upload progress
    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      if (progress >= 100) {
        clearInterval(interval);
        setFiles((prev) =>
          prev.map((f) =>
            f.id === newFile.id ? { ...f, status: "success" as const, progress: 100 } : f
          )
        );
        onFileUpload?.(file);
      } else {
        setFiles((prev) =>
          prev.map((f) => (f.id === newFile.id ? { ...f, progress } : f))
        );
      }
    }, 200);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-semibold text-foreground flex items-center gap-2">
            {title}
            {required && (
              <span className="text-destructive text-sm font-normal">({t.required})</span>
            )}
            {!required && (
              <span className="text-muted-foreground text-sm font-normal">({t.optional})</span>
            )}
          </h4>
          {description && (
            <p className="text-sm text-muted-foreground mt-1">{description}</p>
          )}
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
              <label htmlFor={`file-upload-${title}`} className="text-primary hover:underline cursor-pointer font-semibold">
                {t.browse}
              </label>
            </p>
            <input
              id={`file-upload-${title}`}
              type="file"
              className="hidden"
              accept={acceptedFormats.join(",")}
              onChange={handleChange}
            />
          </div>
          <div className="text-xs text-muted-foreground text-center space-y-1">
            <p>
              {t.formats}: {acceptedFormats.join(", ")}
            </p>
            <p>
              {t.maxSize}: {maxSize} MB
            </p>
          </div>
        </div>
      </div>

      {/* Uploaded Files List */}
      {files.length > 0 && (
        <div className="space-y-3">
          {files.map((file) => (
            <div
              key={file.id}
              className="border border-border rounded-lg p-4 space-y-2"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {file.name}
                    </p>
                    {file.status === "uploading" && (
                      <p className="text-xs text-muted-foreground">{t.uploading}</p>
                    )}
                    {file.status === "success" && (
                      <p className="text-xs text-success flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" />
                        {t.success}
                      </p>
                    )}
                    {file.status === "error" && (
                      <p className="text-xs text-destructive flex items-center gap-1">
                        <XCircle className="w-3 h-3" />
                        {file.errorMessage || t.error}
                      </p>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeFile(file.id)}
                  className="flex-shrink-0"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
              {file.status === "uploading" && (
                <Progress value={file.progress} className="h-1" />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
