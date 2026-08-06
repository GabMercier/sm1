import { useMemo, useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import {
  MessageSquare,
  CheckCircle,
  Clock,
  Paperclip,
  FileText,
  ChevronDown,
  ChevronRight,
  Flag,
  ChevronUp,
} from "lucide-react";
import { format, isToday, isYesterday, isThisWeek, isThisMonth, subDays } from "date-fns";
import { fr } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { NormalizedContactData } from "@/types/contact";

interface TimelineEvent {
  id: string;
  type: "message" | "document" | "status" | "note";
  title: string;
  titleEn?: string;
  date: Date;
  description?: string;
  descriptionEn?: string;
  requestNumber?: string;
  documentCount?: number;
}

interface GroupedEvents {
  events: TimelineEvent[];
  type: TimelineEvent["type"];
  latestEvent: TimelineEvent;
}

interface ProfileHistoriqueTabProps {
  contactData?: NormalizedContactData;
}

const eventIcons: Record<TimelineEvent["type"], React.ElementType> = {
  message: MessageSquare,
  document: Paperclip,
  status: CheckCircle,
  note: FileText,
};

const eventColors: Record<TimelineEvent["type"], string> = {
  message: "text-blue-500",
  document: "text-purple-500",
  status: "text-green-500",
  note: "text-orange-500",
};

// Helper function to clean note text - remove "Modification effectuée par..." line
const cleanNoteText = (notetext: string): string => {
  if (!notetext) return "";

  // Split by line breaks and filter out lines that start with "Modification effectuée par"
  const lines = notetext.split('\n').filter(line =>
    !line.trim().startsWith('Modification effectuée par')
  );

  return lines.join('\n').trim();
};

// Helper function to strip HTML tags
const stripHtml = (html: string): string => {
  if (!html) return "";
  return html.replace(/<[^>]*>/g, '').trim();
};

// Helper to get date period
const getDatePeriod = (date: Date, language: string): string => {
  if (isToday(date)) return language === "fr" ? "Aujourd'hui" : "Today";
  if (isYesterday(date)) return language === "fr" ? "Hier" : "Yesterday";
  if (isThisWeek(date)) return language === "fr" ? "Cette semaine" : "This week";
  if (isThisMonth(date)) return language === "fr" ? "Ce mois-ci" : "This month";
  return language === "fr" ? "Plus ancien" : "Older";
};

// Group similar events that occur on the same day
const groupSimilarEvents = (events: TimelineEvent[]): (TimelineEvent | GroupedEvents)[] => {
  const result: (TimelineEvent | GroupedEvents)[] = [];
  const processed = new Set<string>();

  events.forEach((event) => {
    if (processed.has(event.id)) return;

    // Find similar events on the same day
    const sameDay = events.filter(e =>
      !processed.has(e.id) &&
      e.type === event.type &&
      format(e.date, 'yyyy-MM-dd') === format(event.date, 'yyyy-MM-dd')
    );

    if (sameDay.length >= 3 && event.type === "document") {
      // Group documents if 3 or more on same day
      sameDay.forEach(e => processed.add(e.id));
      result.push({
        events: sameDay,
        type: event.type,
        latestEvent: sameDay[0], // Already sorted by date desc
      });
    } else {
      // Keep as individual event
      processed.add(event.id);
      result.push(event);
    }
  });

  return result;
};

export const ProfileHistoriqueTab = ({ contactData }: ProfileHistoriqueTabProps) => {
  const { language } = useLanguage();
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [expandedPeriods, setExpandedPeriods] = useState<Set<string>>(
    new Set(["Aujourd'hui", "Today", "Hier", "Yesterday", "Cette semaine", "This week"])
  );
  const [expandedEvents, setExpandedEvents] = useState<Set<string>>(new Set());

  // Build timeline events from all data sources
  const timelineEvents: TimelineEvent[] = useMemo(() => {
    if (!contactData) return [];

    return [
      // Incidents (demandes)
      ...(contactData.incidents?.map((incident) => ({
        id: incident.incidentid,
        type: "status" as const,
        title: incident.title || `Demande ${incident.ticketnumber || ""}`,
        titleEn: incident.title || `Request ${incident.ticketnumber || ""}`,
        date: new Date(incident.createdon),
        requestNumber: incident.ticketnumber || "",
        documentCount: contactData.documents?.filter(d => d.vos_demandeassociee === incident.incidentid).length || 0,
      })) || []),

      // Notes (status changes and annotations)
      ...(contactData.notes?.filter(note => note.subject && note.notetext && !note.isdocument).map((note) => ({
        id: note.annotationid,
        type: "note" as const,
        title: note.subject || "Note",
        titleEn: note.subject || "Note",
        description: cleanNoteText(note.notetext || ""),
        descriptionEn: cleanNoteText(note.notetext || ""),
        date: new Date(note.createdon),
      })) || []),

      // Portal Comments (messages)
      ...(contactData.portalComments?.map((comment) => ({
        id: comment.adx_portalcommentid,
        type: "message" as const,
        title: comment.adx_direction === 1
          ? "Message envoyé"
          : "Réponse de la RAMQ",
        titleEn: comment.adx_direction === 1
          ? "Message sent"
          : "RAMQ response",
        description: stripHtml(comment.adx_description || comment.adx_name || ""),
        descriptionEn: stripHtml(comment.adx_description || comment.adx_name || ""),
        date: new Date(comment.adx_date || comment.createdon),
      })) || []),

      // Documents
      ...(contactData.documents?.map((doc) => ({
        id: doc.vos_documentid,
        type: "document" as const,
        title: `Document ajouté : ${doc.vos_fichier_name || doc.vos_typededocumentname || "Document"}`,
        titleEn: `Document added: ${doc.vos_fichier_name || doc.vos_typededocumentname || "Document"}`,
        date: new Date(doc.createdon),
      })) || []),
    ].sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [contactData]);

  // Group events by period
  const eventsByPeriod = useMemo(() => {
    const periods: Record<string, TimelineEvent[]> = {};

    timelineEvents.forEach(event => {
      const period = getDatePeriod(event.date, language);
      if (!periods[period]) periods[period] = [];
      periods[period].push(event);
    });

    // Order periods
    const orderedPeriods = language === "fr"
      ? ["Aujourd'hui", "Hier", "Cette semaine", "Ce mois-ci", "Plus ancien"]
      : ["Today", "Yesterday", "This week", "This month", "Older"];

    return orderedPeriods
      .filter(period => periods[period]?.length > 0)
      .map(period => ({
        period,
        items: groupSimilarEvents(periods[period]),
      }));
  }, [timelineEvents, language]);

  // Filter important events for fil d'ariane summary (status changes)
  const importantEvents = useMemo(() => {
    return timelineEvents.filter(e =>
      e.type === 'status' ||
      (e.type === 'note' && e.title?.toLowerCase().includes('statut'))
    ).slice(0, 5);
  }, [timelineEvents]);

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const togglePeriod = (period: string) => {
    setExpandedPeriods(prev => {
      const next = new Set(prev);
      if (next.has(period)) next.delete(period);
      else next.add(period);
      return next;
    });
  };

  const toggleEvent = (eventId: string) => {
    setExpandedEvents(prev => {
      const next = new Set(prev);
      if (next.has(eventId)) next.delete(eventId);
      else next.add(eventId);
      return next;
    });
  };

  const content = {
    fr: {
      title: "Historique des événements",
      noEvents: "Aucun événement récent",
      requestNumber: "Numéro de demande:",
      documents: "Documents",
      moreDocuments: "documents ce jour",
      showAll: "Voir tout",
      hideAll: "Masquer",
      seeMore: "Voir plus",
      seeLess: "Voir moins",
      importantEvents: "Événements importants",
    },
    en: {
      title: "Event History",
      noEvents: "No recent events",
      requestNumber: "Request number:",
      documents: "Documents",
      moreDocuments: "documents this day",
      showAll: "Show all",
      hideAll: "Hide",
      seeMore: "See more",
      seeLess: "See less",
      importantEvents: "Key events",
    },
  };

  const t = content[language];

  const isGroupedEvents = (item: TimelineEvent | GroupedEvents): item is GroupedEvents => {
    return 'events' in item && Array.isArray(item.events);
  };

  const renderEventCard = (event: TimelineEvent, compact: boolean = false) => {
    const Icon = eventIcons[event.type];
    const iconColor = eventColors[event.type];
    const description = language === "en" && event.descriptionEn ? event.descriptionEn : event.description;
    const isEventExpanded = expandedEvents.has(event.id);
    const isStatusEvent = event.type === "status";
    const title = language === "en" && event.titleEn ? event.titleEn : event.title;

    return (
      <div key={event.id} id={`event-${event.id}`} className="relative pl-16">
        {/* Icon circle on timeline */}
        <div className={`absolute left-[1.125rem] ${isEventExpanded ? 'top-6' : 'top-1/2 -translate-y-1/2'} w-6 h-6 rounded-full bg-background border-2 border-border flex items-center justify-center ${iconColor}`}>
          <Icon className="w-3 h-3" />
        </div>

        {/* Clickable event card */}
        <div
          onClick={() => toggleEvent(event.id)}
          className={`cursor-pointer bg-card border rounded-lg ${compact ? 'p-3' : 'p-4'} shadow-sm hover:shadow-md transition-all ${
            isStatusEvent
              ? 'border-l-4 border-l-primary border-t-border border-r-border border-b-border bg-primary/5'
              : 'border-border'
          } ${isEventExpanded ? 'ring-2 ring-primary/20' : ''}`}
        >
          {/* Header - always visible */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <h4 className={`font-semibold text-foreground ${compact ? 'text-sm' : ''}`}>
                {title}
              </h4>
              <time className="text-xs text-muted-foreground">
                {format(event.date, compact ? "d MMM, HH:mm" : "EEEE d MMMM yyyy 'à' HH:mm", { locale: language === "fr" ? fr : undefined })}
              </time>
            </div>
            <div className="flex items-center gap-2">
              {isStatusEvent && (
                <Badge variant="secondary" className="text-warning bg-warning/10 border-warning/30 text-xs">
                  {language === "fr" ? "En Cours" : "In Progress"}
                </Badge>
              )}
              {/* Expand indicator */}
              <div className="text-muted-foreground">
                {isEventExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </div>
          </div>

          {/* Expanded content */}
          {isEventExpanded && (
            <div className="mt-3 pt-3 border-t border-border">
              {/* Request number */}
              {event.requestNumber && (
                <p className="text-sm text-muted-foreground mb-2">
                  {t.requestNumber}{" "}
                  <span className="font-mono font-semibold text-foreground">{event.requestNumber}</span>
                </p>
              )}

              {/* Document count badge */}
              {event.documentCount !== undefined && event.documentCount > 0 && (
                <div className="flex items-center gap-1 mb-2">
                  <Badge variant="outline" className="gap-1 text-xs">
                    <Paperclip className="w-3 h-3" />
                    {event.documentCount} {t.documents}
                  </Badge>
                </div>
              )}

              {/* Description */}
              {description && (
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {description}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderGroupedEvents = (group: GroupedEvents) => {
    const groupId = `${group.type}-${format(group.latestEvent.date, 'yyyy-MM-dd')}`;
    const isExpanded = expandedGroups.has(groupId);
    const Icon = eventIcons[group.type];
    const iconColor = eventColors[group.type];

    return (
      <div key={groupId} className="relative pl-16">
        {/* Icon circle on timeline */}
        <div className={`absolute left-[1.125rem] top-6 w-6 h-6 rounded-full bg-background border-2 border-border flex items-center justify-center ${iconColor}`}>
          <Icon className="w-3 h-3" />
        </div>

        {/* Grouped events card */}
        <Collapsible open={isExpanded} onOpenChange={() => toggleGroup(groupId)}>
          <div className="bg-card border border-border rounded-lg shadow-sm">
            <CollapsibleTrigger asChild>
              <button className="w-full p-4 flex items-center justify-between hover:bg-muted/50 transition-colors rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {group.events.slice(0, 3).map((_, i) => (
                      <div key={i} className={`w-6 h-6 rounded-full bg-purple-100 border-2 border-white flex items-center justify-center`}>
                        <Paperclip className="w-3 h-3 text-purple-500" />
                      </div>
                    ))}
                  </div>
                  <div className="text-left">
                    <h4 className="font-semibold text-foreground">
                      {group.events.length} {t.moreDocuments}
                    </h4>
                    <time className="text-xs text-muted-foreground">
                      {format(group.latestEvent.date, "d MMMM yyyy", { locale: language === "fr" ? fr : undefined })}
                    </time>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {isExpanded ? t.hideAll : t.showAll}
                  </span>
                  {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </div>
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-4 space-y-2 border-t border-border pt-3">
                {group.events.map(event => (
                  <div key={event.id} className="flex items-center gap-3 p-2 rounded-md bg-muted/30">
                    <Paperclip className="w-4 h-4 text-purple-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {language === "en" && event.titleEn ? event.titleEn : event.title}
                      </p>
                      <time className="text-xs text-muted-foreground">
                        {format(event.date, "HH:mm", { locale: language === "fr" ? fr : undefined })}
                      </time>
                    </div>
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </div>
        </Collapsible>
      </div>
    );
  };

  if (timelineEvents.length === 0) {
    return (
      <Card>
        <CardContent className="text-center py-12 text-muted-foreground">
          <Clock className="w-16 h-16 mx-auto mb-4 opacity-50" />
          <p className="text-lg">{t.noEvents}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-primary" />
          {t.title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Fil d'ariane - Important events summary */}
        {importantEvents.length > 0 && (
          <div className="mb-6 p-4 bg-muted/30 rounded-lg border border-border">
            <h4 className="text-sm font-semibold mb-3 flex items-center gap-2 text-foreground">
              <Flag className="w-4 h-4 text-primary" />
              {t.importantEvents}
            </h4>
            <div className="flex flex-wrap gap-2">
              {importantEvents.map(event => (
                <button
                  key={event.id}
                  onClick={() => {
                    // Expand the event
                    setExpandedEvents(prev => new Set(prev).add(event.id));
                    // Scroll to it after a brief delay to allow expansion
                    setTimeout(() => {
                      document.getElementById(`event-${event.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }, 100);
                  }}
                  className="flex items-center gap-2 px-3 py-1.5 bg-background rounded-full border border-border hover:border-primary hover:bg-primary/5 transition-colors cursor-pointer"
                >
                  <CheckCircle className="w-3 h-3 text-primary flex-shrink-0" />
                  <span className="text-sm font-medium truncate max-w-[200px]">
                    {language === "en" && event.titleEn ? event.titleEn : event.title}
                  </span>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {format(event.date, "d MMM", { locale: language === "fr" ? fr : undefined })}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-6">
          {eventsByPeriod.map(({ period, items }) => {
            const isOlderPeriod = period === "Plus ancien" || period === "Older" ||
                                  period === "Ce mois-ci" || period === "This month";
            const isExpanded = expandedPeriods.has(period);

            return (
              <div key={period}>
                {/* Period header */}
                <Collapsible open={isExpanded} onOpenChange={() => togglePeriod(period)}>
                  <CollapsibleTrigger asChild>
                    <button className="w-full flex items-center justify-between mb-4 group">
                      <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                        {period}
                        <Badge variant="secondary" className="ml-2 text-xs">
                          {items.length}
                        </Badge>
                      </h3>
                      <div className="flex items-center gap-1 text-muted-foreground group-hover:text-foreground transition-colors">
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </div>
                    </button>
                  </CollapsibleTrigger>

                  <CollapsibleContent>
                    {/* Timeline */}
                    <div className="relative">
                      {/* Timeline vertical line */}
                      <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-border"></div>

                      {/* Timeline events */}
                      <div className="space-y-4">
                        {items.map((item) =>
                          isGroupedEvents(item)
                            ? renderGroupedEvents(item)
                            : renderEventCard(item, isOlderPeriod)
                        )}
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};
