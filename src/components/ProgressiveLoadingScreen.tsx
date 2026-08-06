import { useMemo } from 'react';
import { useLanguage } from '@/hooks/use-language';
import { Progress } from '@/components/ui/progress';
import { Loader2, Shield, Users, User, CheckCircle } from 'lucide-react';

export interface LoadingStage {
  key: string;
  isLoading: boolean;
  isComplete: boolean;
}

interface ProgressiveLoadingScreenProps {
  stages: LoadingStage[];
}

const stageConfig: Record<string, {
  icon: typeof User;
  fr: string;
  en: string;
}> = {
  contactData: {
    icon: User,
    fr: 'Chargement de votre profil',
    en: 'Loading your profile',
  },
  familyData: {
    icon: Users,
    fr: 'Récupération des données familiales',
    en: 'Retrieving family data',
  },
  permissions: {
    icon: Shield,
    fr: 'Vérification des permissions',
    en: 'Verifying permissions',
  },
};

export function ProgressiveLoadingScreen({ stages }: ProgressiveLoadingScreenProps) {
  const { language } = useLanguage();

  // Calculate progress percentage
  const { progress, currentStageIndex } = useMemo(() => {
    const total = stages.length;
    let completed = 0;
    let activeIndex = 0;

    for (let i = 0; i < stages.length; i++) {
      if (stages[i].isComplete) {
        completed++;
        activeIndex = i + 1;
      } else if (stages[i].isLoading) {
        activeIndex = i;
        completed += 0.3;
        break;
      }
    }

    return {
      progress: Math.min(Math.round((completed / total) * 100), 95),
      currentStageIndex: Math.min(activeIndex, stages.length - 1),
    };
  }, [stages]);

  const currentStage = stages[currentStageIndex];
  const config = stageConfig[currentStage?.key];
  const message = config
    ? (language === 'fr' ? config.fr : config.en)
    : (language === 'fr' ? 'Chargement' : 'Loading');

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30">
      <div className="flex flex-col items-center gap-6 max-w-md w-full px-6">
        {/* Spinner */}
        <Loader2 className="h-12 w-12 animate-spin text-primary" />

        {/* Message */}
        <div className="text-center space-y-2">
          <h2 className="text-xl font-semibold text-foreground">
            {message}...
          </h2>
          <p className="text-sm text-muted-foreground">
            {language === 'fr' ? 'Veuillez patienter' : 'Please wait'}
          </p>
        </div>

        {/* Progress bar */}
        <div className="w-full space-y-3">
          <Progress value={progress} className="h-2" />

          {/* Stage checklist */}
          <div className="space-y-2">
            {stages.map((stage, i) => {
              const cfg = stageConfig[stage.key];
              if (!cfg) return null;
              const Icon = cfg.icon;
              const label = language === 'fr' ? cfg.fr : cfg.en;
              const isActive = i === currentStageIndex && stage.isLoading;
              const isDone = stage.isComplete;

              return (
                <div
                  key={stage.key}
                  className={`flex items-center gap-2 text-sm transition-all duration-300 ${
                    isDone
                      ? 'text-muted-foreground'
                      : isActive
                      ? 'text-foreground font-medium'
                      : 'text-muted-foreground/50'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                  ) : isActive ? (
                    <Loader2 className="h-4 w-4 text-primary animate-spin flex-shrink-0" />
                  ) : (
                    <Icon className="h-4 w-4 flex-shrink-0" />
                  )}
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
