import { findNextStep, type FirstStep } from '@/lib/onboarding/first-steps';
import { NavIcon } from '@/components/ui/nav-icons';
import { StateActionButton } from '@/components/ui/screen-states';

/** Guia do primeiro acesso: os passos em ordem, com o próximo em destaque. */
export function FirstStepsCard({ title, steps }: { title: string; steps: FirstStep[] }) {
  const nextStep = findNextStep(steps);

  return (
    <section className="rounded-3xl border border-line bg-card p-5 sm:p-6">
      <h2 className="font-display text-[28px] font-extrabold leading-tight tracking-tight text-ink">
        {title}
      </h2>
      <ol className="mt-5">
        {steps.map((step, stepIndex) => (
          <StepItem
            key={step.title}
            step={step}
            stepNumber={stepIndex + 1}
            isNext={step === nextStep}
            isLast={stepIndex === steps.length - 1}
          />
        ))}
      </ol>
    </section>
  );
}

function StepItem({
  step,
  stepNumber,
  isNext,
  isLast,
}: {
  step: FirstStep;
  stepNumber: number;
  isNext: boolean;
  isLast: boolean;
}) {
  return (
    <li className="flex gap-3.5" aria-current={isNext ? 'step' : undefined}>
      <div className="flex flex-col items-center">
        <StepMarker stepNumber={stepNumber} isDone={step.isDone} isNext={isNext} />
        {!isLast && <span aria-hidden className="w-0.5 flex-1 bg-line" />}
      </div>
      <div className={`min-w-0 flex-1 ${isLast ? '' : 'pb-6'}`}>
        <h3
          className={`flex min-h-[32px] items-center text-[17px] font-extrabold ${
            step.isDone ? 'text-muted' : 'text-ink'
          }`}
        >
          {step.title}
          {step.isDone && <span className="sr-only"> (feito)</span>}
        </h3>
        {!step.isDone && (
          <>
            <p className="mt-0.5 text-[15px] font-medium text-muted">{step.description}</p>
            {step.action && (
              <div className="mt-3 flex flex-wrap gap-2">
                <StateActionButton action={step.action} tone={isNext ? 'highlight' : 'quiet'} />
                {step.secondaryAction && (
                  <StateActionButton action={step.secondaryAction} tone="quiet" />
                )}
              </div>
            )}
          </>
        )}
      </div>
    </li>
  );
}

function StepMarker({
  stepNumber,
  isDone,
  isNext,
}: {
  stepNumber: number;
  isDone: boolean;
  isNext: boolean;
}) {
  const toneClassName = isDone
    ? 'bg-done-bg text-done'
    : isNext
      ? 'bg-inverse text-on-inverse'
      : 'bg-chip text-muted';
  return (
    <span
      aria-hidden
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[15px] font-extrabold ${toneClassName}`}
    >
      {isDone ? <NavIcon name="check" className="h-4 w-4" strokeWidth={3} /> : stepNumber}
    </span>
  );
}
