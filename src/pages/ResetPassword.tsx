import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PasswordStrength } from "@/components/PasswordStrength";
import { useLanguage } from "@/hooks/use-language";
import { Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const ResetPassword = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const verified = location.state?.verified;

  useEffect(() => {
    if (!verified) {
      navigate("/forgot-password");
    }
  }, [verified, navigate]);

  const content = {
    fr: {
      title: "Nouveau mot de passe",
      description: "Créez un nouveau mot de passe sécurisé.",
      passwordLabel: "Nouveau mot de passe",
      confirmPasswordLabel: "Confirmer le mot de passe",
      updateButton: "Mettre à jour le mot de passe",
      cancelButton: "Annuler",
      passwordsNoMatch: "Les mots de passe ne correspondent pas.",
      weakPassword: "Le mot de passe ne respecte pas tous les critères.",
      success: "Mot de passe mis à jour avec succès!",
      signInButton: "Se connecter",
    },
    en: {
      title: "New password",
      description: "Create a new secure password.",
      passwordLabel: "New password",
      confirmPasswordLabel: "Confirm password",
      updateButton: "Update password",
      cancelButton: "Cancel",
      passwordsNoMatch: "Passwords do not match.",
      weakPassword: "Password does not meet all criteria.",
      success: "Password updated successfully!",
      signInButton: "Sign in",
    },
  };

  const t = content[language];

  const validatePassword = (pwd: string) => {
    return (
      pwd.length >= 12 &&
      pwd.length <= 64 &&
      /[A-Z]/.test(pwd) &&
      /[a-z]/.test(pwd) &&
      /\d/.test(pwd) &&
      /[!@#$%^&*()\-_+=]/.test(pwd)
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!validatePassword(password)) {
      setError(t.weakPassword);
      return;
    }

    if (password !== confirmPassword) {
      setError(t.passwordsNoMatch);
      return;
    }

    toast({
      title: t.success,
    });

    navigate("/login");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <div className="bg-card rounded-lg p-8 border border-border">
            <div className="flex justify-center mb-6">
              <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-success" />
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
                <Label htmlFor="password">{t.passwordLabel}</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {password && <PasswordStrength password={password} />}

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">{t.confirmPasswordLabel}</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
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
                  {t.updateButton}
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

export default ResetPassword;
