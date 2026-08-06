import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLanguage } from "@/hooks/use-language";
import { 
  User, 
  ArrowLeft, 
  Shield,
  Users,
  FileText,
  Heart,
  ClipboardList,
  MessageSquare,
  Info,
  Mail,
  Settings,
  CheckCircle
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ProfileStatusBanner, RequestStatus, CoverageStatus } from "@/components/profile/ProfileStatusBanner";
import { ProfileSummaryTab } from "@/components/profile/tabs/ProfileSummaryTab";
import { ProfileFamilyTab } from "@/components/profile/tabs/ProfileFamilyTab";
import { ProfileDocumentsTab } from "@/components/profile/tabs/ProfileDocumentsTab";
import { ProfileCoverageTab } from "@/components/profile/tabs/ProfileCoverageTab";
import { ProfileRequestsTab } from "@/components/profile/tabs/ProfileRequestsTab";
import { ProfileMessagingTab } from "@/components/profile/tabs/ProfileMessagingTab";
import { HealthCardDialog } from "@/components/profile/HealthCardDialog";
import { CommunicationPreferencesDialog } from "@/components/profile/CommunicationPreferencesDialog";
import { DevModePanel } from "@/components/profile/DevModePanel";
import { ConsentDialog } from "@/components/ConsentDialog";
import { useContactData } from "@/hooks/use-contact-data";

