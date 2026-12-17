import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Flame,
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
  playPowerUpSound,
  playRevealChime,
  playTapSound,
  triggerHaptic,
} from '../../lib/soundFx';
import {
  PHASE_META,
  POWER_UP_META,
  type PlayerAIInsight,
  type PowerUpType,
  type TeamId,
} from '../../shared/types';
import { ChallengeVisuals } from '../shared/ChallengeVisuals';
import { DiscRadarChart } from '../shared/DiscRadarChart';
import { GeniMascot, HeroBannerCard } from '../shared/GeniBrand';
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
    '05A เกมส์วัดดวง: เลือกหยิบการ์ด 🔴 ใบแดง หรือ ⚫ ใบดำ ลุ้นผ่านเข้ารอบ',
    'ผู้โชคดีที่หยิบได้ใบแดงรับโบนัส Top-up 2.5× และทะยานสู่รอบต่อไปทันที!',
  ],
  POSE_GAME: [
    '05B เวทีเกมโชว์ท่าไหนใช่เลย!: เลือกภาพต้นแบบ 1 ใน 3 ท่า แล้วโพสต์ท่านั้นจริงๆ บนเวที!',
    'ผู้ที่เลือกท่าใช่เลยรับโบนัส Top-up 3.5× คัด Top 3 เข้าสู่รอบชิง Final Battle!',
  ],
  FINAL_BATTLE: [
    'รอบชิงสุดเดือดสำหรับ Top 3 Finalists ตอบคำถามระดับผู้บริหาร (Executive Questions)',
    'ใช้การ์ดพลัง 4 ใบ (2X · Steal · Shield · Risk) ให้ถูกจังหวะเพื่อคว้าแชมป์!',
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
  const [armedPowerUp, setArmedPowerUp] = useState<PowerUpType | null>(null);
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

  const questionAppearRef = useRef<number>(Date.now());
  const prevSubStateRef = useRef<string>('');

  const currentQuestion = snapshot?.currentQuestion ?? null;

  // Reset optimistic state when question changes
  useEffect(() => {
    setOptimisticOptionId(null);
    setTextInput('');
    setArmedPowerUp(null);
    questionAppearRef.current = Date.now();
  }, [currentQuestion?.id, snapshot?.phase]);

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
    setOptimisticOptionId(optionId);
    triggerHaptic(24);
    playTapSound();
    sendAnswer(currentQuestion.id, optionId, elapsed, armedPowerUp);
  };

  const handleSubmitTextAnswer = (value: string) => {
    const trimmed = value.trim().slice(0, 120);
    if (!trimmed || !currentQuestion || !snapshot || snapshot.subState !== 'ACTIVE' || snapshot.isPaused) {
      return;
    }
    if (optimisticOptionId || playerState?.hasAnsweredCurrent) return;

    const elapsed = Math.max(250, Date.now() - questionAppearRef.current);
    setOptimisticOptionId(trimmed);
    triggerHaptic(24);
    playTapSound();
    sendAnswer(currentQuestion.id, trimmed, elapsed, armedPowerUp);
  };

  const handleSelectDiscOption = (questionId: string, optionId: string) => {
    if (localDiscLocked[questionId]) return;
    setLocalDiscLocked((prev) => ({ ...prev, [questionId]: optionId }));
    triggerHaptic(18);
    playTapSound();
    sendDiscAnswer(questionId, optionId);
    window.setTimeout(() => {
      setLocalDiscIdx((i) => i + 1);
    }, 180);
  };

  const handleTogglePowerUp = (pu: PowerUpType) => {
    if (!playerState?.powerUps[pu] || optimisticOptionId || playerState.hasAnsweredCurrent) return;
    triggerHaptic(15);
    playPowerUpSound();
    setArmedPowerUp((prev) => (prev === pu ? null : pu));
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
        <p className="mt-3 font-display text-lg font-bold">กำลังเชื่อมต่อ Game Arena...</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-[#f4d0a4]/70">Room PIN {roomId}</p>
      </div>
    );
  }

  const phaseMeta = PHASE_META[snapshot.phase];
  const answeredId = optimisticOptionId ?? playerState.currentAnswerOptionId;
  const hasAnswered = Boolean(answeredId || playerState.hasAnsweredCurrent);
  const discTotal = discQuestions.length || playerState.discTotalQuestions || 10;
  const discCompleted =
    playerState.discAnsweredCount >= discTotal || localDiscIdx >= discTotal;
  const activeDiscQ = discQuestions[Math.min(localDiscIdx, Math.max(0, discQuestions.length - 1))];

  return (
    <div className="player-viewport-lock flex flex-col bg-[#F8FAFC] dark:bg-[#110711] text-slate-900 dark:text-[#f8eff6] overflow-hidden">
      {/* Compact Top HUD Bar (<= 56px to respect 15% mobile sticky cap) */}
      <header className="shrink-0 h-14 px-4 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white/90 dark:bg-[#110711]/95 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg font-bold bg-[#f4d0a4]/15 border border-[#f4d0a4]/40">
            {playerState.avatar}
          </span>
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-bold leading-tight">
              {[playerState.nickname, playerState.fullName].filter(Boolean).join(' ')}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#f8eff6]/70 truncate">
              <span className="font-semibold text-[#d49b6a] dark:text-[#f4d0a4]">Solo Rank</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-bold">#{playerState.rank}</span>
              {(playerState.employeeId || employeeId) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num rounded bg-slate-200 dark:bg-[#5c244c]/60 px-1.5 py-0.5 text-[10px] font-semibold dark:text-[#f4d0a4]">
                    {playerState.employeeId || employeeId}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right pr-1">
            <div className="font-display text-base font-extrabold tabular-nums leading-none text-slate-900 dark:text-[#f4d0a4]">
              {playerState.score.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-[#f8eff6]/65">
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
        {!playerState.isOnStage && snapshot.stageCutoff !== 'ALL' ? (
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
            <HeroBannerCard
              badge={`Room PIN ${snapshot.roomId} · ผู้เล่นในสนาม ${snapshot.playerCount} คน`}
              title="พร้อมลงสนามแล้ว!"
              subtitle="เงยหน้ามองจอใหญ่รอสัญญาณจากวิทยากร เมื่อเริ่มเกมปุ่มจะเด้งขึ้นมาบนจอมือถือทันที"
            >
              <div className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#110711]/75 p-4 sm:p-5">
                <div className="text-xs font-semibold text-[#f4d0a4]/75">
                  โหมดการแข่งขัน
                </div>
                <div className="mt-1 font-display text-2xl font-extrabold text-rose-gold">
                  Solo Battle
                </div>
                <div className="mt-1 text-sm sm:text-base text-[#f8eff6]/85">
                  รอบแรก 10 คน → รอบรอง 5 คน → รอบชิง 3 คน
                </div>
              </div>
            </HeroBannerCard>

            <div className="rounded-2xl border border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d] p-6 sm:p-7 space-y-3">
              <div className="text-sm font-bold text-slate-500 dark:text-[#f4d0a4]">
                กติกา 3 ข้อสำหรับผู้เล่น
              </div>
              <ul className="space-y-3 text-base sm:text-lg text-slate-700 dark:text-[#f8eff6]/90 leading-relaxed">
                <li>1. กดตอบให้ไวและแม่นยำ ยิ่งเร็วยิ่งได้โบนัสความเร็ว</li>
                <li>2. ทุกการตัดสินใจจะถูกวิเคราะห์เป็น DISC Playing Style ของคุณ</li>
                <li>3. สลับแอปไปตอบแชทได้ กลับมากดเล่นต่อด้วยคะแนนเดิมทันที</li>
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

        {/* ==================== GAMEPLAY PHASES (WARMUP / SPEED / CRAZY / CHALLENGE / FINAL) ==================== */}
        {snapshot.phase !== 'LOBBY' &&
          snapshot.phase !== 'DISC_TEST' &&
          snapshot.phase !== 'CELEBRATE_REVEAL' && (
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
                          Solo: Top 10 → Top 5 → Top 3
                        </span>
                      </div>

                      <ul className="space-y-2 rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#110711]/75 p-4 text-sm sm:text-base text-[#f8eff6]/90 leading-relaxed">
                        {(PHASE_RULES_RECAP[snapshot.phase] ?? [
                          'อ่านคำถามบนจอใหญ่และเลือกคำตอบบนมือถือให้ไวที่สุด',
                          'สะสมคะแนนเพื่อไต่อันดับขึ้นเวที',
                        ]).map((rule, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="font-mono-num font-bold text-[#f4d0a4] shrink-0">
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

              {/* Active Question + Thumb-Zone Controls */}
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

                  {/* Bottom Natural Thumb Zone: Power-Ups (Final Battle) + Big Tap Cards */}
                  <div className="mt-4 space-y-2.5 pb-1">
                    {snapshot.phase === 'FINAL_BATTLE' && !hasAnswered && (
                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span>เลือก Power-up Card ก่อนกดคำตอบ (ถ้าต้องการ)</span>
                          {armedPowerUp && (
                            <span style={{ color: POWER_UP_META[armedPowerUp].color }}>
                              เปิดใช้ {POWER_UP_META[armedPowerUp].name}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {(['double', 'steal', 'shield', 'risk'] as PowerUpType[]).map((pu) => {
                            const meta = POWER_UP_META[pu];
                            const avail = playerState.powerUps[pu];
                            const selected = armedPowerUp === pu;
                            return (
                              <button
                                key={pu}
                                type="button"
                                disabled={!avail}
                                onClick={() => handleTogglePowerUp(pu)}
                                className={`min-h-[46px] rounded-xl border px-1.5 py-2 text-center transition-transform active:scale-95 cursor-pointer ${
                                  !avail
                                    ? 'opacity-35 border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-slate-100 dark:bg-[#110711] cursor-not-allowed'
                                    : selected
                                    ? 'bg-[#250f22] text-white'
                                    : 'border-slate-200 dark:border-[rgba(244,208,164,0.14)] bg-white dark:bg-[#1d101d]'
                                }`}
                                style={
                                  selected
                                    ? { borderColor: meta.color, boxShadow: `0 0 0 1px ${meta.color}` }
                                    : undefined
                                }
                              >
                                <div
                                  className="font-display text-xs font-extrabold whitespace-nowrap"
                                  style={{ color: avail ? meta.color : undefined }}
                                >
                                  {meta.shortTag}
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  {avail ? (selected ? 'พร้อมใช้' : 'กดเลือก') : 'ใช้แล้ว'}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Optimistic confirmation or Active controls (Choice vs Word Cloud / Text) */}
                    {hasAnswered ? (
                      <div className="rounded-2xl border border-[#06D6A0]/40 bg-[#06D6A0]/10 p-5 text-center">
                        <CheckCircle2 className="mx-auto h-9 w-9 text-[#06D6A0]" />
                        <div className="mt-2 font-display text-xl font-bold text-[#06D6A0]">
                          ส่งคำตอบแล้ว!
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          ลุ้นเฉลยและคะแนนสดบนจอใหญ่พร้อมกัน (ตอบแล้ว{' '}
                          {snapshot.questionStats.totalResponses}/{snapshot.playerCount} คน)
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
                          🎲 เกมส์วัดดวง ใบแดง / ใบดำ — เลือกการ์ดของคุณ 1 ใบ (ลุ้น Top-up 2.5×!)
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          {currentQuestion.options.slice(0, 2).map((opt, idx) => {
                            const isRed = opt.id === 'red' || idx === 0;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={snapshot.isPaused}
                                onClick={() => handleSelectOption(opt.id)}
                                className={`min-h-[140px] rounded-2xl border-2 p-4 flex flex-col items-center justify-center gap-2.5 text-center transition-all active:scale-95 cursor-pointer disabled:opacity-50 ${
                                  isRed
                                    ? 'border-[#ff7597]/60 bg-gradient-to-br from-[#5c244c] via-[#3a1228] to-[#1d101d] hover:border-[#ff7597] shadow-[0_10px_28px_rgba(255,117,151,0.2)]'
                                    : 'border-[#f4d0a4]/45 bg-gradient-to-br from-[#281628] via-[#1d101d] to-[#110711] hover:border-[#f4d0a4] shadow-[0_10px_28px_rgba(244,208,164,0.12)]'
                                }`}
                              >
                                <span className="text-4xl leading-none">
                                  {isRed ? '🔴' : '⚫'}
                                </span>
                                <span className="font-heading text-base sm:text-lg font-extrabold text-[#f8eff6] leading-snug">
                                  {opt.label}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                    isRed
                                      ? 'bg-[#ff7597]/20 text-[#ff7597]'
                                      : 'bg-[#f4d0a4]/15 text-[#f4d0a4]'
                                  }`}
                                >
                                  แตะเพื่อเลือกการ์ดนี้
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : snapshot.phase === 'POSE_GAME' ? (
                      <div className="space-y-3">
                        <div className="hero-prism-bg rounded-2xl px-4 py-3 text-center">
                          <div className="text-xs font-extrabold text-rose-gold">
                            🕺 เลือกภาพต้นแบบ แล้วทำท่านั้นจริงๆ เรียกเสียงเชียร์จากผู้ชม!
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#f8eff6]/75">
                            ทายท่าใช่เลยรับ Top-up 3.5× · คัด Top 3 เข้าสู่ Final Battle
                          </div>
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

                    <div className="mt-3 font-display text-3xl font-extrabold tabular-nums">
                      {(playerState.lastRoundDelta ?? 0) >= 0 ? '+' : ''}
                      {(playerState.lastRoundDelta ?? 0).toLocaleString()} แต้ม
                    </div>

                    <p className="mt-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {playerState.lastRoundNote ?? 'รอข้อถัดไปจากวิทยากร'}
                    </p>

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
