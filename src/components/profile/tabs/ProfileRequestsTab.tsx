import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  FileText,
  Plus,
  User,
  Paperclip
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import type { NormalizedContactData } from "@/types/contact";

interface Request {
  id: string;
  memberName: string;
  memberNameEn?: string;
  requestNumber: string;
  title: string;
  titleEn: string;
  status: "in_progress" | "submitted" | "completed" | "missing_docs" | "under_review";
  documentCount: { current: number; total: number };
  lastUpdate: Date;
  canContinue: boolean;
  canTakeAction: boolean; // Can Anisa take action on this request
}

interface ProfileRequestsTabProps {
  contactData?: NormalizedContactData;
}

export const ProfileRequestsTab = ({ contactData }: ProfileRequestsTabProps) => {
  const { language } = useLanguage();
  const navigate = useNavigate();

  // Map status codes to our internal status types
  const mapStatusCode = (statuscode?: number): Request['status'] => {
    if (!statuscode) return "in_progress";
    // statuscode values from CASE_STATUS constant
    // 1 = In Progress, 2 = On Hold, 3 = Waiting for Details, 4 = Researching, 5 = Problem Solved, 6 = Canceled, 1000 = Information Provided
    if (statuscode === 5) return "completed";
    if (statuscode === 3) return "missing_docs";
    if (statuscode === 4 || statuscode === 2) return "under_review";
    if (statuscode === 1) return "in_progress";
    return "submitted";
  };

  // Group demandes by contact (main contact + family members)
  const demandesByContact = new Map<string, { contactName: string; requests: Request[] }>();

  contactData?.incidents.forEach((incident) => {
    const documentsForIncident = contactData?.documents.filter(d => d.vos_demandeassociee === incident.incidentid) || [];
    const customerName = incident.customeridname || `${contactData?.firstname || ""} ${contactData?.lastname || ""}`.trim();
    const contactId = incident.customerid || contactData?.contactId || "";

    const request: Request = {
      id: incident.incidentid,
      memberName: customerName,
      requestNumber: incident.ticketnumber || "",
      title: incident.title || "Inscription à l'assurance maladie",
      titleEn: incident.title || "Health Insurance Registration",
      status: mapStatusCode(incident.statuscode),
      documentCount: {
        current: documentsForIncident.length,
        total: documentsForIncident.length
      },
      lastUpdate: incident.modifiedon ? new Date(incident.modifiedon) : new Date(),
      canContinue: incident.statuscode === 1, // In Progress
      canTakeAction: true,
    };

    // Group by contact
    if (!demandesByContact.has(contactId)) {
      demandesByContact.set(contactId, {
        contactName: customerName,
        requests: []
      });
    }
    demandesByContact.get(contactId)!.requests.push(request);
  });

  const content = {
    fr: {
      title: "Mes demandes",
      description: "Demandes de couverture RAMQ pour votre cellule familiale. Chaque demande correspond à un individu.",
      noRequests: "Vous n'avez pas encore de demande active.",
      noRequestsDesc: "Vous pouvez initier votre demande de couverture RAMQ.",
      startRequest: "Initier une demande",
      status: {
        in_progress: "En Cours",
        submitted: "Soumise",
        completed: "Complétée",
        missing_docs: "Documents manquants",
        under_review: "En révision",
      },
      lastUpdate: "Dernière mise à jour",
      viewRequest: "Consulter",
      continueRequest: "Continuer",
      deleteRequest: "Supprimer",
      requestNumber: "Numéro de demande:",
      documents: "Documents",
    },
    en: {
      title: "My Requests",
      description: "RAMQ coverage applications for your family unit. Each request corresponds to an individual.",
      noRequests: "You don't have any active requests yet.",
      noRequestsDesc: "You can start your RAMQ coverage application.",
      startRequest: "Start a Request",
      status: {
        in_progress: "In Progress",
        submitted: "Submitted",
        completed: "Completed",
        missing_docs: "Missing Documents",
        under_review: "Under Review",
      },
      lastUpdate: "Last Update",
      viewRequest: "View",
      continueRequest: "Continue",
      deleteRequest: "Delete",
      requestNumber: "Request number:",
      documents: "Documents",
    },
  };

  const t = content[language];

  const getStatusColor = (status: Request["status"]): string => {
    switch (status) {
      case "in_progress":
        return "bg-warning/10 text-warning border-warning/30";
      case "under_review":
        return "bg-primary/10 text-primary border-primary/30";
      case "completed":
        return "bg-success/10 text-success border-success/30";
      case "missing_docs":
        return "bg-destructive/10 text-destructive border-destructive/30";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  if (demandesByContact.size === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center">
              <FileText className="w-8 h-8 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">{t.noRequests}</p>
              <p className="text-sm text-muted-foreground mt-1">{t.noRequestsDesc}</p>
            </div>
            <Button onClick={() => navigate("/pre-filter")}>
              <Plus className="w-4 h-4 mr-2" />
              {t.startRequest}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {Array.from(demandesByContact.entries()).map(([contactId, { contactName, requests }]) => (
        <Card key={contactId}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              {contactName}
            </CardTitle>
            <CardDescription>
              {requests.length} {requests.length === 1 ? (language === "fr" ? "demande" : "request") : (language === "fr" ? "demandes" : "requests")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {requests.map((request: Request) => (
              <div
                key={request.id}
                className="border border-border rounded-lg p-5 hover:border-primary/30 transition-colors bg-card"
              >
                {/* Header with request title and status */}
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <FileText className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">
                        {language === "en" ? request.titleEn : request.title}
                      </p>
                    </div>
                  </div>
                  <Badge className={`${getStatusColor(request.status)}`}>
                    {t.status[request.status]}
                  </Badge>
                </div>

                {/* Request number */}
                <p className="text-sm text-muted-foreground mb-3">
                  {t.requestNumber}{" "}
                  <span className="font-mono font-semibold text-foreground">{request.requestNumber}</span>
                </p>

                {/* Document count badge */}
                <div className="flex items-center gap-2 mb-4">
                  <Badge variant="outline" className="gap-1">
                    <Paperclip className="w-3 h-3" />
                    {request.documentCount.current}/{request.documentCount.total} {t.documents}
                  </Badge>
                </div>

                {/* Last update info */}
                <div className="pt-3 border-t border-border">
                  <p className="text-sm text-muted-foreground">
                    {t.lastUpdate}: {format(request.lastUpdate, "d MMMM yyyy", { locale: language === "fr" ? fr : undefined })}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
