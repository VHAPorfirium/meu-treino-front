'use client';

import { useCallback, useState } from 'react';
import type { HistoryEntry, Reschedule, TodayResponse, Workout } from '@/lib/types';
import { notesApi, reschedulesApi, workoutLogsApi, workoutsApi } from '@/lib/api/endpoints';

export interface TodayData {
  todayResponse: TodayResponse;
  assignedWorkouts: Workout[];
  historyEntries: HistoryEntry[];
  unreadNotesCount: number;
  reschedules: Reschedule[];
}

/**
 * Dados da tela Hoje, entregues de uma vez só: a tela nunca mostra um estado
 * provisório que muda quando a próxima resposta chega.
 *
 * Treino do dia e lista de treinos são obrigatórios; o resto é apoio.
 */
export function useTodayData() {
  const [data, setData] = useState<TodayData | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  const reload = useCallback(async () => {
    setHasFailed(false);
    try {
      const [todayResponse, assignedWorkouts, historyEntries, unreadNotesCount, reschedules] =
        await Promise.all([
          workoutsApi.today(new Date().getDay()),
          workoutsApi.mine(),
          workoutLogsApi.myHistory().catch(() => []),
          notesApi
            .mine()
            .then((notes) => notes.unread)
            .catch(() => 0),
          reschedulesApi.mine().catch(() => []),
        ]);
      setData({ todayResponse, assignedWorkouts, historyEntries, unreadNotesCount, reschedules });
    } catch {
      setHasFailed(true);
    }
  }, []);

  return { data, hasFailed, reload };
}
