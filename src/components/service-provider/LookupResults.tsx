import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  User,
  Users,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Calendar,
  CreditCard,
  Baby,
  Stethoscope,
  Syringe,
  ClipboardCheck,
  HeartPulse,
} from "lucide-react";
import type { ServiceProviderLookupResponse, DemoTenant } from "@/types/serviceProviderLookup";

// Age info with smart display (months for babies, years for older)
interface AgeInfo {
  years: number;
  months: number;
  displayAge: string;
}

// Helper to calculate age from birthdate with language-aware display
const calculateAge = (birthdate: string | undefined, language: 'fr' | 'en'): AgeInfo | null => {
  if (!birthdate) return null;
  const birth = new Date(birthdate);
  const today = new Date();

  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();

  // Adjust for birthday not yet occurred this year
  if (months < 0 || (months === 0 && today.getDate() < birth.getDate())) {
    years--;
    months += 12;
  }
  // Adjust months if day hasn't occurred yet
  if (today.getDate() < birth.getDate()) {
    months--;
    if (months < 0) months += 12;
  }

  // For babies under 1 year, show months
  if (years < 1) {
    const totalMonths = Math.max(0, months);
    const monthLabel = language === 'fr' ? 'mois' : (totalMonths === 1 ? 'month' : 'months');
    return { years: 0, months: totalMonths, displayAge: `${totalMonths} ${monthLabel}` };
  }

  // For older children, show years
  const yearLabel = language === 'fr'
    ? (years === 1 ? 'an' : 'ans')
    : (years === 1 ? 'year' : 'years');
  return { years, months, displayAge: `${years} ${yearLabel}` };
};

interface LookupResultsProps {
  results: ServiceProviderLookupResponse;
  language: 'fr' | 'en';
  tenant?: DemoTenant;
}

const content = {
  fr: {
    notFound: "Aucun resultat trouve pour cette recherche.",
    rateLimited: "Trop de requetes. Veuillez reessayer plus tard.",
    invalidInput: "Format de recherche invalide.",
    error: "Une erreur est survenue. Veuillez reessayer.",
    coverageActive: "Couverture active",
    noCoverage: "Pas de couverture",
    familyMembers: "Membres de la famille couverts",
    noFamilyMembers: "Aucun membre de la famille enregistre",
    validSince: "Valide depuis",
    cardNumber: "Numero de carte",
    birthdate: "Date de naissance",
    consultedBy: "Consulte par",
    searchResults: "Resultats de la recherche",
    pediatricServices: "Services couverts pour enfant (0-5 ans)",
    pediatricServicesDesc: "Soins preventifs essentiels automatiquement couverts",
    preventiveCare: "Soins preventifs pediatriques",
    preventiveCareDesc: "Examens de routine, suivi de croissance et developpement",
    basicExams: "Examens de base",
    basicExamsDesc: "Bilans de sante, examens physiques reguliers",
    vaccinations: "Vaccinations couvertes",
    vaccinationsDesc: "Programme quebecois d'immunisation gratuit",
    consultations: "Consultations medicales",
    consultationsDesc: "Visites chez le medecin de famille ou pediatre",
  },
  en: {
    notFound: "No results found for this search.",
    rateLimited: "Too many requests. Please try again later.",
    invalidInput: "Invalid search format.",
    error: "An error occurred. Please try again.",
    coverageActive: "Active coverage",
    noCoverage: "No coverage",
    familyMembers: "Covered family members",
    noFamilyMembers: "No family members registered",
    validSince: "Valid since",
    cardNumber: "Card number",
    birthdate: "Date of birth",
    consultedBy: "Consulted by",
    searchResults: "Search results",
    pediatricServices: "Covered services for child (0-5 years)",
    pediatricServicesDesc: "Essential preventive care automatically covered",
    preventiveCare: "Pediatric preventive care",
    preventiveCareDesc: "Routine exams, growth and development monitoring",
    basicExams: "Basic examinations",
    basicExamsDesc: "Health check-ups, regular physical exams",
    vaccinations: "Covered vaccinations",
    vaccinationsDesc: "Free Quebec immunization program",
    consultations: "Medical consultations",
    consultationsDesc: "Family doctor or pediatrician visits",
  },
};

