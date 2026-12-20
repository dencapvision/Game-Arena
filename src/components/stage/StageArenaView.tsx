import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Gift,
  Heart,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  Shield,
  SkipForward,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useArenaSocket } from '../../hooks/useArenaSocket';
import { getStoredAuthToken } from '../../services/authService';
import {
  playCountdownTick,
  playMelodyNotes,
  playPowerUpSound,
  playRevealChime,
  playTone,
  playVictoryFanfare,
} from '../../lib/soundFx';
import { DISC_STYLE_INFO } from '../../shared/personalityEngine';
import {
  GIFT_META,
  PHASE_META,
  POWER_UP_META,
  type ArenaPhase,
  type DiscDimension,
  type LiveRoomDiscPulse,
  type RoomPublicSnapshot,
  type StageCutoff,
} from '../../shared/types';
import { ChallengeVisuals } from '../shared/ChallengeVisuals';
import { DiscRadarChart } from '../shared/DiscRadarChart';
import { GeniLogo, GeniMascot } from '../shared/GeniBrand';

interface StageArenaViewProps {
  roomId: string;
  onExit: () => void;
  onSwitchToHost: () => void;
}

type ExtendedArenaPhase = ArenaPhase | 'CHAMPION_DRAW';

type ExtendedSnapshot = RoomPublicSnapshot & {
  poseExecutiveOptionId?: string | null;
  poseAwardedPlayerIds?: string[];
  championDrawWinnerId?: string | null;
};

const CHAMPION_DRAW_META = {
  step: '06',
  label: 'Champion Draw',
  thaiLabel: 'ลุ้นผู้ชนะเลิศ! กดลุ้นแชมป์ตัวจริง',
  duration: '3 นาที',
  accent: '#FF4D6D',
};

