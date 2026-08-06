import { useLanguage } from "@/hooks/use-language";
import { Link } from "react-router-dom";

interface HeaderProps {
  customTitle?: {
    fr: string;
    en: string;
  };
}

export const Header = ({ customTitle }: HeaderProps) => {
  const { language, setLanguage } = useLanguage();

  const defaultTitle = {
    fr: "Service d'authentification gouvernementale",
    en: "Government Authentication Service"
  };

  const title = customTitle || defaultTitle;

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="container mx-auto px-4 h-[72px] flex items-center justify-between gap-4">
        
        {/* Logo Québec */}
        <div className="flex-shrink-0">
          <span className="font-roboto text-2xl font-bold">Québec</span>
        </div>

        {/* Nom du site */}
        <Link 
          to="/" 
          className="flex-1 text-sm md:text-base font-medium hover:underline focus:outline-none focus:ring-2 focus:ring-white rounded px-2"
        >
          {title[language]}
        </Link>

        {/* Zone personnalisable */}
        <div className="flex-shrink-0">
          <button
            onClick={() => setLanguage(language === "fr" ? "en" : "fr")}
            className="text-sm hover:underline focus:outline-none focus:ring-2 focus:ring-white rounded px-2 py-1"
            aria-label={language === "fr" ? "Switch to English" : "Passer au français"}
          >
            {language === "fr" ? "English" : "Français"}
          </button>
        </div>
      </div>
    </header>
  );
};
