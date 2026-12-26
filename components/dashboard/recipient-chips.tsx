'use client';

import type { WorkoutDetail } from '@/lib/types';
import { usersApi } from '@/lib/api/endpoints';
import { canSendWorkoutToTrainees } from '@/lib/workout/empty-workout-guard';
import { describeRecipients } from '@/lib/workout/recipient-changes';
import type { WorkoutRecipients } from '@/lib/workout/use-workout-recipients';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState } from '@/components/ui/screen-states';
import { NavIcon } from '@/components/ui/nav-icons';

const listTrainees = () => usersApi.list({ role: 'TRAINEE' });

/** "Para quem é este treino": marcar prepara o envio, que só acontece no botão. */
export function RecipientChips({
  workout,
  recipients,
}: {
  workout: WorkoutDetail;
  recipients: WorkoutRecipients;
}) {
  const trainees = useAsyncData(listTrainees);
  const sendGuard = canSendWorkoutToTrainees(workout.exercises.length);
  const selectedIds = new Set(recipients.selectedRecipients.map(({ id }) => id));

  return (
    <section>
      <h3 className="mb-1.5 text-sm font-extrabold text-ink">Para quem é este treino</h3>
      <AsyncContent resource={trainees} errorTitle="Não deu para carregar os alunos" isInline>
        {(linkedTrainees) =>
          linkedTrainees.length === 0 ? (
            <EmptyState
              title="Você ainda não tem alunos"
              action={{ label: 'Cadastrar ou convidar', href: '/dashboard/alunos' }}
              isInline
            >
              Quando tiver, escolha aqui quem recebe este treino.
            </EmptyState>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {linkedTrainees.map(({ id, name }) => {
                  const isSelected = selectedIds.has(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={recipients.isSending || (!sendGuard.allowed && !isSelected)}
                      onClick={() => recipients.toggle({ id, name })}
                      aria-pressed={isSelected}
                      className={`inline-flex min-h-[40px] items-center gap-1 rounded-full px-3.5 text-[13px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        isSelected ? 'bg-brand text-white' : 'bg-chip text-muted'
                      }`}
                    >
                      {isSelected && (
                        <NavIcon name="check" className="h-3.5 w-3.5" strokeWidth={3} />
                      )}
                      {name}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[13px] font-semibold text-muted">
                {sendGuard.reason ?? describeSendStatus(workout, recipients)}
              </p>
            </>
          )
        }
      </AsyncContent>
    </section>
  );
}

function describeSendStatus(workout: WorkoutDetail, recipients: WorkoutRecipients): string {
  if (recipients.changes.actionLabel)
    return 'Ainda não enviado. Confira a prévia e confirme abaixo.';
  if (workout.assignees.length === 0) return 'Escolha um aluno para enviar.';
  if (!workout.active) return 'Este treino está inativo: os alunos não veem até você ativar.';
  return `${describeRecipients(workout.assignees)} já ${workout.assignees.length > 1 ? 'veem' : 'vê'} este treino no app.`;
}
