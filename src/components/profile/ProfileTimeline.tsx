import { useLanguage } from "@/hooks/use-language";
import { 
  FileText, 
  MessageSquare, 
  CheckCircle, 
  Clock, 
  User, 
  Paperclip
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";

export interface TimelineEvent {
  id: string;
  type: "message" | "document" | "status" | "action" | "account";
  title: string;
  titleEn?: string;
  date: Date;
  description?: string;
  descriptionEn?: string;
  linkTo?: string;
  requestNumber?: string;
  documentCount?: number;
}

interface ProfileTimelineProps {
  events: TimelineEvent[];
  maxItems?: number;
}

const eventIcons: Record<TimelineEvent["type"], React.ElementType> = {
  message: MessageSquare,
  document: Paperclip,
  status: CheckCircle,
  action: Clock,
  account: User,
};

export const ProfileTimeline = ({ events, maxItems = 10 }: ProfileTimelineProps) => {
  const { language } = useLanguage();

  const sortedEvents = [...events]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, maxItems);

  const content = {
    fr: {
      title: "Historique des événements",
      noEvents: "Aucun événement récent",
      viewDetails: "Consulter",
      delete: "Supprimer",
      documents: "Documents",
    },
    en: {
      title: "Event History",
      noEvents: "No recent events",
      viewDetails: "View",
      delete: "Delete",
      documents: "Documents",
    },
  };

  const t = content[language];

  if (sortedEvents.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Clock className="w-12 h-12 mx-auto mb-4 opacity-50" />
        <p>{t.noEvents}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">{t.title}</h3>
      <div className="space-y-3">
        {sortedEvents.map((event) => {
          const Icon = eventIcons[event.type];
          
          return (
            <div 
              key={event.id} 
              className="bg-card border border-border rounded-lg p-4 hover:border-primary/30 transition-colors"
            >
              {/* Card Header with title and status */}
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="font-medium text-foreground text-sm">
                    {language === "en" && event.titleEn ? event.titleEn : event.title}
                  </span>
                </div>
                {event.type === "status" && (
                  <Badge variant="secondary" className="text-warning bg-warning/10 border-warning/30 text-xs">
                    En Cours
                  </Badge>
                )}
              </div>
              
              {/* Request number if available */}
              {event.requestNumber && (
                <p className="text-xs text-muted-foreground mb-2">
                  {language === "fr" ? "Numéro de demande:" : "Request number:"}{" "}
                  <span className="font-mono font-semibold">{event.requestNumber}</span>
                </p>
              )}
              
              {/* Document count badge */}
              {event.documentCount !== undefined && (
                <div className="flex items-center gap-1 mb-3">
                  <Badge variant="outline" className="gap-1 text-xs">
                    <Paperclip className="w-3 h-3" />
                    {event.documentCount}/{event.documentCount} {t.documents}
                  </Badge>
                </div>
              )}
              
              {/* Description */}
              {(event.description || event.descriptionEn) && (
                <p className="text-sm text-muted-foreground mb-3">
                  {language === "en" && event.descriptionEn ? event.descriptionEn : event.description}
                </p>
              )}
              
              {/* Footer with actions and date */}
              <div className="flex items-center justify-between pt-2 border-t border-border">
                <div className="flex items-center gap-2">
                  {event.linkTo && (
                    <a 
                      href={event.linkTo}
                      className="text-xs text-primary hover:underline flex items-center gap-1 border border-border rounded-full px-3 py-1"
                    >
                      {t.viewDetails} →
                    </a>
                  )}
                  <button className="text-xs text-destructive hover:underline flex items-center gap-1 border border-destructive/30 rounded-full px-3 py-1">
                    ✕ {t.delete}
                  </button>
                </div>
                <time className="text-xs text-muted-foreground">
                  {format(event.date, "d MMM yyyy", { locale: language === "fr" ? fr : undefined })}
                </time>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
