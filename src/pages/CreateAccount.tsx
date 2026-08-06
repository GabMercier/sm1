import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { logger } from "@/lib/logger";
import { detectAppEnvironment, getPortalBaseUrl } from "@/config/environment";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLanguage } from "@/hooks/use-language";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Info } from "lucide-react";

/**
 * Helper function to get anti-forgery token from Power Pages shell
 * shell.getTokenDeferred() returns a native Promise in SPAs
 */
async function getToken(): Promise<string> {
  const shell = (window as any).shell;
  if (!shell || typeof shell.getTokenDeferred !== 'function') {
    throw new Error('Power Pages shell.getTokenDeferred is not available');
  }

  // shell.getTokenDeferred() returns a native Promise with the token value directly
  const token = await shell.getTokenDeferred();

  if (!token || typeof token !== 'string') {
    throw new Error('Invalid token received from shell.getTokenDeferred');
  }

  return token;
}

interface FlowResponse {
  Success?: boolean;
  Code?: string;
  InvitationCode?: string;
  success?: string;  // Flow returns lowercase "success" with string "True"
  code?: string;     // Flow returns lowercase "code"
  invitationcode?: string;  // Flow might return lowercase
  [key: string]: unknown;
}

const FLOW_TRIGGER_URL = "/_api/cloudflow/v1.0/trigger/81e515cc-8cce-f011-8543-7c1e5254a652";

