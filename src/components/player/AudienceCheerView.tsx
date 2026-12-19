import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Gift,
  Shield,
  Sparkles,
  Vote,
} from 'lucide-react';
import {
  GIFT_META,
  type GiftType,
  type PlayerPrivateState,
  type RoomPublicSnapshot,
  type StageCutoff,
} from '../../shared/types';
import { HeroBannerCard } from '../shared/GeniBrand';

interface AudienceCheerViewProps {
  snapshot: RoomPublicSnapshot;
  playerState: PlayerPrivateState;
  onBackPlayer: (targetPlayerId: string) => boolean | void;
  onSendCheer: (emoji: string, targetPlayerId?: string) => boolean | void;
  onSendGift: (targetPlayerId: string, giftType: GiftType) => boolean | void;
  onCastVote: (pollId: string, optionId: string) => boolean | void;
}

const CHEER_EMOJIS = [
  { emoji: '❤️', label: 'กดใจ' },
  { emoji: '👍', label: 'กดไลค์' },
  { emoji: '🔥', label: 'กดไฟ' },
  { emoji: '👏', label: 'ปรบมือ' },
  { emoji: '🎉', label: 'เชียร์!' },
];

const CUTOFF_LABEL: Record<StageCutoff, string> = {
  ALL: 'ทุกคนบนเวที',
  TOP_10: 'รอบแรก Top 10 บนเวที',
  TOP_5: 'รอบรอง Top 5 บนเวที',
  TOP_3: 'รอบชิง Top 3 บนเวที',
};

const GIFT_TYPES: GiftType[] = ['rose', 'coffee', 'diamond', 'crown'];

