import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Activity,
  ArrowLeft,
  Award,
  BarChart3,
  Bot,
  Check,
  Compass,
  Copy,
  Crown,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  Flame,
  Heart,
  Lock,
  LogOut,
  Monitor,
  Pause,
  Play,
  Printer,
  QrCode,
  RotateCcw,
  Shield,
  SkipForward,
  Sparkles,
  Swords,
  Trophy,
  Unlock,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useArenaSocket } from '../../hooks/useArenaSocket';
import {
  PHASE_META,
  type ArenaPhase,
  type ArenaQuestion,
  type DiscDimension,
  type HrDiscPlayerReport,
  type RoomPublicSnapshot,
  type StageCutoff,
  type TeamDynamicsReport,
} from '../../shared/types';
import {
  downloadHrDiscCsv,
  downloadHrDiscExcel,
  openHrDiscPrintReport,
} from '../../lib/hrDiscExport';
import { ExecutiveDashboardModal } from './ExecutiveDashboardModal';
import { QuestionBankEditor } from './QuestionBankEditor';
import { StaffManagementModal } from './StaffManagementModal';
import { GeniLogo, GeniMascot } from '../shared/GeniBrand';
import {
  ROLE_META,
  hasControllerPermission,
  type ControllerUser,
} from '../../services/authService';

