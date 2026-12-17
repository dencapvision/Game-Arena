import React from 'react';
import { BarChart3, Crown, Trophy } from 'lucide-react';
import type { VoteState } from '../../data/mockContestants';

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
      <div className="rounded-3xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[rgba(244,208,164,0.14)]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#f4d0a4]/30 bg-[#5c244c]/60 text-[#f4d0a4]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-heading text-lg sm:text-xl font-extrabold text-rose-gold">
                ผลคะแนนโหวตสด (Live Results)
              </h2>
              <p className="text-xs text-[#f8eff6]/70">
                {state.title} · อัปเดตอัตโนมัติแบบเรียลไทม์
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#110711] px-4 py-2 text-right">
            <div className="text-[11px] font-semibold text-[#f4d0a4]/75">คะแนนโหวตรวมทั้งหมด</div>
            <div className="font-mono-num text-lg font-extrabold text-[#f4d0a4]">
              {state.totalVotes.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {sorted.map((c, idx) => {
            const rank = idx + 1;
            const isTop3 = rank <= 3;
            const sharePct =
              state.totalVotes > 0 ? ((c.votes / state.totalVotes) * 100).toFixed(1) : '0.0';
            const barWidth = c.votes > 0 ? Math.max(6, Math.round((c.votes / maxVotes) * 100)) : 0;

            return (
              <div
                key={c.id}
                className={`rounded-2xl border p-3.5 sm:p-4 transition-all ${
                  rank === 1 && c.votes > 0
                    ? 'border-[#f4d0a4]/45 bg-[#281628]'
                    : 'border-[rgba(244,208,164,0.14)] bg-[#110711]/85'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono-num text-sm font-extrabold ${
                        isTop3
                          ? 'bar-gold-gradient text-[#250f22]'
                          : 'border border-[rgba(244,208,164,0.14)] bg-[#1d101d] text-[#f4d0a4]'
                      }`}
                    >
                      {rank === 1 && c.votes > 0 ? <Crown className="h-4 w-4" /> : `#${rank}`}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md border border-[#f4d0a4]/25 bg-[#5c244c]/60 px-2 py-0.5 font-mono-num text-xs font-bold text-[#f4d0a4]">
                          {c.code}
                        </span>
                        <span className="font-heading text-sm sm:text-base font-bold text-[#f8eff6] truncate">
                          {c.name}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="font-mono-num text-sm sm:text-base font-extrabold text-[#f4d0a4]">
                      {c.votes.toLocaleString()}
                      <span className="ml-1 text-xs font-semibold text-[#f8eff6]/65">โหวต</span>
                    </div>
                    <div className="font-mono-num text-xs font-bold text-[#ff7597]">
                      {sharePct}%
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#281628]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isTop3 ? 'bar-gold-gradient' : 'bar-pink-gradient'
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {state.totalVotes === 0 && (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#110711]/70 px-4 py-4 text-xs text-[#f8eff6]/70">
            <Trophy className="h-4 w-4 text-[#f4d0a4]" />
            <span>ยังไม่มีคะแนนโหวต — รอคะแนนแรกจากผู้ชม</span>
          </div>
        )}
      </div>
    </div>
  );
};
