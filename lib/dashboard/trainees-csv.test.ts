import { describe, expect, it } from 'vitest';
import {
  buildImportedCredentialsCsv,
  buildTraineesCsvTemplate,
  formatImportedCredentialsText,
} from './trainees-csv';

describe('trainees-csv — modelo e credenciais geradas', () => {
  it('gera modelo CSV com BOM UTF-8 e colunas nome;cpf;apelido;senha', () => {
    const template = buildTraineesCsvTemplate();
    expect(template.startsWith('\uFEFFnome;cpf;apelido;senha\r\n')).toBe(true);
  });

  it('neutraliza CSV Formula Injection ao exportar credenciais importadas', () => {
    const csv = buildImportedCredentialsCsv([
      {
        line: 2,
        user: {
          id: 'u1',
          name: '=CMD()";Ana',
          username: 'ana.silva',
          role: 'TRAINEE',
          active: true,
          mustChangePassword: true,
          cpfMasked: null,
        },
        temporaryPassword: '@Temp2026!',
      },
    ]);

    expect(csv.startsWith('\uFEFFnome;apelido;senha_temporaria\r\n')).toBe(true);
    expect(csv).toContain('"\'=CMD()"";Ana";ana.silva;\'@Temp2026!');
  });

  it('formata texto de credenciais importadas para cópia rápida', () => {
    const text = formatImportedCredentialsText([
      {
        line: 2,
        user: {
          id: 'u1',
          name: 'Ana Souza',
          username: 'ana.souza',
          role: 'TRAINEE',
          active: true,
          mustChangePassword: true,
          cpfMasked: null,
        },
        temporaryPassword: 'Treino@2026',
      },
    ]);
    expect(text).toBe(
      'Ana Souza — Apelido: ana.souza | Senha temporária: Treino@2026',
    );
  });
});
