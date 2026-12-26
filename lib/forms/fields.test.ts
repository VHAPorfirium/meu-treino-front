import { describe, expect, it } from 'vitest';
import {
  describeCpfProblem,
  describeNameProblem,
  describePasswordProblem,
  describeUsernameProblem,
  validateAccountFields,
} from './account-fields';
import { validateChangePasswordFields } from './change-password-fields';
import { validateLoginFields } from './login-fields';

const CPF_VALIDO = '529.982.247-25';

describe('campos do cadastro', () => {
  it('conta aprovada não tem nenhum erro', () => {
    const errors = validateAccountFields({
      fullName: 'Gabriel da Silva',
      cpf: CPF_VALIDO,
      username: '',
      password: 'Treino@2026',
    });
    expect(Object.values(errors).filter(Boolean)).toEqual([]);
  });

  it('aponta todos os campos errados de uma vez', () => {
    const errors = validateAccountFields({ fullName: '', cpf: '', username: 'a', password: '' });
    expect(Object.values(errors).every(Boolean)).toBe(true);
  });

  it('diz quantos números faltam no CPF', () => {
    expect(describeCpfProblem('529.982.247-2')).toContain('Falta 1.');
    expect(describeCpfProblem('529.982')).toContain('Faltam 5.');
    expect(describeCpfProblem('111.111.111-11')).toContain('Confira os números');
    expect(describeCpfProblem(CPF_VALIDO)).toBeUndefined();
  });

  it('nome curto ou longo demais explica o limite', () => {
    expect(describeNameProblem(' ')).toContain('Escreva');
    expect(describeNameProblem('A'.repeat(61))).toContain('60');
  });

  it('apelido em branco é aceito; inválido explica o formato', () => {
    expect(describeUsernameProblem('')).toBeUndefined();
    expect(describeUsernameProblem('ab')).toContain('3 a 40');
  });

  it('senha fraca diz o que falta', () => {
    expect(describePasswordProblem('curta')).toBeTruthy();
    expect(describePasswordProblem('Treino@2026')).toBeUndefined();
  });
});

describe('campos do login', () => {
  it('em branco, pede cada um', () => {
    const errors = validateLoginFields({ identifier: '', password: '' });
    expect(errors.identifier).toBeTruthy();
    expect(errors.password).toBeTruthy();
  });

  it('confere o CPF antes de tentar entrar, mas aceita apelido', () => {
    expect(validateLoginFields({ identifier: '529.982', password: 'x' }).identifier).toBeTruthy();
    expect(
      validateLoginFields({ identifier: 'gabriel.silva', password: 'x' }).identifier,
    ).toBeUndefined();
  });
});

describe('campos da troca de senha', () => {
  const preenchido = {
    currentPassword: 'Antiga@2026',
    newPassword: 'Nova@2026',
    confirmation: 'Nova@2026',
  };

  it('tudo certo não tem erro', () => {
    expect(Object.values(validateChangePasswordFields(preenchido)).filter(Boolean)).toEqual([]);
  });

  it('repetição diferente aparece só na repetição', () => {
    const errors = validateChangePasswordFields({ ...preenchido, confirmation: 'Nova@2027' });
    expect(errors.confirmation).toBeTruthy();
    expect(errors.newPassword).toBeUndefined();
  });

  it('não aceita repetir a senha atual', () => {
    const errors = validateChangePasswordFields({
      currentPassword: 'Nova@2026',
      newPassword: 'Nova@2026',
      confirmation: 'Nova@2026',
    });
    expect(errors.newPassword).toContain('diferente');
  });
});
