import type { ImportedTraineeEntry } from '@/lib/types';

function escapeCsvCell(value: string): string {
  let text = value;
  if (/^[\t\r ]*[=+\-@]/.test(text) || /^[\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Modelo CSV pronto para Excel pt-BR (`;` + BOM UTF-8). Apelido e senha são opcionais. */
export function buildTraineesCsvTemplate(): string {
  const lines = [
    'nome;cpf;apelido;senha',
    '# Exemplo (apague o # ou substitua pelas suas linhas; apelido e senha são opcionais):',
    '# Maria Silva;529.982.247-25;maria.silva;Treino@2026',
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/** Gera CSV temporário com os acessos dos alunos recém-importados (protegido contra Formula Injection). */
export function buildImportedCredentialsCsv(
  entries: ImportedTraineeEntry[],
): string {
  const header = ['nome', 'apelido', 'senha_temporaria'];
  const rows = entries.map((entry) => [
    entry.user.name,
    entry.user.username,
    entry.temporaryPassword,
  ]);
  return `\uFEFF${[header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(';'))
    .join('\r\n')}\r\n`;
}

/** Texto pronto para copiar e entregar aos alunos importados. */
export function formatImportedCredentialsText(
  entries: ImportedTraineeEntry[],
): string {
  return entries
    .map(
      (entry) =>
        `${entry.user.name} — Apelido: ${entry.user.username} | Senha temporária: ${entry.temporaryPassword}`,
    )
    .join('\n');
}
