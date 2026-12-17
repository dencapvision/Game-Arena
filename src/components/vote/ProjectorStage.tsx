import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Trophy } from 'lucide-react';
import type { VoteState } from '../../data/mockContestants';
import { HeroBannerCard } from './HeroBannerCard';

interface ProjectorStageProps {
  state: VoteState;
}

export const ProjectorStage: React.FC<ProjectorStageProps> = ({ state }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const target = containerRef.current ?? document.documentElement;
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors
    }
  };

  const sortedTop6 = useMemo(
    () =>
      [...state.contestants]
        .sort((a, b) => b.votes - a.votes || a.id - b.id)
        .slice(0, 6),
    [state.contestants]
  );

  const maxVotes = Math.max(1, sortedTop6[0]?.votes ?? 1);
  const totalVotes = Math.max(0, state.totalVotes);

  return (
    <div
      ref={containerRef}
      className={`max-w-5xl mx-auto space-y-6 ${
        isFullscreen
          ? 'min-h-screen bg-[#110711] p-6 sm:p-10 flex flex-col justify-center'
          : ''
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f4d0a4]/80">
          <Trophy className="h-4 w-4 text-[#f4d0a4]" />
          Live Projector Stage · Top 6
        </div>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(244,208,164,0.22)] bg-[#1d101d] px-4 py-2 text-xs font-bold text-[#f4d0a4] hover:bg-[#281628] transition-colors cursor-pointer"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" />
              ออกเต็มจอ
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" />
              เต็มจอ 16:9
            </>
          )}
        </button>
      </div>

      <HeroBannerCard
        title={state.title}
        isOpen={state.votingOpen}
        contestantCount={state.contestants.length}
        totalVotes={state.totalVotes}
        showQr={true}
      />

      <div className="rounded-3xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[rgba(244,208,164,0.14)]">
          <h2 className="font-heading text-lg sm:text-xl font-extrabold text-rose-gold">
            อันดับคะแนนโหวตสด (Top 6)
          </h2>
          <span className="font-mono-num text-xs text-[#f8eff6]/65">
            รวม {totalVotes.toLocaleString()} คะแนนเสียง
          </span>
        </div>

        <div className="space-y-3.5">
          {sortedTop6.map((item, idx) => {
            const rank = idx + 1;
            const pct = totalVotes > 0 ? (item.votes / totalVotes) * 100 : 0;
            const barWidth =
              item.votes > 0 ? Math.max(8, Math.round((item.votes / maxVotes) * 100)) : 4;
            const barClass =
              rank === 1
                ? 'bar-gold-gradient'
                : rank === 2
                ? 'bar-pink-gradient'
                : 'bg-[#a86a93]';

            return (
              <div key={item.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono-num text-sm font-extrabold w-7 text-center shrink-0 ${
                        rank === 1
                          ? 'text-[#f4d0a4]'
                          : rank === 2
                          ? 'text-[#ff7597]'
                          : 'text-[#c99cb9]'
                      }`}
                    >
                      #{rank}
                    </span>
                    <div className="w-11 h-11 rounded-xl bg-[#2d1629] border border-[#f4d0a4]/20 flex items-center justify-center font-heading text-lg font-semibold text-[#f4d0a4] shrink-0">
                      {item.code}
                    </div>
                    <span className="font-display text-base sm:text-lg font-bold text-[#f8eff6] truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 shrink-0 font-mono-num">
                    <span className="text-base sm:text-lg font-extrabold text-[#f4d0a4]">
                      {item.votes.toLocaleString()}
                    </span>
                    <span className="text-xs text-[#c99cb9]">{pct.toFixed(1)}%</span>
                  </div>
                </div>

                <div className="h-3 w-full overflow-hidden rounded-full bg-[#2a1829]">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${barClass}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ProjectorStage;
