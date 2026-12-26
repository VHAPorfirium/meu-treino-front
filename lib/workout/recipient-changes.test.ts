import { describe, expect, it } from 'vitest';
import { describeRecipientChanges, describeRecipients } from './recipient-changes';

const ana = { id: 'ana', name: 'Ana Lima' };
const bia = { id: 'bia', name: 'Bia Souza' };
const caio = { id: 'caio', name: 'Caio Reis' };

describe('describeRecipientChanges', () => {
  it('nada mudou: não há o que confirmar', () => {
    expect(describeRecipientChanges([ana], [ana]).actionLabel).toBeNull();
    expect(describeRecipientChanges([], []).actionLabel).toBeNull();
  });

  it('marcar um aluno não envia sozinho: vira um botão dizendo para quem vai', () => {
    const changes = describeRecipientChanges([bia], [bia, ana]);
    expect(changes.added).toEqual([ana]);
    expect(changes.actionLabel).toBe('Enviar para Ana');
  });

  it('desmarcar quem já recebeu pede confirmação com o nome', () => {
    const changes = describeRecipientChanges([ana, bia], [bia]);
    expect(changes.removed).toEqual([ana]);
    expect(changes.actionLabel).toBe('Tirar de Ana');
  });

  it('entrar um e sair outro salva a lista inteira', () => {
    expect(describeRecipientChanges([ana], [bia]).actionLabel).toBe('Salvar destinatários');
  });
});

describe('describeRecipients', () => {
  it('mostra até dois nomes e depois a quantidade', () => {
    expect(describeRecipients([ana, bia])).toBe('Ana e Bia');
    expect(describeRecipients([ana, bia, caio])).toBe('3 alunos');
  });
});
