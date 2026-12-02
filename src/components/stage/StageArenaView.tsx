import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Flame,
  Lock,
  Shield,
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
import {
  playCountdownTick,
  playMelodyNotes,
  playPowerUpSound,
  playRevealChime,
  playVictoryFanfare,
} from '../../lib/soundFx';
import { DISC_STYLE_INFO } from '../../shared/personalityEngine';
import {
  PHASE_META,
  POWER_UP_META,
  TEAMS,
  type DiscDimension,
  type LiveRoomDiscPulse,
} from '../../shared/types';
import { ChallengeVisuals } from '../shared/ChallengeVisuals';

interface StageArenaViewProps {
  roomId: string;
  onExit: () => void;
  onSwitchToHost: () => void;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'];
const OPTION_COLORS = ['#FF4D6D', '#00E5FF', '#FFB703', '#06D6A0'];

const ANIMAL_META: Record<
  DiscDimension,
  { emoji: string; thai: string; axis: string; color: string; motto: string }
> = {
  D: { emoji: '🐂', thai: 'กระทิง', axis: 'D-What', color: '#FF4D6D', motto: 'มุ่งเป้าหมาย · ตัดสินใจไว' },
  I: { emoji: '🦅', thai: 'อินทรี', axis: 'I-Who', color: '#FFB703', motto: 'สร้างพลัง · ไอเดียนอกกรอบ' },
  S: { emoji: '🐭', thai: 'หนู', axis: 'S-How', color: '#38BDF8', motto: 'ใส่ใจทีม · ประสานสัมพันธ์' },
  C: { emoji: '🐻', thai: 'หมี', axis: 'C-Why', color: '#9B5DE5', motto: 'วิเคราะห์ลึก · ช้าแต่ชัวร์' },
};

export const StageArenaView: React.FC<StageArenaViewProps> = ({
  roomId,
  onExit,
  onSwitchToHost,
}) => {
  const joinParams = useMemo(() => ({ roomId, role: 'stage' as const }), [roomId]);
  const { snapshot, status, errorMessage } = useArenaSocket(joinParams);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const prevTimerRef = useRef<number>(0);
  const prevSubStateRef = useRef<string>('');
  const prevPhaseRef = useRef<string>('');
  const prevPowerUpIdRef = useRef<string>('');
  const playedAudioQRef = useRef<string>('');

  const joinUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/?join=${roomId}`;
  }, [roomId]);

  useEffect(() => {
    if (!joinUrl) return;
    QRCode.toDataURL(joinUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#090D16', light: '#FFFFFF' },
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

  if (errorMessage) {
    return (
      <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col items-center justify-center p-8 text-center">
        <h2 className="font-display text-3xl font-bold text-[#FF4D6D]">{errorMessage}</h2>
        <button
          type="button"
          onClick={onExit}
          className="mt-6 rounded-xl bg-[#00E5FF] px-6 py-3 font-bold text-[#090D16] cursor-pointer"
        >
          กลับหน้าหลัก
        </button>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#090D16] text-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="font-display text-2xl font-bold text-[#00E5FF]">
            กำลังเชื่อมต่อจอใหญ่ Stage Arena...
          </div>
          <div className="mt-2 text-sm text-slate-400">Room PIN {roomId}</div>
        </div>
      </div>
    );
  }

  const phaseMeta = PHASE_META[snapshot.phase];
  const maxTeamScore = Math.max(100, ...snapshot.teamStandings.map((t) => t.score));
  const responsePct =
    snapshot.playerCount > 0
      ? Math.min(100, Math.round((snapshot.questionStats.totalResponses / snapshot.playerCount) * 100))
      : 0;
  const currentQuestion = snapshot.currentQuestion;
  const totalDisc =
    snapshot.discDistribution.D +
    snapshot.discDistribution.I +
    snapshot.discDistribution.S +
    snapshot.discDistribution.C;

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-50 flex flex-col">
      {/* Stage Top Bar — Clean 3-zone projector header */}
      <header className="border-b border-white/10 bg-[#090D16]/95 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="กลับหน้าหลัก"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap truncate">
              GAME ARENA · {snapshot.roomName}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span style={{ color: phaseMeta.accent }} className="font-semibold">
                {phaseMeta.step}. {phaseMeta.label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">PIN {snapshot.roomId}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{snapshot.playerCount} ผู้เล่น</span>
              {status !== 'connected' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FFB703]">กำลังเชื่อมต่อใหม่</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-6 text-sm text-slate-300">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Users className="h-4 w-4 text-[#00E5FF]" />
            <span className="font-mono-num font-bold text-white">{snapshot.playerCount}</span>
            <span className="text-slate-400">ผู้เข้าร่วม</span>
          </div>
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Flame className="h-4 w-4 text-[#FFB703]" />
            <span className="font-mono-num font-bold text-white">{snapshot.roomEnergy}%</span>
            <span className="text-slate-400">Room Energy</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 cursor-pointer"
            aria-label={soundEnabled ? 'ปิดเสียง' : 'เปิดเสียง'}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onSwitchToHost}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            สลับไปหน้า Host
          </button>
        </div>
      </header>

      {/* Main Projector Stage Canvas */}
      <main className="flex-1 mx-auto w-full max-w-[1440px] px-6 lg:px-10 py-8 flex flex-col justify-center">
        {/* ==================== STAGE: LOBBY (QR + PIN + 5 TEAMS) ==================== */}
        {snapshot.phase === 'LOBBY' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 rounded-3xl border border-white/10 bg-[#121A2B] p-8 flex flex-col items-center justify-center text-center">
              <div className="text-sm font-medium text-[#00E5FF]">
                สแกน QR Code หรือกรอกรหัสห้องบนสมาร์ทโฟน
              </div>
              {qrDataUrl && (
                <div className="mt-5 rounded-2xl bg-white p-4 shadow-xl">
                  <img
                    src={qrDataUrl}
                    alt={`QR Code เข้าร่วมห้อง ${snapshot.roomId}`}
                    className="h-56 w-56 object-contain"
                  />
                </div>
              )}
              <div className="mt-6 text-xs text-slate-400">ROOM PIN</div>
              <div className="mt-1 font-display text-6xl font-extrabold tracking-[0.14em] text-white tabular-nums">
                {snapshot.roomId}
              </div>
              <p className="mt-3 text-xs text-slate-400 break-all max-w-xs">{joinUrl}</p>
            </div>

            <div className="lg:col-span-7 rounded-3xl border border-white/10 bg-[#121A2B] p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-slate-400">PLAY · COMPETE · DISCOVER</div>
                    <h1 className="mt-1 font-display text-4xl lg:text-5xl font-extrabold text-balance">
                      ผู้เล่นกำลังเข้าสู่สมรภูมิ
                    </h1>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-5xl font-extrabold text-[#00E5FF] tabular-nums">
                      {snapshot.playerCount}
                    </div>
                    <div className="text-xs text-slate-400">ผู้เล่นในห้อง</div>
                  </div>
                </div>

                {/* 5 Teams live roster */}
                <div className="mt-8 space-y-4">
                  {TEAMS.map((team) => {
                    const st = snapshot.teamStandings.find((t) => t.teamId === team.id);
                    const count = st?.memberCount ?? 0;
                    const maxMem = Math.max(
                      1,
                      ...snapshot.teamStandings.map((t) => t.memberCount)
                    );
                    const widthPct = Math.max(4, Math.round((count / maxMem) * 100));
                    return (
                      <div key={team.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-display font-bold" style={{ color: team.color }}>
                            {team.thaiName} · {team.name}
                          </span>
                          <span className="font-mono-num font-bold text-white">{count} คน</span>
                        </div>
                        <div className="h-3.5 w-full overflow-hidden rounded-full bg-white/5">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${widthPct}%`, backgroundColor: team.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-8 border-t border-white/10 pt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-400">
                <span>ไม่ต้องติดตั้งแอป · เล่นผ่าน Browser บนมือถือได้ทันที</span>
                <span className="font-mono-num text-slate-300">
                  ผู้เล่นจริง {snapshot.humanCount} · บอททดสอบ {snapshot.botCount}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ==================== STAGE: DISC FUN TEST LIVE BREAKDOWN ==================== */}
        {snapshot.phase === 'DISC_TEST' && (
          <div className="space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <div className="text-sm font-semibold text-[#9B5DE5]">
                  02. DISC Fun Test · What&apos;s Your Playing Style?
                </div>
                <h1 className="mt-1 font-display text-4xl lg:text-5xl font-extrabold text-balance">
                  ค้นพบตัวตนบนสมาร์ทโฟนของคุณ
                </h1>
              </div>
              <div className="text-right">
                <div className="font-mono-num text-4xl font-extrabold text-[#00E5FF]">
                  {snapshot.questionStats.totalResponses} / {snapshot.playerCount}
                </div>
                <div className="text-sm text-slate-400">ทำแบบทดสอบครบแล้ว ({responsePct}%)</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {(['D', 'I', 'S', 'C'] as DiscDimension[]).map((dim) => {
                const info = DISC_STYLE_INFO[dim];
                const animal = ANIMAL_META[dim];
                const count = snapshot.discDistribution[dim];
                const pct = totalDisc > 0 ? Math.round((count / totalDisc) * 100) : 0;
                return (
                  <div
                    key={dim}
                    className="rounded-3xl border border-white/10 bg-[#121A2B] p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-3xl">{animal.emoji}</span>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                          style={{
                            backgroundColor: `${animal.color}22`,
                            color: animal.color,
                          }}
                        >
                          {animal.axis}
                        </span>
                      </div>
                      <div
                        className="mt-3 font-display text-2xl font-extrabold"
                        style={{ color: animal.color }}
                      >
                        ทิศ{animal.thai} · {info.title}
                      </div>
                      <div className="mt-1 text-base font-semibold text-white">
                        {info.thaiTitle}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">{animal.motto}</div>
                    </div>

                    <div className="mt-8">
                      <div className="flex items-baseline justify-between">
                        <span className="font-display text-5xl font-extrabold tabular-nums text-white">
                          {pct}%
                        </span>
                        <span className="font-mono-num text-sm text-slate-400">{count} คน</span>
                      </div>
                      <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-white/10">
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
        )}

        {/* ==================== STAGE: ACTIVE GAMEPLAY / REVEAL ==================== */}
        {snapshot.phase !== 'LOBBY' &&
          snapshot.phase !== 'DISC_TEST' &&
          snapshot.phase !== 'CELEBRATE_REVEAL' &&
          snapshot.subState !== 'LEADERBOARD' && (
            <div className="space-y-6">
              {snapshot.subState === 'INTRO' ? (
                <div className="rounded-3xl border border-white/10 bg-[#121A2B] p-12 text-center">
                  <div
                    className="text-base font-semibold"
                    style={{ color: phaseMeta.accent }}
                  >
                    {phaseMeta.step}. {phaseMeta.label} · {phaseMeta.duration}
                  </div>
                  <h1 className="mt-3 font-display text-5xl lg:text-6xl font-extrabold text-balance">
                    {phaseMeta.thaiLabel}
                  </h1>
                  <p className="mt-4 text-lg text-slate-300 max-w-2xl mx-auto">
                    เตรียมสมาร์ทโฟนของคุณให้พร้อม เมื่อวิทยากรกดเริ่ม ข้อคำถามจะปรากฏพร้อมกันทั้งห้อง!
                  </p>
                </div>
              ) : currentQuestion ? (
                <>
                  {/* Question Header + Giant Timer */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="lg:col-span-9">
                      <div className="flex items-center gap-3 text-sm text-slate-400">
                        <span style={{ color: phaseMeta.accent }} className="font-semibold">
                          {currentQuestion.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">
                          ข้อที่ {snapshot.questionIndex + 1} / {snapshot.totalPhaseQuestions}
                        </span>
                        {snapshot.isSuddenDeath && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[#FF4D6D]">SUDDEN DEATH x1.5</span>
                          </>
                        )}
                      </div>
                      <h1 className="mt-2 font-display text-3xl lg:text-5xl font-extrabold leading-tight text-balance">
                        {currentQuestion.prompt}
                      </h1>
                      {currentQuestion.subtitle && (
                        <p className="mt-2 text-base text-slate-300">
                          {currentQuestion.subtitle}
                        </p>
                      )}
                    </div>

                    <div className="lg:col-span-3 flex lg:flex-col items-center lg:items-end justify-between gap-3 rounded-3xl border border-white/10 bg-[#121A2B] p-5">
                      <div
                        className={`font-mono-num text-5xl lg:text-6xl font-extrabold ${
                          snapshot.timerRemainingSec <= 5 && snapshot.subState === 'ACTIVE'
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
                      <div className="text-right">
                        <div className="font-mono-num text-xl font-bold text-white">
                          {snapshot.questionStats.totalResponses} / {snapshot.playerCount}
                        </div>
                        <div className="text-xs text-slate-400">ตอบแล้ว ({responsePct}%)</div>
                      </div>
                    </div>
                  </div>

                  {/* Visual Scenes (Challenge Mode + Crazy Choice image/video questions) */}
                  {(snapshot.phase === 'CHALLENGE_MODE' ||
                    Boolean(currentQuestion.visualSceneId) ||
                    Boolean(currentQuestion.imageUrl) ||
                    Boolean(currentQuestion.videoUrl)) && (
                    <div className="py-2">
                      <ChallengeVisuals question={currentQuestion} subState={snapshot.subState} />
                    </div>
                  )}

                  {/* Live Power-Up Feed during Final Battle */}
                  {snapshot.phase === 'FINAL_BATTLE' && snapshot.recentPowerUps.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-[#121A2B] px-5 py-3">
                      <Zap className="h-4 w-4 text-[#FFB703] shrink-0" />
                      <span className="text-xs font-semibold text-slate-400">Power-Up ล่าสุด:</span>
                      {snapshot.recentPowerUps.slice(0, 3).map((ev) => (
                        <span
                          key={ev.id}
                          className="text-sm font-bold"
                          style={{ color: POWER_UP_META[ev.powerUp].color }}
                        >
                          {ev.message}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Live Slido-Style Word Cloud / Open Text Wall OR 4 Choices Grid */}
                  {snapshot.subState !== 'MEMORY_PREVIEW' &&
                    (currentQuestion.inputMode === 'word_cloud' ? (
                      <WordCloudWall
                        entries={snapshot.wordCloudEntries ?? []}
                        totalResponses={snapshot.questionStats.totalResponses}
                      />
                    ) : currentQuestion.inputMode === 'text' ? (
                      <div className="rounded-3xl border border-white/10 bg-[#121A2B] p-6 min-h-[220px] flex flex-col justify-between">
                        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
                          <span>LIVE TEAM PULSE WALL</span>
                          <span className="font-mono-num text-slate-400">
                            {(snapshot.wordCloudEntries ?? []).length} คำตอบบนจอ
                          </span>
                        </div>

                        {(snapshot.wordCloudEntries ?? []).length === 0 ? (
                          <div className="py-12 text-center text-base text-slate-400">
                            รอคำตอบจากมือถือผู้เล่น กำลังเด้งขึ้นจอสดๆ...
                          </div>
                        ) : (
                          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                            {(snapshot.wordCloudEntries ?? []).slice(-36).map((entry, idx) => {
                              const team = TEAMS.find((t) => t.id === entry.teamId);
                              return (
                                <div
                                  key={`${entry.nickname}-${idx}`}
                                  className="inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 transition-all"
                                  style={{
                                    borderColor: `${team?.color ?? '#00E5FF'}55`,
                                    backgroundColor: `${team?.color ?? '#00E5FF'}14`,
                                  }}
                                >
                                  <span className="font-display text-base lg:text-lg font-bold text-white">
                                    {entry.text}
                                  </span>
                                  <span
                                    className="text-xs font-semibold"
                                    style={{ color: team?.color ?? '#94A3B8' }}
                                  >
                                    {entry.nickname}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {currentQuestion.options.map((opt, idx) => {
                        const count = snapshot.questionStats.optionCounts[opt.id] ?? 0;
                        const totalAns = Math.max(1, snapshot.questionStats.totalResponses);
                        const pct = Math.round((count / totalAns) * 100);
                        const isCorrect =
                          snapshot.subState === 'REVEAL' &&
                          (currentQuestion.correctOptionId === opt.id ||
                            (snapshot.phase === 'CRAZY_CHOICE' &&
                              snapshot.questionStats.majorityOptionId === opt.id));
                        const isMinorityWin =
                          snapshot.subState === 'REVEAL' &&
                          snapshot.phase === 'CRAZY_CHOICE' &&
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
                            className={`relative overflow-hidden rounded-2xl border p-5 transition-all duration-300 ${
                              isCorrect
                                ? 'border-[#06D6A0] bg-[#06D6A0]/15'
                                : isMinorityWin
                                ? 'border-[#FFB703] bg-[#FFB703]/15'
                                : 'border-white/10 bg-[#121A2B]'
                            } ${dimmed ? 'opacity-45' : 'opacity-100'}`}
                          >
                            {/* Reveal fill bar */}
                            {snapshot.subState === 'REVEAL' && (
                              <div
                                className="absolute inset-y-0 left-0 opacity-20 transition-all duration-700"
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
                                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display text-xl font-extrabold text-[#090D16]"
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
                                    className="h-20 w-28 shrink-0 rounded-xl bg-white p-1.5 object-contain"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="font-display text-xl lg:text-2xl font-bold leading-snug">
                                    {opt.label}
                                  </div>
                                  {isCorrect && (
                                    <div className="text-xs font-bold text-[#06D6A0]">
                                      {snapshot.phase === 'CRAZY_CHOICE'
                                        ? 'คำตอบเสียงส่วนใหญ่!'
                                        : 'คำตอบที่ถูกต้อง!'}
                                    </div>
                                  )}
                                  {isMinorityWin && (
                                    <div className="text-xs font-bold text-[#FFB703]">
                                      Lucky Minority Bonus +500!
                                    </div>
                                  )}
                                </div>
                              </div>

                              {snapshot.subState === 'REVEAL' && (
                                <div className="text-right shrink-0">
                                  <div className="font-display text-3xl font-extrabold tabular-nums">
                                    {pct}%
                                  </div>
                                  <div className="font-mono-num text-xs text-slate-300">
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
                  {/* Live Arena 4-Direction Instinct Pulse between/during rounds */}
                  {snapshot.subState === 'REVEAL' && (
                    <ArenaInstinctPulseStrip
                      discDistribution={snapshot.discDistribution}
                      discPulse={snapshot.discPulse}
                    />
                  )}
                </>
              ) : null}
              {snapshot.subState === 'INTRO' && (
                <ArenaInstinctPulseStrip
                  discDistribution={snapshot.discDistribution}
                  discPulse={snapshot.discPulse}
                />
              )}
            </div>
          )}

        {/* ==================== STAGE: LIVE LEADERBOARD & MOMENTS ==================== */}
        {snapshot.subState === 'LEADERBOARD' && snapshot.phase !== 'CELEBRATE_REVEAL' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-[#FFB703]">LIVE LEADERBOARD</div>
                <h1 className="font-display text-4xl lg:text-5xl font-extrabold">
                  {snapshot.isFrozen
                    ? 'SCORE FREEZE — ลุ้นคะแนนรอบตัดสิน!'
                    : 'อันดับคะแนนสดทั้งสนาม'}
                </h1>
              </div>
              {snapshot.isFrozen && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-4 py-2 text-sm font-bold text-[#00E5FF]">
                  <Lock className="h-4 w-4" />
                  ล็อกตารางคะแนนชั่วคราว
                </div>
              )}
            </div>

            {snapshot.isFrozen ? (
              <div className="rounded-3xl border border-[#00E5FF]/30 bg-[#121A2B] p-16 text-center">
                <Lock className="mx-auto h-16 w-16 text-[#00E5FF]" />
                <h2 className="mt-4 font-display text-4xl font-extrabold">
                  คะแนนถูกแช่แข็งแล้ว!
                </h2>
                <p className="mt-2 text-lg text-slate-300">
                  อันดับอาจพลิกได้ทุกวินาที รอวิทยากรกดเปิดเผยแชมป์พร้อมกัน
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left: 5-Team Bar Race */}
                <div className="lg:col-span-6 rounded-3xl border border-white/10 bg-[#121A2B] p-6 flex flex-col justify-between">
                  <div>
                    <h2 className="font-display text-2xl font-bold">คะแนนรวม 5 ทีม</h2>
                    <div className="mt-6 space-y-5">
                      {snapshot.teamStandings.map((st, idx) => {
                        const team = TEAMS.find((t) => t.id === st.teamId)!;
                        const pct = Math.max(6, Math.round((st.score / maxTeamScore) * 100));
                        return (
                          <div key={st.teamId} className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="font-mono-num text-lg font-bold text-slate-400">
                                  #{idx + 1}
                                </span>
                                <span
                                  className="font-display text-lg font-bold truncate"
                                  style={{ color: team.color }}
                                >
                                  {team.thaiName}
                                </span>
                                {st.shieldActive && (
                                  <Shield className="h-4 w-4 text-[#00E5FF] shrink-0" />
                                )}
                              </div>
                              <div className="text-right shrink-0">
                                <span className="font-display text-2xl font-extrabold tabular-nums text-white">
                                  {st.score.toLocaleString()}
                                </span>
                                <span className="ml-2 text-xs text-slate-400 tabular-nums">
                                  (เฉลี่ย {st.avgScore.toLocaleString()})
                                </span>
                              </div>
                            </div>
                            <div className="h-5 w-full overflow-hidden rounded-full bg-white/5">
                              <div
                                className="h-full rounded-full transition-all duration-700"
                                style={{ width: `${pct}%`, backgroundColor: team.color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right: Top 10 Individual Players */}
                <div className="lg:col-span-6 rounded-3xl border border-white/10 bg-[#121A2B] p-6">
                  <h2 className="font-display text-2xl font-bold">Top 10 ผู้เล่นคะแนนสูงสุด</h2>
                  <div className="mt-4 divide-y divide-white/10">
                    {snapshot.topPlayers.slice(0, 8).map((p) => {
                      const team = TEAMS.find((t) => t.id === p.teamId)!;
                      return (
                        <div
                          key={p.id}
                          className="py-2.5 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 font-mono-num text-base font-bold text-slate-400">
                              #{p.rank}
                            </span>
                            <span className="text-xl">{p.avatar}</span>
                            <span className="font-display text-lg font-bold truncate">
                              {p.nickname}
                            </span>
                            <span
                              className="text-xs font-semibold shrink-0"
                              style={{ color: team.color }}
                            >
                              {team.thaiName}
                            </span>
                            {p.rankGain > 0 && (
                              <span className="font-mono-num text-xs font-bold text-[#06D6A0]">
                                ▲{p.rankGain}
                              </span>
                            )}
                          </div>
                          <div className="font-display text-xl font-extrabold tabular-nums text-white shrink-0">
                            {p.score.toLocaleString()}
                          </div>
                        </div>
                      );
                    })}
                    {snapshot.topPlayers.length === 0 && (
                      <div className="py-8 text-center text-sm text-slate-400">
                        ยังไม่มีคะแนนสะสมในห้องนี้
                      </div>
                    )}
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

            <ArenaInstinctPulseStrip
              discDistribution={snapshot.discDistribution}
              discPulse={snapshot.discPulse}
            />
          </div>
        )}

        {/* ==================== STAGE: FINALE PODIUM & DISC REVEAL ==================== */}
        {snapshot.phase === 'CELEBRATE_REVEAL' && (
          <div className="space-y-8">
            <div className="text-center">
              <div className="text-sm font-semibold text-[#FFB703]">
                07. CELEBRATE · WINNER &amp; DISC REVEAL
              </div>
              <h1 className="mt-2 font-display text-5xl lg:text-6xl font-extrabold text-balance">
                ขอแสดงความยินดีกับแชมป์ Game Arena!
              </h1>
              {snapshot.teamStandings[0] && (
                <p
                  className="mt-2 font-display text-2xl font-bold"
                  style={{
                    color: TEAMS.find((t) => t.id === snapshot.teamStandings[0].teamId)?.color,
                  }}
                >
                  แชมป์ประเภททีม:{' '}
                  {TEAMS.find((t) => t.id === snapshot.teamStandings[0].teamId)?.thaiName} (
                  {snapshot.teamStandings[0].score.toLocaleString()} คะแนน)
                </p>
              )}
            </div>

            {/* Top 3 Podium */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end max-w-4xl mx-auto">
              {[snapshot.topPlayers[1], snapshot.topPlayers[0], snapshot.topPlayers[2]].map(
                (p, visualIdx) => {
                  const place = visualIdx === 0 ? 2 : visualIdx === 1 ? 1 : 3;
                  const accent = place === 1 ? '#FFB703' : place === 2 ? '#00E5FF' : '#FF4D6D';
                  const team = p ? TEAMS.find((t) => t.id === p.teamId) : null;
                  return (
                    <div
                      key={place}
                      className={`rounded-3xl border bg-[#121A2B] p-6 text-center ${
                        place === 1 ? 'md:py-10 border-[#FFB703]' : 'border-white/10'
                      }`}
                    >
                      <div
                        className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl font-display text-2xl font-extrabold text-[#090D16]"
                        style={{ backgroundColor: accent }}
                      >
                        {place === 1 ? <Trophy className="h-6 w-6" /> : `#${place}`}
                      </div>
                      {p ? (
                        <>
                          <div className="mt-4 text-4xl">{p.avatar}</div>
                          <div className="mt-2 font-display text-2xl font-extrabold truncate">
                            {p.nickname}
                          </div>
                          <div
                            className="text-xs font-semibold"
                            style={{ color: team?.color }}
                          >
                            {team?.thaiName} · {ANIMAL_META[p.primaryStyle].emoji}{' '}
                            {p.animalThai ?? ANIMAL_META[p.primaryStyle].thai} (
                            {p.focusAxis ?? ANIMAL_META[p.primaryStyle].axis})
                          </div>
                          <div className="mt-3 font-display text-3xl font-extrabold tabular-nums text-white">
                            {p.score.toLocaleString()}
                          </div>
                        </>
                      ) : (
                        <div className="mt-6 text-sm text-slate-500">รอผู้ชนะ</div>
                      )}
                    </div>
                  );
                }
              )}
            </div>

            {/* Room-wide Hybrid DISC & Team Chemistry Reveal */}
            <div className="rounded-3xl border border-white/10 bg-[#121A2B] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
                    HYBRID DISC &amp; TEAM CHEMISTRY REVEAL
                  </div>
                  <h2 className="mt-0.5 font-display text-2xl font-bold">
                    {snapshot.discPulse?.roomInstinctHeadline ??
                      'สัดส่วนผู้นำสัตว์ 4 ทิศ (กระทิง · อินทรี · หนู · หมี) ของทั้งห้อง'}
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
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
                      className="rounded-2xl border border-white/5 bg-[#090D16] p-4"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">{animal.emoji}</span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                          style={{ backgroundColor: `${animal.color}20`, color: animal.color }}
                        >
                          {animal.axis}
                        </span>
                      </div>
                      <div
                        className="mt-2 font-display text-lg font-bold"
                        style={{ color: animal.color }}
                      >
                        ทิศ{animal.thai} · {info.thaiTitle}
                      </div>
                      <div className="text-xs text-slate-400">{animal.motto}</div>
                      <div className="mt-3 flex items-baseline justify-between">
                        <span className="font-display text-3xl font-extrabold tabular-nums">
                          {pct}%
                        </span>
                        <span className="font-mono-num text-xs text-slate-400">{count} คน</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {snapshot.discPulse && (
                <div className="rounded-2xl border border-[#00E5FF]/25 bg-[#090D16] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="text-sm text-slate-200">
                    <span className="font-bold text-[#00E5FF]">Team Chemistry Cue: </span>
                    {snapshot.discPulse.facilitatorCue}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono-num text-slate-300">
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
    </div>
  );
};

const MomentCard: React.FC<{
  icon: React.ReactNode;
  title: string;
  player: { nickname: string; teamId: string; value: string } | null;
}> = ({ icon, title, player }) => {
  const team = player ? TEAMS.find((t) => t.id === player.teamId) : null;
  return (
    <div className="rounded-2xl border border-white/10 bg-[#121A2B] p-4 flex items-center gap-3.5">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/5">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xs text-slate-400">{title}</div>
        {player ? (
          <>
            <div className="font-display text-lg font-bold truncate text-white">
              {player.nickname}
            </div>
            <div className="text-xs font-mono-num" style={{ color: team?.color ?? '#94A3B8' }}>
              {player.value} · {team?.thaiName}
            </div>
          </>
        ) : (
          <div className="text-sm text-slate-500">รอสถิติรอบถัดไป</div>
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
    <div className="rounded-3xl border border-white/10 bg-[#121A2B] p-6 lg:p-8 min-h-[260px] flex flex-col justify-between">
      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
        <span>SLIDO-STYLE LIVE WORD CLOUD</span>
        <span className="rounded-full bg-white/5 px-3 py-1 font-mono-num text-slate-300">
          {totalResponses || entries.length} คำตอบ · {items.length} คำ
        </span>
      </div>

      {items.length === 0 ? (
        <div className="py-16 text-center text-lg text-slate-400">
          พิมพ์คำตอบจากมือถือได้เลย ยิ่งตอบซ้ำคำยิ่งใหญ่บนจอ!
        </div>
      ) : (
        <div className="my-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 leading-none">
          {items.map((item, idx) => {
            const ratio =
              maxCount === minCount
                ? 1
                : (item.count - minCount) / (maxCount - minCount);
            const fontSizeRem = (1.35 + ratio * 2.65).toFixed(2);
            const color = CLOUD_PALETTE[idx % CLOUD_PALETTE.length];
            const isTop = item.count === maxCount && item.count > 1;
            return (
              <span
                key={item.label}
                className="inline-flex items-baseline gap-1.5 rounded-2xl px-3 py-1.5 font-display font-extrabold transition-all duration-300"
                style={{
                  fontSize: `${fontSizeRem}rem`,
                  color,
                  backgroundColor: isTop ? `${color}18` : 'transparent',
                  textShadow: isTop ? `0 0 24px ${color}44` : undefined,
                }}
              >
                <span>{item.label}</span>
                {item.count > 1 && (
                  <span className="font-mono-num text-xs font-bold text-slate-400">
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
    <div className="rounded-2xl border border-white/10 bg-[#121A2B] px-5 py-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00E5FF]">
          <Zap className="h-4 w-4 text-[#FFB703]" />
          <span>Arena 4-Direction Instinct Pulse</span>
          {discPulse?.roomInstinctHeadline && (
            <span className="text-slate-300 normal-case font-semibold">
              · {discPulse.roomInstinctHeadline}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num text-slate-300">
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
            <div key={dim} className="rounded-xl bg-[#090D16] px-3.5 py-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span style={{ color: animal.color }}>
                  {animal.emoji} {animal.thai} ({animal.axis})
                </span>
                <span className="font-mono-num text-white">{pct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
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
