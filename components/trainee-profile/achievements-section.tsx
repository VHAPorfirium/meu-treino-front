'use client';

import { useCallback } from 'react';
import { programsApi } from '@/lib/api/endpoints';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { programsForTraineeHref } from '@/lib/navigation/dashboard-links';
import {
  buildAchievementShortTitle,
  buildAchievementStatsLine,
} from '@/lib/programs/achievement-summary';
import { AsyncContent } from '@/components/ui/async-content';
import { Medal } from '@/components/ui/medal';
import { EmptyState } from '@/components/ui/screen-states';
import { ProfileSection } from './profile-section';

/** Medalhas de desafios e mesociclos concluídos. */
export function AchievementsSection({
  id,
  traineeId,
  firstName,
}: {
  id: string;
  traineeId: string;
  firstName: string;
}) {
  const achievements = useAsyncData(
    useCallback(() => programsApi.achievementsOfUser(traineeId), [traineeId]),
  );

  return (
    <ProfileSection id={id} title="Conquistas">
      <AsyncContent resource={achievements} errorTitle="Não deu para carregar as medalhas" isInline>
        {(earnedAchievements) =>
          earnedAchievements.length === 0 ? (
            <EmptyState
              title="Nenhuma medalha ainda"
              action={{ label: 'Escolher um programa', href: programsForTraineeHref(traineeId) }}
              isInline
            >
              {firstName} ganha uma ao concluir um desafio ou mesociclo.
            </EmptyState>
          ) : (
            <ul className="space-y-2">
              {earnedAchievements.map((achievement) => (
                <li
                  key={achievement.assignmentId}
                  className="flex items-center gap-3 rounded-xl bg-gold-bg p-3"
                >
                  <Medal size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-extrabold text-ink">
                      {buildAchievementShortTitle(achievement.report)}
                    </span>
                    <span className="block text-[13px] font-semibold text-muted">
                      {achievement.programName}. {buildAchievementStatsLine(achievement.report)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </AsyncContent>
    </ProfileSection>
  );
}
