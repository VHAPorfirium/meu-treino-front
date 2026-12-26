'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AttentionItem, TrainerTraineeLink, TrainingProgram, UserSummary } from '@/lib/types';
import {
  linksApi,
  notesApi,
  photosApi,
  programsApi,
  usersApi,
  workoutLogsApi,
  workoutsApi,
} from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { limpar as limparCache } from '@/lib/api/cache-modulo';
import { normalizeUsername } from '@/lib/auth/credentials';
import { PROGRAM_TYPE_RULES } from '@/lib/programs/program-type-rules';
import {
  buildAchievementStatsLine,
  buildAchievementTitle,
} from '@/lib/programs/achievement-summary';
import { PageHead } from '@/components/dashboard/page-head';
import { TraineeAvatar } from '@/components/dashboard/trainee-avatar';
import {
  BroadcastNotePanel,
  CreateTraineeDirectForm,
  ImportTraineesCsvPanel,
} from '@/components/dashboard/trainee-portfolio-panels';
import { StatTile } from '@/components/trainee/stat-tile';
import {
  OneTimePasswordBanner,
  useOneTimePassword,
} from '@/components/ui/one-time-password-banner';
import { ProgressPhotoImage } from '@/components/ui/progress-photo-image';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { useMediaQuery } from '@/lib/hooks/use-media-query';
import { useQueryState } from '@/lib/navigation/use-query-state';
import { ScrollableRow } from '@/components/navigation/scrollable-row';
import { ProgramTypeIcon } from '@/components/programs/program-type-icon';
import { AsyncContent } from '@/components/ui/async-content';
import { Medal } from '@/components/ui/medal';
import { NavIcon } from '@/components/ui/nav-icons';
import { EmptyState, Notice } from '@/components/ui/screen-states';
import { AppLoading } from '@/components/layout/app-loading';

type ProfileTab = 'summary' | 'workouts' | 'notes' | 'photos' | 'achievements';
type ActivePortfolioPanel = 'none' | 'create' | 'link' | 'import' | 'broadcast';

const PROFILE_TABS: { value: ProfileTab; label: string }[] = [
  { value: 'summary', label: 'Resumo' },
  { value: 'workouts', label: 'Treinos' },
  { value: 'notes', label: 'Recados' },
  { value: 'photos', label: 'Fotos' },
  { value: 'achievements', label: 'Conquistas' },
];

const formatDateTime = (isoDate: string) =>
  new Date(isoDate).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
const formatDay = (isoDate: string) =>
  new Date(isoDate).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

function describeErrorMessage(error: unknown, fallbackMessage: string) {
  return error instanceof ApiError ? error.message : fallbackMessage;
}

/** Status de cada aluno na lista: alerta de inatividade ou programa atual. */
function describeTraineeStatus(
  trainee: UserSummary,
  programs: TrainingProgram[] | null,
  attentionItems: AttentionItem[] | null,
): { text: string; isWarning: boolean } {
  // sem as duas respostas não dá para afirmar "Sem programa": mostra só o apelido
  if (!programs || !attentionItems) return { text: `@${trainee.username}`, isWarning: false };

  const inactiveItem = attentionItems.find(
    (attentionItem) => attentionItem.userId === trainee.id && attentionItem.kind === 'inactive',
  );
  if (inactiveItem) return { text: inactiveItem.description, isWarning: true };

  for (const program of programs) {
    const participation = program.assignments.find(
      (assignment) => assignment.userId === trainee.id && assignment.status !== 'ARCHIVED',
    );
    if (!participation) continue;
    const programTypeRule = PROGRAM_TYPE_RULES[program.type];
    if (participation.status === 'COMPLETED') {
      return { text: `${program.name} concluído`, isWarning: false };
    }
    if (participation.progress) {
      return {
        text: `${programTypeRule.label}, dia ${participation.progress.currentDayNumber}`,
        isWarning: false,
      };
    }
    return { text: program.name, isWarning: false };
  }
  return { text: 'Sem programa', isWarning: false };
}

function parseProfileTab(tabParameter: string): ProfileTab {
  return PROFILE_TABS.find((profileTab) => profileTab.value === tabParameter)?.value ?? 'summary';
}

