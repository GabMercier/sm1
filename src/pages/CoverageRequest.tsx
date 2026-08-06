import { useState, useEffect } from "react";
import React from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { LoadingScreen } from "@/components/LoadingScreen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/hooks/use-auth";
import { useContactData } from "@/hooks/use-contact-data";
import { FamilyMemberTable } from "@/components/FamilyMemberTable";
import { PersonDocumentUpload, UploadedDocument } from "@/components/PersonDocumentUpload";
import { Stepper } from "@/components/ui/stepper";
import { AddressTable, Address } from "@/components/AddressTable";
import { PhoneTable, Phone } from "@/components/PhoneTable";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { format } from "date-fns";
import { fr, enCA } from "date-fns/locale";
import { CalendarIcon, Info, Save, Send, Clock, AlertTriangle, ChevronLeft, ChevronRight, CheckCircle, Mail, Upload, Eye, Pencil, Trash2, ChevronDown, AlertCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { logger } from "@/lib/logger";
import { toast } from "@/hooks/use-toast";
import { demandeService } from "@/services/demandeService";
import { contactService } from "@/services/contactService";
import { uploadMemberDocuments, generateUploadBatchId } from "@/services/documentService";
import type { FamilyMemberContactMapping } from "@/types/demande";

interface FamilyMember {
  id: string; // Contact ID (vos_contact)
  membrefamilleId?: string; // vos_membrefamilleid - needed for updates
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth: Date | undefined;
  familyRole: string;
  isFamilyRepresentative?: boolean;
  dataStatus?: "complete" | "incomplete";
  role?: string;
}

const CoverageRequest = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();

  // Get authenticated user and contact data
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const {
    contactData,
    isLoading: isLoadingContactData,
    isError: isContactDataError
  } = useContactData(user?.contactId, isAuthenticated);

  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [isSaving, setIsSaving] = useState(false); // Loading state for "Suivant" button
  const [isCreatingFamille, setIsCreatingFamille] = useState(false);
  const [demandeId, setDemandeId] = useState<string>("");
  const [familleExists, setFamilleExists] = useState(false);
  const [familleId, setFamilleId] = useState<string>("");

  // Form state - Step 1: Identity (Personal Data)
  const [firstName, setFirstName] = useState("");
  const [middleNames, setMiddleNames] = useState("");
  const [lastName, setLastName] = useState("");
  const [birthName, setBirthName] = useState("");
  const [usageName, setUsageName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState<Date>();
  const [biologicalSex, setBiologicalSex] = useState("");
  const [gender, setGender] = useState("");
  const [sin, setSin] = useState("");
  const [nationality, setNationality] = useState("");
  const [secondNationality, setSecondNationality] = useState("");
  const [passportUploaded, setPassportUploaded] = useState(false);

  // Form state - Step 2: Contact (Personal Data)
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [phones, setPhones] = useState<Phone[]>([]);
  const [email, setEmail] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");

  // Form state - Step 3: Family (RAMQ Case)
  const [includeFamily, setIncludeFamily] = useState<string>("no");
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  
  // Personal information for each family member
  const [familyMembersPersonalInfo, setFamilyMembersPersonalInfo] = useState<Record<string, {
    firstName: string;
    middleNames: string;
    lastName: string;
    birthName: string;
    usageName: string;
    dateOfBirth: Date | undefined;
    biologicalSex: string;
    gender: string;
    sin: string;
    nationality: string;
    secondNationality: string;
    addresses: Address[];
    phones: Phone[];
    email: string;
  }>>({});
  
  // Collapsible state for family member forms
  const [expandedMembers, setExpandedMembers] = useState<Record<string, boolean>>({});

  // Family member contact ID mappings (returned from createFamille Flow)
  const [familyMemberContactMappings, setFamilyMemberContactMappings] = useState<FamilyMemberContactMapping[]>([]);

  // Form state - Step 4: Documents (RAMQ Case)
  const [personDocuments, setPersonDocuments] = useState<Record<string, UploadedDocument[]>>({
    anisa: []
  });
  const [uploadBatchId] = useState<string>(generateUploadBatchId());

  // Form state - Step 5: Consent
  const [consent, setConsent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmationNumbers, setConfirmationNumbers] = useState<string[]>([]);

  // Documents completion tracking
  const [allRequiredDocsUploaded, setAllRequiredDocsUploaded] = useState(false);


  const content = {
    fr: {
      title: "Formulaire de pré-inscription à l'assurance maladie",
      subtitle: "Compte invité (LOA1) – Identité non vérifiée",
      breadcrumb: "Accueil → Tableau de bord → Demande de couverture",
      loaWarning: "Votre identité n'a pas encore été vérifiée. Vous pourrez la confirmer ultérieurement via le Service d'authentification gouvernementale (SAG).",
      
      // Stepper
      step1: "Identité",
      step2: "Coordonnées",
      step3: "Famille",
      step4: "Documents",
      step5: "Confirmation",
      
      // Step 1: Identité civile
      section1Title: "Identité civile",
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
      dateOfBirth: "Date de naissance",
      dateOfBirthPlaceholder: "Sélectionnez votre date de naissance",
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
      
      // Informations légales
      sectionLegal: "Informations légales",
      sin: "Numéro d'assurance sociale (NAS)",
      sinPlaceholder: "000 000 000 (facultatif)",
      nationality: "Nationalité",
      nationalityPlaceholder: "Sélectionnez votre nationalité",
      secondNationality: "Double nationalité",
      secondNationalityPlaceholder: "Seconde nationalité (facultatif)",
      
      // Step 2: Coordonnées
      section2Title: "Coordonnées actuelles",
      addressesTitle: "Adresses",
      phonesTitle: "Numéros de téléphone",
      contactHelp: "Assurez-vous que vos coordonnées sont exactes pour recevoir vos communications RAMQ",
      addressesHelp: "Ajoutez vos adresses et indiquez laquelle est votre adresse de correspondance",
      phonesHelp: "Ajoutez vos numéros de téléphone (principal et secondaires)",
      email: "Courriel",
      
      // Step 3
      section3Title: "Regroupement familial",
      includeFamilyQuestion: "Souhaitez-vous inclure votre famille dans cette demande ?",
      yes: "Oui",
      no: "Non",
      familyMemberPersonalInfoTitle: "Informations personnelles de",
      
      // Personal Information sections for family
      sectionIdentity: "Identité civile",
      firstNameFamily: "Prénom",
      firstNamePlaceholderFamily: "Prénom du membre",
      middleNamesFamily: "Prénoms additionnels",
      middleNamesPlaceholderFamily: "Prénoms additionnels (facultatif)",
      lastNameFamily: "Nom de famille",
      lastNamePlaceholderFamily: "Nom de famille",
      birthNameFamily: "Nom de naissance",
      birthNamePlaceholderFamily: "Si différent du nom de famille (facultatif)",
      usageNameFamily: "Nom d'usage",
      usageNamePlaceholderFamily: "Nom d'usage (facultatif)",
      dateOfBirthFamily: "Date de naissance",
      dateOfBirthPlaceholderFamily: "Sélectionnez la date de naissance",
      biologicalSexFamily: "Sexe biologique",
      biologicalSexFemaleFamily: "Féminin",
      biologicalSexMaleFamily: "Masculin",
      biologicalSexTooltipTitleFamily: "Sexe biologique",
      biologicalSexTooltipFamily: "Le sexe biologique correspond aux caractéristiques physiques reconnues à la naissance.",
      genderFamily: "Genre",
      genderFemaleFamily: "Féminin",
      genderMaleFamily: "Masculin",
      genderOtherFamily: "Autre / Non binaire",
      genderTooltipTitleFamily: "Genre",
      genderTooltipFamily: "Le genre correspond à la façon dont la personne s'identifie.",
      
      sectionLegalFamily: "Informations légales",
      sinFamily: "Numéro d'assurance sociale (NAS)",
      sinPlaceholderFamily: "000 000 000 (facultatif)",
      nationalityFamily: "Nationalité",
      nationalityPlaceholderFamily: "Sélectionnez la nationalité",
      secondNationalityFamily: "Double nationalité",
      secondNationalityPlaceholderFamily: "Seconde nationalité (facultatif)",
      
      sectionContactFamily: "Coordonnées",
      addressesTitleFamily: "Adresses",
      phonesTitleFamily: "Numéros de téléphone",
      emailFamily: "Courriel",
      
      // Step 4
      section4Title: "Documents requis pour votre demande",
      documentsIntro: "Téléversez les documents nécessaires pour traiter votre inscription. Les fichiers doivent être lisibles, complets et en format PDF, JPG ou PNG. Une traduction officielle est requise si vos documents ne sont pas en français ou en anglais.",
      documentsFor: "Documents pour",
      actingOnBehalf: "agit pour le compte de sa famille",
      uploadingFor: "Téléversement pour",
      docCsq: "Photocopie du certificat de sélection du Québec (CSQ)",
      docCsqHelp: "Obligatoire - Certificat de sélection du Québec",
      docIntroLetter: "Lettre d'introduction",
      docIntroLetterHelp: "Obligatoire - Lettre d'approbation de principe",
      docPassport: "Passeport",
      docPassportHelp: "Obligatoire - Document d'identité",
      docBirthCertificate: "Certificat de naissance",
      docBirthCertificateHelp: "Obligatoire - Acte de naissance pour les mineurs",
      docOther: "Autres documents",
      docOtherHelp: "Facultatif - Documents complémentaires",
      processingTime: "Le traitement des documents peut prendre jusqu'à 24 h",
      minorLabel: "Mineur",
      documentTableName: "Document",
      documentTableStatus: "Statut",
      documentTableNumber: "Numéro du document",
      documentTableActions: "Actions",
      statusUploaded: "Téléversé",
      statusPending: "En attente",
      actionUpload: "Téléverser",
      actionView: "Consulter",
      actionEdit: "Modifier",
      actionDelete: "Supprimer",
      uploadDialogTitle: "Téléverser un document",
      uploadDialogDescription: "Sélectionnez un fichier à téléverser pour",
      allDocsComplete: "Tous les documents obligatoires sont téléversés !",
      allDocsCompleteDesc: "Votre dossier documentaire est complet. Vous pouvez passer à l'étape suivante.",
      
      // Step 5
      section5Title: "Confirmation de soumission",
      summaryTitle: "Résumé de votre demande",
      personalInfo: "Informations personnelles",
      phone: "Numéro de téléphone",
      phonePlaceholder: "Numéro de téléphone",
      contactInfo: "Coordonnées",
      familyInfo: "Membres de la famille",
      documentsInfo: "Documents téléversés",
      consentText: "Je certifie que les renseignements fournis sont exacts et j'autorise la RAMQ à utiliser mes informations pour traiter ma demande.",
      
      // Actions
      saveDraft: "Enregistrer en brouillon",
      previous: "Précédent",
      next: "Suivant",
      submit: "Soumettre ma demande",
      documentsRequired: "Tous les documents obligatoires doivent être téléversés et avoir au moins le statut 'à valider' pour continuer.",
      lastSaved: "Enregistré il y a",
      minutes: "minutes",
      pickDate: "Choisir une date",
      
      // Errors
      errorTitle: "Certains champs doivent être corrigés",
      required: "Ce champ est obligatoire",
      invalidPostalCode: "Format de code postal invalide (ex: H1A 1A1)",
      invalidPhone: "Format de téléphone invalide",
      invalidSIN: "Format de NAS invalide (999 999 999)",
      consentRequired: "Vous devez accepter les conditions",
      draftSaved: "Brouillon enregistré avec succès",
      
      // Nationalities
      nationalities: {
        canadian: "Canadienne",
        french: "Française",
        algerian: "Algérienne",
        moroccan: "Marocaine",
        haitian: "Haïtienne",
        indian: "Indienne",
        italian: "Italienne",
        mexican: "Mexicaine",
        british: "Britannique",
        chinese: "Chinoise",
        lebanese: "Libanaise",
        nigerian: "Nigériane",
        brazilian: "Brésilienne",
        portuguese: "Portugaise",
        vietnamese: "Vietnamienne",
        ukrainian: "Ukrainienne",
        spanish: "Espagnole",
        tunisian: "Tunisienne",
        american: "États-Unis",
      },
      
      // Family Role options (Rôle dans la famille)
      familyRoleOptions: {
        parent: "Parent",
        child: "Enfant",
        legalGuardian: "Tuteur légal",
        authorizedRepresentative: "Représentant autorisé",
        parentSpouse: "Conjoint du parent",
      },
      familyRepresentative: "Représentant familiale",
      familyRepresentativeHelp: "Cette personne peut agir au nom de la famille",
    },
    en: {
      title: "Health Insurance Pre-Registration Form",
      subtitle: "Guest Account (LOA1) – Identity Not Verified",
      breadcrumb: "Home → Dashboard → Coverage Application",
      loaWarning: "Your identity has not yet been verified. You will be able to confirm it later through the Government Authentication Service (SAG).",
      
      // Stepper
      step1: "Identity",
      step2: "Contact",
      step3: "Family",
      step4: "Documents",
      step5: "Confirmation",
      
      // Step 1: Civil Identity
      section1Title: "Civil Identity",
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
      dateOfBirth: "Date of Birth",
      dateOfBirthPlaceholder: "Select your date of birth",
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
      
      // Legal Information
      sectionLegal: "Legal Information",
      sin: "Social Insurance Number (SIN)",
      sinPlaceholder: "000 000 000 (optional)",
      nationality: "Nationality",
      nationalityPlaceholder: "Select your nationality",
      secondNationality: "Dual Nationality",
      secondNationalityPlaceholder: "Second nationality (optional)",
      
      // Step 2: Contact Information
      section2Title: "Current Contact Information",
      addressesTitle: "Addresses",
      phonesTitle: "Phone Numbers",
      contactHelp: "Make sure your contact information is accurate to receive your RAMQ communications",
      addressesHelp: "Add your addresses and indicate which one is your correspondence address",
      phonesHelp: "Add your phone numbers (primary and secondary)",
      email: "Email",
      
      // Step 3
      section3Title: "Family Grouping",
      includeFamilyQuestion: "Do you want to include your family in this application?",
      yes: "Yes",
      no: "No",
      familyMemberPersonalInfoTitle: "Personal Information for",
      
      // Personal Information sections for family
      sectionIdentity: "Civil Identity",
      firstNameFamily: "First Name",
      firstNamePlaceholderFamily: "Member's first name",
      middleNamesFamily: "Middle Names",
      middleNamesPlaceholderFamily: "Additional names (optional)",
      lastNameFamily: "Last Name",
      lastNamePlaceholderFamily: "Last name",
      birthNameFamily: "Birth Name",
      birthNamePlaceholderFamily: "If different from last name (optional)",
      usageNameFamily: "Common-use Name",
      usageNamePlaceholderFamily: "Common-use name (optional)",
      dateOfBirthFamily: "Date of Birth",
      dateOfBirthPlaceholderFamily: "Select date of birth",
      biologicalSexFamily: "Biological Sex",
      biologicalSexFemaleFamily: "Female",
      biologicalSexMaleFamily: "Male",
      biologicalSexTooltipTitleFamily: "Biological Sex",
      biologicalSexTooltipFamily: "Biological sex refers to physical characteristics recognized at birth.",
      genderFamily: "Gender",
      genderFemaleFamily: "Female",
      genderMaleFamily: "Male",
      genderOtherFamily: "Other / Non-binary",
      genderTooltipTitleFamily: "Gender",
      genderTooltipFamily: "Gender refers to how the person identifies.",
      
      sectionLegalFamily: "Legal Information",
      sinFamily: "Social Insurance Number (SIN)",
      sinPlaceholderFamily: "000 000 000 (optional)",
      nationalityFamily: "Nationality",
      nationalityPlaceholderFamily: "Select nationality",
      secondNationalityFamily: "Dual Nationality",
      secondNationalityPlaceholderFamily: "Second nationality (optional)",
      
      sectionContactFamily: "Contact Information",
      addressesTitleFamily: "Addresses",
      phonesTitleFamily: "Phone Numbers",
      emailFamily: "Email",
      
      // Step 4
      section4Title: "Required Documents",
      documentsIntro: "Upload the necessary documents to process your registration. Files must be readable, complete, and in PDF, JPG, or PNG format. An official translation is required if your documents are not in French or English.",
      documentsFor: "Documents for",
      actingOnBehalf: "is acting on behalf of their family",
      uploadingFor: "Uploading for",
      docCsq: "Quebec Selection Certificate (CSQ) photocopy",
      docCsqHelp: "Required - Quebec Selection Certificate",
      docIntroLetter: "Introduction Letter",
      docIntroLetterHelp: "Required - Letter of approval in principle",
      docPassport: "Passport",
      docPassportHelp: "Required - Identity document",
      docBirthCertificate: "Birth Certificate",
      docBirthCertificateHelp: "Required - Birth certificate for minors",
      docOther: "Other documents",
      docOtherHelp: "Optional - Additional documents",
      processingTime: "Document processing may take up to 24 hours",
      minorLabel: "Minor",
      documentTableName: "Document",
      documentTableStatus: "Status",
      documentTableNumber: "Document Number",
      documentTableActions: "Actions",
      statusUploaded: "Uploaded",
      statusPending: "Pending",
      actionUpload: "Upload",
      actionView: "View",
      actionEdit: "Edit",
      actionDelete: "Delete",
      uploadDialogTitle: "Upload Document",
      uploadDialogDescription: "Select a file to upload for",
      allDocsComplete: "All required documents uploaded!",
      allDocsCompleteDesc: "Your document file is complete. You can proceed to the next step.",
      
      // Step 5
      section5Title: "Submission Confirmation",
      summaryTitle: "Summary of Your Application",
      personalInfo: "Personal Information",
      phone: "Phone Number",
      phonePlaceholder: "Phone number",
      contactInfo: "Contact Information",
      familyInfo: "Family Members",
      documentsInfo: "Uploaded Documents",
      consentText: "I certify that the information provided is accurate and I authorize RAMQ to use my information to process my application.",
      
      // Actions
      saveDraft: "Save Draft",
      previous: "Previous",
      next: "Next",
      submit: "Submit My Application",
      documentsRequired: "All required documents must be uploaded and have at least 'pending confirmation' status to continue.",
      lastSaved: "Saved",
      minutes: "minutes ago",
      pickDate: "Pick a date",
      
      // Errors
      errorTitle: "Some fields need to be corrected",
      required: "This field is required",
      invalidPostalCode: "Invalid postal code format (e.g., H1A 1A1)",
      invalidPhone: "Invalid phone format",
      invalidSIN: "Invalid SIN format (999 999 999)",
      consentRequired: "You must accept the terms",
      draftSaved: "Draft saved successfully",
      
      // Nationalities
      nationalities: {
        canadian: "Canadian",
        french: "French",
        algerian: "Algerian",
        moroccan: "Moroccan",
        haitian: "Haitian",
        indian: "Indian",
        italian: "Italian",
        mexican: "Mexican",
        british: "British",
        chinese: "Chinese",
        lebanese: "Lebanese",
        nigerian: "Nigerian",
        brazilian: "Brazilian",
        portuguese: "Portuguese",
        vietnamese: "Vietnamese",
        ukrainian: "Ukrainian",
        spanish: "Spanish",
        tunisian: "Tunisian",
        american: "American",
      },
      
      // Family Role options (Rôle dans la famille)
      familyRoleOptions: {
        parent: "Parent",
        child: "Child",
        legalGuardian: "Legal Guardian",
        authorizedRepresentative: "Authorized Representative",
        parentSpouse: "Parent's Spouse",
      },
      familyRepresentative: "Family Representative",
      familyRepresentativeHelp: "This person can act on behalf of the family",
    },
  };

  const t = content[language];

  const steps = [
    { number: 1, title: t.step1, completed: currentStep > 1, active: currentStep === 1 },
    { number: 2, title: t.step2, completed: currentStep > 2, active: currentStep === 2 },
    { number: 3, title: t.step3, completed: currentStep > 3, active: currentStep === 3 },
    { number: 4, title: t.step4, completed: currentStep > 4, active: currentStep === 4 },
    { number: 5, title: t.step5, completed: currentStep > 5, active: currentStep === 5 },
  ];

  // Populate form fields with contact data when loaded
  useEffect(() => {
    if (contactData) {
      logger.debug('Populating form with contact data');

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

      // Map Dynamics nationality codes to nationality keys (matching t.nationalities object)
      const nationalityMap: Record<number, string> = {
        951780000: 'canadian',     // NATIONALITE.CANADIENNE
        951780001: 'french',       // NATIONALITE.FRANCAISE
        951780002: 'algerian',     // NATIONALITE.ALGERIENNE
        951780003: 'moroccan',     // NATIONALITE.MAROCAINE
        951780004: 'haitian',      // NATIONALITE.HAITIENNE
        951780005: 'indian',       // NATIONALITE.INDIENNE
        951780006: 'italian',      // NATIONALITE.ITALIENNE
        951780007: 'mexican',      // NATIONALITE.MEXICAINE
        951780008: 'british',      // NATIONALITE.BRITANNIQUE
        951780009: 'chinese',      // NATIONALITE.CHINOISE
        951780010: 'lebanese',     // NATIONALITE.LIBANAISE
        951780011: 'nigerian',     // NATIONALITE.NIGERIANE
        951780012: 'brazilian',    // NATIONALITE.BRESILIENNE
        951780013: 'portuguese',   // NATIONALITE.PORTUGAISE
        951780014: 'vietnamese',   // NATIONALITE.VIETNAMIENNE
        951780015: 'ukrainian',    // NATIONALITE.UKRAINIENNE
        951780016: 'spanish',      // NATIONALITE.ESPAGNOLE
        951780017: 'tunisian',     // NATIONALITE.TUNISIENNE
        951780018: 'american',     // NATIONALITE.ETATS_UNIS
      };

      // Step 1: Identity fields
      if (contactData.firstname) setFirstName(contactData.firstname);
      if (contactData.middlename) setMiddleNames(contactData.middlename);
      if (contactData.lastname) setLastName(contactData.lastname);
      if (contactData.vos_nomnaissance) setBirthName(contactData.vos_nomnaissance);
      if (contactData.vos_nomusage) setUsageName(contactData.vos_nomusage);
      if (contactData.vos_nas) setSin(contactData.vos_nas);
      if (contactData.birthdate) setDateOfBirth(new Date(contactData.birthdate));
      if (contactData.vos_sexebiologique) {
        const mappedSex = biologicalSexMap[contactData.vos_sexebiologique];
        if (mappedSex) setBiologicalSex(mappedSex);
      }
      if (contactData.gendercode) {
        const mappedGender = genderMap[contactData.gendercode];
        if (mappedGender) setGender(mappedGender);
      }
      if (contactData.vos_nationalite) {
        const mappedNationality = nationalityMap[contactData.vos_nationalite];
        if (mappedNationality) setNationality(mappedNationality);
      }
      if (contactData.vos_doublenationalite) {
        const mappedSecondNationality = nationalityMap[contactData.vos_doublenationalite];
        if (mappedSecondNationality) setSecondNationality(mappedSecondNationality);
      }

      // Step 2: Contact fields
      if (contactData.emailaddress1) setEmail(contactData.emailaddress1);
      if (contactData.telephone1 || contactData.mobilephone) {
        const newPhones: Phone[] = [];
        if (contactData.telephone1) {
          newPhones.push({ id: 'phone1', number: contactData.telephone1, type: 'principal', countryCode: 'CA' });
        }
        if (contactData.mobilephone) {
          newPhones.push({ id: 'phone2', number: contactData.mobilephone, type: 'secondaire', countryCode: 'CA' });
        }
        setPhones(newPhones);
      }

      // Map addresses from contact data
      if (contactData.addresses && contactData.addresses.length > 0) {
        const mappedAddresses: Address[] = contactData.addresses.map((addr, index) => ({
          id: addr.customeraddressid || `addr-${index}`,
          type: addr.addressnumber === 1 ? 'principale' : 'secondaire',
          addressLine1: addr.line1 || '',
          addressLine2: addr.line2 || '',
          city: addr.city || '',
          province: addr.stateorprovince || '',
          postalCode: addr.postalcode || '',
          country: addr.country || 'Canada',
          isCorrespondence: addr.addressnumber === 1,
        }));
        setAddresses(mappedAddresses);
      }

      // Load existing demande ID from localStorage (created by PreFilter) or from contactData
      const storedDemandeId = localStorage.getItem('ramq_demande_id');
      if (storedDemandeId) {
        logger.debug('Found demande ID in localStorage:', storedDemandeId);
        setDemandeId(storedDemandeId);
      } else if (contactData.incidents && contactData.incidents.length > 0) {
        // Find the most recent active demande (not closed/cancelled)
        const activeDemande = contactData.incidents
          .filter(inc => inc.statecode === 0) // 0 = Active
          .sort((a, b) => new Date(b.createdon).getTime() - new Date(a.createdon).getTime())[0];

        if (activeDemande) {
          logger.debug('Found active demande in contactData:', activeDemande.incidentid);
          setDemandeId(activeDemande.incidentid);
        }
      }

      // Load family members from contactData
      if (contactData.familyMembers && contactData.familyMembers.length > 0) {
        logger.debug('Loading family members from contactData:', contactData.familyMembers.length);

        // Extract famille ID from the first member (all members belong to same famille)
        const extractedFamilleId = contactData.familyMembers[0].vos_famille;
        if (extractedFamilleId) {
          setFamilleId(extractedFamilleId);
          logger.debug('Famille ID loaded:', extractedFamilleId);
        }

        // Map Dynamics role codes to form role values
        const roleMap: Record<number, string> = {
          951780000: 'parent',           // ROLE_FAMILLE.PARENT
          951780001: 'legalGuardian',    // ROLE_FAMILLE.TUTEUR_LEGAL
          951780002: 'child',            // ROLE_FAMILLE.ENFANT
          951780003: 'authorizedRepresentative',  // ROLE_FAMILLE.REPRESENTANT_AUTORISE
          951780004: 'parentsSpouse',    // ROLE_FAMILLE.CONJOINT_PARENT
        };

        const mappedFamilyMembers: FamilyMember[] = contactData.familyMembers
          .filter(member => {
            // Exclude logged-in user
            if (member.vos_contact === contactData.contactId) {
              return false;
            }
            // Skip members with no meaningful data (orphaned/incomplete records)
            const hasName = member.firstname || member.lastname || member.vos_contactname;
            if (!hasName) {
              return false;
            }
            return true;
          })
          .map((member) => {
            // Map role code to role string
            const roleCode = member.vos_roledanslafamille;
            const mappedRole = roleCode && roleCode in roleMap ? roleMap[roleCode] : 'parent';

            return {
              id: member.vos_contact,
              membrefamilleId: member.vos_membrefamilleid,
              firstName: member.firstname || member.vos_contactname?.split(' ')[0] || '',
              lastName: member.lastname || member.vos_contactname?.split(' ').slice(1).join(' ') || '',
              email: member.emailaddress1 || '',
              dateOfBirth: member.birthdate ? new Date(member.birthdate) : undefined,
              familyRole: mappedRole,
              isFamilyRepresentative: member.vos_representantfamilial || false,
              dataStatus: member.birthdate ? 'complete' : 'incomplete',
            };
          });

        if (mappedFamilyMembers.length > 0) {
          logger.debug('Loaded', mappedFamilyMembers.length, 'family members (famille exists)');

          // IMPORTANT: Populate familyMembersPersonalInfo BEFORE setFamilyMembers
          // This prevents onMembersChange from treating loaded members as "new" and overwriting their addresses
          const personalInfoMap: Record<string, any> = {};

          contactData.familyMembers
            .filter(member => member.vos_contact !== contactData.contactId)
            .forEach((member) => {
              // Map addresses
              const addresses: Address[] = [];
              if (member.address1_line1 || member.address1_city) {
                addresses.push({
                  id: `${member.vos_contact}-addr1`,
                  type: 'principale',
                  addressLine1: member.address1_line1 || '',
                  addressLine2: member.address1_line2 || '',
                  city: member.address1_city || '',
                  province: member.address1_stateorprovince || '',
                  postalCode: member.address1_postalcode || '',
                  country: member.address1_country || 'Canada',
                  isCorrespondence: true,
                });
              }
              if (member.address2_line1 || member.address2_city) {
                addresses.push({
                  id: `${member.vos_contact}-addr2`,
                  type: 'secondaire',
                  addressLine1: member.address2_line1 || '',
                  addressLine2: member.address2_line2 || '',
                  city: member.address2_city || '',
                  province: member.address2_stateorprovince || '',
                  postalCode: member.address2_postalcode || '',
                  country: member.address2_country || 'Canada',
                  isCorrespondence: false,
                });
              }

              // Map phones
              const phones: Phone[] = [];
              if (member.telephone1 || member.address1_telephone1) {
                phones.push({
                  id: `${member.vos_contact}-phone1`,
                  number: member.telephone1 || member.address1_telephone1 || '',
                  type: 'principal',
                  countryCode: 'CA',
                });
              }
              if (member.mobilephone) {
                phones.push({
                  id: `${member.vos_contact}-phone2`,
                  number: member.mobilephone,
                  type: 'secondaire',
                  countryCode: 'CA',
                });
              }

              // Map nationality codes to string values
              let mappedNationality = '';
              let mappedSecondNationality = '';
              if (member.vos_nationalite && member.vos_nationalite in nationalityMap) {
                mappedNationality = nationalityMap[member.vos_nationalite];
              }
              if (member.vos_doublenationalite && member.vos_doublenationalite in nationalityMap) {
                mappedSecondNationality = nationalityMap[member.vos_doublenationalite];
              }

              // Map biological sex
              let mappedBiologicalSex = '';
              if (member.vos_sexebiologique && member.vos_sexebiologique in biologicalSexMap) {
                mappedBiologicalSex = biologicalSexMap[member.vos_sexebiologique];
              }

              // Map gender
              let mappedGender = '';
              if (member.gendercode && member.gendercode in genderMap) {
                mappedGender = genderMap[member.gendercode];
              }

              personalInfoMap[member.vos_contact] = {
                firstName: member.firstname || '',
                middleNames: member.middlename || '',
                lastName: member.lastname || '',
                birthName: member.vos_nomnaissance || '',
                usageName: member.vos_nomusage || '',
                dateOfBirth: member.birthdate ? new Date(member.birthdate) : undefined,
                biologicalSex: mappedBiologicalSex,
                gender: mappedGender,
                sin: member.vos_nas || '',
                nationality: mappedNationality,
                secondNationality: mappedSecondNationality,
                addresses: addresses,
                phones: phones,
              };
            });

          logger.debug('Loaded detailed personal info for', Object.keys(personalInfoMap).length, 'family members');

          // Set personal info FIRST, then set family members
          // This ensures onMembersChange sees existing personal info and doesn't overwrite addresses
          setFamilyMembersPersonalInfo(personalInfoMap);
          setFamilyMembers(mappedFamilyMembers);
          setIncludeFamily('yes');
          setFamilleExists(true); // Mark that famille already exists
        }
      }

      // Load documents from contactData
      if (contactData.documents && contactData.documents.length > 0) {
        logger.debug('Loading documents from contactData:', contactData.documents.length);
        const uploadedDocs: UploadedDocument[] = contactData.documents.map((doc) => ({
          id: doc.vos_documentid,
          fileName: doc.vos_fichier_name || 'Document',
          uploadDate: doc.createdon ? new Date(doc.createdon) : new Date(),
          documentId: doc.vos_documentid,
          documentType: doc.vos_typededocumentname,
          documentTypeCode: doc.vos_typededocument,
          uploadStatus: 'success',
        }));

        // Note: Currently loads all documents under applicant; multi-person mapping requires vos_contact lookup
        setPersonDocuments({
          anisa: uploadedDocs,
        });
        logger.debug('Loaded', uploadedDocs.length, 'documents');
      }

      logger.debug('Form populated with contact data');
    }
  }, [contactData]);

  // Check if all required documents are uploaded
  useEffect(() => {
    const checkAllRequiredDocuments = () => {
      // Check if Anisa has uploaded at least one document
      const anisaDocs = personDocuments.anisa || [];
      const anisaDocsComplete = anisaDocs.length > 0;

      // Check if all family members have uploaded at least one document
      const familyDocsComplete = familyMembers.every((member) => {
        const memberDocs = personDocuments[member.id] || [];
        return memberDocs.length > 0;
      });

      setAllRequiredDocsUploaded(anisaDocsComplete && (includeFamily === "no" || familyDocsComplete));
    };

    checkAllRequiredDocuments();
  }, [personDocuments, familyMembers, includeFamily]);

  // Scroll to top when component mounts (e.g., when navigating from PreFilter)
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const validateStep = (step: number): boolean => {
    const newErrors: Record<string, string> = {};

    if (step === 1) {
      if (!firstName) newErrors.firstName = t.required;
      if (!lastName) newErrors.lastName = t.required;
      if (!dateOfBirth) newErrors.dateOfBirth = t.required;
      if (!biologicalSex) newErrors.biologicalSex = t.required;
      if (!gender) newErrors.gender = t.required;
      if (!nationality) newErrors.nationality = t.required;
      
      // SIN validation if provided
      if (sin && !/^\d{3}\s?\d{3}\s?\d{3}$/.test(sin)) {
        newErrors.sin = t.invalidSIN;
      }
    }

    if (step === 2) {
      if (addresses.length === 0) {
        newErrors.addresses = t.required;
      }

      if (phones.length === 0) {
        newErrors.phones = t.required;
      }
    }

    if (step === 3) {
      // Validate family members' personal information if family is included
      if (includeFamily === "yes") {
        familyMembers.forEach(member => {
          const memberPersonalInfo = familyMembersPersonalInfo[member.id];
          if (!memberPersonalInfo) {
            newErrors[`familyMember_${member.id}`] = language === 'fr'
              ? 'Les informations personnelles sont requises pour tous les membres de la famille'
              : 'Personal information is required for all family members';
          }
          // birthName is now optional - no validation required
        });
      }
    }

    if (step === 5) {
      if (!consent) {
        newErrors.consent = t.consentRequired;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = async () => {
    if (validateStep(currentStep)) {
      // Save data to Dynamics for Steps 1 and 2 before advancing
      if (currentStep === 1 || currentStep === 2) {
        setIsSaving(true);
        try {
          logger.flow(`Saving Step ${currentStep} data to Dynamics before advancing...`);
          await handleSaveDraft(true); // Pass true to skip toast notification
        } finally {
          setIsSaving(false);
        }
      }

      // Special handling for Step 3: Create/Update famille and demande before moving to Step 4 (Documents)
      if (currentStep === 3) {
        setIsCreatingFamille(true);
        try {
          logger.flow(`Step 3: Current demandeId state: ${demandeId || 'NOT SET'}`);

          // Create or update famille if family is included
          if (includeFamily === "yes") {
            logger.flow(`Step 3: Processing family ${familleExists ? 'update' : 'creation'}...`);

            // Map family members to Dynamics format
            const mappedMembers = familyMembers.map(member => {
              const memberPersonalInfo = familyMembersPersonalInfo[member.id];
              if (!memberPersonalInfo) {
                throw new Error(`Missing personal info for family member: ${member.id}`);
              }
              return demandeService.mapFamilyMemberToDynamics(
                memberPersonalInfo,
                member.familyRole,
                member.isFamilyRepresentative || false,
                member.id, // contactid
                member.membrefamilleId // membrefamilleid
              );
            });

            if (familleExists) {
              // Update existing famille
              logger.flow(`Updating famille with ${mappedMembers.length} member(s)`);
              await demandeService.updateFamille(user?.contactId || '', familleId, mappedMembers);

              toast({
                title: language === 'fr' ? 'Famille mise à jour avec succès' : 'Family updated successfully',
                description: language === 'fr'
                  ? `${mappedMembers.length} membre(s) de famille mis à jour`
                  : `${mappedMembers.length} family member(s) updated`,
              });

              logger.flow('Famille updated successfully');
            } else {
              // Create new famille
              logger.flow(`Creating famille with ${mappedMembers.length} member(s)`);
              const contactMappings = await demandeService.createFamille(user?.contactId || '', demandeId || '', mappedMembers);

              // Store the contact mappings for use in Step 4 (document uploads)
              setFamilyMemberContactMappings(contactMappings);
              logger.flow('Stored contact mappings for document uploads:', contactMappings);

              setFamilleExists(true); // Mark famille as existing after creation

              toast({
                title: language === 'fr' ? 'Famille créée avec succès' : 'Family created successfully',
                description: language === 'fr'
                  ? `${mappedMembers.length} membre(s) de famille ajouté(s)`
                  : `${mappedMembers.length} family member(s) added`,
              });

              logger.flow('Famille created successfully');
            }
          }

          // NOTE: Demande should NEVER be created on step 3
          // It should already exist from PreFilter step
          // Step 3 only handles famille member updates

        } catch (error) {
          logger.error('Error in Step 3 processing:', error);
          toast({
            variant: "destructive",
            title: language === 'fr' ? 'Erreur lors de la création' : 'Error during creation',
            description: error instanceof Error ? error.message : 'Unknown error',
          });
          setIsCreatingFamille(false);
          return; // Don't proceed to next step if creation failed
        } finally {
          setIsCreatingFamille(false);
        }
      }

      setCurrentStep((prev) => Math.min(prev + 1, 5));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      toast({
        variant: "destructive",
        title: t.errorTitle,
      });
    }
  };

  const handlePrevious = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /**
   * Check if all required documents for all members have at least pending status
   * Required documents: CSQ (951780000), PDE (951780001), Passport (951780002)
   * Birth certificate (951780003) is NOT required
   */
  const areAllDocumentsReady = (): boolean => {
    // Only 3 required documents per person (excluding birth certificate)
    const requiredDocTypes = [951780000, 951780001, 951780002];

    // Helper to check if a person has all required docs with at least pending status
    const personHasAllDocs = (docs: UploadedDocument[]): boolean => {
      return requiredDocTypes.every(typeCode =>
        docs.some(doc =>
          doc.documentTypeCode === typeCode &&
          (doc.validityStatusCode === 'confirmed' || doc.validityStatusCode === 'pending')
        )
      );
    };

    // Check applicant documents
    if (!personHasAllDocs(personDocuments.anisa || [])) {
      return false;
    }

    // Check family member documents if family is included
    if (includeFamily === 'yes') {
      for (const member of familyMembers) {
        if (!personHasAllDocs(personDocuments[member.id] || [])) {
          return false;
        }
      }
    }

    return true;
  };

  const handleStepClick = (stepNumber: number) => {
    // Only allow navigation to completed steps or current step
    if (stepNumber <= currentStep) {
      setCurrentStep(stepNumber);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSaveDraft = async (auto: boolean = false) => {
    const draftData = {
      currentStep,
      firstName,
      middleNames,
      lastName,
      birthName,
      usageName,
      dateOfBirth,
      biologicalSex,
      gender,
      sin,
      nationality,
      secondNationality,
      addresses,
      phones,
      email,
      emergencyContactName,
      emergencyContactPhone,
      includeFamily,
      familyMembers,
      personDocuments,
      consent,
    };

    localStorage.setItem("ramq_draft_loa1", JSON.stringify(draftData));

    // If on Step 1 or 2, save contact data to Dynamics
    if ((currentStep === 1 || currentStep === 2) && user?.contactId) {
      try {
        logger.flow('Saving contact data to Dynamics (Steps 1-2)...');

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
          'canadian': 951780000,
          'french': 951780001,
          'algerian': 951780002,
          'moroccan': 951780003,
          'haitian': 951780004,
          'indian': 951780005,
          'italian': 951780006,
          'mexican': 951780007,
          'british': 951780008,
          'chinese': 951780009,
          'lebanese': 951780010,
          'nigerian': 951780011,
          'brazilian': 951780012,
          'portuguese': 951780013,
          'vietnamese': 951780014,
          'ukrainian': 951780015,
          'spanish': 951780016,
          'tunisian': 951780017,
          'american': 951780018,
        };

        const updatePayload: any = {
          contactId: user.contactId,
          firstname: firstName,
          middlename: middleNames || undefined,
          lastname: lastName,
          vos_nomnaissance: birthName || undefined,
          emailaddress1: email,
          vos_nomusage: usageName || undefined,
          vos_nas: sin || undefined,
          vos_sexebiologique: biologicalSex ? sexeMapping[biologicalSex] : undefined,
          gendercode: gender ? genderMapping[gender] : undefined,
          vos_nationalite: nationality ? nationalityReverseMap[nationality] : undefined,
          vos_doublenationalite: secondNationality ? nationalityReverseMap[secondNationality] : undefined,
          birthdate: dateOfBirth ? dateOfBirth.toISOString().split('T')[0] : undefined,
          telephone1: phones.length > 0 ? phones[0].number : undefined,
          mobilephone: phones.length > 1 ? phones[1].number : undefined,
        };

        // Add address data if available (map to address1_* and address2_* fields on contact)
        if (addresses.length > 0) {
          updatePayload.addresses = [{
            addressnumber: 1,
            line1: addresses[0].addressLine1,
            line2: addresses[0].addressLine2,
            city: addresses[0].city,
            stateorprovince: addresses[0].province,
            postalcode: addresses[0].postalCode,
            country: addresses[0].country,
          }];

          if (addresses.length > 1) {
            updatePayload.addresses.push({
              addressnumber: 2,
              line1: addresses[1].addressLine1,
              line2: addresses[1].addressLine2,
              city: addresses[1].city,
              stateorprovince: addresses[1].province,
              postalcode: addresses[1].postalCode,
              country: addresses[1].country,
            });
          }
        }

        await contactService.updateContactData(updatePayload);
        logger.flow('Contact data saved to Dynamics');

        setLastSaved(new Date());

        if (!auto) {
          toast({
            title: t.draftSaved,
          });
        }
      } catch (error) {
        logger.error('Failed to save contact data to Dynamics:', error);
        if (!auto) {
          toast({
            variant: "destructive",
            title: language === 'fr' ? 'Erreur lors de la sauvegarde' : 'Error saving',
            description: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }
    }
    // If on Step 3, save/update famille data to Dynamics
    else if (currentStep === 3 && includeFamily === "yes" && familleExists && user?.contactId) {
      try {
        logger.flow('Updating famille data to Dynamics (Step 3)...');

        // Map family members to Dynamics format
        const mappedMembers = familyMembers.map(member => {
          const memberPersonalInfo = familyMembersPersonalInfo[member.id];
          if (!memberPersonalInfo) {
            logger.warn(`Missing personal info for family member: ${member.id}, skipping`);
            return null;
          }
          return demandeService.mapFamilyMemberToDynamics(
            memberPersonalInfo,
            member.familyRole,
            member.isFamilyRepresentative || false,
            member.id, // contactid
            member.membrefamilleId // membrefamilleid
          );
        }).filter(m => m !== null);

        if (mappedMembers.length > 0) {
          await demandeService.updateFamille(user.contactId, familleId, mappedMembers);
          logger.flow('Famille data saved to Dynamics');

          setLastSaved(new Date());

          if (!auto) {
            toast({
              title: t.draftSaved,
            });
          }
        } else {
          logger.warn('No complete family member data to save');
          setLastSaved(new Date());
          if (!auto) {
            toast({
              title: t.draftSaved,
            });
          }
        }
      } catch (error) {
        logger.error('Failed to save famille data to Dynamics:', error);
        if (!auto) {
          toast({
            variant: "destructive",
            title: language === 'fr' ? 'Erreur lors de la sauvegarde' : 'Error saving',
            description: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }
    } else {
      setLastSaved(new Date());

      if (!auto) {
        toast({
          title: t.draftSaved,
        });
      }
    }
  };

  const handleSubmit = async () => {
    if (!validateStep(5)) {
      toast({
        variant: "destructive",
        title: t.errorTitle,
      });
      return;
    }

    if (!demandeId) {
      toast({
        variant: "destructive",
        title: language === 'fr' ? 'Erreur' : 'Error',
        description: language === 'fr' ? 'Aucun dossier trouvé. Veuillez réessayer.' : 'No case found. Please try again.',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      // Collect all demande IDs: main demande + family member demandes
      const demandeIds: string[] = [demandeId]; // Start with main demande

      // Add family member demande IDs from familyMemberContactMappings
      if (familyMemberContactMappings.length > 0) {
        const memberDemandeIds = familyMemberContactMappings
          .map(mapping => mapping.demandeId)
          .filter(id => id); // Filter out any undefined/null values
        demandeIds.push(...memberDemandeIds);
      }

      logger.flow(`Submitting ${demandeIds.length} demande(s) for final processing...`, demandeIds);

      // Call the Update Demande Flow once with all demande IDs
      const confirmationNums = await demandeService.submitMultipleDemandes(user?.contactId || '', demandeIds);

      setConfirmationNumbers(confirmationNums);

      toast({
        title: language === 'fr' ? 'Demandes soumises avec succès' : 'Applications submitted successfully',
        description: language === 'fr'
          ? `${confirmationNums.length} demande(s) soumise(s)`
          : `${confirmationNums.length} application(s) submitted`,
      });

      logger.flow('Demandes submitted successfully. Confirmations:', confirmationNums);

      // Save submission data to localStorage
      const submissionData = {
        personalData: {
          firstName,
          middleNames,
          lastName,
          birthName,
          usageName,
          dateOfBirth,
          biologicalSex,
          gender,
          sin,
          nationality,
          secondNationality,
          addresses,
          phones,
          email,
          emergencyContactName,
          emergencyContactPhone,
        },
        ramqCase: {
          includeFamily: includeFamily === "yes",
          familyMembers: includeFamily === "yes" ? familyMembers : [],
          documents: personDocuments,
        },
        confirmationNumbers: confirmationNums,
        demandeIds: demandeIds,
        submittedAt: new Date().toISOString(),
        loa: "LOA1",
      };

      localStorage.setItem("ramq_submission", JSON.stringify(submissionData));
      localStorage.removeItem("ramq_draft_loa1");

      // Navigate to confirmation page
      navigate("/coverage-confirmation");

    } catch (error) {
      logger.error('Error submitting demande:', error);
      toast({
        variant: "destructive",
        title: language === 'fr' ? 'Erreur de soumission' : 'Submission error',
        description: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Handle document upload for the main applicant (Anisa)
   */
  const handleUploadApplicantDocuments = async (files: File[]) => {
    try {
      const uploadedDocuments = await uploadMemberDocuments(
        files,
        {
          memberId: user?.contactId || '',
          firstName: firstName,
          lastName: lastName,
          dateOfBirth: dateOfBirth,
          email: email,
          isApplicant: true,
        },
        {
          uploadBatchId: uploadBatchId,
          demandeId: demandeId,
          contactId: user?.contactId || '',
          memberIndex: 1,
          totalMembers: includeFamily === 'yes' ? familyMembers.length + 1 : 1,
        },
        language
      );

      // Update documents state
      setPersonDocuments(prev => ({
        ...prev,
        anisa: [...(prev.anisa || []), ...uploadedDocuments],
      }));

      toast({
        title: language === 'fr' ? 'Documents téléversés' : 'Documents uploaded',
        description: language === 'fr'
          ? `${uploadedDocuments.length} document(s) téléversé(s) avec succès`
          : `${uploadedDocuments.length} document(s) uploaded successfully`,
      });
    } catch (error) {
      logger.error('Upload failed:', error);
      toast({
        variant: 'destructive',
        title: language === 'fr' ? 'Erreur' : 'Error',
        description: error instanceof Error ? error.message : 'Upload failed',
      });
      throw error;
    }
  };

  /**
   * Handle document upload for a family member
   */
  const handleUploadFamilyMemberDocuments = (memberId: string) => async (files: File[]) => {
    const member = familyMembers.find(m => m.id === memberId);
    if (!member) return;

    const memberPersonalInfo = familyMembersPersonalInfo[memberId];
    if (!memberPersonalInfo) return;

    const memberIndex = familyMembers.findIndex(m => m.id === memberId) + 2; // +2 because applicant is 1

    // Find the correct contactId for this family member from the Flow response
    const memberMapping = familyMemberContactMappings.find(mapping => {
      // Parse the birthdate from Flow response (format: "YYYY-MM-DD")
      // Add 'T12:00:00' to force midday interpretation and avoid timezone issues
      const mappingBirthdate = new Date(mapping.birthdate + 'T12:00:00');
      const memberBirthdate = memberPersonalInfo.dateOfBirth;

      // Compare dates by year, month, and day to avoid timezone issues
      const datesMatch = memberBirthdate &&
        mappingBirthdate.getFullYear() === memberBirthdate.getFullYear() &&
        mappingBirthdate.getMonth() === memberBirthdate.getMonth() &&
        mappingBirthdate.getDate() === memberBirthdate.getDate();

      return (
        mapping.firstname.toLowerCase() === memberPersonalInfo.firstName.toLowerCase() &&
        datesMatch
      );
    });

    const memberContactId = memberMapping?.contactId || memberId;
    const memberDemandeId = memberMapping?.demandeId || demandeId;

    logger.debug(`Uploading documents for member: ${memberPersonalInfo.firstName}, using contactId: ${memberContactId}, demandeId: ${memberDemandeId}`);
    if (!memberMapping) {
      logger.warn(`No contact mapping found for member ${memberId}, using memberId and main demandeId as fallback`);
    }

    try {
      const uploadedDocuments = await uploadMemberDocuments(
        files,
        {
          memberId: memberId,
          firstName: memberPersonalInfo.firstName,
          lastName: memberPersonalInfo.lastName,
          dateOfBirth: memberPersonalInfo.dateOfBirth,
          email: memberPersonalInfo.email,
          isApplicant: false,
        },
        {
          uploadBatchId: uploadBatchId,
          demandeId: memberDemandeId, // Use the correct demandeId from Flow response
          contactId: memberContactId, // Use the correct contactId from Flow response
          memberIndex: memberIndex,
          totalMembers: familyMembers.length + 1,
        },
        language
      );

      // Update documents state
      setPersonDocuments(prev => ({
        ...prev,
        [memberId]: [...(prev[memberId] || []), ...uploadedDocuments],
      }));

      toast({
        title: language === 'fr' ? 'Documents téléversés' : 'Documents uploaded',
        description: language === 'fr'
          ? `${uploadedDocuments.length} document(s) téléversé(s) pour ${member.firstName} ${member.lastName}`
          : `${uploadedDocuments.length} document(s) uploaded for ${member.firstName} ${member.lastName}`,
      });
    } catch (error) {
      logger.error('Upload failed:', error);
      toast({
        variant: 'destructive',
        title: language === 'fr' ? 'Erreur' : 'Error',
        description: error instanceof Error ? error.message : 'Upload failed',
      });
      throw error;
    }
  };

  const getLastSavedText = () => {
    if (!lastSaved) return "";
    const minutes = Math.floor((new Date().getTime() - lastSaved.getTime()) / 60000);
    return `${t.lastSaved} ${minutes} ${t.minutes}`;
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
        <div className="max-w-[960px] mx-auto space-y-8">
          {/* Breadcrumb */}
          <nav className="text-sm text-muted-foreground">
            {t.breadcrumb}
          </nav>

          {/* Title */}
          <div className="border-b border-border pb-6 space-y-2">
            <h1 className="text-3xl font-bold text-foreground">{t.title}</h1>
            <p className="text-sm text-muted-foreground">{t.subtitle}</p>
            {lastSaved && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="w-4 h-4" />
                {getLastSavedText()}
              </div>
            )}
          </div>

          {/* LOA1 Warning */}
          <Alert className="border-warning bg-warning-light">
            <AlertTriangle className="h-4 w-4 text-warning-foreground" />
            <AlertDescription className="text-warning-foreground">{t.loaWarning}</AlertDescription>
          </Alert>

          {/* Stepper */}
          <div className="py-4">
            <Stepper steps={steps} onStepClick={handleStepClick} />
          </div>

          {/* Error Alert */}
          {Object.keys(errors).length > 0 && (
            <Alert variant="destructive">
              <AlertDescription>{t.errorTitle}</AlertDescription>
            </Alert>
          )}

          {/* Step 1: Identity */}
          {currentStep === 1 && (
            <section className="bg-card border border-border rounded-lg p-6 space-y-8">
              <h2 className="text-2xl font-bold text-foreground">{t.section1Title}</h2>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">
                      {t.firstName} <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="firstName"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder={t.firstNamePlaceholder}
                      className={errors.firstName ? "border-destructive" : ""}
                    />
                    {errors.firstName && (
                      <p className="text-xs text-destructive">{errors.firstName}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="middleNames">
                      {t.middleNames} <span className="text-muted-foreground text-xs">(facultatif)</span>
                    </Label>
                    <Input
                      id="middleNames"
                      value={middleNames}
                      onChange={(e) => setMiddleNames(e.target.value)}
                      placeholder={t.middleNamesPlaceholder}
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
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder={t.lastNamePlaceholder}
                      className={errors.lastName ? "border-destructive" : ""}
                    />
                    {errors.lastName && (
                      <p className="text-xs text-destructive">{errors.lastName}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="birthName">
                      {t.birthName} <span className="text-muted-foreground text-xs">(facultatif)</span>
                    </Label>
                    <Input
                      id="birthName"
                      value={birthName}
                      onChange={(e) => setBirthName(e.target.value)}
                      placeholder={t.birthNamePlaceholder}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="usageName">
                    {t.usageName} <span className="text-muted-foreground text-xs">(facultatif)</span>
                  </Label>
                  <Input
                    id="usageName"
                    value={usageName}
                    onChange={(e) => setUsageName(e.target.value)}
                    placeholder={t.usageNamePlaceholder}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dateOfBirth">
                    {t.dateOfBirth} <span className="text-destructive">*</span>
                  </Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        id="dateOfBirth"
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !dateOfBirth && "text-muted-foreground",
                          errors.dateOfBirth && "border-destructive"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {dateOfBirth ? (
                          format(dateOfBirth, "PPP", { locale: language === "fr" ? fr : enCA })
                        ) : (
                          <span>{t.dateOfBirthPlaceholder}</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 pointer-events-auto" align="start">
                      <Calendar
                        mode="single"
                        selected={dateOfBirth}
                        onSelect={setDateOfBirth}
                        disabled={(date) => {
                          const today = new Date();
                          return date > today || date < new Date("1900-01-01");
                        }}
                        initialFocus
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                  {errors.dateOfBirth && (
                    <p className="text-xs text-destructive">{errors.dateOfBirth}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Label htmlFor="biologicalSex">
                        {t.biologicalSex} <span className="text-destructive">*</span>
                      </Label>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button type="button" className="inline-flex items-center" aria-label={t.biologicalSexTooltipTitle}>
                              <Info className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            <p className="font-semibold mb-1">{t.biologicalSexTooltipTitle}</p>
                            <p className="text-sm">{t.biologicalSexTooltip}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <RadioGroup value={biologicalSex} onValueChange={setBiologicalSex}>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="female" id="bio-female" />
                        <Label htmlFor="bio-female" className="font-normal cursor-pointer">
                          {t.biologicalSexFemale}
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="male" id="bio-male" />
                        <Label htmlFor="bio-male" className="font-normal cursor-pointer">
                          {t.biologicalSexMale}
                        </Label>
                      </div>
                    </RadioGroup>
                    {errors.biologicalSex && (
                      <p className="text-xs text-destructive">{errors.biologicalSex}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Label htmlFor="gender">
                        {t.gender} <span className="text-destructive">*</span>
                      </Label>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button type="button" className="inline-flex items-center" aria-label={t.genderTooltipTitle}>
                              <Info className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            <p className="font-semibold mb-1">{t.genderTooltipTitle}</p>
                            <p className="text-sm">{t.genderTooltip}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                    <RadioGroup value={gender} onValueChange={setGender}>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="female" id="gender-female" />
                        <Label htmlFor="gender-female" className="font-normal cursor-pointer">
                          {t.genderFemale}
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="male" id="gender-male" />
                        <Label htmlFor="gender-male" className="font-normal cursor-pointer">
                          {t.genderMale}
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="other" id="gender-other" />
                        <Label htmlFor="gender-other" className="font-normal cursor-pointer">
                          {t.genderOther}
                        </Label>
                      </div>
                    </RadioGroup>
                    {errors.gender && (
                      <p className="text-xs text-destructive">{errors.gender}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Legal Information Section */}
              <div className="pt-6 border-t border-border space-y-4">
                <h3 className="text-lg font-semibold text-foreground">{t.sectionLegal}</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="sin">
                      {t.sin} <span className="text-muted-foreground text-xs">(facultatif)</span>
                    </Label>
                    <Input
                      id="sin"
                      value={sin}
                      onChange={(e) => setSin(e.target.value)}
                      placeholder={t.sinPlaceholder}
                      maxLength={11}
                      className={errors.sin ? "border-destructive" : ""}
                    />
                    {errors.sin && (
                      <p className="text-xs text-destructive">{errors.sin}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="nationality">
                      {t.nationality} <span className="text-destructive">*</span>
                    </Label>
                    <Select value={nationality} onValueChange={setNationality}>
                      <SelectTrigger
                        id="nationality"
                        className={errors.nationality ? "border-destructive" : ""}
                      >
                        <SelectValue placeholder={t.nationalityPlaceholder} />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(t.nationalities).map(([key, value]) => (
                          <SelectItem key={key} value={key}>
                            {value}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.nationality && (
                      <p className="text-xs text-destructive">{errors.nationality}</p>
                    )}
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="secondNationality">
                      {t.secondNationality} <span className="text-muted-foreground text-xs">(facultatif)</span>
                    </Label>
                    <Select value={secondNationality} onValueChange={setSecondNationality}>
                      <SelectTrigger id="secondNationality">
                        <SelectValue placeholder={t.secondNationalityPlaceholder} />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(t.nationalities).map(([key, value]) => (
                          <SelectItem key={key} value={key}>
                            {value}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Step 2: Contact Information */}
          {currentStep === 2 && (
            <section className="bg-card border border-border rounded-lg p-6 space-y-6">
              <h2 className="text-2xl font-bold text-foreground">{t.section2Title}</h2>

              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>{t.contactHelp}</AlertDescription>
              </Alert>

              <div className="space-y-6">
                {/* Addresses Section */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold">
                      {t.addressesTitle} <span className="text-destructive">*</span>
                    </Label>
                  </div>
                  <p className="text-sm text-muted-foreground">{t.addressesHelp}</p>
                  <AddressTable addresses={addresses} onAddressesChange={setAddresses} />
                  {errors.addresses && (
                    <p className="text-xs text-destructive">{errors.addresses}</p>
                  )}
                </div>

                {/* Phone Numbers Section */}
                <div className="pt-6 border-t border-border space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold">
                      {t.phonesTitle} <span className="text-destructive">*</span>
                    </Label>
                  </div>
                  <p className="text-sm text-muted-foreground">{t.phonesHelp}</p>
                  <PhoneTable phones={phones} onPhonesChange={setPhones} autoSetCountry={nationality} />
                  {errors.phones && (
                    <p className="text-xs text-destructive">{errors.phones}</p>
                  )}
                </div>

                {/* Email Section */}
                <div className="pt-6 border-t border-border space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">{t.email} *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="bg-muted"
                      disabled
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Step 3: Family Grouping */}
          {currentStep === 3 && (
            <section className="bg-card border border-border rounded-lg p-6 space-y-6">
              <h2 className="text-2xl font-bold text-foreground">{t.section3Title}</h2>

              <div className="space-y-4">
                <Label>{t.includeFamilyQuestion}</Label>
                <RadioGroup value={includeFamily} onValueChange={setIncludeFamily}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="yes" id="yes" />
                    <Label htmlFor="yes" className="font-normal cursor-pointer">
                      {t.yes}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="no" id="no" />
                    <Label htmlFor="no" className="font-normal cursor-pointer">
                      {t.no}
                    </Label>
                  </div>
                </RadioGroup>

                {includeFamily === "yes" && (
                  <div className="pt-4 space-y-6">
                    <FamilyMemberTable
                      members={[
                        // Add logged-in user as the family representative (locked from editing)
                        {
                          id: "logged-in-user",
                          firstName: firstName,
                          lastName: lastName,
                          email: email,
                          dateOfBirth: dateOfBirth,
                          familyRole: "parent", // Default to parent
                          isFamilyRepresentative: true, // Default to true (représentant familiale)
                          role: "family_representative" // Special role to lock from editing
                        },
                        // Add other family members
                        ...familyMembers
                      ]}
                      onMembersChange={(updatedMembers) => {
                        // Filter out the logged-in user (the family representative) from updates
                        const familyMembersOnly = updatedMembers.filter(m => m.role !== "family_representative");
                        setFamilyMembers(familyMembersOnly);

                        // Initialize/update personal info for members
                        const newPersonalInfo = { ...familyMembersPersonalInfo };
                        familyMembersOnly.forEach(member => {
                          if (!newPersonalInfo[member.id]) {
                            // Pre-populate with logged-in contact's addresses and phones for NEW members
                            newPersonalInfo[member.id] = {
                              firstName: member.firstName,
                              middleNames: "",
                              lastName: member.lastName,
                              birthName: "",
                              usageName: "",
                              dateOfBirth: member.dateOfBirth,
                              biologicalSex: "",
                              gender: "",
                              sin: "",
                              nationality: "",
                              secondNationality: "",
                              addresses: addresses, // Use logged-in contact's addresses
                              phones: phones, // Use logged-in contact's phone numbers
                              email: member.email,
                            };
                          } else {
                            // Update basic fields for EXISTING members (sync from FamilyMemberTable)
                            newPersonalInfo[member.id] = {
                              ...newPersonalInfo[member.id],
                              firstName: member.firstName,
                              lastName: member.lastName,
                              dateOfBirth: member.dateOfBirth,
                              email: member.email || newPersonalInfo[member.id].email,
                            };
                          }
                        });
                        setFamilyMembersPersonalInfo(newPersonalInfo);
                      }}
                    />

                    {/* Display validation errors for family members */}
                    {Object.keys(errors).some(key => key.startsWith('familyMember_')) && (
                      <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          {language === 'fr'
                            ? 'Veuillez remplir tous les champs obligatoires pour tous les membres de la famille.'
                            : 'Please fill in all required fields for all family members.'}
                        </AlertDescription>
                      </Alert>
                    )}

                    {/* Personal Information Forms for Each Family Member */}
                    {familyMembers.map((member) => (
                      <Collapsible
                        key={member.id}
                        open={expandedMembers[member.id] ?? true}
                        onOpenChange={(open) => setExpandedMembers(prev => ({ ...prev, [member.id]: open }))}
                        className="bg-muted/30 rounded-lg border border-border"
                      >
                        <CollapsibleTrigger asChild>
                          <div className="p-6 pb-4 cursor-pointer hover:bg-muted/50 transition-colors">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <h3 className="text-xl font-semibold text-foreground">
                                  {t.familyMemberPersonalInfoTitle} {member.firstName} {member.lastName}
                                </h3>
                                <Badge variant="outline">{t.familyRoleOptions[member.familyRole as keyof typeof t.familyRoleOptions] || member.familyRole}</Badge>
                              </div>
                              <ChevronDown
                                className={cn(
                                  "h-5 w-5 text-muted-foreground transition-transform duration-200",
                                  expandedMembers[member.id] === false && "-rotate-90"
                                )}
                              />
                            </div>
                          </div>
                        </CollapsibleTrigger>

                        <CollapsibleContent className="px-6 pb-6 space-y-6">

                        {/* Section A: Civil Identity */}
                        <div className="bg-card rounded-lg p-6 border border-border">
                          <h4 className="text-lg font-semibold mb-4">{t.sectionIdentity}</h4>
                          
                          <div className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor={`firstName-${member.id}`}>
                                  {t.firstNameFamily} <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                  id={`firstName-${member.id}`}
                                  value={familyMembersPersonalInfo[member.id]?.firstName || ""}
                                  onChange={(e) => setFamilyMembersPersonalInfo(prev => ({
                                    ...prev,
                                    [member.id]: { ...prev[member.id], firstName: e.target.value }
                                  }))}
                                  placeholder={t.firstNamePlaceholderFamily}
                                  required
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor={`middleNames-${member.id}`}>{t.middleNamesFamily}</Label>
                                <Input
                                  id={`middleNames-${member.id}`}
                                  value={familyMembersPersonalInfo[member.id]?.middleNames || ""}
                                  onChange={(e) => setFamilyMembersPersonalInfo(prev => ({
                                    ...prev,
                                    [member.id]: { ...prev[member.id], middleNames: e.target.value }
                                  }))}
                                  placeholder={t.middleNamesPlaceholderFamily}
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor={`lastName-${member.id}`}>
                                  {t.lastNameFamily} <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                  id={`lastName-${member.id}`}
                                  value={familyMembersPersonalInfo[member.id]?.lastName || ""}
                                  onChange={(e) => setFamilyMembersPersonalInfo(prev => ({
                                    ...prev,
                                    [member.id]: { ...prev[member.id], lastName: e.target.value }
                                  }))}
                                  placeholder={t.lastNamePlaceholderFamily}
                                  required
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor={`birthName-${member.id}`}>
                                  {t.birthNameFamily}
                                </Label>
                                <Input
                                  id={`birthName-${member.id}`}
                                  value={familyMembersPersonalInfo[member.id]?.birthName || ""}
                                  onChange={(e) => setFamilyMembersPersonalInfo(prev => ({
                                    ...prev,
                                    [member.id]: { ...prev[member.id], birthName: e.target.value }
                                  }))}
                                  placeholder={t.birthNamePlaceholderFamily}
                                />
                                {errors[`familyMember_${member.id}_birthName`] && (
                                  <p className="text-xs text-destructive">{errors[`familyMember_${member.id}_birthName`]}</p>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor={`usageName-${member.id}`}>{t.usageNameFamily}</Label>
                                <Input
                                  id={`usageName-${member.id}`}
                                  value={familyMembersPersonalInfo[member.id]?.usageName || ""}
                                  onChange={(e) => setFamilyMembersPersonalInfo(prev => ({
                                    ...prev,
                                    [member.id]: { ...prev[member.id], usageName: e.target.value }
                                  }))}
                                  placeholder={t.usageNamePlaceholderFamily}
                                />
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor={`dateOfBirth-${member.id}`}>
                                  {t.dateOfBirthFamily} <span className="text-destructive">*</span>
                                </Label>
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <Button
                                      id={`dateOfBirth-${member.id}`}
                                      variant="outline"
                                      className={cn(
                                        "w-full justify-start text-left font-normal",
                                        !familyMembersPersonalInfo[member.id]?.dateOfBirth && "text-muted-foreground"
                                      )}
                                    >
                                      <CalendarIcon className="mr-2 h-4 w-4" />
                                      {familyMembersPersonalInfo[member.id]?.dateOfBirth ? (
                                        format(familyMembersPersonalInfo[member.id].dateOfBirth, "PPP", {
                                          locale: language === "fr" ? fr : enCA,
                                        })
                                      ) : (
                                        <span>{t.dateOfBirthPlaceholderFamily}</span>
                                      )}
                                    </Button>
                                  </PopoverTrigger>
                                  <PopoverContent className="w-auto p-0" align="start">
                                    <Calendar
                                      mode="single"
                                      selected={familyMembersPersonalInfo[member.id]?.dateOfBirth}
                                      onSelect={(date) => setFamilyMembersPersonalInfo(prev => ({
                                        ...prev,
                                        [member.id]: { ...prev[member.id], dateOfBirth: date }
                                      }))}
                                      disabled={(date) =>
                                        date > new Date() || date < new Date("1900-01-01")
                                      }
                                      initialFocus
                                    />
                                  </PopoverContent>
                                </Popover>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label className="flex items-center gap-2">
                                  {t.biologicalSexFamily} <span className="text-destructive">*</span>
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Info className="w-4 h-4 text-muted-foreground cursor-help" />
                                      </TooltipTrigger>
                                      <TooltipContent className="max-w-xs">
                                        <p className="font-semibold">{t.biologicalSexTooltipTitleFamily}</p>
                                        <p className="text-sm">{t.biologicalSexTooltipFamily}</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </Label>
                                <RadioGroup
                                  value={familyMembersPersonalInfo[member.id]?.biologicalSex || ""}
                                  onValueChange={(value) => setFamilyMembersPersonalInfo(prev => ({
                                    ...prev,
                                    [member.id]: { ...prev[member.id], biologicalSex: value }
                                  }))}
                                >
                                  <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="female" id={`bio-female-${member.id}`} />
                                    <Label htmlFor={`bio-female-${member.id}`} className="font-normal cursor-pointer">
                                      {t.biologicalSexFemaleFamily}
                                    </Label>
                                  </div>
                                  <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="male" id={`bio-male-${member.id}`} />
                                    <Label htmlFor={`bio-male-${member.id}`} className="font-normal cursor-pointer">
                                      {t.biologicalSexMaleFamily}
                                    </Label>
                                  </div>
                                </RadioGroup>
                              </div>

                              <div className="space-y-2">
                                <Label className="flex items-center gap-2">
                                  {t.genderFamily} <span className="text-destructive">*</span>
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <Info className="w-4 h-4 text-muted-foreground cursor-help" />
                                      </TooltipTrigger>
                                      <TooltipContent className="max-w-xs">
                                        <p className="font-semibold">{t.genderTooltipTitleFamily}</p>
                                        <p className="text-sm">{t.genderTooltipFamily}</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </Label>
                                <RadioGroup
                                  value={familyMembersPersonalInfo[member.id]?.gender || ""}
                                  onValueChange={(value) => setFamilyMembersPersonalInfo(prev => ({
                                    ...prev,
                                    [member.id]: { ...prev[member.id], gender: value }
                                  }))}
                                >
                                  <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="female" id={`gender-female-${member.id}`} />
                                    <Label htmlFor={`gender-female-${member.id}`} className="font-normal cursor-pointer">
                                      {t.genderFemaleFamily}
                                    </Label>
                                  </div>
                                  <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="male" id={`gender-male-${member.id}`} />
                                    <Label htmlFor={`gender-male-${member.id}`} className="font-normal cursor-pointer">
                                      {t.genderMaleFamily}
                                    </Label>
                                  </div>
                                  <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="other" id={`gender-other-${member.id}`} />
                                    <Label htmlFor={`gender-other-${member.id}`} className="font-normal cursor-pointer">
                                      {t.genderOtherFamily}
                                    </Label>
                                  </div>
                                </RadioGroup>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Section B: Legal Information */}
                        <div className="bg-card rounded-lg p-6 border border-border">
                          <h4 className="text-lg font-semibold mb-4">{t.sectionLegalFamily}</h4>
                          
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <Label htmlFor={`sin-${member.id}`}>{t.sinFamily}</Label>
                              <Input
                                id={`sin-${member.id}`}
                                value={familyMembersPersonalInfo[member.id]?.sin || ""}
                                onChange={(e) => setFamilyMembersPersonalInfo(prev => ({
                                  ...prev,
                                  [member.id]: { ...prev[member.id], sin: e.target.value }
                                }))}
                                placeholder={t.sinPlaceholderFamily}
                              />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label htmlFor={`nationality-${member.id}`}>
                                  {t.nationalityFamily} <span className="text-destructive">*</span>
                                </Label>
                                <Select
                                  value={familyMembersPersonalInfo[member.id]?.nationality || ""}
                                  onValueChange={(value) => setFamilyMembersPersonalInfo(prev => ({
                                    ...prev,
                                    [member.id]: { ...prev[member.id], nationality: value }
                                  }))}
                                >
                                  <SelectTrigger id={`nationality-${member.id}`}>
                                    <SelectValue placeholder={t.nationalityPlaceholderFamily} />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {Object.entries(t.nationalities).map(([key, value]) => (
                                      <SelectItem key={key} value={key}>
                                        {value}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="space-y-2">
                                <Label htmlFor={`secondNationality-${member.id}`}>{t.secondNationalityFamily}</Label>
                                <Select
                                  value={familyMembersPersonalInfo[member.id]?.secondNationality || ""}
                                  onValueChange={(value) => setFamilyMembersPersonalInfo(prev => ({
                                    ...prev,
                                    [member.id]: { ...prev[member.id], secondNationality: value }
                                  }))}
                                >
                                  <SelectTrigger id={`secondNationality-${member.id}`}>
                                    <SelectValue placeholder={t.secondNationalityPlaceholderFamily} />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {Object.entries(t.nationalities).map(([key, value]) => (
                                      <SelectItem key={key} value={key}>
                                        {value}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Section C: Contact Information */}
                        <div className="bg-card rounded-lg p-6 border border-border">
                          <h4 className="text-lg font-semibold mb-4">{t.sectionContactFamily}</h4>
                          
                          <div className="space-y-6">
                            <div>
                              <Label className="text-base font-semibold mb-3 block">{t.addressesTitleFamily}</Label>
                              <AddressTable
                                addresses={familyMembersPersonalInfo[member.id]?.addresses || []}
                                onAddressesChange={(addresses) => setFamilyMembersPersonalInfo(prev => ({
                                  ...prev,
                                  [member.id]: { ...prev[member.id], addresses }
                                }))}
                              />
                            </div>

                            <div>
                              <Label className="text-base font-semibold mb-3 block">{t.phonesTitleFamily}</Label>
                              <PhoneTable
                                phones={familyMembersPersonalInfo[member.id]?.phones || []}
                                onPhonesChange={(phones) => setFamilyMembersPersonalInfo(prev => ({
                                  ...prev,
                                  [member.id]: { ...prev[member.id], phones }
                                }))}
                              />
                            </div>

                            <div className="space-y-2">
                              <Label htmlFor={`email-${member.id}`}>{t.emailFamily}</Label>
                              <Input
                                id={`email-${member.id}`}
                                type="email"
                                value={familyMembersPersonalInfo[member.id]?.email || ""}
                                onChange={(e) => setFamilyMembersPersonalInfo(prev => ({
                                  ...prev,
                                  [member.id]: { ...prev[member.id], email: e.target.value }
                                }))}
                                placeholder="email@example.com"
                              />
                            </div>
                          </div>
                        </div>
                        </CollapsibleContent>
                      </Collapsible>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Step 4: Documents */}
          {currentStep === 4 && (
            <section className="bg-card border border-border rounded-lg p-6 space-y-6">
              <h2 className="text-2xl font-bold text-foreground">{t.section4Title}</h2>
              
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>{t.documentsIntro}</AlertDescription>
              </Alert>

              {/* Success notification when all required docs are uploaded */}
              {allRequiredDocsUploaded && (
                <Alert className="bg-success/10 border-success/20 animate-fade-in">
                  <CheckCircle className="h-5 w-5 text-success" />
                  <div>
                    <AlertDescription className="font-semibold text-success">
                      {t.allDocsComplete}
                    </AlertDescription>
                    <AlertDescription className="text-sm text-muted-foreground mt-1">
                      {t.allDocsCompleteDesc}
                    </AlertDescription>
                  </div>
                </Alert>
              )}

              <div className="space-y-6">
                {/* Anisa's documents */}
                <PersonDocumentUpload
                  personId="anisa"
                  personName={`${firstName} ${lastName}`}
                  isMinor={false}
                  documents={personDocuments.anisa || []}
                  onDocumentsChange={(docs) => setPersonDocuments(prev => ({ ...prev, anisa: docs }))}
                  onUpload={handleUploadApplicantDocuments}
                />

                {/* Family members documents */}
                {includeFamily === "yes" && familyMembers.map((member) => {
                  const age = member.dateOfBirth
                    ? Math.floor((new Date().getTime() - new Date(member.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))
                    : null;
                  const isMinor = age !== null && age < 18;

                  return (
                    <PersonDocumentUpload
                      key={member.id}
                      personId={member.id}
                      personName={`${member.firstName} ${member.lastName}`}
                      isMinor={isMinor}
                      documents={personDocuments[member.id] || []}
                      onDocumentsChange={(docs) => setPersonDocuments(prev => ({ ...prev, [member.id]: docs }))}
                      onUpload={handleUploadFamilyMemberDocuments(member.id)}
                    />
                  );
                })}
              </div>

              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>{t.processingTime}</AlertDescription>
              </Alert>
            </section>
          )}


          {/* Step 5: Summary and Consent */}
          {currentStep === 5 && (
            <section className="bg-card border border-border rounded-lg p-6 space-y-6">
              <h2 className="text-2xl font-bold text-foreground">{t.section5Title}</h2>

              <div className="space-y-6">
                {/* Personal Info Summary */}
                <div className="border border-border rounded-lg p-4 space-y-3">
                  <h3 className="font-semibold text-foreground">{t.personalInfo}</h3>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="text-muted-foreground">{t.firstName}:</div>
                    <div className="font-medium">{firstName}</div>
                    <div className="text-muted-foreground">{t.lastName}:</div>
                    <div className="font-medium">{lastName}</div>
                    <div className="text-muted-foreground">{t.dateOfBirth}:</div>
                    <div className="font-medium">
                      {dateOfBirth ? format(dateOfBirth, "PP", { locale: language === "fr" ? fr : enCA }) : "-"}
                    </div>
                    <div className="text-muted-foreground">{t.nationality}:</div>
                    <div className="font-medium">{t.nationalities[nationality as keyof typeof t.nationalities] || nationality}</div>
                  </div>
                </div>

                {/* Contact Info Summary */}
                <div className="border border-border rounded-lg p-4 space-y-3">
                  <h3 className="font-semibold text-foreground">{t.contactInfo}</h3>
                  <div className="space-y-4">
                    {/* Addresses */}
                    {addresses.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-sm font-medium text-muted-foreground">{t.addressesTitle}:</p>
                        {addresses.map((addr) => (
                          <div key={addr.id} className="text-sm bg-muted/50 p-2 rounded">
                            <div className="flex items-center gap-2">
                              <Badge variant={addr.type === "principale" ? "default" : "secondary"} className="text-xs">
                                {addr.type === "principale" ? "Principale" : "Secondaire"}
                              </Badge>
                              {addr.isCorrespondence && (
                                <Badge variant="outline" className="text-xs gap-1">
                                  <Mail className="w-3 h-3" />
                                  Correspondance
                                </Badge>
                              )}
                            </div>
                            <div className="mt-1 font-medium">{addr.addressLine1}</div>
                            <div className="text-muted-foreground">{addr.city}, {addr.postalCode}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {/* Phone Numbers */}
                    {phones.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-border">
                        <p className="text-sm font-medium text-muted-foreground">{t.phonesTitle}:</p>
                        {phones.map((phone) => (
                          <div key={phone.id} className="text-sm bg-muted/50 p-2 rounded">
                            <div className="flex items-center gap-2">
                              <Badge variant={phone.type === "principal" ? "default" : "secondary"} className="text-xs">
                                {phone.type === "principal" ? "Principal" : "Secondaire"}
                              </Badge>
                            </div>
                            <div className="mt-1 font-medium">{phone.number}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-sm pt-2 border-t border-border">
                      <div className="text-muted-foreground">{t.email}:</div>
                      <div className="font-medium">{email}</div>
                    </div>
                  </div>
                </div>

                {/* Family Members Summary */}
                {includeFamily === "yes" && familyMembers.length > 0 && (
                  <div className="border border-border rounded-lg p-4 space-y-3">
                    <h3 className="font-semibold text-foreground">{t.familyInfo}</h3>
                    <div className="space-y-2">
                      {familyMembers.map((member) => (
                        <div key={member.id} className="text-sm">
                          {member.firstName} {member.lastName} - {t.familyRoleOptions[member.familyRole as keyof typeof t.familyRoleOptions] || member.familyRole}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Documents Summary */}
                <div className="border border-border rounded-lg p-4 space-y-3">
                  <h3 className="font-semibold text-foreground">{t.documentsInfo}</h3>
                  <div className="space-y-2 text-sm">
                    <div className="font-medium mb-2">{firstName} {lastName}</div>
                    {(personDocuments.anisa || []).length > 0 ? (
                      (personDocuments.anisa || []).map((doc) => (
                        <div key={doc.id} className="flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-success" />
                          <div className="flex-1">
                            <div className="text-xs text-muted-foreground">{doc.fileName}</div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-muted-foreground">
                        {language === 'fr' ? 'Aucun document' : 'No documents'}
                      </div>
                    )}

                    {/* Family members documents */}
                    {familyMembers.map((member) => {
                      const memberDocs = personDocuments[member.id] || [];

                      return (
                        <div key={member.id} className="mt-4 pt-4 border-t border-border">
                          <div className="font-medium mb-2">{member.firstName} {member.lastName}</div>
                          {memberDocs.length > 0 ? (
                            memberDocs.map((doc) => (
                              <div key={doc.id} className="flex items-center gap-2">
                                <CheckCircle className="w-4 h-4 text-success" />
                                <div className="flex-1">
                                  <div className="text-xs text-muted-foreground">{doc.fileName}</div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="text-xs text-muted-foreground">
                              {language === 'fr' ? 'Aucun document' : 'No documents'}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Consent */}
                {confirmationNumbers.length === 0 && (
                  <div className="border border-border rounded-lg p-4 space-y-4">
                    <div className="flex items-start space-x-3">
                      <Checkbox
                        id="consent"
                        checked={consent}
                        onCheckedChange={(checked) => setConsent(checked as boolean)}
                        className={errors.consent ? "border-destructive" : ""}
                      />
                      <Label
                        htmlFor="consent"
                        className="text-sm font-normal leading-relaxed cursor-pointer"
                      >
                        {t.consentText}
                      </Label>
                    </div>
                    {errors.consent && (
                      <p className="text-xs text-destructive">{errors.consent}</p>
                    )}
                  </div>
                )}

                {/* Confirmation Numbers Display */}
                {confirmationNumbers.length > 0 && (
                  <Alert className="border-success bg-success/10">
                    <CheckCircle className="h-5 w-5 text-success" />
                    <AlertDescription className="ml-2">
                      <div className="space-y-3">
                        <p className="font-semibold text-lg text-success">
                          {language === 'fr'
                            ? `${confirmationNumbers.length} demande(s) soumise(s) avec succès !`
                            : `${confirmationNumbers.length} application(s) submitted successfully!`}
                        </p>
                        <p className="text-sm text-foreground font-semibold">
                          {language === 'fr'
                            ? `Numéro${confirmationNumbers.length > 1 ? 's' : ''} de confirmation :`
                            : `Confirmation number${confirmationNumbers.length > 1 ? 's' : ''}:`}
                        </p>
                        <div className="space-y-2">
                          {confirmationNumbers.map((confNum, index) => (
                            <div key={index} className="flex items-center gap-2">
                              <span className="text-sm text-muted-foreground">#{index + 1}</span>
                              <p className="text-xl font-bold text-foreground font-mono">
                                {confNum}
                              </p>
                            </div>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                          {language === 'fr'
                            ? 'Veuillez conserver ces numéros pour vos dossiers. Vous recevrez un courriel de confirmation sous peu.'
                            : 'Please keep these numbers for your records. You will receive a confirmation email shortly.'}
                        </p>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </section>
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-6 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleSaveDraft(false)}
              className="gap-2"
            >
              <Save className="w-4 h-4" />
              {t.saveDraft}
            </Button>

            <div className="flex items-center gap-3">
              {currentStep > 1 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrevious}
                  className="gap-2"
                  disabled={isCreatingFamille}
                >
                  <ChevronLeft className="w-4 h-4" />
                  {t.previous}
                </Button>
              )}

              {currentStep < 5 && (
                <div className="flex flex-col items-end gap-2">
                  {currentStep === 4 && !areAllDocumentsReady() ? (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-block">
                            <Button
                              type="button"
                              onClick={handleNext}
                              className="gap-2"
                              disabled={isSaving || isCreatingFamille || (currentStep === 4 && !areAllDocumentsReady())}
                            >
                              {(isSaving || isCreatingFamille) ? (
                                <>
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                  {isSaving ? (
                                    language === 'fr' ? 'Mise à jour en cours...' : 'Updating...'
                                  ) : isCreatingFamille ? (
                                    familleExists
                                      ? (language === 'fr' ? 'Mise à jour en cours...' : 'Updating...')
                                      : (language === 'fr' ? 'Création en cours...' : 'Creating...')
                                  ) : (
                                    language === 'fr' ? 'Traitement en cours...' : 'Processing...'
                                  )}
                                </>
                              ) : (
                                <>
                                  {t.next}
                                  <ChevronRight className="w-4 h-4" />
                                </>
                              )}
                            </Button>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-xs">
                          <p className="text-sm flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                            <span>{t.documentsRequired}</span>
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  ) : (
                    <Button
                      type="button"
                      onClick={handleNext}
                      className="gap-2"
                      disabled={isSaving || isCreatingFamille || (currentStep === 4 && !areAllDocumentsReady())}
                    >
                      {(isSaving || isCreatingFamille) ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {isSaving ? (
                            language === 'fr' ? 'Mise à jour en cours...' : 'Updating...'
                          ) : isCreatingFamille ? (
                            familleExists
                              ? (language === 'fr' ? 'Mise à jour en cours...' : 'Updating...')
                              : (language === 'fr' ? 'Création en cours...' : 'Creating...')
                          ) : (
                            language === 'fr' ? 'Traitement en cours...' : 'Processing...'
                          )}
                        </>
                      ) : (
                        <>
                          {t.next}
                          <ChevronRight className="w-4 h-4" />
                        </>
                      )}
                    </Button>
                  )}
                </div>
              )}

              {currentStep === 5 && confirmationNumbers.length === 0 && (
                <Button
                  type="button"
                  onClick={handleSubmit}
                  className="gap-2"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {language === 'fr' ? 'Soumission en cours...' : 'Submitting...'}
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      {t.submit}
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default CoverageRequest;
