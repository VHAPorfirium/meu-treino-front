/** Telas que só redirecionam: voltar para elas não leva a lugar nenhum. */
const TRANSIT_PATHS = new Set(['/', '/login', '/trocar-senha']);
const MAXIMUM_VISITED_PATHS = 50;

/** Pilha de telas visitadas. Voltar para a tela anterior desempilha em vez de empilhar. */
export function recordVisit(visitedPaths: string[], path: string): string[] {
  if (visitedPaths[visitedPaths.length - 1] === path) return visitedPaths;
  if (visitedPaths[visitedPaths.length - 2] === path) return visitedPaths.slice(0, -1);
  return [...visitedPaths, path].slice(-MAXIMUM_VISITED_PATHS);
}

/** true = existe uma tela do app para onde voltar; false = a pessoa abriu direto nesta. */
export function canGoBack(visitedPaths: string[]): boolean {
  const previousPath = visitedPaths[visitedPaths.length - 2];
  return previousPath !== undefined && !TRANSIT_PATHS.has(previousPath);
}
