'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { ImportTraineesCsvResult, UserSummary } from '@/lib/types';
import { notesApi, usersApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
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
import { EmptyState } from '@/components/ui/screen-states';

function describeError(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

const INPUT_CLASS =
  'w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-muted2 focus:border-brand focus:outline-none';

/** Formulário de cadastro direto de aluno pelo personal (já nasce vinculado ACTIVE). */
export function CreateTraineeDirectForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (created: UserSummary, temporaryPassword: string) => Promise<void>;
}) {
  const [fullName, setFullName] = useState('');
  const [cpf, setCpf] = useState('');
  const [username, setUsername] = useState('');
  const usernameTouchedRef = useRef(false);
  const [password, setPassword] = useState(() => generateStrongPassword());
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function handleNameChange(value: string) {
    setFullName(value);
    if (!usernameTouchedRef.current) {
      setUsername(suggestUsernameFromName(value));
    }
  }

  async function refreshSuggestedUsername() {
    if (usernameTouchedRef.current || fullName.trim().length < 2) return;
    try {
      const res = await usersApi.suggestUsername(fullName.trim());
      if (!usernameTouchedRef.current) setUsername(res.username);
    } catch {
      /* mantém sugestão local */
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSaving) return;

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setFormError('Informe o nome completo.');
      return;
    }
    if (!isValidCpf(cpf)) {
      setFormError('CPF inválido. Confira os 11 dígitos.');
      return;
    }
    const cleanUsername = username.trim() ? normalizeUsername(username) : '';
    if (cleanUsername && !isValidUsername(cleanUsername)) {
      setFormError(
        'Apelido inválido (use 3 a 40 caracteres: letras, números, ponto, hífen ou _).',
      );
      return;
    }
    const strength = validateStrongPassword(password);
    if (!strength.valid) {
      setFormError(strength.reason ?? 'Senha inicial fraca.');
      return;
    }

    setIsSaving(true);
    setFormError(null);
    const issuedPassword = password;
    try {
      const created = await usersApi.createTrainee({
        name: trimmedName,
        cpf,
        password: issuedPassword,
        ...(cleanUsername ? { username: cleanUsername } : {}),
      });
      setPassword('');
      setShowPassword(false);
      await onCreated(created, issuedPassword);
    } catch (error) {
      setFormError(describeError(error, 'Não foi possível cadastrar o aluno.'));
    } finally {
      setIsSaving(false);
    }
  }

  const check = passwordChecklist(password);

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-base font-extrabold text-ink">Cadastrar novo aluno</p>
          <p className="mt-0.5 text-xs font-semibold text-muted2">
            O aluno já entra vinculado à sua carteira e poderá acessar com CPF ou apelido.
          </p>
        </div>
        <span className="text-xs font-bold text-muted2">
          Troca de senha obrigatória no 1º acesso
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="direct-trainee-name"
            className="block text-xs font-extrabold text-muted"
          >
            Nome completo
          </label>
          <input
            id="direct-trainee-name"
            value={fullName}
            onChange={(e) => {
              setFormError(null);
              handleNameChange(e.target.value);
            }}
            onBlur={() => void refreshSuggestedUsername()}
            placeholder="Ex.: Gabriel da Silva"
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="direct-trainee-cpf"
            className="block text-xs font-extrabold text-muted"
          >
            CPF
          </label>
          <input
            id="direct-trainee-cpf"
            value={cpf}
            onChange={(e) => {
              setFormError(null);
              setCpf(formatCpfInput(e.target.value));
            }}
            inputMode="numeric"
            placeholder="000.000.000-00"
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="direct-trainee-username"
            className="block text-xs font-extrabold text-muted"
          >
            Apelido (@username)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-extrabold text-muted2">
              @
            </span>
            <input
              id="direct-trainee-username"
              value={username}
              onChange={(e) => {
                usernameTouchedRef.current = true;
                setFormError(null);
                setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''));
              }}
              placeholder="gabriel.silva"
              className={`${INPUT_CLASS} pl-8`}
            />
          </div>
          <p className="text-xs font-semibold text-muted2">
            Sugestão automática. Funciona no login junto com o CPF.
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label
              htmlFor="direct-trainee-password"
              className="block text-xs font-extrabold text-muted"
            >
              Senha inicial temporária
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPassword(generateStrongPassword())}
                className="text-xs font-extrabold text-brand-ink hover:underline"
              >
                Gerar nova
              </button>
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="text-xs font-extrabold text-muted hover:text-ink"
              >
                {showPassword ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>
          <input
            id="direct-trainee-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setFormError(null);
              setPassword(e.target.value);
            }}
            placeholder="Mín. 8 chars (letra, número e especial)"
            className={INPUT_CLASS}
          />
          <p className="text-xs font-semibold text-muted2">
            <span className={check.minLength ? 'text-done' : ''}>8+ caracteres</span>,{' '}
            <span className={check.hasLetter ? 'text-done' : ''}>letra</span>,{' '}
            <span className={check.hasNumber ? 'text-done' : ''}>número</span>,{' '}
            <span className={check.hasSpecial ? 'text-done' : ''}>especial</span>
          </p>
        </div>
      </div>

      {formError && (
        <p role="alert" className="text-sm font-semibold text-brand-ink">
          {formError}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-line px-4 py-2.5 text-sm font-extrabold text-muted"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-extrabold text-white shadow-brand disabled:opacity-60"
        >
          {isSaving ? 'Cadastrando…' : 'Cadastrar aluno'}
        </button>
      </div>
    </form>
  );
}

