import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { OTPInput } from "@/components/OTPInput";
import { useLanguage } from "@/hooks/use-language";
import { KeyRound } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const ResetPasswordVerify = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [resendTimer, setResendTimer] = useState(60);
  const email = location.state?.email || "";

  useEffect(() => {
    if (!email) {
      navigate("/forgot-password");
    }
  }, [email, navigate]);

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  const content = {
    fr: {
      title: "Vérifier le code",
      description: "Un code à 6 chiffres vous a été envoyé à",
      codeLabel: "Code de vérification",
      codeExpiry: "Code valable 10 minutes",
      resendCode: "Renvoyer le code",
      resendTimer: "Renvoyer le code dans",
      seconds: "s",
      verifyButton: "Vérifier",
      cancelButton: "Annuler",
      invalidCode: "Le code saisi est incorrect.",
      codeExpired: "Le code saisi est expiré.",
      codeSent: "Un nouveau code a été envoyé à votre courriel.",
    },
    en: {
      title: "Verify code",
      description: "A 6-digit code has been sent to",
      codeLabel: "Verification code",
      codeExpiry: "Code valid for 10 minutes",
      resendCode: "Resend code",
      resendTimer: "Resend code in",
      seconds: "s",
      verifyButton: "Verify",
      cancelButton: "Cancel",
      invalidCode: "The code entered is incorrect.",
      codeExpired: "This code has expired.",
      codeSent: "A new code has been sent to your email.",
    },
  };

  const t = content[language];

  const handleVerify = () => {
    setError("");
    
    if (otp === "123456" || otp.length === 6) {
      navigate("/reset-password", { state: { email, verified: true } });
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
                <KeyRound className="w-8 h-8 text-primary" />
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
                <label className="text-center block text-sm font-medium">{t.codeLabel}</label>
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

export default ResetPasswordVerify;
