import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE_FOLDERS = ['app', 'components', 'lib'];

/** Emoji e símbolos de texto usados como desenho. No lugar deles entra o `NavIcon`. */
const DRAWN_CHARACTER_PATTERN = new RegExp(
  '\\p{Extended_Pictographic}|[←-⇿─-➿⬀-⯿＋⋮‹›«»]',
  'u',
);

function listSourceFiles(folderPath: string): string[] {
  return readdirSync(folderPath, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .filter((entry) => !entry.name.includes('.test.'))
    .map((entry) => path.join(entry.parentPath, entry.name));
}

function removeComments(sourceCode: string): string {
  return sourceCode.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
}

describe('acabamento visual', () => {
  it('nenhuma tela, de nenhum perfil, usa emoji ou símbolo no lugar de ícone', () => {
    const offendingLines = SOURCE_FOLDERS.flatMap(listSourceFiles).flatMap((filePath) =>
      removeComments(readFileSync(filePath, 'utf8'))
        .split('\n')
        .filter((line) => DRAWN_CHARACTER_PATTERN.test(line))
        .map((line) => `${filePath}: ${line.trim()}`),
    );

    expect(offendingLines).toEqual([]);
  });
});
