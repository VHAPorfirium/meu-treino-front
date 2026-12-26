import { describe, expect, it, vi } from 'vitest';
import { ModalStack } from './modal-stack';
import { applyQueryChanges } from './query-string';
import { canGoBack, recordVisit } from './visited-paths';

describe('voltar para a tela de onde a pessoa veio', () => {
  const visit = (...paths: string[]) => paths.reduce(recordVisit, [] as string[]);

  it('volta quando há uma tela anterior do app', () => {
    expect(canGoBack(visit('/treino', '/treino/meus', '/treino/sessao/a'))).toBe(true);
  });

  it('não volta quando a pessoa abriu direto nesta tela ou acabou de entrar', () => {
    expect(canGoBack(visit('/treino/exercicio/a'))).toBe(false);
    expect(canGoBack(visit('/login', '/treino'))).toBe(false);
  });

  it('voltar desempilha: depois de voltar à primeira tela não há mais para onde ir', () => {
    expect(visit('/treino', '/treino/meus', '/treino')).toEqual(['/treino']);
    expect(canGoBack(visit('/treino', '/treino/meus', '/treino'))).toBe(false);
  });

  it('recarregar a mesma tela não conta como nova visita', () => {
    expect(visit('/treino', '/treino')).toEqual(['/treino']);
  });
});

describe('ModalStack', () => {
  function buildStack() {
    const browser = {
      history: { state: null, pushState: vi.fn(), back: vi.fn() },
      location: { pathname: '/treino/sessao/a' },
    };
    return { stack: new ModalStack(browser as unknown as Window), browser };
  }

  it('o voltar do aparelho fecha a janela e não pede outra volta', () => {
    const { stack, browser } = buildStack();
    const dismiss = vi.fn();
    const modal = stack.open(dismiss);

    stack.handleBrowserBack();
    stack.close(modal);

    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(browser.history.back).not.toHaveBeenCalled();
  });

  it('com janelas empilhadas, o voltar fecha só a de cima', () => {
    const { stack } = buildStack();
    const dismissBottom = vi.fn();
    const dismissTop = vi.fn();
    stack.open(dismissBottom);
    stack.open(dismissTop);

    stack.handleBrowserBack();

    expect(dismissTop).toHaveBeenCalledTimes(1);
    expect(dismissBottom).not.toHaveBeenCalled();
  });

  it('fechar pelo botão limpa o histórico sem fechar a janela de baixo', () => {
    const { stack, browser } = buildStack();
    const dismissBottom = vi.fn();
    stack.open(dismissBottom);
    const topModal = stack.open(vi.fn());

    stack.close(topModal);
    expect(browser.history.back).toHaveBeenCalledTimes(1);
    stack.handleBrowserBack(); // evento causado pela nossa própria volta

    expect(dismissBottom).not.toHaveBeenCalled();
  });

  it('não desfaz a navegação quando a pessoa já foi para outra tela', () => {
    const { stack, browser } = buildStack();
    const modal = stack.open(vi.fn());
    browser.location.pathname = '/treino';

    stack.close(modal);

    expect(browser.history.back).not.toHaveBeenCalled();
  });
});

describe('applyQueryChanges', () => {
  it('muda só os parâmetros pedidos e remove os vazios', () => {
    expect(applyQueryChanges('?aluno=1&aba=notes', { aluno: '2' })).toBe('?aluno=2&aba=notes');
    expect(applyQueryChanges('?aluno=1&aba=notes', { aluno: null, aba: null })).toBe('');
  });
});
