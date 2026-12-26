'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { ImportTraineesCsvResult, UserSummary } from '@/lib/types';
import { notesApi, usersApi } from '@/lib/api/endpoints';
import { copyText } from '@/lib/clipboard';
import {
  formatCpfInput,
  generateStrongPassword,
  isValidCpf,
  isValidUsername,
  normalizeUsername,
  passwordChecklist,
  suggestUsernameFromName,
  validateStrongPassword,
} from '@/lib/auth/credentials';
import { MASKED_PASSWORD_PLACEHOLDER } from '@/lib/security/one-time-password';
import { downloadTextFile } from '@/lib/dashboard/history-csv';
import {
  buildImportedCredentialsCsv,
  buildTraineesCsvTemplate,
  formatImportedCredentialsText,
} from '@/lib/dashboard/trainees-csv';
import { FormError, FormField } from '@/components/ui/form-field';
import type { ErrorRule } from '@/lib/forms/form-error';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { EmptyState } from '@/components/ui/screen-states';

const describeCount = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;

type CsvImportField = 'file' | 'csvText';

const CSV_IMPORT_ERROR_RULES: ErrorRule<CsvImportField>[] = [
  {
    pattern: /cabeçalho/i,
    field: 'csvText',
    message: 'A primeira linha precisa ter os nomes das colunas: nome;cpf;apelido;senha.',
  },
  { pattern: /./, field: 'csvText' },
];

