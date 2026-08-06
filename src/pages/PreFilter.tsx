import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/hooks/use-auth";
import { logger } from "@/lib/logger";
import { useToast } from "@/hooks/use-toast";
import { demandeService } from "@/services/demandeService";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Info, Home, Tractor, Briefcase, Users, CalendarIcon, Globe } from "lucide-react";
import { format } from "date-fns";
import { fr, enCA } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const translations = {
  title: {
    fr: "Identifions votre situation pour personnaliser votre demande",
    en: "Let's identify your situation to personalize your request"
  },
  subtitle: {
    fr: "Ces informations permettront d'adapter votre formulaire de préinscription à votre situation.",
    en: "This information will help adapt your pre-registration form to your situation."
  },
  question1: {
    fr: "Quelle est votre situation ?",
    en: "What is your situation?"
  },
  situation1: {
    title: {
      fr: "Je m'établis ou je reviens au Québec",
      en: "I am settling or returning to Quebec"
    },
    description: {
      fr: "Installation permanente au Québec",
      en: "Permanent settlement in Quebec"
    }
  },
  situation2: {
    title: {
      fr: "Je suis un travailleur agricole ou producteur agricole au Québec",
      en: "I am an agricultural worker or farmer in Quebec"
    },
    description: {
      fr: "Travail dans le secteur agricole",
      en: "Working in the agricultural sector"
    }
  },
  situation3: {
    title: {
      fr: "Je suis au Québec temporairement pour étudier, travailler ou faire un stage",
      en: "I am in Quebec temporarily to study, work or intern"
    },
    description: {
      fr: "Séjour temporaire au Québec",
      en: "Temporary stay in Quebec"
    }
  },
  situation4: {
    title: {
      fr: "J'accompagne une personne qui est au Québec temporairement pour étudier, travailler ou faire un stage",
      en: "I am accompanying someone who is in Quebec temporarily to study, work or intern"
    },
    description: {
      fr: "Accompagnant d'un résident temporaire",
      en: "Accompanying a temporary resident"
    }
  },
  question2: {
    fr: "Quel est votre statut ?",
    en: "What is your status?"
  },
  statusTooltip: {
    fr: "Votre statut influence les documents à fournir",
    en: "Your status influences the documents to provide"
  },
  status1: {
    fr: "Citoyen canadien ou résident permanent",
    en: "Canadian citizen or permanent resident"
  },
  status2: {
    fr: "Indien reconnu par Services aux Autochtones Canada, né à l'extérieur du Canada",
    en: "Indian recognized by Indigenous Services Canada, born outside Canada"
  },
  status3: {
    fr: "Ressortissant étranger",
    en: "Foreign national"
  },
  foreignSubtitle: {
    fr: "Précisez votre situation :",
    en: "Specify your situation:"
  },
  foreignStatus1: {
    fr: "Réfugié",
    en: "Refugee"
  },
  foreignStatus2: {
    fr: "Demandeur du statut de réfugié",
    en: "Refugee claimant"
  },
  foreignStatus3: {
    fr: "Demandeur de résidence permanente détenant une lettre d'approbation de principe d'IRCC",
    en: "Permanent residence applicant with IRCC approval in principle letter"
  },
  question3: {
    fr: "Informations sur votre établissement au Québec",
    en: "Information about your settlement in Quebec"
  },
  lastCountry: {
    fr: "Dernier pays de résidence",
    en: "Last country of residence"
  },
  arrivalDate: {
    fr: "Date d'arrivée au Québec",
    en: "Arrival date in Quebec"
  },
  arrivalDateTooltip: {
    fr: "Il peut s'agir d'une date approximative qui sera ajustée une fois que vous serez effectivement arrivé.",
    en: "This can be an approximate date that will be adjusted once you actually arrive."
  },
  settlementDate: {
    fr: "Date d'établissement au Québec (facultatif)",
    en: "Settlement date in Quebec (optional)"
  },
  settlementTooltip: {
    fr: "Il s'agit du moment où vous commencez réellement à vivre au Québec.",
    en: "This is when you actually begin living in Quebec."
  },
  pickDate: {
    fr: "Choisir une date",
    en: "Pick a date"
  },
  selectCountry: {
    fr: "Sélectionner un pays",
    en: "Select a country"
  },
  continueButton: {
    fr: "Continuer ma préinscription",
    en: "Continue my pre-registration"
  }
};

const countries = [
  { code: "FR", name: { fr: "France", en: "France" } },
  { code: "US", name: { fr: "États-Unis", en: "United States" } },
  { code: "CN", name: { fr: "Chine", en: "China" } },
  { code: "IN", name: { fr: "Inde", en: "India" } },
  { code: "MX", name: { fr: "Mexique", en: "Mexico" } },
  { code: "BR", name: { fr: "Brésil", en: "Brazil" } },
  { code: "GB", name: { fr: "Royaume-Uni", en: "United Kingdom" } },
  { code: "DE", name: { fr: "Allemagne", en: "Germany" } },
  { code: "IT", name: { fr: "Italie", en: "Italy" } },
  { code: "ES", name: { fr: "Espagne", en: "Spain" } },
  { code: "MA", name: { fr: "Maroc", en: "Morocco" } },
  { code: "DZ", name: { fr: "Algérie", en: "Algeria" } },
  { code: "TN", name: { fr: "Tunisie", en: "Tunisia" } },
  { code: "SN", name: { fr: "Sénégal", en: "Senegal" } },
  { code: "CI", name: { fr: "Côte d'Ivoire", en: "Ivory Coast" } },
  { code: "HT", name: { fr: "Haïti", en: "Haiti" } },
];

