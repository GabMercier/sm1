import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Building2, Stethoscope } from "lucide-react";
import { DEMO_TENANTS, type DemoTenant } from "@/types/serviceProviderLookup";

interface TenantSelectorProps {
  language: 'fr' | 'en';
  onSelect: (tenantId: string) => void;
}

const content = {
  fr: {
    title: "Portail Fournisseur RAMQ",
    subtitle: "Selectionnez votre etablissement",
    description: "Choisissez l'etablissement de sante a partir duquel vous accedez au portail.",
  },
  en: {
    title: "RAMQ Provider Portal",
    subtitle: "Select your facility",
    description: "Choose the healthcare facility from which you are accessing the portal.",
  },
};

const getTenantIcon = (type: DemoTenant['type']) => {
  switch (type) {
    case 'hospital':
      return <Building2 className="w-6 h-6" />;
    case 'clinic':
      return <Stethoscope className="w-6 h-6" />;
    default:
      return <Building2 className="w-6 h-6" />;
  }
};

export const TenantSelector = ({ language, onSelect }: TenantSelectorProps) => {
  const navigate = useNavigate();
  const t = content[language];

  const handleSelect = (tenantId: string) => {
    // Update URL with tenant parameter
    navigate(`/service-provider?tenant=${tenantId}`, { replace: true });
    onSelect(tenantId);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <h2 className="text-xl text-muted-foreground">{t.subtitle}</h2>
        <p className="text-sm text-muted-foreground">{t.description}</p>
      </div>

      <div className="space-y-3">
        {Object.values(DEMO_TENANTS).map((tenant) => (
          <Card
            key={tenant.id}
            className="p-4 cursor-pointer hover:bg-accent transition-colors border-2 hover:border-primary"
            onClick={() => handleSelect(tenant.id)}
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                {getTenantIcon(tenant.type)}
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">{tenant.name[language]}</h3>
                <p className="text-sm text-muted-foreground capitalize">
                  {tenant.type === 'hospital' ? (language === 'fr' ? 'Hopital' : 'Hospital') :
                   (language === 'fr' ? 'Clinique' : 'Clinic')}
                </p>
              </div>
              <div className="text-muted-foreground">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