function getPhaseMeta(phase: ExtendedArenaPhase) {
  const record = PHASE_META as Record<string, typeof CHAMPION_DRAW_META | undefined>;
  return record[phase] ?? CHAMPION_DRAW_META;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'];
const OPTION_COLORS = ['#FF4D6D', '#00E5FF', '#FFB703', '#06D6A0'];

const ANIMAL_META: Record<
  DiscDimension,
  { emoji: string; thai: string; axis: string; color: string; motto: string }
> = {
  D: { emoji: '🐂', thai: 'D — THE BOSS : กระทิง Dominance', axis: 'นักบุกเบิก · บ้าพลัง ดุดัน', color: '#FF4D6D', motto: 'มุ่งมั่น เป้าหมายชัดเจน · ตัดสินใจเร็ว' },
  I: { emoji: '🦅', thai: 'I — THE SOCIAL STAR : อินทรีย์ Influence', axis: 'นักสร้างแรงบันดาลใจ · ความสนุก อิสระ', color: '#FFB703', motto: 'โดดเด่น กล้าแสดงออก · ความคิดสร้างสรรค์' },
  S: { emoji: '🐭', thai: 'S — THE TEAM PLAYER : หนู Steadiness', axis: 'นักประสานงาน · น่ารัก ใจดี อ่อนโยน', color: '#06D6A0', motto: 'รักสงบ สุภาพ อ่อนโยน · รับฟังที่ดี' },
  C: { emoji: '🐻', thai: 'C — THE MASTER MIND : หมี Conscientiousness', axis: 'นักวิเคราะห์ · นักวางแผน', color: '#38BDF8', motto: 'นิ่ง รอบคอบ · วิเคราะห์ข้อมูลแม่นยำ' },
};

export const StageArenaView: React.FC<StageArenaViewProps> = ({
  roomId,
  onExit,
  onSwitchToHost,
}) => {
  const isController = Boolean(getStoredAuthToken());
  const joinParams = useMemo(
    () => ({ roomId, role: (isController ? 'host' : 'stage') as 'host' | 'stage' }),
    [roomId, isController]
  );
  const { snapshot, status, errorMessage, sendHostCommand } = useArenaSocket(joinParams);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [dockVisible, setDockVisible] = useState<boolean>(true);
  const [spotlightIdx, setSpotlightIdx] = useState<number>(0);
  const championRevealPlayedRef = useRef<boolean>(false);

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
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors
    }
  };

  const prevTimerRef = useRef<number>(0);
  const prevSubStateRef = useRef<string>('');
  const prevPhaseRef = useRef<string>('');
  const prevPowerUpIdRef = useRef<string>('');
  const playedAudioQRef = useRef<string>('');

  type FloatingGiftToast = NonNullable<typeof snapshot>['recentGifts'][number] & { expiresAt: number };
  type FloatingCheerToast = NonNullable<typeof snapshot>['audienceCheers'][number] & { expiresAt: number };
  const [floatingGifts, setFloatingGifts] = useState<FloatingGiftToast[]>([]);
  const [floatingCheers, setFloatingCheers] = useState<FloatingCheerToast[]>([]);
  const seenToastIdsRef = useRef<Set<string>>(new Set());
  const lastToastPhaseRef = useRef<string>('');

  // Clear floating toasts on phase change & enqueue only newly arrived gifts/cheers with 4.5s TTL
  useEffect(() => {
    if (!snapshot) return;
    const now = Date.now();
    const TOAST_TTL_MS = 4500;

    if (lastToastPhaseRef.current && lastToastPhaseRef.current !== snapshot.phase) {
      setFloatingGifts([]);
      setFloatingCheers([]);
    }
    lastToastPhaseRef.current = snapshot.phase;

    const newGifts: FloatingGiftToast[] = [];
    for (const g of snapshot.recentGifts ?? []) {
      const key = `g:${g.id}`;
      if (!seenToastIdsRef.current.has(key)) {
        seenToastIdsRef.current.add(key);
        newGifts.push({ ...g, expiresAt: now + TOAST_TTL_MS });
      }
    }
    if (newGifts.length > 0) {
      setFloatingGifts((prev) => [...newGifts, ...prev.filter((x) => x.expiresAt > now)].slice(0, 3));
    }

    const newCheers: FloatingCheerToast[] = [];
    for (const c of snapshot.audienceCheers) {
      const key = `c:${c.id}`;
      if (!seenToastIdsRef.current.has(key)) {
        seenToastIdsRef.current.add(key);
        newCheers.push({ ...c, expiresAt: now + TOAST_TTL_MS });
      }
    }
    if (newCheers.length > 0) {
      setFloatingCheers((prev) => [...newCheers, ...prev.filter((x) => x.expiresAt > now)].slice(0, 4));
    }

    if (seenToastIdsRef.current.size > 300) {
      const activeKeys = new Set<string>();
      for (const g of snapshot.recentGifts ?? []) activeKeys.add(`g:${g.id}`);
      for (const c of snapshot.audienceCheers) activeKeys.add(`c:${c.id}`);
      seenToastIdsRef.current = activeKeys;
    }
  }, [snapshot]);

  // Auto-expire floating gift/cheer toasts cleanly without per-item timeout leaks
  useEffect(() => {
    if (floatingGifts.length === 0 && floatingCheers.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setFloatingGifts((prev) => {
        const next = prev.filter((x) => x.expiresAt > now);
        return next.length === prev.length ? prev : next;
      });
      setFloatingCheers((prev) => {
        const next = prev.filter((x) => x.expiresAt > now);
        return next.length === prev.length ? prev : next;
      });
    }, 400);
    return () => window.clearInterval(timer);
  }, [floatingGifts.length, floatingCheers.length]);

  const joinUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/?join=${roomId}`;
  }, [roomId]);

  useEffect(() => {
    if (!joinUrl) return;
    QRCode.toDataURL(joinUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#110711', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [joinUrl]);

  // Stage Audio & Celebration effects
  useEffect(() => {
    if (!snapshot) return;

    if (
      soundEnabled &&
      snapshot.subState === 'ACTIVE' &&
      !snapshot.isPaused &&
      snapshot.timerRemainingSec > 0 &&
      snapshot.timerRemainingSec <= 5 &&
      snapshot.timerRemainingSec !== prevTimerRef.current
    ) {
      playCountdownTick(snapshot.timerRemainingSec <= 3);
    }
    prevTimerRef.current = snapshot.timerRemainingSec;

    if (
      soundEnabled &&
      snapshot.subState === 'REVEAL' &&
      prevSubStateRef.current !== 'REVEAL'
    ) {
      playRevealChime();
    }
    prevSubStateRef.current = snapshot.subState;

    // Auto-play audio melody clue on Stage when Audio Challenge becomes ACTIVE
    if (
      soundEnabled &&
      snapshot.subState === 'ACTIVE' &&
      snapshot.currentQuestion?.challengeKind === 'audio' &&
      snapshot.currentQuestion.audioNotes &&
      playedAudioQRef.current !== snapshot.currentQuestion.id
    ) {
      playedAudioQRef.current = snapshot.currentQuestion.id;
      playMelodyNotes(snapshot.currentQuestion.audioNotes);
    }

    // Power-up sound on Stage
    const latestPu = snapshot.recentPowerUps[0];
    if (soundEnabled && latestPu && latestPu.id !== prevPowerUpIdRef.current) {
      prevPowerUpIdRef.current = latestPu.id;
      playPowerUpSound();
    }

    // Victory fanfare + Confetti on Finale
    if (
      snapshot.phase === 'CELEBRATE_REVEAL' &&
      prevPhaseRef.current !== 'CELEBRATE_REVEAL'
    ) {
      if (soundEnabled) playVictoryFanfare();
      confetti({
        particleCount: 110,
        spread: 85,
        origin: { y: 0.6 },
        colors: ['#FF4D6D', '#00E5FF', '#FFB703', '#06D6A0', '#9B5DE5'],
      });
    }
    prevPhaseRef.current = snapshot.phase;
  }, [snapshot, soundEnabled]);

  // Champion Draw (06) rapid spotlight drumroll & dramatic reveal celebration
  useEffect(() => {
    const phase = (snapshot?.phase ?? '') as ExtendedArenaPhase;
    const subState = snapshot?.subState;

    if (phase === 'CHAMPION_DRAW' && subState === 'ACTIVE') {
      championRevealPlayedRef.current = false;
      let step = 0;
      const timer = window.setInterval(() => {
        step += 1;
        setSpotlightIdx(step);
        if (soundEnabled) {
          const freqs = [330, 392, 440, 494, 523];
          playTone(freqs[step % freqs.length], 0.06, 'triangle', 0.11);
        }
      }, 115);
      return () => window.clearInterval(timer);
    }

    if (phase === 'CHAMPION_DRAW' && subState === 'REVEAL' && !championRevealPlayedRef.current) {
      championRevealPlayedRef.current = true;
      if (soundEnabled) playVictoryFanfare();
      const colors = ['#f4d0a4', '#FFB703', '#FF4D6D', '#00E5FF', '#06D6A0'];
      confetti({
        particleCount: 120,
        angle: 60,
        spread: 70,
        origin: { x: 0.08, y: 0.65 },
        colors,
      });
      confetti({
        particleCount: 120,
        angle: 120,
        spread: 70,
        origin: { x: 0.92, y: 0.65 },
        colors,
      });
      window.setTimeout(() => {
        confetti({
          particleCount: 95,
          spread: 100,
          origin: { x: 0.5, y: 0.45 },
          colors,
        });
      }, 320);
    }

    if (phase !== 'CHAMPION_DRAW') {
      championRevealPlayedRef.current = false;
    }
  }, [snapshot?.phase, snapshot?.subState, soundEnabled]);

  if (errorMessage) {
    return (
      <div className="min-h-screen bg-[#110711] text-white flex flex-col items-center justify-center p-8 text-center">
        <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#ff7597] leading-snug">
          {errorMessage}
        </h2>
        <button
          type="button"
          onClick={onExit}
          className="mt-6 rounded-xl bar-gold-gradient px-7 py-3.5 text-lg font-extrabold text-[#110711] cursor-pointer shadow-lg"
        >
          กลับหน้าหลัก
        </button>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#110711] text-white flex items-center justify-center">
        <div className="text-center flex flex-col items-center gap-4">
          <GeniMascot size={72} />
          <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#f4d0a4]">
            กำลังเชื่อมต่อจอใหญ่ Stage Arena...
          </div>
          <div className="text-lg font-bold text-white tabular-nums">Room PIN {roomId}</div>
        </div>
      </div>
    );
  }

  const extSnapshot = snapshot as ExtendedSnapshot;
  const currentPhase = extSnapshot.phase as ExtendedArenaPhase;
  const poseExecutiveOptionId = extSnapshot.poseExecutiveOptionId ?? null;
  const poseAwardedPlayerIds = extSnapshot.poseAwardedPlayerIds ?? [];
  const championDrawWinnerId = extSnapshot.championDrawWinnerId ?? null;

  const phaseMeta = getPhaseMeta(currentPhase);
  const stageCutoffLabel: Record<StageCutoff, string> = {
    ALL: 'SOLO ARENA · ทุกคนบนเวที',
    TOP_10: 'STAGE KNOCKOUT · TOP 10',
    TOP_5: 'SEMI-FINAL · TOP 5',
    TOP_3: 'GRAND FINAL · TOP 3',
  };
  const stageCutoffShort: Record<StageCutoff, string> = {
    ALL: 'Solo Arena',
    TOP_10: 'Top 10',
    TOP_5: 'Top 5',
    TOP_3: 'Top 3',
  };
  const stageList =
    snapshot.stageContenders.length > 0
      ? snapshot.stageContenders
      : snapshot.topPlayers.map((p) => ({
          id: p.id,
          nickname: p.nickname,
          fullName: p.fullName,
          employeeId: p.employeeId,
          avatar: p.avatar,
          score: p.score,
          rank: p.rank,
          cheerCount: 0,
          supporterCount: 0,
          giftScore: 0,
          shieldActive: false,
          savedByAudience: false,
        }));
  const maxContenderScore = Math.max(100, ...stageList.map((c) => c.score));
  const isStageRestricted =
    snapshot.stageCutoff !== 'ALL' && currentPhase !== 'DISC_TEST';
  const eligibleVoterCount = isStageRestricted
    ? snapshot.stageContenders.length
    : snapshot.playerCount;
  const responsePct =
    eligibleVoterCount > 0
      ? Math.min(100, Math.round((snapshot.questionStats.totalResponses / eligibleVoterCount) * 100))
      : 0;
  const isFinalsPhase =
    currentPhase === 'LUCKY_DRAW' ||
    currentPhase === 'POSE_GAME' ||
    currentPhase === 'CHAMPION_DRAW' ||
    currentPhase === 'FINAL_BATTLE';
  const currentQuestion = snapshot.currentQuestion;
  const totalDisc =
    snapshot.discDistribution.D +
    snapshot.discDistribution.I +
    snapshot.discDistribution.S +
    snapshot.discDistribution.C;

  return (
    <div className="min-h-screen bg-[#110711] text-[#f8eff6] flex flex-col">
      {/* Stage Top Bar — Clean 3-zone projector header */}
      <header className="border-b-2 border-[#f4d0a4]/30 bg-[#110711] px-6 lg:px-10 py-4 flex items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#f4d0a4]/35 bg-[#1d101d] text-[#f4d0a4] hover:bg-[#2d182d] transition-colors cursor-pointer shrink-0"
            aria-label="กลับหน้าหลัก"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <GeniLogo size="sm" className="hidden sm:inline-flex shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-xl lg:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap truncate leading-snug">
              {snapshot.roomName}
            </div>
            <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-200">
              <span style={{ color: phaseMeta.accent }} className="font-extrabold">
                {phaseMeta.step}. {phaseMeta.label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num tabular-nums text-white">PIN {snapshot.roomId}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num tabular-nums text-white">{snapshot.playerCount} ผู้เล่น</span>
              {status !== 'connected' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#FFB703]">กำลังเชื่อมต่อใหม่</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-6 text-base text-slate-100">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Users className="h-5 w-5 text-[#00E5FF]" />
            <span className="font-mono-num tabular-nums font-extrabold text-white">{snapshot.playerCount}</span>
            <span className="font-semibold text-slate-200">ผู้เข้าร่วม</span>
          </div>
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Flame className="h-5 w-5 text-[#FFB703]" />
            <span className="font-mono-num tabular-nums font-extrabold text-white">{snapshot.roomEnergy}%</span>
            <span className="font-semibold text-slate-200">Room Energy</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-white/25 bg-[#261426] text-white hover:bg-[#361c36] cursor-pointer"
            aria-label={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
          >
            {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-white/30 bg-[#261426] px-4 py-2 text-sm font-bold text-white hover:bg-[#361c36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-4 w-4" />
                ออกเต็มจอ
              </>
            ) : (
              <>
                <Maximize2 className="h-4 w-4" />
                เต็มจอ
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onSwitchToHost}
            className="rounded-xl border-2 border-white/30 bg-[#261426] px-4 py-2 text-sm font-bold text-white hover:bg-[#361c36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            สลับไปหน้า Host
          </button>
        </div>
      </header>

      {/* Main Projector Stage Canvas */}
      <main className="flex-1 mx-auto w-full max-w-[1440px] px-6 lg:px-10 py-5 lg:py-6 flex flex-col justify-center">
        {/* ==================== STAGE: LOBBY (QR + PIN + SOLO CONTENDERS) ==================== */}
        {snapshot.phase === 'LOBBY' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 hero-prism-bg border-2 border-[#f4d0a4]/45 rounded-3xl p-8 flex flex-col items-center justify-center text-center shadow-2xl">
              <div className="inline-flex items-center gap-2.5 rounded-full border-2 border-[#f4d0a4]/50 bg-[#4a1b3d] px-4 py-1.5 text-sm font-extrabold text-[#f4d0a4]">
                <GeniMascot size={26} />
                Gen-i Intention · JOIN ARENA
              </div>
              <div className="mt-4 text-base sm:text-lg font-bold text-white leading-snug">
                สแกน QR Code หรือกรอกรหัสห้องบนสมาร์ทโฟน
              </div>
              {qrDataUrl && (
                <div className="mt-5 rounded-2xl bg-white p-4 shadow-2xl ring-4 ring-[#f4d0a4]/60">
                  <img
                    src={qrDataUrl}
                    alt={`QR Code เข้าร่วมห้อง ${snapshot.roomId}`}
                    className="h-60 w-60 object-contain"
                  />
                </div>
              )}
              <div className="mt-6 text-sm font-extrabold tracking-widest text-[#f4d0a4]">ROOM PIN</div>
              <div className="mt-1 font-display text-6xl sm:text-7xl font-extrabold tracking-[0.16em] text-white tabular-nums leading-none">
                {snapshot.roomId}
              </div>
              <p className="mt-4 text-sm font-semibold text-slate-200 break-all max-w-sm">{joinUrl}</p>
            </div>

            <div className="lg:col-span-7 rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-8 flex flex-col justify-between shadow-2xl">
              <div>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <div className="text-base font-extrabold text-[#f4d0a4]">PLAY · COMPETE · DISCOVER</div>
                    <h1 className="mt-1 font-display text-4xl lg:text-5xl font-extrabold text-balance text-white leading-tight">
                      ผู้เล่นกำลังเข้าสู่สมรภูมิ
                    </h1>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display text-6xl font-extrabold text-[#f4d0a4] tabular-nums leading-none">
                      {snapshot.playerCount}
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-200">ผู้เล่นในห้อง</div>
                  </div>
                </div>

                {/* Solo Contenders Live Roster */}
                <div className="mt-8 space-y-4">
                  <div className="flex items-center justify-between text-sm font-bold text-slate-200">
                    <span className="text-[#ff7597] font-extrabold">{stageCutoffLabel[snapshot.stageCutoff]}</span>
                    <span>ผู้เข้าแข่งขันล่าสุด</span>
                  </div>
                  {snapshot.topPlayers.length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-[#f4d0a4]/40 bg-[#110711] py-10 text-center text-base font-semibold text-slate-200">
                      สแกน QR Code ด้านซ้ายเพื่อลงทะเบียนเข้าสู่สมรภูมิ Solo Mode...
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-64 overflow-y-auto pr-1">
                      {snapshot.topPlayers.slice(0, 18).map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center gap-3 rounded-2xl border-2 border-[#f4d0a4]/30 bg-[#110711] px-3.5 py-3"
                        >
                          <span className="text-2xl shrink-0">{p.avatar}</span>
                          <div className="min-w-0">
                            <div className="font-display text-base font-bold text-white truncate">
                              {p.fullName ? `${p.nickname} ${p.fullName}` : p.nickname}
                            </div>
                            <div className="text-xs font-bold font-mono-num tabular-nums text-[#f4d0a4]">
                              พร้อมลุย #{p.rank}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-8 border-t-2 border-[#f4d0a4]/25 pt-5 flex flex-wrap items-center justify-between gap-3 text-base font-medium text-slate-200">
                <span>ไม่ต้องติดตั้งแอป · เล่นผ่าน Browser บนมือถือได้ทันที</span>
                <span className="font-mono-num tabular-nums font-bold text-[#f4d0a4]">
                  ผู้เล่นจริง {snapshot.humanCount} · บอททดสอบ {snapshot.botCount}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ==================== STAGE: DISC FUN TEST LIVE BREAKDOWN ==================== */}
        {snapshot.phase === 'DISC_TEST' && (() => {
          const discTotalSec = snapshot.timerTotalSec > 0 ? snapshot.timerTotalSec : 180;
          const discTimerPct =
            snapshot.subState === 'ACTIVE'
              ? Math.max(0, Math.min(100, Math.round((snapshot.timerRemainingSec / discTotalSec) * 100)))
              : snapshot.subState === 'REVEAL'
              ? 0
              : 100;
          const sortedDims = (['D', 'I', 'S', 'C'] as DiscDimension[])
            .map((dim) => {
              const count = snapshot.discDistribution[dim];
              const pct = totalDisc > 0 ? Math.round((count / totalDisc) * 100) : 0;
              return { dim, count, pct, animal: ANIMAL_META[dim], info: DISC_STYLE_INFO[dim] };
            })
            .sort((a, b) => b.count - a.count);
          const leadingDim = totalDisc > 0 ? sortedDims[0].dim : null;

          const roomDiscScores = {
            D: totalDisc > 0 ? Math.round((snapshot.discDistribution.D / totalDisc) * 100) : 25,
            I: totalDisc > 0 ? Math.round((snapshot.discDistribution.I / totalDisc) * 100) : 25,
            S: totalDisc > 0 ? Math.round((snapshot.discDistribution.S / totalDisc) * 100) : 25,
            C: totalDisc > 0 ? Math.round((snapshot.discDistribution.C / totalDisc) * 100) : 25,
          };

          return (
            <div className="space-y-6">
              {/* Header + 180s Countdown + Completion Count */}
              <div className="rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-6 space-y-4 shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-6">
                  <div>
                    <div className="text-base font-extrabold text-[#C084FC]">
                      02. DISC Fun Test · What&apos;s Your Playing Style?
                    </div>
                    <h1 className="mt-1 font-display text-3xl lg:text-4xl font-extrabold text-balance text-white leading-tight">
                      ค้นพบตัวตนบนสมาร์ทโฟนของคุณ (DISC Fun Test)
                    </h1>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <div className="font-mono-num tabular-nums text-4xl lg:text-5xl font-extrabold text-[#00E5FF]">
                        {snapshot.questionStats.totalResponses} / {snapshot.playerCount}
                      </div>
                      <div className="text-sm font-bold text-slate-200 tabular-nums">
                        ทำแบบทดสอบครบแล้ว ({responsePct}%)
                      </div>
                    </div>

                    <div className="rounded-2xl border-2 border-[#f4d0a4]/40 bg-[#110711] px-5 py-3 text-right min-w-[140px]">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-200">
                        เวลาที่เหลือ
                      </div>
                      <div
                        className={`font-mono-num tabular-nums text-4xl lg:text-5xl font-extrabold ${
                          snapshot.subState === 'ACTIVE' && snapshot.timerRemainingSec <= 15
                            ? 'text-[#FF4D6D]'
                            : 'text-[#FFB703]'
                        }`}
                      >
                        {snapshot.subState === 'INTRO'
                          ? `${discTotalSec}s`
                          : snapshot.isPaused
                          ? 'PAUSE'
                          : snapshot.subState === 'REVEAL'
                          ? 'DONE'
                          : `${snapshot.timerRemainingSec}s`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 180s Countdown Progress Bar */}
                <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#2a1829] border border-white/15">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      snapshot.subState === 'ACTIVE' && snapshot.timerRemainingSec <= 15
                        ? 'bg-[#FF4D6D]'
                        : 'bar-pink-gradient'
                    }`}
                    style={{
                      width: `${discTimerPct}%`,
                    }}
                  />
                </div>
              </div>

              {/* 2-Column Layout: Left Radar Chart + Right 2x2 Direction Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left Column: Real-time Room Radar Chart */}
                <div className="lg:col-span-5 rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-6 flex flex-col justify-between gap-4 shadow-2xl">
                  <div className="space-y-2">
                    <h2 className="font-display text-2xl font-extrabold text-white leading-snug">
                      กราฟเรดาร์สัดส่วนทั้งห้อง (Real-time)
                    </h2>
                    {leadingDim ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-extrabold"
                        style={{
                          backgroundColor: `${ANIMAL_META[leadingDim].color}28`,
                          color: ANIMAL_META[leadingDim].color,
                          border: `2px solid ${ANIMAL_META[leadingDim].color}`,
                        }}
                      >
                        <Crown className="h-4 w-4" />
                        นำโด่งในห้องตอนนี้: {ANIMAL_META[leadingDim].emoji} {ANIMAL_META[leadingDim].thai}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border-2 border-white/25 bg-[#110711] px-3.5 py-1.5 text-sm font-bold text-slate-200">
                        รอผลแบบทดสอบจากมือถือผู้เล่น...
                      </span>
                    )}
                  </div>

                  <div className="flex-1 flex items-center justify-center py-2">
                    <DiscRadarChart
                      scores={roomDiscScores}
                      primaryLabel={`สัดส่วนทั้งห้อง (${totalDisc} คน)`}
                      accentColor={leadingDim ? ANIMAL_META[leadingDim].color : '#00E5FF'}
                      size={320}
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-2.5 border-t-2 border-[#f4d0a4]/25 pt-3.5 text-center">
                    {(['D', 'I', 'S', 'C'] as DiscDimension[]).map((dim) => (
                      <div key={dim} className="rounded-xl border border-[#f4d0a4]/30 bg-[#110711] px-2 py-2.5">
                        <div className="text-sm font-extrabold" style={{ color: ANIMAL_META[dim].color }}>
                          {ANIMAL_META[dim].emoji} {dim}
                        </div>
                        <div className="font-mono-num tabular-nums text-base font-extrabold text-white">
                          {totalDisc > 0 ? `${roomDiscScores[dim]}%` : '0%'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right Column: 2x2 Grid of 4 Playing Styles */}
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(['D', 'I', 'S', 'C'] as DiscDimension[]).map((dim) => {
                    const info = DISC_STYLE_INFO[dim];
                    const animal = ANIMAL_META[dim];
                    const count = snapshot.discDistribution[dim];
                    const pct = totalDisc > 0 ? Math.round((count / totalDisc) * 100) : 0;
                    const isLeader = leadingDim === dim && count > 0;
                    return (
                      <div
                        key={dim}
                        className={`rounded-3xl border-2 bg-[#1d101d] p-5 flex flex-col justify-between transition-all shadow-xl ${
                          isLeader ? 'ring-2' : 'border-[#f4d0a4]/35'
                        }`}
                        style={
                          isLeader
                            ? { borderColor: animal.color, boxShadow: `0 0 28px ${animal.color}33` }
                            : undefined
                        }
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-3xl">{animal.emoji}</span>
                            <span
                              className="rounded-full px-3 py-1 text-xs font-extrabold"
                              style={{
                                backgroundColor: `${animal.color}28`,
                                color: animal.color,
                                border: `1px solid ${animal.color}88`,
                              }}
                            >
                              {animal.axis}
                            </span>
                          </div>
                          <div
                            className="mt-2.5 font-display text-xl lg:text-2xl font-extrabold leading-snug"
                            style={{ color: animal.color }}
                          >
                            {animal.thai}
                          </div>
                          <div className="mt-0.5 text-base font-bold text-white">
                            {info.thaiTitle}
                          </div>
                          <div className="mt-1 text-sm font-medium text-slate-200">{animal.motto}</div>
                        </div>

                        <div className="mt-5">
                          <div className="flex items-baseline justify-between">
                            <span className="font-display text-5xl font-extrabold tabular-nums text-white">
                              {pct}%
                            </span>
                            <span className="font-mono-num tabular-nums text-base font-bold text-slate-200">{count} คน</span>
                          </div>
                          <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-[#2a1829] border border-white/15">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${Math.max(4, pct)}%`, backgroundColor: animal.color }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {snapshot.subState === 'ACTIVE' && (
                <ArenaInstinctPulseStrip
                  discDistribution={snapshot.discDistribution}
                  discPulse={snapshot.discPulse}
                />
              )}
            </div>
          );
        })()}

        {/* ==================== STAGE: ACTIVE GAMEPLAY / REVEAL ==================== */}
        {currentPhase !== 'LOBBY' &&
          currentPhase !== 'DISC_TEST' &&
          currentPhase !== 'CHAMPION_DRAW' &&
          currentPhase !== 'CELEBRATE_REVEAL' &&
          snapshot.subState !== 'LEADERBOARD' && (
            <div className="space-y-6">
              {snapshot.subState === 'INTRO' ? (
                isFinalsPhase ? (
                  <div className="space-y-5">
                    <div className="hero-prism-bg rounded-3xl border-2 border-[#f4d0a4]/50 p-7 lg:p-8 text-center shadow-2xl">
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <span
                          className="inline-flex items-center gap-2 rounded-full border-2 px-4 py-1 text-sm font-extrabold"
                          style={{
                            borderColor: `${phaseMeta.accent}99`,
                            backgroundColor: '#110711',
                            color: phaseMeta.accent,
                          }}
                        >
                          {currentPhase === 'POSE_GAME'
                            ? '🏆 เกมตัดสินแชมป์ · 05B STRIKE A POSE'
                            : `${phaseMeta.step}. ${phaseMeta.label}`}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#f4d0a4]/55 bg-[#4a1b3d] px-4 py-1 text-sm font-extrabold text-[#f4d0a4] tabular-nums">
                          <Crown className="h-4 w-4" />
                          {stageCutoffLabel[snapshot.stageCutoff]} ({stageList.length} คน)
                        </span>
                      </div>
                      <h1 className="mt-3 font-display text-4xl lg:text-5xl font-extrabold text-balance text-white leading-tight">
                        {currentPhase === 'POSE_GAME'
                          ? 'เกมตัดสินแชมป์ · คำเฉลยจากผู้บริหาร!'
                          : phaseMeta.thaiLabel}
                      </h1>
                      <p className="mt-2.5 text-lg font-medium text-slate-100 max-w-3xl mx-auto">
                        {currentPhase === 'POSE_GAME' ? (
                          <>
                            ผู้เข้ารอบบนเวทีเตรียมโพสท่าให้ตรงกับ{' '}
                            <span className="font-extrabold text-[#FFB703]">คำเฉลยสดจากผู้บริหาร</span>{' '}
                            เพื่อคว้าแต้มตัดสิน <span className="font-extrabold text-[#06D6A0]">+1,000 คะแนน</span>! กองเชียร์โหวตและส่งของขวัญได้สดๆ!
                          </>
                        ) : (
                          <>
                            ผู้เข้ารอบบนเวทีเตรียมพร้อม! กองเชียร์ด้านล่างเวทีสามารถ{' '}
                            <span className="font-extrabold text-[#06D6A0]">โหวตเชียร์ 1 ผู้เล่นเพื่อสะสมแต้มโบนัส</span>{' '}
                            และ <span className="font-extrabold text-[#f4d0a4]">ส่งของขวัญเปย์ 🌹 ☕ 💎 👑</span>{' '}
                            ได้ทันทีบนมือถือ!
                          </>
                        )}
                      </p>
                    </div>

                    {/* Qualified Finalists Roster */}
                    <div className="rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-6 shadow-2xl space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display text-2xl font-extrabold text-[#f4d0a4] flex items-center gap-2">
                          <Trophy className="h-6 w-6 text-[#FFB703]" />
                          รายชื่อผู้เข้ารอบขึ้นเวที ({stageCutoffShort[snapshot.stageCutoff]})
                        </h2>
                        <div className="flex items-center gap-3 text-sm font-bold font-mono-num tabular-nums text-slate-200">
                          <span className="text-[#ff7597]">♥ {snapshot.audienceCheers.length} เชียร์</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#f4d0a4]">🎁 {snapshot.recentGifts?.length ?? 0} เปย์</span>
                        </div>
                      </div>

                      {stageList.length === 0 ? (
                        <div className="rounded-2xl border-2 border-dashed border-[#f4d0a4]/35 bg-[#110711] py-8 text-center text-base font-semibold text-slate-200">
                          รอคัดเลือกผู้เข้าแข่งขันขึ้นเวที...
                        </div>
                      ) : (
                        <div
                          className={`grid gap-3 ${
                            stageList.length <= 3
                              ? 'grid-cols-1 md:grid-cols-3'
                              : stageList.length <= 5
                              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5'
                              : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
                          }`}
                        >
                          {stageList.slice(0, 10).map((c) => (
                            <div
                              key={c.id}
                              className="rounded-2xl border-2 border-[#f4d0a4]/35 bg-[#110711] p-4 flex flex-col justify-between gap-2.5 shadow-lg"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono-num tabular-nums text-base font-extrabold text-[#FFB703]">
                                  #{c.rank}
                                </span>
                                <span className="font-mono-num tabular-nums text-sm font-extrabold text-[#00E5FF]">
                                  {c.score.toLocaleString()}
                                </span>
                              </div>
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="text-3xl shrink-0">{c.avatar}</span>
                                <div className="min-w-0">
                                  <div className="font-display text-lg font-extrabold text-white truncate">
                                    {c.nickname}
                                  </div>
                                  {c.fullName && (
                                    <div className="text-xs font-medium text-slate-300 truncate">
                                      {c.fullName}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10 text-xs font-mono-num tabular-nums font-extrabold">
                                <span className="text-[#06D6A0]">🗳️ {c.supporterCount} โหวต</span>
                                <span className="text-[#f4d0a4]">💎 {c.giftScore.toLocaleString()}</span>
                                {c.cheerCount > 0 && (
                                  <span className="text-[#ff7597]">♥ {c.cheerCount}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-12 text-center shadow-2xl">
                    <div
                      className="text-lg font-extrabold"
                      style={{ color: phaseMeta.accent }}
                    >
                      {phaseMeta.step}. {phaseMeta.label} · {phaseMeta.duration}
                    </div>
                    <h1 className="mt-3 font-display text-5xl lg:text-6xl font-extrabold text-balance text-white leading-tight">
                      {phaseMeta.thaiLabel}
                    </h1>
                    <p className="mt-5 text-xl font-medium text-slate-100 max-w-2xl mx-auto leading-relaxed">
                      เตรียมสมาร์ทโฟนของคุณให้พร้อม เมื่อวิทยากรกดเริ่ม ข้อคำถามจะปรากฏพร้อมกันทั้งห้อง!
                    </p>
                  </div>
                )
              ) : currentQuestion ? (
                <>
                  {/* Question Header + Giant Timer */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="lg:col-span-9">
                      <div className="flex flex-wrap items-center gap-3 text-base font-bold text-slate-200">
                        <span style={{ color: phaseMeta.accent }} className="font-extrabold">
                          {currentQuestion.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num tabular-nums text-white">
                          ข้อที่ {snapshot.questionIndex + 1} / {snapshot.totalPhaseQuestions}
                        </span>
                        {snapshot.isSuddenDeath && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-extrabold text-[#FF4D6D]">SUDDEN DEATH x1.5</span>
                          </>
                        )}
                      </div>
                      <h1 className="mt-2 font-display text-3xl lg:text-5xl font-extrabold leading-snug text-balance text-white">
                        {currentQuestion.prompt}
                      </h1>
                      {currentQuestion.subtitle && (
                        <p className="mt-2.5 text-lg lg:text-xl font-medium text-slate-100 leading-relaxed">
                          {currentQuestion.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="lg:col-span-3 flex lg:flex-col items-center lg:items-end justify-between gap-3 rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-5 shadow-xl">
                      {snapshot.subState === 'ACTIVE' && snapshot.timerTotalSec === 0 ? (
                        <div className="text-right">
                          <div className="font-display text-3xl lg:text-4xl font-extrabold text-[#FFB703]">
                            ∞ รอ Game Master
                          </div>
                          <div className="text-xs font-bold text-slate-200">ไม่จำกัดเวลา · รอคุมจังหวะ</div>
                        </div>
                      ) : (
                        <div
                          className={`font-mono-num tabular-nums text-5xl lg:text-6xl font-extrabold leading-none ${
                            snapshot.timerTotalSec > 0 &&
                            snapshot.timerRemainingSec <= 5 &&
                            snapshot.subState === 'ACTIVE'
                              ? 'text-[#FF4D6D]'
                              : 'text-[#00E5FF]'
                          }`}
                        >
                          {snapshot.subState === 'REVEAL'
                            ? 'DONE'
                            : snapshot.isPaused
                            ? 'PAUSE'
                            : `${snapshot.timerRemainingSec}s`}
                        </div>
                      )}
                      <div className="text-right">
                        <div className="font-mono-num tabular-nums text-2xl font-extrabold text-white">
                          {snapshot.questionStats.totalResponses} / {eligibleVoterCount}
                        </div>
                        <div className="text-sm font-bold text-slate-200 tabular-nums">
                          {isStageRestricted ? 'บนเวทีตอบแล้ว' : 'ตอบแล้ว'} ({responsePct}%)
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Dedicated 05B Pose Match Challenge: Compact 16:9 Side-by-Side Layout */}
                  {currentPhase === 'POSE_GAME' ? (() => {
                    const executiveCorrectId =
                      poseExecutiveOptionId ?? currentQuestion.correctOptionId ?? null;
                    const executiveOptIdx = executiveCorrectId
                      ? currentQuestion.options.findIndex((o) => o.id === executiveCorrectId)
                      : -1;
                    const executiveOpt =
                      executiveOptIdx >= 0 ? currentQuestion.options[executiveOptIdx] : null;

                    return (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                      {/* Left: Pose Match Challenge Stage Guide */}
                      <div className="lg:col-span-5 hero-prism-bg border-2 border-[#f4d0a4]/45 rounded-3xl p-4 flex flex-col justify-between gap-3 shadow-2xl">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 rounded-full border-2 border-[#FFB703]/60 bg-[#4a1b3d] px-3.5 py-1 text-xs font-extrabold text-[#FFB703]">
                            <Crown className="h-3.5 w-3.5" />
                            เกมตัดสินแชมป์ · คำเฉลยจากผู้บริหาร!
                          </span>
                          <span className="text-xs font-bold text-white">
                            ทำท่าให้เหมือนผู้บริหาร!
                          </span>
                        </div>

                        {snapshot.subState === 'REVEAL' && currentQuestion.revealImageUrl ? (
                          <div className="relative">
                            <img
                              src={currentQuestion.revealImageUrl}
                              alt="ภาพเฉลยจากผู้บริหาร"
                              className="mx-auto max-h-[265px] xl:max-h-[305px] w-full rounded-2xl border-2 border-[#06D6A0] bg-[#110711] object-contain shadow-[0_0_25px_rgba(6,214,160,0.35)]"
                            />
                            <span className="absolute top-2.5 left-2.5 rounded-full bg-[#06D6A0] px-3 py-1 text-xs font-extrabold text-[#090D16] shadow-md">
                              📸 ภาพเฉลยจากผู้บริหาร
                            </span>
                          </div>
                        ) : currentQuestion.imageUrl ? (
                          <img
                            src={currentQuestion.imageUrl}
                            alt={currentQuestion.prompt}
                            className="mx-auto max-h-[265px] xl:max-h-[305px] w-full rounded-2xl border-2 border-[#f4d0a4]/40 bg-[#110711] object-contain shadow-xl"
                          />
                        ) : (
                          <div className="flex-1 flex items-center justify-center rounded-2xl border-2 border-dashed border-[#f4d0a4]/35 bg-[#110711] min-h-[210px] text-base font-bold text-slate-200">
                            เตรียมโพสท่าตามคำเฉลยผู้บริหารบนเวที!
                          </div>
                        )}

                        {/* Executive Answer Live Status Banner */}
                        {snapshot.subState === 'REVEAL' && executiveOpt ? (
                          <div className="rounded-2xl border-2 border-[#06D6A0] bg-[#0a2920] px-4 py-3 flex items-center justify-between gap-3 shadow-[0_0_25px_rgba(6,214,160,0.3)]">
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold uppercase tracking-wider text-[#06D6A0]">
                                👔 คำเฉลยจากผู้บริหาร
                              </div>
                              <div className="font-display text-xl lg:text-2xl font-extrabold text-white truncate">
                                {executiveOpt.emoji ?? OPTION_KEYS[executiveOptIdx] ?? '★'}{' '}
                                {executiveOpt.label}
                              </div>
                            </div>
                            <span className="rounded-full bg-[#06D6A0] px-3 py-1 text-xs font-extrabold text-[#090D16] shrink-0">
                              +1,000 แต้ม
                            </span>
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-[#f4d0a4]/40 bg-[#110711]/90 px-4 py-2.5 text-center text-sm font-extrabold text-[#f4d0a4]">
                            {executiveCorrectId
                              ? '👔 ผู้บริหารเลือกท่าคำเฉลยแล้ว! เตรียมลุ้นเปิดเฉลยพร้อมกัน...'
                              : '👔 รอคำเฉลยสดจากผู้บริหารบนเวที...'}
                          </div>
                        )}
                      </div>

                      {/* Right: A/B/C/D Options (top) & Stage Contenders + Cheer/Gift Bar (bottom) */}
                      <div className="lg:col-span-7 flex flex-col gap-4">
                        {snapshot.subState !== 'MEMORY_PREVIEW' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {currentQuestion.options.map((opt, idx) => {
                              const count = snapshot.questionStats.optionCounts[opt.id] ?? 0;
                              const totalAns = Math.max(1, snapshot.questionStats.totalResponses);
                              const pct = Math.round((count / totalAns) * 100);
                              const isCorrect =
                                snapshot.subState === 'REVEAL' &&
                                executiveCorrectId === opt.id;
                              const dimmed =
                                snapshot.subState === 'REVEAL' &&
                                Boolean(executiveCorrectId) &&
                                !isCorrect;

                              return (
                                <div
                                  key={opt.id}
                                  className={`relative overflow-hidden rounded-2xl border-2 p-3.5 transition-all duration-300 shadow-lg ${
                                    isCorrect
                                      ? 'border-[#06D6A0] bg-[#0a2920] shadow-[0_0_25px_rgba(6,214,160,0.3)]'
                                      : dimmed
                                      ? 'border-slate-600 bg-[#150b15]'
                                      : 'border-[#f4d0a4]/35 bg-[#1d101d]'
                                  } ${dimmed ? 'opacity-75' : 'opacity-100'}`}
                                >
                                  {snapshot.subState === 'REVEAL' && (
                                    <div
                                      className="absolute inset-y-0 left-0 opacity-25 transition-all duration-700"
                                      style={{
                                        width: `${pct}%`,
                                        backgroundColor: isCorrect
                                          ? '#06D6A0'
                                          : OPTION_COLORS[idx % OPTION_COLORS.length],
                                      }}
                                    />
                                  )}
                                  <div className="relative flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <span
                                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-xl font-extrabold text-[#090D16] shadow-md"
                                        style={{
                                          backgroundColor: OPTION_COLORS[idx % OPTION_COLORS.length],
                                        }}
                                      >
                                        {opt.emoji ?? OPTION_KEYS[idx]}
                                      </span>
                                      <div className="min-w-0">
                                        <div className="font-display text-lg lg:text-xl font-extrabold leading-snug text-white">
                                          {opt.label}
                                        </div>
                                        {isCorrect && (
                                          <div className="text-xs font-extrabold text-[#06D6A0]">
                                            👔 คำเฉลยจากผู้บริหาร!
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    {snapshot.subState === 'REVEAL' && (
                                      <div className="text-right shrink-0">
                                        <div className="font-display text-2xl font-extrabold tabular-nums text-white">
                                          {pct}%
                                        </div>
                                        <div className="font-mono-num tabular-nums text-xs font-bold text-slate-200">
                                          {count} คน
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-2xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-3.5 space-y-2 shadow-xl">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-display text-sm font-extrabold text-[#f4d0a4] flex items-center gap-1.5">
                                <Crown className="h-4 w-4 text-[#f4d0a4]" />
                                ผู้เข้าชิงบนเวที (คะแนนสด)
                              </h3>
                              <span className="rounded-full border border-[#f4d0a4]/45 bg-[#4a1b3d] px-2.5 py-0.5 font-mono-num tabular-nums text-xs font-extrabold text-[#f4d0a4]">
                                {snapshot.stageContenders.length} คน
                              </span>
                            </div>
                            {snapshot.stageContenders.length === 0 ? (
                              <div className="rounded-xl border border-dashed border-[#f4d0a4]/30 bg-[#110711] py-3 text-center text-xs font-semibold text-slate-200">
                                รอผู้เข้าแข่งขันขึ้นเวที...
                              </div>
                            ) : (
                              <div className="space-y-1.5 max-h-[152px] overflow-y-auto pr-1">
                                {snapshot.stageContenders.map((c) => {
                                  const isAwarded = poseAwardedPlayerIds.includes(c.id);
                                  return (
                                    <div
                                      key={c.id}
                                      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 transition-all ${
                                        isAwarded
                                          ? 'border-[#06D6A0] bg-[#0a2920] shadow-[0_0_16px_rgba(6,214,160,0.28)]'
                                          : 'border-[#f4d0a4]/30 bg-[#110711]'
                                      }`}
                                    >
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="font-mono-num tabular-nums text-xs font-extrabold text-[#f4d0a4] shrink-0">
                                          #{c.rank}
                                        </span>
                                        <span className="text-base shrink-0">{c.avatar}</span>
                                        <span className="font-display text-xs font-bold text-white truncate">
                                          {c.nickname}
                                        </span>
                                        {isAwarded && (
                                          <span className="rounded-full bg-[#06D6A0] px-2 py-0.5 text-[10px] font-extrabold text-[#090D16] shrink-0">
                                            ✓ +1,000
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2 shrink-0 font-mono-num tabular-nums text-xs font-extrabold">
                                        {c.giftScore > 0 && (
                                          <span className="text-[#f4d0a4] text-[11px]">
                                            💎{c.giftScore.toLocaleString()}
                                          </span>
                                        )}
                                        <span className="text-[#00E5FF]">
                                          {c.score.toLocaleString()}
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div className="rounded-2xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-3.5 space-y-2 shadow-xl">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-display text-sm font-extrabold text-[#ff7597] flex items-center gap-1.5">
                                <Gift className="h-4 w-4 text-[#ff7597]" />
                                Live Cheer &amp; Gift
                              </h3>
                              <span className="font-mono-num tabular-nums text-xs font-bold text-[#f4d0a4]">
                                ♥ {snapshot.audienceCheers.length}
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {(() => {
                                const topGifters = (snapshot.topGifters ?? []).slice(0, 3);
                                const maxGift = Math.max(1, ...topGifters.map((x) => x.giftScoreSent));
                                return topGifters.map((g, idx) => {
                                  const giftPct = Math.max(10, Math.round((g.giftScoreSent / maxGift) * 100));
                                  return (
                                    <div
                                      key={g.id}
                                      className="rounded-lg border border-[#f4d0a4]/25 bg-[#110711] px-2.5 py-1.5 text-xs space-y-1"
                                    >
                                      <div className="flex items-center justify-between gap-1.5">
                                        <span className="font-bold text-white truncate">
                                          #{idx + 1} {g.avatar} {g.nickname}
                                          {g.lastTargetName ? ` → ${g.lastTargetName}` : ''}
                                        </span>
                                        <span className="font-mono-num tabular-nums font-extrabold text-[#f4d0a4] shrink-0">
                                          💎 {g.giftScoreSent.toLocaleString()}
                                        </span>
                                      </div>
                                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2a1829]">
                                        <div
                                          className={`h-full rounded-full transition-all duration-500 ${
                                            idx === 0 ? 'bar-gold-gradient' : 'bar-pink-gradient'
                                          }`}
                                          style={{ width: `${giftPct}%` }}
                                        />
                                      </div>
                                    </div>
                                  );
                                });
                              })()}
                              {(snapshot.topGifters ?? []).length === 0 && (
                                <div className="py-3 text-center text-xs font-medium text-slate-200">
                                  ส่ง ❤️ 🔥 👏 และ 🌹 ☕ 💎 👑 ขึ้นจอสดได้เลย!
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    );
                  })() : (
                    <>
                      {/* Visual Scenes (Challenge Mode + Crazy Choice image/video questions) */}
                      {(snapshot.phase === 'CHALLENGE_MODE' ||
                        Boolean(currentQuestion.visualSceneId) ||
                        Boolean(currentQuestion.imageUrl) ||
                        Boolean(currentQuestion.revealImageUrl) ||
                        Boolean(currentQuestion.videoUrl)) && (
                        <div className="py-2">
                          <ChallengeVisuals question={currentQuestion} subState={snapshot.subState} />
                        </div>
                      )}

                      {/* Stage Contenders + Live TikTok-Style Cheer & Gift Bar during 05A LUCKY_DRAW & 06 FINAL_BATTLE */}
                      {(snapshot.phase === 'LUCKY_DRAW' || snapshot.phase === 'FINAL_BATTLE') && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <div className="lg:col-span-7 rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-5 space-y-3 shadow-2xl">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-xl font-extrabold text-[#f4d0a4] flex items-center gap-2">
                            <Crown className="h-5 w-5 text-[#f4d0a4]" />
                            {snapshot.phase === 'LUCKY_DRAW'
                              ? snapshot.subState === 'REVEAL'
                                ? 'ผู้รอดชีวิตใบแดง · ผ่านเข้ารอบต่อไป'
                                : `ผู้เข้าแข่งขันบนเวที · ลุ้นใบแดง/ใบดำ (${stageCutoffShort[snapshot.stageCutoff]})`
                              : `ผู้เข้าชิงรอบตัดสิน · Grand Final (${stageCutoffShort[snapshot.stageCutoff]})`}
                          </h3>
                          <span className="rounded-full border-2 border-[#f4d0a4]/45 bg-[#4a1b3d] px-3 py-0.5 font-mono-num tabular-nums text-sm font-extrabold text-[#f4d0a4]">
                            {snapshot.stageContenders.length} คน
                          </span>
                        </div>
                        {snapshot.stageContenders.length === 0 ? (
                          <div className="rounded-2xl border-2 border-dashed border-[#f4d0a4]/35 bg-[#110711] py-6 text-center text-base font-semibold text-slate-200">
                            รอผู้เข้าแข่งขันขึ้นเวที...
                          </div>
                        ) : (
                          <div
                            className={`grid gap-2.5 ${
                              snapshot.stageContenders.length <= 3
                                ? 'grid-cols-1 sm:grid-cols-3'
                                : 'grid-cols-2 sm:grid-cols-3'
                            }`}
                          >
                            {snapshot.stageContenders.map((c) => (
                              <div
                                key={c.id}
                                className="flex flex-col justify-between gap-1.5 rounded-2xl border border-[#f4d0a4]/30 bg-[#110711] px-3.5 py-2.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-mono-num tabular-nums text-sm font-extrabold text-[#f4d0a4] shrink-0">
                                      #{c.rank}
                                    </span>
                                    <span className="text-xl shrink-0">{c.avatar}</span>
                                    <span className="font-display text-base font-bold text-white truncate">
                                      {c.fullName ? `${c.nickname} ${c.fullName}` : c.nickname}
                                    </span>
                                  </div>
                                  {snapshot.phase === 'FINAL_BATTLE' && (
                                    <span className="font-mono-num tabular-nums text-sm font-extrabold text-[#00E5FF] shrink-0">
                                      {c.score.toLocaleString()}
                                    </span>
                                  )}
                                </div>
                                {(c.supporterCount > 0 || c.giftScore > 0 || c.cheerCount > 0 || c.shieldActive) && (
                                  <div className="flex flex-wrap items-center gap-2 font-mono-num tabular-nums text-xs font-extrabold">
                                    {c.shieldActive && (
                                      <Shield className="h-3.5 w-3.5 text-[#00E5FF] shrink-0" />
                                    )}
                                    {c.supporterCount > 0 && (
                                      <span className="text-[#06D6A0]">🗳️ {c.supporterCount}</span>
                                    )}
                                    {c.giftScore > 0 && (
                                      <span className="text-[#f4d0a4]">💎 {c.giftScore.toLocaleString()}</span>
                                    )}
                                    {c.cheerCount > 0 && (
                                      <span className="text-[#ff7597]">♥ {c.cheerCount}</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="lg:col-span-5 rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-5 space-y-3 shadow-2xl">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-lg font-extrabold text-[#ff7597] flex items-center gap-2">
                            <Gift className="h-5 w-5 text-[#ff7597]" />
                            TikTok Live Cheer &amp; Gift Bar
                          </h3>
                          <span className="font-mono-num tabular-nums text-sm font-bold text-[#f4d0a4]">
                            ♥ {snapshot.audienceCheers.length} เชียร์
                          </span>
                        </div>
                        <div className="space-y-2.5">
                          {(() => {
                            const topGifters = (snapshot.topGifters ?? []).slice(0, 3);
                            const maxGift = Math.max(1, ...topGifters.map((x) => x.giftScoreSent));
                            return topGifters.map((g, idx) => {
                              const giftPct = Math.max(10, Math.round((g.giftScoreSent / maxGift) * 100));
                              return (
                                <div
                                  key={g.id}
                                  className="rounded-xl border border-[#f4d0a4]/30 bg-[#110711] px-3.5 py-2.5 text-sm space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-white truncate">
                                      #{idx + 1} {g.avatar} {g.nickname}
                                      {g.lastTargetName ? ` → ${g.lastTargetName}` : ''}
                                    </span>
                                    <span className="font-mono-num tabular-nums font-extrabold text-[#f4d0a4] shrink-0">
                                      💎 {g.giftScoreSent.toLocaleString()}
                                    </span>
                                  </div>
                                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#2a1829]">
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${
                                        idx === 0 ? 'bar-gold-gradient' : 'bar-pink-gradient'
                                      }`}
                                      style={{ width: `${giftPct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            });
                          })()}
                          {(snapshot.topGifters ?? []).length === 0 && (
                            <div className="py-3 text-center text-sm font-medium text-slate-200">
                              กองเชียร์ส่งหัวใจ ❤️ 🔥 👏 และของขวัญ 🌹 ☕ 💎 👑 ขึ้นจอสดได้เลย!
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Live Power-Up Feed during Final Battle */}
                  {snapshot.phase === 'FINAL_BATTLE' && snapshot.recentPowerUps.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] px-5 py-3.5 shadow-lg">
                      <Zap className="h-5 w-5 text-[#FFB703] shrink-0" />
                      <span className="text-sm font-bold text-slate-200">Power-Up ล่าสุด:</span>
                      {snapshot.recentPowerUps.slice(0, 3).map((ev) => (
                        <span
                          key={ev.id}
                          className="text-base font-extrabold"
                          style={{ color: POWER_UP_META[ev.powerUp].color }}
                        >
                          {ev.message}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Live Slido-Style Word Cloud / Open Text Wall OR 4 Choices Grid (non-POSE_GAME) */}
                  {snapshot.subState !== 'MEMORY_PREVIEW' &&
                    (currentQuestion.inputMode === 'word_cloud' ? (
                      <WordCloudWall
                        entries={snapshot.wordCloudEntries ?? []}
                        totalResponses={snapshot.questionStats.totalResponses}
                      />
                    ) : currentQuestion.inputMode === 'text' ? (
                      <div className="rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-6 min-h-[240px] flex flex-col justify-between shadow-2xl">
                        <div className="flex items-center justify-between text-sm font-extrabold uppercase tracking-wider text-[#00E5FF]">
                          <span>LIVE TEAM PULSE WALL</span>
                          <span className="font-mono-num tabular-nums text-slate-100">
                            {(snapshot.wordCloudEntries ?? []).length} คำตอบบนจอ
                          </span>
                        </div>

                        {(snapshot.wordCloudEntries ?? []).length === 0 ? (
                          <div className="py-12 text-center text-xl font-semibold text-slate-200">
                            รอคำตอบจากมือถือผู้เล่น กำลังเด้งขึ้นจอสดๆ...
                          </div>
                        ) : (
                          <div className="mt-4 flex flex-wrap items-center justify-center gap-3.5">
                            {(snapshot.wordCloudEntries ?? []).slice(-36).map((entry, idx) => {
                              const accent = CLOUD_PALETTE[idx % CLOUD_PALETTE.length];
                              return (
                                <div
                                  key={`${entry.nickname}-${idx}`}
                                  className="inline-flex items-center gap-2.5 rounded-2xl border-2 px-4 py-2.5 transition-all"
                                  style={{
                                    borderColor: accent,
                                    backgroundColor: '#110711',
                                  }}
                                >
                                  <span className="font-display text-lg lg:text-xl font-extrabold text-white">
                                    {entry.text}
                                  </span>
                                  <span
                                    className="text-sm font-bold"
                                    style={{ color: accent }}
                                  >
                                    {entry.nickname}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : snapshot.phase === 'LUCKY_DRAW' ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {currentQuestion.options.slice(0, 2).map((opt, idx) => {
                          const count = snapshot.questionStats.optionCounts[opt.id] ?? 0;
                          const totalAns = Math.max(1, snapshot.questionStats.totalResponses);
                          const pct = Math.round((count / totalAns) * 100);
                          const isRevealed = snapshot.subState === 'REVEAL';
                          const isRedCard = isRevealed && currentQuestion.correctOptionId === opt.id;
                          const cardNum = idx + 1;

                          return (
                            <div
                              key={opt.id}
                              className={`relative overflow-hidden rounded-3xl border-2 p-8 text-center transition-all duration-500 flex flex-col items-center justify-center min-h-[250px] shadow-2xl ${
                                !isRevealed
                                  ? 'hero-prism-bg border-[#f4d0a4]/55'
                                  : isRedCard
                                  ? 'border-[#ff4d6d] bg-gradient-to-br from-[#5c162b] via-[#3a122e] to-[#1d101d] shadow-[0_0_40px_rgba(255,77,109,0.4)]'
                                  : 'border-slate-500 bg-[#110711]'
                              }`}
                            >
                              {!isRevealed ? (
                                <>
                                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#f4d0a4]/60 bg-[#4a1b3d] text-5xl shadow-lg">
                                    🃏
                                  </div>
                                  <div className="mt-4 font-display text-3xl lg:text-4xl font-extrabold text-[#f4d0a4]">
                                    ไพ่ปริศนา · ใบที่ {cardNum}
                                  </div>
                                  <div className="mt-2 text-base font-bold text-white">
                                    {opt.label} · ลุ้นเปิดไพ่พร้อมกัน!
                                  </div>
                                </>
                              ) : isRedCard ? (
                                <>
                                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#ff4d6d] bg-[#4a1224] text-5xl shadow-lg">
                                    🔴
                                  </div>
                                  <div className="mt-4 font-display text-3xl lg:text-4xl font-extrabold text-white">
                                    ใบแดง (Red Card)
                                  </div>
                                  <div className="mt-1.5 text-base font-extrabold text-[#f4d0a4]">
                                    เข้ารอบต่อไป + โบนัส x2.5!
                                  </div>
                                  <div className="mt-4 inline-flex items-center gap-2 rounded-full border-2 border-[#f4d0a4]/50 bg-[#110711] px-5 py-1.5 font-mono-num tabular-nums text-base font-extrabold text-white">
                                    <span>{count} คนเลือกใบนี้</span>
                                    <span className="text-[#f4d0a4]">({pct}%)</span>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-slate-500 bg-slate-900 text-5xl">
                                    ⚫
                                  </div>
                                  <div className="mt-4 font-display text-3xl lg:text-4xl font-extrabold text-slate-100">
                                    ใบดำ (Black Card)
                                  </div>
                                  <div className="mt-1.5 text-base font-bold text-slate-200">
                                    ตกรอบ · 0 คะแนน
                                  </div>
                                  <div className="mt-4 inline-flex items-center gap-2 rounded-full border-2 border-slate-600 bg-slate-950 px-5 py-1.5 font-mono-num tabular-nums text-base font-bold text-slate-100">
                                    <span>{count} คนเลือกใบนี้</span>
                                    <span className="text-slate-200">({pct}%)</span>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {currentQuestion.options.map((opt, idx) => {
                        const count = snapshot.questionStats.optionCounts[opt.id] ?? 0;
                        const totalAns = Math.max(1, snapshot.questionStats.totalResponses);
                        const pct = Math.round((count / totalAns) * 100);
                        const hasFixedCorrect = Boolean(currentQuestion.correctOptionId);
                        const hasResponses = snapshot.questionStats.totalResponses > 0;
                        const isCorrect =
                          snapshot.subState === 'REVEAL' &&
                          (hasFixedCorrect
                            ? currentQuestion.correctOptionId === opt.id
                            : snapshot.phase === 'CRAZY_CHOICE' &&
                              hasResponses &&
                              snapshot.questionStats.majorityOptionId === opt.id);
                        const isMinorityWin =
                          snapshot.subState === 'REVEAL' &&
                          snapshot.phase === 'CRAZY_CHOICE' &&
                          hasResponses &&
                          currentQuestion.minorityBonus &&
                          snapshot.questionStats.minorityOptionId === opt.id;
                        const dimmed =
                          snapshot.subState === 'REVEAL' &&
                          snapshot.phase !== 'WARMUP' &&
                          !isCorrect &&
                          !isMinorityWin;

                        return (
                          <div
                            key={opt.id}
                            className={`relative overflow-hidden rounded-2xl border-2 p-5 sm:p-6 transition-all duration-300 shadow-lg ${
                              isCorrect
                                ? 'border-[#06D6A0] bg-[#0a2920] shadow-[0_0_25px_rgba(6,214,160,0.3)]'
                                : isMinorityWin
                                ? 'border-[#FFB703] bg-[#2b1f05] shadow-[0_0_25px_rgba(255,183,3,0.3)]'
                                : dimmed
                                ? 'border-slate-600 bg-[#150b15]'
                                : 'border-[#f4d0a4]/35 bg-[#1d101d]'
                            } ${dimmed ? 'opacity-75' : 'opacity-100'}`}
                          >
                            {/* Reveal fill bar */}
                            {snapshot.subState === 'REVEAL' && (
                              <div
                                className="absolute inset-y-0 left-0 opacity-25 transition-all duration-700"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: isCorrect
                                    ? '#06D6A0'
                                    : OPTION_COLORS[idx % OPTION_COLORS.length],
                                }}
                              />
                            )}
                            <div className="relative flex items-center justify-between gap-4">
                              <div className="flex items-center gap-4 min-w-0">
                                <span
                                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl font-display text-2xl font-extrabold text-[#090D16] shadow-md"
                                  style={{
                                    backgroundColor: OPTION_COLORS[idx % OPTION_COLORS.length],
                                  }}
                                >
                                  {opt.emoji ?? OPTION_KEYS[idx]}
                                </span>
                                {opt.imageUrl && (
                                  <img
                                    src={opt.imageUrl}
                                    alt={opt.label}
                                    className="h-20 w-36 shrink-0 rounded-xl bg-white p-1.5 object-contain"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="font-display text-2xl lg:text-3xl font-extrabold leading-snug text-white">
                                    {opt.label}
                                  </div>
                                  {isCorrect && (
                                    <div className="mt-1 text-sm font-extrabold text-[#06D6A0]">
                                      {hasFixedCorrect || snapshot.phase !== 'CRAZY_CHOICE'
                                        ? 'คำตอบที่ถูกต้อง!'
                                        : 'คำตอบเสียงส่วนใหญ่!'}
                                    </div>
                                  )}
                                  {isMinorityWin && (
                                    <div className="mt-1 text-sm font-extrabold text-[#FFB703]">
                                      Lucky Minority Bonus +500!
                                    </div>
                                  )}
                                </div>
                              </div>

                              {snapshot.subState === 'REVEAL' && (
                                <div className="text-right shrink-0">
                                  <div className="font-display text-3xl lg:text-4xl font-extrabold tabular-nums text-white">
                                    {pct}%
                                  </div>
                                  <div className="font-mono-num tabular-nums text-sm font-bold text-slate-200">
                                    {count} คน
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      </div>
                    ))}
                    </>
                  )}
                </>
              ) : null}
            </div>
          )}

        {/* ==================== STAGE: 06 CHAMPION DRAW (SUSPENSE & REVEAL) ==================== */}
        {currentPhase === 'CHAMPION_DRAW' && snapshot.subState !== 'LEADERBOARD' && (() => {
          const drawCandidates = [...stageList.slice(0, 5)].sort((a, b) =>
            a.id.localeCompare(b.id)
          );
          const activeSpotlightIdx =
            drawCandidates.length > 0 ? spotlightIdx % drawCandidates.length : 0;

          const top3Ranked =
            snapshot.topPlayers.length > 0
              ? snapshot.topPlayers.slice(0, 3)
              : stageList.slice(0, 3).map((c) => ({
                  id: c.id,
                  nickname: c.nickname,
                  fullName: c.fullName,
                  employeeId: c.employeeId,
                  avatar: c.avatar,
                  score: c.score,
                  rank: c.rank,
                  primaryStyle: 'D' as DiscDimension,
                }));

          const champFromTop =
            (championDrawWinnerId
              ? snapshot.topPlayers.find((p) => p.id === championDrawWinnerId)
              : undefined) ?? top3Ranked[0];
          const runnersUp = top3Ranked.filter((p) => p.id !== champFromTop?.id).slice(0, 2);
          const runner2 = runnersUp[0];
          const runner3 = runnersUp[1];

          return (
            <div className="space-y-6">
              {snapshot.subState === 'REVEAL' ? (
                /* ---- REVEAL: DRAMATIC #1 CHAMPION + #2 & #3 ---- */
                <div className="space-y-6">
                  <div className="hero-prism-bg rounded-3xl border-2 border-[#f4d0a4] p-7 lg:p-10 text-center shadow-[0_0_60px_rgba(244,208,164,0.35)]">
                    <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#f4d0a4] bg-[#4a1b3d] px-5 py-1.5 text-sm font-extrabold uppercase tracking-widest text-[#f4d0a4]">
                      <Trophy className="h-4 w-4 text-[#FFB703]" />
                      06 · CHAMPION REVEAL · ผู้ชนะเลิศตัวจริง!
                    </div>

                    {champFromTop ? (
                      <div className="mt-5 flex flex-col items-center">
                        <div className="relative">
                          <div className="absolute -inset-4 rounded-full bg-gradient-to-r from-[#FFB703]/40 via-[#FF4D6D]/40 to-[#00E5FF]/40 blur-2xl animate-pulse" />
                          <div className="relative flex h-32 w-32 lg:h-36 lg:w-36 items-center justify-center rounded-full border-4 border-[#f4d0a4] bg-[#110711] text-7xl shadow-2xl">
                            {champFromTop.avatar}
                          </div>
                        </div>

                        <div className="mt-4 inline-flex items-center gap-2 rounded-full bar-gold-gradient px-5 py-1 font-display text-base font-extrabold text-[#110711] shadow-lg">
                          🏆 #1 CHAMPION · แชมป์เปี้ยน Game Arena
                        </div>

                        <h1 className="mt-3 font-display text-5xl lg:text-7xl font-extrabold text-white tracking-tight text-balance leading-tight">
                          {champFromTop.nickname}
                        </h1>
                        {champFromTop.fullName && (
                          <div className="mt-1 text-xl lg:text-2xl font-bold text-slate-100">
                            {champFromTop.fullName}
                            {champFromTop.employeeId ? ` (${champFromTop.employeeId})` : ''}
                          </div>
                        )}
                        <div className="mt-4 inline-flex items-center gap-4 rounded-2xl border-2 border-[#f4d0a4]/60 bg-[#110711]/90 px-7 py-3 shadow-xl">
                          <span className="text-base font-bold text-[#f4d0a4]">คะแนนรวมสุทธิ</span>
                          <span className="font-display text-4xl lg:text-5xl font-extrabold tabular-nums text-[#FFB703]">
                            {champFromTop.score.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <h1 className="mt-4 font-display text-4xl font-extrabold text-white">
                        กำลังสรุปผลผู้ชนะเลิศ...
                      </h1>
                    )}
                  </div>

                  {/* Runners-Up #2 and #3 */}
                  {(runner2 || runner3) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl mx-auto">
                      {[
                        { place: 2, medal: '🥈', title: 'รองชนะเลิศอันดับ 1', player: runner2, accent: '#e5b887' },
                        { place: 3, medal: '🥉', title: 'รองชนะเลิศอันดับ 2', player: runner3, accent: '#ff7597' },
                      ].map((slot) =>
                        slot.player ? (
                          <div
                            key={slot.place}
                            className="rounded-3xl border-2 border-[#f4d0a4]/45 bg-[#1d101d] p-5 flex items-center justify-between gap-4 shadow-2xl"
                          >
                            <div className="flex items-center gap-4 min-w-0">
                              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#f4d0a4]/45 bg-[#110711] text-4xl">
                                {slot.player.avatar}
                              </div>
                              <div className="min-w-0">
                                <div
                                  className="text-xs font-extrabold uppercase tracking-wider"
                                  style={{ color: slot.accent }}
                                >
                                  {slot.medal} #{slot.place} · {slot.title}
                                </div>
                                <div className="mt-0.5 font-display text-2xl lg:text-3xl font-extrabold text-white truncate">
                                  {slot.player.nickname}
                                </div>
                                {slot.player.fullName && (
                                  <div className="text-sm font-semibold text-slate-200 truncate">
                                    {slot.player.fullName}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-display text-3xl font-extrabold tabular-nums text-[#00E5FF]">
                                {slot.player.score.toLocaleString()}
                              </div>
                              <div className="text-xs font-bold text-slate-300">คะแนน</div>
                            </div>
                          </div>
                        ) : null
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* ---- INTRO (MYSTERY) & ACTIVE (DRUMROLL SPOTLIGHT) ---- */
                <div className="space-y-6">
                  <div
                    className={`hero-prism-bg rounded-3xl border-2 p-7 lg:p-9 text-center shadow-2xl transition-all ${
                      snapshot.subState === 'ACTIVE'
                        ? 'border-[#FF4D6D] shadow-[0_0_55px_rgba(255,77,109,0.4)]'
                        : 'border-[#f4d0a4]/60'
                    }`}
                  >
                    <div className="inline-flex items-center gap-2 rounded-full border-2 border-[#f4d0a4]/60 bg-[#4a1b3d] px-5 py-1.5 text-sm font-extrabold uppercase tracking-wider text-[#f4d0a4]">
                      <Sparkles className="h-4 w-4 text-[#FFB703]" />
                      06 · CHAMPION SUSPENSE · ช่วงลุ้นผู้ชนะเลิศ
                    </div>
                    <h1 className="mt-3 font-display text-4xl lg:text-6xl font-extrabold text-balance text-white leading-tight">
                      {snapshot.subState === 'ACTIVE'
                        ? '🥁 กำลังลุ้นผู้ชนะเลิศ... ใครจะคว้าแชมป์?!'
                        : 'ใครจะเป็นผู้ชนะเลิศ?!'}
                    </h1>
                    <p className="mt-3 text-lg lg:text-xl font-semibold text-slate-100 max-w-3xl mx-auto">
                      {snapshot.subState === 'ACTIVE'
                        ? 'ไฟสปอตไลท์กำลังวิ่งหาแชมป์ตัวจริง! ส่งเสียงเชียร์ให้ดังที่สุดทั้งห้อง!'
                        : 'ผู้เข้าชิงทั้ง 5 คนพร้อมแล้วบนเวที · รอวิทยากรกดลุ้นผู้ชนะเลิศพร้อมกัน!'}
                    </p>
                  </div>

                  {/* Contending Finalists Mystery / Spotlight Grid (non-spoiling order, scores hidden) */}
                  {drawCandidates.length === 0 ? (
                    <div className="rounded-3xl border-2 border-dashed border-[#f4d0a4]/40 bg-[#1d101d] py-14 text-center text-xl font-bold text-slate-200">
                      รอรายชื่อผู้เข้าชิงขึ้นเวที...
                    </div>
                  ) : (
                    <div
                      className={`grid gap-4 ${
                        drawCandidates.length <= 3
                          ? 'grid-cols-1 md:grid-cols-3'
                          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5'
                      }`}
                    >
                      {drawCandidates.map((c, idx) => {
                        const isSpotlit =
                          snapshot.subState === 'ACTIVE' && idx === activeSpotlightIdx;
                        return (
                          <div
                            key={c.id}
                            className={`relative overflow-hidden rounded-3xl border-2 p-6 text-center transition-all duration-150 flex flex-col items-center justify-between gap-4 ${
                              isSpotlit
                                ? 'scale-[1.05] border-[#FFB703] bg-gradient-to-b from-[#4a1b3d] via-[#2e1026] to-[#110711] shadow-[0_0_45px_rgba(255,183,3,0.6)] z-10'
                                : snapshot.subState === 'ACTIVE'
                                ? 'border-white/15 bg-[#150b15]/90 opacity-65'
                                : 'border-[#f4d0a4]/45 bg-[#1d101d] shadow-xl'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between">
                              <span
                                className={`rounded-full px-3 py-0.5 font-mono-num text-xs font-extrabold ${
                                  isSpotlit
                                    ? 'bg-[#FFB703] text-[#110711]'
                                    : 'border border-[#f4d0a4]/40 bg-[#110711] text-[#f4d0a4]'
                                }`}
                              >
                                {isSpotlit ? '⚡ SPOTLIGHT' : 'FINALIST'}
                              </span>
                              <span className="font-mono-num text-xs font-extrabold text-slate-300">
                                ??? แต้ม
                              </span>
                            </div>

                            <div className="py-2 flex flex-col items-center">
                              <div
                                className={`flex h-24 w-24 items-center justify-center rounded-full border-2 text-5xl transition-transform ${
                                  isSpotlit
                                    ? 'border-[#FFB703] bg-[#110711] scale-110 shadow-[0_0_25px_rgba(255,183,3,0.5)]'
                                    : 'border-[#f4d0a4]/35 bg-[#110711] animate-pulse'
                                }`}
                              >
                                {c.avatar}
                              </div>
                              <div className="mt-4 font-display text-2xl font-extrabold text-white truncate max-w-full">
                                {c.nickname}
                              </div>
                              {c.fullName && (
                                <div className="mt-0.5 text-sm font-medium text-slate-200 truncate max-w-full">
                                  {c.fullName}
                                </div>
                              )}
                            </div>

                            <div className="w-full rounded-xl border border-white/10 bg-[#110711]/80 px-3 py-2 flex items-center justify-center gap-3 text-xs font-mono-num font-extrabold">
                              <span className="text-[#06D6A0]">🗳️ {c.supporterCount}</span>
                              <span className="text-[#f4d0a4]">💎 {c.giftScore.toLocaleString()}</span>
                              <span className="text-[#ff7597]">♥ {c.cheerCount}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* ==================== STAGE: LIVE LEADERBOARD & MOMENTS ==================== */}
        {snapshot.subState === 'LEADERBOARD' && snapshot.phase !== 'CELEBRATE_REVEAL' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-base font-extrabold text-[#FFB703]">LIVE LEADERBOARD</div>
                <h1 className="font-display text-4xl lg:text-5xl font-extrabold text-white leading-tight">
                  {snapshot.isFrozen
                    ? 'SCORE FREEZE — ลุ้นคะแนนรอบตัดสิน!'
                    : 'อันดับคะแนนสดทั้งสนาม'}
                </h1>
              </div>
              {snapshot.isFrozen && (
                <div className="inline-flex items-center gap-2 rounded-xl border-2 border-[#00E5FF] bg-[#08262e] px-4 py-2 text-base font-extrabold text-[#00E5FF]">
                  <Lock className="h-5 w-5" />
                  ล็อกตารางคะแนนชั่วคราว
                </div>
              )}
            </div>

            {snapshot.isFrozen ? (
              <div className="rounded-3xl border-2 border-[#f4d0a4]/50 bg-[#1d101d] p-16 text-center shadow-2xl">
                <Lock className="mx-auto h-16 w-16 text-[#f4d0a4]" />
                <h2 className="mt-4 font-display text-4xl lg:text-5xl font-extrabold text-[#f4d0a4]">
                  คะแนนถูกแช่แข็งแล้ว!
                </h2>
                <p className="mt-3 text-xl font-semibold text-white">
                  อันดับอาจพลิกได้ทุกวินาที รอวิทยากรกดเปิดเผยแชมป์พร้อมกัน
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left: Solo Stage Contenders Race */}
                <div className="lg:col-span-7 rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-6 flex flex-col justify-between shadow-2xl">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-display text-2xl lg:text-3xl font-extrabold text-[#f4d0a4]">
                        Solo Individual Ranking
                      </h2>
                      <span className="rounded-full border-2 border-[#f4d0a4]/50 bg-[#4a1b3d] px-3.5 py-1 text-sm font-extrabold text-[#f4d0a4] tabular-nums">
                        {stageCutoffShort[snapshot.stageCutoff]} ({stageList.length} คน)
                      </span>
                    </div>
                    <div className="mt-5 space-y-3.5">
                      {stageList.slice(0, 10).map((c) => {
                        const pct = Math.max(8, Math.round((c.score / maxContenderScore) * 100));
                        const isTop3 = c.rank <= 3;
                        const rankColor =
                          c.rank === 1
                            ? '#f4d0a4'
                            : c.rank === 2
                            ? '#e5b887'
                            : c.rank === 3
                            ? '#d49b6a'
                            : '#ff7597';
                        return (
                          <div key={c.id} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className="font-mono-num tabular-nums text-lg font-extrabold w-10 shrink-0"
                                  style={{ color: rankColor }}
                                >
                                  #{c.rank}
                                </span>
                                <span className="text-2xl shrink-0">{c.avatar}</span>
                                <span className="font-display text-xl font-extrabold truncate text-white">
                                  {c.nickname}
                                </span>
                                {c.savedByAudience && (
                                  <span className="rounded-full bg-[#3b2905] border border-[#FFB703] px-2.5 py-0.5 text-xs font-extrabold text-[#FFB703] shrink-0">
                                    Golden Save
                                  </span>
                                )}
                                {c.shieldActive && (
                                  <Shield className="h-4 w-4 text-[#f4d0a4] shrink-0" />
                                )}
                                {c.supporterCount > 0 && (
                                  <span className="text-sm font-extrabold font-mono-num tabular-nums text-[#06D6A0] shrink-0">
                                    🗳️ {c.supporterCount}
                                  </span>
                                )}
                                {c.giftScore > 0 && (
                                  <span className="text-sm font-extrabold font-mono-num tabular-nums text-[#f4d0a4] shrink-0">
                                    💎 {c.giftScore.toLocaleString()}
                                  </span>
                                )}
                                {c.cheerCount > 0 && (
                                  <span className="text-sm font-extrabold font-mono-num tabular-nums text-[#ff7597] shrink-0">
                                    ♥ {c.cheerCount}
                                  </span>
                                )}
                              </div>
                              <div className="font-display text-2xl font-extrabold tabular-nums text-white shrink-0">
                                {c.score.toLocaleString()}
                              </div>
                            </div>
                            <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#2a1829] border border-white/15">
                              <div
                                className={`h-full rounded-full transition-all duration-700 ${
                                  isTop3 ? 'bar-gold-gradient' : 'bar-pink-gradient'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                      {stageList.length === 0 && (
                        <div className="py-10 text-center text-base font-semibold text-slate-200">
                          ยังไม่มีคะแนนสะสมในห้องนี้
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Live Audience Vote & Top Supporters */}
                <div className="lg:col-span-5 rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-6 flex flex-col justify-between gap-6 shadow-2xl">
                  {/* Live Audience Vote Bar */}
                  {snapshot.audienceVote ? (
                    <div className="rounded-2xl border-2 border-[#f4d0a4]/40 bg-[#110711] p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-[#f4d0a4]">
                          AUDIENCE LIVE VOTE
                        </span>
                        <span
                          className={`rounded-full px-3 py-0.5 text-xs font-extrabold ${
                            snapshot.audienceVote.active
                              ? 'bg-[#0a2920] border border-[#06D6A0] text-[#06D6A0]'
                              : 'bg-[#2a1829] border border-white/30 text-white'
                          }`}
                        >
                          {snapshot.audienceVote.active ? 'กำลังโหวตสด' : 'ประกาศผลแล้ว'}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-extrabold text-white">
                        {snapshot.audienceVote.title}
                      </h3>
                      <div className="space-y-2.5">
                        {snapshot.audienceVote.options.map((opt) => {
                          const totalVotes = snapshot.audienceVote!.options.reduce(
                            (s, o) => s + o.count,
                            0
                          );
                          const pct =
                            totalVotes > 0 ? Math.round((opt.count / totalVotes) * 100) : 0;
                          const isWinner = snapshot.audienceVote?.winnerOptionId === opt.id;
                          return (
                            <div key={opt.id} className="space-y-1">
                              <div className="flex items-center justify-between text-sm sm:text-base">
                                <span className={isWinner ? 'font-extrabold text-[#f4d0a4]' : 'font-bold text-white'}>
                                  {isWinner ? '👑 ' : ''}
                                  {opt.label}
                                </span>
                                <span className="font-mono-num tabular-nums font-extrabold text-[#f4d0a4]">
                                  {opt.count} ({pct}%)
                                </span>
                              </div>
                              <div className="h-3 w-full overflow-hidden rounded-full bg-[#2a1829]">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    isWinner ? 'bar-gold-gradient' : 'bar-pink-gradient'
                                  }`}
                                  style={{
                                    width: `${pct}%`,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border-2 border-[#f4d0a4]/30 bg-[#110711] p-5 text-center space-y-1.5">
                      <Heart className="h-7 w-7 text-[#ff7597] mx-auto" />
                      <div className="font-display text-lg font-extrabold text-white">
                        พลังเชียร์จากกองเชียร์ด้านล่างเวที
                      </div>
                      <div className="text-sm font-medium text-slate-200">
                        ส่งอิโมจิเชียร์และทายแชมป์ได้สดๆ จากมือถือ
                      </div>
                    </div>
                  )}

                  {/* Live TikTok-Style Gift Ranking Bar */}
                  <div className="border-t-2 border-[#f4d0a4]/25 pt-4">
                    <h3 className="font-display text-lg font-extrabold flex items-center gap-2 text-[#ff7597]">
                      <Gift className="h-5 w-5 text-[#ff7597]" />
                      สายเปย์ยอดเยี่ยม (Live Gift Ranking)
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {(() => {
                        const topGifters = (snapshot.topGifters ?? []).slice(0, 4);
                        const maxGift = Math.max(1, ...topGifters.map((x) => x.giftScoreSent));
                        return topGifters.map((g, idx) => {
                          const giftPct = Math.max(10, Math.round((g.giftScoreSent / maxGift) * 100));
                          return (
                            <div
                              key={g.id}
                              className="rounded-xl border border-[#f4d0a4]/30 bg-[#110711] px-3.5 py-2.5 text-sm space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono-num tabular-nums font-extrabold text-[#ff7597]">#{idx + 1}</span>
                                  <span className="text-lg">{g.avatar}</span>
                                  <span className="font-bold text-white truncate">
                                    {g.nickname} {g.fullName || ''}
                                  </span>
                                  {g.lastTargetName && (
                                    <span className="text-xs font-semibold text-slate-200 truncate">
                                      → {g.lastTargetName}
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono-num tabular-nums font-extrabold text-[#f4d0a4] shrink-0">
                                  💎 {g.giftScoreSent.toLocaleString()}
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-[#2a1829]">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    idx === 0 ? 'bar-gold-gradient' : 'bar-pink-gradient'
                                  }`}
                                  style={{ width: `${giftPct}%` }}
                                />
                              </div>
                            </div>
                          );
                        });
                      })()}
                      {(snapshot.topGifters ?? []).length === 0 && (
                        <div className="py-3 text-center text-sm font-medium text-slate-200">
                          รอของขวัญเชียร์จากผู้ชมด้านล่างเวที (🌹 ☕ 💎 👑)
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Top Supporters */}
                  <div className="border-t-2 border-[#f4d0a4]/25 pt-4">
                    <h3 className="font-display text-lg font-extrabold flex items-center gap-2 text-white">
                      <Crown className="h-5 w-5 text-[#FFB703]" />
                      Top Supporters (ทายแชมป์)
                    </h3>
                    <div className="mt-2 divide-y divide-white/15">
                      {snapshot.topSupporters.slice(0, 4).map((sup, idx) => (
                        <div
                          key={sup.id}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono-num tabular-nums text-sm font-extrabold text-[#FFB703]">
                              #{idx + 1}
                            </span>
                            <span className="text-xl">{sup.avatar}</span>
                            <div className="min-w-0">
                              <div className="font-bold text-base text-white truncate">
                                {sup.nickname}
                              </div>
                              <div className="text-xs font-medium text-slate-200 truncate">
                                เชียร์ {sup.backedPlayerName}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono-num tabular-nums text-base font-extrabold text-[#06D6A0] shrink-0">
                            +{sup.supporterScore}
                          </span>
                        </div>
                      ))}
                      {snapshot.topSupporters.length === 0 && (
                        <div className="py-6 text-center text-sm font-medium text-slate-200">
                          รอกองเชียร์เลือกเชียร์ผู้เข้าแข่งขันบนเวที
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4 Leaderboard Moments Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MomentCard
                icon={<Zap className="h-5 w-5 text-[#FFB703]" />}
                title="Fastest Player"
                player={snapshot.moments.fastestPlayer}
              />
              <MomentCard
                icon={<TrendingUp className="h-5 w-5 text-[#FF4D6D]" />}
                title="Biggest Climber"
                player={snapshot.moments.biggestClimber}
              />
              <MomentCard
                icon={<Target className="h-5 w-5 text-[#00E5FF]" />}
                title="Most Accurate"
                player={snapshot.moments.mostAccurate}
              />
              <MomentCard
                icon={<Sparkles className="h-5 w-5 text-[#06D6A0]" />}
                title="Lucky Player"
                player={snapshot.moments.luckyPlayer}
              />
            </div>
          </div>
        )}

        {/* ==================== STAGE: FINALE PODIUM & DISC REVEAL ==================== */}
        {snapshot.phase === 'CELEBRATE_REVEAL' && (
          <div className="space-y-8">
            <div className="hero-prism-bg border-2 border-[#f4d0a4]/50 rounded-3xl p-6 sm:p-8 text-center shadow-2xl">
              <div className="inline-flex items-center gap-2.5 rounded-full border-2 border-[#f4d0a4]/50 bg-[#4a1b3d] px-4 py-1.5 text-sm font-extrabold text-[#f4d0a4]">
                <GeniMascot size={26} />
                07. CELEBRATE · WINNER &amp; DISC REVEAL
              </div>
              <h1 className="mt-3 font-display text-4xl lg:text-6xl font-extrabold text-balance text-white leading-tight">
                ขอแสดงความยินดีกับแชมป์ Game Arena!
              </h1>
              {snapshot.topPlayers[0] && (
                <p className="mt-3 font-display text-2xl lg:text-3xl font-extrabold text-[#f4d0a4] tabular-nums">
                  แชมป์ Solo Arena: {snapshot.topPlayers[0].avatar}{' '}
                  {snapshot.topPlayers[0].nickname} (
                  {snapshot.topPlayers[0].score.toLocaleString()} คะแนน)
                </p>
              )}
            </div>

            {/* Top 3 Podium */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end max-w-4xl mx-auto">
              {[snapshot.topPlayers[1], snapshot.topPlayers[0], snapshot.topPlayers[2]].map(
                (p, visualIdx) => {
                  const place = visualIdx === 0 ? 2 : visualIdx === 1 ? 1 : 3;
                  return (
                    <div
                      key={place}
                      className={`rounded-3xl border-2 bg-[#1d101d] p-6 text-center shadow-2xl ${
                        place === 1
                          ? 'md:py-10 border-[#f4d0a4] shadow-[0_20px_50px_-20px_rgba(244,208,164,0.45)]'
                          : 'border-[#f4d0a4]/40'
                      }`}
                    >
                      <div
                        className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl font-display text-2xl font-extrabold text-[#110711] shadow-md ${
                          place === 1 || place === 2 ? 'bar-gold-gradient' : 'bar-pink-gradient text-white'
                        }`}
                      >
                        {place === 1 ? <Trophy className="h-7 w-7" /> : `#${place}`}
                      </div>
                      {p ? (
                        <>
                          <div className="mt-4 text-5xl">{p.avatar}</div>
                          <div className="mt-2 font-display text-2xl lg:text-3xl font-extrabold truncate text-white">
                            {p.nickname}
                          </div>
                          <div className="mt-1 text-sm font-bold text-slate-100">
                            {(ANIMAL_META[p.primaryStyle] ?? ANIMAL_META.D).emoji}{' '}
                            {p.animalThai ?? (ANIMAL_META[p.primaryStyle] ?? ANIMAL_META.D).thai} (
                            {p.focusAxis ?? (ANIMAL_META[p.primaryStyle] ?? ANIMAL_META.D).axis})
                          </div>
                          <div className="mt-3 font-display text-3xl lg:text-4xl font-extrabold tabular-nums text-[#f4d0a4]">
                            {p.score.toLocaleString()}
                          </div>
                        </>
                      ) : (
                        <div className="mt-6 text-base font-semibold text-slate-200">รอผู้ชนะ</div>
                      )}
                    </div>
                  );
                }
              )}
            </div>

            {/* Top 10 Winners (อันดับ 1–10) + 2 Supporter Awards */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Top 10 Winners */}
              <div className="lg:col-span-7 rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl lg:text-3xl font-extrabold flex items-center gap-2 text-[#f4d0a4]">
                    <Trophy className="h-6 w-6" />
                    ทำเนียบผู้ชนะ Top 10 Winners (อันดับ 1–10)
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(snapshot.top10Winners && snapshot.top10Winners.length > 0
                    ? snapshot.top10Winners
                    : snapshot.topPlayers.slice(0, 10).map((p) => ({
                        rank: p.rank,
                        id: p.id,
                        nickname: p.nickname,
                        fullName: p.fullName,
                        employeeId: p.employeeId,
                        avatar: p.avatar,
                        score: p.score,
                        primaryStyle: p.primaryStyle,
                      }))
                  ).map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-[#f4d0a4]/30 bg-[#110711] px-4 py-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-num tabular-nums text-sm font-extrabold text-[#FFB703] w-7 shrink-0">
                          #{w.rank}
                        </span>
                        <span className="text-2xl shrink-0">{w.avatar}</span>
                        <div className="min-w-0">
                          <div className="font-display text-base font-bold text-white truncate">
                            {w.nickname} {w.fullName || ''}
                          </div>
                          <div className="text-xs font-medium text-slate-200 truncate">
                            {w.employeeId ? `รหัส ${w.employeeId} · ` : ''}
                            {(ANIMAL_META[w.primaryStyle] ?? ANIMAL_META.D).emoji}{' '}
                            {(ANIMAL_META[w.primaryStyle] ?? ANIMAL_META.D).thai}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num tabular-nums text-base font-extrabold text-[#00E5FF] shrink-0">
                        {w.score.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 1 Fan Favorite Award + 2 Supporter Awards */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="flex-1 rounded-3xl border-2 border-[#ff7597]/60 bg-gradient-to-br from-[#4a1b3d] to-[#1d101d] p-5 flex flex-col justify-center shadow-xl">
                  <div className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#ff7597]">
                    <Heart className="h-4 w-4" />
                    FAN FAVORITE AWARD · ขวัญใจแฟนๆ
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-extrabold text-white">
                    MVP ขวัญใจมหาชน (Top 10)
                  </h3>
                  {snapshot.fanFavoriteWinner ? (
                    <div className="mt-3 flex items-center gap-3.5 rounded-2xl border border-[#f4d0a4]/35 bg-[#110711] p-4">
                      <span className="text-4xl">{snapshot.fanFavoriteWinner.avatar}</span>
                      <div className="min-w-0">
                        <div className="font-display text-xl font-extrabold text-white truncate">
                          {snapshot.fanFavoriteWinner.nickname}{' '}
                          {snapshot.fanFavoriteWinner.fullName || ''}
                        </div>
                        <div className="text-sm text-[#ff7597] font-bold tabular-nums">
                          ♥ {snapshot.fanFavoriteWinner.cheerCount} เชียร์ · 💎{' '}
                          {snapshot.fanFavoriteWinner.giftScore.toLocaleString()} ของขวัญ (รวม{' '}
                          {snapshot.fanFavoriteWinner.totalLove.toLocaleString()})
                        </div>
                        {snapshot.fanFavoriteWinner.employeeId && (
                          <div className="text-xs font-mono-num tabular-nums text-slate-200">
                            รหัสพนักงาน {snapshot.fanFavoriteWinner.employeeId}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 text-base font-medium text-slate-200">
                      รอผลสรุปผู้ที่ได้กำลังใจ/ของขวัญเชียร์สูงสุดใน Top 10
                    </div>
                  )}
                </div>

                <div className="flex-1 rounded-3xl border-2 border-[#f4d0a4]/60 bg-gradient-to-br from-[#4a1b3d] to-[#1d101d] p-5 flex flex-col justify-center shadow-xl">
                  <div className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#f4d0a4]">
                    <Crown className="h-4 w-4" />
                    SUPPORTER AWARD #1
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-extrabold text-white">
                    รางวัล Vote แม่นยำ (ทายแชมป์)
                  </h3>
                  {snapshot.bestPredictorWinner ? (
                    <div className="mt-4 flex items-center gap-3.5 rounded-2xl border border-[#f4d0a4]/35 bg-[#110711] p-4">
                      <span className="text-4xl">{snapshot.bestPredictorWinner.avatar}</span>
                      <div className="min-w-0">
                        <div className="font-display text-xl font-extrabold text-white truncate">
                          {snapshot.bestPredictorWinner.nickname}{' '}
                          {snapshot.bestPredictorWinner.fullName || ''}
                        </div>
                        <div className="text-sm text-[#06D6A0] font-bold tabular-nums">
                          เชียร์ {snapshot.bestPredictorWinner.backedPlayerName} · +{snapshot.bestPredictorWinner.supporterScore} คะแนน
                        </div>
                        {snapshot.bestPredictorWinner.employeeId && (
                          <div className="text-xs font-mono-num tabular-nums text-slate-200">
                            รหัสพนักงาน {snapshot.bestPredictorWinner.employeeId}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 text-base font-medium text-slate-200">รอผลสรุปกองเชียร์ที่ทายแชมป์</div>
                  )}
                </div>

                <div className="flex-1 rounded-3xl border-2 border-[#ff7597]/60 bg-gradient-to-br from-[#4a1b2d] to-[#1d101d] p-6 flex flex-col justify-center shadow-xl">
                  <div className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#ff7597]">
                    <Gift className="h-4 w-4" />
                    SUPPORTER AWARD #2
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-extrabold text-white">
                    รางวัลสายเปย์ยอดเยี่ยม (MVP)
                  </h3>
                  {snapshot.mvpGifterWinner ? (
                    <div className="mt-4 flex items-center gap-3.5 rounded-2xl border border-[#f4d0a4]/35 bg-[#110711] p-4">
                      <span className="text-4xl">{snapshot.mvpGifterWinner.avatar}</span>
                      <div className="min-w-0">
                        <div className="font-display text-xl font-extrabold text-white truncate">
                          {snapshot.mvpGifterWinner.nickname}{' '}
                          {snapshot.mvpGifterWinner.fullName || ''}
                        </div>
                        <div className="text-sm text-[#FFB703] font-bold tabular-nums">
                          พลังเปย์รวม {snapshot.mvpGifterWinner.giftScoreSent.toLocaleString()} แต้ม
                        </div>
                        {snapshot.mvpGifterWinner.employeeId && (
                          <div className="text-xs font-mono-num tabular-nums text-slate-200">
                            รหัสพนักงาน {snapshot.mvpGifterWinner.employeeId}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 text-base font-medium text-slate-200">รอผลสรุปผู้ส่งของขวัญสูงสุด</div>
                  )}
                </div>
              </div>
            </div>

            {/* Room-wide Hybrid DISC & Team Chemistry Reveal */}
            <div className="rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-6 space-y-5 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-extrabold uppercase tracking-wider text-[#00E5FF]">
                    HYBRID DISC &amp; TEAM CHEMISTRY REVEAL
                  </div>
                  <h2 className="mt-0.5 font-display text-2xl lg:text-3xl font-extrabold text-white">
                    {snapshot.discPulse?.roomInstinctHeadline ??
                      'สัดส่วนสไตล์พฤติกรรม DISC (D · I · S · C) ของทั้งห้อง'}
                  </h2>
                </div>
                <span className="text-sm font-bold text-slate-200">
                  ผู้เข้าร่วมทุกคนสามารถดาวน์โหลดการ์ดตัวตน DISC 4 ทิศได้บนมือถือตอนนี้
                </span>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {(['D', 'I', 'S', 'C'] as DiscDimension[]).map((dim) => {
                  const info = DISC_STYLE_INFO[dim];
                  const animal = ANIMAL_META[dim];
                  const count =
                    snapshot.discPulse?.telemetryAnimalCounts?.[dim] ??
                    snapshot.discDistribution[dim];
                  const total = snapshot.discPulse?.telemetryAnimalCounts
                    ? Object.values(snapshot.discPulse.telemetryAnimalCounts).reduce(
                        (a, b) => a + b,
                        0
                      )
                    : totalDisc;
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div
                      key={dim}
                      className="rounded-2xl border border-[#f4d0a4]/30 bg-[#110711] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-3xl">{animal.emoji}</span>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs font-extrabold"
                          style={{ backgroundColor: `${animal.color}28`, color: animal.color }}
                        >
                          {animal.axis}
                        </span>
                      </div>
                      <div
                        className="mt-2 font-display text-xl font-extrabold"
                        style={{ color: animal.color }}
                      >
                        {animal.thai}
                      </div>
                      <div className="text-sm font-medium text-slate-200">{animal.motto}</div>
                      <div className="mt-3 flex items-baseline justify-between">
                        <span className="font-display text-4xl font-extrabold tabular-nums text-white">
                          {pct}%
                        </span>
                        <span className="font-mono-num tabular-nums text-sm font-bold text-slate-200">{count} คน</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {snapshot.discPulse && (
                <div className="rounded-2xl border-2 border-[#f4d0a4]/35 bg-[#110711] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="text-base font-medium text-white">
                    <span className="font-extrabold text-[#00E5FF]">Team Chemistry Cue: </span>
                    {snapshot.discPulse.facilitatorCue}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm font-bold font-mono-num tabular-nums text-slate-100">
                    <span>
                      ความเร็วเฉลี่ย{' '}
                      <strong className="text-white">
                        {snapshot.discPulse.avgReactionMs > 0
                          ? `${(snapshot.discPulse.avgReactionMs / 1000).toFixed(2)}s`
                          : '—'}
                      </strong>
                    </span>
                    <span>
                      ตัดสินใจไว{' '}
                      <strong className="text-[#FF4D6D]">
                        {Math.round(snapshot.discPulse.fastDecisionRatio * 100)}%
                      </strong>
                    </span>
                    <span>
                      Risk {snapshot.discPulse.riskPowerUpCount} · Shield{' '}
                      {snapshot.discPulse.shieldPowerUpCount}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Live Floating Gifts & Cheer Emojis Overlay (TTL auto-dismiss) */}
      {(floatingGifts.length > 0 || floatingCheers.length > 0) && (
        <div className="pointer-events-none fixed bottom-5 right-5 z-30 flex flex-col items-end gap-2 max-w-sm">
          {floatingGifts.map((gift) => {
            const gMeta = GIFT_META[gift.giftType];
            return (
              <div
                key={gift.id}
                className="inline-flex items-center gap-2 rounded-full border-2 border-[#f4d0a4]/60 bg-[#1d101d] px-4 py-2 text-sm shadow-2xl"
              >
                <span className="text-xl">{gMeta.emoji}</span>
                <span className="font-extrabold text-white truncate max-w-[110px]">
                  {gift.senderName}
                </span>
                <span className="font-bold text-[#00E5FF] truncate max-w-[100px]">
                  → {gift.targetPlayerName}
                </span>
                <span className="font-mono-num tabular-nums font-extrabold text-[#FFB703]">
                  +{gift.points}
                </span>
              </div>
            );
          })}
          {floatingCheers.map((cheer) => (
            <div
              key={cheer.id}
              className="inline-flex items-center gap-2 rounded-full border-2 border-[#f4d0a4]/35 bg-[#1d101d] px-4 py-2 text-sm shadow-xl"
            >
              <span className="text-xl">{cheer.emoji}</span>
              <span className="font-extrabold text-white truncate max-w-[120px]">
                {cheer.senderName}
              </span>
              {cheer.targetPlayerName && (
                <span className="font-bold text-[#00E5FF] truncate max-w-[110px]">
                  → {cheer.targetPlayerName}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {/* Game Master Quick Control Dock (Fullscreen-friendly) */}
      {isController && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2">
          {dockVisible ? (
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[rgba(244,208,164,0.2)] bg-[#110711]/92 backdrop-blur-xl px-3 py-2 shadow-2xl">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-bold rounded-lg ${
                  status === 'connected'
                    ? 'text-[#06D6A0]'
                    : 'text-[#FFB703]'
                }`}
                title={status === 'connected' ? 'เชื่อมต่อสดแล้ว' : 'กำลังเชื่อมต่อ...'}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    status === 'connected'
                      ? 'bg-[#06D6A0] animate-pulse'
                      : 'bg-[#FFB703] animate-ping'
                  }`}
                />
                {status === 'connected' ? 'LIVE' : 'SYNC'}
              </span>
              {currentPhase === 'CHAMPION_DRAW' ? (
                <>
                  {snapshot.subState === 'INTRO' || snapshot.subState === 'LEADERBOARD' ? (
                    <button
                      type="button"
                      disabled={status !== 'connected'}
                      onClick={() =>
                        sendHostCommand('host_trigger_champion_draw', { action: 'START' })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bar-gold-gradient px-4 py-2 text-xs font-extrabold text-[#110711] shadow-lg hover:opacity-90 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                    >
                      🎰 กดลุ้นผู้ชนะเลิศ!
                    </button>
                  ) : snapshot.subState === 'ACTIVE' ? (
                    <button
                      type="button"
                      disabled={status !== 'connected'}
                      onClick={() =>
                        sendHostCommand('host_trigger_champion_draw', { action: 'REVEAL' })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF4D6D] px-4 py-2 text-xs font-extrabold text-white shadow-lg hover:opacity-90 disabled:opacity-45 cursor-pointer whitespace-nowrap animate-pulse"
                    >
                      🏆 เปิดเผยแชมป์ #1!
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={status !== 'connected'}
                      onClick={() =>
                        sendHostCommand('SET_PHASE', { phase: 'CELEBRATE_REVEAL' })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#06D6A0] px-4 py-2 text-xs font-extrabold text-[#090D16] hover:opacity-90 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      ไปหน้าฉลองแชมป์ (07)
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={
                      status !== 'connected' ||
                      currentPhase === 'CELEBRATE_REVEAL' ||
                      snapshot.subState === 'ACTIVE' ||
                      snapshot.subState === 'MEMORY_PREVIEW'
                    }
                    onClick={() =>
                      currentPhase === 'LOBBY'
                        ? sendHostCommand('SET_PHASE', { phase: 'WARMUP' })
                        : sendHostCommand('START_QUESTION')
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#06D6A0] px-3 py-2 text-xs font-extrabold text-[#090D16] hover:opacity-90 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {snapshot.subState === 'ACTIVE' || snapshot.subState === 'MEMORY_PREVIEW'
                      ? 'กำลังเปิดตอบ'
                      : 'เริ่มข้อนี้'}
                  </button>
                  <button
                    type="button"
                    disabled={
                      status !== 'connected' ||
                      currentPhase === 'LOBBY' ||
                      currentPhase === 'CELEBRATE_REVEAL' ||
                      (snapshot.subState !== 'ACTIVE' &&
                        snapshot.subState !== 'MEMORY_PREVIEW' &&
                        snapshot.subState !== 'LOCKED')
                    }
                    onClick={() => sendHostCommand('LOCK_AND_REVEAL')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFB703] px-3 py-2 text-xs font-extrabold text-[#090D16] hover:opacity-90 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    เฉลยคำตอบ
                  </button>
                  <button
                    type="button"
                    disabled={
                      status !== 'connected' ||
                      currentPhase === 'LOBBY' ||
                      currentPhase === 'CELEBRATE_REVEAL' ||
                      snapshot.subState === 'LEADERBOARD'
                    }
                    onClick={() => sendHostCommand('SHOW_LEADERBOARD')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    <Trophy className="h-3.5 w-3.5 text-[#FFB703]" />
                    Leaderboard
                  </button>
                  <button
                    type="button"
                    disabled={status !== 'connected' || currentPhase === 'CELEBRATE_REVEAL'}
                    onClick={() =>
                      currentPhase === 'LOBBY'
                        ? sendHostCommand('SET_PHASE', { phase: 'WARMUP' })
                        : sendHostCommand('NEXT_QUESTION')
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#00E5FF] px-3 py-2 text-xs font-extrabold text-[#090D16] hover:opacity-90 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    ข้อ / ด่านถัดไป
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap"
                title={isFullscreen ? 'ออกจากเต็มจอ' : 'ขยายเต็มจอ'}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setDockVisible(false)}
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
                title="ซ่อนแถบควบคุม"
              >
                <EyeOff className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setDockVisible(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(244,208,164,0.2)] bg-[#110711]/85 backdrop-blur-md px-3.5 py-2 text-xs font-bold text-[#f4d0a4] shadow-lg hover:bg-[#1d101d] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              แถบคุม GM
            </button>
          )}
        </div>
      )}
    </div>
  );
};

const MomentCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  player: { nickname: string; teamId: string; value: string } | null;
}> = ({ icon, title, player }) => {
  return (
    <div className="rounded-2xl border-2 border-[#f4d0a4]/35 bg-[#1d101d] p-4 flex items-center gap-3.5 shadow-lg">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-[#110711]">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-bold text-slate-200">{title}</div>
        {player ? (
          <>
            <div className="font-display text-xl font-extrabold truncate text-white">
              {player.nickname}
            </div>
            <div className="text-sm font-extrabold font-mono-num tabular-nums text-[#00E5FF]">
              {player.value}
            </div>
          </>
        ) : (
          <div className="text-sm font-medium text-slate-200">รอสถิติรอบถัดไป</div>
        )}
      </div>
    </div>
  );
};

const CLOUD_PALETTE = ['#00E5FF', '#FFB703', '#FF4D6D', '#06D6A0', '#9B5DE5', '#38BDF8'];

const WordCloudWall: React.FC<{
  entries: Array<{ text: string; nickname: string; teamId: string }>;
  totalResponses: number;
}> = ({ entries, totalResponses }) => {
  const { items, maxCount, minCount } = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>();
    for (const e of entries) {
      const raw = e.text.trim();
      if (!raw) continue;
      const key = raw.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { label: raw, count: 1 });
      }
    }
    const sorted = Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 45);

    // Arrange highest-frequency words in the center (Slido-style organic cloud)
    const left: typeof sorted = [];
    const right: typeof sorted = [];
    sorted.forEach((item, idx) => {
      if (idx % 2 === 0) left.push(item);
      else right.push(item);
    });
    const centered = [...left.reverse(), ...right];
    const maxC = sorted[0]?.count ?? 1;
    const minC = sorted[sorted.length - 1]?.count ?? 1;
    return { items: centered, maxCount: maxC, minCount: minC };
  }, [entries]);

  return (
    <div className="rounded-3xl border-2 border-[#f4d0a4]/40 bg-[#1d101d] p-6 lg:p-8 min-h-[260px] flex flex-col justify-between shadow-2xl">
      <div className="flex items-center justify-between text-sm font-extrabold uppercase tracking-wider text-[#00E5FF]">
        <span>SLIDO-STYLE LIVE WORD CLOUD</span>
        <span className="rounded-full border border-white/25 bg-[#110711] px-3.5 py-1 font-mono-num tabular-nums text-slate-100">
          {totalResponses || entries.length} คำตอบ · {items.length} คำ
        </span>
      </div>

      {items.length === 0 ? (
        <div className="py-16 text-center text-xl font-semibold text-slate-200">
          พิมพ์คำตอบจากมือถือได้เลย ยิ่งตอบซ้ำคำยิ่งใหญ่บนจอ!
        </div>
      ) : (
        <div className="my-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 leading-none">
          {items.map((item, idx) => {
            const ratio =
              maxCount === minCount
                ? 1
                : (item.count - minCount) / (maxCount - minCount);
            const fontSizeRem = (1.5 + ratio * 2.65).toFixed(2);
            const color = CLOUD_PALETTE[idx % CLOUD_PALETTE.length];
            const isTop = item.count === maxCount && item.count > 1;
            return (
              <span
                key={item.label}
                className="inline-flex items-baseline gap-1.5 rounded-2xl px-3.5 py-1.5 font-display font-extrabold transition-all duration-300"
                style={{
                  fontSize: `${fontSizeRem}rem`,
                  color,
                  backgroundColor: isTop ? `${color}22` : 'transparent',
                  textShadow: isTop ? `0 0 24px ${color}44` : undefined,
                }}
              >
                <span>{item.label}</span>
                {item.count > 1 && (
                  <span className="font-mono-num tabular-nums text-sm font-extrabold text-slate-100">
                    ×{item.count}
                  </span>
                )}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};

const ArenaInstinctPulseStrip: React.FC<{
  discDistribution: Record<DiscDimension, number>;
  discPulse?: LiveRoomDiscPulse;
}> = ({ discDistribution, discPulse }) => {
  const counts = discPulse?.telemetryAnimalCounts ?? discDistribution;
  const total = counts.D + counts.I + counts.S + counts.C;
  const avgSec =
    discPulse && discPulse.avgReactionMs > 0
      ? `${(discPulse.avgReactionMs / 1000).toFixed(2)}s`
      : '—';

  return (
    <div className="rounded-2xl border-2 border-[#f4d0a4]/35 bg-[#1d101d] px-5 py-4 space-y-3 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#00E5FF]">
          <Zap className="h-4 w-4 text-[#FFB703]" />
          <span>Arena 4-Direction Instinct Pulse</span>
          {discPulse?.roomInstinctHeadline && (
            <span className="text-white normal-case font-bold">
              · {discPulse.roomInstinctHeadline}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm font-bold font-mono-num tabular-nums text-slate-100">
          <span>ความเร็วเฉลี่ย {avgSec}</span>
          {discPulse && (
            <>
              <span aria-hidden="true">·</span>
              <span>ตัดสินใจไว {Math.round(discPulse.fastDecisionRatio * 100)}%</span>
              <span aria-hidden="true">·</span>
              <span>
                Risk {discPulse.riskPowerUpCount} / Shield {discPulse.shieldPowerUpCount}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(['D', 'I', 'S', 'C'] as DiscDimension[]).map((dim) => {
          const animal = ANIMAL_META[dim];
          const count = counts[dim] ?? 0;
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <div key={dim} className="rounded-xl border border-[#f4d0a4]/25 bg-[#110711] px-3.5 py-2.5">
              <div className="flex items-center justify-between text-sm font-extrabold">
                <span style={{ color: animal.color }}>
                  {animal.emoji} {animal.thai} ({animal.axis})
                </span>
                <span className="font-mono-num tabular-nums text-white">{pct}%</span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#2a1829]">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(4, pct)}%`, backgroundColor: animal.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