async function loadTraineePortfolio() {
  const [trainees, sentLinks] = await Promise.all([
    usersApi.list({ role: 'TRAINEE' }),
    linksApi.sent().catch(() => []),
  ]);
  return { trainees, sentLinks };
}

async function listWorkoutsOfTrainee(traineeId: string) {
  const workouts = await workoutsApi.list();
  return workouts.filter((workout) =>
    workout.assignees?.some((assignee) => assignee.id === traineeId),
  );
}

/** Carteira do Personal: cadastro direto, CSV, recado em massa, convites por @apelido e acompanhamento. */
export default function AlunosPage() {
  return (
    <Suspense fallback={<AppLoading />}>
      <AlunosContent />
    </Suspense>
  );
}

function AlunosContent() {
  const portfolio = useAsyncData(loadTraineePortfolio);
  const { reload: loadPortfolio } = portfolio;
  const trainees = useMemo(() => portfolio.data?.trainees ?? [], [portfolio.data]);
  const sentLinks = useMemo(() => portfolio.data?.sentLinks ?? [], [portfolio.data]);
  const programs = useAsyncData(programsApi.list);
  const attention = useAsyncData(workoutLogsApi.attention);
  const { getQuery, setQuery } = useQueryState();
  const requestedTraineeId = getQuery('aluno');
  // no celular, lista e ficha são telas separadas; no computador ficam lado a lado
  const isWideScreen = useMediaQuery('(min-width: 768px)');
  const requestedTrainee = trainees.find((trainee) => trainee.id === requestedTraineeId) ?? null;
  const selectedTrainee = requestedTrainee ?? (isWideScreen ? (trainees[0] ?? null) : null);
  const [searchText, setSearchText] = useState('');
  const [activePanel, setActivePanel] = useState<ActivePortfolioPanel>('none');
  const [exportingCsv, setExportingCsv] = useState(false);
  const [cancelingLinkId, setCancelingLinkId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const oneTimePassword = useOneTimePassword();
  const dismissOneTimePassword = oneTimePassword.dismiss;

  const showError = useCallback((message: string | null) => {
    setErrorMessage(message);
    if (message) setSuccessBanner(null);
  }, []);

  const showSuccess = useCallback(
    (message: string | null) => {
      setSuccessBanner(message);
      if (message) {
        setErrorMessage(null);
        dismissOneTimePassword();
      }
    },
    [dismissOneTimePassword],
  );

  // na volta à lista (botão ou voltar do aparelho), a pessoa cai na altura em que estava
  const listScrollPosition = useRef(0);
  const isProfileCoveringList = !isWideScreen && requestedTrainee !== null;
  useEffect(() => {
    if (isProfileCoveringList) window.scrollTo(0, 0);
    else if (listScrollPosition.current > 0) window.scrollTo(0, listScrollPosition.current);
  }, [isProfileCoveringList]);

  function openTraineeProfile(traineeId: string) {
    listScrollPosition.current = isWideScreen ? 0 : window.scrollY;
    setQuery({ aluno: traineeId });
  }

  const reloadStatuses = () => Promise.all([programs.reload(), attention.reload()]);

  const pendingLinks = useMemo(
    () => sentLinks.filter((link) => link.status === 'PENDING'),
    [sentLinks],
  );

  const activeLinkByTraineeId = useMemo(() => {
    const map = new Map<string, TrainerTraineeLink>();
    for (const link of sentLinks) {
      if (link.status === 'ACTIVE') {
        map.set(link.traineeId, link);
      }
    }
    return map;
  }, [sentLinks]);

  async function cancelPendingInvite(link: TrainerTraineeLink) {
    setCancelingLinkId(link.id);
    showError(null);
    try {
      await linksApi.end(link.id);
      showSuccess(`Convite para ${link.trainee?.name ?? 'aluno'} cancelado.`);
      limparCache('users:');
      await loadPortfolio();
    } catch (error) {
      showError(describeErrorMessage(error, 'Não foi possível cancelar o convite.'));
    } finally {
      setCancelingLinkId(null);
    }
  }

  async function handleExportCsv() {
    if (exportingCsv) return;
    setExportingCsv(true);
    showError(null);
    try {
      await usersApi.exportCsv();
    } catch (error) {
      showError(describeErrorMessage(error, 'Não foi possível exportar os alunos em CSV.'));
    } finally {
      setExportingCsv(false);
    }
  }

  function togglePanel(panel: ActivePortfolioPanel) {
    showError(null);
    dismissOneTimePassword();
    setActivePanel((current) => (current === panel ? 'none' : panel));
  }

  const normalizedQuery = searchText.trim().toLocaleLowerCase('pt-BR');
  const visibleTrainees = trainees.filter(
    (trainee) =>
      trainee.name.toLocaleLowerCase('pt-BR').includes(normalizedQuery) ||
      trainee.username.toLocaleLowerCase('pt-BR').includes(normalizedQuery),
  );

  return (
    <>
      <PageHead
        eyebrow="Acompanhamento"
        title="Meus alunos"
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                showError(null);
                showSuccess(null);
                dismissOneTimePassword();
                // Invalida o cache de 60s de usuários para refletir novos alunos aceitos na hora
                limparCache('users:');
                void loadPortfolio();
                void reloadStatuses();
              }}
              aria-label="Atualizar lista de alunos e convites"
              title="Atualizar lista de alunos e convites"
              className="rounded-xl border border-line bg-card px-3 py-2 text-sm font-extrabold text-ink transition active:scale-95"
            >
              <NavIcon name="refresh" />
            </button>
            <button
              type="button"
              onClick={() => togglePanel('broadcast')}
              className={`rounded-xl px-3.5 py-2 text-xs font-extrabold sm:text-sm ${
                activePanel === 'broadcast'
                  ? 'bg-inverse text-on-inverse'
                  : 'border border-line bg-card text-ink'
              }`}
            >
              Recado em massa
            </button>
            <button
              type="button"
              onClick={() => togglePanel('import')}
              className={`rounded-xl px-3.5 py-2 text-xs font-extrabold sm:text-sm ${
                activePanel === 'import'
                  ? 'bg-inverse text-on-inverse'
                  : 'border border-line bg-card text-ink'
              }`}
            >
              Importar CSV
            </button>
            <button
              type="button"
              disabled={exportingCsv}
              onClick={() => void handleExportCsv()}
              className="rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-extrabold text-ink disabled:opacity-60 sm:text-sm"
            >
              {exportingCsv ? 'Exportando…' : 'Exportar CSV'}
            </button>
            <button
              type="button"
              onClick={() => togglePanel('link')}
              className={`rounded-xl px-3.5 py-2 text-xs font-extrabold sm:text-sm ${
                activePanel === 'link' ? 'bg-inverse text-on-inverse' : 'bg-chip text-ink'
              }`}
            >
              {activePanel === 'link' ? 'Fechar convite' : 'Vincular existente'}
            </button>
            <button
              type="button"
              onClick={() => togglePanel('create')}
              className="rounded-xl bg-brand px-4 py-2 text-xs font-extrabold text-white shadow-brand sm:text-sm"
            >
              {activePanel === 'create' ? 'Fechar' : 'Novo aluno'}
            </button>
          </>
        }
      />

      <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6 md:p-8">
        {errorMessage && (
          <Notice tone="error" onDismiss={() => setErrorMessage(null)}>
            {errorMessage}
          </Notice>
        )}

        {oneTimePassword.notice && (
          <OneTimePasswordBanner
            notice={oneTimePassword.notice}
            onToggleReveal={oneTimePassword.toggleReveal}
            onMarkCopied={oneTimePassword.markCopied}
            onConfirmCopied={oneTimePassword.confirmCopied}
          />
        )}

        {successBanner && (
          <Notice tone="success" onDismiss={() => setSuccessBanner(null)}>
            {successBanner}
          </Notice>
        )}

        {activePanel === 'create' && (
          <CreateTraineeDirectForm
            onCancel={() => setActivePanel('none')}
            onCreated={async (created, temporaryPassword) => {
              setActivePanel('none');
              setErrorMessage(null);
              setSuccessBanner(null);
              oneTimePassword.show({
                headline: `Aluno cadastrado e vinculado: ${created.name} (@${created.username})`,
                username: created.username,
                temporaryPassword,
                copyLabel: 'Copiar acesso',
              });
              limparCache('users:');
              await loadPortfolio();
              setQuery({ aluno: created.id });
            }}
          />
        )}

        {activePanel === 'import' && (
          <ImportTraineesCsvPanel
            onCancel={() => setActivePanel('none')}
            onImported={async (importRes) => {
              if (importRes.createdCount > 0) {
                limparCache('users:');
                await loadPortfolio();
              }
            }}
          />
        )}

        {activePanel === 'broadcast' && (
          <BroadcastNotePanel
            trainees={trainees}
            onCancel={() => setActivePanel('none')}
            onSent={(sentCount) => {
              setActivePanel('none');
              showSuccess(
                `Recado enviado com sucesso para ${sentCount} aluno${sentCount === 1 ? '' : 's'}.`,
              );
            }}
          />
        )}

        {activePanel === 'link' && (
          <LinkTraineeForm
            onCancel={() => setActivePanel('none')}
            onRequested={async (createdLink) => {
              setActivePanel('none');
              showSuccess(
                `Convite enviado para ${createdLink.trainee?.name ?? 'o aluno'} (@${createdLink.trainee?.username ?? ''}). Aguarde a aceitação no app dele.`,
              );
              limparCache('users:');
              await loadPortfolio();
            }}
          />
        )}

        {pendingLinks.length > 0 && (
          <section
            className={`rounded-2xl border border-gold/40 bg-card p-4 md:block ${
              requestedTrainee ? 'hidden' : ''
            }`}
          >
            <p className="text-sm font-extrabold text-gold">
              Convites aguardando aceite ({pendingLinks.length})
            </p>
            <div className="mt-2.5 space-y-2">
              {pendingLinks.map((link) => (
                <div
                  key={link.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {link.trainee?.name ?? 'Aluno'}
                    </p>
                    <p className="text-xs font-bold text-muted2">
                      @{link.trainee?.username ?? '—'} · enviado em {formatDay(link.createdAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={cancelingLinkId === link.id}
                    onClick={() => void cancelPendingInvite(link)}
                    className="rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-extrabold text-skip hover:border-skip disabled:opacity-50"
                  >
                    {cancelingLinkId === link.id ? 'Cancelando…' : 'Cancelar convite'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="grid min-w-0 gap-4 md:grid-cols-[280px_1fr]">
          <div
            className={`min-w-0 rounded-2xl border border-line bg-card p-2.5 md:block md:self-start ${
              requestedTrainee ? 'hidden' : ''
            }`}
          >
            <input
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Buscar por nome ou @apelido"
              className="mb-2 w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm font-semibold text-ink placeholder:text-muted2 focus:border-brand focus:outline-none"
            />
            <div className="px-1.5">
              <AsyncContent
                resource={portfolio}
                errorTitle="Não deu para carregar seus alunos"
                isInline
              >
                {() => {
                  if (trainees.length === 0) {
                    return (
                      <EmptyState
                        title="Você ainda não tem alunos"
                        action={{ label: 'Novo aluno', onClick: () => setActivePanel('create') }}
                        isInline
                      >
                        Cadastre, importe por CSV ou vincule quem já usa o app.
                      </EmptyState>
                    );
                  }
                  return visibleTrainees.length > 0 ? null : (
                    <EmptyState
                      title={`Ninguém encontrado para “${searchText.trim()}”`}
                      action={{ label: 'Limpar busca', onClick: () => setSearchText('') }}
                      isInline
                    />
                  );
                }}
              </AsyncContent>
            </div>
            {visibleTrainees.map((trainee) => {
              const traineeStatus = describeTraineeStatus(trainee, programs.data, attention.data);
              return (
                <button
                  key={trainee.id}
                  type="button"
                  onClick={() => openTraineeProfile(trainee.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl p-2.5 text-left transition ${
                    selectedTrainee?.id === trainee.id ? 'md:bg-chip' : 'hover:bg-chip/60'
                  }`}
                >
                  <TraineeAvatar name={trainee.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold">{trainee.name}</span>
                    <span
                      className={`block truncate text-xs font-bold ${
                        traineeStatus.isWarning ? 'text-skip' : 'text-muted2'
                      }`}
                    >
                      {traineeStatus.text}
                    </span>
                  </span>
                  <NavIcon name="chevron-right" className="h-5 w-5 shrink-0 text-muted md:hidden" />
                </button>
              );
            })}
          </div>

          {selectedTrainee && (
            <TraineeProfile
              key={selectedTrainee.id}
              trainee={selectedTrainee}
              activeLink={activeLinkByTraineeId.get(selectedTrainee.id) ?? null}
              onBackToList={() => setQuery({ aluno: null, aba: null })}
              onLinkEnded={async (endedName) => {
                showSuccess(
                  `Vínculo com ${endedName} encerrado. Os treinos e o histórico dele foram preservados.`,
                );
                limparCache('users:');
                setQuery({ aluno: null, aba: null });
                await loadPortfolio();
                await reloadStatuses();
              }}
            />
          )}
        </div>
      </div>
    </>
  );
}

function LinkTraineeForm({
  onCancel,
  onRequested,
}: {
  onCancel: () => void;
  onRequested: (link: TrainerTraineeLink) => Promise<void>;
}) {
  const [usernameInput, setUsernameInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function submit() {
    const clean = normalizeUsername(usernameInput.replace(/^@+/, ''));
    if (clean.length < 3) {
      return setFormError('Informe o @apelido do aluno (mínimo 3 caracteres).');
    }
    setIsSubmitting(true);
    setFormError(null);
    try {
      const created = await linksApi.request(clean);
      await onRequested(created);
    } catch (error) {
      setFormError(
        describeErrorMessage(error, 'Não foi possível enviar o convite. Confira o @apelido.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-card p-4 sm:p-5">
      <div>
        <p className="text-base font-extrabold text-ink">Solicitar vínculo com aluno</p>
        <p className="mt-0.5 text-xs font-semibold text-muted2">
          Peça o @apelido ao aluno (sem precisar do CPF). Quando ele aceitar no app, seus treinos e
          desafio ativos serão portados automaticamente para você.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-extrabold text-muted2">
            @
          </span>
          <input
            value={usernameInput}
            onChange={(e) => {
              setFormError(null);
              setUsernameInput(e.target.value.toLowerCase().replace(/\s+/g, ''));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder="nome.sobrenome"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="w-full rounded-xl border border-line bg-paper py-2.5 pl-8 pr-3.5 text-base font-semibold text-ink placeholder:text-muted2 focus:border-brand focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-line px-4 py-2.5 text-sm font-extrabold text-muted"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void submit()}
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-extrabold text-white shadow-brand disabled:opacity-60"
          >
            {isSubmitting ? 'Enviando…' : 'Enviar convite'}
          </button>
        </div>
      </div>

      {formError && <p className="text-sm font-semibold text-brand-ink">{formError}</p>}
    </div>
  );
}

function TraineeProfile({
  trainee,
  activeLink,
  onBackToList,
  onLinkEnded,
}: {
  trainee: UserSummary;
  activeLink: TrainerTraineeLink | null;
  /** Só aparece no celular, onde a ficha ocupa o lugar da lista. */
  onBackToList: () => void;
  onLinkEnded: (traineeName: string) => Promise<void>;
}) {
  const { getQuery, setQuery } = useQueryState();
  const selectedTab = parseProfileTab(getQuery('aba'));
  const { data: progressSummary } = useAsyncData(
    useCallback(() => workoutLogsApi.progress(trainee.id), [trainee.id]),
  );
  const { data: currentProgram } = useAsyncData(
    useCallback(() => programsApi.currentOfUser(trainee.id), [trainee.id]),
  );
  const achievements = useAsyncData(
    useCallback(() => programsApi.achievementsOfUser(trainee.id), [trainee.id]),
  );
  const assignedWorkouts = useAsyncData(
    useCallback(() => listWorkoutsOfTrainee(trainee.id), [trainee.id]),
  );
  const notes = useAsyncData(useCallback(() => notesApi.forUser(trainee.id), [trainee.id]));
  const photos = useAsyncData(useCallback(() => photosApi.ofUser(trainee.id), [trainee.id]));
  const [noteText, setNoteText] = useState('');
  const [isSendingNote, setIsSendingNote] = useState(false);
  const [confirmEndLink, setConfirmEndLink] = useState(false);
  const [isEndingLink, setIsEndingLink] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function sendNote() {
    if (!noteText.trim()) return;
    setIsSendingNote(true);
    setErrorMessage(null);
    try {
      const sentNote = await notesApi.send(trainee.id, noteText.trim());
      notes.setData((currentNotes) => [sentNote, ...(currentNotes ?? [])]);
      setNoteText('');
    } catch (error) {
      setErrorMessage(describeErrorMessage(error, 'Não foi possível enviar'));
    } finally {
      setIsSendingNote(false);
    }
  }

  async function handleEndLink() {
    if (!activeLink) return;
    setIsEndingLink(true);
    setErrorMessage(null);
    try {
      await linksApi.end(activeLink.id);
      setConfirmEndLink(false);
      await onLinkEnded(trainee.name);
    } catch (error) {
      setErrorMessage(describeErrorMessage(error, 'Não foi possível encerrar o vínculo.'));
    } finally {
      setIsEndingLink(false);
    }
  }

  const firstName = trainee.name.split(' ')[0];
  const lastWorkoutNote = progressSummary
    ? `${progressSummary.sessions.last30days} treinos nos últimos 30 dias`
    : '';
  const tabCountByValue: Partial<Record<ProfileTab, number>> = {
    workouts: assignedWorkouts.data?.length,
    notes: notes.data?.length,
    photos: photos.data?.length,
    achievements: achievements.data?.length,
  };

  return (
    <div className="min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-5">
      <button
        type="button"
        onClick={onBackToList}
        className="mb-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-chip px-4 text-sm font-extrabold text-ink md:hidden"
      >
        <NavIcon name="arrow-left" />
        Todos os alunos
      </button>
      <div className="flex flex-wrap items-center gap-3.5">
        <TraineeAvatar name={trainee.name} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="break-words font-display text-[22px] font-extrabold leading-tight">
              {trainee.name}
            </h2>
            <span className="rounded-full bg-done-bg px-2.5 py-0.5 text-xs font-extrabold text-done">
              Vinculado
            </span>
          </div>
          <p className="mt-0.5 text-xs font-bold text-muted2">
            @{trainee.username}
            {lastWorkoutNote ? ` · ${lastWorkoutNote}` : ''}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {currentProgram && (
            <span className="rounded-full bg-gold-bg px-3 py-1.5 text-xs font-extrabold text-gold">
              <ProgramTypeIcon programType={currentProgram.program.type} />
              {currentProgram.program.name}
              {currentProgram.progress
                ? ` · ${currentProgram.progress.currentDayNumber}/${currentProgram.progress.totalDays}`
                : ''}
            </span>
          )}
          {activeLink && (
            <button
              type="button"
              onClick={() => setConfirmEndLink((v) => !v)}
              className="rounded-xl border border-line bg-paper px-3 py-1.5 text-xs font-extrabold text-skip hover:border-skip"
            >
              Encerrar vínculo
            </button>
          )}
        </div>
      </div>

      {confirmEndLink && activeLink && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-paper p-3.5">
          <p className="text-xs font-bold text-ink">
            Encerrar vínculo com {firstName}? Ele manterá seus treinos e histórico, mas sairá da sua
            carteira e poderá se vincular a outro personal.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmEndLink(false)}
              className="rounded-xl border border-line px-3 py-1.5 text-xs font-extrabold text-muted"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isEndingLink}
              onClick={() => void handleEndLink()}
              className="rounded-xl bg-brand px-4 py-1.5 text-xs font-extrabold text-white disabled:opacity-60"
            >
              {isEndingLink ? 'Encerrando…' : 'Sim, encerrar'}
            </button>
          </div>
        </div>
      )}

      <div className="my-4 border-b border-line">
        <ScrollableRow activeKey={selectedTab} tone="card" className="gap-5">
          {PROFILE_TABS.map((profileTab) => (
            <button
              key={profileTab.value}
              type="button"
              data-active={selectedTab === profileTab.value}
              aria-pressed={selectedTab === profileTab.value}
              onClick={() => setQuery({ aluno: trainee.id, aba: profileTab.value })}
              className={`min-h-[44px] shrink-0 border-b-[2.5px] py-2 text-sm font-extrabold ${
                selectedTab === profileTab.value
                  ? 'border-brand text-ink'
                  : 'border-transparent text-muted2'
              }`}
            >
              {profileTab.label}
              {tabCountByValue[profileTab.value] ? ` (${tabCountByValue[profileTab.value]})` : ''}
            </button>
          ))}
        </ScrollableRow>
      </div>

      {errorMessage && <p className="mb-3 text-sm font-semibold text-brand-ink">{errorMessage}</p>}

      {selectedTab === 'summary' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <StatTile
              value={progressSummary?.sessions.last30days ?? '–'}
              label="treinos em 30 dias"
            />
            <StatTile
              value={progressSummary ? `${progressSummary.adherence.pct}%` : '–'}
              label="aderência"
            />
            <StatTile
              value={
                progressSummary
                  ? `${progressSummary.cargaTotal.deltaPct >= 0 ? '+' : ''}${progressSummary.cargaTotal.deltaPct}%`
                  : '–'
              }
              label="carga vs mês anterior"
              valueClassName={
                progressSummary && progressSummary.cargaTotal.deltaPct > 0 ? '!text-done' : ''
              }
            />
            <StatTile value={achievements.data?.length ?? '–'} label="medalhas" />
          </div>
          {currentProgram?.progress && (
            <div className="rounded-2xl border border-gold p-4">
              <p className="text-xs font-extrabold text-gold">
                {PROGRAM_TYPE_RULES[currentProgram.program.type].label} em andamento
              </p>
              <p className="mt-0.5 font-extrabold">
                {currentProgram.program.name} · Dia {currentProgram.progress.currentDayNumber} de{' '}
                {currentProgram.progress.totalDays}
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-chip">
                <div
                  className="h-full rounded-full bg-gold"
                  style={{
                    width: `${currentProgram.progress.progressPercentage}%`,
                  }}
                />
              </div>
            </div>
          )}
          <NoteComposer
            firstName={firstName}
            noteText={noteText}
            onChangeNoteText={setNoteText}
            onSend={sendNote}
            isSending={isSendingNote}
          />
        </div>
      )}

      {selectedTab === 'workouts' && (
        <AsyncContent
          resource={assignedWorkouts}
          errorTitle="Não deu para carregar os treinos"
          isInline
        >
          {(loadedWorkouts) => (
            <div className="space-y-2">
              {loadedWorkouts.length === 0 && (
                <EmptyState
                  icon="workouts"
                  title={`${firstName} ainda não tem treino`}
                  action={{ label: 'Ir para Treinos', href: '/dashboard/treinos' }}
                >
                  Abra um treino e escolha {firstName} como destinatário.
                </EmptyState>
              )}
              {loadedWorkouts.map((workout) => (
                <div
                  key={workout.id}
                  className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-extrabold">{workout.name}</span>
                      {workout.clonedFromId && (
                        <span className="shrink-0 rounded-full bg-chip px-2 py-0.5 text-xs font-extrabold text-muted">
                          Portado
                        </span>
                      )}
                    </span>
                    <span className="block text-xs font-bold text-muted2">
                      {workout.program ? (
                        <>
                          <ProgramTypeIcon programType={workout.program.type} />
                          {workout.program.name}
                        </>
                      ) : (
                        'Avulso'
                      )}
                      {workout._count ? ` · ${workout._count.exercises} exercícios` : ''}
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${
                      workout.active ? 'bg-done-bg text-done' : 'bg-chip text-muted'
                    }`}
                  >
                    {workout.active ? 'Ativo' : 'Inativo'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </AsyncContent>
      )}

      {selectedTab === 'notes' && (
        <div className="space-y-3">
          <NoteComposer
            firstName={firstName}
            noteText={noteText}
            onChangeNoteText={setNoteText}
            onSend={sendNote}
            isSending={isSendingNote}
          />
          <AsyncContent resource={notes} errorTitle="Não deu para carregar os recados" isInline>
            {(loadedNotes) =>
              loadedNotes.length === 0 ? (
                <EmptyState icon="notes" title="Nenhum recado enviado ainda">
                  Escreva o primeiro acima. {firstName} recebe no app.
                </EmptyState>
              ) : (
                loadedNotes.map((note) => (
                  <div key={note.id} className="rounded-2xl border border-line p-4">
                    <div className="mb-1 flex items-center justify-between text-xs font-bold text-muted2">
                      <span>{formatDateTime(note.createdAt)}</span>
                      <span>
                        {note.readAt ? `Lido em ${formatDateTime(note.readAt)}` : 'Não lido'}
                      </span>
                    </div>
                    <p className="select-text whitespace-pre-wrap text-[15px] text-ink">
                      {note.text}
                    </p>
                  </div>
                ))
              )
            }
          </AsyncContent>
        </div>
      )}

      {selectedTab === 'photos' && (
        <AsyncContent resource={photos} errorTitle="Não deu para carregar as fotos" isInline>
          {(loadedPhotos) =>
            loadedPhotos.length === 0 ? (
              <EmptyState icon="photos" title="Nenhuma foto ainda">
                As fotos de progresso que {firstName} enviar pelo app aparecem aqui.
              </EmptyState>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {loadedPhotos.map((photo) => (
                  <figure key={photo.id} className="overflow-hidden rounded-2xl border border-line">
                    <ProgressPhotoImage
                      src={photo.url}
                      storagePath={photo.path}
                      alt={photo.note ?? 'Foto de progresso'}
                      className="aspect-[3/4] w-full object-cover"
                    />
                    <figcaption className="p-2.5">
                      <p className="text-xs font-extrabold">{formatDay(photo.takenAt)}</p>
                      {photo.note && <p className="truncate text-xs text-muted2">{photo.note}</p>}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )
          }
        </AsyncContent>
      )}

      {selectedTab === 'achievements' && (
        <AsyncContent
          resource={achievements}
          errorTitle="Não deu para carregar as medalhas"
          isInline
        >
          {(loadedAchievements) => (
            <div className="space-y-2">
              {loadedAchievements.length === 0 && (
                <EmptyState icon="achievements" title="Nenhuma medalha ainda">
                  {firstName} ganha uma ao concluir um desafio ou mesociclo.
                </EmptyState>
              )}
              {loadedAchievements.map((achievement) => (
                <div
                  key={achievement.assignmentId}
                  className="flex items-center gap-3 rounded-xl border border-gold/40 bg-gold-bg p-3"
                >
                  <Medal size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-ink">
                      {buildAchievementTitle(achievement.report)}
                    </span>
                    <span className="block truncate text-xs font-semibold text-muted">
                      {achievement.programName} · {buildAchievementStatsLine(achievement.report)}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </AsyncContent>
      )}
    </div>
  );
}

function NoteComposer({
  firstName,
  noteText,
  onChangeNoteText,
  onSend,
  isSending,
}: {
  firstName: string;
  noteText: string;
  onChangeNoteText: (noteText: string) => void;
  onSend: () => void;
  isSending: boolean;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-extrabold text-muted2">Enviar recado</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <textarea
          value={noteText}
          onChange={(event) => onChangeNoteText(event.target.value)}
          rows={2}
          maxLength={1000}
          placeholder={`Escreva um recado para ${firstName}…`}
          className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-muted2 focus:border-brand focus:outline-none"
        />
        <button
          type="button"
          onClick={onSend}
          disabled={isSending || !noteText.trim()}
          className="shrink-0 self-end rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white shadow-brand disabled:opacity-50"
        >
          {isSending ? 'Enviando…' : 'Enviar'}
        </button>
      </div>
    </div>
  );
}
