import React from 'react';
import type { VoteState } from '../../data/mockContestants';
import { HeroBannerCard } from './HeroBannerCard';

interface LiveResultsTabProps {
  state: VoteState;
}

export const LiveResultsTab: React.FC<LiveResultsTabProps> = ({ state }) => {
  const sorted = [...state.contestants].sort((a, b) => {
    if (b.votes !== a.votes) return b.votes - a.votes;
    return a.id - b.id;
  });

  const maxVotes = Math.max(1, sorted[0]?.votes ?? 1);

  return (
    <div className="space-y-4">
      <HeroBannerCard
        title={state.title}
        isOpen={state.votingOpen}
        contestantCount={state.contestants.length}
        totalVotes={state.totalVotes}
        showQr={true}
      />

      <div className="space-y-3 pt-1">
        {sorted.map((item, idx) => {
          const rank = idx + 1;
          const pct = state.totalVotes > 0 ? (item.votes / state.totalVotes) * 100 : 0;
          const barWidth = item.votes > 0 ? Math.max(4, Math.round((item.votes / maxVotes) * 100)) : 0;
          const barClass =
            rank === 1
              ? 'bar-gold-gradient'
              : rank === 2
              ? 'bar-pink-gradient'
              : 'bg-[#a86a93]';

          return (
            <div
              key={item.id}
              className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 shrink-0 text-center font-mono-num text-xs font-extrabold text-[#f4d0a4]">
                    {item.votes > 0 ? `#${rank}` : '—'}
                  </span>
                  <span className="w-11 h-11 shrink-0 rounded-xl bg-[#2d1629] border border-[#f4d0a4]/20 flex items-center justify-center font-heading text-lg font-semibold text-[#f4d0a4]">
                    {item.code}
                  </span>
                  <span className="font-heading text-sm sm:text-base font-bold text-[#f8eff6] truncate">
                    {item.name}
                  </span>
                </div>

                <div className="shrink-0 text-right">
                  <div className="font-mono-num text-sm font-extrabold text-[#f4d0a4]">
                    {item.votes.toLocaleString()}
                  </div>
                  <div className="font-mono-num text-[11px] font-semibold text-[#ff7597]">
                    {pct.toFixed(1)}%
                  </div>
                </div>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#2a1829]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                  style={{ width: `${barWidth}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
