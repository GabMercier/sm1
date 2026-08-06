import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { OTPInput } from "@/components/OTPInput";
import { useLanguage } from "@/hooks/use-language";
import { CheckCircle2, Mail } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const VerifyEmail = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [resendTimer, setResendTimer] = useState(60);
  const email = location.state?.email || "";
  const verificationCode = location.state?.code || "";
  const invitationCode = location.state?.invitationCode || "";

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  const content = {
    fr: {
      title: "Vérifier votre courriel",
      description: "Un code à 6 caractères vous a été envoyé à",
      codeLabel: "Code de vérification",
      codeExpiry: "Code valable 10 minutes",
      resendCode: "Renvoyer le code",
      resendTimer: "Renvoyer le code dans",
      seconds: "s",
      verifyButton: "Valider mon courriel",
      cancelButton: "Annuler",
      invalidCode: "Le code saisi est incorrect.",
      codeSent: "Un nouveau code a été envoyé à votre courriel.",
      success: "Courriel vérifié avec succès!",
    },
    en: {
      title: "Verify your email",
      description: "A 6-character code has been sent to",
      codeLabel: "Verification code",
      codeExpiry: "Code valid for 10 minutes",
      resendCode: "Resend code",
      resendTimer: "Resend code in",
      seconds: "s",
      verifyButton: "Verify my email",
      cancelButton: "Cancel",
      invalidCode: "The code entered is incorrect.",
      codeSent: "A new code has been sent to your email.",
      success: "Email verified successfully!",
    },
  };

  const t = content[language];

  const handleVerify = () => {
    setError("");

    // Verify the OTP matches the verification code from the flow
    if (otp.toUpperCase() === verificationCode.toUpperCase()) {
      toast({
        title: t.success,
        description: email,
      });

      // Redirect to Power Pages Register page with invitation code
      if (invitationCode) {
        // Use window.location to navigate to the Power Pages registration form with invitation parameter
        window.location.href = `/Register/?invitation=${invitationCode}`;
      } else {
        // Fallback to dashboard if no invitation code
        navigate("/dashboard");
      }
    } else {
      setError(t.invalidCode);
    }
  };

  const handleResend = () => {
    setResendTimer(60);
    setOtp("");
    toast({
      title: t.codeSent,
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <div className="bg-card rounded-lg p-8 border border-border">
            <div className="flex justify-center mb-6">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Mail className="w-8 h-8 text-primary" />
              </div>
            </div>

            <h1 className="text-3xl font-bold mb-2 text-center border-b-4 border-primary pb-2 inline-block mx-auto block">
              {t.title}
            </h1>
            
            <p className="text-center text-muted-foreground mb-2">
              {t.description}
            </p>
            <p className="text-center font-medium mb-8">{email}</p>

            <div className="space-y-6">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-4">
                <Label className="text-center block">{t.codeLabel}</Label>
                <OTPInput value={otp} onChange={setOtp} error={!!error} />
                <p className="text-sm text-muted-foreground text-center">
                  {t.codeExpiry}
                </p>
              </div>

              <div className="flex justify-center">
                {resendTimer > 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t.resendTimer} {resendTimer}{t.seconds}
                  </p>
                ) : (
                  <Button variant="link" onClick={handleResend} className="text-primary">
                    {t.resendCode}
                  </Button>
                )}
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => navigate("/login")}
                >
                  {t.cancelButton}
                </Button>
                <Button
                  className="flex-1"
                  onClick={handleVerify}
                  disabled={otp.length !== 6}
                >
                  {t.verifyButton}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

const Label = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <label className={className}>{children}</label>
);

export default VerifyEmail;
