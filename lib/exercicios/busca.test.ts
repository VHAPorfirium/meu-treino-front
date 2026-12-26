import { describe, expect, it } from 'vitest';
import {
  deriveCatalogViewState,
  matchesFixedExerciseSearch,
  normalizeExerciseSearch,
} from './busca';

describe('busca do catálogo de exercícios', () => {
  it('ignora espaços sobrando no começo, meio e fim', () => {
    expect(normalizeExerciseSearch('   supino    reto   ')).toBe('supino reto');
    expect(normalizeExerciseSearch('\t  rosca   direta \n ')).toBe('rosca direta');
    expect(normalizeExerciseSearch('     ')).toBe('');
  });

  it('busca com espaços retorna exatamente os mesmos exercícios que sem espaços', () => {
    const catalogo = [
      {
        name: 'barbell bench press',
        namePt: 'Supino reto com barra',
        target: 'pectorals',
        targetPt: 'Peitoral',
        equipment: 'barbell',
        equipmentPt: 'Barra',
        bodyPart: 'chest',
      },
      {
        name: '3/4 sit-up',
        namePt: 'Abdominal parcial (3/4)',
        target: 'abs',
        targetPt: 'Abdômen',
        equipment: 'body weight',
        equipmentPt: 'Peso do corpo',
        bodyPart: 'waist',
      },
    ];

    const semEspacos = catalogo.filter((ex) =>
      matchesFixedExerciseSearch(ex, 'supino reto'),
    );
    const comEspacos = catalogo.filter((ex) =>
      matchesFixedExerciseSearch(ex, '   supino    reto   '),
    );

    expect(semEspacos).toHaveLength(1);
    expect(comEspacos).toEqual(semEspacos);
  });

  it('estado vazio não aparece antes da carga, durante debounce nem durante carregamento', () => {
    // Antes da primeira resposta
    expect(
      deriveCatalogViewState({
        isFixedList: false,
        hasLoaded: false,
        isFetching: false,
        isDebouncing: false,
        error: null,
        itemCount: 0,
      }),
    ).toBe('loading');

    // Durante debounce da digitação
    expect(
      deriveCatalogViewState({
        isFixedList: false,
        hasLoaded: true,
        isFetching: false,
        isDebouncing: true,
        error: null,
        itemCount: 0,
      }),
    ).toBe('loading');

    // Durante requisição em andamento
    expect(
      deriveCatalogViewState({
        isFixedList: false,
        hasLoaded: true,
        isFetching: true,
        isDebouncing: false,
        error: null,
        itemCount: 0,
      }),
    ).toBe('loading');

    // Somente após resposta concluída com 0 itens
    expect(
      deriveCatalogViewState({
        isFixedList: false,
        hasLoaded: true,
        isFetching: false,
        isDebouncing: false,
        error: null,
        itemCount: 0,
      }),
    ).toBe('empty');

    // Com resultados após resposta
    expect(
      deriveCatalogViewState({
        isFixedList: false,
        hasLoaded: true,
        isFetching: false,
        isDebouncing: false,
        error: null,
        itemCount: 3,
      }),
    ).toBe('results');
  });
});
