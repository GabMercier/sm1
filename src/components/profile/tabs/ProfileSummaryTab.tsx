import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/hooks/use-auth";
import { useMultipleFamilyMembers } from "@/hooks/use-family-members";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Info, User, MapPin, Phone as PhoneIcon, Mail, Pencil, X, Check, Loader2, FileText, Paperclip, Users, Shield, Clock, CheckCircle2, AlertCircle, ClipboardList, ArrowRight, MessageSquare } from "lucide-react";
import { AddressTable, Address } from "@/components/AddressTable";
import { PhoneTable, Phone } from "@/components/PhoneTable";
import { useToast } from "@/hooks/use-toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import type { NormalizedContactData } from "@/types/contact";
import { contactService } from "@/services/contactService";
import { usePermissions } from "@/hooks/use-permissions";
import { logger } from "@/lib/logger";

type EditSection = "identity" | "legal" | "contact" | null;

interface ProfileSummaryTabProps {
  isReadOnly?: boolean;
  contactData?: NormalizedContactData;
  onNavigateToTab?: (tab: string) => void;
}

// Map Dynamics nationality codes to ISO country codes
const mapNationalityToISO = (dynamicsCode?: number): string => {
  if (!dynamicsCode) return "";

  const nationalityMap: Record<number, string> = {
    951780000: "CA", // Canadienne
    951780001: "FR", // Française
    951780002: "DZ", // Algérienne
    951780003: "MA", // Marocaine
    951780004: "HT", // Haïtienne
    951780005: "IN", // Indienne
    951780006: "IT", // Italienne
    951780007: "MX", // Mexicaine
    951780008: "GB", // Britannique
    951780009: "CN", // Chinoise
    951780010: "LB", // Libanaise
    951780011: "NG", // Nigériane
    951780012: "BR", // Brésilienne
    951780013: "PT", // Portugaise
    951780014: "VN", // Vietnamienne
    951780015: "UA", // Ukrainienne
    951780016: "ES", // Espagnole
    951780017: "TN", // Tunisienne
    951780018: "US", // États-Unis
  };

  return nationalityMap[dynamicsCode] || "";
};