// Pediatric Services Info Card Component - shows all eligible children in one card
const PediatricServicesCard = ({
  children,
  language
}: {
  children: { name: string; displayAge: string }[];
  language: 'fr' | 'en';
}) => {
  const t = content[language];

  const services = [
    { icon: HeartPulse, title: t.preventiveCare, desc: t.preventiveCareDesc },
    { icon: ClipboardCheck, title: t.basicExams, desc: t.basicExamsDesc },
    { icon: Syringe, title: t.vaccinations, desc: t.vaccinationsDesc },
    { icon: Stethoscope, title: t.consultations, desc: t.consultationsDesc },
  ];

  return (
    <Card className="p-6 border-blue-200 bg-blue-50/50">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
          <Baby className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h4 className="font-semibold text-blue-900">{t.pediatricServices}</h4>
          <p className="text-sm text-blue-700">{t.pediatricServicesDesc}</p>
        </div>
      </div>

      {/* List of covered children */}
      <div className="mb-4 p-3 bg-blue-100/50 rounded-lg">
        <p className="text-sm font-medium text-blue-900 mb-2">
          {language === 'fr' ? 'Enfants couverts :' : 'Covered children:'}
        </p>
        <div className="flex flex-wrap gap-2">
          {children.map((child, i) => (
            <Badge key={i} className="bg-blue-600 hover:bg-blue-700 text-white">
              {child.name} ({child.displayAge})
            </Badge>
          ))}
        </div>
      </div>

      {/* Services grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {services.map((service, index) => (
          <div key={index} className="flex items-start gap-3 p-3 bg-white rounded-lg border border-blue-100">
            <service.icon className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-sm text-blue-900">{service.title}</p>
              <p className="text-xs text-blue-600">{service.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
};

const formatDate = (dateString: string | undefined, language: 'fr' | 'en'): string => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleDateString(language === 'fr' ? 'fr-CA' : 'en-CA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

export const LookupResults = ({ results, language, tenant }: LookupResultsProps) => {
  const t = content[language];

  // Handle error states
  if (!results.success) {
    // Fallback messages for when Flow doesn't provide a custom message
    const fallbackMessages: Record<string, string> = {
      NOT_FOUND: t.notFound,
      RATE_LIMITED: t.rateLimited,
      INVALID_INPUT: t.invalidInput,
      ERROR: t.error,
    };

    // Use the actual error message from Flow if available, otherwise use fallback
    const displayMessage = results.errorMessage
      || fallbackMessages[results.errorCode || 'ERROR']
      || t.error;

    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          {displayMessage}
        </AlertDescription>
      </Alert>
    );
  }

  const { contact, familyMembers } = results;

  return (
    <div className="space-y-4">
      {/* Tenant badge - shows which facility is accessing */}
      {tenant && (
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          {/* <CheckCircle className="w-4 h-4 text-green-600" /> */}
          {/* <span>{t.consultedBy}: <strong>{tenant.name[language]}</strong></span> */}
        </div>
      )}

      {/* Main Contact Card */}
      {contact && (
        <Card className="p-6">
          <div className="flex items-start gap-4">
            {contact.entityImage ? (
              <img
                src={`data:image/jpeg;base64,${contact.entityImage}`}
                alt={`${contact.firstName} ${contact.lastName}`}
                className="w-16 h-16 rounded-full object-cover flex-shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <User className="w-8 h-8 text-primary" />
              </div>
            )}
            <div className="flex-1 space-y-3">
              <div>
                <h3 className="text-2xl font-bold">
                  {contact.firstName} {contact.lastName}
                </h3>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  {contact.hasCoverage ? (
                    <Badge className="gap-1 bg-green-600 hover:bg-green-700">
                      <CheckCircle className="w-3 h-3" />
                      {t.coverageActive}
                    </Badge>
                  ) : (
                    <Badge variant="destructive" className="gap-1">
                      <XCircle className="w-3 h-3" />
                      {t.noCoverage}
                    </Badge>
                  )}
                  {/* Show all coverages if available, otherwise fallback to single coverageType */}
                  {contact.coverages && contact.coverages.length > 0 ? (
                    contact.coverages.map((cov, covIndex) => (
                      <Badge key={covIndex} variant="outline">{cov.coverageType}</Badge>
                    ))
                  ) : contact.coverageType ? (
                    <Badge variant="outline">{contact.coverageType}</Badge>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                {contact.birthdate && (
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">{t.birthdate}:</span>
                    <span className="font-medium">{formatDate(contact.birthdate, language)}</span>
                  </div>
                )}
                {contact.cardNumber && (
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">{t.cardNumber}:</span>
                    <span className="font-mono font-medium">{contact.cardNumber}</span>
                  </div>
                )}
                {contact.coverageStartDate && (
                  <div className="flex items-center gap-2 md:col-span-2">
                    <CheckCircle className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">{t.validSince}:</span>
                    <span className="font-medium">{formatDate(contact.coverageStartDate, language)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Family Members - only show if there are members */}
      {familyMembers && familyMembers.length > 0 && (
        <Card className="p-6">
          <h4 className="font-semibold flex items-center gap-2 mb-4">
            <Users className="w-5 h-5" />
            {t.familyMembers}
          </h4>
          <div className="space-y-3">
            {familyMembers.map((member, index) => (
              <div
                key={index}
                className="py-3 px-4 bg-muted/50 rounded-lg"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{member.firstName} {member.lastName}</p>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{member.relationship}</span>
                        {member.birthdate && (
                          <>
                            <span>-</span>
                            <span>{formatDate(member.birthdate, language)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div>
                    {member.hasCoverage ? (
                      <div className="flex items-center gap-1 text-green-600">
                        <CheckCircle className="w-5 h-5" />
                        <span className="text-sm font-medium sr-only md:not-sr-only">
                          {t.coverageActive}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-red-600">
                        <XCircle className="w-5 h-5" />
                        <span className="text-sm font-medium sr-only md:not-sr-only">
                          {t.noCoverage}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                {/* Show coverages if available */}
                {member.coverages && member.coverages.length > 0 && (
                  <div className="mt-2 ml-13 flex flex-wrap gap-1">
                    {member.coverages.map((cov, covIndex) => (
                      <Badge key={covIndex} variant="outline" className="text-xs">
                        {cov.coverageType}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Pediatric Services Info - show for children 0-5 years old */}
      {(() => {
        const childrenUnder5: { name: string; displayAge: string }[] = [];

        // Check main contact
        if (contact?.birthdate) {
          const ageInfo = calculateAge(contact.birthdate, language);
          if (ageInfo !== null && ageInfo.years >= 0 && ageInfo.years <= 5) {
            childrenUnder5.push({
              name: `${contact.firstName} ${contact.lastName}`,
              displayAge: ageInfo.displayAge,
            });
          }
        }

        // Check family members
        familyMembers?.forEach(member => {
          if (member.birthdate) {
            const ageInfo = calculateAge(member.birthdate, language);
            if (ageInfo !== null && ageInfo.years >= 0 && ageInfo.years <= 5) {
              childrenUnder5.push({
                name: `${member.firstName} ${member.lastName}`,
                displayAge: ageInfo.displayAge,
              });
            }
          }
        });

        // Render single consolidated pediatric card if there are eligible children
        if (childrenUnder5.length > 0) {
          return (
            <PediatricServicesCard
              children={childrenUnder5}
              language={language}
            />
          );
        }
        return null;
      })()}
    </div>
  );
};
