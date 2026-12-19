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
        <div className="inline-flex items-center gap-2.5 text-sm sm:text-base font-extrabold uppercase tracking-wider text-[#f4d0a4]">
          <Trophy className="h-5 w-5 text-[#f4d0a4]" />
          Live Projector Stage · Top 6
        </div>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex items-center gap-2 rounded-full border-2 border-[#f4d0a4]/50 bg-[#1d101d] px-4 py-2 text-sm font-bold text-[#f4d0a4] shadow-md hover:bg-[#2d182d] transition-colors cursor-pointer"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-4 w-4" />
              ออกเต็มจอ
            </>
          ) : (
            <>
              <Maximize2 className="h-4 w-4" />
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

      <div className="rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1a0c1a] p-6 sm:p-8 space-y-5 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b-2 border-[#f4d0a4]/25">
          <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#f4d0a4] leading-snug">
            อันดับคะแนนโหวตสด (Top 6)
          </h2>
          <span className="font-mono-num tabular-nums text-base sm:text-lg font-bold text-white">
            รวม {totalVotes.toLocaleString()} คะแนนเสียง
          </span>
        </div>

        <div className="space-y-4">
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
                : 'bg-[#d48ab8]';

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[#f4d0a4]/25 bg-[#110711] p-3.5 sm:p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`font-mono-num tabular-nums text-lg sm:text-xl font-extrabold w-9 text-center shrink-0 ${
                        rank === 1
                          ? 'text-[#f4d0a4]'
                          : rank === 2
                          ? 'text-[#ff7597]'
                          : 'text-slate-100'
                      }`}
                    >
                      #{rank}
                    </span>
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#2d1629] border-2 border-[#f4d0a4]/50 flex items-center justify-center font-heading text-xl sm:text-2xl font-extrabold text-[#f4d0a4] tabular-nums shrink-0">
                      {item.code}
                    </div>
                    <span className="font-display text-xl sm:text-2xl font-extrabold text-white leading-snug truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2.5 shrink-0 font-mono-num tabular-nums">
                    <span className="text-xl sm:text-2xl font-extrabold text-[#f4d0a4]">
                      {item.votes.toLocaleString()}
                    </span>
                    <span className="text-sm sm:text-base font-bold text-slate-200">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div className="h-4 w-full overflow-hidden rounded-full bg-[#2a1829] border border-white/15">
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
