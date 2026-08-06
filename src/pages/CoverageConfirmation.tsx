import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLanguage } from "@/hooks/use-language";
import { CheckCircle2, ArrowRight, FileText } from "lucide-react";
import { logger } from "@/lib/logger";

const CoverageConfirmation = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmationNumbers, setConfirmationNumbers] = useState<string[]>([]);
  const [submittedDate, setSubmittedDate] = useState<string>("");

  const content = {
    fr: {
      title: "Demandes de couverture soumises",
      subtitle: "Vos demandes ont été enregistrées avec succès",
      subtitleSingle: "Votre demande a été enregistrée avec succès",
      message: "Un agent de la RAMQ traitera votre dossier sous peu. Vous pouvez suivre l'état de vos demandes dans votre tableau de bord.",
      nextSteps: "Prochaines étapes",
      step1Title: "Vérification de vos demandes",
      step1Desc: "Nos agents examineront les informations fournies",
      step2Title: "Traitement du dossier",
      step2Desc: "Vos demandes seront traitées selon les délais standards",
      step3Title: "Notification",
      step3Desc: "Vous recevrez une confirmation par courriel et dans votre tableau de bord",
      importantTitle: "Important",
      importantMessage: "Conservez vos numéros de confirmation pour toute correspondance future avec la RAMQ. Vous pouvez accéder à ces numéros à tout moment depuis votre tableau de bord.",
      backToDashboard: "Retour au tableau de bord",
      viewRequest: "Voir mes demandes",
      confirmationNumbers: "Numéros de confirmation",
      confirmationNumber: "Numéro de confirmation",
      submittedOn: "Soumise le",
    },
    en: {
      title: "Coverage Applications Submitted",
      subtitle: "Your applications have been successfully registered",
      subtitleSingle: "Your application has been successfully registered",
      message: "A RAMQ agent will process your file shortly. You can track the status of your applications in your dashboard.",
      nextSteps: "Next Steps",
      step1Title: "Application Review",
      step1Desc: "Our agents will review the information provided",
      step2Title: "File Processing",
      step2Desc: "Your applications will be processed according to standard timelines",
      step3Title: "Notification",
      step3Desc: "You will receive confirmation via email and in your dashboard",
      importantTitle: "Important",
      importantMessage: "Keep your confirmation numbers for any future correspondence with RAMQ. You can access these numbers at any time from your dashboard.",
      backToDashboard: "Back to Dashboard",
      viewRequest: "View my Applications",
      confirmationNumbers: "Confirmation Numbers",
      confirmationNumber: "Confirmation Number",
      submittedOn: "Submitted on",
    },
  };

  const t = content[language];

  // Handler to navigate to dashboard and invalidate all queries to refresh data
  const handleBackToDashboard = () => {
    // Invalidate all queries to force a fresh fetch when dashboard loads
    queryClient.invalidateQueries();

    // Navigate to dashboard
    navigate("/dashboard");
  };

  // Load submission data from localStorage
  useEffect(() => {
    const submissionData = localStorage.getItem("ramq_submission");
    if (submissionData) {
      try {
        const data = JSON.parse(submissionData);

        // Handle both old (single) and new (array) format
        if (data.confirmationNumbers) {
          // If it's already an array, use it directly
          if (Array.isArray(data.confirmationNumbers)) {
            setConfirmationNumbers(data.confirmationNumbers);
          }
          // If it's a JSON string, parse it
          else if (typeof data.confirmationNumbers === 'string') {
            try {
              const parsed = JSON.parse(data.confirmationNumbers);
              setConfirmationNumbers(Array.isArray(parsed) ? parsed : [parsed]);
            } catch {
              // If parsing fails, treat it as a single confirmation number
              setConfirmationNumbers([data.confirmationNumbers]);
            }
          }
        } else if (data.confirmationNumber) {
          // Backwards compatibility: convert single confirmation to array
          setConfirmationNumbers([data.confirmationNumber]);
        } else {
          setConfirmationNumbers([]);
        }

        // Format the submitted date
        const submitted = data.submittedAt ? new Date(data.submittedAt) : new Date();
        setSubmittedDate(submitted.toLocaleDateString(
          language === "fr" ? "fr-CA" : "en-CA",
          {
            year: "numeric",
            month: "long",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }
        ));
      } catch (error) {
        logger.error("Error parsing submission data:", error);
      }
    } else {
      // If no submission data, redirect to dashboard
      navigate("/dashboard");
    }
  }, [language, navigate]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        customTitle={{
          fr: "Régie de l'assurance maladie",
          en: "Quebec Health Insurance Board",
        }}
      />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-[960px] mx-auto space-y-8">
          {/* Success Message */}
          <div className="text-center space-y-4 py-8">
            <div className="flex justify-center">
              <div className="w-20 h-20 rounded-full bg-success/10 flex items-center justify-center">
                <CheckCircle2 className="w-12 h-12 text-success" />
              </div>
            </div>
            <h1 className="text-3xl font-bold text-foreground">{t.title}</h1>
            <p className="text-xl text-muted-foreground">
              {confirmationNumbers.length === 1 ? t.subtitleSingle : t.subtitle}
            </p>
          </div>

          {/* Confirmation Details */}
          <div className="bg-card border border-border rounded-lg p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2 lg:col-span-1">
                <p className="text-sm text-muted-foreground mb-2">
                  {confirmationNumbers.length > 1 ? t.confirmationNumbers : t.confirmationNumber}
                </p>
                <div className="space-y-2">
                  {confirmationNumbers.map((confNum, index) => (
                    <div key={index} className="flex items-center gap-2">
                      {confirmationNumbers.length > 1 && (
                        <span className="text-sm text-muted-foreground font-semibold">#{index + 1}</span>
                      )}
                      <p className="text-lg font-mono font-bold text-primary">
                        {confNum}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">{t.submittedOn}</p>
                <p className="text-lg font-semibold">{submittedDate}</p>
              </div>
            </div>
          </div>

          {/* Main Message */}
          <Alert className="border-success bg-success-light">
            <AlertDescription className="text-foreground">
              {t.message}
            </AlertDescription>
          </Alert>

          {/* Next Steps */}
          <div className="bg-card border border-border rounded-lg p-6 space-y-6">
            <h2 className="text-xl font-bold text-foreground">{t.nextSteps}</h2>
            <div className="space-y-4">
              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                  1
                </div>
                <div>
                  <h3 className="font-semibold mb-1">{t.step1Title}</h3>
                  <p className="text-sm text-muted-foreground">{t.step1Desc}</p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                  2
                </div>
                <div>
                  <h3 className="font-semibold mb-1">{t.step2Title}</h3>
                  <p className="text-sm text-muted-foreground">{t.step2Desc}</p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                  3
                </div>
                <div>
                  <h3 className="font-semibold mb-1">{t.step3Title}</h3>
                  <p className="text-sm text-muted-foreground">{t.step3Desc}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Important Notice */}
          <Alert className="border-warning bg-warning-light">
            <FileText className="h-4 w-4" />
            <div>
              <h3 className="font-semibold mb-1">{t.importantTitle}</h3>
              <AlertDescription>{t.importantMessage}</AlertDescription>
            </div>
          </Alert>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center pb-8">
            <Button
              size="lg"
              onClick={handleBackToDashboard}
              className="sm:w-auto w-full"
            >
              {t.backToDashboard}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default CoverageConfirmation;
