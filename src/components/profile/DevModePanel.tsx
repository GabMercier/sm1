import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { Code, X, Settings } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { RequestStatus, CoverageStatus } from "./ProfileStatusBanner";

interface DevModePanelProps {
  activeTab: string;
  // Status controls (always available)
  requestStatus: RequestStatus;
  coverageStatus: CoverageStatus;
  onRequestStatusChange: (status: RequestStatus) => void;
  onCoverageStatusChange: (status: CoverageStatus) => void;
  // Family tab controls
  simulatedUser?: string;
  onSimulatedUserChange?: (userId: string) => void;
  familyMembers?: Array<{ id: string; firstName: string }>;
}

export const DevModePanel = ({
  activeTab,
  requestStatus,
  coverageStatus,
  onRequestStatusChange,
  onCoverageStatusChange,
  simulatedUser = "anisa",
  onSimulatedUserChange,
  familyMembers = [],
}: DevModePanelProps) => {
  const { language } = useLanguage();
  const [open, setOpen] = useState(false);

  const content = {
    fr: {
      devMode: "Mode DEV",
      globalControls: "Contrôles globaux",
      requestStatusLabel: "Statut de la demande",
      coverageStatusLabel: "Statut de la couverture",
      requestStatuses: {
        active_new: "Actif : Ouverture d'un nouveau dossier",
        active_processing: "Actif : En traitement",
        active_additional: "Actif : Demande complémentaire",
        cancelled_unauthorized: "Annulée : Non-autorisée",
        resolved_authorized: "Résolu : Autorisée",
      },
      coverageStatuses: {
        active_eligible_waiting: "Actif - Admissible - Non couvert (carence)",
        active_eligible_covered: "Actif - Admissible - Couvert",
        inactive_not_eligible: "Inactif - Non-admissible - Non couvert",
      },
      familyControls: "Contrôles famille",
      simulateAs: "Simuler en tant que",
      tabSpecific: "Spécifique à l'onglet",
      noTabControls: "Aucun contrôle spécifique pour cet onglet",
    },
    en: {
      devMode: "DEV Mode",
      globalControls: "Global Controls",
      requestStatusLabel: "Request Status",
      coverageStatusLabel: "Coverage Status",
      requestStatuses: {
        active_new: "Active: New file opening",
        active_processing: "Active: Processing",
        active_additional: "Active: Additional request",
        cancelled_unauthorized: "Cancelled: Unauthorized",
        resolved_authorized: "Resolved: Authorized",
      },
      coverageStatuses: {
        active_eligible_waiting: "Active - Eligible - Not covered (waiting)",
        active_eligible_covered: "Active - Eligible - Covered",
        inactive_not_eligible: "Inactive - Not eligible - Not covered",
      },
      familyControls: "Family Controls",
      simulateAs: "Simulate as",
      tabSpecific: "Tab-specific",
      noTabControls: "No specific controls for this tab",
    },
  };

  const t = content[language];

  const showFamilyControls = activeTab === "family" && onSimulatedUserChange && familyMembers.length > 0;

  return (
    <div className="fixed top-20 right-4 z-50">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="gap-2 bg-warning/10 border-warning/50 text-warning hover:bg-warning/20 hover:text-warning shadow-lg"
          >
            <Code className="w-4 h-4" />
            <span className="hidden sm:inline">{t.devMode}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 p-0">
          <div className="flex items-center justify-between p-3 border-b bg-muted/50">
            <div className="flex items-center gap-2">
              <Settings className="w-4 h-4 text-warning" />
              <span className="font-medium text-sm">{t.devMode}</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={() => setOpen(false)}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          <div className="p-3 space-y-4 max-h-[70vh] overflow-y-auto">
            {/* Global Controls - Always visible */}
            <div className="space-y-3">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                {t.globalControls}
              </Label>
              
              <div className="space-y-2">
                <Label className="text-xs">{t.requestStatusLabel}</Label>
                <Select value={requestStatus} onValueChange={(v) => onRequestStatusChange(v as RequestStatus)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(t.requestStatuses).map(([key, label]) => (
                      <SelectItem key={key} value={key} className="text-xs">
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs">{t.coverageStatusLabel}</Label>
                <Select value={coverageStatus} onValueChange={(v) => onCoverageStatusChange(v as CoverageStatus)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(t.coverageStatuses).map(([key, label]) => (
                      <SelectItem key={key} value={key} className="text-xs">
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Tab-specific Controls */}
            {showFamilyControls && (
              <>
                <Separator />
                <div className="space-y-3">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    {t.familyControls}
                  </Label>
                  
                  <div className="space-y-2">
                    <Label className="text-xs">{t.simulateAs}</Label>
                    <Select value={simulatedUser} onValueChange={onSimulatedUserChange}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {familyMembers.map((member) => (
                          <SelectItem key={member.id} value={member.id} className="text-xs">
                            {member.firstName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};
