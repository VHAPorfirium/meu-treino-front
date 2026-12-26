'use client';

import { useEffect, useState } from 'react';
import type { UserSummary } from '@/lib/types';
import { usersApi } from '@/lib/api/endpoints';
import { FilterChip } from './filter-chip';

/**
 * Filtro por aluno das telas de acompanhamento (dashboard e evolução).
 *
 * `value === ''` mostra a visão geral da carteira de alunos; selecionar um
 * aluno específico abre os indicadores individuais dele.
 *
 * Some da tela quando não há nenhum aluno cadastrado.
 */
export function FiltroAluno({
  value,
  onChange,
  hint,
}: {
  value: string;
  onChange: (userId: string) => void;
  hint?: string;
}) {
  const [alunos, setAlunos] = useState<UserSummary[]>([]);

  useEffect(() => {
    usersApi
      .list({ role: 'TRAINEE' })
      .then(setAlunos)
      .catch(() => {});
  }, []);

  if (alunos.length === 0) return null;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        <FilterChip active={value === ''} onClick={() => onChange('')} label="Todos os alunos" />
        {alunos.map((a) => (
          <FilterChip
            key={a.id}
            active={value === a.id}
            onClick={() => onChange(a.id)}
            label={a.name.split(' ')[0]}
          />
        ))}
      </div>
      {value === '' && alunos.length > 0 && (
        <p className="mt-1.5 text-xs font-semibold text-muted2">
          {hint ?? 'Toque em um aluno para acompanhar carga, sequência e progresso individual.'}
        </p>
      )}
    </div>
  );
}

/** Nome do aluno selecionado, pro título da página. `null` = todos. */
export function useNomeAluno(userId: string): string | null {
  const [nome, setNome] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setNome(null);
      return;
    }
    let cancelado = false;
    usersApi
      .list({ role: 'TRAINEE' })
      .then((lista) => {
        if (cancelado) return;
        setNome(lista.find((a) => a.id === userId)?.name ?? null);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [userId]);

  return nome;
}
