import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { logger } from "@/lib/logger";
import { LoadingScreen } from "@/components/LoadingScreen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/hooks/use-language";
import { Shield, Info, ArrowLeft, Lock, User, AlertCircle, Mail } from "lucide-react";
import { AddressTable, Address } from "@/components/AddressTable";
import { PhoneTable, Phone } from "@/components/PhoneTable";
import { useToast } from "@/hooks/use-toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useContactData } from "@/hooks/use-contact-data";
import { contactService } from "@/services/contactService";
import { determineLOALevel, getLOADisplay } from "@/utils/loa";
import { canEditMemberData } from "@/services/consentService";
import { useBackendPermissions } from "@/hooks/use-backend-permissions";
import { mapAccessLevelToLabel } from "@/services/familyPermissionService";

interface MemberData {
  id: string;
  firstName: string;
  lastName: string;
  relationship: "self" | "spouse" | "child";
  hasOwnAccount: boolean;
  personalDataStatus: "complete" | "incomplete" | "locked";
}

const PersonalInformation = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { memberId } = useParams<{ memberId: string }>();

  // Get authenticated user
  const { user, isAuthenticated } = useAuth();

  // Check if we're editing another family member via query parameter
  const [searchParams] = useSearchParams();
  const targetContactId = searchParams.get('contactId');

  // Determine which contact ID to fetch: target contact (if specified) or logged-in user
  const contactIdToFetch = targetContactId || user?.contactId;

  // Fetch contact data from Dynamics (target member's data)
  const { contactData, isLoading: isLoadingContactData, refetch } = useContactData(
    contactIdToFetch,
    isAuthenticated
  );

  // Fetch current user's contact data (to check if they're a rep)
  const { contactData: currentUserData } = useContactData(
    user?.contactId,
    isAuthenticated && !!targetContactId // Only fetch if editing another member
  );

  // State for save operation
  const [isSaving, setIsSaving] = useState(false);

  // Determine if we're editing our own profile or another family member's
  const isEditingSelf = !targetContactId || targetContactId === user?.contactId;

  // Check if current user is a representative
  const isCurrentUserRep = currentUserData?.isRepresentant || false;

  // Collect all MembreFamille IDs for the current user (one per family)
  const currentUserMembreIds = useMemo(() => {
    if (!currentUserData?.familyMembers || !user?.contactId) return [];
    const ids = new Set<string>();
    currentUserData.familyMembers.forEach(m => {
      if (m.vos_contact === user.contactId && m.vos_membrefamilleid) {
        ids.add(m.vos_membrefamilleid);
      }
    });
    if (currentUserData.membreFamilleId) ids.add(currentUserData.membreFamilleId);
    return Array.from(ids);
  }, [currentUserData?.familyMembers, user?.contactId, currentUserData?.membreFamilleId]);

  // Fetch backend permissions for the current user (React Query deduplicates if already cached)
  const { permissions: backendPermissions } = useBackendPermissions(
    user?.contactId,
    currentUserMembreIds,
    !!user?.contactId && currentUserMembreIds.length > 0 && !isEditingSelf
  );

  // Resolve backend access level for the target member
  const targetMembreFamilleId = currentUserData?.familyMembers?.find(
    m => m.vos_contact === targetContactId
  )?.vos_membrefamilleid;

  const backendAccess = useMemo(() => {
    if (isEditingSelf || !targetMembreFamilleId) return 'full' as const;

    // Find a permission record from any of the user's MembreFamille IDs to the target
    const record = backendPermissions.find(
      p => p.targetMemberId === targetMembreFamilleId
    );
    if (!record) return 'none' as const; // fail-closed
    return mapAccessLevelToLabel(record.accessLevel);
  }, [backendPermissions, targetMembreFamilleId, isEditingSelf]);

  // If backend says 'none' (hidden), redirect back to dashboard
  useEffect(() => {
    if (!isEditingSelf && backendAccess === 'none' && backendPermissions.length > 0) {
      navigate('/dashboard');
    }
  }, [backendAccess, isEditingSelf, backendPermissions.length, navigate]);

  // Determine if editing should be read-only based on consent AND backend access
  // If editing self: always allow edit
  // If editing family member: check both consent level and backend access
  const isReadOnly = (() => {
    if (isEditingSelf) {
      return false; // Always allow editing own data
    }

    // Backend access must be 'full' to edit
    if (backendAccess !== 'full') {
      return true;
    }

    // Editing another family member - check their consent level
    if (contactData && contactData.consentLevel) {
      // Can only edit if they've given full consent
      return !canEditMemberData(contactData.consentLevel);
    }

    // No consent restriction set - backend 'full' access is sufficient
    return false;
  })();

  // Form state
  const [formData, setFormData] = useState({
    firstName: "",
    middleNames: "",
    lastName: "",
    birthName: "",
    usageName: "",
    birthDate: undefined as Date | undefined,
    biologicalSex: "",
    gender: "",
    socialInsuranceNumber: "",
    nationality: "",
    secondNationality: "",
    email: "anisa@example.com", // Pre-filled from account
    preferredContactMethod: "",
    communicationLanguage: "",
    allowEmail: true,
    allowPhone: true,
    allowPostalMail: true,
  });

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [phones, setPhones] = useState<Phone[]>([]);

  // Tooltip open state
  const [biologicalSexTooltipOpen, setBiologicalSexTooltipOpen] = useState(false);
  const [genderTooltipOpen, setGenderTooltipOpen] = useState(false);

  // Populate form with contact data when it loads
  useEffect(() => {
    if (contactData) {
      // Map Dynamics values to form values
      const biologicalSexMap: Record<number, string> = {
        951780000: 'female',  // SEXE_BIOLOGIQUE.FEMININ
        951780001: 'male',    // SEXE_BIOLOGIQUE.MASCULIN
      };

      const genderMap: Record<number, string> = {
        1: 'female',  // GENDER_CODE.FEMININ
        2: 'male',    // GENDER_CODE.MASCULIN
        3: 'other',   // GENDER_CODE.AUTRE
      };

      // Map Dynamics nationality codes to country codes
      const nationalityMap: Record<number, string> = {
        951780000: 'CA',  // NATIONALITE.CANADIENNE
        951780001: 'FR',  // NATIONALITE.FRANCAISE
        951780002: 'DZ',  // NATIONALITE.ALGERIENNE
        951780003: 'MA',  // NATIONALITE.MAROCAINE
        951780004: 'HT',  // NATIONALITE.HAITIENNE
        951780005: 'IN',  // NATIONALITE.INDIENNE
        951780006: 'IT',  // NATIONALITE.ITALIENNE
        951780007: 'MX',  // NATIONALITE.MEXICAINE
        951780008: 'GB',  // NATIONALITE.BRITANNIQUE
        951780009: 'CN',  // NATIONALITE.CHINOISE
        951780010: 'LB',  // NATIONALITE.LIBANAISE
        951780011: 'NG',  // NATIONALITE.NIGERIANE
        951780012: 'BR',  // NATIONALITE.BRESILIENNE
        951780013: 'PT',  // NATIONALITE.PORTUGAISE
        951780014: 'VN',  // NATIONALITE.VIETNAMIENNE
        951780015: 'UA',  // NATIONALITE.UKRAINIENNE
        951780016: 'ES',  // NATIONALITE.ESPAGNOLE
        951780017: 'TN',  // NATIONALITE.TUNISIENNE
        951780018: 'US',  // NATIONALITE.ETATS_UNIS
      };

      // Map communication language
      const languageMap: Record<number, string> = {
        100000001: 'en',  // LANGUE_COMMUNICATION.ENGLISH
        100000002: 'fr',  // LANGUE_COMMUNICATION.FRANCAIS
      };

      // Map preferred contact method
      const preferredContactMethodMap: Record<number, string> = {
        1: 'any',
        2: 'email',
        3: 'phone',
        4: 'fax',
        5: 'mail',
      };

      // Populate basic contact fields
      setFormData(prevData => ({
        ...prevData,
        firstName: contactData.firstname || prevData.firstName,
        middleNames: contactData.middlename || prevData.middleNames,
        lastName: contactData.lastname || prevData.lastName,
        birthName: contactData.vos_nomnaissance || prevData.birthName,
        email: contactData.emailaddress1 || prevData.email,
        usageName: contactData.vos_nomusage || prevData.usageName,
        socialInsuranceNumber: contactData.vos_nas || prevData.socialInsuranceNumber,
        biologicalSex: contactData.vos_sexebiologique ? biologicalSexMap[contactData.vos_sexebiologique] || prevData.biologicalSex : prevData.biologicalSex,
        gender: contactData.gendercode ? genderMap[contactData.gendercode] || prevData.gender : prevData.gender,
        birthDate: contactData.birthdate ? new Date(contactData.birthdate) : prevData.birthDate,
        nationality: contactData.vos_nationalite ? nationalityMap[contactData.vos_nationalite] || prevData.nationality : prevData.nationality,
        secondNationality: contactData.vos_doublenationalite ? nationalityMap[contactData.vos_doublenationalite] || prevData.secondNationality : prevData.secondNationality,
        communicationLanguage: contactData.vos_languecommunication ? languageMap[contactData.vos_languecommunication] || prevData.communicationLanguage : prevData.communicationLanguage,
        preferredContactMethod: contactData.preferredcontactmethodcode ? preferredContactMethodMap[contactData.preferredcontactmethodcode] || prevData.preferredContactMethod : prevData.preferredContactMethod,
        // Handle boolean fields - Dynamics returns true/false or 0/1
        allowEmail: contactData.donotemail !== undefined ? (contactData.donotemail === false || contactData.donotemail === 0) : prevData.allowEmail,
        allowPhone: contactData.donotphone !== undefined ? (contactData.donotphone === false || contactData.donotphone === 0) : prevData.allowPhone,
        allowPostalMail: contactData.donotpostalmail !== undefined ? (contactData.donotpostalmail === false || contactData.donotpostalmail === 0) : prevData.allowPostalMail,
      }));

      logger.debug('Populated basic contact fields:', {
        firstname: contactData.firstname,
        lastname: contactData.lastname,
        emailaddress1: contactData.emailaddress1,
        vos_nomusage: contactData.vos_nomusage,
        vos_sexebiologique: contactData.vos_sexebiologique,
        gendercode: contactData.gendercode,
      });

      // Populate addresses if available
      if (contactData.addresses && contactData.addresses.length > 0) {
        const convertedAddresses: Address[] = contactData.addresses.map((address, index) => ({
          id: address.customeraddressid || `addr-${index}`,
          type: address.addressnumber === 1 ? 'principale' : 'secondaire',
          addressLine1: address.line1 || '',
          addressLine2: address.line2 || '',
          city: address.city || '',
          province: address.stateorprovince || '',
          postalCode: address.postalcode || '',
          country: address.country || 'Canada',
          isCorrespondence: address.addressnumber === 1,
        }));

        setAddresses(convertedAddresses);
        logger.debug('Populated addresses:', convertedAddresses);
      } else {
        logger.debug('No addresses found in contactData');
      }

      // Populate phone numbers from contact-level fields (telephone1, mobilephone)
      const convertedPhones: Phone[] = [];
      if (contactData.telephone1) {
        convertedPhones.push({
          id: '1',
          type: 'principal',
          countryCode: 'CA',
          number: contactData.telephone1,
        });
      }
      if (contactData.mobilephone) {
        convertedPhones.push({
          id: '2',
          type: 'secondaire',
          countryCode: 'CA',
          number: contactData.mobilephone,
        });
      }

      if (convertedPhones.length > 0) {
        setPhones(convertedPhones);
        logger.debug('Populated phones:', convertedPhones);
      }
    }
  }, [contactData]);

  const content = {
    fr: {
      backButton: "Retour au tableau de bord familial",
      title: "Informations personnelles",
      titleSelf: "Mes informations personnelles",
      titleSpouse: "Informations personnelles de",
      titleChild: "Informations personnelles de",
      subtitle: "Complétez les informations personnelles pour poursuivre l'inscription.",
      subtitleSelf: "Complétez vos informations personnelles pour poursuivre votre inscription.",
      lockedBanner: "Ce membre possède son propre compte. Certaines données personnelles ne sont plus accessibles.",
      representativeNote: "Vous agissez en tant que représentante familiale.",
      relationships: {
        self: "Moi",
        spouse: "Conjoint",
        child: "Enfant",
      },
      personalDataStatuses: {
        complete: "Complètes",
        incomplete: "Incomplètes",
        locked: "Non accessibles",
      },
      
      // Section A: Identité civile
      sectionIdentity: "Identité civile",
      firstName: "Prénom",
      firstNamePlaceholder: "Votre prénom",
      middleNames: "Deuxième prénom ou prénoms additionnels",
      middleNamesPlaceholder: "Prénoms additionnels (facultatif)",
      lastName: "Nom de famille",
      lastNamePlaceholder: "Votre nom de famille",
      birthName: "Nom de naissance",
      birthNamePlaceholder: "Si différent du nom de famille",
      usageName: "Nom d'usage",
      usageNamePlaceholder: "Nom d'usage (facultatif)",
      birthDate: "Date de naissance",
      birthDatePlaceholder: "Sélectionnez votre date de naissance",
      biologicalSex: "Sexe biologique",
      biologicalSexFemale: "Féminin",
      biologicalSexMale: "Masculin",
      biologicalSexTooltipTitle: "Sexe biologique",
      biologicalSexTooltip: "Le sexe biologique correspond à vos caractéristiques physiques (ex. hormones, organes, chromosomes) telles que reconnues à la naissance. Cette information est utilisée uniquement pour certains soins médicaux ou analyses qui dépendent de caractéristiques biologiques.",
      gender: "Genre",
      genderFemale: "Féminin",
      genderMale: "Masculin",
      genderOther: "Autre / Non binaire",
      genderTooltipTitle: "Genre",
      genderTooltip: "Le genre correspond à la façon dont vous vous identifiez ou vous percevez (ex. féminin, masculin, non binaire). Cette information n'influence pas votre admissibilité à l'assurance maladie, mais permet d'assurer le respect de votre identité dans vos interactions.",
      
      // Section B: Informations légales
      sectionLegal: "Informations légales",
      socialInsuranceNumber: "Numéro d'assurance sociale (NAS)",
      socialInsuranceNumberPlaceholder: "000 000 000 (facultatif)",
      nationality: "Nationalité",
      nationalityPlaceholder: "Sélectionnez votre nationalité",
      secondNationality: "Double nationalité",
      secondNationalityPlaceholder: "Seconde nationalité (facultatif)",
      
      // Section C: Coordonnées
      sectionContact: "Coordonnées actuelles",
      addressesTitle: "Adresses",
      phonesTitle: "Numéros de téléphone",
      addressesHelp: "Ajoutez vos adresses et indiquez laquelle est votre adresse de correspondance",
      phonesHelp: "Ajoutez vos numéros de téléphone (principal et secondaires)",
      email: "Courriel",

      // Communication preferences
      communicationPreferences: "Préférences de communication",
      preferredContactMethod: "Méthode de contact préférée",
      preferredContactMethodAny: "Sans préférence",
      preferredContactMethodEmail: "Courrier électronique",
      preferredContactMethodPhone: "Téléphone",
      preferredContactMethodFax: "Télécopie",
      preferredContactMethodMail: "Courrier postal",
      communicationLanguage: "Langue de communication",
      communicationLanguageFr: "Français",
      communicationLanguageEn: "English",
      allowEmail: "Autoriser les courriels",
      allowPhone: "Autoriser les appels téléphoniques",
      allowPostalMail: "Autoriser le courrier postal",
      allow: "Autoriser",
      doNotAllow: "Ne pas autoriser",
      
      // Actions
      required: "obligatoire",
      optional: "facultatif",
      saveButton: "Enregistrer mes informations",
      saveButtonOther: "Enregistrer les informations",
      successMessage: "Vos informations personnelles ont été enregistrées avec succès.",
      successMessageOther: "Les informations personnelles ont été enregistrées avec succès.",
    },
    en: {
      backButton: "Back to Family Dashboard",
      title: "Personal Information",
      titleSelf: "My Personal Information",
      titleSpouse: "Personal Information for",
      titleChild: "Personal Information for",
      subtitle: "Complete personal information to continue registration.",
      subtitleSelf: "Complete your personal information to continue your registration.",
      lockedBanner: "This member has their own account. Some personal data is no longer accessible.",
      representativeNote: "You are acting as a family representative.",
      relationships: {
        self: "Me",
        spouse: "Spouse",
        child: "Child",
      },
      personalDataStatuses: {
        complete: "Complete",
        incomplete: "Incomplete",
        locked: "Not Accessible",
      },
      
      sectionIdentity: "Civil Identity",
      firstName: "First Name",
      firstNamePlaceholder: "Your first name",
      middleNames: "Middle Name(s)",
      middleNamesPlaceholder: "Additional names (optional)",
      lastName: "Last Name",
      lastNamePlaceholder: "Your last name",
      birthName: "Birth Name",
      birthNamePlaceholder: "If different from last name",
      usageName: "Common-use Name",
      usageNamePlaceholder: "Common-use name (optional)",
      birthDate: "Date of Birth",
      birthDatePlaceholder: "Select your date of birth",
      biologicalSex: "Biological Sex",
      biologicalSexFemale: "Female",
      biologicalSexMale: "Male",
      biologicalSexTooltipTitle: "Biological Sex",
      biologicalSexTooltip: "Biological sex refers to your physical characteristics (e.g., hormones, organs, chromosomes) as recognized at birth. This information is used only for certain medical care or analyses that depend on biological characteristics.",
      gender: "Gender",
      genderFemale: "Female",
      genderMale: "Male",
      genderOther: "Other / Non-binary",
      genderTooltipTitle: "Gender",
      genderTooltip: "Gender refers to how you identify or perceive yourself (e.g., feminine, masculine, non-binary). This information does not affect your eligibility for health insurance, but helps ensure respect for your identity in your interactions.",
      
      sectionLegal: "Legal Information",
      socialInsuranceNumber: "Social Insurance Number (SIN)",
      socialInsuranceNumberPlaceholder: "000 000 000 (optional)",
      nationality: "Nationality",
      nationalityPlaceholder: "Select your nationality",
      secondNationality: "Dual Nationality",
      secondNationalityPlaceholder: "Second nationality (optional)",
      
      sectionContact: "Current Contact Information",
      addressesTitle: "Addresses",
      phonesTitle: "Phone Numbers",
      addressesHelp: "Add your addresses and indicate which one is your correspondence address",
      phonesHelp: "Add your phone numbers (primary and secondary)",
      email: "Email",

      // Communication preferences
      communicationPreferences: "Communication Preferences",
      preferredContactMethod: "Preferred Contact Method",
      preferredContactMethodAny: "No preference",
      preferredContactMethodEmail: "Email",
      preferredContactMethodPhone: "Phone",
      preferredContactMethodFax: "Fax",
      preferredContactMethodMail: "Postal mail",
      communicationLanguage: "Communication Language",
      communicationLanguageFr: "Français",
      communicationLanguageEn: "English",
      allowEmail: "Allow emails",
      allowPhone: "Allow phone calls",
      allowPostalMail: "Allow postal mail",
      allow: "Allow",
      doNotAllow: "Do not allow",
      
      required: "required",
      optional: "optional",
      saveButton: "Save My Information",
      saveButtonOther: "Save Information",
      successMessage: "Your personal information has been saved successfully.",
      successMessageOther: "Personal information has been saved successfully.",
    },
  };

  const t = content[language];

  // Calculate LOA level based on external identities
  const loaLevel = contactData ? determineLOALevel(contactData.externalIdentities || []) : null;
  const loaDisplay = loaLevel ? getLOADisplay(loaLevel, language) : null;

  // Get title based on whether we're editing ourselves or another family member
  const getTitle = () => {
    if (isEditingSelf) {
      return t.titleSelf;
    }
    return t.title; // Generic title for editing other members
  };

  const getFullTitle = () => {
    if (isEditingSelf) {
      return t.titleSelf;
    }
    // For family members, show their name
    return `${t.title} - ${contactData?.firstname || ''} ${contactData?.lastname || ''}`;
  };

  const getSubtitle = () => {
    return isEditingSelf ? t.subtitleSelf : t.subtitle;
  };

  // Nationality list with diverse examples
  const nationalities = [
    { value: "MA", label: "Maroc / Morocco" },
    { value: "FR", label: "France" },
    { value: "DZ", label: "Algérie / Algeria" },
    { value: "TN", label: "Tunisie / Tunisia" },
    { value: "BR", label: "Brésil / Brazil" },
    { value: "CL", label: "Chili / Chile" },
    { value: "CI", label: "Côte d'Ivoire" },
    { value: "IN", label: "Inde / India" },
    { value: "PK", label: "Pakistan" },
    { value: "CN", label: "Chine / China" },
    { value: "JP", label: "Japon / Japan" },
    { value: "US", label: "États-Unis / United States" },
    { value: "GB", label: "Royaume-Uni / United Kingdom" },
    { value: "CA", label: "Canada" },
    { value: "MX", label: "Mexique / Mexico" },
    { value: "SN", label: "Sénégal / Senegal" },
    { value: "CM", label: "Cameroun / Cameroon" },
    { value: "EG", label: "Égypte / Egypt" },
    { value: "LB", label: "Liban / Lebanon" },
    { value: "VN", label: "Viêt Nam / Vietnam" },
  ].sort((a, b) => a.label.localeCompare(b.label));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Basic validation
    if (!formData.firstName || !formData.lastName || !formData.birthDate || !formData.biologicalSex || !formData.gender) {
      toast({
        variant: "destructive",
        title: language === "fr" ? "Erreur" : "Error",
        description: language === "fr"
          ? "Veuillez remplir tous les champs obligatoires."
          : "Please fill in all required fields.",
      });
      return;
    }

    // Check if user is authenticated and has contactId
    if (!contactIdToFetch) {
      toast({
        variant: "destructive",
        title: language === "fr" ? "Erreur" : "Error",
        description: language === "fr"
          ? "ID de contact non disponible."
          : "Contact ID not available.",
      });
      return;
    }

    logger.debug(`Saving personal information for contact ${contactIdToFetch}:`, formData);

    setIsSaving(true);

    try {
      // Map biologicalSex to the numeric values expected by Dynamics
      const sexeMapping: Record<string, number> = {
        'female': 951780000,
        'male': 951780001,
      };

      const genderMapping: Record<string, number> = {
        'female': 1,
        'male': 2,
        'other': 3,
      };

      // Map country codes back to Dynamics nationality codes
      const nationalityReverseMap: Record<string, number> = {
        'CA': 951780000,  // NATIONALITE.CANADIENNE
        'FR': 951780001,  // NATIONALITE.FRANCAISE
        'DZ': 951780002,  // NATIONALITE.ALGERIENNE
        'MA': 951780003,  // NATIONALITE.MAROCAINE
        'HT': 951780004,  // NATIONALITE.HAITIENNE
        'IN': 951780005,  // NATIONALITE.INDIENNE
        'IT': 951780006,  // NATIONALITE.ITALIENNE
        'MX': 951780007,  // NATIONALITE.MEXICAINE
        'GB': 951780008,  // NATIONALITE.BRITANNIQUE
        'CN': 951780009,  // NATIONALITE.CHINOISE
        'LB': 951780010,  // NATIONALITE.LIBANAISE
        'NG': 951780011,  // NATIONALITE.NIGERIANE
        'BR': 951780012,  // NATIONALITE.BRESILIENNE
        'PT': 951780013,  // NATIONALITE.PORTUGAISE
        'VN': 951780014,  // NATIONALITE.VIETNAMIENNE
        'UA': 951780015,  // NATIONALITE.UKRAINIENNE
        'ES': 951780016,  // NATIONALITE.ESPAGNOLE
        'TN': 951780017,  // NATIONALITE.TUNISIENNE
        'US': 951780018,  // NATIONALITE.ETATS_UNIS
      };

      // Map communication language back to Dynamics
      const languageReverseMap: Record<string, number> = {
        'en': 100000001,  // LANGUE_COMMUNICATION.ENGLISH
        'fr': 100000002,  // LANGUE_COMMUNICATION.FRANCAIS
      };

      // Map preferred contact method back to Dynamics
      const preferredContactMethodReverseMap: Record<string, number> = {
        'any': 1,
        'email': 2,
        'phone': 3,
        'fax': 4,
        'mail': 5,
      };

      // Prepare update payload
      const updatePayload: any = {
        contactId: contactIdToFetch,
        firstname: formData.firstName,
        middlename: formData.middleNames || undefined,
        lastname: formData.lastName,
        vos_nomnaissance: formData.birthName || undefined,
        emailaddress1: formData.email,
        vos_nomusage: formData.usageName || undefined,
        vos_nas: formData.socialInsuranceNumber || undefined,
        vos_sexebiologique: formData.biologicalSex ? sexeMapping[formData.biologicalSex] : undefined,
        gendercode: formData.gender ? genderMapping[formData.gender] : undefined,
        vos_nationalite: formData.nationality ? nationalityReverseMap[formData.nationality] : undefined,
        vos_doublenationalite: formData.secondNationality ? nationalityReverseMap[formData.secondNationality] : undefined,
        birthdate: formData.birthDate ? formData.birthDate.toISOString().split('T')[0] : undefined,
        telephone1: phones.length > 0 ? phones[0].number : undefined,
        mobilephone: phones.length > 1 ? phones[1].number : undefined,
        vos_languecommunication: formData.communicationLanguage ? languageReverseMap[formData.communicationLanguage] : undefined,
        preferredcontactmethodcode: formData.preferredContactMethod ? preferredContactMethodReverseMap[formData.preferredContactMethod] : undefined,
        donotemail: formData.allowEmail ? 0 : 1,
        donotphone: formData.allowPhone ? 0 : 1,
        donotpostalmail: formData.allowPostalMail ? 0 : 1,
      };

      // Add address data if available (map to address1_* and address2_* fields on contact)
      if (addresses.length > 0) {
        // Principal address (address1)
        updatePayload.addresses = [{
          addressnumber: 1,
          line1: addresses[0].addressLine1,
          line2: addresses[0].addressLine2,
          city: addresses[0].city,
          stateorprovince: addresses[0].province,
          postalcode: addresses[0].postalCode,
          country: addresses[0].country,
        } as any];

        // Secondary address (address2)
        if (addresses.length > 1) {
          updatePayload.addresses.push({
            addressnumber: 2,
            line1: addresses[1].addressLine1,
            line2: addresses[1].addressLine2,
            city: addresses[1].city,
            stateorprovince: addresses[1].province,
            postalcode: addresses[1].postalCode,
            country: addresses[1].country,
          } as any);
        }
      }

      await contactService.updateContactData(updatePayload);

      // Refetch contact data to get fresh data
      await refetch();

      // Success
      toast({
        title: language === "fr" ? "Succès" : "Success",
        description: isEditingSelf ? t.successMessage : t.successMessageOther,
      });

      // Navigate back to dashboard after a short delay
      setTimeout(() => {
        navigate("/dashboard");
      }, 1500);
    } catch (error) {
      logger.error('Failed to save contact data:', error);
      toast({
        variant: "destructive",
        title: language === "fr" ? "Erreur" : "Error",
        description: language === "fr"
          ? "Impossible d'enregistrer les informations. Veuillez réessayer."
          : "Failed to save information. Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Show loading screen while fetching contact data
  if (isLoadingContactData) {
    return <LoadingScreen />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        customTitle={{
          fr: "Régie de l'assurance maladie",
          en: "Quebec Health Insurance Board",
        }}
      />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Back button */}
          <Button
            variant="ghost"
            onClick={() => navigate("/dashboard")}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t.backButton}
          </Button>

          {/* Member Identity Card */}
          <Card className="border-primary/20 bg-card">
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="w-8 h-8 text-primary" />
                </div>
                <div className="flex-1 space-y-3">
                  <div>
                    <h1 className="text-2xl font-bold text-foreground">
                      {getFullTitle()}
                    </h1>
                    {!isEditingSelf && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {language === 'fr' ? 'Membre de la famille' : 'Family member'}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 flex-wrap">
                    {loaDisplay && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Badge variant="secondary" className="gap-1 cursor-help">
                              <Shield className="w-3 h-3" />
                              {loaDisplay.badge}
                            </Badge>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            <p className="text-sm">{loaDisplay.tooltip}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                    {!isEditingSelf && (
                      <Badge variant="outline" className="gap-1">
                        <Shield className="w-3 h-3" />
                        {t.representativeNote}
                      </Badge>
                    )}
                  </div>

                  <p className="text-sm text-muted-foreground">
                    {getSubtitle()}
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {/* Representative Acting On Behalf Alert */}
          {!isEditingSelf && isCurrentUserRep && contactData && (
            <Alert className="border-primary bg-primary/10">
              <Shield className="h-4 w-4 text-primary" />
              <AlertDescription className="text-foreground font-medium">
                {language === 'fr'
                  ? `Vous agissez en tant que représentant familial sur le compte de ${contactData.firstname || ''} ${contactData.lastname || ''}`.trim()
                  : `You are acting as a family representative on behalf of ${contactData.firstname || ''} ${contactData.lastname || ''}`.trim()
                }
              </AlertDescription>
            </Alert>
          )}

          {/* Locked Data Banner */}
          {isReadOnly && (
            <Alert className="border-warning bg-warning/10">
              <AlertCircle className="h-4 w-4 text-warning" />
              <AlertDescription className="text-foreground">
                {t.lockedBanner}
              </AlertDescription>
            </Alert>
          )}

          {/* Read-only Summary Section - Merged Identity and Legal Info */}
          <div className="bg-card rounded-lg p-6 border border-border">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
              <User className="w-5 h-5 text-primary" />
              {language === 'fr' ? 'Résumé de l\'identité' : 'Identity Summary'}
            </h2>

            <div className="space-y-6">
              {/* Personal Identity */}
              <div>
                <h3 className="text-sm font-semibold text-muted-foreground mb-3">{t.sectionIdentity}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div>
                    <Label className="text-xs text-muted-foreground">{t.firstName}</Label>
                    <p className="text-sm font-medium mt-1">{formData.firstName || '—'}</p>
                  </div>
                  {formData.middleNames && (
                    <div>
                      <Label className="text-xs text-muted-foreground">{t.middleNames}</Label>
                      <p className="text-sm font-medium mt-1">{formData.middleNames}</p>
                    </div>
                  )}
                  <div>
                    <Label className="text-xs text-muted-foreground">{t.lastName}</Label>
                    <p className="text-sm font-medium mt-1">{formData.lastName || '—'}</p>
                  </div>
                  {formData.birthName && (
                    <div>
                      <Label className="text-xs text-muted-foreground">{t.birthName}</Label>
                      <p className="text-sm font-medium mt-1">{formData.birthName}</p>
                    </div>
                  )}
                  {formData.usageName && (
                    <div>
                      <Label className="text-xs text-muted-foreground">{t.usageName}</Label>
                      <p className="text-sm font-medium mt-1">{formData.usageName}</p>
                    </div>
                  )}
                  <div>
                    <Label className="text-xs text-muted-foreground">{t.birthDate}</Label>
                    <p className="text-sm font-medium mt-1">
                      {formData.birthDate ? format(formData.birthDate, "PPP", { locale: language === "fr" ? fr : undefined }) : '—'}
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Label className="text-xs text-muted-foreground">{t.biologicalSex}</Label>
                      <TooltipProvider>
                        <Tooltip open={biologicalSexTooltipOpen} onOpenChange={setBiologicalSexTooltipOpen}>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex items-center"
                              aria-label={t.biologicalSexTooltipTitle}
                              onClick={() => setBiologicalSexTooltipOpen(!biologicalSexTooltipOpen)}
                            >
                              <Info className="h-3 w-3 text-muted-foreground hover:text-foreground transition-colors" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            <p className="font-semibold mb-1">{t.biologicalSexTooltipTitle}</p>
                            <p className="text-sm">{t.biologicalSexTooltip}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <p className="text-sm font-medium">
                      {formData.biologicalSex === 'female' ? t.biologicalSexFemale :
                       formData.biologicalSex === 'male' ? t.biologicalSexMale : '—'}
                    </p>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Label className="text-xs text-muted-foreground">{t.gender}</Label>
                      <TooltipProvider>
                        <Tooltip open={genderTooltipOpen} onOpenChange={setGenderTooltipOpen}>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex items-center"
                              aria-label={t.genderTooltipTitle}
                              onClick={() => setGenderTooltipOpen(!genderTooltipOpen)}
                            >
                              <Info className="h-3 w-3 text-muted-foreground hover:text-foreground transition-colors" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            <p className="font-semibold mb-1">{t.genderTooltipTitle}</p>
                            <p className="text-sm">{t.genderTooltip}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <p className="text-sm font-medium">
                      {formData.gender === 'female' ? t.genderFemale :
                       formData.gender === 'male' ? t.genderMale :
                       formData.gender === 'other' ? t.genderOther : '—'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Legal Information */}
              <div className="pt-4 border-t border-border">
                <h3 className="text-sm font-semibold text-muted-foreground mb-3">{t.sectionLegal}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  {formData.socialInsuranceNumber && (
                    <div>
                      <Label className="text-xs text-muted-foreground">{t.socialInsuranceNumber}</Label>
                      <p className="text-sm font-medium mt-1">{formData.socialInsuranceNumber}</p>
                    </div>
                  )}
                  <div>
                    <Label className="text-xs text-muted-foreground">{t.nationality}</Label>
                    <p className="text-sm font-medium mt-1">
                      {nationalities.find(n => n.value === formData.nationality)?.label || '—'}
                    </p>
                  </div>
                  {formData.secondNationality && (
                    <div>
                      <Label className="text-xs text-muted-foreground">{t.secondNationality}</Label>
                      <p className="text-sm font-medium mt-1">
                        {nationalities.find(n => n.value === formData.secondNationality)?.label || '—'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Editable Contact Information Form */}
          <form onSubmit={handleSubmit} className="space-y-6">

            {/* Section C: Coordonnées */}
            <div className="bg-card rounded-lg p-6 border border-border">
              <h2 className="text-xl font-semibold mb-6">{t.sectionContact}</h2>
              
              <div className="space-y-6">
                {/* Addresses Section */}
                <div className="space-y-4">
                  <Label className="text-base font-semibold">{t.addressesTitle}</Label>
                  <p className="text-sm text-muted-foreground">{t.addressesHelp}</p>
                  <AddressTable addresses={addresses} onAddressesChange={setAddresses} />
                </div>

                {/* Phone Numbers Section */}
                <div className="pt-6 border-t border-border space-y-4">
                  <Label className="text-base font-semibold">{t.phonesTitle}</Label>
                  <p className="text-sm text-muted-foreground">{t.phonesHelp}</p>
                  <PhoneTable phones={phones} onPhonesChange={setPhones} autoSetCountry={formData.nationality} />
                </div>

                {/* Email Section */}
                <div className="pt-6 border-t border-border space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">{t.email}</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      readOnly={isReadOnly}
                      className={isReadOnly ? "bg-muted cursor-not-allowed" : ""}
                    />
                  </div>
                </div>

                {/* Communication Preferences Section */}
                <div className="pt-6 border-t border-border space-y-4">
                  <h3 className="text-lg font-semibold">{t.communicationPreferences}</h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Preferred Contact Method */}
                    <div className="space-y-2">
                      <Label htmlFor="preferredContactMethod">
                        {t.preferredContactMethod}
                      </Label>
                      <Select
                        value={formData.preferredContactMethod}
                        onValueChange={(value) => setFormData({ ...formData, preferredContactMethod: value })}
                        disabled={isReadOnly}
                      >
                        <SelectTrigger id="preferredContactMethod">
                          <SelectValue placeholder={t.preferredContactMethodAny} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="any">{t.preferredContactMethodAny}</SelectItem>
                          <SelectItem value="email">{t.preferredContactMethodEmail}</SelectItem>
                          <SelectItem value="phone">{t.preferredContactMethodPhone}</SelectItem>
                          <SelectItem value="fax">{t.preferredContactMethodFax}</SelectItem>
                          <SelectItem value="mail">{t.preferredContactMethodMail}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Communication Language */}
                    <div className="space-y-2">
                      <Label htmlFor="communicationLanguage">
                        {t.communicationLanguage}
                      </Label>
                      <Select
                        value={formData.communicationLanguage}
                        onValueChange={(value) => setFormData({ ...formData, communicationLanguage: value })}
                        disabled={isReadOnly}
                      >
                        <SelectTrigger id="communicationLanguage">
                          <SelectValue placeholder={t.communicationLanguageFr} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="en">{t.communicationLanguageEn}</SelectItem>
                          <SelectItem value="fr">{t.communicationLanguageFr}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Allow/Disallow Communication Channels */}
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="allowEmail">{t.allowEmail}</Label>
                      <RadioGroup
                        value={formData.allowEmail ? "allow" : "disallow"}
                        onValueChange={(value) => setFormData({ ...formData, allowEmail: value === "allow" })}
                        className="flex flex-row space-x-4"
                        disabled={isReadOnly}
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="allow" id="allowEmail-yes" disabled={isReadOnly} />
                          <Label htmlFor="allowEmail-yes" className="font-normal cursor-pointer">
                            {t.allow}
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="disallow" id="allowEmail-no" disabled={isReadOnly} />
                          <Label htmlFor="allowEmail-no" className="font-normal cursor-pointer">
                            {t.doNotAllow}
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="allowPhone">{t.allowPhone}</Label>
                      <RadioGroup
                        value={formData.allowPhone ? "allow" : "disallow"}
                        onValueChange={(value) => setFormData({ ...formData, allowPhone: value === "allow" })}
                        className="flex flex-row space-x-4"
                        disabled={isReadOnly}
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="allow" id="allowPhone-yes" disabled={isReadOnly} />
                          <Label htmlFor="allowPhone-yes" className="font-normal cursor-pointer">
                            {t.allow}
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="disallow" id="allowPhone-no" disabled={isReadOnly} />
                          <Label htmlFor="allowPhone-no" className="font-normal cursor-pointer">
                            {t.doNotAllow}
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="allowPostalMail">{t.allowPostalMail}</Label>
                      <RadioGroup
                        value={formData.allowPostalMail ? "allow" : "disallow"}
                        onValueChange={(value) => setFormData({ ...formData, allowPostalMail: value === "allow" })}
                        className="flex flex-row space-x-4"
                        disabled={isReadOnly}
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="allow" id="allowPostalMail-yes" disabled={isReadOnly} />
                          <Label htmlFor="allowPostalMail-yes" className="font-normal cursor-pointer">
                            {t.allow}
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="disallow" id="allowPostalMail-no" disabled={isReadOnly} />
                          <Label htmlFor="allowPostalMail-no" className="font-normal cursor-pointer">
                            {t.doNotAllow}
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            {!isReadOnly && (
              <div className="flex justify-end">
                <Button type="submit" size="lg" className="w-full md:w-auto" disabled={isSaving}>
                  {isSaving
                    ? (language === "fr" ? "Enregistrement..." : "Saving...")
                    : (isEditingSelf ? t.saveButton : t.saveButtonOther)
                  }
                </Button>
              </div>
            )}
          </form>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default PersonalInformation;