export default function PreFilter() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [situation, setSituation] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [foreignSubStatus, setForeignSubStatus] = useState<string>("");
  const [country, setCountry] = useState<string>("");
  const [arrivalDate, setArrivalDate] = useState<Date>();
  const [settlementDate, setSettlementDate] = useState<Date>();
  const [isCreating, setIsCreating] = useState(false);

  const situations = [
    { id: "settling", icon: Home, title: translations.situation1.title, description: translations.situation1.description },
    { id: "agricultural", icon: Tractor, title: translations.situation2.title, description: translations.situation2.description },
    { id: "temporary", icon: Briefcase, title: translations.situation3.title, description: translations.situation3.description },
    { id: "accompanying", icon: Users, title: translations.situation4.title, description: translations.situation4.description },
  ];

  const statuses = [
    { id: "citizen", label: translations.status1 },
    { id: "indigenous", label: translations.status2 },
    { id: "foreign", label: translations.status3 },
  ];

  const foreignStatuses = [
    { id: "refugee", label: translations.foreignStatus1 },
    { id: "refugee-claimant", label: translations.foreignStatus2 },
    { id: "pr-applicant", label: translations.foreignStatus3 },
  ];

  const handleStatusChange = (value: string) => {
    setStatus(value);
    if (value !== "foreign") {
      setForeignSubStatus("");
    }
  };

  const handleContinue = async () => {
    if (!user?.contactId) {
      toast({
        variant: "destructive",
        title: language === 'fr' ? "Erreur" : "Error",
        description: language === 'fr'
          ? "ID de contact non disponible. Veuillez vous reconnecter."
          : "Contact ID not available. Please log in again.",
      });
      return;
    }

    setIsCreating(true);

    try {
      // Map status to statutactuel (vos_statutactuel field in Dynamics)
      let statutactuel: 'CITOYEN_CANADIEN' | 'INDIEN_RECONNU' | 'REFUGIE' | 'DEMANDEUR_ASILE' | 'DEMANDEUR_RESIDENCE_PERMANENTE' | undefined;
      if (status === 'citizen') statutactuel = 'CITOYEN_CANADIEN';
      else if (status === 'indigenous') statutactuel = 'INDIEN_RECONNU';
      else if (status === 'foreign') {
        if (foreignSubStatus === 'refugee') statutactuel = 'REFUGIE';
        else if (foreignSubStatus === 'refugee-claimant') statutactuel = 'DEMANDEUR_ASILE';
        else if (foreignSubStatus === 'pr-applicant') statutactuel = 'DEMANDEUR_RESIDENCE_PERMANENTE';
      }

      // Map situation to situationactuelle (vos_situationactuelle field in Dynamics)
      let situationactuelle: 'INSTALLATION_PERMANENTE' | 'TRAVAIL_AGRICOLE' | 'SEJOUR_TEMPORAIRE' | 'ACCOMPAGNANT_RESIDENT' | undefined;
      if (situation === 'settling') situationactuelle = 'INSTALLATION_PERMANENTE';
      else if (situation === 'agricultural') situationactuelle = 'TRAVAIL_AGRICOLE';
      else if (situation === 'temporary') situationactuelle = 'SEJOUR_TEMPORAIRE';
      else if (situation === 'accompanying') situationactuelle = 'ACCOMPAGNANT_RESIDENT';

      // Prepare Step 1 data
      const step1Data = {
        datearriveequebec: arrivalDate?.toISOString(),
        dateetablissementquebec: settlementDate?.toISOString(),
        dernierpaysderesidence: country || undefined,
        statutactuel,
        situationactuelle,
      };

      // Save to localStorage
      demandeService.saveStep1Data(step1Data);

      // Create demande payload
      const payload = demandeService.createPayloadFromStep1Data(user.contactId, step1Data);

      // Create the demande as active (not draft)
      const demandeId = await demandeService.createDemande(payload, false);

      logger.debug('Demande created successfully with ID:', demandeId);

      // Store demande ID for future updates
      localStorage.setItem('ramq_demande_id', demandeId);

      toast({
        title: language === 'fr' ? "Succès" : "Success",
        description: language === 'fr'
          ? "Votre demande a été créée avec succès."
          : "Your application has been created successfully.",
      });

      // Navigate to next step
      navigate("/ramq-application");

    } catch (error) {
      logger.error('Failed to create demande:', error);

      toast({
        variant: "destructive",
        title: language === 'fr' ? "Erreur" : "Error",
        description: language === 'fr'
          ? "Impossible de créer la demande. Veuillez réessayer."
          : "Failed to create application. Please try again.",
      });
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-8 max-w-4xl">
        {/* Title Section */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
            {translations.title[language]}
          </h1>
          <p className="text-muted-foreground text-lg">
            {translations.subtitle[language]}
          </p>
        </div>

        {/* Block 1: Situation */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              {translations.question1[language]}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {situations.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => setSituation(item.id)}
                    className={cn(
                      "relative p-4 rounded-lg border-2 transition-all duration-200 text-left hover:shadow-md",
                      situation === item.id
                        ? "border-primary bg-primary/5 shadow-md"
                        : "border-border bg-background hover:border-primary/50"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "p-2 rounded-lg transition-colors",
                        situation === item.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      )}>
                        <Icon className="h-6 w-6" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-medium text-sm mb-1">{item.title[language]}</h3>
                        <p className="text-xs text-muted-foreground">{item.description[language]}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Block 2: Status (appears after situation selection) */}
        {situation && (
          <Card className="mb-6 animate-fade-in">
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-xl font-semibold">
                  {translations.question2[language]}
                </h2>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="h-4 w-4 text-muted-foreground cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="max-w-xs">{translations.statusTooltip[language]}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <RadioGroup value={status} onValueChange={handleStatusChange} className="space-y-3">
                {statuses.map((item) => (
                  <div key={item.id}>
                    <div
                      className={cn(
                        "flex items-center space-x-3 p-3 rounded-lg border transition-all cursor-pointer hover:bg-accent",
                        status === item.id ? "border-primary bg-primary/5" : "border-border"
                      )}
                      onClick={() => handleStatusChange(item.id)}
                    >
                      <RadioGroupItem value={item.id} id={item.id} />
                      <Label htmlFor={item.id} className="flex-1 cursor-pointer text-sm">
                        {item.label[language]}
                      </Label>
                    </div>
                    
                    {/* Sub-options for Foreign National */}
                    {item.id === "foreign" && status === "foreign" && (
                      <div className="ml-8 mt-3 space-y-3 animate-fade-in">
                        <p className="text-sm font-medium text-muted-foreground mb-2">
                          {translations.foreignSubtitle[language]}
                        </p>
                        <RadioGroup value={foreignSubStatus} onValueChange={setForeignSubStatus} className="space-y-2">
                          {foreignStatuses.map((subItem) => (
                            <div
                              key={subItem.id}
                              className={cn(
                                "flex items-center space-x-3 p-3 rounded-lg border transition-all cursor-pointer hover:bg-accent",
                                foreignSubStatus === subItem.id ? "border-primary bg-primary/5" : "border-border"
                              )}
                              onClick={() => setForeignSubStatus(subItem.id)}
                            >
                              <RadioGroupItem value={subItem.id} id={`foreign-${subItem.id}`} />
                              <Label htmlFor={`foreign-${subItem.id}`} className="flex-1 cursor-pointer text-sm">
                                {subItem.label[language]}
                              </Label>
                            </div>
                          ))}
                        </RadioGroup>
                      </div>
                    )}
                  </div>
                ))}
              </RadioGroup>
            </CardContent>
          </Card>
        )}

        {/* Block 3: Settlement Information (appears after status selection) */}
        {(status && (status !== "foreign" || foreignSubStatus)) && (
          <Card className="mb-6 animate-fade-in">
            <CardContent className="pt-6">
              <h2 className="text-xl font-semibold mb-6">
                {translations.question3[language]}
              </h2>
              
              <div className="space-y-6">
                {/* Last Country of Residence */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Globe className="h-4 w-4" />
                    {translations.lastCountry[language]}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Select value={country} onValueChange={setCountry}>
                    <SelectTrigger>
                      <SelectValue placeholder={translations.selectCountry[language]} />
                    </SelectTrigger>
                    <SelectContent>
                      {countries.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.name[language]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Arrival Date */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <CalendarIcon className="h-4 w-4" />
                    {translations.arrivalDate[language]}
                    <span className="text-destructive">*</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="h-4 w-4 text-muted-foreground cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="max-w-xs">{translations.arrivalDateTooltip[language]}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !arrivalDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {arrivalDate ? format(arrivalDate, "PPP", { locale: language === 'fr' ? fr : enCA }) : translations.pickDate[language]}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={arrivalDate}
                        onSelect={setArrivalDate}
                        initialFocus
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Settlement Date */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <CalendarIcon className="h-4 w-4" />
                    {translations.settlementDate[language]}
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="h-4 w-4 text-muted-foreground cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="max-w-xs">{translations.settlementTooltip[language]}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !settlementDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {settlementDate ? format(settlementDate, "PPP", { locale: language === 'fr' ? fr : enCA }) : translations.pickDate[language]}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={settlementDate}
                        onSelect={setSettlementDate}
                        initialFocus
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Continue Button */}
        {(status && (status !== "foreign" || foreignSubStatus)) && (
          <div className="flex justify-center animate-fade-in">
            <Button
              size="lg"
              onClick={handleContinue}
              disabled={isCreating || !country || !arrivalDate}
              className="min-w-[280px]"
            >
              {isCreating
                ? (language === 'fr' ? 'Création en cours...' : 'Creating...')
                : translations.continueButton[language]
              }
            </Button>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
