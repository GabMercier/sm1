/**
 * ConsentSettings Component
 * Section in profile for users to view and change their consent level
 * Supports multi-family consent management
 */

import React, { useState, useEffect } from 'react';
import { logger } from '@/lib/logger';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Label } from './ui/label';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Shield, Eye, EyeOff, CheckCircle2, Info, Users } from 'lucide-react';
import { ConsentLevel, updateConsent, getConsentDisplay } from '../services/consentService';
import { useToast } from '../hooks/use-toast';
import { Alert, AlertDescription } from './ui/alert';
import { Separator } from './ui/separator';

interface FamilyConsent {
  membreFamilleId: string;
  familyId: string;
  familyName: string;
  currentConsentLevel: ConsentLevel;
  representativeNames: string[];
}

interface ConsentSettingsProps {
  // Legacy single-family props (for backwards compatibility)
  membreFamilleId?: string;
  currentConsentLevel?: ConsentLevel;
  representativeNames?: string[];

  // Multi-family props
  families?: FamilyConsent[];

  onConsentUpdated?: () => void;
  language?: 'fr' | 'en';
}

export const ConsentSettings: React.FC<ConsentSettingsProps> = ({
  membreFamilleId,
  currentConsentLevel,
  onConsentUpdated,
  language = 'fr',
  representativeNames = [],
  families = [],
}) => {
  // Multi-family mode: track consent changes for each family
  const [familyConsents, setFamilyConsents] = useState<Record<string, ConsentLevel>>(() => {
    const initial: Record<string, ConsentLevel> = {};
    families.forEach(family => {
      initial[family.familyId] = family.currentConsentLevel || 'limited';
    });
    return initial;
  });

  // Update state when families prop changes (e.g., when data loads)
  useEffect(() => {
    logger.debug('ConsentSettings: families prop changed, updating state:', families);
    const updated: Record<string, ConsentLevel> = {};
    families.forEach(family => {
      updated[family.familyId] = family.currentConsentLevel || 'limited';
      logger.debug(`Family ${family.familyName}: ${family.currentConsentLevel || 'limited'}`);
    });
    setFamilyConsents(updated);
  }, [families]);

  // Single-family mode (legacy): track single consent level
  const [selectedConsent, setSelectedConsent] = useState<ConsentLevel>(
    currentConsentLevel || 'limited'
  );

  // Update single consent when prop changes
  useEffect(() => {
    if (currentConsentLevel) {
      setSelectedConsent(currentConsentLevel);
    }
  }, [currentConsentLevel]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  // Determine if we're in multi-family mode
  const isMultiFamilyMode = families.length > 0;

  // Format representative names for display
  const repNamesDisplay = representativeNames.length > 0
    ? representativeNames.join(', ')
    : (language === 'fr' ? 'Les représentants familiaux' : 'Family representatives');

  const repDescription = representativeNames.length > 1
    ? (language === 'fr' ? 'sont représentants familiaux' : 'are family representatives')
    : (language === 'fr' ? 'est représentant(e) familial' : 'is a family representative');

  const translations = {
    fr: {
      title: 'Gestion du consentement familial',
      description:
        'Contrôlez le niveau d\'accès que les représentants familiaux ont à vos informations personnelles.',
      currentLevel: 'Niveau actuel',
      question: 'Modifier le niveau d\'accès',
      save: 'Enregistrer les modifications',
      saving: 'Enregistrement...',
      cancel: 'Annuler',
      successTitle: 'Consentement modifié',
      successMessage: 'Votre niveau d\'accès a été modifié avec succès.',
      errorTitle: 'Erreur',
      errorMessage: 'Une erreur s\'est produite lors de la modification de votre consentement.',
      noChanges: 'Aucun changement à enregistrer',
      info: 'Ce paramètre contrôle ce que les autres représentants familiaux peuvent voir et modifier dans vos informations personnelles. Vous pouvez le changer à tout moment.',
    },
    en: {
      title: 'Family Consent Management',
      description:
        'Control the level of access that family representatives have to your personal information.',
      currentLevel: 'Current level',
      question: 'Modify access level',
      save: 'Save changes',
      saving: 'Saving...',
      cancel: 'Cancel',
      successTitle: 'Consent modified',
      successMessage: 'Your access level has been successfully modified.',
      errorTitle: 'Error',
      errorMessage: 'An error occurred while modifying your consent.',
      noChanges: 'No changes to save',
      info: 'This setting controls what other family representatives can see and edit in your personal information. You can change it at any time.',
    },
  };

  const t = translations[language];

  const consentOptions: Array<{ value: ConsentLevel; icon: React.ReactNode }> = [
    {
      value: 'full',
      icon: <Shield className="h-5 w-5 text-green-600" />,
    },
    {
      value: 'viewonly',
      icon: <Eye className="h-5 w-5 text-blue-600" />,
    },
    {
      value: 'limited',
      icon: <EyeOff className="h-5 w-5 text-gray-600" />,
    },
  ];

  // Check if there are changes
  const hasChanges = isMultiFamilyMode
    ? families.some(family => familyConsents[family.familyId] !== family.currentConsentLevel)
    : selectedConsent !== currentConsentLevel;

  const handleSave = async () => {
    if (!hasChanges) {
      toast({
        title: t.noChanges,
        variant: 'default',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      if (isMultiFamilyMode) {
        // Multi-family mode: update consent for each changed family
        const updates = families
          .filter(family => familyConsents[family.familyId] !== family.currentConsentLevel)
          .map(family => updateConsent(family.membreFamilleId, familyConsents[family.familyId]));

        const results = await Promise.all(updates);
        const allSuccessful = results.every(r => r.success);

        if (allSuccessful) {
          toast({
            title: t.successTitle,
            description: t.successMessage,
          });

          if (onConsentUpdated) {
            onConsentUpdated();
          }
        } else {
          toast({
            title: t.errorTitle,
            description: t.errorMessage,
            variant: 'destructive',
          });
        }
      } else {
        // Single-family mode (legacy)
        const result = await updateConsent(membreFamilleId!, selectedConsent);

        if (result.success) {
          toast({
            title: t.successTitle,
            description: t.successMessage,
          });

          if (onConsentUpdated) {
            onConsentUpdated();
          }
        } else {
          toast({
            title: t.errorTitle,
            description: result.message || t.errorMessage,
            variant: 'destructive',
          });
        }
      }
    } catch (error) {
      logger.error('Error updating consent:', error);
      toast({
        title: t.errorTitle,
        description: t.errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (isMultiFamilyMode) {
      // Reset all families to original consent levels
      const reset: Record<string, ConsentLevel> = {};
      families.forEach(family => {
        reset[family.familyId] = family.currentConsentLevel || 'limited';
      });
      setFamilyConsents(reset);
    } else {
      setSelectedConsent(currentConsentLevel || 'limited');
    }
  };

  const currentDisplay = getConsentDisplay(currentConsentLevel, language);

  // Helper to render consent selector for a single family
  const renderFamilyConsentSection = (
    familyId: string,
    familyName: string,
    currentLevel: ConsentLevel,
    reps: string[],
    isMultiFamily: boolean
  ) => {
    const repNamesDisplay = reps.length > 0
      ? reps.join(', ')
      : (language === 'fr' ? 'Les représentants familiaux' : 'Family representatives');

    const repDescription = reps.length > 1
      ? (language === 'fr' ? 'sont représentants familiaux' : 'are family representatives')
      : (language === 'fr' ? 'est représentant(e) familial' : 'is a family representative');

    const currentDisplayForFamily = getConsentDisplay(currentLevel, language);
    const selectedValue = isMultiFamily ? familyConsents[familyId] : selectedConsent;

    return (
      <div key={familyId} className="space-y-4">
        {isMultiFamily && (
          <div className="font-semibold text-lg flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            {familyName}
          </div>
        )}

        {/* Representative names display */}
        {reps.length > 0 && (
          <div className="flex items-center gap-2 p-3 bg-muted rounded-md">
            <Users className="h-5 w-5 text-primary flex-shrink-0" />
            <span className="text-sm">
              <strong>{repNamesDisplay}</strong> {repDescription}
            </span>
          </div>
        )}

        {/* Current consent level display */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">{t.currentLevel}</Label>
          <div className="flex items-center gap-2 p-3 bg-muted rounded-md">
            {consentOptions.find((o) => o.value === currentLevel)?.icon}
            <div>
              <div className="font-medium">{currentDisplayForFamily.title}</div>
              <div className="text-sm text-muted-foreground">{currentDisplayForFamily.description}</div>
            </div>
          </div>
        </div>

        {/* Consent level selector */}
        <div className="space-y-3">
          <Label className="text-sm font-medium">{t.question}</Label>

          <RadioGroup
            value={selectedValue || undefined}
            onValueChange={(value) => {
              if (isMultiFamily) {
                setFamilyConsents(prev => ({ ...prev, [familyId]: value as ConsentLevel }));
              } else {
                setSelectedConsent(value as ConsentLevel);
              }
            }}
            className="space-y-2"
          >
            {consentOptions.map((option) => {
              const display = getConsentDisplay(option.value, language);
              const isSelected = selectedValue === option.value;

              return (
                <div
                  key={option.value}
                  className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 hover:border-primary/50 hover:bg-gray-50'
                  }`}
                  onClick={() => {
                    if (isMultiFamily) {
                      setFamilyConsents(prev => ({ ...prev, [familyId]: option.value }));
                    } else {
                      setSelectedConsent(option.value);
                    }
                  }}
                >
                  <RadioGroupItem
                    value={option.value || 'limited'}
                    id={`consent-${familyId}-${option.value}`}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      {option.icon}
                      <Label
                        htmlFor={`consent-${familyId}-${option.value}`}
                        className="font-medium cursor-pointer"
                      >
                        {display.title}
                      </Label>
                      {isSelected && (
                        <CheckCircle2 className="h-4 w-4 text-primary ml-auto" />
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{display.description}</p>
                  </div>
                </div>
              );
            })}
          </RadioGroup>
        </div>
      </div>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.title}</CardTitle>
        <CardDescription>{t.description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Info alert */}
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>{t.info}</AlertDescription>
        </Alert>

        {/* Multi-family mode: render section for each family */}
        {isMultiFamilyMode ? (
          <div className="space-y-6">
            {families.map((family, index) => (
              <React.Fragment key={family.familyId}>
                {renderFamilyConsentSection(
                  family.familyId,
                  family.familyName,
                  family.currentConsentLevel,
                  family.representativeNames,
                  true
                )}
                {index < families.length - 1 && <Separator className="my-6" />}
              </React.Fragment>
            ))}
          </div>
        ) : (
          /* Single-family mode (legacy) */
          renderFamilyConsentSection(
            membreFamilleId || 'single',
            '',
            currentConsentLevel || 'limited',
            representativeNames,
            false
          )
        )}

        {/* Action buttons */}
        {hasChanges && (
          <div className="flex gap-2 pt-2">
            <Button
              onClick={handleSave}
              disabled={isSubmitting}
              className="flex-1"
            >
              {isSubmitting ? t.saving : t.save}
            </Button>
            <Button
              onClick={handleCancel}
              variant="outline"
              disabled={isSubmitting}
              className="flex-1"
            >
              {t.cancel}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
