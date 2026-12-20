import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Crown,
  Download,
  Flame,
  Gift,
  Link2,
  LogOut,
  MessageCircle,
  Moon,
  RefreshCw,
  Shield,
  Sparkles,
  Sun,
  Trophy,
  Zap,
} from 'lucide-react';
import { useArenaSocket } from '../../hooks/useArenaSocket';
import {
  downloadShareableDiscCard,
  exportDiscCardDataUrl,
} from '../../lib/discCardExport';
import {
  playRevealChime,
  playTapSound,
  triggerHaptic,
} from '../../lib/soundFx';
import {
  GIFT_META,
  PHASE_META,
  type GiftType,
  type PlayerAIInsight,
  type RoomPublicSnapshot,
  type StageCutoff,
  type TeamId,
} from '../../shared/types';

type FinalsSnapshotExt = RoomPublicSnapshot & {
  poseExecutiveOptionId?: string | null;
  poseAwardedPlayerIds?: string[];
  championDrawWinnerId?: string | null;
};
import { ChallengeVisuals } from '../shared/ChallengeVisuals';
import { DiscRadarChart } from '../shared/DiscRadarChart';
import { GeniMascot } from '../shared/GeniBrand';
import { AudienceCheerView } from './AudienceCheerView';

interface PlayerArenaViewProps {
  roomId: string;
  nickname?: string;
  fullName?: string;
  employeeId?: string;
  teamId?: TeamId;
  avatar?: string;
  playerToken?: string;
  isDark: boolean;
  onToggleTheme: () => void;
  onExit: () => void;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'];
const OPTION_ACCENTS = ['#FF4D6D', '#00E5FF', '#FFB703', '#06D6A0'];
const CELEBRATE_GIFT_TYPES: GiftType[] = ['rose', 'coffee', 'diamond', 'crown'];

const FINALIST_STAGE_BANNER: Record<
  Exclude<StageCutoff, 'ALL'>,
  { badge: string; title: string; subtitle: string }
> = {
  TOP_10: {
    badge: '⭐ TOP 10 FINALIST · ผ่านเข้ารอบบนเวที',
    title: '🏆 ยินดีด้วย! คุณคือ 1 ใน 10 ผู้ผ่านเข้ารอบชิง!',
    subtitle: 'เตรียมนิ้วให้พร้อมบนเวที เมื่อวิทยากรเปิดรอบ ปุ่มเลือกการ์ดจะเด้งขึ้นมาทันที',
  },
  TOP_5: {
    badge: '🔥 TOP 5 FINALIST · รอบตัดสินแชมป์',
    title: '🔥 ยินดีด้วย! คุณผ่านเข้าสู่รอบตัดสิน Top 5!',
    subtitle: 'เตรียมทำท่าให้เหมือนผู้บริหารในเกมตัดสิน เพื่อชิงตำแหน่งแชมป์เปี้ยนอันดับ 1!',
  },
  TOP_3: {
    badge: '👑 TOP 3 FINALIST · โค้งสุดท้ายลุ้นแชมป์',
    title: '👑 ยินดีด้วย! คุณคือ Top 3 ผู้ชิงแชมป์!',
    subtitle: 'เตรียมลุ้นประกาศตำแหน่งแชมป์เปี้ยนอันดับ 1 บนจอใหญ่!',
  },
};

const DISC_STANDARD_LABEL: Record<'D' | 'I' | 'S' | 'C', string> = {
  D: '🐂 D — THE BOSS : กระทิง Dominance',
  I: '🦅 I — THE SOCIAL STAR : อินทรีย์ Influence',
  S: '🐭 S — THE TEAM PLAYER : หนู Steadiness',
  C: '🐻 C — THE MASTER MIND : หมี Conscientiousness',
};

const PHASE_RULES_RECAP: Record<string, string[]> = {
  WARMUP: [
    'ตอบคำถามสั้นๆ หรือส่งคำตอบสดขึ้นจอใหญ่เพื่ออุ่นเครื่อง',
    'เก็บคะแนนเริ่มต้นก่อนเข้าสู่รอบคัดเลือก',
  ],
  DISC_TEST: [
    'เลือกคำตอบที่ตรงกับสัญชาตญาณของคุณที่สุด ไม่มีถูกหรือผิด',
    'ระบบจะวิเคราะห์ DISC Playing Style ของคุณทันที',
  ],
  SPEED_BATTLE: [
    'ยิ่งกดตอบไวและถูกต้อง ยิ่งได้โบนัสความเร็วสูง',
    'ตอบถูกต่อเนื่องเพื่อสะสม Streak Combo ไต่อันดับ',
  ],
  CRAZY_CHOICE: [
    'ทายใจคนส่วนใหญ่ในห้องให้ถูก เพื่อรับคะแนนหลัก',
    'เสียงส่วนน้อยสายแรร์ก็มีลุ้นโบนัสพิเศษ!',
  ],
  CHALLENGE_MODE: [
    'ใช้ไหวพริบ ความจำ และการสังเกตภาพ/เสียงให้แม่นยำ',
    'โฟกัสเต็มที่ก่อนเวลาจะหมดลงในแต่ละข้อ',
  ],
  LUCKY_DRAW: [
    '05A เกมส์วัดดวง: เลือกหยิบการ์ด 🔴 ใบแดง หรือ ⚫ ใบดำ ลุ้นผ่านเข้ารอบ Top 5',
    'ผู้โชคดีที่หยิบได้ใบแดงรับโบนัส Top-up 2.5× และทะยานสู่เกมตัดสินทันที!',
  ],
  POSE_GAME: [
    '05B เกมตัดสินแชมป์! ทำท่าให้เหมือนผู้บริหาร (คำเฉลยสดจากผู้บริหารบนเวที)',
    'เลือกท่าบนมือถือและโพสต์ท่านั้นจริงๆ บนเวที วิทยากรจะให้คะแนนผู้ที่ทำท่าตรงกับผู้บริหารทันที!',
  ],
  CHAMPION_DRAW: [
    '06 ช่วงลุ้นผู้ชนะเลิศ! รอวิทยากรกดปุ่มลุ้นประกาศแชมป์เปี้ยนตัวจริงบนจอใหญ่',
    'ลุ้นตำแหน่งแชมป์เปี้ยนอันดับ 1 และโพเดียม Top 3 ของ Game Arena!',
  ],
};

export const PlayerArenaView: React.FC<PlayerArenaViewProps> = ({
  roomId,
  nickname,
  fullName,
  employeeId,
  teamId,
  avatar,
  playerToken,
  isDark,
  onToggleTheme,
  onExit,
}) => {
  const joinParams = useMemo(
    () => ({
      roomId,
      role: 'player' as const,
      nickname,
      fullName,
      employeeId,
      teamId,
      avatar,
      playerToken,
    }),
    [roomId, nickname, fullName, employeeId, teamId, avatar, playerToken]
  );

  const {
    status,
    snapshot,
    playerState,
    discQuestions,
    errorMessage,
    sendAnswer,
    sendDiscAnswer,
    backPlayer,
    sendCheer,
    sendGift,
    castAudienceVote,
  } = useArenaSocket(joinParams);

  // Optimistic UI states for zero-latency mobile tap feedback
  const [optimisticOptionId, setOptimisticOptionId] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const [localDiscIdx, setLocalDiscIdx] = useState(0);
  const [localDiscLocked, setLocalDiscLocked] = useState<Record<string, string>>({});
  const [aiInsight, setAiInsight] = useState<PlayerAIInsight | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [cardUploadLoading, setCardUploadLoading] = useState(false);
  const [sharedCardUrl, setSharedCardUrl] = useState<string | null>(null);
  const [sharedCardCopied, setSharedCardCopied] = useState(false);
  const [cardUploadError, setCardUploadError] = useState<string | null>(null);
  const [hypeTaps, setHypeTaps] = useState(0);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [celebrateGiftTargetId, setCelebrateGiftTargetId] = useState<string>('');
  const [lastCelebrateGift, setLastCelebrateGift] = useState<GiftType | null>(null);

  const questionAppearRef = useRef<number>(Date.now());
  const prevSubStateRef = useRef<string>('');
  const submitNoticeTimerRef = useRef<number | null>(null);
  const celebrateGiftTimerRef = useRef<number | null>(null);

  const currentQuestion = snapshot?.currentQuestion ?? null;

  useEffect(() => {
    return () => {
      if (submitNoticeTimerRef.current) window.clearTimeout(submitNoticeTimerRef.current);
      if (celebrateGiftTimerRef.current) window.clearTimeout(celebrateGiftTimerRef.current);
    };
  }, []);

  const showSubmitNotice = (msg: string) => {
    setSubmitNotice(msg);
    if (submitNoticeTimerRef.current) window.clearTimeout(submitNoticeTimerRef.current);
    submitNoticeTimerRef.current = window.setTimeout(() => {
      setSubmitNotice(null);
      submitNoticeTimerRef.current = null;
    }, 2200);
  };

  // Reset optimistic state when question changes or round restarts to INTRO
  useEffect(() => {
    setOptimisticOptionId(null);
    setTextInput('');
    setSubmitNotice(null);
    questionAppearRef.current = Date.now();
  }, [currentQuestion?.id, snapshot?.phase, snapshot?.questionIndex]);

  useEffect(() => {
    if (snapshot?.subState === 'INTRO') {
      setOptimisticOptionId(null);
      setTextInput('');
    }
  }, [snapshot?.subState]);

  useEffect(() => {
    setHypeTaps(0);
  }, [snapshot?.phase]);

  // Sync DISC progress index with server if reconnecting mid-test
  useEffect(() => {
    if (playerState && playerState.discAnsweredCount > localDiscIdx) {
      setLocalDiscIdx(playerState.discAnsweredCount);
    }
  }, [playerState?.discAnsweredCount, localDiscIdx]);

  // Subtle reveal sound/haptic when round transitions to REVEAL
  useEffect(() => {
    if (snapshot?.subState === 'REVEAL' && prevSubStateRef.current !== 'REVEAL') {
      playRevealChime();
      triggerHaptic([20, 40, 20]);
    }
    prevSubStateRef.current = snapshot?.subState ?? '';
  }, [snapshot?.subState]);

  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion || !snapshot || snapshot.subState !== 'ACTIVE' || snapshot.isPaused) {
      return;
    }
    if (optimisticOptionId || playerState?.hasAnsweredCurrent) return;

