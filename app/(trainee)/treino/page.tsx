'use client';

import { useCallback, useEffect } from 'react';
import Link from 'next/link';
import type { CurrentProgram, Workout } from '@/lib/types';
import { useAuth } from '@/lib/auth/auth-context';
import { wireAutoFlush } from '@/lib/offline/queue';
import { useCurrentProgram } from '@/lib/programs/use-current-program';
import { PROGRAM_TYPE_RULES } from '@/lib/programs/program-type-rules';
import { resolveTodayPlan, type TodayPlan } from '@/lib/trainee/today-plan';
import { type TodayData, useTodayData } from '@/lib/trainee/use-today-data';
import { useTrainerLinks } from '@/lib/trainee/use-trainer-links';
import {
  collectCompletedDayKeys,
  describeExerciseCount,
  describeLastCompletion,
  findLastCompletionByWorkoutId,
  greetingForHour,
  shortWeekdayLabel,
  workoutLetter,
} from '@/lib/trainee/workout-history';
import { AppHeader } from '@/components/layout/app-header';
import { TraineeFirstSteps } from '@/components/onboarding/trainee-first-steps';
import { ConnectionStatus } from '@/components/layout/connection-status';
import { PwaInstallBanner } from '@/components/layout/pwa-install-banner';
import { PushOptIn } from '@/components/layout/push-opt-in';
import { CurrentTrainerCard } from '@/components/trainee/current-trainer-card';
import { ProgramProgressCard } from '@/components/trainee/program-progress-card';
import { TodayHero, TodayHeroError, TodayHeroSkeleton } from '@/components/trainee/today-hero';
import { TrainerInviteCard } from '@/components/trainee/trainer-invite-card';
import { WeekStrip } from '@/components/trainee/week-strip';
import { Pill, WorkoutListItem } from '@/components/trainee/workout-list-item';
import { NavIcon } from '@/components/ui/nav-icons';
import { ChallengeCompletedCelebration } from '@/components/programs/challenge-completed-celebration';

const MAXIMUM_OTHER_WORKOUTS = 4;
const INVITE_ELEMENT_ID = 'convite-do-personal';