export const AudienceCheerView: React.FC<AudienceCheerViewProps> = ({
  snapshot,
  playerState,
  onBackPlayer,
  onSendCheer,
  onSendGift,
  onCastVote,
}) => {
  const [lastCheerEmoji, setLastCheerEmoji] = useState<string | null>(null);
  const [lastGiftType, setLastGiftType] = useState<GiftType | null>(null);
  const [sendNotice, setSendNotice] = useState<string | null>(null);
  const [giftTargetId, setGiftTargetId] = useState<string>(
    playerState.backedPlayerId || snapshot.stageContenders[0]?.id || ''
  );

  const cheerTimerRef = useRef<number | null>(null);
  const giftTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (cheerTimerRef.current) window.clearTimeout(cheerTimerRef.current);
      if (giftTimerRef.current) window.clearTimeout(giftTimerRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const giftRecipients =
    snapshot.stageContenders.length > 0
      ? snapshot.stageContenders.map((c) => ({
          id: c.id,
          nickname: c.nickname,
          avatar: c.avatar,
          rank: c.rank,
        }))
      : snapshot.topPlayers.slice(0, 10).map((p) => ({
          id: p.id,
          nickname: p.nickname,
          avatar: p.avatar,
          rank: p.rank,
        }));

  // Sync default gift target when backed player or contenders update (e.g. TOP_10 -> TOP_5 -> TOP_3)
  useEffect(() => {
    if (giftRecipients.length === 0) return;
    const stillValid = giftRecipients.some((r) => r.id === giftTargetId);
    if (stillValid) return;

    const backedValid =
      playerState.backedPlayerId &&
      giftRecipients.some((r) => r.id === playerState.backedPlayerId);
    setGiftTargetId(backedValid ? playerState.backedPlayerId! : giftRecipients[0].id);
  }, [playerState.backedPlayerId, giftRecipients, giftTargetId]);

  const backedContender = snapshot.stageContenders.find(
    (c) => c.id === playerState.backedPlayerId
  );

  const activeGiftTarget =
    giftRecipients.find((r) => r.id === giftTargetId) ?? giftRecipients[0] ?? null;

  const activePoll = snapshot.audienceVote;
  const hasVotedCurrentPoll =
    Boolean(activePoll) && playerState.votedPollId === activePoll?.id;
  const totalVotes = activePoll
    ? activePoll.options.reduce((sum, opt) => sum + opt.count, 0)
    : 0;

  const showSendNotice = (msg: string) => {
    setSendNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setSendNotice(null);
      noticeTimerRef.current = null;
    }, 2000);
  };

  const handleCheerClick = (emoji: string) => {
    const sent = onSendCheer(emoji, playerState.backedPlayerId ?? undefined) !== false;
    if (!sent) {
      showSendNotice('กำลังเชื่อมต่อสัญญาณ... กรุณาลองกดใหม่อีกครั้ง');
      return;
    }
    setLastCheerEmoji(emoji);
    if (cheerTimerRef.current) window.clearTimeout(cheerTimerRef.current);
    cheerTimerRef.current = window.setTimeout(() => {
      setLastCheerEmoji(null);
      cheerTimerRef.current = null;
    }, 350);
  };

  const handleGiftClick = (giftType: GiftType) => {
    if (!activeGiftTarget) return;
    const sent = onSendGift(activeGiftTarget.id, giftType) !== false;
    if (!sent) {
      showSendNotice('กำลังเชื่อมต่อสัญญาณ... กรุณาลองส่งของขวัญใหม่อีกครั้ง');
      return;
    }
    setLastGiftType(giftType);
    if (giftTimerRef.current) window.clearTimeout(giftTimerRef.current);
    giftTimerRef.current = window.setTimeout(() => {
      setLastGiftType(null);
      giftTimerRef.current = null;
    }, 380);
  };

  const isHighStakesAudiencePhase =
    snapshot.phase === 'LUCKY_DRAW' ||
    snapshot.phase === 'POSE_GAME' ||
    snapshot.phase === 'FINAL_BATTLE';

  return (
    <div className="space-y-4 pb-6">
      {/* Audience Status Banner (Plum Luxury + GeniMascot) */}
      <HeroBannerCard
        badge={`โหมดกองเชียร์ด้านล่างเวที · ${CUTOFF_LABEL[snapshot.stageCutoff]}`}
        title="ส่งของขวัญ · ทายแชมป์ · ชิง 2 รางวัลพิเศษ!"
        subtitle="ลุ้นรางวัลทายแชมป์แม่นยำ และรางวัลสายเปย์ยอดเยี่ยม (MVP) บนจอใหญ่"
        rightSlot={
          <div className="flex sm:flex-col gap-2">
            <div className="flex-1 rounded-xl bg-[#110711]/80 border border-[rgba(244,208,164,0.14)] px-3 py-1.5 text-right">
              <div className="text-[10px] font-semibold text-[#f4d0a4]/75">
                คะแนนทายแชมป์
              </div>
              <div className="font-mono-num text-sm font-extrabold text-[#f4d0a4]">
                {playerState.supporterScore}
              </div>
            </div>
            <div className="flex-1 rounded-xl bg-[#110711]/80 border border-[rgba(244,208,164,0.14)] px-3 py-1.5 text-right">
              <div className="text-[10px] font-semibold text-[#ff7597]/80">
                คะแนนสายเปย์
              </div>
              <div className="font-mono-num text-sm font-extrabold text-[#ff7597]">
                {(playerState.giftScoreSent ?? 0).toLocaleString()}
              </div>
            </div>
          </div>
        }
      />

      {sendNotice && (
        <div className="rounded-xl border border-[#FFB703]/50 bg-[#FFB703]/15 px-3 py-2 text-center text-xs font-bold text-[#FFB703]">
          {sendNotice}
        </div>
      )}

      {isHighStakesAudiencePhase && (
        <div className="rounded-2xl border border-[#f4d0a4]/30 bg-gradient-to-r from-[#5c244c]/60 via-[#281628] to-[#5c244c]/40 p-3.5 space-y-1.5">
          <div className="text-xs font-extrabold text-[#f4d0a4]">
            🎯 ภารกิจกองเชียร์ 2 ต่อ (รอบวัดใจบนเวที!)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[#f8eff6]/90">
            <div className="rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#110711]/70 px-3 py-2">
              <strong className="text-[#06D6A0]">1) Vote เชียร์คนเข้ารอบ / แชมป์:</strong>{' '}
              รับ <span className="font-bold text-[#f4d0a4]">+2× โบนัสคะแนนสะสมเมื่อทายถูก!</span>
            </div>
            <div className="rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#110711]/70 px-3 py-2">
              <strong className="text-[#ff7597]">2) กดใจ / ไลค์ / ไฟ + ส่งของขวัญ Live TikTok:</strong>{' '}
              สะสม <span className="font-bold text-[#ff7597]">คะแนนสายเปย์ยอดเยี่ยม (MVP)</span>
            </div>
          </div>
        </div>
      )}

      {/* Live TikTok-style Gift Sending */}
      <section className="rounded-2xl border border-[#ff7597]/35 bg-white dark:bg-[#1d101d] p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gift className="h-4 w-4 text-[#ff7597]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#f8eff6]">
              ส่งของขวัญเชียร์แบบ Live TikTok
            </h3>
          </div>
          <span className="rounded-full bg-[#ff7597]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#ff7597]">
            ลุ้น MVP สายเปย์
          </span>
        </div>

        {giftRecipients.length > 0 ? (
          <>
            <div className="space-y-1.5">
              <label
                htmlFor="gift-target-select"
                className="block text-[11px] font-semibold text-slate-500 dark:text-[#f4d0a4]/70"
              >
                เลือกผู้รับของขวัญบนเวที / เพื่อนร่วมสนาม:
              </label>
              <select
                id="gift-target-select"
                value={activeGiftTarget?.id ?? ''}
                onChange={(e) => setGiftTargetId(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] px-3 text-sm font-semibold text-slate-900 dark:text-[#f8eff6] focus:border-[#ff7597] focus:outline-none"
              >
                {giftRecipients.map((r) => (
                  <option key={r.id} value={r.id}>
                    #{r.rank} {r.avatar} {r.nickname}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {GIFT_TYPES.map((gt) => {
                const meta = GIFT_META[gt];
                const active = lastGiftType === gt;
                return (
                  <button
                    key={gt}
                    type="button"
                    onClick={() => handleGiftClick(gt)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2.5 px-1 transition-all active:scale-90 cursor-pointer ${
                      active
                        ? 'scale-105 bg-[#ff7597]/15'
                        : 'border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] hover:border-[#ff7597]/60'
                    }`}
                    style={active ? { borderColor: meta.color } : undefined}
                  >
                    <span className="text-2xl leading-none">{meta.emoji}</span>
                    <span className="text-[10px] font-bold text-slate-700 dark:text-[#f8eff6]/85 truncate max-w-full">
                      {meta.name}
                    </span>
                    <span
                      className="font-mono-num text-[11px] font-extrabold"
                      style={{ color: meta.color }}
                    >
                      +{meta.points}
                    </span>
                  </button>
                );
              })}
            </div>

            {snapshot.recentGifts && snapshot.recentGifts.length > 0 && (
              <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-[rgba(244,208,164,0.14)]">
                {snapshot.recentGifts.slice(0, 3).map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-[#f8eff6]/80"
                  >
                    <span className="truncate">
                      <strong className="text-slate-900 dark:text-[#f8eff6]">{g.senderName}</strong>{' '}
                      ส่ง {GIFT_META[g.giftType].emoji} ให้{' '}
                      <strong className="text-[#f4d0a4]">{g.targetPlayerName}</strong>
                    </span>
                    <span className="font-mono-num font-bold text-[#f4d0a4] shrink-0">
                      +{g.points}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-slate-500 dark:text-[#f8eff6]/60">
            รอรายชื่อผู้เข้าแข่งขันบนเวที...
          </p>
        )}
      </section>

      {/* Mode C: Live Audience Vote Poll */}
      {activePoll && (
        <section className="rounded-2xl border-2 border-[#f4d0a4]/50 bg-white dark:bg-[#1d101d] p-4 shadow-sm space-y-3">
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
                      : 'border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] hover:border-[#f4d0a4]/60'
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
              บันทึกเสียงโหวตของคุณแล้ว! (+20 คะแนนทายแชมป์)
            </p>
          )}
        </section>
      )}

      {/* Mode B: Live Cheer Emojis */}
      <section className="rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-[#ff7597]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#f8eff6]">
              ส่งพลังเชียร์สดขึ้นจอใหญ่
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-[#f4d0a4]/70">
            ส่งแล้ว {playerState.cheersSent} ครั้ง
          </span>
        </div>

        <div className="text-xs text-slate-500 dark:text-[#f8eff6]/70">
          {backedContender ? (
            <span>
              กำลังส่งแรงเชียร์ให้{' '}
              <strong className="text-slate-900 dark:text-[#f4d0a4]">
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
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] py-2.5 transition-all active:scale-90 cursor-pointer hover:border-[#f4d0a4] ${
                  active ? 'scale-105 border-[#f4d0a4] bg-[#5c244c]/60' : ''
                }`}
              >
                <span className="text-2xl leading-none">{emoji}</span>
                <span className="text-[10px] font-semibold text-slate-600 dark:text-[#f8eff6]/80">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mode A: Back / Predict Stage Contender */}
      <section className="rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#f4d0a4]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#f8eff6]">
              ทายแชมป์ / เลือกเชียร์ประจำตัว
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-[#06D6A0]">
            {isHighStakesAudiencePhase ? '+2× โบนัสคะแนนสะสมเมื่อทายถูก!' : 'เข้ารอบรับ +100 pts'}
          </span>
        </div>

        {snapshot.stageContenders.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-[#f8eff6]/60">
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
                  onClick={() => {
                    onBackPlayer(contender.id);
                    setGiftTargetId(contender.id);
                  }}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    isBacked
                      ? 'border-[#f4d0a4] bg-[#5c244c]/50'
                      : 'border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] hover:border-slate-300 dark:hover:border-[#f4d0a4]/35'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-num text-xs font-bold text-slate-500 dark:text-[#f4d0a4]/70 w-6 shrink-0">
                      #{contender.rank}
                    </span>
                    <span className="text-lg shrink-0">{contender.avatar}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-sm font-bold text-slate-900 dark:text-[#f8eff6] truncate">
                          {contender.nickname}
                        </span>
                        {contender.savedByAudience && (
                          <span className="rounded-full bg-[#f4d0a4]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#f4d0a4] shrink-0">
                            Saved
                          </span>
                        )}
                        {contender.shieldActive && (
                          <Shield className="h-3 w-3 text-[#06D6A0] shrink-0" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-[#f8eff6]/65">
                        <span className="font-mono-num">{contender.score.toLocaleString()} pts</span>
                        <span>·</span>
                        <span>❤️ {contender.cheerCount}</span>
                        <span>·</span>
                        <span>🎁 {contender.giftScore ?? 0}</span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      isBacked
                        ? 'bar-gold-gradient text-[#250f22]'
                        : 'bg-slate-200 dark:bg-[#281628] text-slate-700 dark:text-[#f8eff6]/85'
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

      {/* Live Gift Ranking Bar (MVP สายเปย์) */}
      {snapshot.topGifters && snapshot.topGifters.length > 0 && (() => {
        const maxGift = Math.max(1, snapshot.topGifters[0]?.giftScoreSent ?? 1);
        return (
          <section className="rounded-2xl border border-[#ff7597]/30 bg-white dark:bg-[#1d101d] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gift className="h-4 w-4 text-[#ff7597]" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#f8eff6]">
                  อันดับสายเปย์ยอดเยี่ยม (Top Gifters)
                </h3>
              </div>
              <span className="text-[10px] font-bold text-[#ff7597]">MVP</span>
            </div>
            <div className="space-y-2">
              {snapshot.topGifters.slice(0, 5).map((g, idx) => {
                const pct = Math.max(8, Math.round((g.giftScoreSent / maxGift) * 100));
                return (
                  <div
                    key={g.id}
                    className="rounded-xl border border-slate-200/70 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] px-3 py-2 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-num font-bold text-[#f4d0a4] w-4">
                          {idx + 1}.
                        </span>
                        <span>{g.avatar}</span>
                        <span className="font-semibold text-slate-900 dark:text-[#f8eff6] truncate">
                          {g.nickname}
                        </span>
                        {g.lastTargetName && (
                          <span className="text-[10px] text-slate-500 dark:text-[#f8eff6]/60 truncate">
                            (เปย์ {g.lastTargetName})
                          </span>
                        )}
                      </div>
                      <span className="font-mono-num font-bold text-[#ff7597] shrink-0">
                        {g.giftScoreSent.toLocaleString()} pts
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#281628]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          idx === 0 ? 'bar-gold-gradient' : 'bar-pink-gradient'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* Top Supporters Leaderboard (รางวัลทายแชมป์แม่นยำ) */}
      {snapshot.topSupporters.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[#f4d0a4]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#f8eff6]">
              อันดับทายแชมป์แม่นยำ (Top Predictors)
            </h3>
          </div>
          <div className="space-y-1.5">
            {snapshot.topSupporters.slice(0, 5).map((sup, idx) => (
              <div
                key={sup.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-num font-bold text-[#f4d0a4] w-4">
                    {idx + 1}.
                  </span>
                  <span>{sup.avatar}</span>
                  <span className="font-semibold text-slate-900 dark:text-[#f8eff6] truncate">
                    {sup.nickname}
                  </span>
                  {sup.backedPlayerName && (
                    <span className="text-[10px] text-slate-500 dark:text-[#f8eff6]/60 truncate">
                      (เชียร์ {sup.backedPlayerName})
                    </span>
                  )}
                </div>
                <span className="font-mono-num font-bold text-[#f4d0a4] shrink-0">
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
