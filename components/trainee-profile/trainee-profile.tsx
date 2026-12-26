'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { AttentionItem, TrainerTraineeLink, UserSummary } from '@/lib/types';
import {
  notesApi,
  programsApi,
  reschedulesApi,
  workoutLogsApi,
  workoutsApi,
} from '@/lib/api/endpoints';
import { describeTraineeCondition } from '@/lib/dashboard/trainee-condition';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { type AsyncResource, useAsyncData } from '@/lib/hooks/use-async-data';
import type { ProfileSection as ProfileSectionName } from '@/lib/navigation/dashboard-links';
import { NavIcon } from '@/components/ui/nav-icons';
import { AchievementsSection } from './achievements-section';
import { CurrentTrainingSection } from './current-training-section';
import { EndLinkSection } from './end-link-section';
import { EvolutionSection } from './evolution-section';
import { HistorySection, loadRecentSessions } from './history-section';
import { NotesSection } from './notes-section';
import { PhotosSection } from './photos-section';
import { ProfileOverview } from './profile-overview';

const sectionId = (section: ProfileSectionName) => `ficha-${section}`;

const SECTION_SHORTCUTS: { section: ProfileSectionName; label: string }[] = [
  { section: 'workouts', label: 'Treino' },
  { section: 'notes', label: 'Recados' },
  { section: 'evolution', label: 'Evolução' },
  { section: 'history', label: 'Histórico' },
  { section: 'photos', label: 'Fotos' },
  { section: 'achievements', label: 'Conquistas' },
];

async function listWorkoutsOfTrainee(traineeId: string) {
  const workouts = await workoutsApi.list();
  return workouts.filter((workout) => workout.assignees?.some(({ id }) => id === traineeId));
}

/**
 * Ficha do aluno numa página só: quem é, como está e o que pede atenção no topo;
 * treino atual, recados, evolução e histórico logo abaixo, sem abas.
 */
