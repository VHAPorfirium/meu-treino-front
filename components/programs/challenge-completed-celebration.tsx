'use client';

import { useEffect, useState } from 'react';
import type { ProgramReport } from '@/lib/types';
import { triggerHaptic } from '@/lib/haptics';
import { buildAchievementStatsLine, buildAchievementTitle } from '@/lib/programs/achievement-summary';
import { shareAchievement } from '@/lib/programs/achievement-share-card';
import { useModalDismiss } from '@/lib/navigation/use-modal-dismiss';
import { Medal } from '@/components/ui/medal';

const CONFETTI_COLORS = ['#EE4E22', '#F5C451', '#30A46C', '#8E6CEF', '#FFFFFF'];
const CONFETTI_PIECE_COUNT = 24;

/** Tela cheia de "Desafio concluído" com medalha, relatório e compartilhamento. */
export function ChallengeCompletedCelebration({
  programReport,
  onClose,
}: {
  programReport: ProgramReport;
  onClose: () => void;
}) {
  const [isSharing, setIsSharing] = useState(false);
  const [shareErrorMessage, setShareErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    triggerHaptic('celebration');
  }, []);
  useModalDismiss(onClose);

  async function handleShare() {
    setIsSharing(true);
    setShareErrorMessage(null);
    try {
      await shareAchievement(programReport);
    } catch (error) {
      // cancelar o menu de compartilhar não é erro
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setShareErrorMessage('Não foi possível compartilhar agora.');
      }
    } finally {
      setIsSharing(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Conquista desbloqueada"
      className="safe-top safe-bottom fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/80 p-5"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {Array.from({ length: CONFETTI_PIECE_COUNT }, (_, pieceIndex) => (
          <span
            key={pieceIndex}
            className="absolute h-3 w-1.5 rounded-sm motion-safe:animate-bounce"
            style={{
              backgroundColor: CONFETTI_COLORS[pieceIndex % CONFETTI_COLORS.length],
              rotate: `${(pieceIndex * 47) % 180}deg`,
              left: `${(pieceIndex * 97) % 100}%`,
              top: `${(pieceIndex * 37) % 90}%`,
              animationDelay: `${(pieceIndex % 5) * 150}ms`,
            }}
          />
        ))}
      </div>

      <div className="relative max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-3xl bg-card p-6 text-center shadow-soft">
        <div className="flex justify-center">
          <Medal size={96} />
        </div>
        <p className="mt-3 text-sm font-extrabold text-gold">
          Conquista desbloqueada
        </p>
        <h2 className="mt-1 font-display text-[24px] font-extrabold leading-tight text-ink">
          {buildAchievementTitle(programReport)}
        </h2>
        <p className="mt-1 font-bold text-muted">{programReport.programName}</p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <ReportStat value={String(programReport.totalDays)} label="dias de foco" />
          <ReportStat value={String(programReport.completedWorkoutsCount)} label="treinos" />
          <ReportStat
            value={
              programReport.loadEvolutionPercentage == null
                ? '—'
                : `${programReport.loadEvolutionPercentage >= 0 ? '+' : ''}${programReport.loadEvolutionPercentage}%`
            }
            label="carga"
          />
        </div>
        <p className="mt-3 text-xs font-semibold text-muted2">{buildAchievementStatsLine(programReport)}</p>

        <button
          type="button"
          disabled={isSharing}
          onClick={handleShare}
          className="mt-5 w-full rounded-2xl bg-gradient-to-br from-amber-700 to-amber-900 py-3.5 text-[16px] font-extrabold text-white disabled:opacity-60"
        >
          {isSharing ? 'Gerando card…' : 'Compartilhar conquista'}
        </button>
        {shareErrorMessage && (
          <p className="mt-2 text-xs font-semibold text-brand-ink">{shareErrorMessage}</p>
        )}
        <button type="button" onClick={onClose} className="mt-3 w-full py-2 text-sm font-extrabold text-muted">
          Fechar
        </button>
      </div>
    </div>
  );
}

function ReportStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-chip px-2 py-3">
      <p className="font-display text-[22px] font-extrabold text-ink">{value}</p>
      <p className="text-xs font-bold text-muted2">{label}</p>
    </div>
  );
}
