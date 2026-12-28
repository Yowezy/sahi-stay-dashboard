import { Separator } from '../../components/ui/separator';
import { cn } from '@/lib/utils';
import { ONBOARDING_STEP_LABELS, type OnboardingStep } from './onboardingSteps';

const STEPS: OnboardingStep[] = [1, 2, 3, 4];

interface OnboardingStepperProps {
  currentStep: OnboardingStep;
  /** Steps the server (or a just-saved form) already reports as done. */
  completedSteps: ReadonlySet<OnboardingStep>;
}

/**
 * Onboarding progress: the green stripe shows overall progress and the
 * ordered step labels name each step, with aria-current and label emphasis
 * on the active step. No numbered circles; the stripe is the indicator.
 * Mobile shows only the stripe.
 */
export function OnboardingStepper({ currentStep, completedSteps }: OnboardingStepperProps) {
  return (
    <nav aria-label="خطوات إعداد المنشأة">
      <div
        role="progressbar"
        aria-label="تقدم إعداد المنشأة"
        aria-valuemin={1}
        aria-valuemax={4}
        aria-valuenow={currentStep}
        className="mb-3 flex gap-1.5"
      >
        {STEPS.map((step) => (
          <span
            key={step}
            aria-hidden="true"
            data-filled={step <= currentStep || completedSteps.has(step)}
            className={cn(
              'h-1.5 flex-1 rounded-full',
              step <= currentStep || completedSteps.has(step)
                ? 'bg-[var(--brand-lime)]'
                : 'bg-muted',
            )}
          />
        ))}
      </div>
      <ol className="hidden items-center gap-2 sm:flex">
        {STEPS.map((step, index) => {
          const isCurrent = step === currentStep;
          const isCompleted = !isCurrent && (completedSteps.has(step) || step < currentStep);
          return (
            <li
              key={step}
              aria-current={isCurrent ? 'step' : undefined}
              className={cn(
                'flex items-center gap-2',
                index < STEPS.length - 1 ? 'min-w-0 flex-1' : 'shrink-0',
              )}
            >
              <span
                className={cn(
                  'truncate text-xs',
                  isCurrent
                    ? 'font-semibold text-foreground'
                    : isCompleted
                      ? 'font-medium text-foreground'
                      : 'text-muted-foreground',
                )}
              >
                {ONBOARDING_STEP_LABELS[step]}
                {isCompleted ? <span className="sr-only"> (مكتملة)</span> : null}
              </span>
              {index < STEPS.length - 1 ? (
                <Separator aria-hidden="true" className="min-w-3 flex-1" />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
