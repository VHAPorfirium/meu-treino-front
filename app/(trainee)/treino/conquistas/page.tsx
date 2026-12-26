'use client';

import { useState } from 'react';
import type { CurrentProgram, ProgramAchievement } from '@/lib/types';
import { programsApi, workoutLogsApi } from '@/lib/api/endpoints';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { PROGRAM_TYPE_RULES } from '@/lib/programs/program-type-rules';
import { buildAchievementShortTitle } from '@/lib/programs/achievement-summary';
import { AppHeader } from '@/components/layout/app-header';
import { SectionTitle } from '@/components/trainee/section-title';
import { StatTile } from '@/components/trainee/stat-tile';
import { ChallengeCompletedCelebration } from '@/components/programs/challenge-completed-celebration';
import { AsyncContent } from '@/components/ui/async-content';
import { Medal } from '@/components/ui/medal';
import { NavIcon } from '@/components/ui/nav-icons';
import { EmptyState } from '@/components/ui/screen-states';

const HISTORY_PAGE_SIZE = 200;
const MAXIMUM_HISTORY_PAGES = 10;
const UNKNOWN_VALUE = '–';

interface Achievements {
  achievements: ProgramAchievement[];
  /** Desafio/mesociclo em andamento: a próxima medalha. */
  nextMedalProgram: CurrentProgram | null;
}

async function loadAchievements(): Promise<Achievements> {
  const [achievements, currentProgram] = await Promise.all([
    programsApi.achievements(),
    programsApi.current().catch(() => null),
  ]);
  const isInProgress = currentProgram?.hasDeadline && currentProgram.status === 'ACTIVE';
  return { achievements, nextMedalProgram: isInProgress ? currentProgram : null };
}

async function countCompletedWorkouts(): Promise<number> {
  let completedCount = 0;
  let loadedCount = 0;
  for (let page = 0; page < MAXIMUM_HISTORY_PAGES; page++) {
    const { items, total } = await workoutLogsApi.myHistoryPage({
      limit: HISTORY_PAGE_SIZE,
      offset: page * HISTORY_PAGE_SIZE,
    });
    loadedCount += items.length;
    completedCount += items.filter((historyEntry) => historyEntry.completed).length;
    if (items.length < HISTORY_PAGE_SIZE || (total !== null && loadedCount >= total)) break;
  }
  return completedCount;
}

/** Média das evoluções de carga das conquistas que têm esse número. */
function averageLoadEvolution(achievements: ProgramAchievement[]): number | null {
  const loadEvolutions = achievements
    .map((achievement) => achievement.report.loadEvolutionPercentage)
    .filter((loadEvolution): loadEvolution is number => loadEvolution !== null);
  if (loadEvolutions.length === 0) return null;
  return Math.round(loadEvolutions.reduce((sum, loadEvolution) => sum + loadEvolution, 0) / loadEvolutions.length);
}

function formatMonthYear(isoDate: string | null): string {
  if (!isoDate) return '';
  return new Date(isoDate).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '');
}