interface HostConsoleViewProps {
  roomId: string;
  onExit: () => void;
  onSwitchToStage: () => void;
  onSwitchToPlayer: () => void;
  currentUser?: ControllerUser | null;
  onLogout?: () => void;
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

const ORDERED_PHASES: ExtendedArenaPhase[] = [
  'LOBBY',
  'WARMUP',
  'DISC_TEST',
  'SPEED_BATTLE',
  'CRAZY_CHOICE',
  'CHALLENGE_MODE',
  'LUCKY_DRAW',
  'POSE_GAME',
  'CHAMPION_DRAW',
  'CELEBRATE_REVEAL',
];

const ANIMAL_DIRECTIONS: Array<{
  dim: DiscDimension;
  animal: string;
  emoji: string;
  focus: string;
  color: string;
  trait: string;
  fallbackCue: string;
}> = [
  {
    dim: 'D',
    animal: 'D — THE BOSS : กระทิง Dominance',
    emoji: '🐂',
    focus: 'นักบุกเบิก',
    color: '#FF4D6D',
    trait: 'บ้าพลัง ดุดัน · มุ่งเป้าหมายชัดเจน',
    fallbackCue: 'ห้องนี้สไตล์ D — THE BOSS : กระทิง Dominance เด่น ลองใช้โจทย์ชวนคิดรอบคอบในรอบ Challenge!',
  },
  {
    dim: 'I',
    animal: 'I — THE SOCIAL STAR : อินทรีย์ Influence',
    emoji: '🦅',
    focus: 'นักสร้างแรงบันดาลใจ',
    color: '#FFB703',
    trait: 'ความสนุก อิสระ · กล้าแสดงออก',
    fallbackCue: 'ห้องนี้สไตล์ I — THE SOCIAL STAR : อินทรีย์ Influence เด่น พลังสนุกสูง ชวนสรุปประเด็นหลักให้คมขึ้นในรอบถัดไป!',
  },
  {
    dim: 'S',
    animal: 'S — THE TEAM PLAYER : หนู Steadiness',
    emoji: '🐭',
    focus: 'นักประสานงาน',
    color: '#06D6A0',
    trait: 'น่ารัก ใจดี อ่อนโยน · รับฟังที่ดี',
    fallbackCue: 'ห้องนี้สไตล์ S — THE TEAM PLAYER : หนู Steadiness เยอะ บรรยากาศอบอุ่น ลองกระตุ้นให้กล้าเสี่ยงในรอบ Crazy Choice!',
  },
  {
    dim: 'C',
    animal: 'C — THE MASTER MIND : หมี Conscientiousness',
    emoji: '🐻',
    focus: 'นักวิเคราะห์',
    color: '#38BDF8',
    trait: 'นักวางแผน · วิเคราะห์ข้อมูลแม่นยำ',
    fallbackCue: 'ห้องนี้สไตล์ C — THE MASTER MIND : หมี Conscientiousness เยอะ วิเคราะห์ละเอียด ลองเร่งจังหวะด้วย Speed Battle เพื่อปลุกสัญชาตญาณ!',
  },
];

export const HostConsoleView: React.FC<HostConsoleViewProps> = ({
  roomId,
  onExit,
  onSwitchToStage,
  onSwitchToPlayer,
  currentUser,
  onLogout,
}) => {
  const joinParams = useMemo(() => ({ roomId, role: 'host' as const }), [roomId]);
  const { snapshot, status, errorMessage, sendHostCommand } = useArenaSocket(joinParams);

  const [activeTab, setActiveTab] = useState<'control' | 'questions' | 'report'>('control');
  const [questions, setQuestions] = useState<ArenaQuestion[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [botBusy, setBotBusy] = useState(false);
  const [report, setReport] = useState<TeamDynamicsReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [hrExportBusy, setHrExportBusy] = useState(false);
  const [hrExportError, setHrExportError] = useState<string | null>(null);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [execModalOpen, setExecModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [selectedScorePlayerId, setSelectedScorePlayerId] = useState<string>('');
  const [customScoreDelta, setCustomScoreDelta] = useState<string>('');
  const [scoreBusy, setScoreBusy] = useState(false);
  const [scoreFeedback, setScoreFeedback] = useState<string | null>(null);

  const isGameMaster = currentUser?.role === 'GAME_MASTER';
  const canEditQuestions = hasControllerPermission(currentUser, 'edit_questions');
  const canViewReport = hasControllerPermission(currentUser, 'view_report');
  const canControlStage = hasControllerPermission(currentUser, 'stage_control');
  const currentRoleMeta = currentUser ? ROLE_META[currentUser.role] ?? ROLE_META.CO_HOST : null;

  useEffect(() => {
    fetch(`/api/rooms/${roomId}`)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.questions)) setQuestions(d.questions as ArenaQuestion[]);
      })
      .catch(() => {});
  }, [roomId]);

  const joinUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?join=${roomId}` : `/?join=${roomId}`;

  useEffect(() => {
    if (!qrModalOpen) return;
    QRCode.toDataURL(joinUrl, {
      width: 420,
      margin: 2,
      color: { dark: '#110711', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [joinUrl, qrModalOpen]);

  const handleCopyJoinLink = () => {
    const url = `${window.location.origin}/?join=${roomId}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleSpawnBots = async (count: number) => {
    setBotBusy(true);
    try {
      await fetch(`/api/rooms/${roomId}/bots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count }),
      });
    } finally {
      setBotBusy(false);
    }
  };

  const handleResetAllPlayers = async () => {
    const confirmed = window.confirm(
      'ต้องการรีเซ็ตผู้เล่นช่วงทดสอบ (ล้างผู้เล่นจริงและบอททั้งหมดให้เป็น 0 และกลับไปหน้า Lobby) ใช่หรือไม่?'
    );
    if (!confirmed) return;

    setBotBusy(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/players/reset`, {
        method: 'POST',
      });
      if (!res.ok) {
        sendHostCommand('host_reset_players');
      }
    } catch {
      sendHostCommand('host_reset_players');
    } finally {
      setBotBusy(false);
    }
  };

  const handleGenerateTeamReport = async () => {
    setReportLoading(true);
    setReportError(null);
    try {
      const res = await fetch('/api/ai/team-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถสร้างรายงานทีมได้');
      }
      setReport(data.report as TeamDynamicsReport);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ AI');
    } finally {
      setReportLoading(false);
    }
  };

  const handleHrDiscExport = async (mode: 'csv' | 'excel' | 'print') => {
    setHrExportBusy(true);
    setHrExportError(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/hr-disc`);
      const data = (await res.json()) as {
        roomName?: string;
        players?: HrDiscPlayerReport[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถดึงรายงาน DISC รายบุคคลได้');
      }
      const players = Array.isArray(data.players) ? data.players : [];
      const rName = data.roomName || snapshot?.roomName || `Room ${roomId}`;
      if (mode === 'csv') {
        downloadHrDiscCsv(roomId, rName, players);
      } else if (mode === 'excel') {
        downloadHrDiscExcel(roomId, rName, players);
      } else {
        openHrDiscPrintReport(roomId, rName, players);
      }
    } catch (err) {
      setHrExportError(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการส่งออกรายงาน HR DISC'
      );
    } finally {
      setHrExportBusy(false);
    }
  };

  const handleAdjustPlayerScore = async (playerId: string, delta: number, reason?: string) => {
    if (!playerId || !Number.isFinite(delta) || delta === 0) return;
    setScoreBusy(true);
    setScoreFeedback(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/players/${encodeURIComponent(playerId)}/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ delta, reason: reason || 'Off-App Stage Score' }),
      });
      if (!res.ok) {
        sendHostCommand('host_adjust_score', {
          playerId,
          delta,
          reason: reason || 'Off-App Stage Score',
        });
      }
      setScoreFeedback(`ปรับคะแนน ${delta > 0 ? `+${delta}` : delta} แต้มเรียบร้อย`);
    } catch {
      sendHostCommand('host_adjust_score', {
        playerId,
        delta,
        reason: reason || 'Off-App Stage Score',
      });
      setScoreFeedback(`ส่งคำสั่งปรับคะแนน ${delta > 0 ? `+${delta}` : delta} แต้มแล้ว`);
    } finally {
      setScoreBusy(false);
    }
  };

  if (errorMessage) {
    return (
      <div className="min-h-screen bg-[#110711] text-[#f8eff6] flex flex-col items-center justify-center p-8 text-center">
        <h2 className="font-display text-2xl font-bold text-[#ff7597]">{errorMessage}</h2>
        <button
          type="button"
          onClick={onExit}
          className="mt-5 rounded-xl bar-gold-gradient px-6 py-2.5 text-sm font-bold text-[#110711] cursor-pointer"
        >
          กลับหน้าหลัก
        </button>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#110711] text-[#f8eff6] flex items-center justify-center">
        <div className="text-center flex flex-col items-center gap-3">
          <GeniMascot size={56} />
          <div className="font-display text-xl font-bold text-rose-gold">
            กำลังเชื่อมต่อ Host Console...
          </div>
          <div className="text-xs text-[#f4d0a4]/70">Room PIN {roomId}</div>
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
  const isStageRestricted =
    snapshot.stageCutoff !== 'ALL' && currentPhase !== 'DISC_TEST';
  const eligibleAnswerCount = isStageRestricted
    ? snapshot.stageContenders.length
    : snapshot.playerCount;
  const responseRatePct =
    eligibleAnswerCount > 0
      ? Math.min(100, Math.round((snapshot.questionStats.totalResponses / eligibleAnswerCount) * 100))
      : 0;
  const currentPhaseIdx = ORDERED_PHASES.indexOf(currentPhase);
  const nextPhase =
    currentPhaseIdx >= 0 && currentPhaseIdx < ORDERED_PHASES.length - 1
      ? ORDERED_PHASES[currentPhaseIdx + 1]
      : null;
  const nextPhaseMeta = nextPhase ? getPhaseMeta(nextPhase) : null;
  const hasMoreQuestionsInPhase =
    currentPhase !== 'LOBBY' &&
    currentPhase !== 'DISC_TEST' &&
    currentPhase !== 'CHAMPION_DRAW' &&
    currentPhase !== 'CELEBRATE_REVEAL' &&
    snapshot.questionIndex + 1 < snapshot.totalPhaseQuestions;

  // Live 4-Direction Behavioral Telemetry (uses server discPulse when available, with graceful fallback)
  const discPulse = snapshot.discPulse;
  const animalCounts = discPulse?.animalCounts ?? snapshot.discDistribution;
  const telemetryCounts = discPulse?.telemetryAnimalCounts;
  const totalDiscCount =
    animalCounts.D + animalCounts.I + animalCounts.S + animalCounts.C;
  const totalTelemetryCount = telemetryCounts
    ? telemetryCounts.D + telemetryCounts.I + telemetryCounts.S + telemetryCounts.C
    : 0;

  const dominantAnimalMeta = ANIMAL_DIRECTIONS.reduce((best, cur) =>
    animalCounts[cur.dim] > animalCounts[best.dim] ? cur : best
  , ANIMAL_DIRECTIONS[0]);

  const pulseAvgMs = discPulse?.avgReactionMs ?? snapshot.questionStats.avgReactionMs;
  const fastRatioPct = discPulse ? Math.round(discPulse.fastDecisionRatio * 100) : null;
  const riskPowerUpCount =
    discPulse?.riskPowerUpCount ??
    snapshot.recentPowerUps.filter((p) => p.powerUp === 'risk').length;
  const shieldPowerUpCount =
    discPulse?.shieldPowerUpCount ??
    snapshot.recentPowerUps.filter((p) => p.powerUp === 'shield').length;
  const stealPowerUpCount =
    discPulse?.stealPowerUpCount ??
    snapshot.recentPowerUps.filter((p) => p.powerUp === 'steal').length;
  const doublePowerUpCount =
    discPulse?.doublePowerUpCount ??
    snapshot.recentPowerUps.filter((p) => p.powerUp === 'double').length;
  const totalSwitches = discPulse?.totalAnswerSwitches ?? 0;

  const facilitatorCue =
    discPulse?.facilitatorCue ||
    (totalDiscCount > 0
      ? dominantAnimalMeta.fallbackCue
      : 'รอผู้เล่นเข้าห้องหรือตอบคำถามเพื่อเริ่มจับสัญญาณพฤติกรรม 4 ทิศแบบเรียลไทม์');

  return (
    <div className="min-h-screen bg-[#110711] text-[#f8eff6] flex flex-col">
      {/* Host Top Bar */}
      <header className="border-b border-[rgba(244,208,164,0.14)] bg-[#110711]/95 px-5 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] text-[#f4d0a4] hover:bg-[#281628] cursor-pointer shrink-0"
            aria-label="กลับหน้าหลัก"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <GeniLogo size="sm" className="hidden sm:inline-flex shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-lg font-extrabold truncate text-[#f8eff6]">
              Host Console · {snapshot.roomName}
            </div>
            <div className="flex items-center gap-2 text-xs text-[#f8eff6]/65">
              <span className="font-mono-num font-bold text-[#f4d0a4]">PIN {snapshot.roomId}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{snapshot.playerCount} ผู้เล่น</span>
              <span aria-hidden="true">·</span>
              <span>{status === 'connected' ? 'เชื่อมต่อสด' : 'กำลังต่อใหม่'}</span>
            </div>
          </div>
        </div>

        {/* Workspace View Tabs */}
        <div className="flex items-center gap-1 rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('control')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'control'
                ? 'bar-gold-gradient text-[#110711] font-extrabold'
                : 'text-[#f8eff6]/75 hover:text-white'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            แผงคุมเกม
          </button>
          {canEditQuestions && (
            <button
              type="button"
              onClick={() => setActiveTab('questions')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'questions'
                  ? 'bar-gold-gradient text-[#110711] font-extrabold'
                  : 'text-[#f8eff6]/75 hover:text-white'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" />
              แก้ไขโจทย์ ({questions.length})
            </button>
          )}
          {canViewReport && (
            <button
              type="button"
              onClick={() => setActiveTab('report')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'report'
                  ? 'bar-gold-gradient text-[#110711] font-extrabold'
                  : 'text-[#f8eff6]/75 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              รายงานทีม AI
            </button>
          )}
        </div>

        {/* Quick Screen Jump, Staff Management & Auth Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentUser && currentRoleMeta && (
            <div
              className="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold"
              style={{
                borderColor: `${currentRoleMeta.accent}40`,
                backgroundColor: `${currentRoleMeta.accent}15`,
                color: currentRoleMeta.accent,
              }}
              title={currentRoleMeta.description}
            >
              {isGameMaster ? (
                <Crown className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Shield className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate max-w-[180px]">
                {currentUser.name} · {currentRoleMeta.shortLabel}
              </span>
            </div>
          )}

          {isGameMaster && (
            <button
              type="button"
              onClick={() => setStaffModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FFB703]/40 bg-[#FFB703]/15 px-3.5 py-2 text-xs font-bold text-[#FFB703] hover:bg-[#FFB703]/25 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="h-3.5 w-3.5" />
              จัดการทีมงาน
            </button>
          )}

          <button
            type="button"
            onClick={() => setExecModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#9B5DE5]/45 bg-[#9B5DE5]/15 px-3.5 py-2 text-xs font-bold text-[#D8B4FE] hover:bg-[#9B5DE5]/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            แดชบอร์ดสรุปผู้บริหาร &amp; HR (1 หน้า)
          </button>
          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/45 bg-[#00E5FF]/15 px-3.5 py-2 text-xs font-bold text-[#00E5FF] hover:bg-[#00E5FF]/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QrCode className="h-3.5 w-3.5" />
            แสดง QR Code เข้าห้อง
          </button>
          <button
            type="button"
            onClick={handleCopyJoinLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-[#06D6A0]" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedLink ? 'คัดลอกลิงก์แล้ว' : 'ลิงก์ผู้เล่น'}
          </button>
          <button
            type="button"
            onClick={onSwitchToPlayer}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
          >
            ดูจอมือถือ
          </button>
          {canControlStage && (
            <button
              type="button"
              onClick={onSwitchToStage}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFB703] px-4 py-2 text-xs font-bold text-[#090D16] hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Monitor className="h-3.5 w-3.5" />
              เปิดจอใหญ่ Stage
            </button>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-[#FF4D6D]/40 hover:bg-[#FF4D6D]/15 hover:text-[#FF8FA3] whitespace-nowrap shrink-0 cursor-pointer"
              title="ออกจากระบบ Host Console"
            >
              <LogOut className="h-3.5 w-3.5" />
              ออกจากระบบ
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1440px] px-5 lg:px-8 py-6">
        {/* ==================== TAB 1: LIVE FACILITATOR CONTROL ==================== */}
        {activeTab === 'control' && (
          <div className="space-y-6">
            {/* Phase Stepper Rail */}
            <section className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-4">
              <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
                <span>ลำดับกิจกรรม 90 นาที (กดข้ามหรือสลับเฟสได้ทันที)</span>
                <span style={{ color: phaseMeta.accent }} className="font-semibold">
                  กำลังอยู่ที่: {phaseMeta.step}. {phaseMeta.label}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
                {ORDERED_PHASES.map((phase) => {
                  const meta = getPhaseMeta(phase);
                  const active = currentPhase === phase;
                  return (
                    <button
                      key={phase}
                      type="button"
                      disabled={status !== 'connected'}
                      onClick={() => sendHostCommand('SET_PHASE', { phase })}
                      className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer disabled:opacity-45 ${
                        active
                          ? 'bg-[#110711] text-white'
                          : 'border-[rgba(244,208,164,0.1)] bg-[#110711]/40 text-[#f8eff6]/65 hover:bg-[#281628] hover:text-white'
                      }`}
                      style={active ? { borderColor: meta.accent } : undefined}
                    >
                      <div
                        className="font-mono-num text-[11px] font-bold"
                        style={{ color: active ? meta.accent : undefined }}
                      >
                        {meta.step} · {meta.duration}
                      </div>
                      <div className="mt-0.5 text-xs font-semibold truncate">{meta.label}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2-Column Main Cockpit */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 cols: Active Pacing Deck + Current Question Preview */}
              <div className="lg:col-span-7 space-y-6">
                <section className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold" style={{ color: phaseMeta.accent }}>
                        {phaseMeta.label} · สถานะ: {snapshot.subState}
                      </div>
                      <h2 className="mt-1 font-display text-2xl font-extrabold">
                        {snapshot.currentQuestion
                          ? `ข้อ ${snapshot.questionIndex + 1}/${snapshot.totalPhaseQuestions}: ${snapshot.currentQuestion.prompt}`
                          : phaseMeta.thaiLabel}
                      </h2>
                      {snapshot.currentQuestion?.discContext && (
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#9B5DE5]/40 bg-[#9B5DE5]/15 px-2.5 py-1 text-[11px] font-semibold text-[#D8B4FE]">
                          <Activity className="h-3 w-3" />
                          Hybrid DISC Signal: {snapshot.currentQuestion.discContext}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      {snapshot.subState === 'ACTIVE' && snapshot.timerTotalSec === 0 ? (
                        <>
                          <div className="font-display text-2xl font-extrabold text-[#FFB703]">
                            ∞ คุมจังหวะเอง
                          </div>
                          <div className="text-[11px] text-slate-400">ไม่จำกัดเวลา · กดเฉลยเมื่อพร้อม</div>
                        </>
                      ) : (
                        <>
                          <div className="font-mono-num text-3xl font-extrabold text-[#00E5FF]">
                            {snapshot.subState === 'REVEAL'
                              ? 'DONE'
                              : snapshot.isPaused
                              ? 'PAUSE'
                              : `${snapshot.timerRemainingSec}s`}
                          </div>
                          <div className="text-[11px] text-slate-400">เวลาที่เหลือ</div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Primary Pacing Buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <button
                      type="button"
                      disabled={
                        status !== 'connected' ||
                        currentPhase === 'LOBBY' ||
                        currentPhase === 'CELEBRATE_REVEAL' ||
                        snapshot.subState === 'ACTIVE' ||
                        snapshot.subState === 'MEMORY_PREVIEW'
                      }
                      onClick={() =>
                        currentPhase === 'CHAMPION_DRAW'
                          ? sendHostCommand('host_trigger_champion_draw', { action: 'START' })
                          : sendHostCommand('START_QUESTION')
                      }
                      className="min-h-[52px] rounded-xl bg-[#06D6A0] px-4 py-3 text-sm font-bold text-[#090D16] flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-35 whitespace-nowrap"
                    >
                      <Play className="h-4 w-4" />
                      {currentPhase === 'CHAMPION_DRAW'
                        ? snapshot.subState === 'ACTIVE'
                          ? 'กำลังลุ้นแชมป์...'
                          : '🎰 เริ่มกดลุ้น!'
                        : snapshot.subState === 'ACTIVE' || snapshot.subState === 'MEMORY_PREVIEW'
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
                      onClick={() =>
                        currentPhase === 'CHAMPION_DRAW'
                          ? sendHostCommand('host_trigger_champion_draw', { action: 'REVEAL' })
                          : sendHostCommand('LOCK_AND_REVEAL')
                      }
                      className="min-h-[52px] rounded-xl bg-[#FFB703] px-4 py-3 text-sm font-bold text-[#090D16] flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-35 whitespace-nowrap"
                    >
                      <Eye className="h-4 w-4" />
                      {currentPhase === 'CHAMPION_DRAW' ? '🏆 เฉลยแชมป์ #1' : 'เฉลยคำตอบ'}
                    </button>

                    <button
                      type="button"
                      disabled={
                        status !== 'connected' ||
                        snapshot.phase === 'LOBBY' ||
                        snapshot.phase === 'CELEBRATE_REVEAL' ||
                        snapshot.subState === 'LEADERBOARD'
                      }
                      onClick={() => sendHostCommand('SHOW_LEADERBOARD')}
                      className="min-h-[52px] rounded-xl bg-[#9B5DE5] px-4 py-3 text-sm font-bold text-white flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-35 whitespace-nowrap"
                    >
                      <Trophy className="h-4 w-4" />
                      Leaderboard
                    </button>

                    <button
                      type="button"
                      disabled={status !== 'connected' || snapshot.phase === 'CELEBRATE_REVEAL'}
                      onClick={() =>
                        snapshot.phase === 'LOBBY'
                          ? sendHostCommand('SET_PHASE', { phase: 'WARMUP' })
                          : sendHostCommand('NEXT_QUESTION')
                      }
                      className="min-h-[52px] rounded-xl bg-[#00E5FF] px-4 py-3 text-sm font-bold text-[#090D16] flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-35 whitespace-nowrap"
                    >
                      <SkipForward className="h-4 w-4" />
                      {snapshot.phase === 'LOBBY'
                        ? 'เริ่ม Warm-up'
                        : snapshot.phase === 'CELEBRATE_REVEAL'
                        ? 'จบกิจกรรมแล้ว'
                        : hasMoreQuestionsInPhase
                        ? `ข้อถัดไป (${snapshot.questionIndex + 2}/${snapshot.totalPhaseQuestions})`
                        : nextPhaseMeta
                        ? `ไปด่าน ${nextPhaseMeta.step}`
                        : 'ข้อ / ด่านถัดไป'}
                    </button>
                  </div>

                  {/* Secondary Facilitator Modifiers */}
                  <div className="flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
                    <button
                      type="button"
                      onClick={() => sendHostCommand('TOGGLE_PAUSE')}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        snapshot.isPaused
                          ? 'border-[#FFB703] bg-[#FFB703]/15 text-[#FFB703]'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Pause className="h-3.5 w-3.5" />
                      {snapshot.isPaused ? 'กำลังพัก (กดเล่นต่อ)' : 'Pause เวลา'}
                    </button>

                    <button
                      type="button"
                      onClick={() => sendHostCommand('TOGGLE_FREEZE')}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        snapshot.isFrozen
                          ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {snapshot.isFrozen ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                      {snapshot.isFrozen ? 'ปลดล็อกคะแนน' : 'Score Freeze'}
                    </button>

                    <button
                      type="button"
                      onClick={() => sendHostCommand('TOGGLE_SUDDEN_DEATH')}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        snapshot.isSuddenDeath
                          ? 'border-[#FF4D6D] bg-[#FF4D6D]/15 text-[#FF4D6D]'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Flame className="h-3.5 w-3.5" />
                      Sudden Death (1.5X)
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            'ต้องการรีเซ็ตคะแนนและกลับไปหน้า Lobby ทั้งห้องใช่หรือไม่? (ผู้เล่นยังคงอยู่ในห้อง)'
                          )
                        ) {
                          sendHostCommand('RESET_SCORES');
                        }
                      }}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-400 hover:text-[#FF4D6D] cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      รีเซ็ตคะแนนทั้งห้อง
                    </button>
                  </div>
                </section>

                {/* ==================== 05B POSE GAME: EXECUTIVE ANSWER & GM SCORE PANEL ==================== */}
                {currentPhase === 'POSE_GAME' && (
                  <section className="rounded-2xl border-2 border-[#FFB703]/50 bg-gradient-to-br from-[#2a1628] via-[#1d101d] to-[#150b15] p-6 space-y-5 shadow-xl">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FFB703]/45 bg-[#FFB703]/15 px-3 py-0.5 text-[11px] font-extrabold text-[#FFB703]">
                          <Crown className="h-3.5 w-3.5" />
                          05B เกมตัดสินแชมป์ · STRIKE A POSE
                        </div>
                        <h3 className="mt-1.5 font-display text-xl font-extrabold text-white">
                          คำเฉลยจากผู้บริหาร &amp; ให้คะแนนผู้ตอบถูกบนเวที
                        </h3>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                          poseExecutiveOptionId
                            ? 'border border-[#06D6A0]/50 bg-[#06D6A0]/15 text-[#06D6A0]'
                            : 'border border-[#FFB703]/45 bg-[#FFB703]/15 text-[#FFB703]'
                        }`}
                      >
                        {poseExecutiveOptionId
                          ? '✓ เลือกคำเฉลยผู้บริหารแล้ว'
                          : 'รอเลือกคำเฉลยจากผู้บริหาร'}
                      </span>
                    </div>

                    {/* Part 1: Executive Pose Answer Selector */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-bold text-[#f4d0a4]">
                        <span>1. คำเฉลยจากผู้บริหาร (Executive Pose Answer)</span>
                        <span className="text-slate-400 font-normal">
                          กดเลือกท่าที่ผู้บริหารเลือกสดบนเวที
                        </span>
                      </div>
                      {(() => {
                        const poseOptions = snapshot.currentQuestion?.options ?? [
                          { id: 'a', label: 'ท่า A' },
                          { id: 'b', label: 'ท่า B' },
                          { id: 'c', label: 'ท่า C' },
                          { id: 'd', label: 'ท่า D' },
                        ];
                        const optionKeys = ['A', 'B', 'C', 'D'];
                        const activeExecId =
                          poseExecutiveOptionId ?? snapshot.currentQuestion?.correctOptionId ?? null;

                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {poseOptions.map((opt, idx) => {
                              const isSelected = activeExecId === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  disabled={status !== 'connected'}
                                  onClick={() =>
                                    sendHostCommand('host_set_pose_answer', { optionId: opt.id })
                                  }
                                  className={`flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all cursor-pointer disabled:opacity-45 ${
                                    isSelected
                                      ? 'border-[#06D6A0] bg-[#06D6A0]/20 text-white shadow-[0_0_20px_rgba(6,214,160,0.25)]'
                                      : 'border-[rgba(244,208,164,0.18)] bg-[#110711] text-slate-200 hover:border-[#FFB703] hover:bg-[#241324]'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span
                                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-display text-base font-extrabold ${
                                        isSelected
                                          ? 'bg-[#06D6A0] text-[#090D16]'
                                          : 'bg-[#2a1829] text-[#f4d0a4]'
                                      }`}
                                    >
                                      {opt.emoji ?? optionKeys[idx] ?? idx + 1}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="font-display text-sm font-extrabold truncate">
                                        {opt.label}
                                      </div>
                                      <div className="text-[11px] text-slate-400">
                                        {isSelected ? '✓ คำเฉลยจากผู้บริหาร' : `กดเพื่อตั้งเป็นคำเฉลย (${optionKeys[idx] ?? idx + 1})`}
                                      </div>
                                    </div>
                                  </div>
                                  {isSelected && (
                                    <Check className="h-5 w-5 shrink-0 text-[#06D6A0]" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Part 2: GM Score Panel for Active Stage Finalists */}
                    <div className="border-t border-white/10 pt-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#06D6A0]">
                          2. ให้คะแนนผู้ตอบถูก (GM Score Panel)
                        </span>
                        <span className="font-mono-num text-slate-400">
                          ให้คะแนนแล้ว {poseAwardedPlayerIds.length} คนในรอบนี้
                        </span>
                      </div>
                      {(() => {
                        const finalists =
                          snapshot.stageContenders.length > 0
                            ? snapshot.stageContenders
                            : snapshot.topPlayers.slice(0, 5);
                        if (finalists.length === 0) {
                          return (
                            <div className="rounded-xl border border-dashed border-white/15 bg-[#110711] py-4 text-center text-xs text-slate-400">
                              ยังไม่มีผู้เข้าแข่งขันบนเวที
                            </div>
                          );
                        }
                        return (
                          <div className="space-y-2">
                            {finalists.map((c) => {
                              const awarded = poseAwardedPlayerIds.includes(c.id);
                              return (
                                <div
                                  key={c.id}
                                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                                    awarded
                                      ? 'border-[#06D6A0]/55 bg-[#0a2920]/70'
                                      : 'border-[rgba(244,208,164,0.14)] bg-[#110711]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="font-mono-num text-xs font-extrabold text-[#FFB703] w-6 shrink-0">
                                      #{c.rank}
                                    </span>
                                    <span className="text-xl shrink-0">{c.avatar}</span>
                                    <div className="min-w-0">
                                      <div className="font-display text-sm font-extrabold text-white truncate">
                                        {c.nickname}
                                        {c.fullName ? ` ${c.fullName}` : ''}
                                      </div>
                                      <div className="font-mono-num text-[11px] font-bold text-[#00E5FF]">
                                        {c.score.toLocaleString()} แต้ม
                                        {awarded && (
                                          <span className="ml-2 text-[#06D6A0]">
                                            · ✓ ได้แต้มรอบนี้แล้ว
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      disabled={status !== 'connected' || awarded}
                                      onClick={() =>
                                        sendHostCommand('host_award_pose_correct', {
                                          playerId: c.id,
                                          points: 1000,
                                        })
                                      }
                                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                                        awarded
                                          ? 'border border-[#06D6A0]/40 bg-[#06D6A0]/15 text-[#06D6A0] opacity-75 cursor-default'
                                          : 'bg-[#06D6A0] text-[#090D16] hover:opacity-90 active:scale-[0.97]'
                                      }`}
                                    >
                                      {awarded ? (
                                        <>
                                          <Check className="h-3.5 w-3.5" />
                                          ตอบถูกแล้ว
                                        </>
                                      ) : (
                                        <>+1,000 ตอบถูก</>
                                      )}
                                    </button>
                                    {awarded && (
                                      <button
                                        type="button"
                                        disabled={scoreBusy}
                                        onClick={() =>
                                          handleAdjustPlayerScore(c.id, -1000, 'Pose Game Undo')
                                        }
                                        className="rounded-xl border border-[#FF4D6D]/40 bg-[#FF4D6D]/15 px-2.5 py-2 text-[11px] font-bold text-[#FF8FA3] hover:bg-[#FF4D6D]/25 cursor-pointer whitespace-nowrap"
                                        title="หักคืน 1,000 แต้มกรณีให้ผิดคน"
                                      >
                                        -1,000
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  </section>
                )}

                {/* ==================== 06 CHAMPION DRAW: LIVE SUSPENSE CONTROL ==================== */}
                {currentPhase === 'CHAMPION_DRAW' && (
                  <section className="rounded-2xl border-2 border-[#FF4D6D]/60 bg-gradient-to-br from-[#3b1228] via-[#1d101d] to-[#110711] p-6 space-y-5 shadow-2xl">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FF4D6D]/50 bg-[#FF4D6D]/20 px-3 py-0.5 text-[11px] font-extrabold text-[#ff7597]">
                          <Trophy className="h-3.5 w-3.5" />
                          06 CHAMPION SUSPENSE · ช่วงลุ้นผู้ชนะเลิศ
                        </div>
                        <h3 className="mt-1.5 font-display text-xl font-extrabold text-white">
                          ควบคุมจังหวะกดลุ้นแชมป์สดบนจอใหญ่
                        </h3>
                      </div>
                      <span className="rounded-full border border-[#f4d0a4]/40 bg-[#110711] px-3 py-1 font-mono-num text-xs font-extrabold text-[#f4d0a4]">
                        สถานะ: {snapshot.subState}
                      </span>
                    </div>

                    {/* 3-Step Visual Progress */}
                    <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
                      {[
                        { key: 'INTRO', label: '1. เตรียมลุ้น (ปิดชื่อแชมป์)' },
                        { key: 'ACTIVE', label: '2. Drumroll สุ่มไฟสปอตไลท์' },
                        { key: 'REVEAL', label: '3. ประกาศแชมป์ #1!' },
                      ].map((step) => {
                        const isCur = snapshot.subState === step.key;
                        return (
                          <div
                            key={step.key}
                            className={`rounded-xl border px-3 py-2 ${
                              isCur
                                ? 'border-[#FFB703] bg-[#FFB703]/20 text-[#FFB703]'
                                : 'border-white/10 bg-[#110711]/60 text-slate-400'
                            }`}
                          >
                            {step.label}
                          </div>
                        );
                      })}
                    </div>

                    {/* Giant Primary Action Button */}
                    <div className="flex flex-col sm:flex-row gap-3">
                      {snapshot.subState === 'INTRO' || snapshot.subState === 'LEADERBOARD' ? (
                        <button
                          type="button"
                          disabled={status !== 'connected'}
                          onClick={() =>
                            sendHostCommand('host_trigger_champion_draw', { action: 'START' })
                          }
                          className="flex-1 min-h-[64px] rounded-2xl bar-gold-gradient px-6 py-4 font-display text-lg font-extrabold text-[#110711] shadow-[0_0_30px_rgba(244,208,164,0.4)] hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45"
                        >
                          🎰 กดลุ้นผู้ชนะเลิศ! (เริ่ม Drumroll)
                        </button>
                      ) : snapshot.subState === 'ACTIVE' ? (
                        <button
                          type="button"
                          disabled={status !== 'connected'}
                          onClick={() =>
                            sendHostCommand('host_trigger_champion_draw', { action: 'REVEAL' })
                          }
                          className="flex-1 min-h-[64px] rounded-2xl bg-gradient-to-r from-[#FF4D6D] via-[#FFB703] to-[#FF4D6D] px-6 py-4 font-display text-lg font-extrabold text-[#110711] shadow-[0_0_35px_rgba(255,77,109,0.5)] hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45 animate-pulse"
                        >
                          🏆 กดเปิดเผยแชมป์ตัวจริง! (REVEAL #1)
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={status !== 'connected'}
                          onClick={() =>
                            sendHostCommand('SET_PHASE', { phase: 'CELEBRATE_REVEAL' })
                          }
                          className="flex-1 min-h-[64px] rounded-2xl bg-[#06D6A0] px-6 py-4 font-display text-lg font-extrabold text-[#090D16] shadow-xl hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45"
                        >
                          🎉 ไปหน้า 07 ฉลองแชมป์ &amp; DISC Reveal
                        </button>
                      )}
                    </div>

                    {/* Host-only preview of Top 5 Finalists */}
                    <div className="rounded-xl border border-white/10 bg-[#110711]/80 p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                        <span>ผู้เข้าชิงบนจอใหญ่ (Host เห็นคะแนน · จอใหญ่ซ่อนจนกว่าจะกดเฉลย)</span>
                        {championDrawWinnerId && (
                          <span className="text-[#FFB703]">🏆 ประกาศแชมป์แล้ว</span>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(snapshot.stageContenders.length > 0
                          ? snapshot.stageContenders
                          : snapshot.topPlayers.slice(0, 5)
                        ).map((c) => {
                          const isChamp = championDrawWinnerId === c.id;
                          return (
                            <div
                              key={c.id}
                              className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                                isChamp
                                  ? 'border-[#FFB703] bg-[#FFB703]/15 text-white'
                                  : 'border-white/10 bg-[#1d101d]/60 text-slate-200'
                              }`}
                            >
                              <span className="font-bold truncate">
                                {isChamp ? '🏆 ' : `#${c.rank} `}
                                {c.avatar} {c.nickname}
                              </span>
                              <span className="font-mono-num font-extrabold text-[#00E5FF] shrink-0">
                                {c.score.toLocaleString()}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                )}

                {/* Bot Swarm Simulator for 500-User Load & Solo Demo Testing */}
                <section className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bot className="h-5 w-5 text-[#00E5FF]" />
                      <h3 className="font-display text-lg font-bold">
                        โหมดจำลองผู้เล่น (Bot Swarm &amp; 500-User Load Test)
                      </h3>
                    </div>
                    <span className="font-mono-num text-xs text-slate-400">
                      ผู้เล่นจริง {snapshot.humanCount} · บอท {snapshot.botCount} · Broadcast Tick{' '}
                      {snapshot.tickMs}ms
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    จำลองผู้เข้าร่วมที่มีโปรไฟล์ DISC แตกต่างกันให้เข้ามาตอบคำถาม ใช้ Power-up และไต่อันดับบนจอใหญ่พร้อมกันสูงสุด 500 คนได้ทันที
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {[10, 50, 100, 500].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        disabled={botBusy}
                        onClick={() => handleSpawnBots(qty)}
                        className="rounded-xl border border-[rgba(244,208,164,0.18)] bg-[#110711] px-4 py-2 text-xs font-bold text-white hover:border-[#f4d0a4] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        +{qty} บอท
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={botBusy || snapshot.botCount === 0}
                      onClick={() => handleSpawnBots(0)}
                      className="rounded-xl border border-[#FF4D6D]/30 bg-[#FF4D6D]/10 px-4 py-2 text-xs font-bold text-[#FF4D6D] hover:bg-[#FF4D6D]/20 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                    >
                      ล้างบอททั้งหมด
                    </button>
                    <button
                      type="button"
                      disabled={botBusy}
                      onClick={handleResetAllPlayers}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#FFB703]/45 bg-[#FFB703]/15 px-4 py-2 text-xs font-bold text-[#FFB703] hover:bg-[#FFB703]/25 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      รีเซ็ตผู้เล่นช่วงทดสอบ (ล้างผู้เล่นเป็น 0)
                    </button>
                  </div>
                </section>
              </div>

              {/* Right 5 cols: Room Energy, Live Response Rate & Team Standings */}
              <div className="lg:col-span-5 space-y-6">
                <section className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-6 space-y-5">
                  <h3 className="font-display text-lg font-bold">Room Energy &amp; Response Rate</h3>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[rgba(244,208,164,0.1)] bg-[#110711] p-4">
                      <div className="text-xs text-slate-400">
                        อัตราการตอบสด{isStageRestricted ? ' (บนเวที)' : ''}
                      </div>
                      <div className="mt-1 font-display text-3xl font-extrabold tabular-nums text-white">
                        {snapshot.questionStats.totalResponses}
                        <span className="text-lg text-slate-500">/{eligibleAnswerCount}</span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-[#06D6A0] transition-all duration-300"
                          style={{ width: `${responseRatePct}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-[rgba(244,208,164,0.1)] bg-[#110711] p-4">
                      <div className="text-xs text-slate-400">Room Energy</div>
                      <div className="mt-1 font-display text-3xl font-extrabold tabular-nums text-[#FFB703]">
                        {snapshot.roomEnergy}%
                      </div>
                      <div className="mt-2 text-[11px] font-mono-num text-slate-400">
                        ความเร็วเฉลี่ย{' '}
                        {snapshot.questionStats.avgReactionMs > 0
                          ? `${(snapshot.questionStats.avgReactionMs / 1000).toFixed(2)}s`
                          : '—'}
                      </div>
                    </div>
                  </div>

                  {/* Solo Ranking & Stage Contenders */}
                  <div className="border-t border-white/10 pt-4">
                    <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
                      <span>
                        อันดับคะแนนเดี่ยว (Solo Ranking) ·{' '}
                        <strong className="text-[#00E5FF]">
                          {snapshot.stageCutoff === 'ALL'
                            ? 'ทุกคนบนเวที'
                            : `${snapshot.stageCutoff.replace('_', ' ')} (${snapshot.stageContenders.length} คน)`}
                        </strong>
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" /> อัปเดตสด
                      </span>
                    </div>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {(snapshot.stageContenders.length > 0
                        ? snapshot.stageContenders.slice(0, 10)
                        : snapshot.topPlayers.slice(0, 10).map((p) => ({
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
                          }))
                      ).map((contender) => (
                        <div
                          key={contender.id}
                          className="flex items-center justify-between rounded-xl border border-[rgba(244,208,164,0.1)] bg-[#110711] px-3.5 py-2.5 text-sm"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono-num text-xs font-bold text-[#FFB703]">
                              #{contender.rank}
                            </span>
                            <span className="text-base">{contender.avatar}</span>
                            <span className="font-semibold text-white truncate">
                              {contender.fullName
                                ? `${contender.nickname} ${contender.fullName}`
                                : contender.nickname}
                            </span>
                            {contender.employeeId && (
                              <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                                ({contender.employeeId})
                              </span>
                            )}
                            {contender.savedByAudience && (
                              <span className="rounded-full bg-[#FFB703]/20 border border-[#FFB703]/40 px-2 py-0.5 text-[10px] font-bold text-[#FFB703] shrink-0">
                                Golden Save
                              </span>
                            )}
                            {contender.supporterCount > 0 && (
                              <span
                                className="text-[11px] font-mono-num text-[#06D6A0] shrink-0"
                                title="จำนวนกองเชียร์ที่โหวตเลือก"
                              >
                                🗳️ {contender.supporterCount}
                              </span>
                            )}
                            {contender.giftScore > 0 && (
                              <span
                                className="text-[11px] font-mono-num text-[#f4d0a4] shrink-0"
                                title="คะแนนเปย์ของขวัญสะสม"
                              >
                                💎 {contender.giftScore.toLocaleString()}
                              </span>
                            )}
                            {contender.cheerCount > 0 && (
                              <span className="text-[11px] font-mono-num text-[#FF4D6D] shrink-0">
                                ♥ {contender.cheerCount}
                              </span>
                            )}
                          </div>
                          <span className="font-mono-num font-bold text-[#00E5FF]">
                            {contender.score.toLocaleString()}
                          </span>
                        </div>
                      ))}
                      {snapshot.topPlayers.length === 0 && (
                        <div className="rounded-xl bg-[#110711]/60 px-3.5 py-4 text-center text-xs text-slate-500">
                          ยังไม่มีผู้เล่นในห้อง
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Stage Knockout (คัดตัวขึ้นเวที) */}
                <section className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Swords className="h-4 w-4 text-[#FFB703]" />
                      <h3 className="font-display text-lg font-bold">
                        Stage Knockout (คัดตัวขึ้นเวที)
                      </h3>
                    </div>
                    <span className="rounded-full border border-[#FFB703]/35 bg-[#FFB703]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FFB703]">
                      {snapshot.stageCutoff === 'ALL'
                        ? `ทุกคน (${snapshot.playerCount})`
                        : `${snapshot.stageCutoff.replace('_', ' ')} · ${snapshot.stageContenders.length} คน`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    คัดผู้เล่นคะแนนสูงสุดขึ้นสู้ต่อบนเวที ส่วนผู้เล่นด้านล่างเวทีจะเปลี่ยนเป็นโหมดกองเชียร์ทันที
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { cutoff: 'ALL', label: 'ทุกคน (ALL)' },
                        { cutoff: 'TOP_10', label: 'รอบแรก TOP 10' },
                        { cutoff: 'TOP_5', label: 'รอบรอง TOP 5' },
                        { cutoff: 'TOP_3', label: 'รอบชิง TOP 3' },
                      ] as Array<{ cutoff: StageCutoff; label: string }>
                    ).map((item) => {
                      const active = snapshot.stageCutoff === item.cutoff;
                      return (
                        <button
                          key={item.cutoff}
                          type="button"
                          onClick={() =>
                            sendHostCommand('host_set_stage_cutoff', { cutoff: item.cutoff })
                          }
                          className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? 'border-[#f4d0a4] bar-gold-gradient text-[#110711]'
                              : 'border-[rgba(244,208,164,0.14)] bg-[#110711] text-[#f8eff6] hover:border-[#f4d0a4]/50 hover:bg-[#281628]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Off-App Stage Score Adjustment */}
                <section className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Award className="h-4 w-4 text-[#06D6A0]" />
                      <h3 className="font-display text-lg font-bold">
                        ให้คะแนนเกมบนเวที (Off-App Stage Score)
                      </h3>
                    </div>
                    {scoreFeedback && (
                      <span className="text-[11px] font-bold text-[#06D6A0]">{scoreFeedback}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    เลือกผู้เล่นหรือผู้เข้าแข่งขันบนเวทีเพื่อเพิ่ม/หักคะแนนจากกิจกรรมนอกแอปแบบเรียลไทม์
                  </p>

                  {(() => {
                    const scoreCandidates =
                      snapshot.stageContenders.length > 0
                        ? snapshot.stageContenders
                        : snapshot.topPlayers;
                    const targetId =
                      selectedScorePlayerId &&
                      scoreCandidates.some((c) => c.id === selectedScorePlayerId)
                        ? selectedScorePlayerId
                        : scoreCandidates[0]?.id ?? '';

                    return (
                      <div className="space-y-3">
                        <select
                          value={targetId}
                          onChange={(e) => setSelectedScorePlayerId(e.target.value)}
                          disabled={scoreCandidates.length === 0}
                          className="w-full rounded-xl border border-[rgba(244,208,164,0.18)] bg-[#110711] px-3.5 py-2.5 text-xs text-white focus:border-[#f4d0a4] focus:outline-none"
                        >
                          {scoreCandidates.length === 0 ? (
                            <option value="">— ยังไม่มีผู้เล่นในห้อง —</option>
                          ) : (
                            scoreCandidates.map((c) => (
                              <option key={c.id} value={c.id}>
                                #{c.rank} {c.avatar} {c.nickname}
                                {c.fullName ? ` ${c.fullName}` : ''}
                                {c.employeeId ? ` (${c.employeeId})` : ''} —{' '}
                                {c.score.toLocaleString()} แต้ม
                              </option>
                            ))
                          )}
                        </select>

                        <div className="flex flex-wrap items-center gap-2">
                          {[100, 300, 500, 1000, -100].map((pts) => (
                            <button
                              key={pts}
                              type="button"
                              disabled={!targetId || scoreBusy}
                              onClick={() => handleAdjustPlayerScore(targetId, pts)}
                              className={`rounded-xl border px-3 py-2 font-mono-num text-xs font-extrabold cursor-pointer disabled:opacity-40 ${
                                pts > 0
                                  ? 'border-[#06D6A0]/40 bg-[#06D6A0]/15 text-[#06D6A0] hover:bg-[#06D6A0]/25'
                                  : 'border-[#FF4D6D]/40 bg-[#FF4D6D]/15 text-[#FF8FA3] hover:bg-[#FF4D6D]/25'
                              }`}
                            >
                              {pts > 0 ? `+${pts}` : pts}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            value={customScoreDelta}
                            onChange={(e) => setCustomScoreDelta(e.target.value)}
                            placeholder="ระบุคะแนนเอง เช่น 250 หรือ -50"
                            className="flex-1 rounded-xl border border-[rgba(244,208,164,0.18)] bg-[#110711] px-3 py-2 text-xs font-mono-num text-white placeholder:text-slate-500 focus:border-[#f4d0a4] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={
                              !targetId ||
                              scoreBusy ||
                              !customScoreDelta.trim() ||
                              Number(customScoreDelta) === 0 ||
                              !Number.isFinite(Number(customScoreDelta))
                            }
                            onClick={() => {
                              const val = Math.round(Number(customScoreDelta));
                              if (val !== 0) {
                                handleAdjustPlayerScore(targetId, val);
                                setCustomScoreDelta('');
                              }
                            }}
                            className="rounded-xl bg-[#06D6A0] px-4 py-2 text-xs font-extrabold text-[#090D16] hover:opacity-90 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                          >
                            ปรับคะแนน
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </section>

                {/* Audience Engagement (กองเชียร์ด้านล่างเวที) */}
                <section className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Heart className="h-4 w-4 text-[#FF4D6D]" />
                      <h3 className="font-display text-lg font-bold">
                        Audience Engagement (กองเชียร์ด้านล่างเวที)
                      </h3>
                    </div>
                    <span className="text-xs font-mono-num text-slate-400">
                      เชียร์ {snapshot.audienceCheers.length} · เปย์ {snapshot.recentGifts?.length ?? 0}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        sendHostCommand('host_start_audience_vote', { kind: 'SAVE_WILDCARD' })
                      }
                      className="rounded-xl border border-[#06D6A0]/40 bg-[#06D6A0]/15 px-3.5 py-2.5 text-xs font-bold text-[#06D6A0] hover:bg-[#06D6A0]/25 cursor-pointer"
                    >
                      โหวตช่วยชีวิต 1 คน (Wildcard)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        sendHostCommand('host_start_audience_vote', { kind: 'CHALLENGE_SABOTAGE' })
                      }
                      className="rounded-xl border border-[#9B5DE5]/40 bg-[#9B5DE5]/15 px-3.5 py-2.5 text-xs font-bold text-[#D6B8FF] hover:bg-[#9B5DE5]/25 cursor-pointer"
                    >
                      โหวตภารกิจพิเศษบนเวที
                    </button>
                  </div>

                  {snapshot.audienceVote && (
                    <div className="rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#110711] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-white">
                          {snapshot.audienceVote.title}
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            snapshot.audienceVote.active
                              ? 'bg-[#06D6A0]/20 text-[#06D6A0]'
                              : 'bg-slate-700/60 text-slate-300'
                          }`}
                        >
                          {snapshot.audienceVote.active ? 'กำลังเปิดโหวต' : 'ปิดโหวตแล้ว'}
                        </span>
                      </div>

                      <div className="space-y-2">
                        {snapshot.audienceVote.options.map((opt) => {
                          const totalVotes = snapshot.audienceVote!.options.reduce(
                            (sum, o) => sum + o.count,
                            0
                          );
                          const pct =
                            totalVotes > 0 ? Math.round((opt.count / totalVotes) * 100) : 0;
                          const isWinner = snapshot.audienceVote?.winnerOptionId === opt.id;
                          return (
                            <div key={opt.id} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className={isWinner ? 'font-bold text-[#FFB703]' : 'text-slate-200'}>
                                  {isWinner ? '👑 ' : ''}
                                  {opt.label}
                                  {opt.subLabel ? (
                                    <span className="ml-1.5 text-[11px] text-slate-400">
                                      ({opt.subLabel})
                                    </span>
                                  ) : null}
                                </span>
                                <span className="font-mono-num font-bold text-[#00E5FF]">
                                  {opt.count} โหวต ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: isWinner ? '#FFB703' : '#00E5FF',
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {snapshot.audienceVote.active && (
                        <button
                          type="button"
                          onClick={() => sendHostCommand('host_close_audience_vote')}
                          className="w-full rounded-xl bg-[#FFB703] px-4 py-2 text-xs font-extrabold text-[#090D16] hover:opacity-90 cursor-pointer"
                        >
                          ปิดโหวตและประกาศผล
                        </button>
                      )}
                    </div>
                  )}

                  {snapshot.topSupporters.length > 0 && (
                    <div className="border-t border-white/10 pt-3">
                      <div className="mb-2 text-[11px] font-semibold text-slate-400">
                        Top กองเชียร์ (Supporters · โหวต 1 ผู้เล่น)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {snapshot.topSupporters.slice(0, 5).map((sup) => (
                          <div
                            key={sup.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(244,208,164,0.14)] bg-[#110711] px-3 py-1 text-xs"
                          >
                            <span>{sup.avatar}</span>
                            <span className="font-semibold text-white">{sup.nickname}</span>
                            <span className="text-[10px] text-slate-400">
                              เชียร์ {sup.backedPlayerName}
                            </span>
                            <span className="font-mono-num font-bold text-[#FFB703]">
                              +{sup.supporterScore}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(snapshot.topGifters ?? []).length > 0 && (
                    <div className="border-t border-white/10 pt-3">
                      <div className="mb-2 text-[11px] font-semibold text-slate-400">
                        Top สายเปย์ (Live Gifts)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(snapshot.topGifters ?? []).slice(0, 5).map((g) => (
                          <div
                            key={g.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#ff7597]/25 bg-[#110711] px-3 py-1 text-xs"
                          >
                            <span>{g.avatar}</span>
                            <span className="font-semibold text-white">{g.nickname}</span>
                            {g.lastTargetName && (
                              <span className="text-[10px] text-slate-400">
                                → {g.lastTargetName}
                              </span>
                            )}
                            <span className="font-mono-num font-bold text-[#f4d0a4]">
                              💎 {g.giftScoreSent.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                {/* 4-Direction Behavioral Telemetry Panel */}
                <section className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Activity className="h-4 w-4 text-[#00E5FF]" />
                        <h3 className="font-display text-lg font-bold">
                          4-Direction Behavioral Telemetry
                        </h3>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {discPulse?.roomInstinctHeadline ||
                          'จับสัญญาณพฤติกรรม DISC 4 มิติจากการเล่นจริง (DISC is part of the game)'}
                      </p>
                    </div>
                    <span className="rounded-full border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#00E5FF]">
                      LIVE HYBRID DISC
                    </span>
                  </div>

                  {/* 4 Animal Bars */}
                  <div className="space-y-2.5">
                    {ANIMAL_DIRECTIONS.map((item) => {
                      const count = animalCounts[item.dim] ?? 0;
                      const pct =
                        totalDiscCount > 0 ? Math.round((count / totalDiscCount) * 100) : 0;
                      const instinctCount = telemetryCounts?.[item.dim] ?? 0;
                      const instinctPct =
                        totalTelemetryCount > 0
                          ? Math.round((instinctCount / totalTelemetryCount) * 100)
                          : null;
                      return (
                        <div
                          key={item.dim}
                          className="rounded-xl border border-[rgba(244,208,164,0.1)] bg-[#110711] px-3.5 py-2.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <span aria-hidden="true">{item.emoji}</span>
                              <span className="font-bold text-white">
                                {item.animal}
                              </span>
                              <span
                                className="rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold"
                                style={{
                                  backgroundColor: `${item.color}22`,
                                  color: item.color,
                                }}
                              >
                                {item.focus}
                              </span>
                              <span className="hidden sm:inline text-[11px] text-slate-400 truncate">
                                · {item.trait}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 font-mono-num shrink-0">
                              {instinctPct !== null && (
                                <span className="text-[10px] text-slate-400">
                                  เกม {instinctPct}%
                                </span>
                              )}
                              <span className="font-bold text-white">
                                {count} ({pct}%)
                              </span>
                            </div>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: item.color,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Behavioral Signals: Speed, Power-Ups (Risk/Shield), Switches */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl bg-[#110711] p-3">
                      <div className="text-[10px] text-slate-400">ความเร็วเฉลี่ย</div>
                      <div className="mt-0.5 font-mono-num text-base font-extrabold text-[#00E5FF]">
                        {pulseAvgMs > 0 ? `${(pulseAvgMs / 1000).toFixed(2)}s` : '—'}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {fastRatioPct !== null ? `ตัดสินใจไว ${fastRatioPct}%` : 'รอข้อมูลตอบ'}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#110711] p-3">
                      <div className="text-[10px] text-slate-400">การตอบ / บนเวที</div>
                      <div className="mt-0.5 font-mono-num text-base font-extrabold text-[#06D6A0]">
                        {responseRatePct}%
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono-num">
                        บนเวที {snapshot.stageContenders.length} · เชียร์ {snapshot.audienceCheers.length}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#110711] p-3">
                      <div className="text-[10px] text-slate-400">เปลี่ยนคำตอบ</div>
                      <div className="mt-0.5 font-mono-num text-base font-extrabold text-[#FFB703]">
                        {totalSwitches}
                      </div>
                      <div className="text-[10px] text-slate-500">สัญญาณคิดทบทวน</div>
                    </div>
                  </div>

                  {/* Facilitator Coaching Cue */}
                  <div className="rounded-xl border border-[#FFB703]/30 bg-[#FFB703]/10 p-3.5">
                    <div className="flex items-start gap-2.5">
                      <Compass className="h-4 w-4 text-[#FFB703] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] font-bold text-[#FFB703]">
                          Facilitator Coaching Cue
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-100">
                          {facilitatorCue}
                        </p>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: QUESTION BANK EDITOR ==================== */}
        {activeTab === 'questions' && (
          <QuestionBankEditor
            roomId={roomId}
            questions={questions}
            onQuestionsUpdated={setQuestions}
          />
        )}

        {/* ==================== TAB 3: AI TEAM DYNAMICS REPORT ==================== */}
        {activeTab === 'report' && (
          <div className="space-y-6">
            {/* HR Individual DISC Export Card */}
            <div className="rounded-2xl border border-[rgba(244,208,164,0.2)] bg-[#1d101d] p-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#00E5FF]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#00E5FF] mb-1.5">
                  HR ANALYTICS EXPORT
                </div>
                <h2 className="font-display text-xl font-bold text-white">
                  รายงาน DISC รายบุคคล (สำหรับ HR)
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  ส่งออกผลวิเคราะห์พฤติกรรม D-I-S-C รายคนพร้อมชื่อเล่น-ชื่อจริง จุดแข็ง และแนวทางพัฒนาสำหรับฝ่ายบุคคล
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setExecModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#9B5DE5]/45 bg-[#9B5DE5]/15 px-4 py-2.5 text-xs font-bold text-[#D8B4FE] hover:bg-[#9B5DE5]/25 cursor-pointer whitespace-nowrap"
                >
                  <BarChart3 className="h-4 w-4" />
                  แดชบอร์ดสรุปผู้บริหาร &amp; HR (1 หน้า)
                </button>
                <button
                  type="button"
                  disabled={hrExportBusy}
                  onClick={() => handleHrDiscExport('excel')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#06D6A0] px-4 py-2.5 text-xs font-bold text-[#090D16] hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  ดาวน์โหลด Excel (.xls)
                </button>
                <button
                  type="button"
                  disabled={hrExportBusy}
                  onClick={() => handleHrDiscExport('csv')}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#06D6A0]/40 bg-[#06D6A0]/10 px-4 py-2.5 text-xs font-bold text-[#06D6A0] hover:bg-[#06D6A0]/20 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-4 w-4" />
                  ดาวน์โหลด CSV
                </button>
                <button
                  type="button"
                  disabled={hrExportBusy}
                  onClick={() => handleHrDiscExport('print')}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" />
                  พิมพ์ / PDF รายบุคคล
                </button>
              </div>
            </div>

            {hrExportError && (
              <div className="rounded-xl border border-[#FF4D6D]/30 bg-[#FF4D6D]/10 px-4 py-3 text-sm text-[#FF4D6D]">
                {hrExportError}
              </div>
            )}

            <div className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
              <div>
                <h2 className="font-display text-2xl font-bold">
                  AI Team Dynamics &amp; Facilitator Debrief Kit
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  สรุปจุดแข็งขององค์กร สัดส่วน DISC และคำแนะนำการโค้ชทีมจากข้อมูลการเล่นจริงในห้องนี้ด้วย DeepSeek AI
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                {report && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="h-4 w-4" />
                    พิมพ์ / บันทึก PDF
                  </button>
                )}
                <button
                  type="button"
                  disabled={reportLoading}
                  onClick={handleGenerateTeamReport}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00E5FF] px-5 py-2.5 text-xs font-bold text-[#090D16] hover:opacity-90 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" />
                  {reportLoading ? 'กำลังวิเคราะห์ข้อมูลทั้งห้อง...' : 'สร้างรายงานสรุปองค์กร AI'}
                </button>
              </div>
            </div>

            {reportError && (
              <div className="rounded-2xl border border-[#FF4D6D]/40 bg-[#FF4D6D]/10 p-4 text-sm text-[#FF4D6D]">
                {reportError}
              </div>
            )}

            {report ? (
              <article className="rounded-3xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-8 space-y-6 print:border-slate-300 print:bg-white print:text-slate-900">
                <div className="border-b border-white/10 pb-5 print:border-slate-200">
                  <div className="text-xs font-semibold text-[#00E5FF] print:text-slate-600">
                    GAME ARENA EXECUTIVE REPORT · {snapshot.roomName} · {snapshot.playerCount} PLAYERS
                  </div>
                  <h1 className="mt-2 font-display text-3xl font-extrabold">{report.headline}</h1>
                  <div className="mt-2 text-sm font-semibold text-[#FFB703] print:text-slate-700">
                    วัฒนธรรมหลักของห้องนี้: {report.dominantCulture}
                  </div>
                </div>

                <p className="text-base leading-relaxed text-slate-200 print:text-slate-800">
                  {report.executiveSummary}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {report.teamHighlights.map((th, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#110711] p-5 space-y-2 print:border-slate-200 print:bg-slate-50"
                    >
                      <div className="font-display text-lg font-bold text-[#00E5FF] print:text-slate-900">
                        {th.teamName}
                      </div>
                      <p className="text-sm text-slate-300 print:text-slate-700">
                        <strong>จุดแข็ง:</strong> {th.strength}
                      </p>
                      <p className="text-xs text-slate-400 print:text-slate-600">
                        <strong>Coaching Tip:</strong> {th.coachingTip}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#110711] p-5 print:border-slate-200 print:bg-slate-50">
                  <h3 className="font-display text-lg font-bold">
                    แนวทาง Debrief สำหรับวิทยากรและผู้นำทีม
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-slate-300 print:text-slate-800 list-disc list-inside">
                    {report.facilitatorActions.map((act, idx) => (
                      <li key={idx}>{act}</li>
                    ))}
                  </ul>
                </div>

                <blockquote className="border-t border-white/10 pt-5 font-display text-xl font-bold text-[#FFB703] print:border-slate-200 print:text-slate-900">
                  “{report.closingQuote}”
                </blockquote>
              </article>
            ) : (
              <div className="rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-12 text-center text-[#f8eff6]/65">
                กดปุ่ม “สร้างรายงานสรุปองค์กร AI” ด้านบนหลังจากมีผู้เล่นหรือบอทแข่งขันในห้องแล้ว เพื่อสร้างบทวิเคราะห์พร้อมสั่งพิมพ์เป็น PDF
              </div>
            )}
          </div>
        )}
      </main>

      {isGameMaster && currentUser && (
        <StaffManagementModal
          open={staffModalOpen}
          onClose={() => setStaffModalOpen(false)}
          currentUser={currentUser}
        />
      )}

      <ExecutiveDashboardModal
        open={execModalOpen}
        onClose={() => setExecModalOpen(false)}
        snapshot={snapshot}
      />

      {/* Room Join QR Code Modal */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 print:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQrModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-md rounded-3xl border border-[rgba(244,208,164,0.2)] bg-[#1d101d] p-6 sm:p-8 text-center shadow-2xl space-y-5">
            <button
              type="button"
              onClick={() => setQrModalOpen(false)}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="ปิดหน้าต่าง QR Code"
            >
              <X className="h-4 w-4" />
            </button>

            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#00E5FF]/15 px-3 py-1 text-[11px] font-bold text-[#00E5FF]">
                <QrCode className="h-3.5 w-3.5" />
                SCAN TO JOIN · {snapshot.playerCount} ผู้เล่นในห้อง
              </div>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
                สแกน QR Code เพื่อเข้าห้อง
              </h2>
            </div>

            {qrDataUrl ? (
              <div className="mx-auto inline-block rounded-2xl bg-white p-4 shadow-xl">
                <img
                  src={qrDataUrl}
                  alt={`QR Code เข้าร่วมห้อง ${roomId}`}
                  className="h-60 w-60 object-contain"
                />
              </div>
            ) : (
              <div className="mx-auto flex h-60 w-60 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-xs text-slate-400">
                กำลังสร้าง QR Code...
              </div>
            )}

            <div>
              <div className="text-[11px] font-semibold tracking-widest text-slate-400">
                ROOM PIN
              </div>
              <div className="font-display text-5xl font-extrabold tracking-[0.16em] text-[#00E5FF] tabular-nums">
                {roomId}
              </div>
              <div className="mt-2 text-xs text-slate-400 break-all">{joinUrl}</div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download={`game-arena-qr-${roomId}.png`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/10"
                >
                  <Download className="h-4 w-4" />
                  ดาวน์โหลด QR
                </a>
              )}
              {canControlStage && (
                <button
                  type="button"
                  onClick={() => {
                    setQrModalOpen(false);
                    onSwitchToStage();
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFB703] px-4 py-2.5 text-xs font-extrabold text-[#090D16] hover:opacity-90 cursor-pointer ${
                    qrDataUrl ? '' : 'col-span-2'
                  }`}
                >
                  <Monitor className="h-4 w-4" />
                  เปิดจอ Stage เต็มจอ
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
