import { discardDraft, readDraft, saveDraft } from '@/lib/forms/draft-store';

const DRAFT_KEY = 'senha-temporaria-conferida';

/**
 * A senha temporária que acabou de ser aceita no login. Guardada só em memória
 * para a pessoa não precisar digitar de novo ao criar a senha dela.
 */
export const rememberTemporaryPassword = (password: string) => saveDraft(DRAFT_KEY, password);
export const readTemporaryPassword = () => readDraft<string>(DRAFT_KEY) ?? '';
export const forgetTemporaryPassword = () => discardDraft(DRAFT_KEY);