const CitizenProfile = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("summary");

  // Fetch contact data for consent checking
  const contactId = localStorage.getItem("contactId") || "";
  const { contactData, refetch: refetchContactData } = useContactData(contactId);

  // Mock statuses - would come from backend
  const [requestStatus, setRequestStatus] = useState<RequestStatus>("resolved_authorized");
  const [coverageStatus, setCoverageStatus] = useState<CoverageStatus>("active_eligible_waiting");
  const isHealthCardIssued = coverageStatus === "active_eligible_covered";
  
  // DEV mode - family simulation
  const [simulatedUser, setSimulatedUser] = useState("anisa");
  const familyMembers = [
    { id: "anisa", firstName: "Anisa" },
    { id: "rachid", firstName: "Rachid" },
    { id: "yousra", firstName: "Yousra" },
  ];

  const content = {
    fr: {
      backButton: "Retour au tableau de bord",
      title: "Mon profil citoyen",
      subtitle: "Gérez vos informations personnelles et suivez vos demandes RAMQ.",
      statusBadge: "Compte invité (LOA1)",
      statusBadgeVerified: "Identité confirmée (LOA2)",
      managePreferences: "Gérer mes préférences de communication",
      tabs: {
        summary: "Résumé",
        family: "Familles",
        documents: "Documents",
        coverage: "Couvertures",
        requests: "Demandes",
        messaging: "Messagerie",
      },
    },
    en: {
      backButton: "Back to dashboard",
      title: "My Citizen Profile",
      subtitle: "Manage your personal information and track your RAMQ applications.",
      statusBadge: "Guest Account (LOA1)",
      statusBadgeVerified: "Verified Identity (LOA2)",
      managePreferences: "Manage my communication preferences",
      tabs: {
        summary: "Summary",
        family: "Families",
        documents: "Documents",
        coverage: "Coverage",
        requests: "Requests",
        messaging: "Messaging",
      },
    },
  };

  const t = content[language];

  const loaLevel = localStorage.getItem("ramq_loa_level") || "LOA1";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header
        customTitle={{
          fr: "Régie de l'assurance maladie",
          en: "Quebec Health Insurance Board",
        }}
      />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-[1200px] mx-auto space-y-6">
          {/* Back button */}
          <Button
            variant="ghost"
            onClick={() => navigate("/dashboard")}
            className="mb-2"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t.backButton}
          </Button>

          {/* Profile Header Card - Enhanced with email and preferences */}
          <Card className="border-primary/20 bg-card">
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="w-8 h-8 text-primary" />
                </div>
                <div className="flex-1 space-y-3">
                  <div className="flex items-start justify-between flex-wrap gap-4">
                    <div>
                      <h1 className="text-2xl font-bold text-foreground">
                        Anisa Ben Mansour
                      </h1>
                      {/* Email prominently displayed */}
                      <div className="flex items-center gap-2 text-muted-foreground mt-1">
                        <Mail className="w-4 h-4" />
                        <span>anisa@example.com</span>
                      </div>
                      <p className="text-muted-foreground mt-1">{t.subtitle}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Health Card Button */}
                      <HealthCardDialog isIssued={isHealthCardIssued} />
                      
                      {/* Communication Preferences Button */}
                      <CommunicationPreferencesDialog 
                        trigger={
                          <Button variant="outline" className="gap-2">
                            <Settings className="w-4 h-4" />
                            <span className="hidden sm:inline">{t.managePreferences}</span>
                          </Button>
                        }
                      />
                      
                      <Badge
                        variant={loaLevel === "LOA2" ? "default" : "secondary"}
                        className="gap-1"
                      >
                        <Shield className="w-3 h-3" />
                        {loaLevel === "LOA2" ? t.statusBadgeVerified : t.statusBadge}
                      </Badge>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button className="text-muted-foreground hover:text-foreground">
                              <Info className="w-4 h-4" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            <p className="text-sm">
                              {language === "fr"
                                ? "LOA1 signifie que vous utilisez un compte invité. Confirmez votre identité via le SAG pour accéder à davantage de services."
                                : "LOA1 means you are using a guest account. Verify your identity via SAG to access more services."}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Status Banner - Request & Coverage */}
          <ProfileStatusBanner 
            requestStatus={requestStatus}
            coverageStatus={coverageStatus}
          />
          
          {/* DEV Mode Panel */}
          <DevModePanel
            activeTab={activeTab}
            requestStatus={requestStatus}
            coverageStatus={coverageStatus}
            onRequestStatusChange={setRequestStatus}
            onCoverageStatusChange={setCoverageStatus}
            simulatedUser={simulatedUser}
            onSimulatedUserChange={setSimulatedUser}
            familyMembers={familyMembers}
          />

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="w-full justify-start bg-primary/5 border border-primary/20 p-2 h-auto flex-wrap gap-2 rounded-xl">
              <TabsTrigger 
                value="summary" 
                className="gap-2 px-4 py-3 text-base font-medium rounded-lg border border-transparent data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary data-[state=inactive]:hover:bg-primary/10 data-[state=inactive]:hover:border-primary/30 transition-all"
              >
                <User className="w-5 h-5" />
                <span className="hidden sm:inline">{t.tabs.summary}</span>
              </TabsTrigger>
              <TabsTrigger 
                value="family" 
                className="gap-2 px-4 py-3 text-base font-medium rounded-lg border border-transparent data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary data-[state=inactive]:hover:bg-primary/10 data-[state=inactive]:hover:border-primary/30 transition-all"
              >
                <Users className="w-5 h-5" />
                <span className="hidden sm:inline">{t.tabs.family}</span>
              </TabsTrigger>
              <TabsTrigger 
                value="documents" 
                className="gap-2 px-4 py-3 text-base font-medium rounded-lg border border-transparent data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary data-[state=inactive]:hover:bg-primary/10 data-[state=inactive]:hover:border-primary/30 transition-all"
              >
                <FileText className="w-5 h-5" />
                <span className="hidden sm:inline">{t.tabs.documents}</span>
              </TabsTrigger>
              <TabsTrigger 
                value="coverage" 
                className="gap-2 px-4 py-3 text-base font-medium rounded-lg border border-transparent data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary data-[state=inactive]:hover:bg-primary/10 data-[state=inactive]:hover:border-primary/30 transition-all"
              >
                <Heart className="w-5 h-5" />
                <span className="hidden sm:inline">{t.tabs.coverage}</span>
              </TabsTrigger>
              <TabsTrigger 
                value="requests" 
                className="gap-2 px-4 py-3 text-base font-medium rounded-lg border border-transparent data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary data-[state=inactive]:hover:bg-primary/10 data-[state=inactive]:hover:border-primary/30 transition-all"
              >
                <ClipboardList className="w-5 h-5" />
                <span className="hidden sm:inline">{t.tabs.requests}</span>
              </TabsTrigger>
              <TabsTrigger 
                value="messaging" 
                className="gap-2 px-4 py-3 text-base font-medium rounded-lg border border-transparent data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:border-primary data-[state=inactive]:hover:bg-primary/10 data-[state=inactive]:hover:border-primary/30 transition-all relative"
              >
                <MessageSquare className="w-5 h-5" />
                <span className="hidden sm:inline">{t.tabs.messaging}</span>
                {/* Notification dot */}
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-destructive rounded-full border-2 border-background" />
              </TabsTrigger>
            </TabsList>

            <div className="mt-6">
              <TabsContent value="summary" className="mt-0">
                <ProfileSummaryTab />
              </TabsContent>
              
              <TabsContent value="family" className="mt-0">
                <ProfileFamilyTab simulatedUser={simulatedUser} />
              </TabsContent>
              
              <TabsContent value="documents" className="mt-0">
                <ProfileDocumentsTab />
              </TabsContent>
              
              <TabsContent value="coverage" className="mt-0">
                <ProfileCoverageTab />
              </TabsContent>
              
              <TabsContent value="requests" className="mt-0">
                <ProfileRequestsTab />
              </TabsContent>
              
              <TabsContent value="messaging" className="mt-0">
                <ProfileMessagingTab contactData={contactData} />
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </main>

      <Footer />

      {/* Consent Dialog - Auto-shows if consent is needed for any family */}
      {contactData && (
        <ConsentDialog
          contactData={contactData}
          onConsentSubmitted={refetchContactData}
          language={language}
        />
      )}
    </div>
  );
};

export default CitizenProfile;
