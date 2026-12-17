import React from 'react';
import { Heart } from 'lucide-react';
import type { VoteState } from '../../data/mockContestants';
import { HeroBannerCard } from './HeroBannerCard';

interface VoteTabProps {
  state: VoteState;
  votedId: number | null;
  onCastVote: (contestantId: number) => Promise<void>;
  submitting: boolean;
}

export const VoteTab: React.FC<VoteTabProps> = ({
  state,
  votedId,
  onCastVote,
  submitting,
}) => {
  const hasVoted = votedId !== null;

  return (
    <div className="space-y-4">
      <HeroBannerCard
        title={state.title}
        isOpen={state.votingOpen}
        contestantCount={state.contestants.length}
        totalVotes={state.totalVotes}
        showQr={false}
      />

      <div className="flex items-center justify-between px-1 pt-1">
        <h2 className="font-heading text-sm font-bold text-[#f4d0a4]">
          {state.votingOpen ? 'เลือกผู้เข้าประกวดที่คุณชื่นชอบ' : 'ขณะนี้ปิดรับโหวต'}
        </h2>
        {hasVoted && (
          <span className="text-[11px] font-semibold text-[#06D6A0]">
            บันทึกโหวตแล้ว
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        {state.contestants.map((item) => {
          const isVoted = votedId === item.id;
          const disabled = !state.votingOpen || hasVoted || submitting;

          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => void onCastVote(item.id)}
              className={`w-full rounded-2xl border p-3.5 flex items-center justify-between gap-3 text-left transition-all ${
                isVoted
                  ? 'border-[#ff7597]/60 bg-[#281628] shadow-md'
                  : disabled
                  ? 'border-[rgba(244,208,164,0.1)] bg-[#1d101d]/60 opacity-60 cursor-not-allowed'
                  : 'border-[rgba(244,208,164,0.14)] bg-[#1d101d] hover:bg-[#281628] hover:border-[#f4d0a4]/35 active:scale-[0.99] cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 shrink-0 rounded-xl bg-[#2d1629] border border-[#f4d0a4]/20 flex items-center justify-center font-heading text-lg font-semibold text-[#f4d0a4]">
                  {item.code}
                </span>
                <div className="min-w-0">
                  <div className="font-heading text-sm sm:text-base font-bold text-[#f8eff6] truncate">
                    {item.name}
                  </div>
                  <div className="text-[11px] font-mono-num text-[#f8eff6]/55">
                    {item.votes.toLocaleString()} คะแนนเสียง
                  </div>
                </div>
              </div>

              <div className="shrink-0 pr-1">
                <Heart
                  className={`h-6 w-6 transition-transform ${
                    isVoted
                      ? 'fill-[#ff7597] stroke-[#ff7597] scale-110'
                      : 'fill-none stroke-[#c99cb9]'
                  }`}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
