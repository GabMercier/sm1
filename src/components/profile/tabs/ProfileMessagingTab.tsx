import { useState, useMemo, useEffect, useRef } from "react";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/hooks/use-auth";
import { useQueryClient } from "@tanstack/react-query";
import { useMultipleFamilyMembers } from "@/hooks/use-family-members";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { canCreateConversationFor, type FamilyMember as PermissionFamilyMember } from "@/services/familyPermissionService";
import { usePermissions } from "@/hooks/use-permissions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MessageSquare,
  Send,
  Paperclip,
  User,
  Building2,
  CheckCircle,
  Clock,
  AlertCircle,
  Loader2,
  Plus,
  Shield,
  ArrowLeft,
  ChevronRight
} from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import type { NormalizedContactData, PortalComment, Note } from "@/types/contact";
import { createPortalComment } from "@/services/portalCommentService";
import { downloadAnnotation } from "@/services/annotationService";
import { logger } from "@/lib/logger";

// Helper to strip HTML tags from description
function stripHtml(html: string): string {
  const tmp = document.createElement('DIV');
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || '';
}

interface Message {
  id: string;
  sender: "ramq" | "citizen";
  content: string;
  contentEn?: string;
  date: Date;
  hasAttachment?: boolean;
  attachmentFilename?: string;
  annotations?: Note[];
  isNew?: boolean;
}

interface Conversation {
  id: string;
  subject: string;
  subjectEn: string;
  lastMessage: Date;
  unreadCount: number;
  status?: "status_change" | "info_required" | "approved";
  regardingId: string;
}

interface StatusEvent {
  id: string;
  type: "status_change" | "info_required" | "approved";
  message: string;
  messageEn: string;
  date: Date;
}

interface ProfileMessagingTabProps {
  contactData?: NormalizedContactData;
}

