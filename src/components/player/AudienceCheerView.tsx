import React, { useState } from 'react';
import { Award, CheckCircle2, Crown, Flame, Heart, Shield, Sparkles, Vote } from 'lucide-react';
import type { PlayerPrivateState, RoomPublicSnapshot, StageCutoff } from '../../shared/types';

interface AudienceCheerViewProps {
  snapshot: RoomPublicSnapshot;
  playerState: PlayerPrivateState;
  onBackPlayer: (targetPlayerId: string) => void;
  onSendCheer: (emoji: string, targetPlayerId?: string) => void;
  onCastVote: (pollId: string, optionId: string) => void;
}

const CHEER_EMOJIS = [
  { emoji: '🔥', label: 'เดือดมาก' },
  { emoji: '👏', label: 'สุดยอด' },
  { emoji: '⚡', label: 'ไวมาก' },
  { emoji: '❤️', label: 'รักเลย' },
  { emoji: '🎉', label: 'เชียร์!' },
];

const CUTOFF_LABEL: Record<StageCutoff, string> = {
  ALL: 'ทุกคนบนเวที',
  TOP_20: 'Top 20 บนเวที',
  TOP_10: 'Top 10 บนเวที',
  TOP_5: 'Top 5 รอบชิง',
};

export const AudienceCheerView: React.FC<AudienceCheerViewProps> = ({
  snapshot,
  playerState,
  onBackPlayer,
  onSendCheer,
  onCastVote,
}) => {
  const [lastCheerEmoji, setLastCheerEmoji] = useState<string | null>(null);

  const backedContender = snapshot.stageContenders.find(
    (c) => c.id === playerState.backedPlayerId,
  );
  const activePoll = snapshot.audienceVote;
  const hasVotedCurrentPoll =
    Boolean(activePoll) && playerState.votedPollId === activePoll?.id;
  const totalVotes = activePoll
    ? activePoll.options.reduce((sum, opt) => sum + opt.count, 0)
    : 0;

  const handleCheerClick = (emoji: string) => {
    setLastCheerEmoji(emoji);
    onSendCheer(emoji, playerState.backedPlayerId ?? undefined);
    window.setTimeout(() => {
      setLastCheerEmoji((prev) => (prev === emoji ? null : prev));
    }, 350);
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Audience Status Banner */}
      <div className="rounded-2xl border border-[#9B5DE5]/30 bg-gradient-to-br from-[#9B5DE5]/15 via-white to-[#00E5FF]/10 dark:from-[#9B5DE5]/20 dark:via-[#1E293B] dark:to-[#00E5FF]/10 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#9B5DE5]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#9B5DE5] dark:text-[#C79BFF]">
              <Sparkles className="h-3 w-3" />
              โหมดกองเชียร์ด้านล่างเวที · {CUTOFF_LABEL[snapshot.stageCutoff]}
            </div>
            <h2 className="mt-1.5 font-display text-lg font-extrabold text-slate-900 dark:text-white">
              ส่งพลังเชียร์ &amp; ทายแชมป์ชิงรางวัลกองเชียร์!
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              เลือกเชียร์ตัวเต็ง ส่งอีโมจิขึ้นจอใหญ่ และร่วมโหวตพลิกเกมได้ตลอดเวลา
            </p>
          </div>
          <div className="shrink-0 rounded-xl bg-white/80 dark:bg-[#0F172A]/80 border border-slate-200 dark:border-white/10 px-3 py-2 text-right">
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              คะแนนกองเชียร์
            </div>
            <div className="font-mono-num text-lg font-extrabold text-[#FFB703]">
              {playerState.supporterScore}
            </div>
          </div>
        </div>
      </div>

      {/* Mode C: Live Audience Vote Poll (when active or recently closed) */}
      {activePoll && (
        <section className="rounded-2xl border-2 border-[#FFB703]/60 bg-white dark:bg-[#1E293B] p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFB703]/20 text-[#FFB703]">
                <Vote className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-[#FFB703]">
                  {activePoll.kind === 'SAVE_WILDCARD'
                    ? 'โหวตช่วยชีวิต 1 คนขึ้นเวที'
                    : 'โหวตภารกิจพิเศษบนเวที'}
                </div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {activePoll.title}
                </h3>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                activePoll.active
                  ? 'bg-[#06D6A0]/20 text-[#06D6A0]'
                  : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              {activePoll.active ? 'กำลังเปิดโหวต' : 'ปิดโหวตแล้ว'}
            </span>
          </div>

          <div className="space-y-2">
            {activePoll.options.map((opt) => {
              const isMyVote =
                hasVotedCurrentPoll && playerState.votedOptionId === opt.id;
              const isWinner = !activePoll.active && activePoll.winnerOptionId === opt.id;
              const pct = totalVotes > 0 ? Math.round((opt.count / totalVotes) * 100) : 0;

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!activePoll.active || hasVotedCurrentPoll}
                  onClick={() => onCastVote(activePoll.id, opt.id)}
                  className={`relative w-full overflow-hidden rounded-xl border p-3 text-left transition-all ${
                    isMyVote || isWinner
                      ? 'border-[#06D6A0] bg-[#06D6A0]/10'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0F172A] hover:border-[#FFB703]/60'
                  } ${
                    !activePoll.active || hasVotedCurrentPoll
                      ? 'cursor-default'
                      : 'cursor-pointer active:scale-[0.99]'
                  }`}
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-[#FFB703]/15 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                  <div className="relative flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                        {isMyVote && <CheckCircle2 className="h-4 w-4 text-[#06D6A0] shrink-0" />}
                        <span className="truncate">{opt.label}</span>
                      </div>
                      {opt.subLabel && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {opt.subLabel}
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right font-mono-num text-xs font-bold text-slate-700 dark:text-slate-200">
                      {opt.count} ({pct}%)
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {hasVotedCurrentPoll && activePoll.active && (
            <p className="text-center text-xs font-semibold text-[#06D6A0]">
              บันทึกเสียงโหวตของคุณแล้ว! (+20 คะแนนกองเชียร์)
            </p>
          )}
        </section>
      )}

      {/* Mode B: Live Cheer Emojis */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1E293B] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[#FF4D6D]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              ส่งพลังเชียร์สดขึ้นจอใหญ่
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            ส่งแล้ว {playerState.cheersSent} ครั้ง
          </span>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          {backedContender ? (
            <span>
              กำลังส่งแรงเชียร์ให้{' '}
              <strong className="text-slate-900 dark:text-white">
                {backedContender.avatar} {backedContender.nickname}
              </strong>
            </span>
          ) : (
            <span>ส่งเชียร์รวมให้ผู้เข้าแข่งขันบนเวที (หรือเลือกคนเชียร์ด้านล่าง)</span>
          )}
        </div>

        <div className="grid grid-cols-5 gap-2">
          {CHEER_EMOJIS.map(({ emoji, label }) => {
            const active = lastCheerEmoji === emoji;
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => handleCheerClick(emoji)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0F172A] py-2.5 transition-all active:scale-90 cursor-pointer hover:border-[#00E5FF] ${
                  active ? 'scale-105 border-[#00E5FF] bg-[#00E5FF]/15' : ''
                }`}
              >
                <span className="text-2xl leading-none">{emoji}</span>
                <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mode A: Back / Predict Stage Contender */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1E293B] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#FFB703]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              ทายแชมป์ / เลือกเชียร์ประจำตัว
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-[#06D6A0]">
            เข้ารอบรับ +100 pts
          </span>
        </div>

        {snapshot.stageContenders.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            รอผู้เข้าแข่งขันขึ้นเวที...
          </p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {snapshot.stageContenders.map((contender) => {
              const isBacked = playerState.backedPlayerId === contender.id;
              return (
                <button
                  key={contender.id}
                  type="button"
                  onClick={() => onBackPlayer(contender.id)}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    isBacked
                      ? 'border-[#00E5FF] bg-[#00E5FF]/10'
                      : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0F172A] hover:border-slate-300 dark:hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-num text-xs font-bold text-slate-500 dark:text-slate-400 w-6 shrink-0">
                      #{contender.rank}
                    </span>
                    <span className="text-lg shrink-0">{contender.avatar}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                          {contender.nickname}
                        </span>
                        {contender.savedByAudience && (
                          <span className="rounded-full bg-[#FFB703]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#FFB703] shrink-0">
                            Saved
                          </span>
                        )}
                        {contender.shieldActive && (
                          <Shield className="h-3 w-3 text-[#06D6A0] shrink-0" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono-num">{contender.score.toLocaleString()} pts</span>
                        <span>·</span>
                        <span>❤️ {contender.cheerCount}</span>
                        <span>·</span>
                        <span>👥 {contender.supporterCount}</span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      isBacked
                        ? 'bg-[#00E5FF] text-[#090D16]'
                        : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {isBacked ? 'กำลังเชียร์' : 'เลือกเชียร์'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Top Supporters Leaderboard */}
      {snapshot.topSupporters.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#1E293B] p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[#00E5FF]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              อันดับสุดยอดกองเชียร์ (Top Supporters)
            </h3>
          </div>
          <div className="space-y-1.5">
            {snapshot.topSupporters.slice(0, 5).map((sup, idx) => (
              <div
                key={sup.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-[#0F172A] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-num font-bold text-slate-500 w-4">
                    {idx + 1}.
                  </span>
                  <span>{sup.avatar}</span>
                  <span className="font-semibold text-slate-900 dark:text-white truncate">
                    {sup.nickname}
                  </span>
                  {sup.backedPlayerName && (
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      (เชียร์ {sup.backedPlayerName})
                    </span>
                  )}
                </div>
                <span className="font-mono-num font-bold text-[#FFB703] shrink-0">
                  {sup.supporterScore} pts
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
