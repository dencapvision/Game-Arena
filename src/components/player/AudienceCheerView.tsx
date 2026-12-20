import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Crown,
  Flame,
  Gift,
  Shield,
  Sparkles,
  Trophy,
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

type FinalsSnapshotExt = RoomPublicSnapshot & {
  poseExecutiveOptionId?: string | null;
  poseAwardedPlayerIds?: string[];
  championDrawWinnerId?: string | null;
};

const CUTOFF_LABEL: Record<StageCutoff, string> = {
  ALL: 'ทุกคนบนเวที',
  TOP_10: 'รอบแรก Top 10 บนเวที',
  TOP_5: 'รอบตัดสิน Top 5 บนเวที',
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
  const [sendNotice, setSendNotice] = useState<{
    text: string;
    tone: 'warn' | 'success';
  } | null>(null);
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

  const giftRecipients = useMemo(
    () =>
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
          })),
    [snapshot.stageContenders, snapshot.topPlayers]
  );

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
  const backedWasEliminated =
    Boolean(playerState.backedPlayerId) &&
    snapshot.stageContenders.length > 0 &&
    !backedContender;

  const activeGiftTarget =
    giftRecipients.find((r) => r.id === giftTargetId) ?? giftRecipients[0] ?? null;

  const activePoll = snapshot.audienceVote;
  const hasVotedCurrentPoll =
    Boolean(activePoll) && playerState.votedPollId === activePoll?.id;
  const totalVotes = activePoll
    ? activePoll.options.reduce((sum, opt) => sum + opt.count, 0)
    : 0;

  const showSendNotice = (text: string, tone: 'warn' | 'success' = 'warn') => {
    setSendNotice({ text, tone });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setSendNotice(null);
      noticeTimerRef.current = null;
    }, 2200);
  };

  const handleBackContender = (contenderId: string, nickname: string) => {
    const sent = onBackPlayer(contenderId) !== false;
    if (!sent) {
      showSendNotice('กำลังเชื่อมต่อสัญญาณ... กรุณาลองเลือกโหวตใหม่อีกครั้ง', 'warn');
      return;
    }
    setGiftTargetId(contenderId);
    showSendNotice(`บันทึกโหวตเชียร์ ${nickname} แล้ว!`, 'success');
  };

  const handleCheerClick = (emoji: string) => {
    const cheerTarget = backedContender?.id ?? activeGiftTarget?.id ?? undefined;
    const sent = onSendCheer(emoji, cheerTarget) !== false;
    if (!sent) {
      showSendNotice('กำลังเชื่อมต่อสัญญาณ... กรุณาลองกดใหม่อีกครั้ง', 'warn');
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
      showSendNotice('กำลังเชื่อมต่อสัญญาณ... กรุณาลองส่งของขวัญใหม่อีกครั้ง', 'warn');
      return;
    }
    setLastGiftType(giftType);
    if (giftTimerRef.current) window.clearTimeout(giftTimerRef.current);
    giftTimerRef.current = window.setTimeout(() => {
      setLastGiftType(null);
      giftTimerRef.current = null;
    }, 380);
  };

  const handleVoteClick = (pollId: string, optionId: string) => {
    const sent = onCastVote(pollId, optionId) !== false;
    if (!sent) {
      showSendNotice('กำลังเชื่อมต่อสัญญาณ... กรุณาลองโหวตใหม่อีกครั้ง', 'warn');
    }
  };

  const extSnapshot = snapshot as FinalsSnapshotExt;
  const isChampionDraw = (snapshot.phase as string) === 'CHAMPION_DRAW';
  const isPoseGame = snapshot.phase === 'POSE_GAME';
  const isHighStakesAudiencePhase =
    snapshot.phase === 'LUCKY_DRAW' || isPoseGame || isChampionDraw;

  const championWinner = useMemo(() => {
    const winnerId = extSnapshot.championDrawWinnerId;
    if (winnerId) {
      const fromTop10 = snapshot.top10Winners.find((w) => w.id === winnerId);
      if (fromTop10) return fromTop10;
      const fromContenders = snapshot.stageContenders.find((c) => c.id === winnerId);
      if (fromContenders) return fromContenders;
      const fromTopPlayers = snapshot.topPlayers.find((p) => p.id === winnerId);
      if (fromTopPlayers) return fromTopPlayers;
    }
    return snapshot.top10Winners[0] ?? snapshot.stageContenders[0] ?? snapshot.topPlayers[0] ?? null;
  }, [
    extSnapshot.championDrawWinnerId,
    snapshot.top10Winners,
    snapshot.stageContenders,
    snapshot.topPlayers,
  ]);

  const championPodium = useMemo(() => {
    if (snapshot.top10Winners.length > 0) return snapshot.top10Winners.slice(0, 3);
    if (snapshot.stageContenders.length > 0) return snapshot.stageContenders.slice(0, 3);
    return snapshot.topPlayers.slice(0, 3);
  }, [snapshot.top10Winners, snapshot.stageContenders, snapshot.topPlayers]);

  const backedChampionWon =
    Boolean(championWinner) &&
    Boolean(playerState.backedPlayerId) &&
    playerState.backedPlayerId === championWinner?.id;

  const phaseBadgeText = isChampionDraw
    ? '06 ลุ้นผู้ชนะเลิศ · โหมดกองเชียร์'
    : isPoseGame
    ? '05B เกมตัดสิน (Strike a Pose) · โหมดกองเชียร์'
    : `โหมดกองเชียร์ด้านล่างเวที · ${CUTOFF_LABEL[snapshot.stageCutoff]}`;

  return (
    <div className="space-y-4 pb-6">
      {/* Audience Status Banner (Plum Luxury + GeniMascot) */}
      <HeroBannerCard
        badge={phaseBadgeText}
        title="ส่งของขวัญ · ทายแชมป์ · ชิง 2 รางวัลพิเศษ!"
        subtitle="ลุ้นรางวัลทายแชมป์แม่นยำ และรางวัลสายเปย์ยอดเยี่ยม (MVP) บนจอใหญ่"
        rightSlot={
          <div className="flex sm:flex-col gap-2">
            <div className="flex-1 rounded-xl bg-[#110711]/80 border border-[rgba(244,208,164,0.14)] px-3 py-1.5 text-right">
              <div className="text-[10px] font-semibold text-[#f4d0a4]/75">
                คะแนนทายแชมป์
              </div>
              <div className="font-mono-num text-sm font-extrabold text-[#f4d0a4]">
                {playerState.supporterScore.toLocaleString()}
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
        <div
          className={`rounded-xl border px-3 py-2 text-center text-xs font-bold ${
            sendNotice.tone === 'success'
              ? 'border-[#06D6A0]/50 bg-[#06D6A0]/15 text-[#06D6A0]'
              : 'border-[#FFB703]/50 bg-[#FFB703]/15 text-[#FFB703]'
          }`}
        >
          {sendNotice.text}
        </div>
      )}

      {/* Round Reveal Feedback for Audience Backers & Newly Eliminated Players */}
      {snapshot.subState === 'REVEAL' && playerState.lastRoundNote && (
        <section
          className={`rounded-2xl border-2 p-4 space-y-1.5 text-center ${
            playerState.lastRoundCorrect
              ? 'border-[#06D6A0]/60 bg-[#06D6A0]/15'
              : 'border-[#f4d0a4]/40 bg-[#5c244c]/45'
          }`}
        >
          <div
            className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${
              playerState.lastRoundCorrect ? 'text-[#06D6A0]' : 'text-[#f4d0a4]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {playerState.lastRoundCorrect
                ? 'โบนัสกองเชียร์ทายถูก!'
                : 'ผลการแข่งขันรอบล่าสุด'}
            </span>
          </div>
          {(playerState.lastRoundDelta ?? 0) > 0 && (
            <div className="font-mono-num text-2xl font-extrabold text-[#06D6A0]">
              +{(playerState.lastRoundDelta ?? 0).toLocaleString()} แต้ม
            </div>
          )}
          <p className="text-sm font-bold text-slate-900 dark:text-[#f8eff6]">
            {playerState.lastRoundNote}
          </p>
          {!playerState.lastRoundCorrect && (
            <p className="text-xs text-slate-600 dark:text-[#f4d0a4]/80">
              คุณเข้าสู่โหมดกองเชียร์แล้ว — เลือก Vote 1 ผู้เล่นที่เหลือ และกดเปย์ลุ้นรางวัลต่อได้เลย!
            </p>
          )}
        </section>
      )}

      {/* Dedicated 06 Champion Suspense / Reveal Card for Audience */}
      {isChampionDraw && (
        <section className="hero-prism-bg rounded-2xl border-2 border-[#f4d0a4]/65 p-4 sm:p-5 text-center space-y-3 shadow-lg">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f4d0a4]/60 bg-[#2d112b] px-3.5 py-1 text-[11px] font-extrabold text-[#FFE4B5]">
            <Trophy className="h-3.5 w-3.5 text-[#FFB703]" />
            <span>06 CHAMPION DRAW · ช่วงลุ้นผู้ชนะเลิศ</span>
          </div>

          {snapshot.subState === 'REVEAL' ? (
            <>
              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                🏆 ประกาศผลแชมป์เปี้ยนอันดับ 1!
              </h3>
              {championWinner && (
                <div className="rounded-2xl border-2 border-[#FFB703]/70 bg-[#120713]/90 p-4 space-y-1.5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#FFB703]">
                    👑 #1 CHAMPION
                  </div>
                  <div className="font-display text-2xl font-extrabold text-white">
                    {championWinner.avatar} {championWinner.nickname}
                  </div>
                  <div className="font-mono-num text-sm font-bold text-[#06D6A0]">
                    {championWinner.score.toLocaleString()} คะแนน
                  </div>
                </div>
              )}

              {backedChampionWon && (
                <div className="rounded-xl border border-[#06D6A0]/60 bg-[#06D6A0]/15 px-3.5 py-2 text-xs font-extrabold text-[#06D6A0]">
                  🎉 ยินดีด้วย! คนที่คุณเชียร์คว้าแชมป์! (+500 คะแนนทายแชมป์)
                </div>
              )}

              {championPodium.length > 1 && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {championPodium.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className={`rounded-xl border px-2 py-2 text-center ${
                        idx === 0
                          ? 'border-[#FFB703]/65 bg-[#FFB703]/15'
                          : 'border-[rgba(244,208,164,0.2)] bg-[#120713]/75'
                      }`}
                    >
                      <div className="text-[10px] font-extrabold text-[#f4d0a4]">
                        {idx === 0 ? '🥇 #1' : idx === 1 ? '🥈 #2' : '🥉 #3'}
                      </div>
                      <div className="mt-0.5 text-lg leading-none">{entry.avatar}</div>
                      <div className="mt-1 truncate text-[11px] font-bold text-white">
                        {entry.nickname}
                      </div>
                      <div className="font-mono-num text-[10px] font-semibold text-[#f4d0a4]/85">
                        {entry.score.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs text-[#f8eff6]/80">
                กดส่งของขวัญและปรบมือฉลองให้แชมป์ด้านล่างได้เลย!
              </p>
            </>
          ) : snapshot.subState === 'ACTIVE' ? (
            <>
              <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-[#FF4D6D]/25 border border-[#FF4D6D]/60 px-4 py-1.5 text-xs font-extrabold text-[#FFE4B5] animate-pulse">
                <span>🥁 กำลังสุ่มลุ้นแชมป์...</span>
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                จับตาดูจอใหญ่! ใครจะเป็นผู้ชนะเลิศ?!
              </h3>
              <p className="text-xs sm:text-sm text-[#f8eff6]/85">
                กดส่งพลังเชียร์และของขวัญโค้งสุดท้ายให้คนที่คุณลุ้นอยู่ด้านล่างได้เลย!
              </p>
            </>
          ) : (
            <>
              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                🎯 เตรียมลุ้นผู้ชนะเลิศบนจอใหญ่!
              </h3>
              <p className="text-xs sm:text-sm text-[#f8eff6]/85">
                โค้งสุดท้าย! รีบเลือก Vote 1 แชมป์ในใจและกดเปย์ส่งพลัง ก่อนวิทยากรกดลุ้นผู้ชนะเลิศ
              </p>
            </>
          )}
        </section>
      )}

      {isHighStakesAudiencePhase && (
        <div className="rounded-2xl border border-[#f4d0a4]/30 bg-gradient-to-r from-[#5c244c]/60 via-[#281628] to-[#5c244c]/40 p-3.5 space-y-1.5">
          <div className="text-xs font-extrabold text-[#f4d0a4]">
            {isChampionDraw
              ? '🥁 ภารกิจกองเชียร์ · 06 ลุ้นผู้ชนะเลิศ (โค้งสุดท้าย!)'
              : isPoseGame
              ? '🏆 ภารกิจกองเชียร์ · 05B เกมตัดสิน (Strike a Pose ตามผู้บริหาร!)'
              : '🎯 ภารกิจกองเชียร์ 2 ต่อ (05A เกมวัดดวงบนเวที!)'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[#f8eff6]/90">
            <div className="rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#110711]/70 px-3 py-2">
              <strong className="text-[#06D6A0]">1) Vote 1 ผู้เล่นบนเวที:</strong>{' '}
              รับ <span className="font-bold text-[#f4d0a4]">โบนัสคะแนนสะสมทันทีเมื่อคนที่เลือกทำท่าตรงผู้บริหาร/คว้าแชมป์!</span>
            </div>
            <div className="rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#110711]/70 px-3 py-2">
              <strong className="text-[#ff7597]">2) กดเปย์ / ส่งของขวัญ Live TikTok:</strong>{' '}
              สะสม <span className="font-bold text-[#ff7597]">คะแนนสายเปย์ยอดเยี่ยม (MVP)</span>
            </div>
          </div>
        </div>
      )}

      {/* Mode A: Vote 1 Finalist / Predict Winner (Promoted to Top for Instant Discovery) */}
      <section className="rounded-2xl border-2 border-[#f4d0a4]/45 bg-white dark:bg-[#1d101d] p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-[#f4d0a4]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#f8eff6]">
              Vote 1 ผู้เล่นบนเวที (เลือกเชียร์ลุ้นโบนัส)
            </h3>
          </div>
          <span className="shrink-0 rounded-full bg-[#06D6A0]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#06D6A0]">
            {snapshot.phase === 'LUCKY_DRAW'
              ? 'ใบแดงรับ +200 pts'
              : isPoseGame
              ? 'ท่าเหมือนผู้บริหาร +250 pts'
              : isChampionDraw
              ? 'ทายแชมป์ถูกรับ +500 pts'
              : 'เข้ารอบรับ +100 pts'}
          </span>
        </div>

        {/* Selected Finalist Summary or Eliminated-Pick Alert */}
        {backedContender ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#06D6A0]/45 bg-[#06D6A0]/10 px-3 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="h-4 w-4 text-[#06D6A0] shrink-0" />
              <span className="text-xs text-slate-700 dark:text-[#f8eff6]/90 truncate">
                คุณเลือกเชียร์:{' '}
                <strong className="text-slate-950 dark:text-[#f4d0a4]">
                  #{backedContender.rank} {backedContender.avatar} {backedContender.nickname}
                </strong>
              </span>
            </div>
            <span className="shrink-0 font-mono-num text-[11px] font-extrabold text-[#06D6A0]">
              โบนัสสะสม {playerState.supporterScore.toLocaleString()} pts
            </span>
          </div>
        ) : backedWasEliminated ? (
          <div className="flex items-start gap-2 rounded-xl border border-[#FFB703]/50 bg-[#FFB703]/15 px-3 py-2.5 text-xs font-semibold text-[#FFB703]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              ผู้เล่นที่คุณเชียร์รอบก่อนตกรอบแล้ว! กรุณาแตะเลือก Vote 1 ผู้เข้าแข่งขันที่เหลือด้านล่างเพื่อลุ้นโบนัสสะสมต่อ
            </span>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-[#f8eff6]/70">
            แตะเลือกผู้เข้าแข่งขันบนเวที 1 คนที่คุณเชื่อว่าจะตอบถูกหรือคว้าแชมป์ (เปลี่ยนคนได้ก่อนปิดเฉลย)
          </p>
        )}

        {snapshot.stageContenders.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-[#f8eff6]/60">
            รอรายชื่อผู้เข้าแข่งขันบนเวที...
          </p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {snapshot.stageContenders.map((contender) => {
              const isBacked = playerState.backedPlayerId === contender.id;
              return (
                <button
                  key={contender.id}
                  type="button"
                  onClick={() => handleBackContender(contender.id, contender.nickname)}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-all cursor-pointer active:scale-[0.99] ${
                    isBacked
                      ? 'border-[#f4d0a4] bg-[#5c244c]/55 shadow-sm'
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
                        <span>👥 {contender.supporterCount}</span>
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
                    {isBacked ? '✓ กำลังเชียร์' : 'Vote เชียร์'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Live TikTok-style Gift Sending (กดเปย์ส่งพลัง) */}
      <section className="rounded-2xl border border-[#ff7597]/40 bg-white dark:bg-[#1d101d] p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gift className="h-4 w-4 text-[#ff7597]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-[#f8eff6]">
              กดเปย์ / ส่งของขวัญเชียร์สด (Live Gift)
            </h3>
          </div>
          <span className="rounded-full bg-[#ff7597]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#ff7597]">
            ลุ้น MVP สายเปย์
          </span>
        </div>

        {giftRecipients.length > 0 ? (
          <>
            {/* Quick-tap recipient pills for active finalists */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <label
                  htmlFor="gift-target-select"
                  className="font-semibold text-slate-500 dark:text-[#f4d0a4]/75"
                >
                  เลือกผู้รับของขวัญ ({giftRecipients.length} คนบนเวที):
                </label>
                {activeGiftTarget && (
                  <span className="font-bold text-[#ff7597] truncate max-w-[160px]">
                    เปย์ให้ {activeGiftTarget.avatar} {activeGiftTarget.nickname}
                  </span>
                )}
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {giftRecipients.map((r) => {
                  const selected = activeGiftTarget?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setGiftTargetId(r.id)}
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                        selected
                          ? 'border-[#ff7597] bg-[#ff7597]/20 text-slate-950 dark:text-white'
                          : 'border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] text-slate-700 dark:text-[#f8eff6]/80 hover:border-[#ff7597]/50'
                      }`}
                    >
                      <span className="font-mono-num text-[10px] text-[#f4d0a4]">#{r.rank}</span>
                      <span>{r.avatar}</span>
                      <span className="max-w-[84px] truncate">{r.nickname}</span>
                    </button>
                  );
                })}
              </div>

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
                  onClick={() => handleVoteClick(activePoll.id, opt.id)}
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
            <span>ส่งเชียร์รวมให้ผู้เข้าแข่งขันบนเวที (หรือเลือก Vote เชียร์ด้านบน)</span>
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