export const ProfileSummaryTab = ({ isReadOnly = false, contactData, onNavigateToTab }: ProfileSummaryTabProps) => {
  const { language } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { filterVisible, canView } = usePermissions();
  const [editingSection, setEditingSection] = useState<EditSection>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Get unique family IDs from contactData
  const familyIds = useMemo(() => {
    const ids = new Set<string>();
    contactData?.familyMembers?.forEach(m => {
      if (m.vos_famille) ids.add(m.vos_famille);
    });
    return Array.from(ids);
  }, [contactData?.familyMembers]);

  // Fetch detailed family members for all families
  const { familyMembers: detailedFamilyMembers } = useMultipleFamilyMembers(familyIds);

  // Helper function to get coverage type name
  const getCoverageTypeName = (typeCode?: number): string => {
    if (typeCode === 951780000) return language === "fr" ? "Maladie" : "Health";
    if (typeCode === 951780001) return language === "fr" ? "Médicament" : "Medication";
    if (typeCode === 951780002) return language === "fr" ? "Couverture privée" : "Private Coverage";
    return language === "fr" ? "Couverture" : "Coverage";
  };

  // Check if demande has been submitted
  // statuscode === 1 means "In Progress" (draft state, not yet submitted)
  // If any incident has statuscode > 1, it means the demande has been submitted
  const hasSubmittedDemande = contactData?.incidents?.some(
    incident => incident.statuscode > 1 || incident.statecode === 1 // statecode 1 = Resolved
  ) ?? false;

  const [formData, setFormData] = useState({
    firstName: contactData?.firstname || "",
    middleNames: contactData?.middlename || "",
    lastName: contactData?.lastname || "",
    birthName: contactData?.vos_nomnaissance || "",
    usageName: contactData?.vos_nomusage || "",
    birthDate: contactData?.birthdate ? parseISO(contactData.birthdate) : new Date(),
    biologicalSex: contactData?.vos_sexebiologique === 951780001 ? "male" : contactData?.vos_sexebiologique === 951780000 ? "female" : "",
    gender: contactData?.gendercode === 2 ? "male" : contactData?.gendercode === 1 ? "female" : contactData?.gendercode === 3 ? "other" : "",
    socialInsuranceNumber: contactData?.vos_nas || "",
    nationality: mapNationalityToISO(contactData?.vos_nationalite),
    secondNationality: mapNationalityToISO(contactData?.vos_doublenationalite),
    email: contactData?.emailaddress1 || "",
  });

  const [addresses, setAddresses] = useState<Address[]>(
    contactData?.addresses.map((addr, index) => ({
      id: addr.customeraddressid,
      type: addr.addressnumber === 1 ? "principale" : "secondaire",
      addressLine1: addr.line1 || "",
      addressLine2: addr.line2,
      city: addr.city || "",
      province: addr.stateorprovince || "",
      postalCode: addr.postalcode || "",
      country: addr.country || "",
      isCorrespondence: index === 0,
    })) || []
  );

  const [phones, setPhones] = useState<Phone[]>(
    [
      contactData?.telephone1 && {
        id: "1",
        type: "principal" as const,
        countryCode: "CA" as const,
        number: contactData.telephone1,
      },
      contactData?.mobilephone && {
        id: "2",
        type: "mobile" as const,
        countryCode: "CA" as const,
        number: contactData.mobilephone,
      },
    ].filter(Boolean) as Phone[]
  );

  const content = {
    fr: {
      sectionIdentity: "Identité civile",
      sectionLegal: "Informations légales",
      sectionContact: "Coordonnées actuelles",
      firstName: "Prénom",
      middleNames: "Prénoms additionnels",
      lastName: "Nom de famille",
      birthName: "Nom de naissance",
      usageName: "Nom d'usage",
      birthDate: "Date de naissance",
      biologicalSex: "Sexe biologique",
      biologicalSexFemale: "Féminin",
      biologicalSexMale: "Masculin",
      biologicalSexTooltip: "Le sexe biologique correspond à vos caractéristiques physiques telles que reconnues à la naissance.",
      gender: "Genre",
      genderFemale: "Féminin",
      genderMale: "Masculin",
      genderOther: "Autre / Non binaire",
      genderTooltip: "Le genre correspond à la façon dont vous vous identifiez.",
      socialInsuranceNumber: "Numéro d'assurance sociale (NAS)",
      nationality: "Nationalité",
      secondNationality: "Double nationalité",
      addressesTitle: "Adresses",
      phonesTitle: "Numéros de téléphone",
      email: "Courriel",
      optional: "facultatif",
      required: "obligatoire",
      saveButton: "Enregistrer mes informations",
      edit: "Modifier",
      save: "Enregistrer",
      cancel: "Annuler",
      savedSuccess: "Modifications enregistrées",
      savedSuccessDesc: "Vos informations ont été mises à jour avec succès.",
    },
    en: {
      sectionIdentity: "Civil Identity",
      sectionLegal: "Legal Information",
      sectionContact: "Current Contact Information",
      firstName: "First Name",
      middleNames: "Middle Name(s)",
      lastName: "Last Name",
      birthName: "Birth Name",
      usageName: "Common-use Name",
      birthDate: "Date of Birth",
      biologicalSex: "Biological Sex",
      biologicalSexFemale: "Female",
      biologicalSexMale: "Male",
      biologicalSexTooltip: "Biological sex refers to your physical characteristics as recognized at birth.",
      gender: "Gender",
      genderFemale: "Female",
      genderMale: "Male",
      genderOther: "Other / Non-binary",
      genderTooltip: "Gender refers to how you identify or perceive yourself.",
      socialInsuranceNumber: "Social Insurance Number (SIN)",
      nationality: "Nationality",
      secondNationality: "Dual Nationality",
      addressesTitle: "Addresses",
      phonesTitle: "Phone Numbers",
      email: "Email",
      optional: "optional",
      required: "required",
      saveButton: "Save My Information",
      edit: "Edit",
      save: "Save",
      cancel: "Cancel",
      savedSuccess: "Changes saved",
      savedSuccessDesc: "Your information has been updated successfully.",
    },
  };

  const handleSaveSection = async (section: EditSection) => {
    if (!user?.contactId || isSaving || !contactData) return;

    setIsSaving(true);

    try {
      // Map form values to Dynamics values
      const sexeMapping: Record<string, number> = {
        'female': 951780000,
        'male': 951780001,
      };

      const genderMapping: Record<string, number> = {
        'female': 1,
        'male': 2,
        'other': 3,
      };

      const nationalityReverseMap: Record<string, number> = {
        'CA': 951780000,
        'FR': 951780001,
        'DZ': 951780002,
        'MA': 951780003,
        'HT': 951780004,
        'IN': 951780005,
        'IT': 951780006,
        'MX': 951780007,
        'GB': 951780008,
        'CN': 951780009,
        'LB': 951780010,
        'NG': 951780011,
        'BR': 951780012,
        'PT': 951780013,
        'VN': 951780014,
        'UA': 951780015,
        'ES': 951780016,
        'TN': 951780017,
        'US': 951780018,
      };

      // Build complete payload with ALL form data (like PersonalInformation.tsx does)
      // This prevents data loss because formData is initialized with contactData values
      const updatePayload: any = {
        contactId: user.contactId,
        firstname: formData.firstName,
        middlename: formData.middleNames || undefined,
        lastname: formData.lastName,
        vos_nomnaissance: formData.birthName || undefined,
        vos_nomusage: formData.usageName || undefined,
        birthdate: formData.birthDate ? formData.birthDate.toISOString().split('T')[0] : undefined,
        vos_sexebiologique: formData.biologicalSex ? sexeMapping[formData.biologicalSex] : undefined,
        gendercode: formData.gender ? genderMapping[formData.gender] : undefined,
        vos_nas: formData.socialInsuranceNumber || undefined,
        vos_nationalite: formData.nationality ? nationalityReverseMap[formData.nationality] : undefined,
        vos_doublenationalite: formData.secondNationality ? nationalityReverseMap[formData.secondNationality] : undefined,
        emailaddress1: formData.email,
        telephone1: phones.length > 0 ? phones[0].number : undefined,
        mobilephone: phones.length > 1 ? phones[1].number : undefined,
      };

      // Add addresses if available
      if (addresses.length > 0) {
        updatePayload.addresses = addresses.map((addr, index) => ({
          addressnumber: index + 1,
          line1: addr.addressLine1,
          line2: addr.addressLine2,
          city: addr.city,
          stateorprovince: addr.province,
          postalcode: addr.postalCode,
          country: addr.country,
        }));
      }

      logger.debug('Saving section data to Dynamics:', section, updatePayload);

      // Call the update service
      await contactService.updateContactData(updatePayload);

      // Refetch contact data to get fresh data
      await queryClient.invalidateQueries({ queryKey: ['contactData', user.contactId] });

      toast({
        title: t.savedSuccess,
        description: t.savedSuccessDesc,
      });

      setEditingSection(null);
    } catch (error) {
      logger.error('Failed to save section data:', error);
      toast({
        variant: "destructive",
        title: language === "fr" ? "Erreur" : "Error",
        description: language === "fr"
          ? "Une erreur est survenue lors de l'enregistrement."
          : "An error occurred while saving.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setEditingSection(null);
  };

  const renderSectionActions = (section: EditSection) => {
    if (isReadOnly) return null;

    if (editingSection === section) {
      return (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCancelEdit}
            className="gap-1 text-muted-foreground hover:text-foreground"
            disabled={isSaving}
          >
            <X className="w-4 h-4" />
            {t.cancel}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => handleSaveSection(section)}
            className="gap-1"
            disabled={isSaving}
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            {t.save}
          </Button>
        </div>
      );
    }

    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setEditingSection(section)}
        className="gap-1"
        disabled={isSaving}
      >
        <Pencil className="w-4 h-4" />
        {t.edit}
      </Button>
    );
  };

  const isSectionEditable = (section: EditSection) => {
    return !isReadOnly && editingSection === section;
  };

  const t = content[language];

  const nationalities = [
    { value: "CA", label: "Canada" },
    { value: "FR", label: "France" },
    { value: "DZ", label: "Algérie / Algeria" },
    { value: "MA", label: "Maroc / Morocco" },
    { value: "HT", label: "Haïti / Haiti" },
    { value: "IN", label: "Inde / India" },
    { value: "IT", label: "Italie / Italy" },
    { value: "MX", label: "Mexique / Mexico" },
    { value: "GB", label: "Royaume-Uni / United Kingdom" },
    { value: "CN", label: "Chine / China" },
    { value: "LB", label: "Liban / Lebanon" },
    { value: "NG", label: "Nigéria / Nigeria" },
    { value: "BR", label: "Brésil / Brazil" },
    { value: "PT", label: "Portugal" },
    { value: "VN", label: "Vietnam" },
    { value: "UA", label: "Ukraine" },
    { value: "ES", label: "Espagne / Spain" },
    { value: "TN", label: "Tunisie / Tunisia" },
    { value: "US", label: "États-Unis / United States" },
  ].sort((a, b) => a.label.localeCompare(b.label));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      title: language === "fr" ? "Succès" : "Success",
      description: language === "fr" 
        ? "Vos informations personnelles ont été enregistrées avec succès." 
        : "Your personal information has been saved successfully.",
    });
  };

  const getNationalityLabel = (value: string) => {
    const nat = nationalities.find(n => n.value === value);
    return nat?.label || "—";
  };

  return (
    <div className="space-y-6">
      {/* Editable Form Sections - Only shown BEFORE demande is submitted */}
      {!hasSubmittedDemande && (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Identity Section */}
          <Card className={editingSection === "identity" ? "ring-2 ring-primary" : ""}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
              <CardTitle className="flex items-center gap-2">
                <User className="w-5 h-5 text-primary" />
                {t.sectionIdentity}
              </CardTitle>
              {renderSectionActions("identity")}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">
                    {t.firstName} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="firstName"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    readOnly={!isSectionEditable("identity")}
                    className={!isSectionEditable("identity") ? "bg-muted/30 border-muted cursor-default focus-visible:ring-0" : ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="middleNames">
                    {t.middleNames} <span className="text-muted-foreground text-xs">({t.optional})</span>
                  </Label>
                  <Input
                    id="middleNames"
                    value={formData.middleNames}
                    onChange={(e) => setFormData({ ...formData, middleNames: e.target.value })}
                    readOnly={!isSectionEditable("identity")}
                    className={!isSectionEditable("identity") ? "bg-muted/30 border-muted cursor-default focus-visible:ring-0" : ""}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="lastName">
                    {t.lastName} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="lastName"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    readOnly={!isSectionEditable("identity")}
                    className={!isSectionEditable("identity") ? "bg-muted/30 border-muted cursor-default focus-visible:ring-0" : ""}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="birthName">
                    {t.birthName} <span className="text-muted-foreground text-xs">({t.optional})</span>
                  </Label>
                  <Input
                    id="birthName"
                    value={formData.birthName}
                    onChange={(e) => setFormData({ ...formData, birthName: e.target.value })}
                    readOnly={!isSectionEditable("identity")}
                    className={!isSectionEditable("identity") ? "bg-muted/30 border-muted cursor-default focus-visible:ring-0" : ""}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t.birthDate} <span className="text-destructive">*</span></Label>
                  <Popover>
                    <PopoverTrigger asChild disabled={!isSectionEditable("identity")}>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !formData.birthDate && "text-muted-foreground",
                          !isSectionEditable("identity") && "bg-muted/30 border-muted cursor-default pointer-events-none"
                        )}
                      >
                        {formData.birthDate
                          ? format(formData.birthDate, "PPP", { locale: language === "fr" ? fr : undefined })
                          : "Sélectionnez"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={formData.birthDate}
                        onSelect={(date) => date && setFormData({ ...formData, birthDate: date })}
                        disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Label>{t.biologicalSex} <span className="text-destructive">*</span></Label>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs">
                          <p className="text-sm">{t.biologicalSexTooltip}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <RadioGroup
                    value={formData.biologicalSex}
                    onValueChange={(value) => setFormData({ ...formData, biologicalSex: value })}
                    className="flex gap-4"
                    disabled={!isSectionEditable("identity")}
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="female" id="bio-female" />
                      <Label htmlFor="bio-female" className="font-normal">{t.biologicalSexFemale}</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="male" id="bio-male" />
                      <Label htmlFor="bio-male" className="font-normal">{t.biologicalSexMale}</Label>
                    </div>
                  </RadioGroup>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Label>{t.gender} <span className="text-destructive">*</span></Label>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent className="max-w-xs">
                        <p className="text-sm">{t.genderTooltip}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <RadioGroup
                  value={formData.gender}
                  onValueChange={(value) => setFormData({ ...formData, gender: value })}
                  className="flex flex-wrap gap-4"
                  disabled={!isSectionEditable("identity")}
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="female" id="gender-female" />
                    <Label htmlFor="gender-female" className="font-normal">{t.genderFemale}</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="male" id="gender-male" />
                    <Label htmlFor="gender-male" className="font-normal">{t.genderMale}</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="other" id="gender-other" />
                    <Label htmlFor="gender-other" className="font-normal">{t.genderOther}</Label>
                  </div>
                </RadioGroup>
              </div>
            </CardContent>
          </Card>

          {/* Legal Section */}
          <Card className={editingSection === "legal" ? "ring-2 ring-primary" : ""}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                {t.sectionLegal}
              </CardTitle>
              {renderSectionActions("legal")}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="nas">
                  {t.socialInsuranceNumber} <span className="text-muted-foreground text-xs">({t.optional})</span>
                </Label>
                <Input
                  id="nas"
                  value={formData.socialInsuranceNumber}
                  onChange={(e) => setFormData({ ...formData, socialInsuranceNumber: e.target.value })}
                  placeholder="000 000 000"
                  maxLength={11}
                  readOnly={!isSectionEditable("legal")}
                  className={!isSectionEditable("legal") ? "bg-muted/30 border-muted cursor-default focus-visible:ring-0" : ""}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t.nationality}</Label>
                  <Select
                    value={formData.nationality}
                    onValueChange={(value) => setFormData({ ...formData, nationality: value })}
                    disabled={!isSectionEditable("legal")}
                  >
                    <SelectTrigger className={!isSectionEditable("legal") ? "bg-muted/30 border-muted cursor-default" : ""}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {nationalities.map((nat) => (
                        <SelectItem key={nat.value} value={nat.value}>{nat.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>
                    {t.secondNationality} <span className="text-muted-foreground text-xs">({t.optional})</span>
                  </Label>
                  <Select
                    value={formData.secondNationality}
                    onValueChange={(value) => setFormData({ ...formData, secondNationality: value })}
                    disabled={!isSectionEditable("legal")}
                  >
                    <SelectTrigger className={!isSectionEditable("legal") ? "bg-muted/30 border-muted cursor-default" : ""}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {nationalities.map((nat) => (
                        <SelectItem key={nat.value} value={nat.value}>{nat.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Contact Section */}
          <Card className={editingSection === "contact" ? "ring-2 ring-primary" : ""}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
              <CardTitle className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-primary" />
                {t.sectionContact}
              </CardTitle>
              {renderSectionActions("contact")}
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <Label className="text-base font-semibold flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {t.addressesTitle}
                </Label>
                <AddressTable addresses={addresses} onAddressesChange={setAddresses} />
              </div>

              <div className="pt-4 border-t border-border space-y-4">
                <Label className="text-base font-semibold flex items-center gap-2">
                  <PhoneIcon className="w-4 h-4" />
                  {t.phonesTitle}
                </Label>
                <PhoneTable phones={phones} onPhonesChange={setPhones} autoSetCountry={formData.nationality} />
              </div>

              <div className="pt-4 border-t border-border space-y-2">
                <Label className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  {t.email}
                </Label>
                <Input
                  type="email"
                  value={formData.email}
                  readOnly
                  className="bg-muted/30 border-muted cursor-default focus-visible:ring-0"
                />
              </div>
            </CardContent>
          </Card>
        </form>
      )}

      {/* Dashboard View - After demande is submitted */}
      {hasSubmittedDemande && (() => {
        // Calculate metrics - count documents the same way as ProfileDocumentsTab
        // This includes: member documents + health cards filtered by owner
        // De-duplicate by contactId since same person can appear in multiple families
        let documentsCount = 0;
        const processedContactIds = new Set<string>();
        detailedFamilyMembers.forEach(member => {
          if (!canView(member.memberId)) return;

          // Skip if we've already counted this contact's documents
          if (processedContactIds.has(member.contactId)) return;
          processedContactIds.add(member.contactId);

          // Member's documents
          const memberDocs = Array.isArray(member.documents) ? member.documents : [];
          documentsCount += memberDocs.length;

          // Member's health cards (filtered by owner to match Documents tab)
          const memberHealthCards = (contactData?.ramqCards || [])
            .filter(card => card.vos_contactproprietaire === member.contactId);
          documentsCount += memberHealthCards.length;
        });
        const incidentsCount = contactData?.incidents?.length || 0;

        // Filter out hidden members before grouping
        const visibleMembers = filterVisible(detailedFamilyMembers);

        // Group detailed family members by family ID (deduplicate by contact ID within each family)
        const familyGroups = new Map<string, any[]>();
        visibleMembers.forEach(member => {
          const familyId = member.familyId;
          const contactId = member.contactId;
          if (familyId && contactId) {
            if (!familyGroups.has(familyId)) {
              familyGroups.set(familyId, []);
            }
            const familyGroup = familyGroups.get(familyId)!;
            // Only add if this contact isn't already in this family group
            if (!familyGroup.some(m => m.contactId === contactId)) {
              familyGroup.push(member);
            }
          }
        });

        const familyCount = familyGroups.size;
        const totalMembersCount = visibleMembers.length;

        // Find current user's family member record
        const currentUserFamilyMember = contactData?.familyMembers?.find(
          m => m.vos_contact === user?.contactId
        );
        const userRoleInFamily = currentUserFamilyMember?.vos_roledanslafamillename || '';
        const isRepresentative = currentUserFamilyMember?.vos_profilacces === 951780001;

        // Calculate coverage status
        // Filter out inactive private coverage (type 951780002 = private, statecode 1 = inactive)
        const validCoverages = contactData?.coverages?.filter((coverage) =>
          coverage.vos_typedecouverture !== undefined &&
          coverage.vos_typedecouverture !== null &&
          !(coverage.vos_typedecouverture === 951780002 && coverage.statecode === 1)
        ) || [];
        const uniqueCoverages = Array.from(
          new Map(validCoverages.map(cov => [cov.vos_typedecouverture, cov])).values()
        );
        const activeCoverages = uniqueCoverages.filter(c => c.statuscode === 951780001).length;
        const pendingCoverages = uniqueCoverages.filter(c => c.statuscode === 951780000).length;
        const hasCoverages = uniqueCoverages.length > 0;

        // Calculate family coverage count (active RAMQ coverages for permitted family members)
        let familyCoverageCount = 0;
        detailedFamilyMembers.forEach(member => {
          if (!canView(member.memberId)) return;
          if (member.contactId === user?.contactId) return; // Skip current user
          const memberCoverages = Array.isArray(member.coverages) ? member.coverages : [];
          familyCoverageCount += memberCoverages.filter((c: any) =>
            (c.vos_typedecouverture === 951780000 || c.vos_typedecouverture === 951780001) &&
            c.statuscode === 951780001
          ).length;
        });

        // Get latest demande for status display (only show when no coverages)
        const latestDemande = contactData?.incidents?.[0];

        const dashboardText = {
          fr: {
            familyMembers: "Familles",
            families: "familles",
            coverageActive: "Couvertures",
            coveragePending: "en attente",
            documents: "Documents",
            demandes: "Demandes",
            applicationStatus: "Statut de la demande",
            coverageOverview: "Aperçu de vos couvertures",
            covered: "Couvert",
            waitingPeriod: "Délai de carence",
            inactive: "Inactif",
            effectiveDate: "Date d'entrée en vigueur",
            updateInfo: "Modifier mes informations",
            recentActivity: "Activité récente",
            myProfile: "Mon profil",
            noActivity: "Aucune activité récente",
            noCoverage: "Votre demande est en cours de traitement",
            representative: "Représentant",
            members: "membres",
            messaging: "Messagerie",
            noMessages: "Aucun message",
            viewAllMessages: "Voir tous les messages",
            newMessage: "Nouveau",
            you: "Vous",
          },
          en: {
            familyMembers: "Families",
            families: "families",
            coverageActive: "Coverage",
            coveragePending: "pending",
            documents: "Documents",
            demandes: "Applications",
            applicationStatus: "Application Status",
            coverageOverview: "Your Coverage Overview",
            covered: "Covered",
            waitingPeriod: "Waiting Period",
            inactive: "Inactive",
            effectiveDate: "Effective Date",
            updateInfo: "Update Information",
            recentActivity: "Recent Activity",
            myProfile: "My Profile",
            noActivity: "No recent activity",
            noCoverage: "Your application is being processed",
            representative: "Representative",
            members: "members",
            messaging: "Messaging",
            noMessages: "No messages",
            viewAllMessages: "View all messages",
            newMessage: "New",
            you: "You",
          }
        };
        const dt = dashboardText[language];

        // Click handler for metric cards - navigate to tab using callback
        const handleTabClick = (tabValue: string) => {
          if (onNavigateToTab) {
            onNavigateToTab(tabValue);
          }
        };

        return (
          <div className="space-y-6">
            {/* Metrics Cards Row - Clickable as quick actions */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Family Members Card */}
              <Card
                className="relative overflow-hidden cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => handleTabClick('family')}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-muted-foreground">{dt.familyMembers}</p>
                      <div className="flex items-baseline gap-2 mt-1">
                        <p className="text-3xl font-bold">{familyCount}</p>
                        <span className="text-sm text-muted-foreground">{dt.families}</span>
                      </div>
                      {/* Show member count for each family */}
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        {Array.from(familyGroups.entries()).map(([familyId, members], index) => {
                          // Get family name from original contact data
                          const originalFamilyMember = contactData?.familyMembers?.find(m => m.vos_famille === familyId);
                          const familyName = originalFamilyMember?.vos_famillename || `FAM-${index + 1}`;
                          return (
                            <Badge key={familyId} variant="outline" className="text-xs">
                              {familyName}: {members.length} {dt.members}
                            </Badge>
                          );
                        })}
                      </div>
                      {/* Role and Rep status */}
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        {userRoleInFamily && (
                          <Badge variant="secondary" className="text-xs">
                            {userRoleInFamily}
                          </Badge>
                        )}
                        {isRepresentative && (
                          <Badge variant="default" className="text-xs bg-blue-600 hover:bg-blue-600">
                            {dt.representative}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="h-12 w-12 flex-shrink-0 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center ml-4">
                      <Users className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Coverage Status Card */}
              <Card
                className="relative overflow-hidden cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => handleTabClick('coverage')}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-muted-foreground">{dt.coverageActive}</p>
                      <div className="flex items-baseline gap-2 mt-1">
                        <p className="text-3xl font-bold">{activeCoverages}</p>
                        {pendingCoverages > 0 && (
                          <span className="text-sm text-muted-foreground">
                            +{pendingCoverages} {dt.coveragePending}
                          </span>
                        )}
                      </div>
                      {contactData?.hasFamily && familyCoverageCount > 0 && (
                        <Badge variant="outline" className="text-xs mt-2">
                          +{familyCoverageCount} {language === 'fr' ? 'dans la famille' : 'in family'}
                        </Badge>
                      )}
                    </div>
                    <div className="h-12 w-12 flex-shrink-0 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center ml-4">
                      <Shield className="h-6 w-6 text-green-600 dark:text-green-400" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Documents Card */}
              <Card
                className="relative overflow-hidden cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => handleTabClick('documents')}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-muted-foreground">{dt.documents}</p>
                      <p className="text-3xl font-bold mt-1">{documentsCount}</p>
                    </div>
                    <div className="h-12 w-12 flex-shrink-0 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center ml-4">
                      <FileText className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Demandes Card */}
              <Card
                className="relative overflow-hidden cursor-pointer hover:border-primary/50 transition-colors"
                onClick={() => handleTabClick('requests')}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-muted-foreground">{dt.demandes}</p>
                      <p className="text-3xl font-bold mt-1">{incidentsCount}</p>
                    </div>
                    <div className="h-12 w-12 flex-shrink-0 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center ml-4">
                      <ClipboardList className="h-6 w-6 text-orange-600 dark:text-orange-400" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column - Coverage Overview OR Application Status */}
              <div className="lg:col-span-2 space-y-6">
                {/* Show Application Status only when no coverages yet */}
                {!hasCoverages && latestDemande && (
                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg font-semibold flex items-center gap-2">
                          <ClipboardList className="w-5 h-5 text-primary" />
                          {dt.applicationStatus}
                        </CardTitle>
                        <Badge variant="secondary">
                          {latestDemande.statuscodename || (language === "fr" ? "En cours" : "In Progress")}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">#{latestDemande.ticketnumber}</span>
                        {latestDemande.createdon && (
                          <span className="text-muted-foreground">
                            {format(parseISO(latestDemande.createdon), "d MMM yyyy", { locale: language === "fr" ? fr : undefined })}
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Coverage Overview Card - Always show, with message if empty */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                      <Shield className="w-5 h-5 text-primary" />
                      {dt.coverageOverview}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {uniqueCoverages.length > 0 ? uniqueCoverages.map((coverage) => {
                        const isActive = coverage.statuscode === 951780001;
                        const isPending = coverage.statuscode === 951780000;
                        return (
                          <div
                            key={coverage.vos_couvertureid}
                            className={cn(
                              "p-4 rounded-lg border-2 transition-all",
                              isActive ? "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20" :
                              isPending ? "border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-900/20" :
                              "border-border bg-muted/30"
                            )}
                          >
                            <div className="flex items-center justify-between mb-3">
                              <h4 className="font-semibold">
                                {getCoverageTypeName(coverage.vos_typedecouverture)}
                              </h4>
                              {isActive ? (
                                <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-green-400" />
                              ) : isPending ? (
                                <Clock className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
                              ) : (
                                <AlertCircle className="w-5 h-5 text-muted-foreground" />
                              )}
                            </div>
                            <Badge
                              variant={isActive ? "default" : isPending ? "secondary" : "outline"}
                              className={cn(
                                "mb-2",
                                isActive && "bg-green-600 hover:bg-green-600",
                                isPending && "bg-yellow-100 text-yellow-800 border-yellow-200 hover:bg-yellow-100"
                              )}
                            >
                              {isActive ? dt.covered : isPending ? dt.waitingPeriod : dt.inactive}
                            </Badge>
                            {coverage.vos_entreevigueurcouverture_calc && (
                              <p className="text-xs text-muted-foreground mt-2">
                                {dt.effectiveDate}: {format(parseISO(coverage.vos_entreevigueurcouverture_calc), "d MMM yyyy")}
                              </p>
                            )}
                          </div>
                        );
                      }) : (
                        <div className="col-span-2 text-center py-8 text-muted-foreground">
                          <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
                          {dt.noCoverage}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right Column - Recent Activity */}
              <div className="space-y-6">
                {/* Recent Activity Card - Clickable to navigate to Historique */}
                <Card
                  className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => handleTabClick('historique')}
                >
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg font-semibold flex items-center justify-between">
                      {dt.recentActivity}
                      <ArrowRight className="w-4 h-4 text-muted-foreground" />
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {/* Show recent activity: documents AND status changes from incidents */}
                      {(() => {
                        // Combine documents and incidents into a single activity feed
                        const activities: Array<{
                          id: string;
                          type: 'document' | 'status';
                          date: string;
                          title: string;
                          subtitle?: string;
                        }> = [];

                        // Add documents
                        contactData?.documents?.forEach(doc => {
                          if (doc.createdon) {
                            activities.push({
                              id: doc.vos_documentid,
                              type: 'document',
                              date: doc.createdon,
                              title: doc.vos_fichier_name || doc.vos_typededocumentname || (language === 'fr' ? 'Document' : 'Document'),
                              subtitle: language === 'fr' ? 'Document ajouté' : 'Document added',
                            });
                          }
                        });

                        // Add incident status changes (using modifiedon or createdon as fallback)
                        contactData?.incidents?.forEach(incident => {
                          // Use modifiedon if available, otherwise fall back to createdon
                          const activityDate = incident.modifiedon || incident.createdon;
                          if (activityDate) {
                            activities.push({
                              id: incident.incidentid,
                              type: 'status',
                              date: activityDate,
                              title: incident.statuscodename || (language === 'fr' ? 'Mise à jour' : 'Update'),
                              subtitle: `${language === 'fr' ? 'Demande' : 'Application'} #${incident.ticketnumber}`,
                            });
                          }
                        });

                        // Sort by date (most recent first)
                        activities.sort((a, b) => {
                          const dateA = new Date(a.date).getTime();
                          const dateB = new Date(b.date).getTime();
                          return dateB - dateA;
                        });

                        // Take top 5
                        const recentActivities = activities.slice(0, 5);

                        return recentActivities.length > 0 ? (
                          recentActivities.map((activity) => (
                            <div key={activity.id} className="flex items-start gap-3">
                              <div className={cn(
                                "h-8 w-8 rounded-full flex items-center justify-center shrink-0",
                                activity.type === 'document'
                                  ? "bg-purple-100 dark:bg-purple-900/30"
                                  : "bg-blue-100 dark:bg-blue-900/30"
                              )}>
                                {activity.type === 'document' ? (
                                  <Paperclip className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                                ) : (
                                  <ClipboardList className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium truncate">
                                  {activity.title}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {activity.subtitle} • {format(parseISO(activity.date), "d MMM yyyy", { locale: language === "fr" ? fr : undefined })}
                                </p>
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="text-center py-4 text-sm text-muted-foreground">
                            {dt.noActivity}
                          </div>
                        );
                      })()}
                    </div>
                  </CardContent>
                </Card>

                {/* Messaging Preview Card - Clickable to navigate to Messagerie */}
                <Card
                  className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => handleTabClick('messaging')}
                >
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg font-semibold flex items-center justify-between">
                      {dt.messaging}
                      <ArrowRight className="w-4 h-4 text-muted-foreground" />
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {/* Show recent messages from portal comments */}
                      {(() => {
                        // Get the most recent 3 portal comments
                        const recentMessages = (contactData?.portalComments || [])
                          .slice()
                          .sort((a, b) => new Date(b.createdon).getTime() - new Date(a.createdon).getTime())
                          .slice(0, 3);

                        // Helper to strip HTML tags
                        const stripHtml = (html: string): string => {
                          const tmp = document.createElement('DIV');
                          tmp.innerHTML = html;
                          return tmp.textContent || tmp.innerText || '';
                        };

                        return recentMessages.length > 0 ? (
                          recentMessages.map((message) => {
                            // Determine sender: adx_direction 1 = citizen, 2 = RAMQ
                            const isFromUser = message.adx_direction === 1;
                            const content = stripHtml(message.adx_description || message.adx_name || '');
                            const truncatedContent = content.length > 80 ? content.substring(0, 80) + '...' : content;

                            return (
                              <div key={message.adx_portalcommentid} className="flex items-start gap-3">
                                <div className={cn(
                                  "h-8 w-8 rounded-full flex items-center justify-center shrink-0",
                                  isFromUser
                                    ? "bg-primary/10"
                                    : "bg-green-100 dark:bg-green-900/30"
                                )}>
                                  <MessageSquare className={cn(
                                    "h-4 w-4",
                                    isFromUser
                                      ? "text-primary"
                                      : "text-green-600 dark:text-green-400"
                                  )} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium truncate">
                                    {isFromUser ? dt.you : "RAMQ"}
                                  </p>
                                  <p className="text-xs text-muted-foreground line-clamp-2">
                                    {truncatedContent}
                                  </p>
                                  <p className="text-xs text-muted-foreground mt-1">
                                    {format(parseISO(message.createdon), "d MMM yyyy", { locale: language === "fr" ? fr : undefined })}
                                  </p>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div className="text-center py-4 text-sm text-muted-foreground">
                            {dt.noMessages}
                          </div>
                        );
                      })()}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
