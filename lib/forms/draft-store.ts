/**
 * Rascunhos de formulário guardados só na memória da aba: sobrevivem a trocar de
 * tela e voltar, e somem ao recarregar ou sair da conta.
 *
 * Não vão para o armazenamento do navegador de propósito: há CPF e senha
 * temporária aqui, e o computador da recepção é compartilhado.
 */
const drafts = new Map<string, unknown>();

export function readDraft<Values>(draftKey: string): Values | undefined {
  return drafts.get(draftKey) as Values | undefined;
}

export function saveDraft<Values>(draftKey: string, values: Values): void {
  drafts.set(draftKey, values);
}

export function discardDraft(draftKey: string): void {
  drafts.delete(draftKey);
}

export function discardAllDrafts(): void {
  drafts.clear();
}