    const elapsed = Math.max(250, Date.now() - questionAppearRef.current);
    const sent = sendAnswer(currentQuestion.id, optionId, elapsed, null);
    if (!sent) {
      showSubmitNotice('กำลังเชื่อมต่อสัญญาณ... กรุณากดส่งคำตอบใหม่อีกครั้ง');
      return;
    }
    setOptimisticOptionId(optionId);
    triggerHaptic(24);
    playTapSound();
  };

  const handleSubmitTextAnswer = (value: string) => {
    const trimmed = value.trim().slice(0, 120);
    if (!trimmed || !currentQuestion || !snapshot || snapshot.subState !== 'ACTIVE' || snapshot.isPaused) {
      return;
    }
    if (optimisticOptionId || playerState?.hasAnsweredCurrent) return;

    const elapsed = Math.max(250, Date.now() - questionAppearRef.current);
    const sent = sendAnswer(currentQuestion.id, trimmed, elapsed, null);
    if (!sent) {
      showSubmitNotice('กำลังเชื่อมต่อสัญญาณ... กรุณากดส่งคำตอบใหม่อีกครั้ง');
      return;
    }
    setOptimisticOptionId(trimmed);
    triggerHaptic(24);
    playTapSound();
  };

  const handleSelectDiscOption = (questionId: string, optionId: string) => {
    if (localDiscLocked[questionId]) return;
    const sent = sendDiscAnswer(questionId, optionId);
    if (!sent) {
      showSubmitNotice('กำลังเชื่อมต่อสัญญาณ... กรุณากดเลือกใหม่อีกครั้ง');
      return;
    }
    setLocalDiscLocked((prev) => ({ ...prev, [questionId]: optionId }));
    triggerHaptic(18);
    playTapSound();
    window.setTimeout(() => {
      setLocalDiscIdx((i) => i + 1);
    }, 180);
  };

  const handleRequestAIInsight = async () => {
    if (!playerState) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/player-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId, playerToken: playerState.token }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถวิเคราะห์ข้อมูลได้ในขณะนี้');
      }
      setAiInsight(data.insight as PlayerAIInsight);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ AI');
    } finally {
      setAiLoading(false);
    }
  };

  const handleShareCardToR2 = async () => {
    if (!playerState || !snapshot) return;
    setCardUploadLoading(true);
    setCardUploadError(null);
    setSharedCardCopied(false);
    try {
      const dataUrl = exportDiscCardDataUrl(playerState, snapshot.roomName);
      if (!dataUrl) {
        throw new Error('ไม่สามารถสร้างรูปการ์ดได้');
      }
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl,
          filename: `disc-card-${playerState.nickname.replace(/\s+/g, '-')}.png`,
          folder: 'cards',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'อัปโหลดการ์ดไม่สำเร็จ');
      }
      const fullUrl = `${window.location.origin}${data.url}`;
      setSharedCardUrl(fullUrl);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullUrl).catch(() => {});
        setSharedCardCopied(true);
      }
    } catch (err) {
      setCardUploadError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการแชร์การ์ด');
    } finally {
      setCardUploadLoading(false);
    }
  };

  if (errorMessage) {
    return (
      <div className="player-viewport-lock flex flex-col items-center justify-center bg-slate-50 dark:bg-[#110711] px-6 text-center text-slate-900 dark:text-[#f8eff6]">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-6">
          <h2 className="font-display text-xl font-bold text-[#ff7597]">ไม่สามารถเข้าห้องได้</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-[#f8eff6]/80">{errorMessage}</p>
          <button
            type="button"
            onClick={onExit}
            className="mt-5 w-full min-h-[48px] rounded-xl bg-slate-900 dark:bar-gold-gradient text-sm font-bold text-white dark:text-[#250f22] cursor-pointer"
          >
            กลับหน้าหลัก
          </button>
        </div>
      </div>
    );
  }

  if (!snapshot || !playerState) {
    return (
      <div className="player-viewport-lock flex flex-col items-center justify-center bg-slate-50 dark:bg-[#110711] px-6 text-center text-slate-900 dark:text-[#f8eff6]">
        <RefreshCw className="h-8 w-8 animate-spin text-[#f4d0a4]" />
        <p className="mt-3 font-display text-xl font-extrabold text-slate-900 dark:text-white">กำลังเชื่อมต่อ Game Arena...</p>
        <p className="mt-1.5 font-mono-num text-base font-bold text-slate-700 dark:text-[#FFE4B5]">Room PIN {roomId}</p>
      </div>
    );
  }

  const extSnapshot = snapshot as FinalsSnapshotExt;
  const isChampionDraw = (snapshot.phase as string) === 'CHAMPION_DRAW';
  const phaseMeta = PHASE_META[snapshot.phase] ?? {
    step: '06',
    label: 'Champion Draw',
    thaiLabel: 'ลุ้นผู้ชนะเลิศ! กดลุ้นแชมป์ตัวจริง',
    duration: 'ลุ้นแชมป์',
    accent: '#FF4D6D',
  };
  const answeredId = optimisticOptionId ?? playerState.currentAnswerOptionId;
  const hasAnswered = Boolean(answeredId || playerState.hasAnsweredCurrent);
  const discTotal = discQuestions.length || playerState.discTotalQuestions || 10;
  const discCompleted =
    playerState.discAnsweredCount >= discTotal || localDiscIdx >= discTotal;
  const activeDiscQ = discQuestions[Math.min(localDiscIdx, Math.max(0, discQuestions.length - 1))];

  const championWinner = (() => {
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
  })();

  const championPodium =
    snapshot.top10Winners.length > 0
      ? snapshot.top10Winners.slice(0, 3)
      : snapshot.stageContenders.length > 0
      ? snapshot.stageContenders.slice(0, 3)
      : snapshot.topPlayers.slice(0, 3);

  const isPlayerPoseAwarded = Boolean(
    extSnapshot.poseAwardedPlayerIds?.includes(playerState.id)
  );

  const isAudienceMode =
    !playerState.isOnStage &&
    snapshot.stageCutoff !== 'ALL' &&
    snapshot.phase !== 'LOBBY' &&
    snapshot.phase !== 'DISC_TEST' &&
    snapshot.phase !== 'CELEBRATE_REVEAL';

  const isQualifiedFinalist =
    playerState.isOnStage &&
    snapshot.stageCutoff !== 'ALL' &&
    snapshot.phase !== 'LOBBY' &&
    snapshot.phase !== 'DISC_TEST' &&
    snapshot.phase !== 'CELEBRATE_REVEAL';

  const activeRespondentPool =
    snapshot.stageCutoff !== 'ALL' && snapshot.stageContenders.length > 0
      ? snapshot.stageContenders.length
      : snapshot.playerCount;

  const celebrateGiftRecipients =
    snapshot.top10Winners.length > 0
      ? snapshot.top10Winners.slice(0, 3)
      : snapshot.stageContenders.slice(0, 3);

  const activeCelebrateGiftTarget =
    celebrateGiftRecipients.find((w) => w.id === celebrateGiftTargetId) ??
    celebrateGiftRecipients[0] ??
    null;

  const handleCelebrateGift = (giftType: GiftType) => {
    if (!activeCelebrateGiftTarget) return;
    const sent = sendGift(activeCelebrateGiftTarget.id, giftType);
    if (!sent) {
      showSubmitNotice('กำลังเชื่อมต่อสัญญาณ... กรุณาลองส่งของขวัญใหม่อีกครั้ง');
      return;
    }
    triggerHaptic(18);
    playTapSound();
    setLastCelebrateGift(giftType);
    if (celebrateGiftTimerRef.current) window.clearTimeout(celebrateGiftTimerRef.current);
    celebrateGiftTimerRef.current = window.setTimeout(() => {
      setLastCelebrateGift(null);
      celebrateGiftTimerRef.current = null;
    }, 380);
  };

  return (
    <div className="player-viewport-lock flex flex-col bg-[#F8FAFC] dark:bg-[#110711] text-slate-900 dark:text-[#f8eff6] overflow-hidden">
      {/* Compact Top HUD Bar (<= 56px to respect 15% mobile sticky cap) */}
      <header className="shrink-0 h-14 px-4 flex items-center justify-between gap-3 border-b-2 border-slate-300 dark:border-[#f4d0a4]/40 bg-white dark:bg-[#140914]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg font-bold bg-[#f4d0a4]/25 border border-[#f4d0a4]/60">
            {playerState.avatar}
          </span>
          <div className="min-w-0">
            <div className="truncate font-display text-sm sm:text-base font-extrabold leading-tight text-slate-950 dark:text-white">
              {[playerState.nickname, playerState.fullName].filter(Boolean).join(' ')}
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#F8EFF6] truncate">
              <span className="font-bold text-amber-700 dark:text-[#FFE4B5]">Solo Rank</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-extrabold">#{playerState.rank}</span>
              {isQualifiedFinalist && (
                <span className="rounded-full bg-[#06D6A0]/20 border border-[#06D6A0]/45 px-1.5 py-0.5 text-[10px] font-extrabold text-[#06D6A0]">
                  ⭐ FINALIST
                </span>
              )}
              {isAudienceMode && (
                <span className="rounded-full bg-[#ff7597]/20 border border-[#ff7597]/45 px-1.5 py-0.5 text-[10px] font-extrabold text-[#ff7597]">
                  📣 กองเชียร์
                </span>
              )}
              {(playerState.employeeId || employeeId) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num rounded bg-slate-200 dark:bg-[#5c244c] px-1.5 py-0.5 text-[11px] font-bold text-slate-900 dark:text-[#FFE4B5]">
                    {playerState.employeeId || employeeId}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right pr-1">
            <div className="font-display text-base sm:text-lg font-extrabold tabular-nums leading-none text-slate-950 dark:text-[#FFE4B5]">
              {playerState.score.toLocaleString()}
            </div>
            <div className="text-[11px] font-bold text-slate-700 dark:text-[#F8EFF6]">
              {playerState.streak >= 2 ? `Combo x${playerState.streak}` : 'คะแนน'}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-100 dark:bg-[#1d101d] text-slate-700 dark:text-[#f4d0a4] active:scale-95 transition-transform cursor-pointer"
            aria-label="สลับโหมดมืดหรือสว่าง"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onExit}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-100 dark:bg-[#1d101d] text-slate-700 dark:text-[#f8eff6] active:scale-95 transition-transform cursor-pointer"
            aria-label="ออกจากห้อง"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Auto-Reconnect Banner when connection drops */}
      {status === 'reconnecting' && (
        <div className="shrink-0 bar-gold-gradient px-4 py-1.5 text-center text-xs font-bold text-[#250f22]">
          กำลังเชื่อมต่อห้องเดิมอัตโนมัติ (คะแนนและทีมเดิมยังอยู่ครบ)...
        </div>
      )}

      {/* Main Content Area — Scrollable Stretch Zone + Thumb-Zone Controls */}
      <main className="flex-1 flex flex-col overflow-y-auto px-4 py-4 max-w-xl w-full mx-auto">
        {submitNotice && !isAudienceMode && (
          <div className="mb-3 rounded-xl border border-[#FFB703]/50 bg-[#FFB703]/15 px-3 py-2 text-center text-xs font-bold text-[#FFB703]">
            {submitNotice}
          </div>
        )}

        {isAudienceMode ? (
          <AudienceCheerView
            snapshot={snapshot}
            playerState={playerState}
            onBackPlayer={backPlayer}
            onSendCheer={sendCheer}
            onSendGift={sendGift}
            onCastVote={castAudienceVote}
          />
        ) : (
          <>
        {/* ==================== LOBBY ==================== */}
        {snapshot.phase === 'LOBBY' && (
          <div className="flex-1 flex flex-col gap-5 py-2">
            <section className="hero-prism-bg relative overflow-hidden rounded-3xl p-6 sm:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="shrink-0 self-start rounded-2xl border-2 border-[#f4d0a4]/55 bg-[#120713] p-2 shadow-md">
                  <GeniMascot size={60} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="mb-3 inline-flex flex-wrap items-center gap-2 rounded-full border-2 border-[#f4d0a4]/70 bg-[#2d112b] px-4 py-1.5 text-sm sm:text-base font-bold tracking-wide text-[#FFF3DC]">
                    <span>Room PIN</span>
                    <span className="font-mono-num text-base sm:text-lg font-extrabold text-white">
                      {snapshot.roomId}
                    </span>
                    <span aria-hidden="true" className="text-[#f4d0a4]">·</span>
                    <span>ผู้เล่นในสนาม {snapshot.playerCount} คน</span>
                  </div>
                  <h1 className="font-heading text-3xl sm:text-4xl font-extrabold leading-tight tracking-normal text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
                    พร้อมลงสนามแล้ว!
                  </h1>
                  <p className="mt-2.5 text-base sm:text-lg font-semibold leading-relaxed text-[#F8EFF6]">
                    เงยหน้ามองจอใหญ่รอสัญญาณจากวิทยากร เมื่อเริ่มเกมปุ่มจะเด้งขึ้นมาบนจอมือถือทันที
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border-2 border-[#f4d0a4]/55 bg-[#120713] p-5 sm:p-6">
                <div className="text-sm sm:text-base font-bold uppercase tracking-wider text-[#FFE4B5]">
                  โหมดการแข่งขัน
                </div>
                <div className="mt-1 font-display text-3xl sm:text-4xl font-extrabold tracking-normal text-white">
                  Solo Battle
                </div>
                <div className="mt-2 text-base sm:text-lg font-semibold leading-relaxed text-[#F8EFF6]">
                  รอบแรก Top 10 → เกมตัดสิน Top 5 → ลุ้นผู้ชนะเลิศ
                </div>
              </div>
            </section>

            <div className="rounded-2xl border-2 border-slate-300 dark:border-[#f4d0a4]/55 bg-white dark:bg-[#190c1a] p-6 sm:p-7 space-y-4 shadow-lg">
              <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-[#FFE4B5]">
                กติกา 3 ข้อสำหรับผู้เล่น
              </h2>
              <ul className="space-y-3.5 text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-relaxed">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-[#f4d0a4] dark:text-[#190c1a] font-mono-num text-base font-extrabold">
                    1
                  </span>
                  <span>กดตอบให้ไวและแม่นยำ ยิ่งเร็วยิ่งได้โบนัสความเร็ว</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-[#f4d0a4] dark:text-[#190c1a] font-mono-num text-base font-extrabold">
                    2
                  </span>
                  <span>ทุกการตัดสินใจจะถูกวิเคราะห์เป็น DISC Playing Style ของคุณ</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-[#f4d0a4] dark:text-[#190c1a] font-mono-num text-base font-extrabold">
                    3
                  </span>
                  <span>สลับแอปไปตอบแชทได้ กลับมากดเล่นต่อด้วยคะแนนเดิมทันที</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* ==================== DISC FUN TEST (SELF-PACED 10 CARDS) ==================== */}
        {snapshot.phase === 'DISC_TEST' && (
          <div className="flex-1 flex flex-col justify-between">
            {!discCompleted && activeDiscQ ? (
              <>
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>DISC Fun Test · ค้นหา Playing Style</span>
                    <span className="font-mono-num font-bold">
                      {Math.min(localDiscIdx + 1, discTotal)} / {discTotal}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#281628]">
                    <div
                      className="h-full rounded-full bar-pink-gradient transition-all duration-300"
                      style={{
                        width: `${Math.min(100, ((localDiscIdx + 1) / discTotal) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="mt-4 rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-5">
                    <h2 className="font-display text-xl font-bold leading-snug text-balance">
                      {activeDiscQ.prompt}
                    </h2>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      เลือกข้อที่ตรงกับสัญชาตญาณแรกของคุณมากที่สุด
                    </p>
                  </div>
                </div>

                {/* Thumb-zone 4 big answer cards */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 pb-2">
                  {activeDiscQ.options.map((opt, idx) => {
                    const picked = localDiscLocked[activeDiscQ.id] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectDiscOption(activeDiscQ.id, opt.id)}
                        className={`min-h-[58px] w-full rounded-2xl border px-4 py-3 text-left flex items-center gap-3 transition-transform active:scale-[0.98] cursor-pointer ${
                          picked
                            ? 'border-[#f4d0a4] bg-[#5c244c]/60 text-slate-900 dark:text-[#f8eff6]'
                            : 'border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] hover:border-slate-300 dark:hover:border-[#f4d0a4]/35'
                        }`}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10 text-lg">
                          {opt.emoji ?? OPTION_KEYS[idx]}
                        </span>
                        <span className="text-sm font-medium leading-snug">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              /* Instant DISC Playing Style Reveal on Player Smartphone */
              <div className="flex-1 flex flex-col justify-center">
                <div className="rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-5 text-center">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Playing Style เบื้องต้นจากแบบทดสอบ
                  </div>
                  <div
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                    style={{
                      backgroundColor: `${playerState.profile.color}20`,
                      color: playerState.profile.color,
                      border: `1px solid ${playerState.profile.color}55`,
                    }}
                  >
                    <span>{DISC_STANDARD_LABEL[playerState.profile.primaryStyle]}</span>
                  </div>
                  <h2
                    className="mt-2 font-display text-2xl font-extrabold"
                    style={{ color: playerState.profile.color }}
                  >
                    {playerState.profile.discTitle}
                  </h2>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {playerState.avatar}{' '}
                    {[playerState.nickname, playerState.fullName].filter(Boolean).join(' ')}
                  </p>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {playerState.profile.archetypeName} · {playerState.profile.archetypeThai}
                  </p>
                  <div className="my-2">
                    <DiscRadarChart
                      scores={playerState.profile.selfTestRadar ?? playerState.profile.radar}
                      accentColor={playerState.profile.color}
                      size={215}
                      lightSurface={!isDark}
                    />
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    “{playerState.profile.tagline}”
                  </p>
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    ต่อไประบบจะจับสัญญาณสัญชาตญาณจริงของคุณในเกม 1–4 เพื่อเทียบกับผล Self-Test!
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== 06 CHAMPION DRAW (SUSPENSE & WINNER REVEAL) ==================== */}
        {isChampionDraw && (
          <div className="flex-1 flex flex-col justify-center gap-4 py-2">
            {snapshot.subState === 'REVEAL' ? (
              <section className="hero-prism-bg rounded-3xl border-2 border-[#FFB703]/70 p-5 sm:p-6 text-center space-y-4 shadow-xl">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FFB703]/65 bg-[#2d112b] px-4 py-1 text-xs font-extrabold text-[#FFE4B5]">
                  <Trophy className="h-3.5 w-3.5 text-[#FFB703]" />
                  <span>06 CHAMPION DRAW · ประกาศผลผู้ชนะเลิศ!</span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                  {championWinner?.id === playerState.id || playerState.rank === 1
                    ? '👑 ยินดีด้วย! คุณคือแชมป์เปี้ยนอันดับ 1!'
                    : playerState.rank <= 3
                    ? `🏆 สุดยอด! คุณคว้ารางวัลอันดับ #${playerState.rank} บนโพเดียม Top 3!`
                    : `🎉 เยี่ยมมาก! คุณคือ Finalist อันดับ #${playerState.rank}!`}
                </h2>

                {championWinner && (
                  <div className="rounded-2xl border-2 border-[#FFB703]/75 bg-[#120713]/90 p-5 space-y-1.5">
                    <div className="text-xs font-extrabold uppercase tracking-widest text-[#FFB703]">
                      👑 #1 GRAND CHAMPION
                    </div>
                    <div className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                      {championWinner.avatar} {championWinner.nickname}
                    </div>
                    <div className="font-mono-num text-base font-extrabold text-[#06D6A0]">
                      {championWinner.score.toLocaleString()} คะแนน
                    </div>
                  </div>
                )}

                {championPodium.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {championPodium.map((entry, idx) => {
                      const isMe = entry.id === playerState.id;
                      return (
                        <div
                          key={entry.id}
                          className={`rounded-2xl border p-3 text-center ${
                            idx === 0
                              ? 'border-[#FFB703]/70 bg-[#FFB703]/15'
                              : isMe
                              ? 'border-[#06D6A0]/70 bg-[#06D6A0]/15'
                              : 'border-[rgba(244,208,164,0.2)] bg-[#120713]/80'
                          }`}
                        >
                          <div className="text-xs font-extrabold text-[#f4d0a4]">
                            {idx === 0 ? '🥇 #1' : idx === 1 ? '🥈 #2' : '🥉 #3'}
                          </div>
                          <div className="mt-1 text-2xl leading-none">{entry.avatar}</div>
                          <div className="mt-1.5 truncate text-xs font-extrabold text-white">
                            {entry.nickname}
                          </div>
                          <div className="font-mono-num text-[11px] font-bold text-[#f4d0a4]/90">
                            {entry.score.toLocaleString()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="rounded-xl border border-[#f4d0a4]/30 bg-[#120713]/75 px-4 py-3 text-xs sm:text-sm font-semibold text-[#f8eff6]/85">
                  รอวิทยากรเปิดช่วง <strong className="text-[#f4d0a4]">07 Celebrate &amp; DISC Reveal</strong> เพื่อรับการ์ดสรุป DISC เฉพาะตัวของคุณ!
                </div>
              </section>
            ) : snapshot.subState === 'ACTIVE' ? (
              <section className="hero-prism-bg rounded-3xl border-2 border-[#FF4D6D]/70 p-6 text-center space-y-5 shadow-xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#FF4D6D]/70 bg-[#FF4D6D]/25 px-4 py-1.5 text-xs font-extrabold text-[#FFE4B5] animate-pulse">
                  <Sparkles className="h-3.5 w-3.5 text-[#FFB703]" />
                  <span>06 CHAMPION DRAW · LIVE SUSPENSE</span>
                </div>

                <div className="space-y-2">
                  <div className="text-5xl animate-bounce" aria-hidden="true">
                    🥁
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                    🥁 กำลังสุ่มลุ้นแชมป์...
                  </h2>
                  <p className="text-sm sm:text-base font-semibold text-[#f8eff6]/85">
                    จับตาดูจอใหญ่! ใครใน Top 5 จะคว้าตำแหน่งแชมป์เปี้ยนอันดับ 1?!
                  </p>
                </div>

                {snapshot.stageContenders.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    {snapshot.stageContenders.map((c) => (
                      <span
                        key={c.id}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold animate-pulse ${
                          c.id === playerState.id
                            ? 'border-[#06D6A0] bg-[#06D6A0]/20 text-[#06D6A0]'
                            : 'border-[#f4d0a4]/40 bg-[#120713]/80 text-[#FFE4B5]'
                        }`}
                      >
                        <span>{c.avatar}</span>
                        <span>{c.nickname}</span>
                      </span>
                    ))}
                  </div>
                )}

                <div className="rounded-xl border border-[#f4d0a4]/25 bg-[#120713]/75 px-4 py-2.5 text-xs font-bold text-[#f4d0a4]">
                  ⭐ คุณคือ 1 ในผู้เข้าชิงบนเวที — เตรียมรับเสียงเชียร์จากทั้งห้อง!
                </div>
              </section>
            ) : (
              <section className="hero-prism-bg rounded-3xl border-2 border-[#f4d0a4]/60 p-6 text-center space-y-4 shadow-xl">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f4d0a4]/60 bg-[#2d112b] px-4 py-1 text-xs font-extrabold text-[#FFE4B5]">
                  <Crown className="h-3.5 w-3.5 text-[#FFB703]" />
                  <span>06 CHAMPION DRAW · ช่วงลุ้นผู้ชนะเลิศ</span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                  🎯 เตรียมลุ้นผู้ชนะเลิศบนจอใหญ่!
                </h2>

                <p className="text-sm sm:text-base font-semibold text-[#f8eff6]/85">
                  ผู้เข้าชิง Top 5 พร้อมแล้วบนเวที รอวิทยากรกดปุ่มลุ้นแชมป์ตัวจริง!
                </p>

                {snapshot.stageContenders.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {snapshot.stageContenders.map((c) => (
                      <span
                        key={c.id}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${
                          c.id === playerState.id
                            ? 'border-[#06D6A0] bg-[#06D6A0]/20 text-[#06D6A0]'
                            : 'border-[#f4d0a4]/35 bg-[#120713]/80 text-[#f8eff6]'
                        }`}
                      >
                        <span>{c.avatar}</span>
                        <span>{c.nickname}</span>
                      </span>
                    ))}
                  </div>
                )}

                <div className="rounded-2xl bg-[#1d101d]/85 border border-[rgba(244,208,164,0.14)] p-4 space-y-2.5">
                  <div className="font-display text-sm sm:text-base font-extrabold text-[#f8eff6]">
                    🔥 ส่งเสียงเชียร์และเตรียมลุ้นแชมป์ไปพร้อมกัน!
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHypeTaps((c) => c + 1);
                      triggerHaptic(18);
                      playTapSound();
                    }}
                    className="min-h-[48px] w-full rounded-xl bar-gold-gradient px-5 py-2.5 font-display text-base font-extrabold text-[#250f22] flex items-center justify-center gap-2 shadow-md active:scale-95 transition-transform cursor-pointer"
                  >
                    <span>กดส่งพลังลุ้นแชมป์ ⚡</span>
                    {hypeTaps > 0 && (
                      <span className="rounded-full bg-[#250f22]/20 px-2.5 py-0.5 font-mono-num text-sm font-black">
                        {hypeTaps}
                      </span>
                    )}
                  </button>
                </div>
              </section>
            )}
          </div>
        )}

        {/* ==================== GAMEPLAY PHASES (WARMUP / SPEED / CRAZY / CHALLENGE / LUCKY / POSE) ==================== */}
        {snapshot.phase !== 'LOBBY' &&
          snapshot.phase !== 'DISC_TEST' &&
          snapshot.phase !== 'CELEBRATE_REVEAL' &&
          !isChampionDraw && (
            <div className="flex-1 flex flex-col justify-between">
              {/* Live Instinct Pulse mini-badge (non-intrusive telemetry signal) */}
              <div className="mb-2 flex items-center justify-center">
                <div
                  className="inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold backdrop-blur-sm"
                  style={{
                    backgroundColor: `${playerState.profile.color}14`,
                    borderColor: `${playerState.profile.color}44`,
                    color: isDark ? '#F8FAFC' : '#0F172A',
                  }}
                >
                  <Zap className="h-3.5 w-3.5 shrink-0" style={{ color: playerState.profile.color }} />
                  <span className="truncate">
                    {playerState.profile.instinctPulseText ||
                      `สไตล์ ${DISC_STANDARD_LABEL[playerState.profile.primaryStyle]} กำลังเด่น`}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">·</span>
                  <span className="font-mono-num shrink-0" style={{ color: playerState.profile.color }}>
                    {playerState.telemetry.avgReactionMs > 0
                      ? `${(playerState.telemetry.avgReactionMs / 1000).toFixed(1)}s avg`
                      : `${playerState.profile.focusAxis}`}
                  </span>
                </div>
              </div>

              {/* Phase INTRO: Welcome + Rules Recap + Hype */}
              {snapshot.subState === 'INTRO' && (
                <div className="flex-1 flex flex-col justify-center gap-4 py-2">
                  {/* Prominent Finalist Qualification Banner for Top 10 / Top 5 / Top 3 */}
                  {isQualifiedFinalist && snapshot.stageCutoff !== 'ALL' && (
                    <div className="rounded-2xl border-2 border-[#06D6A0]/70 bg-gradient-to-r from-[#06D6A0]/20 via-[#1d101d] to-[#f4d0a4]/20 p-4 text-center space-y-1.5 shadow-lg">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-[#06D6A0]/20 border border-[#06D6A0]/50 px-3 py-0.5 text-[11px] font-extrabold text-[#06D6A0]">
                        <Crown className="h-3.5 w-3.5" />
                        <span>{FINALIST_STAGE_BANNER[snapshot.stageCutoff].badge}</span>
                      </div>
                      <h3 className="font-display text-lg sm:text-xl font-extrabold text-white">
                        {FINALIST_STAGE_BANNER[snapshot.stageCutoff].title}
                      </h3>
                      <p className="text-xs sm:text-sm font-medium text-[#f8eff6]/85">
                        {FINALIST_STAGE_BANNER[snapshot.stageCutoff].subtitle}
                      </p>
                    </div>
                  )}

                  <div className="hero-prism-bg w-full rounded-3xl p-5 sm:p-6 space-y-4">
                    {/* 1. Welcome Header */}
                    <div className="flex items-center justify-between gap-3 pb-3 border-b border-[rgba(244,208,164,0.14)]">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="shrink-0 rounded-2xl border border-[#f4d0a4]/20 bg-[#110711]/60 p-1">
                          <GeniMascot size={40} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#f4d0a4]">
                            {phaseMeta.label} · {phaseMeta.duration}
                          </div>
                          <h2 className="font-display text-lg sm:text-xl font-extrabold text-rose-gold truncate">
                            ยินดีต้อนรับสู่ด่านนี้, {[playerState.nickname, playerState.fullName].filter(Boolean).join(' ')}!
                          </h2>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono-num text-sm font-extrabold text-[#f4d0a4]">
                          {playerState.avatar} #{playerState.rank}
                        </div>
                        <div className="font-mono-num text-[11px] font-semibold text-[#f8eff6]/70">
                          {playerState.score.toLocaleString()} pts
                        </div>
                      </div>
                    </div>

                    {/* 2. Phase-Specific Rules Recap */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="font-display text-xl font-extrabold"
                          style={{ color: phaseMeta.accent }}
                        >
                          {phaseMeta.thaiLabel}
                        </span>
                        <span className="rounded-full border border-[#f4d0a4]/25 bg-[#5c244c]/60 px-3 py-1 text-[11px] font-bold text-[#f4d0a4]">
                          Solo: Top 10 → Top 5 → ลุ้นแชมป์
                        </span>
                      </div>

                      <ul className="space-y-2.5 rounded-xl border-2 border-[#f4d0a4]/45 bg-[#120713] p-4 sm:p-5 text-base sm:text-lg font-semibold text-white leading-relaxed">
                        {(PHASE_RULES_RECAP[snapshot.phase] ?? [
                          'อ่านคำถามบนจอใหญ่และเลือกคำตอบบนมือถือให้ไวที่สุด',
                          'สะสมคะแนนเพื่อไต่อันดับขึ้นเวที',
                        ]).map((rule, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="font-mono-num font-extrabold text-[#FFE4B5] shrink-0">
                              {idx + 1}.
                            </span>
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {snapshot.isFrozen && (
                      <div className="rounded-xl bg-[#f4d0a4]/15 border border-[#f4d0a4]/30 px-4 py-2.5 text-xs font-bold text-[#f4d0a4]">
                        SCORE FREEZE — คะแนนถูกล็อกชั่วคราวเพื่อลุ้นผลรอบตัดสิน!
                      </div>
                    )}

                    {/* 3. Hype / Readiness CTA */}
                    <div className="rounded-2xl bg-[#1d101d]/85 border border-[rgba(244,208,164,0.14)] p-4 text-center space-y-3">
                      <div className="font-display text-base sm:text-lg font-extrabold text-[#f8eff6]">
                        🔥 เตรียมนิ้วให้พร้อม! 3... 2... 1... ลุย!
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setHypeTaps((c) => c + 1);
                          triggerHaptic(18);
                          playTapSound();
                        }}
                        className="min-h-[50px] w-full rounded-xl bar-gold-gradient px-5 py-3 font-display text-base font-extrabold text-[#250f22] flex items-center justify-center gap-2 shadow-md active:scale-95 transition-transform cursor-pointer"
                      >
                        <span>กดส่งพลังพร้อมลุย ⚡</span>
                        {hypeTaps > 0 && (
                          <span className="rounded-full bg-[#250f22]/20 px-2.5 py-0.5 font-mono-num text-sm font-black">
                            {hypeTaps}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Phase LEADERBOARD intermission */}
              {snapshot.subState === 'LEADERBOARD' && (
                <div className="flex-1 flex flex-col items-center justify-center text-center">
                  <div className="w-full rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-6">
                    <div
                      className="text-xs font-semibold"
                      style={{ color: phaseMeta.accent }}
                    >
                      {phaseMeta.label} · {phaseMeta.duration}
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-extrabold text-balance">
                      เช็กอันดับบนจอใหญ่!
                    </h2>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                      {`ตอนนี้อยู่อันดับ #${playerState.rank} (${playerState.score.toLocaleString()} คะแนน) เตรียมตัวสำหรับข้อถัดไป`}
                    </p>
                    {snapshot.isFrozen && (
                      <div className="mt-4 rounded-xl bg-[#00E5FF]/15 px-4 py-2.5 text-xs font-bold text-[#00E5FF]">
                        SCORE FREEZE — คะแนนถูกล็อกชั่วคราวเพื่อลุ้นผลรอบตัดสิน!
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Memory Preview Phase */}
              {snapshot.subState === 'MEMORY_PREVIEW' && currentQuestion && (
                <div className="flex-1 flex flex-col items-center justify-center gap-4">
                  <div className="text-center">
                    <div className="font-mono-num text-3xl font-extrabold text-[#FFB703]">
                      {snapshot.timerRemainingSec}s
                    </div>
                    <h2 className="mt-1 font-display text-lg font-bold">
                      จำภาพในตารางให้แม่นก่อนภาพหายไป!
                    </h2>
                  </div>
                  <ChallengeVisuals question={currentQuestion} subState="MEMORY_PREVIEW" compact />
                </div>
              )}

              {/* Countdown / Locked intermission states (never blank) */}
              {(snapshot.subState === 'COUNTDOWN' || snapshot.subState === 'LOCKED') && (
                <div className="flex-1 flex flex-col items-center justify-center text-center">
                  <div className="w-full rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-6 space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#f4d0a4]">
                      {phaseMeta.label}
                    </div>
                    <h2 className="font-display text-2xl font-extrabold">
                      {snapshot.subState === 'LOCKED'
                        ? '🔒 ล็อกคำตอบแล้ว!'
                        : '⏳ เตรียมพร้อมเริ่มรอบ...'}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {snapshot.subState === 'LOCKED'
                        ? 'เงยหน้ามองจอใหญ่ ลุ้นเฉลยและคะแนนพร้อมกัน!'
                        : 'จับตาดูจอใหญ่ ปุ่มคำตอบจะปรากฏขึ้นในอีกสักครู่'}
                    </p>
                  </div>
                </div>
              )}

              {/* Active Question + Thumb-Zone Controls */}
              {snapshot.subState === 'ACTIVE' && !currentQuestion && (
                <div className="flex-1 flex flex-col items-center justify-center text-center">
                  <div className="w-full rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-6">
                    <RefreshCw className="mx-auto h-7 w-7 animate-spin text-[#f4d0a4]" />
                    <p className="mt-3 font-display text-base font-bold">
                      กำลังเตรียมคำถามรอบถัดไป...
                    </p>
                  </div>
                </div>
              )}

              {snapshot.subState === 'ACTIVE' && currentQuestion && (
                <>
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="truncate">
                        {currentQuestion.category} · ข้อ {snapshot.questionIndex + 1}/
                        {snapshot.totalPhaseQuestions}
                      </span>
                      <span
                        className={`font-mono-num text-sm font-bold ${
                          snapshot.timerTotalSec > 0 && snapshot.timerRemainingSec <= 5
                            ? 'text-[#FF4D6D]'
                            : snapshot.timerTotalSec === 0
                            ? 'text-[#00E5FF]'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {snapshot.isPaused
                          ? 'PAUSED'
                          : snapshot.timerTotalSec === 0
                          ? '∞ ไม่จำกัดเวลา'
                          : `${snapshot.timerRemainingSec}s`}
                      </span>
                    </div>

                    {/* Timer bar */}
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#281628]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${
                            snapshot.timerTotalSec > 0
                              ? (snapshot.timerRemainingSec / snapshot.timerTotalSec) * 100
                              : 100
                          }%`,
                          backgroundColor:
                            snapshot.timerTotalSec > 0 && snapshot.timerRemainingSec <= 5
                              ? '#FF4D6D'
                              : phaseMeta.accent,
                        }}
                      />
                    </div>

                    <div className="mt-3 rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-4">
                      {snapshot.isSuddenDeath && (
                        <div className="mb-1 text-xs font-bold text-[#FF4D6D]">
                          SUDDEN DEATH · คะแนน x1.5
                        </div>
                      )}
                      <h2 className="font-display text-lg sm:text-xl font-bold leading-snug text-balance">
                        {currentQuestion.prompt}
                      </h2>
                      {currentQuestion.subtitle && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {currentQuestion.subtitle}
                        </p>
                      )}
                    </div>

                    {/* Visual clues on phone (Challenge Mode + Crazy Choice image/video questions) */}
                    {(snapshot.phase === 'CHALLENGE_MODE' ||
                      Boolean(currentQuestion.visualSceneId) ||
                      Boolean(currentQuestion.imageUrl) ||
                      Boolean(currentQuestion.videoUrl)) && (
                      <div className="mt-3">
                        <ChallengeVisuals question={currentQuestion} subState="ACTIVE" compact />
                      </div>
                    )}
                  </div>

                  {/* Bottom Natural Thumb Zone: Big Tap Cards */}
                  <div className="mt-4 space-y-2.5 pb-1">
                    {/* Optimistic confirmation or Active controls (Choice vs Word Cloud / Text) */}
                    {hasAnswered ? (
                      <div className="rounded-2xl border border-[#06D6A0]/40 bg-[#06D6A0]/10 p-5 text-center space-y-2">
                        <CheckCircle2 className="mx-auto h-9 w-9 text-[#06D6A0]" />
                        <div className="font-display text-xl font-bold text-[#06D6A0]">
                          ส่งคำตอบแล้ว!
                        </div>
                        {snapshot.phase === 'POSE_GAME' && isPlayerPoseAwarded && (
                          <div className="inline-flex items-center gap-1 rounded-full bg-[#06D6A0]/20 border border-[#06D6A0]/55 px-3 py-1 text-xs font-extrabold text-[#06D6A0]">
                            <Crown className="h-3.5 w-3.5" />
                            <span>วิทยากรมอบคะแนนทำท่าเหมือนผู้บริหารให้คุณแล้ว!</span>
                          </div>
                        )}
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {snapshot.phase === 'POSE_GAME'
                            ? 'โพสต์ท่าจริงบนเวทีให้เหมือนผู้บริหาร แล้วลุ้นเฉลยสดพร้อมกัน!'
                            : `ลุ้นเฉลยและคะแนนสดบนจอใหญ่พร้อมกัน (ตอบแล้ว ${snapshot.questionStats.totalResponses}/${activeRespondentPool} คน)`}
                        </p>
                      </div>
                    ) : currentQuestion.inputMode === 'word_cloud' ||
                      currentQuestion.inputMode === 'text' ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSubmitTextAnswer(textInput);
                        }}
                        className="space-y-3 rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-4"
                      >
                        {currentQuestion.inputMode === 'word_cloud' &&
                          currentQuestion.options.length > 0 && (
                            <div>
                              <div className="mb-2 text-xs font-semibold text-slate-600 dark:text-[#f4d0a4]/80">
                                แตะเลือกคำแนะนำไว หรือพิมพ์คำของคุณเอง (1-3 คำ):
                              </div>
                              <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-0.5">
                                {currentQuestion.options.map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    disabled={snapshot.isPaused}
                                    onClick={() => {
                                      triggerHaptic(12);
                                      setTextInput(opt.label);
                                    }}
                                    className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-left text-xs sm:text-sm font-semibold active:scale-95 transition-transform cursor-pointer ${
                                      textInput.trim() === opt.label
                                        ? 'border-[#f4d0a4] bg-[#5c244c]/70 text-[#f4d0a4]'
                                        : 'border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] text-slate-700 dark:text-[#f8eff6]/85'
                                    }`}
                                  >
                                    {opt.emoji && <span className="shrink-0">{opt.emoji}</span>}
                                    <span className="leading-snug">{opt.label}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                        {/* Quick Emoji Picker Grid (40 mood & feeling emojis; hidden on wu-2 / superpower options) */}
                        {currentQuestion.id !== 'wu-2' &&
                          currentQuestion.options.length === 0 && (
                            <div>
                              <div className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                                แตะเลือกอิโมจิด่วน หรือพิมพ์เพิ่มเติม:
                              </div>
                              <div className="grid grid-cols-5 gap-1.5 max-h-60 overflow-y-auto pr-0.5">
                                {[
                                  '🔥', '🚀', '⚡', '😄', '😎',
                                  '🥳', '🤩', '🥰', '💪', '👏',
                                  '❤️', '🎯', '💡', '🌟', '🏆',
                                  '☕', '😴', '🤯', '😂', '🙌',
                                  '🥺', '😭', '😤', '🫠', '🤔',
                                  '😇', '🤗', '🌈', '🍀', '🔋',
                                  '🪫', '🍕', '🧋', '🎵', '🎉',
                                  '✨', '👑', '🦋', '🐢', '🦊',
                                ].map((emo) => (
                                  <button
                                    key={emo}
                                    type="button"
                                    disabled={snapshot.isPaused}
                                    onClick={() => {
                                      triggerHaptic(12);
                                      setTextInput((prev) => `${prev}${emo}`.slice(0, 120));
                                    }}
                                    className="min-h-[44px] w-full rounded-xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] text-2xl flex items-center justify-center hover:border-[#f4d0a4]/60 active:scale-90 transition-transform cursor-pointer disabled:opacity-45"
                                    aria-label={`เลือกอิโมจิ ${emo}`}
                                  >
                                    {emo}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                        <input
                          type="text"
                          value={textInput}
                          maxLength={120}
                          disabled={snapshot.isPaused}
                          onChange={(e) => setTextInput(e.target.value)}
                          placeholder={
                            currentQuestion.inputMode === 'word_cloud'
                              ? currentQuestion.options.length > 0
                                ? 'พิมพ์คำตอบ 1-3 คำ หรือแตะตัวเลือกด้านบน'
                                : 'เช่น 🔥🚀😎 หรือคำสั้นๆ 1-3 คำ'
                              : 'พิมพ์คำตอบของคุณสั้นๆ...'
                          }
                          className="w-full min-h-[50px] rounded-xl border border-slate-300 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] px-4 text-base text-slate-900 dark:text-[#f8eff6] focus:border-[#f4d0a4] focus:outline-none"
                        />

                        <button
                          type="submit"
                          disabled={snapshot.isPaused || !textInput.trim()}
                          className="min-h-[50px] w-full rounded-xl bar-gold-gradient px-4 py-3 font-display text-base font-extrabold text-[#250f22] active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-45"
                        >
                          ส่งขึ้นจอใหญ่!
                        </button>
                      </form>
                    ) : snapshot.phase === 'LUCKY_DRAW' ? (
                      <div className="space-y-3">
                        <div className="rounded-xl border border-[#f4d0a4]/25 bg-[#5c244c]/40 px-3.5 py-2.5 text-center text-xs font-bold text-[#f4d0a4]">
                          🃏 ไพ่คว่ำหน้าเหมือนกันทั้ง 2 ใบ — เลือกไพ่ปริศนา 1 ใบ (ลุ้นใบแดง Top-up ×2.5!)
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          {currentQuestion.options.slice(0, 2).map((opt, idx) => (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={snapshot.isPaused}
                              onClick={() => handleSelectOption(opt.id)}
                              className="hero-prism-bg min-h-[150px] rounded-2xl border-2 border-[#f4d0a4]/45 hover:border-[#f4d0a4] p-4 flex flex-col items-center justify-center gap-2.5 text-center transition-all active:scale-95 cursor-pointer disabled:opacity-50 shadow-[0_10px_28px_rgba(244,208,164,0.14)]"
                            >
                              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#f4d0a4]/35 bg-[#5c244c]/70 text-3xl leading-none shadow-inner">
                                🃏
                              </span>
                              <span className="font-heading text-base sm:text-lg font-extrabold text-rose-gold leading-snug">
                                การ์ดใบที่ {idx + 1}
                              </span>
                              <span className="rounded-full border border-[#f4d0a4]/30 bg-[#110711]/70 px-2.5 py-0.5 text-[10px] font-bold text-[#f4d0a4]">
                                แตะเพื่อเลือกไพ่ใบนี้
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : snapshot.phase === 'POSE_GAME' ? (
                      <div className="space-y-3">
                        <div className="hero-prism-bg rounded-2xl border border-[#f4d0a4]/45 px-4 py-3 text-center space-y-1">
                          <div className="text-xs sm:text-sm font-extrabold text-rose-gold">
                            🏆 เกมตัดสินแชมป์! ทำท่าให้เหมือนผู้บริหาร
                          </div>
                          <div className="text-[11px] text-[#f8eff6]/80">
                            เลือกท่าบนมือถือแล้วโพสต์ท่าจริงบนเวที คำเฉลยมาจากผู้บริหารสดๆ!
                          </div>
                          {isPlayerPoseAwarded && (
                            <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#06D6A0]/20 border border-[#06D6A0]/55 px-3 py-0.5 text-[11px] font-extrabold text-[#06D6A0]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>วิทยากรมอบคะแนนตอบถูกให้คุณแล้ว!</span>
                            </div>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {currentQuestion.options.map((opt, idx) => (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={snapshot.isPaused}
                              onClick={() => handleSelectOption(opt.id)}
                              className="min-h-[88px] rounded-2xl border border-[rgba(244,208,164,0.22)] bg-[#1d101d] hover:border-[#f4d0a4] hover:bg-[#281628] p-3.5 flex sm:flex-col items-center justify-start sm:justify-center gap-3 sm:gap-2 text-left sm:text-center transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                            >
                              {opt.imageUrl ? (
                                <img
                                  src={opt.imageUrl}
                                  alt={opt.label}
                                  className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-xl border border-[#f4d0a4]/25 bg-[#110711] object-contain p-1"
                                />
                              ) : (
                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bar-gold-gradient font-heading text-lg font-extrabold text-[#250f22]">
                                  {idx + 1}
                                </span>
                              )}
                              <div className="min-w-0">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-[#f4d0a4]/75">
                                  ท่าที่ {idx + 1}
                                </div>
                                <div className="font-heading text-sm sm:text-base font-extrabold text-[#f8eff6] leading-snug">
                                  {opt.label}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5">
                        {currentQuestion.options.map((opt, idx) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={snapshot.isPaused}
                            onClick={() => handleSelectOption(opt.id)}
                            className="min-h-[58px] w-full rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] px-4 py-3 text-left flex items-center gap-3 active:scale-[0.97] transition-transform cursor-pointer disabled:opacity-50"
                          >
                            <span
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-base font-extrabold text-[#090D16]"
                              style={{ backgroundColor: OPTION_ACCENTS[idx % OPTION_ACCENTS.length] }}
                            >
                              {opt.emoji ?? OPTION_KEYS[idx]}
                            </span>
                            {opt.imageUrl && (
                              <img
                                src={opt.imageUrl}
                                alt={opt.label}
                                className="h-12 w-16 shrink-0 rounded-lg bg-white p-1 object-contain"
                              />
                            )}
                            <span className="text-sm sm:text-base font-semibold leading-snug">
                              {opt.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Round Result Feedback */}
              {snapshot.subState === 'REVEAL' && (
                <div className="flex-1 flex flex-col items-center justify-center">
                  <div className="w-full rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-6 text-center">
                    {snapshot.phase === 'LUCKY_DRAW' ? (
                      <>
                        <div
                          className={`mx-auto inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-base font-extrabold ${
                            playerState.lastRoundCorrect
                              ? 'border-[#ff7597]/60 bg-[#ff7597]/15 text-[#ff7597]'
                              : 'border-slate-300 dark:border-white/20 bg-slate-100 dark:bg-[#110711] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span className="text-2xl leading-none">
                            {playerState.lastRoundCorrect ? '🔴' : '⚫'}
                          </span>
                          <span>
                            {playerState.lastRoundCorrect
                              ? 'ใบแดง (ได้โบนัส x2.5 และเข้ารอบต่อไป!)'
                              : 'ใบดำ (0 คะแนน · ตกรอบ)'}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div
                        className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
                          playerState.lastRoundCorrect
                            ? 'bg-[#06D6A0]/15 text-[#06D6A0]'
                            : 'bg-[#FF4D6D]/15 text-[#FF4D6D]'
                        }`}
                      >
                        {playerState.lastRoundCorrect ? (
                          <Zap className="h-8 w-8" />
                        ) : (
                          <Flame className="h-8 w-8" />
                        )}
                      </div>
                    )}

                    <div className="mt-3 font-display text-3xl font-extrabold tabular-nums">
                      {(playerState.lastRoundDelta ?? 0) >= 0 ? '+' : ''}
                      {(playerState.lastRoundDelta ?? 0).toLocaleString()} แต้ม
                    </div>

                    <p className="mt-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {playerState.lastRoundNote ?? 'รอข้อถัดไปจากวิทยากร'}
                    </p>

                    {(() => {
                      const effectiveCorrectId =
                        snapshot.phase === 'POSE_GAME'
                          ? extSnapshot.poseExecutiveOptionId ?? currentQuestion?.correctOptionId
                          : currentQuestion?.correctOptionId;
                      if (!effectiveCorrectId || snapshot.phase === 'LUCKY_DRAW') return null;
                      const correctOpt = currentQuestion?.options.find(
                        (o) => o.id === effectiveCorrectId
                      );
                      if (!correctOpt) return null;
                      return (
                        <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-[#06D6A0]/40 bg-[#06D6A0]/10 px-3.5 py-2 text-xs font-bold text-[#06D6A0]">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>
                            {snapshot.phase === 'POSE_GAME'
                              ? `คำเฉลยจากผู้บริหาร: ${correctOpt.label}`
                              : `เฉลย: ${correctOpt.label}`}
                          </span>
                        </div>
                      );
                    })()}

                    {snapshot.phase === 'POSE_GAME' && playerState.isOnStage && (
                      <div className="mt-3 rounded-xl border border-[#f4d0a4]/50 bg-[#5c244c]/50 px-3.5 py-2 text-xs font-extrabold text-[#f4d0a4]">
                        🥁 เตรียมเข้าสู่ช่วง 06 ลุ้นผู้ชนะเลิศ (Champion Draw) บนจอใหญ่!
                      </div>
                    )}

                    {currentQuestion?.revealImageUrl && (
                      <div className="mt-4 overflow-hidden rounded-xl border border-[#06D6A0]/35 bg-[#110711] p-2">
                        <img
                          src={currentQuestion.revealImageUrl}
                          alt={`${currentQuestion.prompt} - เฉลย`}
                          className="mx-auto max-h-[180px] w-full rounded-lg object-contain"
                        />
                      </div>
                    )}

                    <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-200 dark:border-white/10 pt-4 text-center">
                      <div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">อันดับ</div>
                        <div className="font-display text-lg font-bold tabular-nums">
                          #{playerState.rank}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">คะแนนรวม</div>
                        <div className="font-display text-lg font-bold tabular-nums">
                          {playerState.score.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Streak</div>
                        <div className="font-display text-lg font-bold tabular-nums text-[#FFB703]">
                          x{playerState.streak}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

        {/* ==================== CELEBRATE & HYBRID DISC FINAL CARD ==================== */}
        {snapshot.phase === 'CELEBRATE_REVEAL' && (
          <div className="space-y-4 pb-6">
            {/* Champion & Personal Celebration Banner */}
            <section className="hero-prism-bg rounded-2xl border-2 border-[#f4d0a4]/60 p-5 text-center space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f4d0a4]/60 bg-[#2d112b] px-3.5 py-1 text-xs font-extrabold text-[#FFE4B5]">
                <Trophy className="h-3.5 w-3.5 text-[#FFB703]" />
                <span>07 CELEBRATE &amp; DISC REVEAL</span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                {playerState.rank === 1
                  ? '👑 ยินดีด้วย! คุณคือแชมป์เปี้ยนอันดับ 1!'
                  : playerState.rank <= 3
                  ? `🏆 สุดยอด! คุณคว้ารางวัลอันดับ #${playerState.rank}!`
                  : playerState.rank <= 10
                  ? `🌟 เยี่ยมมาก! คุณติดอันดับ Top 10 (#${playerState.rank})`
                  : '🎉 ขอบคุณที่ร่วมสนุกใน Game Arena!'}
              </h2>

              {snapshot.top10Winners[0] && (
                <div className="rounded-xl border border-[#f4d0a4]/35 bg-[#120713]/85 px-4 py-2.5 inline-flex flex-wrap items-center justify-center gap-2 text-sm">
                  <span className="text-[#f4d0a4] font-bold">👑 แชมป์ประจำสนาม:</span>
                  <span className="font-display font-extrabold text-white">
                    {snapshot.top10Winners[0].avatar} {snapshot.top10Winners[0].nickname}
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[#06D6A0]">
                    {snapshot.top10Winners[0].score.toLocaleString()} pts
                  </span>
                </div>
              )}

              {(playerState.supporterScore > 0 || playerState.giftScoreSent > 0) && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="rounded-xl border border-[#f4d0a4]/25 bg-[#120713]/75 px-3 py-2">
                    <div className="text-[10px] font-semibold text-[#f4d0a4]/80">คะแนนทายแชมป์สะสม</div>
                    <div className="font-mono-num text-sm font-extrabold text-[#f4d0a4]">
                      {playerState.supporterScore.toLocaleString()} pts
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#ff7597]/30 bg-[#120713]/75 px-3 py-2">
                    <div className="text-[10px] font-semibold text-[#ff7597]/85">คะแนนสายเปย์สะสม</div>
                    <div className="font-mono-num text-sm font-extrabold text-[#ff7597]">
                      {playerState.giftScoreSent.toLocaleString()} pts
                    </div>
                  </div>
                </div>
              )}

              {/* Celebratory Gift Bar for Champion / Top 3 */}
              {celebrateGiftRecipients.length > 0 && (
                <div className="pt-2 border-t border-[rgba(244,208,164,0.18)] space-y-2 text-left">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#ff7597]">
                      <Gift className="h-3.5 w-3.5" />
                      <span>กดเปย์ฉลองแชมป์ / Top 3</span>
                    </span>
                    {activeCelebrateGiftTarget && (
                      <span className="font-semibold text-[#f4d0a4] truncate">
                        ให้ {activeCelebrateGiftTarget.avatar} {activeCelebrateGiftTarget.nickname}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {celebrateGiftRecipients.map((w) => {
                      const selected = activeCelebrateGiftTarget?.id === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setCelebrateGiftTargetId(w.id)}
                          className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold cursor-pointer ${
                            selected
                              ? 'border-[#ff7597] bg-[#ff7597]/25 text-white'
                              : 'border-[rgba(244,208,164,0.2)] bg-[#120713]/75 text-[#f8eff6]/80'
                          }`}
                        >
                          <span className="font-mono-num text-[10px] text-[#f4d0a4]">#{w.rank}</span>
                          <span>{w.avatar}</span>
                          <span className="max-w-[84px] truncate">{w.nickname}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {CELEBRATE_GIFT_TYPES.map((gt) => {
                      const meta = GIFT_META[gt];
                      const active = lastCelebrateGift === gt;
                      return (
                        <button
                          key={gt}
                          type="button"
                          onClick={() => handleCelebrateGift(gt)}
                          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 px-1 transition-all active:scale-90 cursor-pointer ${
                            active
                              ? 'scale-105 bg-[#ff7597]/20'
                              : 'border-[rgba(244,208,164,0.2)] bg-[#120713]/80 hover:border-[#ff7597]/60'
                          }`}
                          style={active ? { borderColor: meta.color } : undefined}
                        >
                          <span className="text-xl leading-none">{meta.emoji}</span>
                          <span className="font-mono-num text-[10px] font-extrabold" style={{ color: meta.color }}>
                            +{meta.points}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            <div className="rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-5 text-center">
              {/* 1-Card Individual Characteristics Summary ("การ์ดสรุปคุณลักษณะเฉพาะตัว") */}
              <div className="mb-3 flex items-center justify-between gap-2 text-xs font-bold text-[#d49b6a] dark:text-[#f4d0a4]">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4" />
                  <span>การ์ดสรุปคุณลักษณะเฉพาะตัว</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[#FFB703]">
                  <Trophy className="h-3.5 w-3.5" />
                  อันดับ #{playerState.rank} / {snapshot.playerCount} · {playerState.score.toLocaleString()} pts
                </span>
              </div>

              {/* Identity + Exact Style Title */}
              <div className="rounded-xl bg-slate-50 dark:bg-[#110711] p-4 border border-slate-200 dark:border-[rgba(244,208,164,0.14)]">
                <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <span>
                    {playerState.avatar}{' '}
                    {[playerState.nickname, playerState.fullName].filter(Boolean).join(' ')}
                  </span>
                  {(playerState.employeeId || employeeId) && (
                    <span className="rounded-full bg-[#00E5FF]/15 border border-[#00E5FF]/35 px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-[#00E5FF]">
                      รหัส {playerState.employeeId || employeeId}
                    </span>
                  )}
                </div>
                <div
                  className="mt-2 inline-flex items-center rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-extrabold"
                  style={{
                    backgroundColor: `${playerState.profile.color}20`,
                    color: playerState.profile.color,
                    border: `1.5px solid ${playerState.profile.color}66`,
                  }}
                >
                  {DISC_STANDARD_LABEL[playerState.profile.primaryStyle]}
                </div>
                <div className="mt-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                  {playerState.profile.discThaiTitle || playerState.profile.archetypeThai} · รอง{' '}
                  {playerState.profile.secondaryStyle}
                </div>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  “{playerState.profile.tagline}”
                </p>
              </div>

              {/* Dual-layer Radar + DISC % Breakdown */}
              <div className="my-3">
                <DiscRadarChart
                  scores={playerState.profile.selfTestRadar ?? playerState.profile.radar}
                  comparisonScores={
                    playerState.profile.telemetryRadar ?? playerState.telemetry.telemetryDisc
                  }
                  primaryLabel="Self-Test"
                  comparisonLabel="In-Game Instinct"
                  accentColor={playerState.profile.color}
                  comparisonColor="#00E5FF"
                  size={225}
                  lightSurface={!isDark}
                />
                <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                  {(
                    [
                      { k: 'D', color: '#FF4D6D' },
                      { k: 'I', color: '#FFB703' },
                      { k: 'S', color: '#06D6A0' },
                      { k: 'C', color: '#38BDF8' },
                    ] as const
                  ).map(({ k, color }) => {
                    const pct = (playerState.profile.selfTestRadar ?? playerState.profile.radar)[k] ?? 25;
                    return (
                      <div
                        key={k}
                        className="rounded-xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-50 dark:bg-[#110711] py-2 px-1"
                      >
                        <div className="text-[11px] font-extrabold" style={{ color }}>
                          {k}
                        </div>
                        <div className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-white">
                          {pct}%
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Strengths, Limitations & Core Focus inside the same 1 Card */}
              <div className="mt-4 space-y-3 text-left">
                <div className="rounded-xl bg-slate-50 dark:bg-[#110711] p-4 border border-[#06D6A0]/30">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#06D6A0]">
                    <Shield className="h-4 w-4 shrink-0" />
                    <span>จุดเด่น (Strengths)</span>
                  </div>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-200 list-disc list-inside">
                    {playerState.profile.strengths.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>

                {playerState.profile.limitations?.length > 0 && (
                  <div className="rounded-xl bg-slate-50 dark:bg-[#110711] p-4 border border-[#FFB703]/30">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#FFB703]">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>ข้อจำกัด / จุดควรระวัง</span>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-200 list-disc list-inside">
                      {playerState.profile.limitations.map((lim, idx) => (
                        <li key={idx}>{lim}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 dark:bg-[#110711] p-4 border border-[#f4d0a4]/30 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#00E5FF]">
                    <MessageCircle className="h-4 w-4 shrink-0" />
                    <span>สิ่งที่ให้ความสำคัญ &amp; แนวทางพัฒนา</span>
                  </div>
                  {playerState.profile.communicationGuide?.length > 0 && (
                    <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-200 list-disc list-inside">
                      {playerState.profile.communicationGuide.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                  )}
                  <div className="pt-1.5 border-t border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    <strong className="text-slate-900 dark:text-white">แนวทางพัฒนา &amp; ทำงานร่วมกับทีม: </strong>
                    {playerState.profile.teamTip}
                  </div>
                </div>
              </div>

              {/* Behavioral Telemetry Breakdown */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-200 dark:border-[rgba(244,208,164,0.14)] pt-4 text-left">
                <div className="rounded-xl bg-slate-100 dark:bg-[#110711] p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">ความเร็วตัดสินใจ</div>
                  <div className="mt-0.5 font-mono-num text-base font-extrabold text-[#00E5FF]">
                    {playerState.telemetry.avgReactionMs > 0
                      ? `${(playerState.telemetry.avgReactionMs / 1000).toFixed(2)}s avg`
                      : '—'}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    ไว {playerState.telemetry.fastDecisions} · รอบคอบ {playerState.telemetry.carefulDecisions}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-100 dark:bg-[#110711] p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">ความแม่นยำ</div>
                  <div className="mt-0.5 font-mono-num text-base font-extrabold text-[#06D6A0]">
                    {Math.round(playerState.telemetry.accuracyRate * 100)}%
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    เปลี่ยนคำตอบ {playerState.telemetry.answerSwitches ?? 0} ครั้ง
                  </div>
                </div>

                <div className="rounded-xl bg-slate-100 dark:bg-[#110711] p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">กล้าเสี่ยง vs ป้องกัน</div>
                  <div className="mt-0.5 font-mono-num text-base font-extrabold text-[#FF4D6D]">
                    Risk {Math.round(playerState.telemetry.riskAppetite ?? 0)}%
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    Risk {playerState.telemetry.riskCount ?? 0} · Shield {playerState.telemetry.shieldCount ?? 0} · Steal {playerState.telemetry.stealCount ?? 0}
                  </div>
                </div>

                <div className="rounded-xl bg-slate-100 dark:bg-[#110711] p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">จุดยืนการเลือก</div>
                  <div className="mt-0.5 font-mono-num text-base font-extrabold text-[#FFB703]">
                    {playerState.telemetry.independentChoices} อิสระ
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    ตรงกับเสียงส่วนใหญ่ {playerState.telemetry.majorityMatches} ครั้ง
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="mt-5 grid grid-cols-1 gap-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => downloadShareableDiscCard(playerState, snapshot.roomName)}
                    className="min-h-[48px] w-full rounded-xl bar-gold-gradient px-4 py-3 text-sm font-bold text-[#250f22] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <Download className="h-4 w-4 shrink-0" />
                    <span>บันทึกรูปการ์ดสรุปตัวตน (PNG)</span>
                  </button>

                  <button
                    type="button"
                    disabled={cardUploadLoading}
                    onClick={handleShareCardToR2}
                    className="min-h-[48px] w-full rounded-xl border border-[#f4d0a4]/40 bg-[#5c244c]/50 px-4 py-3 text-sm font-bold text-[#f4d0a4] flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
                  >
                    {sharedCardCopied ? (
                      <Check className="h-4 w-4 shrink-0 text-[#06D6A0]" />
                    ) : (
                      <Link2 className="h-4 w-4 shrink-0" />
                    )}
                    <span>
                      {cardUploadLoading
                        ? 'กำลังอัปโหลด...'
                        : sharedCardCopied
                        ? 'คัดลอกลิงก์แล้ว!'
                        : 'แชร์ลิงก์การ์ด (R2)'}
                    </span>
                  </button>
                </div>

                {sharedCardUrl && (
                  <div className="rounded-xl border border-[#06D6A0]/30 bg-[#06D6A0]/10 px-3 py-2 text-left text-xs">
                    <div className="font-semibold text-[#06D6A0]">
                      ลิงก์การ์ดตัวตนพร้อมแชร์:
                    </div>
                    <a
                      href={sharedCardUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 block truncate font-mono-num text-slate-700 dark:text-slate-200 underline"
                    >
                      {sharedCardUrl}
                    </a>
                  </div>
                )}

                {cardUploadError && (
                  <p className="text-xs text-[#FF4D6D]">{cardUploadError}</p>
                )}

                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleRequestAIInsight}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-white/5 px-4 py-3 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4 text-[#FFB703]" />
                  {aiLoading ? 'กำลังวิเคราะห์พฤติกรรมด้วย AI...' : 'วิเคราะห์เจาะลึกด้วย AI ส่วนตัว'}
                </button>
              </div>

              {aiError && (
                <p className="mt-3 text-xs text-[#FF4D6D]">{aiError}</p>
              )}
            </div>

            {/* Personalized AI Insight Card */}
            {aiInsight && (
              <div className="rounded-2xl border border-[#f4d0a4]/30 bg-white dark:bg-[#1d101d] p-5 space-y-2.5">
                <div className="text-xs font-semibold text-[#00E5FF]">
                  AI Behavioral Insight
                </div>
                <h3 className="font-display text-lg font-bold">{aiInsight.headline}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {aiInsight.behavioralObservation}
                </p>
                <div className="space-y-1.5 pt-2 text-xs text-slate-600 dark:text-slate-300">
                  <div>
                    <strong className="text-[#06D6A0]">Superpower: </strong>
                    {aiInsight.superpower}
                  </div>
                  <div>
                    <strong className="text-[#FFB703]">จุดสังเกต: </strong>
                    {aiInsight.blindSpot}
                  </div>
                  <div>
                    <strong className="text-[#00E5FF]">ลองทำพรุ่งนี้: </strong>
                    {aiInsight.actionTomorrow}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
          </>
        )}
      </main>
    </div>
  );
};
