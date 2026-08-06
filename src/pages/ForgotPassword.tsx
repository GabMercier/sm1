import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLanguage } from "@/hooks/use-language";
import { KeyRound } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const ForgotPassword = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  const content = {
    fr: {
      title: "Mot de passe oublié",
      description: "Nous vous enverrons un code de vérification à votre adresse courriel.",
      emailLabel: "Adresse courriel",
      sendCodeButton: "Recevoir un code",
      cancelButton: "Annuler",
      invalidEmail: "Format de courriel invalide.",
      codeSent: "Un code à 6 chiffres a été envoyé à votre courriel.",
    },
    en: {
      title: "Forgot password",
      description: "We will send you a verification code to your email address.",
      emailLabel: "Email address",
      sendCodeButton: "Send code",
      cancelButton: "Cancel",
      invalidEmail: "Invalid email format.",
      codeSent: "A 6-digit code has been sent to your email.",
    },
  };

  const t = content[language];

  const validateEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!validateEmail(email)) {
      setError(t.invalidEmail);
      return;
    }

    toast({
      title: t.codeSent,
      description: email,
    });

    navigate("/reset-password-verify", { state: { email } });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <div className="bg-card rounded-lg p-8 border border-border">
            <div className="flex justify-center mb-6">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <KeyRound className="w-8 h-8 text-primary" />
              </div>
            </div>

            <h1 className="text-3xl font-bold mb-2 text-center border-b-4 border-primary pb-2 inline-block mx-auto block">
              {t.title}
            </h1>
            <p className="text-center text-muted-foreground mb-8">{t.description}</p>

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

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => navigate("/login")}
                >
                  {t.cancelButton}
                </Button>
                <Button type="submit" className="flex-1">
                  {t.sendCodeButton}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ForgotPassword;
