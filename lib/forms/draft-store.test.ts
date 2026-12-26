import { beforeEach, describe, expect, it } from 'vitest';
import { discardAllDrafts, discardDraft, readDraft, saveDraft } from './draft-store';

describe('rascunhos de formulário', () => {
  beforeEach(discardAllDrafts);

  it('devolve o que foi digitado quando a pessoa volta', () => {
    saveDraft('cadastro', { fullName: 'Gabriel' });
    expect(readDraft('cadastro')).toEqual({ fullName: 'Gabriel' });
  });

  it('some ao salvar ou cancelar, sem mexer nos outros', () => {
    saveDraft('cadastro', { fullName: 'Gabriel' });
    saveDraft('recado', { text: 'Bom treino' });
    discardDraft('cadastro');
    expect(readDraft('cadastro')).toBeUndefined();
    expect(readDraft('recado')).toEqual({ text: 'Bom treino' });
  });

  it('ao sair da conta não sobra nada para a próxima pessoa', () => {
    saveDraft('cadastro', { cpf: '529.982.247-25' });
    discardAllDrafts();
    expect(readDraft('cadastro')).toBeUndefined();
  });
});