/** Importação de alunos em lote via CSV (`nome;cpf;apelido?;senha?`), já vinculados ao personal. */
export function ImportTraineesCsvPanel({
  onCancel,
  onImported,
}: {
  onCancel: () => void;
  onImported: (result: ImportTraineesCsvResult) => Promise<void>;
}) {
  const { values, update, discard } = useFormDraft('importar-alunos', () => ({ csvText: '' }));
  const { csvText } = values;
  const { formRef, fieldErrors, generalError, clearErrors, showFieldErrors, showRequestError } =
    useFormErrors<CsvImportField>();
  const [isImporting, setIsImporting] = useState(false);
  const [result, setResult] = useState<ImportTraineesCsvResult | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [revealImportedPasswords, setRevealImportedPasswords] = useState(false);

  useEffect(() => {
    const clearSecrets = () => setResult(null);
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', clearSecrets);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', clearSecrets);
      }
      setResult(null);
    };
  }, []);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 100_000) {
      showFieldErrors({ file: 'Este arquivo passa de 100 alunos. Divida em arquivos menores.' });
      return;
    }
    const text = await file.text();
    clearErrors();
    setResult(null);
    update({ csvText: text });
  }

  async function handleImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const hasErrors = showFieldErrors({
      csvText: csvText.trim() ? undefined : 'Escolha um arquivo ou cole as linhas aqui.',
    });
    if (isImporting || hasErrors) return;

    setIsImporting(true);
    setCopiedCreds(false);
    setRevealImportedPasswords(false);
    try {
      const importResult = await usersApi.importCsv(csvText);
      setResult(importResult);
      // com linha recusada, o texto fica para a pessoa corrigir e enviar de novo
      if (importResult.errorCount === 0) discard();
      await onImported(importResult);
    } catch (error) {
      showRequestError(error, CSV_IMPORT_ERROR_RULES);
    } finally {
      setIsImporting(false);
    }
  }

  function downloadTemplate() {
    downloadTextFile(
      buildTraineesCsvTemplate(),
      'modelo-alunos-ritmo.csv',
      'text/csv;charset=utf-8',
    );
  }

  function downloadGeneratedCredentials() {
    if (!result || result.created.length === 0) return;
    downloadTextFile(
      buildImportedCredentialsCsv(result.created),
      'acessos-alunos-importados.csv',
      'text/csv;charset=utf-8',
    );
  }

  async function copyGeneratedCredentials() {
    if (!result || result.created.length === 0) return;
    const ok = await copyText(formatImportedCredentialsText(result.created));
    if (ok) setCopiedCreds(true);
  }

  function clearImportedCredentials() {
    setResult((current) =>
      current
        ? {
            ...current,
            created: [],
          }
        : null,
    );
    setRevealImportedPasswords(false);
    setCopiedCreds(false);
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => void handleImport(event)}
      noValidate
      className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-ink">Importar alunos por CSV</h2>
          <p className="mt-0.5 text-sm font-medium text-muted">
            Colunas obrigatórias: <strong>nome</strong> e <strong>cpf</strong>. Opcionais:{' '}
            <strong>apelido</strong> e <strong>senha</strong> (gerados automaticamente se vazios).
            Máximo de 100 alunos por envio.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadTemplate}
          className="rounded-xl border border-line bg-paper px-3 min-h-[40px] text-[13px] font-extrabold text-ink hover:border-brand"
        >
          Baixar modelo CSV
        </button>
      </div>

      <FormField label="Arquivo .csv" error={fieldErrors.file}>
        {({ className: _className, ...controlProps }) => (
          <input
            {...controlProps}
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => void handleFileChange(event)}
            className="block w-full text-sm font-semibold text-muted file:mr-3 file:rounded-xl file:border-0 file:bg-chip file:px-3.5 file:py-2.5 file:text-sm file:font-extrabold file:text-ink hover:file:bg-line"
          />
        )}
      </FormField>
      <FormField label="Ou cole as linhas" error={fieldErrors.csvText}>
        {({ className, ...controlProps }) => (
          <textarea
            {...controlProps}
            value={csvText}
            onChange={(event) => {
              clearErrors();
              update({ csvText: event.target.value });
            }}
            rows={5}
            placeholder={
              'nome;cpf;apelido;senha\nMaria Silva;529.982.247-25;maria.silva;Treino@2026'
            }
            className={`${className} font-mono text-sm`}
          />
        )}
      </FormField>
      <FormError>{generalError}</FormError>

      {result && (
        <div className="space-y-3 rounded-xl border border-line bg-paper p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-extrabold text-ink">
              {describeCount(result.createdCount, 'aluno cadastrado', 'alunos cadastrados')}
              {result.errorCount > 0 &&
                `, ${describeCount(result.errorCount, 'linha com erro', 'linhas com erro')}`}
            </p>
            {result.created.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setRevealImportedPasswords((v) => !v)}
                  className="rounded-xl border border-line bg-card px-3 min-h-[40px] text-[13px] font-extrabold text-ink"
                >
                  {revealImportedPasswords ? 'Ocultar senhas' : 'Mostrar senhas'}
                </button>
                <button
                  type="button"
                  onClick={() => void copyGeneratedCredentials()}
                  className="rounded-xl bg-chip px-3 min-h-[40px] text-[13px] font-extrabold text-ink"
                >
                  {copiedCreds ? 'Acessos copiados' : 'Copiar acessos'}
                </button>
                <button
                  type="button"
                  onClick={downloadGeneratedCredentials}
                  className="rounded-xl bg-inverse px-3 min-h-[40px] text-[13px] font-extrabold text-on-inverse"
                >
                  Baixar senhas (CSV)
                </button>
                <button
                  type="button"
                  onClick={clearImportedCredentials}
                  className="rounded-xl border border-done/40 bg-done-bg px-3 min-h-[40px] text-[13px] font-extrabold text-done-ink"
                >
                  Já entreguei
                </button>
              </div>
            )}
          </div>

          {result.created.length > 0 && (
            <ul className="max-h-40 space-y-1 overflow-y-auto text-xs font-semibold text-done-ink">
              {result.created.map((item) => (
                <li key={item.user.id} className="select-text">
                  Linha {item.line}: {item.user.name} (@{item.user.username}), senha:{' '}
                  <strong className="font-mono font-extrabold">
                    {revealImportedPasswords ? item.temporaryPassword : MASKED_PASSWORD_PLACEHOLDER}
                  </strong>
                </li>
              ))}
            </ul>
          )}

          {result.errors.length > 0 && (
            <ul className="max-h-36 space-y-1 overflow-y-auto text-xs font-semibold text-brand-ink">
              {result.errors.map((err, idx) => (
                <li key={`${err.line}-${idx}`}>
                  Linha {err.line}
                  {err.name ? ` (${err.name})` : ''}: {err.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setResult(null);
            onCancel();
          }}
          className="rounded-xl border border-line px-4 min-h-[40px] text-sm font-extrabold text-muted"
        >
          Fechar
        </button>
        <button
          type="submit"
          disabled={isImporting}
          className="rounded-xl bg-brand px-5 min-h-[40px] text-sm font-extrabold text-white shadow-brand disabled:opacity-60"
        >
          {isImporting ? 'Importando…' : 'Importar alunos'}
        </button>
      </div>
    </form>
  );
}

type BroadcastField = 'recipients' | 'text';

const BROADCAST_ERROR_RULES: ErrorRule<BroadcastField>[] = [
  { pattern: /aluno|destinat/i, field: 'recipients' },
  { pattern: /recado|texto|mensagem/i, field: 'text' },
];

/** Envio de recado em massa para todos os alunos vinculados ou seleção específica. */
export function BroadcastNotePanel({
  trainees,
  onAddTrainee,
  onCancel,
  onSent,
}: {
  trainees: UserSummary[];
  onAddTrainee: () => void;
  onCancel: () => void;
  onSent: (sentCount: number) => void;
}) {
  const { values, update, discard } = useFormDraft('recado-em-massa', () => ({
    text: '',
    sendToAll: true,
    selectedIds: trainees.map((trainee) => trainee.id),
  }));
  const { text, sendToAll, selectedIds } = values;
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<BroadcastField>();
  const [isSending, setIsSending] = useState(false);

  function toggleTrainee(id: string) {
    clearField('recipients');
    update({
      selectedIds: selectedIds.includes(id)
        ? selectedIds.filter((selectedId) => selectedId !== id)
        : [...selectedIds, id],
    });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanText = text.trim();
    const hasErrors = showFieldErrors({
      recipients: sendToAll || selectedIds.length > 0 ? undefined : 'Escolha pelo menos um aluno.',
      text: cleanText ? undefined : 'Escreva o recado.',
    });
    if (isSending || hasErrors) return;

    setIsSending(true);
    try {
      const res = await notesApi.broadcast({
        text: cleanText,
        ...(sendToAll ? {} : { toIds: selectedIds }),
      });
      discard();
      onSent(res.sentCount);
    } catch (error) {
      showRequestError(error, BROADCAST_ERROR_RULES);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      <div>
        <h2 className="text-lg font-extrabold text-ink">Recado em massa</h2>
        <p className="mt-0.5 text-sm font-medium text-muted">
          O recado aparece na aba Recados e avisa no celular dos alunos escolhidos.
        </p>
      </div>

      {trainees.length === 0 ? (
        <EmptyState
          title="Você ainda não tem alunos"
          action={{ label: 'Novo aluno', onClick: onAddTrainee }}
          isInline
        >
          Cadastre ou vincule pelo menos um para enviar recados.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => update({ sendToAll: true })}
              className={`rounded-xl px-3.5 min-h-[40px] text-[13px] font-extrabold ${
                sendToAll ? 'bg-inverse text-on-inverse' : 'bg-chip text-muted'
              }`}
            >
              Todos os meus alunos ({trainees.length})
            </button>
            <button
              type="button"
              onClick={() => update({ sendToAll: false })}
              className={`rounded-xl px-3.5 min-h-[40px] text-[13px] font-extrabold ${
                !sendToAll ? 'bg-inverse text-on-inverse' : 'bg-chip text-muted'
              }`}
            >
              Escolher alunos ({selectedIds.length})
            </button>
          </div>

          {!sendToAll && fieldErrors.recipients && <FormError>{fieldErrors.recipients}</FormError>}
          {!sendToAll && (
            <div className="grid max-h-40 gap-1.5 overflow-y-auto rounded-xl border border-line bg-paper p-3 sm:grid-cols-2">
              {trainees.map((trainee) => {
                const checked = selectedIds.includes(trainee.id);
                return (
                  <label
                    key={trainee.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-bold text-ink hover:bg-chip"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTrainee(trainee.id)}
                      className="h-4 w-4 accent-brand"
                    />
                    <span className="truncate">
                      {trainee.name} (@{trainee.username})
                    </span>
                  </label>
                );
              })}
            </div>
          )}

          <FormField label="Recado" error={fieldErrors.text} hint={`${text.length} de 1000`}>
            {(controlProps) => (
              <textarea
                {...controlProps}
                value={text}
                onChange={(event) => {
                  clearField('text');
                  update({ text: event.target.value });
                }}
                rows={3}
                maxLength={1000}
                placeholder="Aviso de feriado, lembrete de avaliação ou ajuste da semana"
              />
            )}
          </FormField>
        </>
      )}

      <FormError>{generalError}</FormError>

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            discard();
            onCancel();
          }}
          className="rounded-xl border border-line px-4 min-h-[40px] text-sm font-extrabold text-muted"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSending || trainees.length === 0}
          className="rounded-xl bg-brand px-5 min-h-[40px] text-sm font-extrabold text-white shadow-brand disabled:opacity-60"
        >
          {isSending
            ? 'Enviando…'
            : `Enviar para ${describeCount(sendToAll ? trainees.length : selectedIds.length, 'aluno', 'alunos')}`}
        </button>
      </div>
    </form>
  );
}
