/** Aplica mudanças a uma query string; `null` remove o parâmetro. */
export function applyQueryChanges(
  currentSearch: string,
  changes: Record<string, string | null>,
): string {
  const params = new URLSearchParams(currentSearch);
  for (const [name, value] of Object.entries(changes)) {
    if (value) params.set(name, value);
    else params.delete(name);
  }
  const nextSearch = params.toString();
  return nextSearch ? `?${nextSearch}` : '';
}
