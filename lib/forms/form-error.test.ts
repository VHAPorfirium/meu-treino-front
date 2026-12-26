import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { ACCOUNT_ERROR_RULES } from './account-fields';
import { CHANGE_PASSWORD_ERROR_RULES } from './change-password-fields';
import { locateError } from './form-error';
import { LOGIN_ERROR_RULES } from './login-fields';

const recusa = (message: string, status = 400) => new ApiError(status, message);

describe('onde o erro da API aparece no cadastro', () => {
  it.each([
    ['CPF inválido', 'cpf'],
    ['Já existe uma conta deste perfil cadastrada com este CPF', 'cpf'],
    ['O CPF de um administrador é exclusivo e não pode ser usado em outro perfil', 'cpf'],
    ['Esse apelido já está em uso', 'username'],
    ['A senha deve ter no mínimo 8 caracteres', 'password'],
    ['Inclua pelo menos 1 número', 'password'],
  ])('"%s" vai para o campo %s', (message, field) => {
    expect(locateError(recusa(message), ACCOUNT_ERROR_RULES).field).toBe(field);
  });

  it('diz como corrigir quando a pessoa já tem conta', () => {
    const { message } = locateError(
      recusa('Já existe uma conta deste perfil cadastrada com este CPF', 409),
      ACCOUNT_ERROR_RULES,
    );
    expect(message).toContain('Procure a pessoa na lista');
  });
});

describe('onde o erro da API aparece no login', () => {
  it('credencial errada vai para a senha, sem dizer se a conta existe', () => {
    const { field, message } = locateError(recusa('Credenciais inválidas', 401), LOGIN_ERROR_RULES);
    expect(field).toBe('password');
    expect(message).toContain('confira os dois');
  });

  it('conta desativada aponta a recepção', () => {
    const { field, message } = locateError(
      recusa('Conta desativada. Procure a recepção.', 401),
      LOGIN_ERROR_RULES,
    );
    expect(field).toBe('identifier');
    expect(message).toContain('recepção');
  });

  it('excesso de tentativas não é culpa de um campo', () => {
    const message = 'Muitas tentativas. Tente novamente em 40s.';
    expect(locateError(recusa(message, 429), LOGIN_ERROR_RULES)).toEqual({ field: null, message });
  });
});

describe('onde o erro da API aparece ao trocar a senha', () => {
  it('senha atual errada vai para o campo dela', () => {
    expect(locateError(recusa('Senha atual incorreta'), CHANGE_PASSWORD_ERROR_RULES).field).toBe(
      'currentPassword',
    );
  });

  it('senha nova repetida vai para o campo da nova', () => {
    const error = recusa('A nova senha deve ser diferente da senha atual');
    expect(locateError(error, CHANGE_PASSWORD_ERROR_RULES).field).toBe('newPassword');
  });
});

describe('falhas que não são da pessoa', () => {
  it('sem conexão avisa que nada se perdeu', () => {
    const { field, message } = locateError(new TypeError('Failed to fetch'), ACCOUNT_ERROR_RULES);
    expect(field).toBeNull();
    expect(message).toContain('continua aqui');
  });

  it('erro interno não mostra a mensagem técnica nem culpa um campo', () => {
    const { field, message } = locateError(
      recusa('Internal server error: cpf', 500),
      ACCOUNT_ERROR_RULES,
    );
    expect(field).toBeNull();
    expect(message).not.toContain('Internal');
  });
});
