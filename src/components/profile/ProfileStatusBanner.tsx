import { useLanguage } from "@/hooks/use-language";
import { 
  CheckCircle, 
  Clock, 
  XCircle, 
  FileText, 
  AlertTriangle,
} from "lucide-react";

// Request status types
export type RequestStatus = 
  | "active_new" 
  | "active_processing" 
  | "active_additional" 
  | "cancelled_unauthorized" 
  | "resolved_authorized";

// Coverage status types
export type CoverageStatus = 
  | "active_eligible_waiting" 
  | "active_eligible_covered" 
  | "inactive_not_eligible";

interface ProfileStatusBannerProps {
  requestStatus: RequestStatus;
  coverageStatus: CoverageStatus;
}

const requestStatusConfig: Record<RequestStatus, { 
  color: string; 
  bgColor: string; 
  icon: React.ElementType;
}> = {
  active_new: { color: "text-primary", bgColor: "bg-primary/10", icon: FileText },
  active_processing: { color: "text-warning", bgColor: "bg-warning/10", icon: Clock },
  active_additional: { color: "text-warning", bgColor: "bg-warning/10", icon: AlertTriangle },
  cancelled_unauthorized: { color: "text-destructive", bgColor: "bg-destructive/10", icon: XCircle },
  resolved_authorized: { color: "text-success", bgColor: "bg-success/10", icon: CheckCircle },
};

const coverageStatusConfig: Record<CoverageStatus, { 
  color: string; 
  bgColor: string; 
  icon: React.ElementType;
}> = {
  active_eligible_waiting: { color: "text-warning", bgColor: "bg-warning/10", icon: Clock },
  active_eligible_covered: { color: "text-success", bgColor: "bg-success/10", icon: CheckCircle },
  inactive_not_eligible: { color: "text-destructive", bgColor: "bg-destructive/10", icon: XCircle },
};

export const ProfileStatusBanner = ({ 
  requestStatus, 
  coverageStatus,
}: ProfileStatusBannerProps) => {
  const { language } = useLanguage();

  const content = {
    fr: {
      requestStatusTitle: "Statut de la demande",
      coverageStatusTitle: "Statut de la couverture",
      requestStatuses: {
        active_new: "Actif : Ouverture d'un nouveau dossier",
        active_processing: "Actif : En traitement",
        active_additional: "Actif : Demande complémentaire",
        cancelled_unauthorized: "Annulée : Non-autorisée",
        resolved_authorized: "Résolu : Autorisée",
      },
      coverageStatuses: {
        active_eligible_waiting: "Actif - Admissible - Non couvert (carence en cours)",
        active_eligible_covered: "Actif - Admissible - Couvert",
        inactive_not_eligible: "Inactif - Non-admissible - Non couvert",
      },
    },
    en: {
      requestStatusTitle: "Request Status",
      coverageStatusTitle: "Coverage Status",
      requestStatuses: {
        active_new: "Active: New file opening",
        active_processing: "Active: Processing",
        active_additional: "Active: Additional request",
        cancelled_unauthorized: "Cancelled: Unauthorized",
        resolved_authorized: "Resolved: Authorized",
      },
      coverageStatuses: {
        active_eligible_waiting: "Active - Eligible - Not covered (waiting period)",
        active_eligible_covered: "Active - Eligible - Covered",
        inactive_not_eligible: "Inactive - Not eligible - Not covered",
      },
    },
  };

  const t = content[language];
  const reqConfig = requestStatusConfig[requestStatus];
  const covConfig = coverageStatusConfig[coverageStatus];
  const ReqIcon = reqConfig.icon;
  const CovIcon = covConfig.icon;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Request Status */}
        <div className={`flex items-center gap-3 p-4 rounded-lg border ${reqConfig.bgColor} border-current/10`}>
          <div className={`p-2 rounded-full ${reqConfig.bgColor} ${reqConfig.color}`}>
            <ReqIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-muted-foreground mb-0.5">{t.requestStatusTitle}</p>
            <p className={`text-sm font-semibold ${reqConfig.color} truncate`}>
              {t.requestStatuses[requestStatus]}
            </p>
          </div>
        </div>

        {/* Coverage Status */}
        <div className={`flex items-center gap-3 p-4 rounded-lg border ${covConfig.bgColor} border-current/10`}>
          <div className={`p-2 rounded-full ${covConfig.bgColor} ${covConfig.color}`}>
            <CovIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-muted-foreground mb-0.5">{t.coverageStatusTitle}</p>
            <p className={`text-sm font-semibold ${covConfig.color} truncate`}>
              {t.coverageStatuses[coverageStatus]}
            </p>
          </div>
        </div>
    </div>
  );
};
