import { Icon } from '../../components/Icon';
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
 * shadcn stepper pattern composed from existing Sahi primitives: an ordered
 * list with aria-current on the active step, a check for completed steps,
 * the step number for the current step, and muted numbers ahead. Mobile
 * shows only the green progress stripe; the stripe is enough.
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
                aria-hidden="true"
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                  isCurrent &&
                    'border-primary bg-primary text-primary-foreground',
                  isCompleted && 'border-primary bg-primary/10 text-primary',
                  !isCurrent &&
                    !isCompleted &&
                    'border-border bg-muted/40 text-muted-foreground',
                )}
              >
                {isCompleted ? <Icon name="check" size={16} /> : step}
              </span>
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