/** Importação de alunos em lote via CSV (`nome;cpf;apelido?;senha?`), já vinculados ao personal. */
export function ImportTraineesCsvPanel({
  onCancel,
  onImported,
}: {
  onCancel: () => void;
  onImported: (result: ImportTraineesCsvResult) => Promise<void>;
}) {
  const [csvText, setCsvText] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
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
      setFormError('Arquivo CSV muito grande (máximo 100 KB / 100 alunos).');
      return;
    }
    const text = await file.text();
    setFormError(null);
    setResult(null);
    setCsvText(text);
  }

  async function handleImport() {
    if (isImporting) return;
    if (!csvText.trim()) {
      setFormError('Selecione um arquivo .csv ou cole as linhas no campo abaixo.');
      return;
    }
    setIsImporting(true);
    setFormError(null);
    setCopiedCreds(false);
    setRevealImportedPasswords(false);
    try {
      const importResult = await usersApi.importCsv(csvText);
      setResult(importResult);
      await onImported(importResult);
    } catch (error) {
      setFormError(describeError(error, 'Não foi possível importar o CSV.'));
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
    <div className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-base font-extrabold text-ink">Importar alunos por CSV</p>
          <p className="mt-0.5 text-xs font-semibold text-muted2">
            Colunas obrigatórias: <strong>nome</strong> e <strong>cpf</strong>. Opcionais:{' '}
            <strong>apelido</strong> e <strong>senha</strong> (gerados automaticamente se vazios).
            Máximo de 100 alunos por envio.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadTemplate}
          className="rounded-xl border border-line bg-paper px-3 py-2 text-xs font-extrabold text-ink hover:border-brand"
        >
          Baixar modelo CSV
        </button>
      </div>

      <div className="space-y-2">
        <label className="block text-xs font-extrabold text-muted">
          Selecionar arquivo (.csv)
        </label>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => void handleFileChange(e)}
          className="block w-full text-xs font-semibold text-muted file:mr-3 file:rounded-xl file:border-0 file:bg-chip file:px-3.5 file:py-2 file:text-xs file:font-extrabold file:text-ink hover:file:bg-line"
        />
      </div>

      <div className="space-y-1">
        <label
          htmlFor="csv-import-textarea"
          className="block text-xs font-extrabold text-muted"
        >
          Ou cole o conteúdo CSV
        </label>
        <textarea
          id="csv-import-textarea"
          value={csvText}
          onChange={(e) => {
            setFormError(null);
            setCsvText(e.target.value);
          }}
          rows={5}
          placeholder={'nome;cpf;apelido;senha\nMaria Silva;529.982.247-25;maria.silva;Treino@2026'}
          className={`${INPUT_CLASS} font-mono text-sm`}
        />
      </div>

      {formError && (
        <p role="alert" className="text-sm font-semibold text-brand-ink">
          {formError}
        </p>
      )}

      {result && (
        <div className="space-y-3 rounded-xl border border-line bg-paper p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-extrabold text-ink">
              Importação concluída: {result.createdCount} criado(s) · {result.errorCount}{' '}
              erro(s) de {result.totalRows} linha(s)
            </p>
            {result.created.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setRevealImportedPasswords((v) => !v)}
                  className="rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-extrabold text-ink"
                >
                  {revealImportedPasswords ? 'Ocultar senhas' : 'Mostrar senhas'}
                </button>
                <button
                  type="button"
                  onClick={() => void copyGeneratedCredentials()}
                  className="rounded-xl bg-chip px-3 py-1.5 text-xs font-extrabold text-ink"
                >
                  {copiedCreds ? 'Acessos copiados' : 'Copiar acessos'}
                </button>
                <button
                  type="button"
                  onClick={downloadGeneratedCredentials}
                  className="rounded-xl bg-inverse px-3 py-1.5 text-xs font-extrabold text-on-inverse"
                >
                  Baixar senhas (CSV)
                </button>
                <button
                  type="button"
                  onClick={clearImportedCredentials}
                  className="rounded-xl border border-done/40 bg-done-bg px-3 py-1.5 text-xs font-extrabold text-done-ink"
                >
                  Já copiei, ocultar
                </button>
              </div>
            )}
          </div>

          {result.created.length > 0 && (
            <ul className="max-h-40 space-y-1 overflow-y-auto text-xs font-semibold text-done-ink">
              {result.created.map((item) => (
                <li key={item.user.id} className="select-text">
                  Linha {item.line}: {item.user.name} (@{item.user.username}) — senha temporária:{' '}
                  <strong className="font-mono font-extrabold">
                    {revealImportedPasswords
                      ? item.temporaryPassword
                      : MASKED_PASSWORD_PLACEHOLDER}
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
          className="rounded-xl border border-line px-4 py-2.5 text-sm font-extrabold text-muted"
        >
          Fechar
        </button>
        <button
          type="button"
          disabled={isImporting}
          onClick={() => void handleImport()}
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-extrabold text-white shadow-brand disabled:opacity-60"
        >
          {isImporting ? 'Importando…' : 'Importar alunos'}
        </button>
      </div>
    </div>
  );
}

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
  const [text, setText] = useState('');
  const [sendToAll, setSendToAll] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    trainees.map((t) => t.id),
  );
  const [isSending, setIsSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function toggleTrainee(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSending) return;

    const cleanText = text.trim();
    if (!cleanText) {
      setFormError('Escreva a mensagem do recado.');
      return;
    }
    if (!sendToAll && selectedIds.length === 0) {
      setFormError('Selecione pelo menos 1 aluno destinatário.');
      return;
    }

    setIsSending(true);
    setFormError(null);
    try {
      const res = await notesApi.broadcast({
        text: cleanText,
        ...(sendToAll ? {} : { toIds: selectedIds }),
      });
      onSent(res.sentCount);
    } catch (error) {
      setFormError(
        describeError(error, 'Não foi possível enviar o recado em massa.'),
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      <div>
        <p className="text-base font-extrabold text-ink">Enviar recado em massa</p>
        <p className="mt-0.5 text-xs font-semibold text-muted2">
          O recado aparece na aba Recados e dispara notificação push para os alunos escolhidos.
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
              onClick={() => setSendToAll(true)}
              className={`rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                sendToAll ? 'bg-inverse text-on-inverse' : 'bg-chip text-muted'
              }`}
            >
              Todos os meus alunos ({trainees.length})
            </button>
            <button
              type="button"
              onClick={() => setSendToAll(false)}
              className={`rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                !sendToAll ? 'bg-inverse text-on-inverse' : 'bg-chip text-muted'
              }`}
            >
              Escolher alunos ({selectedIds.length})
            </button>
          </div>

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

          <div className="space-y-1">
            <label
              htmlFor="broadcast-note-text"
              className="block text-xs font-extrabold text-muted"
            >
              Mensagem
            </label>
            <textarea
              id="broadcast-note-text"
              value={text}
              onChange={(e) => {
                setFormError(null);
                setText(e.target.value);
              }}
              rows={3}
              maxLength={1000}
              placeholder="Ex.: Aviso de feriado, lembrete de avaliação física ou ajuste de semana…"
              className={INPUT_CLASS}
            />
            <p className="text-right text-xs font-semibold text-muted2">
              {text.length}/1000
            </p>
          </div>
        </>
      )}

      {formError && (
        <p role="alert" className="text-sm font-semibold text-brand-ink">
          {formError}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-line px-4 py-2.5 text-sm font-extrabold text-muted"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSending || trainees.length === 0}
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-extrabold text-white shadow-brand disabled:opacity-60"
        >
          {isSending
            ? 'Enviando…'
            : `Enviar para ${sendToAll ? trainees.length : selectedIds.length} aluno(s)`}
        </button>
      </div>
    </form>
  );
}
