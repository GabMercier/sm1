import { Loader2 } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";

export function LoadingScreen() {
  const { language } = useLanguage();

  const content = {
    fr: {
      loading: "Chargement de vos données...",
      pleaseWait: "Veuillez patienter",
    },
    en: {
      loading: "Loading your data...",
      pleaseWait: "Please wait",
    },
  };

  const t = content[language];

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <div className="text-center">
          <h2 className="text-xl font-semibold text-foreground">{t.loading}</h2>
          <p className="text-sm text-muted-foreground mt-1">{t.pleaseWait}</p>
        </div>
      </div>
    </div>
  );
}
