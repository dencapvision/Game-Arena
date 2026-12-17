import React from 'react';
import { CheckCircle2, Lock, Sparkles, Vote } from 'lucide-react';
import type { VoteState } from '../../data/mockContestants';
import { HeroBannerCard } from '../shared/GeniBrand';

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
  const votedContestant = hasVoted
    ? state.contestants.find((c) => c.id === votedId) ?? null
    : null;

  return (
    <div className="space-y-5">
      <HeroBannerCard
        badge={state.votingOpen ? 'LIVE POPULAR VOTE' : 'VOTING CLOSED'}
        title={state.title}
        subtitle={
          hasVoted && votedContestant
            ? `คุณได้ลงคะแนนให้หมายเลข ${votedContestant.code} (${votedContestant.name}) เรียบร้อยแล้ว`
            : 'เลือกผู้เข้าประกวดที่คุณชื่นชอบ 1 หมายเลขเพื่อส่งคะแนนโหวตแบบเรียลไทม์'
        }
        rightSlot={
          <div className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#110711]/80 px-4 py-2.5 text-right">
            <div className="text-[11px] font-semibold text-[#f4d0a4]/75">คะแนนโหวตรวม</div>
            <div className="font-mono-num text-xl font-extrabold text-[#f4d0a4]">
              {state.totalVotes.toLocaleString()}
            </div>
          </div>
        }
      />

      {!state.votingOpen && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#ff7597]/35 bg-[#5c244c]/40 px-4 py-3 text-xs sm:text-sm font-semibold text-[#ff7597]">
          <Lock className="h-4 w-4 shrink-0" />
          <span>ขณะนี้ระบบปิดรับคะแนนโหวตชั่วคราว สามารถติดตามผลคะแนนสดได้ที่แท็บ “ผลโหวตสด”</span>
        </div>
      )}

      {hasVoted && votedContestant && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#06D6A0]/35 bg-[#06D6A0]/10 px-4 py-3 text-xs sm:text-sm font-semibold text-[#06D6A0]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            บันทึกคะแนนโหวตของคุณแล้ว: หมายเลข {votedContestant.code} — {votedContestant.name}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {state.contestants.map((contestant) => {
          const isVotedForThis = votedId === contestant.id;
          const disabled = !state.votingOpen || hasVoted || submitting;

          return (
            <div
              key={contestant.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 transition-all ${
                isVotedForThis
                  ? 'border-[#f4d0a4] bg-[#281628] shadow-lg'
                  : 'border-[rgba(244,208,164,0.14)] bg-[#1d101d] hover:border-[#f4d0a4]/35'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#f4d0a4]/30 bg-[#5c244c]/60 font-mono-num text-base font-extrabold text-[#f4d0a4]">
                    {contestant.code}
                  </span>
                  <div className="min-w-0">
                    <div className="font-heading text-base font-bold text-[#f8eff6] truncate">
                      {contestant.name}
                    </div>
                    <div className="mt-0.5 text-xs font-mono-num text-[#f4d0a4]/75">
                      {contestant.votes.toLocaleString()} โหวต
                    </div>
                  </div>
                </div>

                {isVotedForThis && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#06D6A0]/20 border border-[#06D6A0]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#06D6A0] shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    โหวตแล้ว
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={() => void onCastVote(contestant.id)}
                className={`min-h-[46px] w-full rounded-xl px-4 py-2.5 text-sm font-extrabold flex items-center justify-center gap-2 transition-all ${
                  isVotedForThis
                    ? 'border border-[#06D6A0]/40 bg-[#06D6A0]/15 text-[#06D6A0] cursor-default'
                    : disabled
                    ? 'border border-[rgba(244,208,164,0.14)] bg-[#110711]/70 text-[#f8eff6]/40 cursor-not-allowed'
                    : 'bar-gold-gradient text-[#250f22] shadow-md hover:brightness-105 active:scale-[0.98] cursor-pointer'
                }`}
              >
                {isVotedForThis ? (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>คะแนนของคุณ</span>
                  </>
                ) : (
                  <>
                    <Vote className="h-4 w-4" />
                    <span>{submitting ? 'กำลังส่ง...' : `โหวตหมายเลข ${contestant.code}`}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
