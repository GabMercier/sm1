import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CreditCard, X } from "lucide-react";

interface HealthCardDialogProps {
  isIssued?: boolean;
  nam?: string;
  memberName?: string;
  birthDate?: string;
  expirationDate?: string;
  sex?: string;
}

export const HealthCardDialog = ({ 
  isIssued = true,
  nam = "BENM 8503 1512",
  memberName = "ANISA BEN MANSOUR",
  birthDate = "85 03 15",
  expirationDate = "2026 01",
  sex = "F"
}: HealthCardDialogProps) => {
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);

  const content = {
    fr: {
      viewCard: "Ma carte d'assurance maladie",
      title: "Carte d'assurance maladie",
      cardNotIssued: "Carte non encore émise",
      nam: "NUMÉRO D'ASSURANCE MALADIE",
      birthName: "PRÉNOM ET NOM À LA NAISSANCE",
      birthNameSpouse: "NOM DE L'ÉPOUX ET/OU NO SÉQUENTIEL À",
      birthDateLabel: "NAISSANCE (AA MM JJ)",
      sexLabel: "SEXE",
      expirationLabel: "EXPIRATION",
    },
    en: {
      viewCard: "My health insurance card",
      title: "Health Insurance Card",
      cardNotIssued: "Card not yet issued",
      nam: "HEALTH INSURANCE NUMBER",
      birthName: "FIRST NAME AND NAME AT BIRTH",
      birthNameSpouse: "SPOUSE NAME AND/OR SEQUENTIAL NO.",
      birthDateLabel: "BIRTH (YY MM DD)",
      sexLabel: "SEX",
      expirationLabel: "EXPIRATION",
    },
  };

  const t = content[language];

  if (!isIssued) {
    return (
      <Button variant="outline" disabled className="gap-2">
        <CreditCard className="w-4 h-4" />
        {t.cardNotIssued}
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <CreditCard className="w-4 h-4" />
          {t.viewCard}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden">
        <DialogHeader className="p-4 pb-0">
          <DialogTitle>{t.title}</DialogTitle>
        </DialogHeader>
        
        {/* RAMQ Card Visual */}
        <div className="p-4">
          <div 
            className="relative w-full aspect-[1.6/1] rounded-lg overflow-hidden"
            style={{
              background: "linear-gradient(135deg, #e8d5a0 0%, #c9b896 30%, #a8c4a0 60%, #7ba888 100%)",
            }}
          >
            {/* Header */}
            <div className="absolute top-3 left-4 right-4 flex items-start justify-between">
              <div>
                <p className="text-[10px] text-gray-700 font-medium">Régie de l'assurance maladie</p>
                <p className="text-xl font-bold text-[#003366]">Québec</p>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-6 h-6">
                  <svg viewBox="0 0 100 100" className="w-full h-full">
                    <path d="M50 5 L95 50 L50 95 L5 50 Z" fill="#003366"/>
                    <circle cx="50" cy="50" r="8" fill="#fff"/>
                  </svg>
                </div>
                <span className="text-[8px] text-gray-600">⚜</span>
              </div>
            </div>

            {/* NAM */}
            <div className="absolute top-14 left-4">
              <p className="text-[8px] text-gray-600 uppercase">{t.nam}</p>
              <p className="text-lg font-mono font-bold text-[#003366] tracking-wider">{nam}</p>
            </div>

            {/* Member Name */}
            <div className="absolute top-24 left-4">
              <p className="text-[8px] text-gray-600 uppercase">⚡ {t.birthName} ⚡</p>
              <p className="text-sm font-semibold text-[#003366]">{memberName}</p>
            </div>

            {/* Birth Date & Sex Row */}
            <div className="absolute bottom-12 left-4 flex gap-8">
              <div>
                <p className="text-[8px] text-gray-600 uppercase">{t.birthNameSpouse}</p>
                <p className="text-sm font-mono text-[#003366]">{birthDate} {sex}</p>
              </div>
            </div>

            {/* Expiration */}
            <div className="absolute bottom-3 right-4 text-right">
              <p className="text-[8px] text-gray-600 uppercase">{t.expirationLabel}</p>
              <p className="text-sm font-mono font-bold text-[#003366]">{expirationDate}</p>
            </div>

            {/* Decorative Elements */}
            <div className="absolute bottom-0 left-0 right-0 h-12 opacity-30" 
              style={{
                background: "url('data:image/svg+xml,<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 20\"><path d=\"M0,10 Q25,0 50,10 T100,10\" fill=\"none\" stroke=\"%23003366\" stroke-width=\"0.5\"/></svg>') repeat-x"
              }}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
