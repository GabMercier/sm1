import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { Camera, ArrowRight, Mail } from "lucide-react";
import type { NormalizedContactData } from "@/types/contact";
import type { DynamicsAppointment } from "@/services/appointmentService";

interface DashboardNotificationsProps {
  contactData: NormalizedContactData;
  onNavigateToAppointments: () => void;
  hasTabsView: boolean;
  appointments?: DynamicsAppointment[];
}

const content = {
  fr: {
    parentTitle: "Action requise",
    parentMessage: (firstName: string, lastName: string) =>
      `${firstName} ${lastName} aura bientôt besoin d'une adresse courriel valide pour se connecter à son propre compte.`,
    parentButton: "Mettre à jour le courriel",
    selfTitle: "Rendez-vous photo requis",
    selfMessage:
      "Vous devez prendre un rendez-vous pour la prise de votre photo. Veuillez consulter l'onglet Rendez-vous pour planifier votre visite.",
    selfButton: "Prendre un rendez-vous",
  },
  en: {
    parentTitle: "Action required",
    parentMessage: (firstName: string, lastName: string) =>
      `${firstName} ${lastName} will soon need a valid email address to log into their own account.`,
    parentButton: "Update email",
    selfTitle: "Photo appointment required",
    selfMessage:
      "You need to book an appointment for your photo. Please visit the Appointments tab to schedule your visit.",
    selfButton: "Book an appointment",
  },
};

export function DashboardNotifications({
  contactData,
  onNavigateToAppointments,
  hasTabsView,
  appointments = [],
}: DashboardNotificationsProps) {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const t = content[language];

  // Check if user has any upcoming appointments (to dismiss photo alert)
  const hasUpcomingAppointment = useMemo(() => {
    const now = new Date();
    return appointments.some(apt => {
      // statecode 0 = Open (not completed/cancelled)
      if (apt.statecode !== 0) return false;
      const aptDate = new Date(apt.scheduledstart);
      return aptDate > now;
    });
  }, [appointments]);

  // Family members needing email (vos_courrielrequis=true AND no email set)
  const membersNeedingEmail = useMemo(() => {
    if (!contactData?.familyMembers) return [];
    return contactData.familyMembers.filter(
      (member) =>
        member.vos_courrielrequis === true &&
        !member.emailaddress1 &&
        member.vos_contact !== contactData.contactId
    );
  }, [contactData]);

  // Self needs photo: flag is set AND no upcoming appointment scheduled
  const selfNeedsPhoto = contactData?.vos_prisedephotorequise === true && !hasUpcomingAppointment;

  if (membersNeedingEmail.length === 0 && !selfNeedsPhoto) {
    return null;
  }

  return (
    <div className="space-y-3">
      {/* Email required alerts for family members */}
      {membersNeedingEmail.map((member) => (
        <Alert
          key={member.vos_contact}
          className="border-yellow-500/50 bg-yellow-50 dark:bg-yellow-950/20"
        >
          <Mail className="h-4 w-4 text-yellow-600 dark:text-yellow-500" />
          <AlertDescription>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="font-medium text-foreground">{t.parentTitle}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {t.parentMessage(
                    member.firstname || "",
                    member.lastname || ""
                  )}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 shrink-0"
                onClick={() =>
                  navigate(
                    `/personal-information?contactId=${member.vos_contact}`
                  )
                }
              >
                <ArrowRight className="w-4 h-4" />
                {t.parentButton}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ))}

      {/* Photo appointment required alert for current user */}
      {selfNeedsPhoto && hasTabsView && (
        <Alert className="border-primary/50 bg-primary/5">
          <Camera className="h-4 w-4 text-primary" />
          <AlertDescription>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="font-medium text-foreground">{t.selfTitle}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {t.selfMessage}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 shrink-0"
                onClick={onNavigateToAppointments}
              >
                <Camera className="w-4 h-4" />
                {t.selfButton}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