function describeToday(): string {
  return new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Tela Hoje: a ação do dia em destaque e, abaixo, só o que ajuda. */
export default function TodayPage() {
  const { user } = useAuth();
  const { data, hasFailed, reload } = useTodayData();
  const {
    currentProgram,
    isCurrentProgramLoaded,
    celebration,
    loadCurrentProgram,
    openAchievementOfCurrentProgram,
    closeCelebration,
  } = useCurrentProgram();

  const reloadWorkoutsAndProgram = useCallback(async () => {
    await Promise.all([reload(), loadCurrentProgram()]);
  }, [reload, loadCurrentProgram]);
  const trainerLinks = useTrainerLinks({ onLinkAccepted: () => void reloadWorkoutsAndProgram() });

  useEffect(() => {
    // marcações feitas sem rede sobem ao abrir o app, não só ao voltar para a sessão
    wireAutoFlush();
    void reloadWorkoutsAndProgram();
    // o app instalado volta do segundo plano sem recarregar: "hoje" pode já ser outro dia
    const reloadWhenVisible = () => {
      if (document.visibilityState === 'visible') void reloadWorkoutsAndProgram();
    };
    document.addEventListener('visibilitychange', reloadWhenVisible);
    return () => document.removeEventListener('visibilitychange', reloadWhenVisible);
  }, [reloadWorkoutsAndProgram]);

  const programWithDeadline = currentProgram?.hasDeadline ? currentProgram : null;
  const isFirstAccess =
    data !== null &&
    data.assignedWorkouts.length === 0 &&
    data.historyEntries.length === 0 &&
    programWithDeadline === null;
  // o guia depende do vínculo: espera os dois para não trocar de passo na frente da pessoa
  const areLinksLoaded = trainerLinks.isCurrentLinkLoaded && trainerLinks.arePendingLinksLoaded;
  const isReady = data !== null && isCurrentProgramLoaded && (!isFirstAccess || areLinksLoaded);
  const hasAnyFailed = hasFailed || (isFirstAccess && trainerLinks.hasCurrentLinkFailed);
  const firstName = user?.name.split(' ')[0] ?? '';

  function retryEverything() {
    void reloadWorkoutsAndProgram();
    if (trainerLinks.hasCurrentLinkFailed) void trainerLinks.reloadCurrentLink();
  }

  return (
    <>
      <AppHeader
        eyebrow={describeToday()}
        title={`${greetingForHour(new Date().getHours())}, ${firstName}`}
      />
      <ConnectionStatus />

      <div className="space-y-3.5 p-4 pb-28">
        {isReady && isFirstAccess && (
          <TraineeFirstSteps
            username={user?.username ?? ''}
            currentLink={trainerLinks.currentLink}
            pendingLink={trainerLinks.pendingLinks[0]}
            inviteElementId={INVITE_ELEMENT_ID}
            onCheckWorkouts={reloadWorkoutsAndProgram}
          />
        )}
        {isReady && !isFirstAccess && (
          <TodayContent
            data={data}
            programWithDeadline={programWithDeadline}
            onOpenAchievement={openAchievementOfCurrentProgram}
          />
        )}
        {!isReady && hasAnyFailed && <TodayHeroError onRetry={retryEverything} />}
        {!isReady && !hasAnyFailed && <TodayHeroSkeleton />}

        {trainerLinks.feedback && (
          <div
            role={trainerLinks.feedback.kind === 'error' ? 'alert' : 'status'}
            className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-bold ${
              trainerLinks.feedback.kind === 'error'
                ? 'bg-skip-bg text-skip'
                : 'bg-done-bg text-done-ink'
            }`}
          >
            <span>{trainerLinks.feedback.message}</span>
            <button
              type="button"
              onClick={trainerLinks.dismissFeedback}
              className="min-h-[44px] shrink-0 underline underline-offset-4"
            >
              Fechar
            </button>
          </div>
        )}
        {trainerLinks.pendingLinks.length > 0 && (
          <div id={INVITE_ELEMENT_ID} className="space-y-3.5">
            {trainerLinks.pendingLinks.map((link) => (
              <TrainerInviteCard
                key={link.id}
                link={link}
                isBusy={trainerLinks.busyLinkId === link.id}
                onAccept={() => void trainerLinks.acceptLink(link)}
                onReject={() => void trainerLinks.rejectLink(link)}
              />
            ))}
          </div>
        )}
        {/* sem vínculo no primeiro acesso, o guia já mostra o apelido */}
        {trainerLinks.isCurrentLinkLoaded && (trainerLinks.currentLink || !isFirstAccess) && (
          <CurrentTrainerCard
            currentLink={trainerLinks.currentLink}
            username={user?.username}
            isBusy={trainerLinks.busyLinkId === trainerLinks.currentLink?.id}
            onEndLink={trainerLinks.endLink}
          />
        )}
        {isReady && data.assignedWorkouts.length > 0 && <PushOptIn />}
        <PwaInstallBanner />
      </div>

      {celebration && (
        <ChallengeCompletedCelebration
          programReport={celebration.programReport}
          onClose={closeCelebration}
        />
      )}
    </>
  );
}

function TodayContent({
  data,
  programWithDeadline,
  onOpenAchievement,
}: {
  data: TodayData;
  programWithDeadline: CurrentProgram | null;
  onOpenAchievement: () => void;
}) {
  const { assignedWorkouts, historyEntries, todayResponse, unreadNotesCount } = data;
  const activeProgram = programWithDeadline?.status === 'ACTIVE' ? programWithDeadline : null;
  const programWorkoutIds = new Set(
    activeProgram?.program.workouts.map((workout) => workout.id) ?? [],
  );
  const plan = resolveTodayPlan({
    assignedWorkouts,
    historyEntries,
    todayResponse,
    priorityWorkoutIds: programWorkoutIds,
  });

  return (
    <>
      <TodayHero plan={plan} />
      {programWithDeadline && (
        <ProgramProgressCard
          currentProgram={programWithDeadline}
          onOpenAchievement={onOpenAchievement}
        />
      )}
      <WeekStrip completedDayKeys={collectCompletedDayKeys(historyEntries)} />
      {unreadNotesCount > 0 && <UnreadNotesLink unreadNotesCount={unreadNotesCount} />}
      <OtherWorkouts
        data={data}
        plan={plan}
        activeProgram={activeProgram}
        programWorkoutIds={programWorkoutIds}
      />
    </>
  );
}

function UnreadNotesLink({ unreadNotesCount }: { unreadNotesCount: number }) {
  return (
    <Link
      href="/treino/recados"
      className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-line bg-card px-4 text-[15px] font-extrabold text-ink transition active:scale-[.99]"
    >
      <NavIcon name="notes" className="h-5 w-5 shrink-0 text-brand-ink" />
      <span className="flex-1">
        {unreadNotesCount === 1
          ? '1 recado novo do seu personal'
          : `${unreadNotesCount} recados novos do seu personal`}
      </span>
      <NavIcon name="chevron-right" className="h-5 w-5 shrink-0 text-muted" />
    </Link>
  );
}

function OtherWorkouts({
  data,
  plan,
  activeProgram,
  programWorkoutIds,
}: {
  data: TodayData;
  plan: TodayPlan;
  activeProgram: CurrentProgram | null;
  programWorkoutIds: Set<string>;
}) {
  const activeWorkouts = data.assignedWorkouts.filter((workout) => workout.active);
  // mesma ordem (e mesmas letras) da aba Treinos: primeiro os do programa
  const orderedWorkouts = [
    ...activeWorkouts.filter((workout) => programWorkoutIds.has(workout.id)),
    ...activeWorkouts.filter((workout) => !programWorkoutIds.has(workout.id)),
  ];
  const highlightedWorkoutId = 'workout' in plan ? plan.workout.id : null;
  const otherWorkouts = orderedWorkouts.filter((workout) => workout.id !== highlightedWorkoutId);
  if (otherWorkouts.length === 0) return null;

  const lastCompletionByWorkoutId = findLastCompletionByWorkoutId(data.historyEntries);

  function describeWorkout(workout: Workout): string {
    const lastCompletion = lastCompletionByWorkoutId.get(workout.id);
    const isOutsideProgram = activeProgram !== null && !programWorkoutIds.has(workout.id);
    return [
      describeExerciseCount(workout),
      lastCompletion ? `feito ${describeLastCompletion(lastCompletion)}` : '',
      isOutsideProgram
        ? `não conta no ${PROGRAM_TYPE_RULES[activeProgram.program.type].label.toLowerCase()}`
        : '',
    ]
      .filter(Boolean)
      .join(', ');
  }

  return (
    <section>
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 className="text-base font-extrabold text-ink">
          {plan.state === 'rest' ? 'Quer treinar mesmo assim?' : 'Outros treinos'}
        </h2>
        <Link
          href="/treino/meus"
          className="inline-flex min-h-[44px] items-center text-[15px] font-bold text-brand-ink"
        >
          Ver todos
        </Link>
      </div>
      <div className="space-y-2">
        {otherWorkouts.slice(0, MAXIMUM_OTHER_WORKOUTS).map((workout) => (
          <WorkoutListItem
            key={workout.id}
            href={`/treino/sessao/${workout.id}`}
            letter={workoutLetter(orderedWorkouts.indexOf(workout))}
            title={workout.name}
            subtitle={describeWorkout(workout)}
            badge={
              workout.dayOfWeek !== null && <Pill>{shortWeekdayLabel(workout.dayOfWeek)}</Pill>
            }
          />
        ))}
      </div>
    </section>
  );
}
