import { useLanguage } from "@/hooks/use-language";
import { ExternalLink } from "lucide-react";

export const Footer = () => {
  const { language } = useLanguage();

  const content = {
    fr: {
      title: "Service d'authentification gouvernementale",
      aboutService: "S'informer sur le Service d'authentification gouvernementale",
      fraudPrevention: "Prévention de la fraude",
      understanding: "Le consentement",
      complaints: "Plaintes et commentaires",
      contactUs: "Nous joindre",
      hours: "Du lundi au vendredi",
      schedule: "De 8 h à 18 h",
      phone: "1 877 644-4545",
      ats: "1 800 361-9596 (numéro ATS pour malentendants)",
      accessibility: "Accessibilité",
      confidentiality: "Politique de confidentialité",
      termsOfUse: "Conditions d'utilisation",
      copyright: "© Gouvernement du Québec, 2025",
      quebecGov: "Gouvernement du Québec",
    },
    en: {
      title: "Government Authentication Service",
      aboutService: "Learn about the Government Authentication Service",
      fraudPrevention: "Fraud Prevention",
      understanding: "Understanding",
      complaints: "Complaints and Comments",
      contactUs: "Contact Us",
      hours: "Monday to Friday",
      schedule: "8 a.m. to 6 p.m.",
      phone: "1 877 644-4545",
      ats: "1 800 361-9596 (TTY for hearing impaired)",
      accessibility: "Accessibility",
      confidentiality: "Privacy Policy",
      termsOfUse: "Terms of Use",
      copyright: "© Government of Québec, 2025",
      quebecGov: "Government of Québec",
    },
  };

  const t = content[language];

  return (
    <footer className="bg-primary text-primary-foreground mt-auto">
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <div>
            <h2 className="font-bold mb-4">{t.title}</h2>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="#" className="hover:underline inline-flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-white rounded">
                  {t.aboutService}
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a href="#" className="hover:underline inline-flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-white rounded">
                  {t.fraudPrevention}
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a href="#" className="hover:underline inline-flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-white rounded">
                  {t.understanding}
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a href="#" className="hover:underline inline-flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-white rounded">
                  {t.complaints}
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="font-bold mb-4">{t.contactUs}</h2>
            <div className="text-sm space-y-1">
              <p>{t.hours}</p>
              <p>{t.schedule}</p>
              <p className="font-bold text-base mt-2">{t.phone}</p>
              <p className="text-xs">{t.ats}</p>
            </div>
          </div>
        </div>
        <div className="border-t border-primary-foreground/20 pt-6 flex flex-col md:flex-row justify-between items-center gap-4 text-sm">
          <div className="flex flex-wrap justify-center md:justify-start gap-4">
            <a href="#" className="hover:underline inline-flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-white rounded">
              {t.accessibility}
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a href="#" className="hover:underline inline-flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-white rounded">
              {t.confidentiality}
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a href="#" className="hover:underline inline-flex items-center gap-1 focus:outline-none focus:ring-2 focus:ring-white rounded">
              {t.termsOfUse}
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="text-center text-xs mt-4 text-primary-foreground/80">
          {t.copyright}
        </div>
      </div>
    </footer>
  );
};
