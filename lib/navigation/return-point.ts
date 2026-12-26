/** Guarda onde a pessoa estava numa tela longa, para o voltar cair no mesmo lugar. */
const RETURN_POINT_KEY_PREFIX = 'ritmo:return-point:';

export function saveReturnPoint(screenId: string, elementId: string): void {
  try {
    sessionStorage.setItem(RETURN_POINT_KEY_PREFIX + screenId, elementId);
  } catch {
    /* navegação privada: volta para o topo da tela */
  }
}

/** Lê e apaga: o ponto vale só para a próxima vez que a tela abrir. */
export function takeReturnPoint(screenId: string): string | null {
  try {
    const elementId = sessionStorage.getItem(RETURN_POINT_KEY_PREFIX + screenId);
    sessionStorage.removeItem(RETURN_POINT_KEY_PREFIX + screenId);
    return elementId;
  } catch {
    return null;
  }
}