/** Aba "Conquistas": medalhas dos desafios/mesociclos concluídos e a próxima em andamento. */
export default function ConquistasPage() {
  const loadedAchievements = useAsyncData(loadAchievements);
  const completedWorkoutsCount = useAsyncData(countCompletedWorkouts);
  const [selectedAchievement, setSelectedAchievement] = useState<ProgramAchievement | null>(null);

  return (
    <>
      <AppHeader title="Conquistas" />
      <div className="space-y-3.5 p-4 pb-28">
        <AsyncContent resource={loadedAchievements} errorTitle="Não deu para carregar suas conquistas">
          {({ achievements, nextMedalProgram }) => (
            <>
              <AchievementNumbers
                achievements={achievements}
                completedWorkoutsCount={completedWorkoutsCount.data}
              />
              {nextMedalProgram && <NextMedalCard nextMedalProgram={nextMedalProgram} />}
              {achievements.length === 0 && !nextMedalProgram && (
                <EmptyState icon="achievements" title="Nenhuma medalha ainda">
                  Conclua um desafio ou mesociclo do seu personal para ganhar a primeira.
                </EmptyState>
              )}
              {(achievements.length > 0 || nextMedalProgram) && (
                <section>
                  <SectionTitle>Medalhas</SectionTitle>
                  <div className="grid grid-cols-2 gap-2.5">
                    {achievements.map((achievement) => (
                      <AchievementCard
                        key={achievement.assignmentId}
                        achievement={achievement}
                        onOpen={() => setSelectedAchievement(achievement)}
                      />
                    ))}
                    {nextMedalProgram && (
                      <div className="flex flex-col items-center rounded-2xl border border-dashed border-line3 bg-card p-3.5 text-center">
                        <Medal isLocked />
                        <span className="mt-2 text-sm font-extrabold leading-tight text-ink">
                          {nextMedalProgram.program.name}
                        </span>
                        <span className="mt-0.5 text-xs font-semibold text-muted">Em andamento</span>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </>
          )}
        </AsyncContent>
      </div>

      {selectedAchievement && (
        <ChallengeCompletedCelebration
          programReport={selectedAchievement.report}
          onClose={() => setSelectedAchievement(null)}
        />
      )}
    </>
  );
}

function AchievementNumbers({
  achievements,
  completedWorkoutsCount,
}: {
  achievements: ProgramAchievement[];
  completedWorkoutsCount: number | null;
}) {
  const averageEvolution = averageLoadEvolution(achievements);
  return (
    <div className="grid grid-cols-3 gap-2">
      <StatTile value={achievements.length} label="medalhas" />
      <StatTile value={completedWorkoutsCount ?? UNKNOWN_VALUE} label="treinos no total" />
      <StatTile
        value={averageEvolution === null ? UNKNOWN_VALUE : `${averageEvolution >= 0 ? '+' : ''}${averageEvolution}%`}
        label="carga média"
        valueClassName={averageEvolution !== null && averageEvolution > 0 ? '!text-done-ink' : ''}
      />
    </div>
  );
}

function NextMedalCard({ nextMedalProgram }: { nextMedalProgram: CurrentProgram }) {
  const { program, progress } = nextMedalProgram;
  if (!progress) return null;
  const remainingDays = progress.totalDays - progress.currentDayNumber;
  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <p className="text-sm font-semibold text-gold">
        Próxima medalha: {PROGRAM_TYPE_RULES[program.type].label.toLowerCase()}
      </p>
      <p className="text-base font-extrabold text-ink">{program.name}</p>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-chip">
        <div className="h-full rounded-full bg-gold" style={{ width: `${progress.progressPercentage}%` }} />
      </div>
      <p className="mt-2 text-sm font-semibold text-muted">
        {progress.isLastDayReached
          ? 'Último dia. Finalize um treino para conquistar.'
          : `Falta${remainingDays === 1 ? '' : 'm'} ${remainingDays} dia${remainingDays === 1 ? '' : 's'}`}
      </p>
    </section>
  );
}

function AchievementCard({ achievement, onOpen }: { achievement: ProgramAchievement; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex flex-col items-center rounded-2xl border border-line bg-card p-3.5 text-center transition active:scale-[.98]"
    >
      <Medal />
      <span className="mt-2 text-sm font-extrabold leading-tight text-ink">
        {buildAchievementShortTitle(achievement.report)}
      </span>
      <span className="mt-0.5 text-xs font-semibold text-muted">
        {achievement.programName}, {formatMonthYear(achievement.completedAt)}
      </span>
      <span className="mt-auto inline-flex items-center gap-1 pt-2.5 text-[13px] font-extrabold text-gold">
        <NavIcon name="share" className="h-3.5 w-3.5" />
        Compartilhar
      </span>
    </button>
  );
}
