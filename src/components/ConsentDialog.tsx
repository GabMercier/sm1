/**
 * ConsentDialog Component
 * Blocking modal dialog for users to set their consent level for family representatives
 * Supports multi-family scenarios where user needs to give consent for each family separately
 * Two-step flow per family: 1) Give access? Yes/No  2) If No: Read-only or Limited?
 */

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Card, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Shield, Eye, EyeOff, CheckCircle2, Users } from 'lucide-react';
import { ConsentLevel, updateConsent } from '../services/consentService';
import { useToast } from '../hooks/use-toast';
import { logger } from '@/lib/logger';
import type { NormalizedContactData } from '@/types/contact';

// Info about a family that needs consent
interface FamilyConsentInfo {
  familyId: string;
  familyName: string;
  membreFamilleId: string; // User's own MembreFamille record ID for this family
  representativeNames: string[]; // Names of representatives in this family
}

interface ConsentDialogProps {
  contactData: NormalizedContactData;
  onConsentSubmitted: () => void;
  language?: 'fr' | 'en';
}

export const ConsentDialog: React.FC<ConsentDialogProps> = ({
  contactData,
  onConsentSubmitted,
  language = 'fr',
}) => {
  const [familiesNeedingConsent, setFamiliesNeedingConsent] = useState<FamilyConsentInfo[]>([]);
  const [currentFamilyIndex, setCurrentFamilyIndex] = useState(0);
  const [step, setStep] = useState<1 | 2>(1); // Two-step flow per family
  const [giveAccess, setGiveAccess] = useState<'yes' | 'no' | null>(null); // Step 1 choice
  const [selectedConsent, setSelectedConsent] = useState<ConsentLevel>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const { toast } = useToast();

  // Check which families need consent on mount
  useEffect(() => {
    if (!contactData) return;

    logger.debug('Checking consent requirements for user:', contactData.contactId);

    const needsConsent: FamilyConsentInfo[] = [];

    // Group family members by family ID
    const familyGroups = new Map<string, typeof contactData.familyMembers>();
    contactData.familyMembers.forEach(member => {
      const familyId = member.vos_famille;
      if (!familyId) return;

      if (!familyGroups.has(familyId)) {
        familyGroups.set(familyId, []);
      }
      familyGroups.get(familyId)!.push(member);
    });

    logger.debug(`Found ${familyGroups.size} unique families`);

    // For each family, check if user's consent is missing
    familyGroups.forEach((members, familyId) => {
      // Find the current user's MembreFamille record for this family
      const userMemberRecord = members.find(m => m.vos_contact === contactData.contactId);

      if (!userMemberRecord) {
        return;
      }

      // Check if vos_consentement is null or missing
      // If the field is not present in the response, it means it's null in Dynamics
      const hasConsent = userMemberRecord.vos_consentement !== null &&
                         userMemberRecord.vos_consentement !== undefined;

      if (!hasConsent) {
        // Find representatives in this family (excluding current user)
        // User gives consent for OTHER representatives to access their data
        const representatives = members
          .filter(m => m.vos_representantfamilial === true && m.vos_contact !== contactData.contactId)
          .map(rep => rep.vos_contactname || `${rep.firstname || ''} ${rep.lastname || ''}`.trim())
          .filter(name => name); // Only include reps with names

        if (representatives.length > 0) {
          needsConsent.push({
            familyId,
            familyName: userMemberRecord.vos_famillename || `${language === 'fr' ? 'Famille' : 'Family'} ${familyId.substring(0, 8)}`,
            membreFamilleId: userMemberRecord.vos_membrefamilleid,
            representativeNames: representatives,
          });
        }
      }
    });

    logger.debug(`Total families needing consent: ${needsConsent.length}`);

    if (needsConsent.length > 0) {
      setFamiliesNeedingConsent(needsConsent);
      setDialogOpen(true);
    }
  }, [contactData, language]);

  const translations = {
    fr: {
      title: 'Gestion de la confidentialité familiale',
      step1Question: 'est-ce que vous consentez à ce que le représentant familial puisse avoir :',
      step1Description: 'est représentant(e) familial',
      step1DescriptionMultiple: 'sont représentants familiaux',
      fullAccess: 'Accès complet',
      fullAccessDescription: 'Le représentant peut consulter et modifier vos informations personnelles',
      limitedAccess: 'Limité',
      limitedAccessDescription: 'Choisir un accès restreint',
      step2Question: 'Quel type d\'accès limité souhaitez-vous accorder?',
      step2Description: 'Précisez le niveau de restriction',
      viewOnly: 'Consultation seulement',
      viewOnlyDescription: 'Le représentant peut consulter vos informations mais ne peut pas les modifier',
      nameOnly: 'Accès limité',
      nameOnlyDescription: 'Le représentant peut voir uniquement votre nom',
      back: 'Retour',
      submit: 'Confirmer mon choix',
      next: 'Suivant',
      submitting: 'Enregistrement...',
      successTitle: 'Consentement enregistré',
      successMessage: 'Votre niveau d\'accès a été enregistré avec succès.',
      errorTitle: 'Erreur',
      errorMessage: 'Une erreur s\'est produite lors de l\'enregistrement de votre consentement.',
      note: 'Vous pourrez modifier ce paramètre à tout moment dans votre profil.',
    },
    en: {
      title: 'Family Privacy Management',
      step1Question: 'do you consent to the family representative having:',
      step1Description: 'is a family representative',
      step1DescriptionMultiple: 'are family representatives',
      fullAccess: 'Full Access',
      fullAccessDescription: 'The representative can view and edit your personal information',
      limitedAccess: 'Limited',
      limitedAccessDescription: 'Choose restricted access',
      step2Question: 'What type of limited access do you want to grant?',
      step2Description: 'Specify the restriction level',
      viewOnly: 'View Only',
      viewOnlyDescription: 'The representative can view your information but cannot edit it',
      nameOnly: 'Limited Access',
      nameOnlyDescription: 'The representative can only see your name',
      back: 'Back',
      submit: 'Confirm my choice',
      next: 'Next',
      submitting: 'Saving...',
      successTitle: 'Consent recorded',
      successMessage: 'Your access level has been successfully recorded.',
      errorTitle: 'Error',
      errorMessage: 'An error occurred while saving your consent.',
      note: 'You can change this setting at any time in your profile.',
    },
  };

  const t = translations[language];

  // Return null if no families need consent
  if (familiesNeedingConsent.length === 0) {
    return null;
  }

  const currentFamily = familiesNeedingConsent[currentFamilyIndex];
  const isLastFamily = currentFamilyIndex === familiesNeedingConsent.length - 1;

  // Format representative names for display
  const repNamesDisplay = currentFamily.representativeNames.length > 0
    ? currentFamily.representativeNames.join(', ')
    : (language === 'fr' ? 'Le représentant familial' : 'The family representative');

  const repDescription = currentFamily.representativeNames.length > 1
    ? t.step1DescriptionMultiple
    : t.step1Description;

  const handleStep1Choice = (choice: 'yes' | 'no') => {
    setGiveAccess(choice);
    if (choice === 'yes') {
      // If yes, consent is 'full' - go directly to submit
      setSelectedConsent('full');
      setStep(1); // Stay on step 1 but with full consent selected
    } else {
      // If no, go to step 2 to choose between viewonly and limited
      setStep(2);
      setSelectedConsent(null); // Reset selection for step 2
    }
  };

  const handleBack = () => {
    setStep(1);
    setGiveAccess(null);
    setSelectedConsent(null);
  };

  const handleSubmit = async () => {
    if (!selectedConsent) {
      return;
    }

    setIsSubmitting(true);

    try {
      logger.flow(`Updating consent for family ${currentFamily.familyId}:`, {
        membreFamilleId: currentFamily.membreFamilleId,
        consentLevel: selectedConsent,
      });

      const result = await updateConsent(currentFamily.membreFamilleId, selectedConsent);

      if (result.success) {
        logger.flow(`Consent updated for family ${currentFamily.familyId}`);

        // Check if there are more families to process
        if (!isLastFamily) {
          // Move to next family
          toast({
            title: t.successTitle,
            description: t.successMessage,
          });

          // Reset state for next family
          setCurrentFamilyIndex(currentFamilyIndex + 1);
          setStep(1);
          setGiveAccess(null);
          setSelectedConsent(null);
          setIsSubmitting(false);
        } else {
          // All families processed
          toast({
            title: t.successTitle,
            description: language === 'fr'
              ? 'Votre consentement a été enregistré pour toutes les familles.'
              : 'Your consent has been saved for all families.',
          });

          // Wait a moment for the user to see the success message
          setTimeout(() => {
            setDialogOpen(false);
            onConsentSubmitted();
          }, 1000);
        }
      } else {
        toast({
          title: t.errorTitle,
          description: result.message || t.errorMessage,
          variant: 'destructive',
        });
        setIsSubmitting(false);
      }
    } catch (error) {
      logger.error('Error submitting consent:', error);
      toast({
        title: t.errorTitle,
        description: t.errorMessage,
        variant: 'destructive',
      });
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={dialogOpen} modal>
      <DialogContent
        className="sm:max-w-[600px]"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="text-2xl flex items-center justify-between">
            <span>{t.title}</span>
            {familiesNeedingConsent.length > 1 && (
              <span className="text-sm font-normal text-muted-foreground">
                {language === 'fr' ? 'Famille' : 'Family'} {currentFamilyIndex + 1} {language === 'fr' ? 'sur' : 'of'} {familiesNeedingConsent.length}
              </span>
            )}
          </DialogTitle>
          {step === 1 && (
            <DialogDescription className="text-base pt-2">
              <div className="flex items-start gap-2">
                <Users className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-foreground mb-1">{currentFamily.familyName}</div>
                  <span>
                    <strong>{repNamesDisplay}</strong> {repDescription}
                  </span>
                </div>
              </div>
            </DialogDescription>
          )}
        </DialogHeader>

        <div className="py-6">
          {/* STEP 1: Give access? */}
          {step === 1 && (
            <>
              <Label className="text-lg font-medium mb-4 block">{t.step1Question}</Label>

              <div className="space-y-3">
                {/* Full Access Option */}
                <Card
                  className={`cursor-pointer transition-all ${
                    giveAccess === 'yes'
                      ? 'border-primary border-2 bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                  onClick={() => handleStep1Choice('yes')}
                >
                  <CardHeader className="p-4">
                    <div className="flex items-start gap-3">
                      <RadioGroup
                        value={giveAccess || undefined}
                        onValueChange={(val) => handleStep1Choice(val as 'yes' | 'no')}
                      >
                        <RadioGroupItem value="yes" id="yes" className="mt-1" />
                      </RadioGroup>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Shield className="h-5 w-5 text-green-600" />
                          <CardTitle className="text-base">{t.fullAccess}</CardTitle>
                          {giveAccess === 'yes' && (
                            <CheckCircle2 className="h-5 w-5 text-primary ml-auto" />
                          )}
                        </div>
                        <CardDescription className="mt-2 text-sm">
                          {t.fullAccessDescription}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>

                {/* Limited Option - Go to Step 2 */}
                <Card
                  className={`cursor-pointer transition-all ${
                    giveAccess === 'no'
                      ? 'border-primary border-2 bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                  onClick={() => handleStep1Choice('no')}
                >
                  <CardHeader className="p-4">
                    <div className="flex items-start gap-3">
                      <RadioGroup
                        value={giveAccess || undefined}
                        onValueChange={(val) => handleStep1Choice(val as 'yes' | 'no')}
                      >
                        <RadioGroupItem value="no" id="no" className="mt-1" />
                      </RadioGroup>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <EyeOff className="h-5 w-5 text-gray-600" />
                          <CardTitle className="text-base">{t.limitedAccess}</CardTitle>
                          {giveAccess === 'no' && (
                            <CheckCircle2 className="h-5 w-5 text-primary ml-auto" />
                          )}
                        </div>
                        <CardDescription className="mt-2 text-sm">
                          {t.limitedAccessDescription}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              </div>

              <p className="text-sm text-muted-foreground mt-4 italic">{t.note}</p>
            </>
          )}

          {/* STEP 2: Read-only or Limited? */}
          {step === 2 && (
            <>
              <Label className="text-lg font-medium mb-2 block">{t.step2Question}</Label>
              <p className="text-sm text-muted-foreground mb-4">{t.step2Description}</p>

              <RadioGroup
                value={selectedConsent || undefined}
                onValueChange={(value) => setSelectedConsent(value as ConsentLevel)}
                className="space-y-3"
              >
                {/* Consultation seulement (View Only) */}
                <Card
                  className={`cursor-pointer transition-all ${
                    selectedConsent === 'viewonly'
                      ? 'border-primary border-2 bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                  onClick={() => setSelectedConsent('viewonly')}
                >
                  <CardHeader className="p-4">
                    <div className="flex items-start gap-3">
                      <RadioGroupItem value="viewonly" id="viewonly" className="mt-1" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Eye className="h-5 w-5 text-blue-600" />
                          <CardTitle className="text-base">
                            {t.viewOnly}
                          </CardTitle>
                          {selectedConsent === 'viewonly' && (
                            <CheckCircle2 className="h-5 w-5 text-primary ml-auto" />
                          )}
                        </div>
                        <CardDescription className="mt-2 text-sm">
                          {t.viewOnlyDescription}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>

                {/* Accès limité (Name Only) */}
                <Card
                  className={`cursor-pointer transition-all ${
                    selectedConsent === 'limited'
                      ? 'border-primary border-2 bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50'
                  }`}
                  onClick={() => setSelectedConsent('limited')}
                >
                  <CardHeader className="p-4">
                    <div className="flex items-start gap-3">
                      <RadioGroupItem value="limited" id="limited" className="mt-1" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <EyeOff className="h-5 w-5 text-gray-600" />
                          <CardTitle className="text-base">
                            {t.nameOnly}
                          </CardTitle>
                          {selectedConsent === 'limited' && (
                            <CheckCircle2 className="h-5 w-5 text-primary ml-auto" />
                          )}
                        </div>
                        <CardDescription className="mt-2 text-sm">
                          {t.nameOnlyDescription}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              </RadioGroup>
            </>
          )}
        </div>

        <DialogFooter className="flex gap-2">
          {step === 2 && (
            <Button onClick={handleBack} variant="outline" disabled={isSubmitting}>
              {t.back}
            </Button>
          )}
          <Button
            onClick={handleSubmit}
            disabled={!selectedConsent || isSubmitting}
            className="flex-1 sm:flex-none"
            size="lg"
          >
            {isSubmitting ? t.submitting : (isLastFamily ? t.submit : t.next)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
