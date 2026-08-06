import { useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { 
  Settings, 
  Mail, 
  Phone, 
  MessageSquare, 
  Bell, 
  Globe,
  Shield,
  CheckCircle
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CommunicationPreferencesDialogProps {
  trigger?: React.ReactNode;
}

export const CommunicationPreferencesDialog = ({ trigger }: CommunicationPreferencesDialogProps) => {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  
  // Communication preferences state
  const [preferences, setPreferences] = useState({
    // Contact method preference
    preferredContactMethod: "email",
    preferredLanguage: language,
    
    // Email preferences
    emailEnabled: true,
    emailTransactional: true, // Status updates, confirmations
    emailReminders: true, // Document reminders, deadlines
    emailNewsletter: false, // RAMQ news and updates
    emailMarketing: false, // Promotional content
    
    // SMS preferences
    smsEnabled: true,
    smsTransactional: true,
    smsReminders: true,
    smsUrgent: true, // Urgent notifications only
    
    // Phone preferences
    phoneEnabled: false,
    phoneUrgentOnly: true,
    
    // Push notifications (portal)
    pushEnabled: true,
    pushStatusUpdates: true,
    pushMessages: true,
    pushDocumentReminders: true,
  });

  const content = {
    fr: {
      title: "Préférences de communication",
      description: "Gérez comment et quand la RAMQ peut vous contacter.",
      
      // Sections
      contactMethod: "Méthode de contact préférée",
      contactMethodDesc: "Comment préférez-vous être contacté pour les communications importantes?",
      
      languageSection: "Langue de communication",
      languageDesc: "Dans quelle langue souhaitez-vous recevoir vos communications?",
      
      emailSection: "Communications par courriel",
      emailDesc: "Gérez les types de courriels que vous souhaitez recevoir.",
      
      smsSection: "Communications par SMS",
      smsDesc: "Gérez les notifications par message texte.",
      
      phoneSection: "Communications téléphoniques",
      phoneDesc: "Gérez les appels téléphoniques de la RAMQ.",
      
      pushSection: "Notifications du portail",
      pushDesc: "Gérez les notifications dans votre espace citoyen.",
      
      // Options
      email: "Courriel",
      sms: "SMS / Message texte",
      phone: "Téléphone",
      portal: "Portail citoyen",
      
      french: "Français",
      english: "Anglais",
      
      // Email options
      transactional: "Mises à jour de statut et confirmations",
      transactionalDesc: "Notifications importantes concernant vos demandes",
      reminders: "Rappels et échéances",
      remindersDesc: "Rappels pour documents manquants ou actions requises",
      newsletter: "Infolettre RAMQ",
      newsletterDesc: "Nouvelles et mises à jour de la RAMQ",
      marketing: "Communications promotionnelles",
      marketingDesc: "Informations sur les nouveaux services",
      
      // SMS options
      smsTransactional: "Confirmations importantes",
      smsReminders: "Rappels de rendez-vous et échéances",
      smsUrgent: "Notifications urgentes uniquement",
      
      // Phone options
      phoneEnabled: "Autoriser les appels téléphoniques",
      phoneUrgentOnly: "Appels urgents uniquement",
      phoneUrgentDesc: "Nous vous appellerons uniquement pour des situations urgentes",
      
      // Push options
      pushStatusUpdates: "Mises à jour de statut",
      pushMessages: "Nouveaux messages",
      pushDocumentReminders: "Rappels de documents",
      
      // Actions
      save: "Enregistrer mes préférences",
      cancel: "Annuler",
      
      // Consent
      consentTitle: "Consentement aux communications",
      consentText: "En enregistrant ces préférences, vous consentez à recevoir les communications sélectionnées de la RAMQ. Vous pouvez modifier vos préférences à tout moment.",
      
      // Toast
      successTitle: "Préférences enregistrées",
      successDesc: "Vos préférences de communication ont été mises à jour.",
    },
    en: {
      title: "Communication Preferences",
      description: "Manage how and when RAMQ can contact you.",
      
      // Sections
      contactMethod: "Preferred Contact Method",
      contactMethodDesc: "How would you prefer to be contacted for important communications?",
      
      languageSection: "Communication Language",
      languageDesc: "In which language would you like to receive your communications?",
      
      emailSection: "Email Communications",
      emailDesc: "Manage the types of emails you wish to receive.",
      
      smsSection: "SMS Communications",
      smsDesc: "Manage text message notifications.",
      
      phoneSection: "Phone Communications",
      phoneDesc: "Manage phone calls from RAMQ.",
      
      pushSection: "Portal Notifications",
      pushDesc: "Manage notifications in your citizen portal.",
      
      // Options
      email: "Email",
      sms: "SMS / Text Message",
      phone: "Phone",
      portal: "Citizen Portal",
      
      french: "French",
      english: "English",
      
      // Email options
      transactional: "Status updates and confirmations",
      transactionalDesc: "Important notifications about your applications",
      reminders: "Reminders and deadlines",
      remindersDesc: "Reminders for missing documents or required actions",
      newsletter: "RAMQ Newsletter",
      newsletterDesc: "News and updates from RAMQ",
      marketing: "Promotional communications",
      marketingDesc: "Information about new services",
      
      // SMS options
      smsTransactional: "Important confirmations",
      smsReminders: "Appointment and deadline reminders",
      smsUrgent: "Urgent notifications only",
      
      // Phone options
      phoneEnabled: "Allow phone calls",
      phoneUrgentOnly: "Urgent calls only",
      phoneUrgentDesc: "We will only call you for urgent situations",
      
      // Push options
      pushStatusUpdates: "Status updates",
      pushMessages: "New messages",
      pushDocumentReminders: "Document reminders",
      
      // Actions
      save: "Save My Preferences",
      cancel: "Cancel",
      
      // Consent
      consentTitle: "Communication Consent",
      consentText: "By saving these preferences, you consent to receive the selected communications from RAMQ. You can modify your preferences at any time.",
      
      // Toast
      successTitle: "Preferences Saved",
      successDesc: "Your communication preferences have been updated.",
    },
  };

  const t = content[language];

  const handleSave = () => {
    // Here you would save to backend
    toast({
      title: t.successTitle,
      description: t.successDesc,
    });
    setOpen(false);
  };

  const updatePreference = (key: keyof typeof preferences, value: any) => {
    setPreferences(prev => ({ ...prev, [key]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" className="gap-2">
            <Settings className="w-4 h-4" />
            {t.title}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-primary" />
            {t.title}
          </DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Preferred Contact Method */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-primary" />
              <Label className="text-base font-semibold">{t.contactMethod}</Label>
            </div>
            <p className="text-sm text-muted-foreground">{t.contactMethodDesc}</p>
            <RadioGroup
              value={preferences.preferredContactMethod}
              onValueChange={(value) => updatePreference("preferredContactMethod", value)}
              className="grid grid-cols-2 gap-2"
            >
              <div className="flex items-center space-x-2 border border-border rounded-lg p-3 hover:bg-muted/50 cursor-pointer">
                <RadioGroupItem value="email" id="contact-email" />
                <Label htmlFor="contact-email" className="cursor-pointer flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  {t.email}
                </Label>
              </div>
              <div className="flex items-center space-x-2 border border-border rounded-lg p-3 hover:bg-muted/50 cursor-pointer">
                <RadioGroupItem value="sms" id="contact-sms" />
                <Label htmlFor="contact-sms" className="cursor-pointer flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  {t.sms}
                </Label>
              </div>
              <div className="flex items-center space-x-2 border border-border rounded-lg p-3 hover:bg-muted/50 cursor-pointer">
                <RadioGroupItem value="phone" id="contact-phone" />
                <Label htmlFor="contact-phone" className="cursor-pointer flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  {t.phone}
                </Label>
              </div>
              <div className="flex items-center space-x-2 border border-border rounded-lg p-3 hover:bg-muted/50 cursor-pointer">
                <RadioGroupItem value="portal" id="contact-portal" />
                <Label htmlFor="contact-portal" className="cursor-pointer flex items-center gap-2">
                  <Bell className="w-4 h-4" />
                  {t.portal}
                </Label>
              </div>
            </RadioGroup>
          </div>

          <Separator />

          {/* Language Preference */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary" />
              <Label className="text-base font-semibold">{t.languageSection}</Label>
            </div>
            <p className="text-sm text-muted-foreground">{t.languageDesc}</p>
            <RadioGroup
              value={preferences.preferredLanguage}
              onValueChange={(value) => updatePreference("preferredLanguage", value)}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="fr" id="lang-fr" />
                <Label htmlFor="lang-fr" className="cursor-pointer">{t.french}</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="en" id="lang-en" />
                <Label htmlFor="lang-en" className="cursor-pointer">{t.english}</Label>
              </div>
            </RadioGroup>
          </div>

          <Separator />

          {/* Email Preferences */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" />
                <Label className="text-base font-semibold">{t.emailSection}</Label>
              </div>
              <Switch
                checked={preferences.emailEnabled}
                onCheckedChange={(checked) => updatePreference("emailEnabled", checked)}
              />
            </div>
            <p className="text-sm text-muted-foreground">{t.emailDesc}</p>
            
            {preferences.emailEnabled && (
              <div className="space-y-3 pl-6 border-l-2 border-primary/20">
                <div className="flex items-start space-x-3">
                  <Checkbox 
                    id="email-transactional" 
                    checked={preferences.emailTransactional}
                    onCheckedChange={(checked) => updatePreference("emailTransactional", checked)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="email-transactional" className="cursor-pointer font-medium">
                      {t.transactional}
                    </Label>
                    <p className="text-xs text-muted-foreground">{t.transactionalDesc}</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <Checkbox 
                    id="email-reminders" 
                    checked={preferences.emailReminders}
                    onCheckedChange={(checked) => updatePreference("emailReminders", checked)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="email-reminders" className="cursor-pointer font-medium">
                      {t.reminders}
                    </Label>
                    <p className="text-xs text-muted-foreground">{t.remindersDesc}</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <Checkbox 
                    id="email-newsletter" 
                    checked={preferences.emailNewsletter}
                    onCheckedChange={(checked) => updatePreference("emailNewsletter", checked)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="email-newsletter" className="cursor-pointer font-medium">
                      {t.newsletter}
                    </Label>
                    <p className="text-xs text-muted-foreground">{t.newsletterDesc}</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <Checkbox 
                    id="email-marketing" 
                    checked={preferences.emailMarketing}
                    onCheckedChange={(checked) => updatePreference("emailMarketing", checked)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="email-marketing" className="cursor-pointer font-medium">
                      {t.marketing}
                    </Label>
                    <p className="text-xs text-muted-foreground">{t.marketingDesc}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <Separator />

          {/* SMS Preferences */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-primary" />
                <Label className="text-base font-semibold">{t.smsSection}</Label>
              </div>
              <Switch
                checked={preferences.smsEnabled}
                onCheckedChange={(checked) => updatePreference("smsEnabled", checked)}
              />
            </div>
            <p className="text-sm text-muted-foreground">{t.smsDesc}</p>
            
            {preferences.smsEnabled && (
              <div className="space-y-3 pl-6 border-l-2 border-primary/20">
                <div className="flex items-center space-x-3">
                  <Checkbox 
                    id="sms-transactional" 
                    checked={preferences.smsTransactional}
                    onCheckedChange={(checked) => updatePreference("smsTransactional", checked)}
                  />
                  <Label htmlFor="sms-transactional" className="cursor-pointer">
                    {t.smsTransactional}
                  </Label>
                </div>
                <div className="flex items-center space-x-3">
                  <Checkbox 
                    id="sms-reminders" 
                    checked={preferences.smsReminders}
                    onCheckedChange={(checked) => updatePreference("smsReminders", checked)}
                  />
                  <Label htmlFor="sms-reminders" className="cursor-pointer">
                    {t.smsReminders}
                  </Label>
                </div>
                <div className="flex items-center space-x-3">
                  <Checkbox 
                    id="sms-urgent" 
                    checked={preferences.smsUrgent}
                    onCheckedChange={(checked) => updatePreference("smsUrgent", checked)}
                  />
                  <Label htmlFor="sms-urgent" className="cursor-pointer">
                    {t.smsUrgent}
                  </Label>
                </div>
              </div>
            )}
          </div>

          <Separator />

          {/* Phone Preferences */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-primary" />
                <Label className="text-base font-semibold">{t.phoneSection}</Label>
              </div>
              <Switch
                checked={preferences.phoneEnabled}
                onCheckedChange={(checked) => updatePreference("phoneEnabled", checked)}
              />
            </div>
            <p className="text-sm text-muted-foreground">{t.phoneDesc}</p>
            
            {preferences.phoneEnabled && (
              <div className="space-y-3 pl-6 border-l-2 border-primary/20">
                <div className="flex items-start space-x-3">
                  <Checkbox 
                    id="phone-urgent" 
                    checked={preferences.phoneUrgentOnly}
                    onCheckedChange={(checked) => updatePreference("phoneUrgentOnly", checked)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="phone-urgent" className="cursor-pointer font-medium">
                      {t.phoneUrgentOnly}
                    </Label>
                    <p className="text-xs text-muted-foreground">{t.phoneUrgentDesc}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <Separator />

          {/* Push Notifications */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-primary" />
                <Label className="text-base font-semibold">{t.pushSection}</Label>
              </div>
              <Switch
                checked={preferences.pushEnabled}
                onCheckedChange={(checked) => updatePreference("pushEnabled", checked)}
              />
            </div>
            <p className="text-sm text-muted-foreground">{t.pushDesc}</p>
            
            {preferences.pushEnabled && (
              <div className="space-y-3 pl-6 border-l-2 border-primary/20">
                <div className="flex items-center space-x-3">
                  <Checkbox 
                    id="push-status" 
                    checked={preferences.pushStatusUpdates}
                    onCheckedChange={(checked) => updatePreference("pushStatusUpdates", checked)}
                  />
                  <Label htmlFor="push-status" className="cursor-pointer">
                    {t.pushStatusUpdates}
                  </Label>
                </div>
                <div className="flex items-center space-x-3">
                  <Checkbox 
                    id="push-messages" 
                    checked={preferences.pushMessages}
                    onCheckedChange={(checked) => updatePreference("pushMessages", checked)}
                  />
                  <Label htmlFor="push-messages" className="cursor-pointer">
                    {t.pushMessages}
                  </Label>
                </div>
                <div className="flex items-center space-x-3">
                  <Checkbox 
                    id="push-documents" 
                    checked={preferences.pushDocumentReminders}
                    onCheckedChange={(checked) => updatePreference("pushDocumentReminders", checked)}
                  />
                  <Label htmlFor="push-documents" className="cursor-pointer">
                    {t.pushDocumentReminders}
                  </Label>
                </div>
              </div>
            )}
          </div>

          <Separator />

          {/* Consent Notice */}
          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" />
              <Label className="font-semibold">{t.consentTitle}</Label>
            </div>
            <p className="text-sm text-muted-foreground">{t.consentText}</p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t.cancel}
          </Button>
          <Button onClick={handleSave} className="gap-2">
            <CheckCircle className="w-4 h-4" />
            {t.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
