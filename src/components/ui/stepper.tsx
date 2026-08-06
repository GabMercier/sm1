import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface Step {
  number: number;
  title: string;
  completed: boolean;
  active: boolean;
}

interface StepperProps {
  steps: Step[];
  onStepClick?: (stepNumber: number) => void;
}

export const Stepper = ({ steps, onStepClick }: StepperProps) => {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between relative">
        {/* Progress line */}
        <div className="absolute top-5 left-0 w-full h-0.5 bg-muted -z-10">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{
              width: `${(steps.filter((s) => s.completed).length / (steps.length - 1)) * 100}%`,
            }}
          />
        </div>

        {/* Steps */}
        {steps.map((step, index) => {
          const isClickable = step.completed || step.active;
          
          return (
            <div 
              key={index} 
              className="flex flex-col items-center flex-1"
              onClick={() => isClickable && onStepClick?.(step.number)}
            >
              <div
                className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-200 bg-background",
                  step.completed && "bg-primary border-primary",
                  step.active && !step.completed && "border-primary",
                  !step.active && !step.completed && "border-muted",
                  isClickable && "cursor-pointer hover:scale-110"
                )}
              >
                {step.completed ? (
                  <Check className="w-5 h-5 text-primary-foreground" />
                ) : (
                  <span
                    className={cn(
                      "text-sm font-semibold",
                      step.active ? "text-primary" : "text-muted-foreground"
                    )}
                  >
                    {step.number}
                  </span>
                )}
              </div>
              <span
                className={cn(
                  "text-xs mt-2 text-center max-w-[100px]",
                  step.active ? "font-semibold text-foreground" : "text-muted-foreground",
                  isClickable && "cursor-pointer"
                )}
              >
                {step.title}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