const CreateAccount = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [invitationCodeModalOpen, setInvitationCodeModalOpen] = useState(false);
  const [invitationCode, setInvitationCode] = useState("");

  const content = {
    fr: {
      title: "Créer un compte",
      subtitle: "Service d'authentification gouvernementale",
      invitationBanner: "Vous avez reçu un code d'invitation d'un membre de votre famille?",
      invitationButton: "Utiliser mon code d'invitation",
      invitationModalTitle: "Code d'invitation",
      invitationModalDescription: "Entrez le code d'invitation que vous avez reçu par courriel pour créer votre compte.",
      invitationCodeLabel: "Code d'invitation",
      invitationCodePlaceholder: "Entrez votre code",
      continueButton: "Continuer",
      emailLabel: "Adresse courriel",
      firstNameLabel: "Prénom",
      lastNameLabel: "Nom de famille",
      genderLabel: "Genre",
      genderMale: "Homme",
      genderFemale: "Femme",
      genderOther: "Autre",
      genderPlaceholder: "Sélectionnez votre genre",
      consentLabel: "J'accepte les",
      privacyPolicy: "conditions d'utilisation et la politique de confidentialité",
      createButton: "Créer mon compte",
      cancelButton: "Annuler",
      invalidEmail: "Format de courriel invalide.",
      consentRequired: "Vous devez accepter les conditions pour continuer.",
      accountCreated: "Un courriel de vérification vous a été envoyé.",
      creatingAccount: "Création du compte en cours...",
      errorCreatingAccount: "Une erreur est survenue lors de la création du compte.",
      requiredFields: "Tous les champs sont requis.",
      invitationCodeRequired: "Veuillez entrer votre code d'invitation.",
    },
    en: {
      title: "Create an account",
      subtitle: "Government Authentication Service",
      invitationBanner: "Have you received an invitation code from a family member?",
      invitationButton: "Use my invitation code",
      invitationModalTitle: "Invitation Code",
      invitationModalDescription: "Enter the invitation code you received by email to create your account.",
      invitationCodeLabel: "Invitation code",
      invitationCodePlaceholder: "Enter your code",
      continueButton: "Continue",
      emailLabel: "Email address",
      firstNameLabel: "First name",
      lastNameLabel: "Last name",
      genderLabel: "Gender",
      genderMale: "Male",
      genderFemale: "Female",
      genderOther: "Other",
      genderPlaceholder: "Select your gender",
      consentLabel: "I accept the",
      privacyPolicy: "terms of use and privacy policy",
      createButton: "Create my account",
      cancelButton: "Cancel",
      invalidEmail: "Invalid email format.",
      consentRequired: "You must accept the terms to continue.",
      accountCreated: "A verification email has been sent to you.",
      creatingAccount: "Creating account...",
      errorCreatingAccount: "An error occurred while creating the account.",
      requiredFields: "All fields are required.",
      invitationCodeRequired: "Please enter your invitation code.",
    },
  };

  const t = content[language];

  const validateEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const triggerAccountCreationFlow = async () => {
    try {
      logger.debug('Creating account:', { email, firstName, lastName, gender });

      // Get anti-forgery token using Microsoft official pattern
      const token = await getToken();

      // Build request body using form-encoded data
      const requestBody = {
        UserEmail: email,
        UserFirstName: firstName,
        UserLastName: lastName,
        Gender: gender,
      };

      // Call Flow using fetch with form-encoded data (like shell.ajaxSafePost did)
      const formData = new URLSearchParams();
      formData.append('__RequestVerificationToken', token);
      formData.append('eventData', JSON.stringify(requestBody));

      const response = await fetch(FLOW_TRIGGER_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString()
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('Account creation flow request failed:', { status: response.status, statusText: response.statusText, body: errorText });
        throw new Error(`Failed to create account: ${response.status} - ${response.statusText}`);
      }

      const responseData = await response.json();
      logger.debug('Account creation flow response:', responseData);

      // Parse response - Power Pages wraps it in a "response" property
      let parsedResponse = responseData;

      // If response has a "response" property (Power Pages format)
      if (responseData && typeof responseData === 'object' && 'response' in responseData) {
        try {
          parsedResponse = JSON.parse(responseData.response);
          // Check if it's still nested (sometimes Power Pages double-wraps)
          if (parsedResponse && typeof parsedResponse === 'object' && 'response' in parsedResponse) {
            parsedResponse = JSON.parse(parsedResponse.response);
          }
        } catch (error) {
          logger.warn('Failed to parse nested response, using original');
        }
      }
      // If response is a string
      else if (typeof responseData === 'string') {
        try {
          parsedResponse = JSON.parse(responseData);
          // Check if it's still nested
          if (parsedResponse && typeof parsedResponse === 'object' && 'response' in parsedResponse) {
            parsedResponse = JSON.parse(parsedResponse.response);
          }
        } catch (error) {
          logger.warn('Failed to parse string response, using original');
        }
      }

      logger.debug('Parsed account creation response:', parsedResponse);
      return parsedResponse as FlowResponse;
    } catch (error) {
      logger.error('Error creating account:', error);
      throw error;
    }
  };

  const handleInvitationCodeSubmit = () => {
    if (!invitationCode.trim()) {
      toast({
        title: t.invitationCodeRequired,
        variant: "destructive",
      });
      return;
    }

    // Detect current environment based on URL
    const environment = detectAppEnvironment();
    const powerPagesBaseUrl = getPortalBaseUrl(environment);

    // Redirect to Power Pages invitation redemption page
    // Power Pages expects the parameter name "invitation" (not "invitationCode")
    const powerPagesRegisterUrl = `${powerPagesBaseUrl}/${language === 'fr' ? 'fr-FR' : 'en-US'}/Register/?invitation=${encodeURIComponent(invitationCode)}`;

    logger.debug(`Redirecting to Power Pages Register URL (${environment}):`, powerPagesRegisterUrl);

    window.location.href = powerPagesRegisterUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!validateEmail(email)) {
      setError(t.invalidEmail);
      return;
    }

    if (!firstName || !lastName || !gender) {
      setError(t.requiredFields);
      return;
    }

    if (!consent) {
      setError(t.consentRequired);
      return;
    }

    setLoading(true);

    try {
      const flowResponse = await triggerAccountCreationFlow();

      // Check for success (handle both "Success" and "success", and string "True")
      const isSuccess = flowResponse.Success || flowResponse.success === "True";
      const verificationCode = flowResponse.Code || flowResponse.code;
      const invitationCode = flowResponse.InvitationCode || flowResponse.invitationcode;

      if (isSuccess && verificationCode) {
        toast({
          title: t.accountCreated,
          description: email,
        });

        navigate("/verify-email", {
          state: {
            email,
            code: verificationCode,
            invitationCode: invitationCode
          }
        });
      } else {
        setError(t.errorCreatingAccount);
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : t.errorCreatingAccount;
      setError(message);
      logger.error("Account creation error:", e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <div className="bg-card rounded-lg p-8 border border-border">
            <h1 className="text-3xl font-bold mb-2 border-b-4 border-primary pb-2 inline-block">
              {t.title}
            </h1>
            <p className="text-muted-foreground mb-8">{t.subtitle}</p>

            {/* Invitation Code Banner */}
            <Alert className="mb-6 bg-blue-50 border-blue-200">
              <Info className="h-4 w-4 text-blue-600" />
              <AlertDescription className="ml-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm">{t.invitationBanner}</span>
                  <Button
                    type="button"
                    variant="link"
                    className="text-primary font-semibold"
                    onClick={() => setInvitationCodeModalOpen(true)}
                  >
                    {t.invitationButton}
                  </Button>
                </div>
              </AlertDescription>
            </Alert>

            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">{t.emailLabel}</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="firstName">{t.firstNameLabel}</Label>
                <Input
                  id="firstName"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="lastName">{t.lastNameLabel}</Label>
                <Input
                  id="lastName"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="gender">{t.genderLabel}</Label>
                <Select value={gender} onValueChange={setGender} required>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t.genderPlaceholder} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Male">{t.genderMale}</SelectItem>
                    <SelectItem value="Female">{t.genderFemale}</SelectItem>
                    <SelectItem value="Other">{t.genderOther}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-start gap-2">
                <Checkbox
                  id="consent"
                  checked={consent}
                  onCheckedChange={(checked) => setConsent(checked as boolean)}
                />
                <label
                  htmlFor="consent"
                  className="text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  {t.consentLabel}{" "}
                  <a href="#" className="text-primary hover:underline">
                    {t.privacyPolicy}
                  </a>
                </label>
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => navigate("/login")}
                  disabled={loading}
                >
                  {t.cancelButton}
                </Button>
                <Button type="submit" className="flex-1" disabled={loading}>
                  {loading ? t.creatingAccount : t.createButton}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </main>
      <Footer />

      {/* Invitation Code Modal */}
      <Dialog open={invitationCodeModalOpen} onOpenChange={setInvitationCodeModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.invitationModalTitle}</DialogTitle>
            <DialogDescription>{t.invitationModalDescription}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="invitationCode">{t.invitationCodeLabel}</Label>
              <Input
                id="invitationCode"
                type="text"
                value={invitationCode}
                onChange={(e) => setInvitationCode(e.target.value)}
                placeholder={t.invitationCodePlaceholder}
                className="w-full"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setInvitationCodeModalOpen(false);
                setInvitationCode("");
              }}
            >
              {t.cancelButton}
            </Button>
            <Button type="button" onClick={handleInvitationCodeSubmit}>
              {t.continueButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CreateAccount;
