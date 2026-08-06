import { Check, X } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";

interface PasswordStrengthProps {
  password: string;
}

export const PasswordStrength = ({ password }: PasswordStrengthProps) => {
  const { language } = useLanguage();

  const rules = {
    fr: [
      { test: (p: string) => p.length >= 12, label: "Au moins 12 caractères" },
      { test: (p: string) => p.length <= 64, label: "Maximum 64 caractères" },
      { test: (p: string) => /[A-Z]/.test(p), label: "Au moins 1 majuscule" },
      { test: (p: string) => /[a-z]/.test(p), label: "Au moins 1 minuscule" },
      { test: (p: string) => /\d/.test(p), label: "Au moins 1 chiffre" },
      { 
        test: (p: string) => /[!@#$%^&*()\-_+=]/.test(p), 
        label: "Au moins 1 caractère spécial (!@#$%^&*()-_+=)" 
      },
    ],
    en: [
      { test: (p: string) => p.length >= 12, label: "At least 12 characters" },
      { test: (p: string) => p.length <= 64, label: "Maximum 64 characters" },
      { test: (p: string) => /[A-Z]/.test(p), label: "At least 1 uppercase letter" },
      { test: (p: string) => /[a-z]/.test(p), label: "At least 1 lowercase letter" },
      { test: (p: string) => /\d/.test(p), label: "At least 1 digit" },
      { 
        test: (p: string) => /[!@#$%^&*()\-_+=]/.test(p), 
        label: "At least 1 special character (!@#$%^&*()-_+=)" 
      },
    ],
  };

  const currentRules = rules[language];
  const passedRules = currentRules.filter((rule) => rule.test(password)).length;
  const strength = password.length === 0 ? 0 : (passedRules / currentRules.length) * 100;

  const getStrengthLabel = () => {
    if (password.length === 0) return "";
    if (strength < 33) return language === "fr" ? "Très faible" : "Very weak";
    if (strength < 50) return language === "fr" ? "Faible" : "Weak";
    if (strength < 83) return language === "fr" ? "Moyen" : "Medium";
    return language === "fr" ? "Fort" : "Strong";
  };

  const getStrengthColor = () => {
    if (strength < 33) return "bg-destructive";
    if (strength < 50) return "bg-warning";
    if (strength < 83) return "bg-yellow-500";
    return "bg-success";
  };

  return (
    <div className="space-y-3">
      {password.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {language === "fr" ? "Force du mot de passe" : "Password strength"}
            </span>
            <span className="font-medium">{getStrengthLabel()}</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${getStrengthColor()}`}
              style={{ width: `${strength}%` }}
              role="progressbar"
              aria-valuenow={strength}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={getStrengthLabel()}
            />
          </div>
        </div>
      )}
      <ul className="space-y-2 text-sm">
        {currentRules.map((rule, index) => {
          const passed = rule.test(password);
          return (
            <li key={index} className="flex items-start gap-2">
              {passed ? (
                <Check className="w-4 h-4 text-success mt-0.5 flex-shrink-0" aria-hidden="true" />
              ) : (
                <X className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" aria-hidden="true" />
              )}
              <span className={passed ? "text-foreground" : "text-muted-foreground"}>
                {rule.label}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