export const ProfileMessagingTab = ({ contactData }: ProfileMessagingTabProps) => {
  const { language } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isHidden, canView } = usePermissions();
  const isMobile = useIsMobile();
  const [selectedConversation, setSelectedConversation] = useState<string>("");
  const [replyText, setReplyText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [newMessageText, setNewMessageText] = useState("");
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [showNewConversation, setShowNewConversation] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [replyAttachedFile, setReplyAttachedFile] = useState<File | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  // Mobile: track whether we're viewing the message detail (vs conversation list)
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  // Get ALL unique family IDs and fetch family members from all families
  const uniqueFamilyIds = useMemo(() => {
    if (!contactData?.familyMembers) return [];
    const ids = new Set<string>();
    contactData.familyMembers.forEach(m => {
      if (m.vos_famille) ids.add(m.vos_famille);
    });
    return Array.from(ids);
  }, [contactData?.familyMembers]);

  const { familyMembers } = useMultipleFamilyMembers(uniqueFamilyIds, uniqueFamilyIds.length > 0);

  // Get current user info for permission checking
  const currentUserId = contactData?.contactId || "";
  const currentUserIsRep = contactData?.isRepresentant || false;

  // Build list of selectable members (self + permitted family members)
  // Members with incidents can start new conversations, members without incidents
  // can only view existing conversations linked to their contact
  const availableMembers = useMemo(() => {
    const members: Array<{ contactId: string; name: string; incidentId?: string; regardingId: string; isCurrentUser: boolean }> = [];
    const seenContactIds = new Set<string>();

    // Add self - use incidentId if available, otherwise contactId
    if (currentUserId) {
      seenContactIds.add(currentUserId);
      const hasIncident = contactData?.incidents && contactData.incidents.length > 0;
      members.push({
        contactId: currentUserId,
        name: contactData?.firstname && contactData?.lastname
          ? `${contactData.firstname} ${contactData.lastname}`
          : language === 'fr' ? 'Vous' : 'You',
        incidentId: hasIncident ? contactData.incidents[0].incidentid : undefined,
        regardingId: hasIncident ? contactData.incidents[0].incidentid : currentUserId,
        isCurrentUser: true,
      });
    }

    // Add family members if user has permission (even without incidents)
    if (familyMembers && familyMembers.length > 0) {
      familyMembers.forEach(member => {
        if (!member.contactId || seenContactIds.has(member.contactId)) return;
        // Skip members hidden by backend permissions
        if (isHidden(member.memberId)) return;
        // Skip members the user can't view
        if (!canView(member.memberId)) return;

        // Check if current user has permission to create conversations for this member
        const permissionMember: PermissionFamilyMember = {
          contactid: member.contactId,
          firstname: member.contact.fullName?.split(' ')[0],
          lastname: member.contact.fullName?.split(' ').slice(1).join(' '),
          birthdate: member.contact.birthdate,
          vos_age: member.contact.birthdate ?
            Math.floor((new Date().getTime() - new Date(member.contact.birthdate).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) :
            undefined,
          vos_consentement: contactData?.familyMembers?.find(fm => fm.vos_contact === member.contactId)?.vos_consentement,
          vos_representantfamilial: member.isRepresentative,
          vos_famille: member.familyId,
        };

        const canCreate = canCreateConversationFor({
          currentUserId,
          currentUserIsRep,
          currentUserFamilyIds: uniqueFamilyIds,
          targetMember: permissionMember,
        });

        if (!canCreate) return;

        // Include all permitted members - use incidentId if available, otherwise contactId
        const incidents = Array.isArray(member.incidents) ? member.incidents : [];
        const hasIncident = incidents.length > 0;
        seenContactIds.add(member.contactId);
        members.push({
          contactId: member.contactId,
          name: member.contact.fullName || member.contactId.substring(0, 8),
          incidentId: hasIncident ? incidents[0].incidentid : undefined,
          regardingId: hasIncident ? incidents[0].incidentid : member.contactId,
          isCurrentUser: false,
        });
      });
    }

    return members;
  }, [contactData?.incidents, contactData?.familyMembers, contactData?.firstname, contactData?.lastname, familyMembers, language, currentUserId, currentUserIsRep, isHidden, canView, uniqueFamilyIds]);

  // Auto-select member when there's only one available
  useEffect(() => {
    if (availableMembers.length === 1 && !selectedMemberId) {
      setSelectedMemberId(availableMembers[0].contactId);
    }
  }, [availableMembers, selectedMemberId]);

  // Get details for the selected member (used for new conversations)
  const selectedMemberDetails = useMemo(() => {
    return availableMembers.find(m => m.contactId === selectedMemberId);
  }, [availableMembers, selectedMemberId]);

  // Group portal comments by incident (regardingobjectid)
  const conversations: Conversation[] = useMemo(() => {
    if (!contactData?.portalComments || contactData.portalComments.length === 0) {
      return [];
    }

    // Group comments by incident
    const grouped = new Map<string, PortalComment[]>();
    contactData.portalComments.forEach((comment) => {
      const incidentId = comment.regardingobjectid || 'general';
      if (!grouped.has(incidentId)) {
        grouped.set(incidentId, []);
      }
      grouped.get(incidentId)!.push(comment);
    });

    // Create conversation objects
    return Array.from(grouped.entries()).map(([incidentId, comments]) => {
      // Sort comments by date to get the latest
      const sortedComments = [...comments].sort((a, b) =>
        new Date(b.createdon).getTime() - new Date(a.createdon).getTime()
      );

      const latestComment = sortedComments[0];

      // Find the incident in the contact data to get its title
      const incident = contactData.incidents?.find(inc => inc.incidentid === incidentId);
      // Use title directly (it already contains the ticket number) or fallback to ticket number
      const subject = incident?.title || incident?.ticketnumber || latestComment.regardingobjectidname || 'Messagerie';

      return {
        id: incidentId,
        subject,
        subjectEn: subject, // Could be translated if needed
        lastMessage: new Date(latestComment.createdon),
        unreadCount: 0, // Could track this with localStorage
        regardingId: incidentId,
      };
    });
  }, [contactData?.portalComments, contactData?.incidents]);

  // Convert portal comments to messages format
  const messages: Record<string, Message[]> = useMemo(() => {
    if (!contactData?.portalComments) {
      return {};
    }

    const grouped = new Map<string, Message[]>();
    contactData.portalComments.forEach((comment) => {
      const incidentId = comment.regardingobjectid || 'general';
      if (!grouped.has(incidentId)) {
        grouped.set(incidentId, []);
      }

      // Determine sender based on direction
      // adx_direction: 1 = Incoming (from customer/citizen), 2 = Outgoing (from agent/RAMQ)
      const sender = comment.adx_direction === 1 ? "citizen" : "ramq";

      grouped.get(incidentId)!.push({
        id: comment.adx_portalcommentid,
        sender,
        content: stripHtml(comment.adx_description || comment.adx_name || ''),
        date: new Date(comment.adx_date || comment.createdon),
        hasAttachment: comment.adx_hasattachment || !!comment.adx_attachmentfilename || (comment.annotations && comment.annotations.length > 0),
        attachmentFilename: comment.adx_attachmentfilename,
        annotations: comment.annotations,
      });
    });

    // Sort messages within each conversation by date
    grouped.forEach((msgs) => {
      msgs.sort((a, b) => a.date.getTime() - b.date.getTime());
    });

    return Object.fromEntries(grouped);
  }, [contactData?.portalComments]);

  // Auto-select first conversation
  useEffect(() => {
    if (conversations.length > 0 && !selectedConversation) {
      setSelectedConversation(conversations[0].id);
    }
  }, [conversations, selectedConversation]);

  // Status events would come from incident status changes
  const statusEvents: StatusEvent[] = [];

  const content = {
    fr: {
      title: "Messagerie",
      conversations: "Conversations",
      noConversations: "Aucune conversation",
      noMessages: "Aucun message pour le moment",
      newBadge: "Nouveau",
      replyPlaceholder: "Écrire votre réponse...",
      send: "Envoyer",
      attach: "Joindre un fichier",
      from: "De",
      ramq: "RAMQ",
      you: "Vous",
      statusTimeline: "Historique des statuts",
      statusTypes: {
        status_change: "Changement de statut",
        info_required: "Information requise",
        approved: "Approuvé",
      },
      // New message initiation
      startConversation: "Démarrer une conversation",
      addNote: "Ajouter une note",
      addNoteDesc: "Créez une note qui sera envoyée à un agent RAMQ.",
      newMessagePlaceholder: "Écrivez votre message...",
      comingSoon: "Bientôt disponible",
      selectMember: "Sélectionner un membre",
      selectMemberPlaceholder: "Choisissez un membre...",
      noMembersAvailable: "Aucun membre avec un dossier actif",
      currentUserLabel: "(Vous)",
      newConversation: "Nouvelle conversation",
      attachmentSelected: "Fichier sélectionné",
      removeAttachment: "Retirer",
      maxFileSize: "Taille maximale: 10 MB",
      backToConversations: "Retour",
    },
    en: {
      title: "Messaging",
      conversations: "Conversations",
      noConversations: "No conversations",
      noMessages: "No messages yet",
      newBadge: "New",
      replyPlaceholder: "Write your reply...",
      send: "Send",
      attach: "Attach file",
      from: "From",
      ramq: "RAMQ",
      you: "You",
      statusTimeline: "Status History",
      statusTypes: {
        status_change: "Status Change",
        info_required: "Information Required",
        approved: "Approved",
      },
      // New message initiation
      startConversation: "Start a Conversation",
      addNote: "Add a Note",
      addNoteDesc: "Create a note that will be sent to a RAMQ agent.",
      newMessagePlaceholder: "Write your message...",
      comingSoon: "Coming Soon",
      selectMember: "Select a member",
      selectMemberPlaceholder: "Choose a member...",
      noMembersAvailable: "No members with an active case",
      currentUserLabel: "(You)",
      newConversation: "New Conversation",
      attachmentSelected: "File attached",
      removeAttachment: "Remove",
      maxFileSize: "Max size: 10 MB",
      backToConversations: "Back",
    },
  };

  const t = content[language];

  // File handling
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, isReply: boolean = false) => {
    const file = e.target.files?.[0];
    if (file) {
      // Check file size (10 MB max)
      const maxSize = 10 * 1024 * 1024; // 10 MB
      if (file.size > maxSize) {
        toast({
          title: language === 'fr' ? 'Erreur' : 'Error',
          description: language === 'fr'
            ? 'Le fichier est trop volumineux. Taille maximale: 10 MB'
            : 'File is too large. Maximum size: 10 MB',
          variant: 'destructive',
        });
        return;
      }

      if (isReply) {
        setReplyAttachedFile(file);
      } else {
        setAttachedFile(file);
      }
    }
  };

  const removeFile = (isReply: boolean = false) => {
    if (isReply) {
      setReplyAttachedFile(null);
    } else {
      setAttachedFile(null);
    }
  };

  const getStatusIcon = (type: StatusEvent["type"]) => {
    switch (type) {
      case "approved":
        return <CheckCircle className="w-4 h-4 text-success" />;
      case "info_required":
        return <AlertCircle className="w-4 h-4 text-warning" />;
      default:
        return <Clock className="w-4 h-4 text-primary" />;
    }
  };

  const currentMessages = messages[selectedConversation] || [];
  const currentConversation = conversations.find(c => c.id === selectedConversation);

  // Auto-scroll to bottom when messages change or conversation is selected
  useEffect(() => {
    // ScrollArea uses a viewport element inside - find it and scroll
    const viewport = scrollAreaRef.current?.querySelector('[data-radix-scroll-area-viewport]');
    if (viewport) {
      // Use setTimeout to ensure DOM has updated
      setTimeout(() => {
        viewport.scrollTop = viewport.scrollHeight;
      }, 100);
    }
  }, [selectedConversation, currentMessages.length]);

  const handleSend = async () => {
    if (!replyText.trim() || !user?.contactId || !selectedConversation || isSending) {
      return;
    }

    setIsSending(true);

    try {
      // Find the target contact for this conversation (the incident's customer)
      const incident = contactData?.incidents?.find(inc => inc.incidentid === selectedConversation);
      const targetContactId = incident?.customerid || user.contactId;

      // Call the portal comment service with separate IDs
      const result = await createPortalComment(
        user.contactId,
        targetContactId,
        selectedConversation, // This is the incident/demande ID
        replyText,
        replyAttachedFile
      );

      // Check if the portal comment was created successfully
      // Check for success: either explicit success indicators OR no error returned
      // Flow may return {idodata: null} on success without returning the OData URL
      const isSuccess = result.idodata || result.IDOData || result.success || !result.error;

      if (isSuccess) {
        // Show success message
        toast({
          title: language === 'fr' ? 'Message envoyé' : 'Message sent',
          description: language === 'fr'
            ? 'Votre message a été envoyé avec succès.'
            : 'Your message has been sent successfully.',
        });

        // Clear the reply text and attachment
        setReplyText("");
        setReplyAttachedFile(null);

        // Refetch contact data to get the new portal comment
        await queryClient.invalidateQueries({ queryKey: ['contactData', user.contactId] });
      } else {
        throw new Error(result.error || 'Failed to send message');
      }
    } catch (error) {
      logger.error('Error sending message:', error);
      toast({
        title: language === 'fr' ? 'Erreur' : 'Error',
        description: language === 'fr'
          ? 'Une erreur est survenue lors de l\'envoi du message.'
          : 'An error occurred while sending the message.',
        variant: 'destructive',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSendNewMessage = async () => {
    if (!newMessageText.trim() || !user?.contactId || !selectedMemberDetails || isSending) {
      return;
    }

    setIsSending(true);

    try {
      // Create a portal comment linked to the selected member
      // Pass targetContactId and incidentId separately - flow will use incidentId if available
      const result = await createPortalComment(
        user.contactId,
        selectedMemberDetails.contactId,
        selectedMemberDetails.incidentId, // undefined if no incident
        newMessageText,
        attachedFile
      );

      // Check for success: either explicit success indicators OR no error returned
      // Flow may return {idodata: null} on success without returning the OData URL
      const isSuccess = result.idodata || result.IDOData || result.success || !result.error;

      if (isSuccess) {
        toast({
          title: language === 'fr' ? 'Message envoyé' : 'Message sent',
          description: language === 'fr'
            ? 'Votre message a été envoyé avec succès.'
            : 'Your message has been sent successfully.',
        });

        // Clear the message text, selected member, and attachment
        setNewMessageText("");
        setSelectedMemberId("");
        setAttachedFile(null);
        setShowNewConversation(false);

        // Refetch contact data to get the new portal comment
        await queryClient.invalidateQueries({ queryKey: ['contactData', user.contactId] });
      } else {
        throw new Error(result.error || 'Failed to send message');
      }
    } catch (error) {
      logger.error('Error sending new message:', error);
      toast({
        title: language === 'fr' ? 'Erreur' : 'Error',
        description: language === 'fr'
          ? 'Une erreur est survenue lors de l\'envoi du message.'
          : 'An error occurred while sending the message.',
        variant: 'destructive',
      });
    } finally {
      setIsSending(false);
    }
  };

  // Show message initiation interface if no conversations OR if showNewConversation is true
  if (conversations.length === 0 || showNewConversation) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="text-center">
              <MessageSquare className="w-12 h-12 mx-auto mb-4 text-primary" />
              <h3 className="text-xl font-semibold mb-2">{t.startConversation}</h3>
              {/* Show back button if conversations exist */}
              {conversations.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowNewConversation(false)}
                  className="mt-4"
                >
                  ← {language === 'fr' ? 'Retour aux conversations' : 'Back to conversations'}
                </Button>
              )}
            </div>

            <div className="space-y-4 mt-6">
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">{t.addNoteDesc}</p>

                  {/* Member Selector */}
                  <div className="space-y-2">
                    <Label htmlFor="member-select" className="text-sm font-medium flex items-center gap-2">
                      <User className="w-4 h-4" />
                      {t.selectMember}
                    </Label>
                    {availableMembers.length === 0 ? (
                      <Alert>
                        <AlertCircle className="w-4 h-4" />
                        <AlertDescription>{t.noMembersAvailable}</AlertDescription>
                      </Alert>
                    ) : (
                      <Select value={selectedMemberId} onValueChange={setSelectedMemberId}>
                        <SelectTrigger id="member-select">
                          <SelectValue placeholder={t.selectMemberPlaceholder} />
                        </SelectTrigger>
                        <SelectContent>
                          {availableMembers.map((member) => (
                            <SelectItem key={member.contactId} value={member.contactId}>
                              {member.name} {member.isCurrentUser && t.currentUserLabel}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  {/* Representative Acting On Behalf Alert */}
                  {selectedMemberDetails && !selectedMemberDetails.isCurrentUser && contactData?.isRepresentant && (
                    <Alert className="border-primary bg-primary/10">
                      <Shield className="h-4 w-4 text-primary" />
                      <AlertDescription className="text-foreground font-medium">
                        {language === 'fr'
                          ? `Vous agissez en tant que représentant familial sur le compte de ${selectedMemberDetails.name}`
                          : `You are acting as a family representative on behalf of ${selectedMemberDetails.name}`
                        }
                      </AlertDescription>
                    </Alert>
                  )}

                  <Textarea
                    value={newMessageText}
                    onChange={(e) => setNewMessageText(e.target.value)}
                    placeholder={t.newMessagePlaceholder}
                    className="min-h-[150px] resize-none"
                    disabled={!selectedMemberId}
                  />

                  {/* File attachment preview */}
                  {attachedFile && (
                    <div className="flex items-center gap-2 p-2 bg-muted rounded-md">
                      <Paperclip className="w-4 h-4" />
                      <span className="text-sm flex-1">{attachedFile.name}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeFile(false)}
                        className="h-6 px-2"
                      >
                        {t.removeAttachment}
                      </Button>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        id="new-message-file"
                        className="hidden"
                        onChange={(e) => handleFileSelect(e, false)}
                        disabled={!selectedMemberId}
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!selectedMemberId}
                        onClick={() => document.getElementById('new-message-file')?.click()}
                      >
                        <Paperclip className="w-4 h-4 mr-1" />
                        {t.attach}
                      </Button>
                      <span className="text-xs text-muted-foreground">{t.maxFileSize}</span>
                    </div>
                    <Button
                      onClick={handleSendNewMessage}
                      disabled={!newMessageText.trim() || !selectedMemberDetails || isSending}
                    >
                      {isSending ? (
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4 mr-1" />
                      )}
                      {t.send}
                    </Button>
                  </div>
                </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Handle mobile conversation selection - switch to detail view
  const handleConversationSelect = (convId: string) => {
    setSelectedConversation(convId);
    if (isMobile) {
      setMobileShowDetail(true);
    }
  };

  // Handle mobile back button - return to conversation list
  const handleMobileBack = () => {
    setMobileShowDetail(false);
  };

  // Mobile: Show either list or detail view
  // Desktop: Show both side by side
  const showConversationList = !isMobile || !mobileShowDetail;
  const showMessageView = !isMobile || mobileShowDetail;

  return (
    <div className={cn(
      "gap-4 md:gap-6",
      isMobile
        ? "flex flex-col min-h-[500px]"
        : "grid grid-cols-1 lg:grid-cols-4 h-[700px]"
    )}>
      {/* Conversations List */}
      {showConversationList && (
        <Card className={cn(
          isMobile ? "flex-1" : "lg:col-span-1"
        )}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                {t.conversations}
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowNewConversation(true)}
                title={t.newConversation}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            <ScrollArea className={isMobile ? "h-[calc(100vh-320px)] min-h-[300px]" : "h-[600px]"}>
              <div className="space-y-2">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => handleConversationSelect(conv.id)}
                    className={cn(
                      "w-full text-left p-3 rounded-lg transition-colors",
                      selectedConversation === conv.id
                        ? "bg-primary/10 border border-primary/30"
                        : "hover:bg-muted border border-transparent"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm break-words line-clamp-2">
                          {language === "en" ? conv.subjectEn : conv.subject}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {format(conv.lastMessage, "d MMM", { locale: language === "fr" ? fr : undefined })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {conv.unreadCount > 0 && (
                          <Badge className="bg-primary text-primary-foreground">
                            {conv.unreadCount}
                          </Badge>
                        )}
                        {isMobile && (
                          <ChevronRight className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Message View */}
      {showMessageView && (
        <Card className={cn(
          "flex flex-col overflow-hidden",
          isMobile ? "flex-1 h-[calc(100vh-180px)]" : "lg:col-span-3"
        )}>
          <CardContent className={cn(
            "flex-1 flex flex-col overflow-hidden",
            isMobile ? "p-3" : "p-4"
          )}>
            {/* Mobile: Back button + conversation title */}
            {isMobile && (
              <div className="flex items-center gap-3 mb-3 pb-3 border-b border-border">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleMobileBack}
                  className="h-9 px-2"
                >
                  <ArrowLeft className="w-4 h-4 mr-1" />
                  {t.backToConversations}
                </Button>
                {currentConversation && (
                  <p className="font-medium text-sm truncate flex-1">
                    {language === "en" ? currentConversation.subjectEn : currentConversation.subject}
                  </p>
                )}
              </div>
            )}

            {/* Status Timeline - hidden on mobile to save space */}
            {!isMobile && statusEvents.length > 0 && (
              <div className="mb-4 p-3 bg-muted/50 rounded-lg">
                <p className="text-sm font-medium mb-2">{t.statusTimeline}</p>
                <div className="flex items-center gap-4 overflow-x-auto pb-2">
                  {statusEvents.map((event, index) => (
                    <div key={event.id} className="flex items-center gap-2 flex-shrink-0">
                      {getStatusIcon(event.type)}
                      <div className="text-xs">
                        <p className="font-medium">
                          {language === "en" ? event.messageEn : event.message}
                        </p>
                        <p className="text-muted-foreground">
                          {format(event.date, "d MMM", { locale: language === "fr" ? fr : undefined })}
                        </p>
                      </div>
                      {index < statusEvents.length - 1 && (
                        <div className="w-8 h-0.5 bg-border" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            <ScrollArea
              className={isMobile ? "flex-1 min-h-0 pr-2" : "h-[400px] pr-4"}
              ref={scrollAreaRef}
            >
            <div className="space-y-4">
              {currentMessages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex gap-3",
                    message.sender === "citizen" && "flex-row-reverse"
                  )}
                >
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0",
                    message.sender === "ramq" ? "bg-primary/10" : "bg-muted"
                  )}>
                    {message.sender === "ramq" ? (
                      <Building2 className="w-5 h-5 text-primary" />
                    ) : (
                      <User className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>
                  <div className={cn(
                    "flex-1 max-w-[80%]",
                    message.sender === "citizen" && "text-right"
                  )}>
                    <div className="flex items-center gap-2 mb-1">
                      {message.sender === "citizen" && <span className="flex-1" />}
                      <span className="text-xs font-medium">
                        {message.sender === "ramq" ? t.ramq : t.you}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {format(message.date, "d MMM, HH:mm", { locale: language === "fr" ? fr : undefined })}
                      </span>
                      {message.isNew && (
                        <Badge className="text-xs">{t.newBadge}</Badge>
                      )}
                    </div>
                    <div className={cn(
                      "p-3 rounded-lg whitespace-pre-wrap text-sm",
                      message.sender === "ramq"
                        ? "bg-muted text-left"
                        : "bg-primary text-primary-foreground ml-auto"
                    )}>
                      {language === "en" && message.contentEn ? message.contentEn : message.content}
                    </div>
                    {message.annotations && message.annotations.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {message.annotations.map((annotation) => (
                          <button
                            key={annotation.annotationid}
                            onClick={async () => {
                              try {
                                await downloadAnnotation(annotation);
                                toast({
                                  title: language === 'fr' ? 'Téléchargement démarré' : 'Download started',
                                  description: annotation.filename,
                                });
                              } catch (error) {
                                toast({
                                  title: language === 'fr' ? 'Erreur' : 'Error',
                                  description: language === 'fr'
                                    ? 'Échec du téléchargement du fichier'
                                    : 'Failed to download file',
                                  variant: 'destructive',
                                });
                              }
                            }}
                            className="flex items-center gap-2 text-xs px-2 py-1.5 rounded hover:bg-background/50 transition-colors border border-border"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span className="font-medium">{annotation.filename}</span>
                            {annotation.filesize && (
                              <span className="text-muted-foreground">
                                ({Math.round(annotation.filesize / 1024)} KB)
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                    {message.hasAttachment && !message.annotations && (
                      <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                        <Paperclip className="w-3 h-3" />
                        {message.attachmentFilename || (language === "fr" ? "Pièce jointe" : "Attachment")}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>

          {/* Reply Input */}
          <div className={cn(
            "border-t border-border flex-shrink-0",
            isMobile ? "mt-3 pt-3" : "mt-4 pt-4"
          )}>
            <Textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={t.replyPlaceholder}
              className={cn(
                "resize-none",
                isMobile ? "min-h-[60px]" : "min-h-[80px]"
              )}
            />

            {/* File attachment preview for reply */}
            {replyAttachedFile && (
              <div className="flex items-center gap-2 p-2 bg-muted rounded-md mt-2">
                <Paperclip className="w-4 h-4 flex-shrink-0" />
                <span className="text-sm flex-1 truncate">{replyAttachedFile.name}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeFile(true)}
                  className="h-6 px-2 flex-shrink-0"
                >
                  {t.removeAttachment}
                </Button>
              </div>
            )}

            <div className={cn(
              "flex items-center mt-2",
              isMobile ? "flex-col gap-2" : "justify-between"
            )}>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  id="reply-file"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e, true)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => document.getElementById('reply-file')?.click()}
                >
                  <Paperclip className="w-4 h-4 mr-1" />
                  {t.attach}
                </Button>
                <span className="text-xs text-muted-foreground hidden sm:inline">{t.maxFileSize}</span>
              </div>
              <Button
                onClick={handleSend}
                disabled={!replyText.trim() || isSending}
                className={isMobile ? "w-full h-10" : ""}
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <Send className="w-4 h-4 mr-1" />
                )}
                {t.send}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
};
