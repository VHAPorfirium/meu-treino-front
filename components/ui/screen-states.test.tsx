import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { AsyncContent } from './async-content';
import { EmptyState, Notice } from './screen-states';

const doNothing = () => {};
const reload = async () => {};

function renderWorkouts(resource: Omit<AsyncResource<string[]>, 'reload'>) {
  return renderToStaticMarkup(
    <AsyncContent resource={{ ...resource, reload }} errorTitle="Não deu para carregar os treinos">
      {(workouts) =>
        workouts.length === 0 ? <EmptyState title="Nenhum treino" /> : <p>{workouts.join()}</p>
      }
    </AsyncContent>,
  );
}

describe('AsyncContent', () => {
  it('enquanto não sabe a resposta, mostra carregando e nunca o vazio', () => {
    const markup = renderWorkouts({ data: null, hasFailed: false });
    expect(markup).toContain('role="status"');
    expect(markup).not.toContain('Nenhum treino');
  });

  it('quando falha, diz o que falhou e oferece tentar de novo', () => {
    const markup = renderWorkouts({ data: null, hasFailed: true });
    expect(markup).toContain('Não deu para carregar os treinos');
    expect(markup).toContain('Tentar de novo');
    expect(markup).not.toContain('Nenhum treino');
  });

  it('falha ao atualizar não apaga o que já estava na tela', () => {
    expect(renderWorkouts({ data: ['Pernas'], hasFailed: true })).toContain('Pernas');
  });

  it('só mostra o vazio quando a resposta veio vazia', () => {
    expect(renderWorkouts({ data: [], hasFailed: false })).toContain('Nenhum treino');
  });
});

describe('EmptyState', () => {
  it('explica e leva ao próximo passo por link ou por botão', () => {
    const withLink = renderToStaticMarkup(
      <EmptyState title="Vazio" action={{ label: 'Ir para Treinos', href: '/dashboard/treinos' }} />,
    );
    const withButton = renderToStaticMarkup(
      <EmptyState title="Vazio" action={{ label: 'Limpar filtros', onClick: doNothing }} />,
    );
    expect(withLink).toContain('href="/dashboard/treinos"');
    expect(withButton).toContain('<button');
  });
});

describe('Notice', () => {
  it('erro é anunciado na hora; sucesso, sem interromper', () => {
    const renderNotice = (tone: 'success' | 'error') =>
      renderToStaticMarkup(
        <Notice tone={tone} onDismiss={doNothing}>
          Recado enviado
        </Notice>,
      );
    expect(renderNotice('error')).toContain('role="alert"');
    expect(renderNotice('success')).toContain('role="status"');
    expect(renderNotice('success')).toContain('Fechar aviso');
  });
});