export function TraineeProfile({
  trainee,
  activeLink,
  attention,
  requestedSection,
  onBackToList,
  onLinkEnded,
}: {
  trainee: UserSummary;
  activeLink: TrainerTraineeLink | null;
  /** Alertas de todos os alunos; a ficha usa só os deste. */
  attention: AsyncResource<AttentionItem[]>;
  /** Parte pedida no endereço (`&aba=notes`). */
  requestedSection: string;
  /** Só aparece no celular, onde a ficha ocupa o lugar da lista. */
  onBackToList: () => void;
  onLinkEnded: (traineeName: string) => Promise<void>;
}) {
  const firstName = trainee.name.split(' ')[0];
  const progress = useAsyncData(
    useCallback(() => workoutLogsApi.progress(trainee.id), [trainee.id]),
  );
  const workouts = useAsyncData(useCallback(() => listWorkoutsOfTrainee(trainee.id), [trainee.id]));
  const currentProgram = useAsyncData(
    useCallback(() => programsApi.currentOfUser(trainee.id), [trainee.id]),
  );
  const reschedules = useAsyncData(
    useCallback(() => reschedulesApi.ofTrainee(trainee.id), [trainee.id]),
  );
  const sessions = useAsyncData(useCallback(() => loadRecentSessions(trainee.id), [trainee.id]));
  const notes = useAsyncData(useCallback(() => notesApi.forUser(trainee.id), [trainee.id]));
  const { values: noteDraft, update: updateNote } = useFormDraft(`recado-${trainee.id}`, () => ({
    text: '',
  }));
  const noteInputRef = useRef<HTMLTextAreaElement>(null);

  // a resposta para "como está?" só aparece quando as três fontes chegaram
  const conditionSources = [attention, workouts, sessions];
  const condition = {
    data:
      attention.data && workouts.data && sessions.data
        ? describeTraineeCondition({
            attentionItems: attention.data.filter(({ userId }) => userId === trainee.id),
            recentSessions: sessions.data.items,
            activeWorkoutCount: workouts.data.filter(({ active }) => active).length,
          })
        : null,
    hasFailed: conditionSources.some(({ hasFailed }) => hasFailed),
    reload: async () => {
      await Promise.all(
        conditionSources.filter(({ hasFailed }) => hasFailed).map(({ reload }) => reload()),
      );
    },
  };

  const scrollToSection = useCallback(
    (section: ProfileSectionName, behavior: ScrollBehavior = 'smooth') =>
      document.getElementById(sectionId(section))?.scrollIntoView({ behavior, block: 'start' }),
    [],
  );

  function writeNote(suggestedText = '') {
    if (suggestedText && !noteDraft.text) updateNote({ text: suggestedText });
    scrollToSection('notes');
    noteInputRef.current?.focus({ preventScroll: true });
  }

  // espera o que fica acima chegar, senão a parte pedida desce depois da rolagem
  const isLayoutSettled = [progress, workouts, condition].every(
    ({ data, hasFailed }) => data !== null || hasFailed,
  );
  useEffect(() => {
    const requestedShortcut = SECTION_SHORTCUTS.find(({ section }) => section === requestedSection);
    if (isLayoutSettled && requestedShortcut) scrollToSection(requestedShortcut.section, 'auto');
  }, [isLayoutSettled, requestedSection, scrollToSection]);

  return (
    <article
      aria-label={`Ficha de ${trainee.name}`}
      className="flex min-w-0 flex-col items-stretch gap-4"
    >
      <button
        type="button"
        onClick={onBackToList}
        className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-xl bg-card px-4 text-sm font-extrabold text-ink md:hidden"
      >
        <NavIcon name="arrow-left" />
        Todos os alunos
      </button>

      <ProfileOverview
        trainee={trainee}
        condition={condition}
        progress={progress}
        onWriteNote={() => writeNote()}
        onReviewWorkouts={() => scrollToSection('workouts')}
      />

      <nav aria-label="Partes da ficha" className="flex flex-wrap gap-1.5">
        {SECTION_SHORTCUTS.map(({ section, label }) => (
          <button
            key={section}
            type="button"
            onClick={() => scrollToSection(section)}
            className="min-h-[40px] rounded-full bg-card px-3.5 text-[13px] font-bold text-ink"
          >
            {label}
          </button>
        ))}
      </nav>

      <CurrentTrainingSection
        id={sectionId('workouts')}
        trainee={trainee}
        workouts={workouts}
        currentProgram={currentProgram.data}
        reschedules={reschedules}
      />
      <NotesSection
        id={sectionId('notes')}
        traineeId={trainee.id}
        firstName={firstName}
        notes={notes}
        noteText={noteDraft.text}
        onChangeNoteText={(text) => updateNote({ text })}
        noteInputRef={noteInputRef}
      />
      <EvolutionSection
        id={sectionId('evolution')}
        progress={progress}
        onSeeWorkouts={() => scrollToSection('workouts')}
        onAskForLoads={() =>
          writeNote(
            'Oi! Anota no app o peso que você usa em cada série? Assim acompanho sua carga.',
          )
        }
      />
      <HistorySection
        id={sectionId('history')}
        traineeId={trainee.id}
        firstName={firstName}
        hasWorkouts={Boolean(workouts.data?.length)}
        sessions={sessions}
        onRemindByNote={() => writeNote('Oi! Seu treino já está no app. Bora começar?')}
      />
      <PhotosSection
        id={sectionId('photos')}
        traineeId={trainee.id}
        firstName={firstName}
        onAskForPhoto={() =>
          writeNote('Oi! Pode enviar uma foto de progresso pela aba Fotos do app?')
        }
      />
      <AchievementsSection
        id={sectionId('achievements')}
        traineeId={trainee.id}
        firstName={firstName}
      />

      {activeLink && (
        <EndLinkSection
          activeLink={activeLink}
          firstName={firstName}
          onLinkEnded={() => onLinkEnded(trainee.name)}
        />
      )}
    </article>
  );
}
