import { createDefaultQuestionBank } from '../src/shared/defaultContent.ts';
import {
  computeHybridProfile,
  computeRoomDiscPulse,
  computeTelemetryDisc,
  createInitialTelemetry,
} from '../src/shared/personalityEngine.ts';
import {
  AVATAR_OPTIONS,
  GIFT_META,
  PHASE_ORDER,
  POWER_UP_META,
  TEAMS,
  type ArenaPhase,
  type ArenaQuestion,
  type AudienceCheerEvent,
  type AudienceVotePoll,
  type DiscDimension,
  type FanFavoriteSummary,
  type GifterSummary,
  type GiftType,
  type HrDiscPlayerReport,
  type LeaderboardMoments,
  type LiveGiftEvent,
  type LivePowerUpEvent,
  type PlayerPrivateState,
  type PlayerRecord,
  type PowerUpType,
  type QuestionSubState,
  type RoomPublicSnapshot,
  type StageContenderSummary,
  type StageCutoff,
  type SupporterSummary,
  type TeamId,
  type TeamStanding,
  type WinnerAwardSummary,
} from '../src/shared/types.ts';

export interface SocketLike {
  readonly readyState: number;
  send(data: string): void;
}

const WS_READY_STATE_OPEN = 1;

interface ClientSocketMeta {
  ws: SocketLike;
  role: 'player' | 'stage' | 'host';
  roomId: string;
  playerId?: string;
}

interface RoundAnswerRecord {
  optionId: string;
  text?: string;
  reactionMs: number;
  powerUp: PowerUpType | null;
}

interface ActiveRoom {
  roomId: string;
  roomName: string;
  createdAt: number;
  phase: ArenaPhase;
  subState: QuestionSubState;
  questionIndex: number;
  timerRemainingSec: number;
  timerTotalSec: number;
  questionStartedAt: number;
  isPaused: boolean;
  isFrozen: boolean;
  isSuddenDeath: boolean;
  questions: ArenaQuestion[];
  players: Map<string, PlayerRecord>; // key: player.id
  tokenToPlayerId: Map<string, string>;
  roundAnswers: Map<string, RoundAnswerRecord>;
  lastRoundResults: Map<
    string,
    { delta: number; correct: boolean; note: string }
  >;
  teamShields: Record<TeamId, boolean>;
  teamBonusScore: Record<TeamId, number>;
  recentPowerUps: LivePowerUpEvent[];
  soloMode: boolean;
  stageCutoff: StageCutoff;
  stageContenderIds: string[];
  savedByAudienceIds: Set<string>;
  championBonusAwarded: boolean;
  poseExecutiveOptionId: string | null;
  poseAwardedPlayerIds: Set<string>;
  championDrawWinnerId: string | null;
  playerShields: Set<string>;
  playerBackedId: Map<string, string>;
  playerSupporterScore: Map<string, number>;
  playerCheersSent: Map<string, number>;
  playerLastCheerAt: Map<string, number>;
  playerVotes: Map<string, { pollId: string; optionId: string }>;
  contenderCheerCounts: Map<string, number>;
  audienceCheers: AudienceCheerEvent[];
  audienceVote: AudienceVotePoll | null;
  playerGiftScoreSent: Map<string, number>;
  playerGiftScoreReceived: Map<string, number>;
  playerLastGiftTargetName: Map<string, string>;
  recentGifts: LiveGiftEvent[];
  sockets: Set<ClientSocketMeta>;
  dirty: boolean;
  dirtyPlayers: Set<string>;
  botTimers: ReturnType<typeof setTimeout>[];
  lastTickMs: number;
}

const BOT_FIRST_NAMES = [
  'ต้น', 'แพรว', 'บอส', 'มิ้นท์', 'เจมส์', 'เมย์', 'กอล์ฟ', 'ออย', 'ปาล์ม', 'เฟิร์น',
  'แบงค์', 'นุ่น', 'อาร์ม', 'จอย', 'ตั้ม', 'พลอย', 'เบียร์', 'แป้ง', 'เอิร์ธ', 'วิว',
  'นิว', 'กิ๊ฟ', 'ท็อป', 'ฝ้าย', 'แมน', 'แอน', 'โอ๊ต', 'น้ำ', 'พีท', 'มายด์',
  'เก่ง', 'ฟ้า', 'ปอนด์', 'เตย', 'ตูน', 'ปุ้ย', 'ซัน', 'จีน', 'บีม', 'ขวัญ',
];

const TEAM_IDS: TeamId[] = ['red', 'cyan', 'amber', 'emerald', 'violet'];
const DISC_KEYS: DiscDimension[] = ['D', 'I', 'S', 'C'];
const MANUAL_PACED_PHASES: ReadonlySet<ArenaPhase> = new Set([
  'LUCKY_DRAW',
  'POSE_GAME',
  'CHAMPION_DRAW',
  'FINAL_BATTLE',
]);

function randomId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function generateRoomPin(existing: Set<string>): string {
  for (let i = 0; i < 50; i++) {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    if (!existing.has(pin)) return pin;
  }
  return String(Date.now()).slice(-6);
}

export interface PersistedRoomState {
  version: 1;
  roomId: string;
  roomName: string;
  createdAt: number;
  phase: ArenaPhase;
  subState: QuestionSubState;
  questionIndex: number;
  soloMode: boolean;
  stageCutoff: StageCutoff;
  stageContenderIds: string[];
  championBonusAwarded: boolean;
  poseExecutiveOptionId: string | null;
  championDrawWinnerId: string | null;
  poseAwardedPlayerIds: string[];
  savedByAudienceIds: string[];
  playerShields: string[];
  teamShields: Record<TeamId, boolean>;
  teamBonusScore: Record<TeamId, number>;
  playerBackedId: Array<[string, string]>;
  playerSupporterScore: Array<[string, number]>;
  playerCheersSent: Array<[string, number]>;
  playerGiftScoreSent: Array<[string, number]>;
  playerGiftScoreReceived: Array<[string, number]>;
  playerLastGiftTargetName: Array<[string, string]>;
  contenderCheerCounts: Array<[string, number]>;
  tokenToPlayerId: Array<[string, string]>;
  players: PlayerRecord[];
}

export class ArenaRoomManager {
  private rooms = new Map<string, ActiveRoom>();
  private socketIndex = new Map<SocketLike, ClientSocketMeta>();
  private broadcastInterval: ReturnType<typeof setInterval> | null = null;
  private timerInterval: ReturnType<typeof setInterval> | null = null;
  private onRoomsDirtyFlushed?: (roomIds: string[]) => void;

  constructor(options?: {
    autoStartTimers?: boolean;
    defaultRoomPin?: string | null;
    onRoomsDirtyFlushed?: (roomIds: string[]) => void;
  }) {
    this.onRoomsDirtyFlushed = options?.onRoomsDirtyFlushed;
    const defaultPin =
      options?.defaultRoomPin === undefined ? '888888' : options.defaultRoomPin;
    if (defaultPin) {
      // Pre-create a ready-to-play flagship workshop room so users can test immediately
      this.createRoom('Electric Arena Workshop', defaultPin);
    }

    if (options?.autoStartTimers !== false) {
      this.startTimers();
    }
  }

  public startTimers(): void {
    if (!this.broadcastInterval) {
      // 150ms Throttled Batch Broadcast Loop (Guardrail for 500 concurrent players)
      this.broadcastInterval = setInterval(() => {
        this.flushDirtyRooms();
      }, 150);
    }
    if (!this.timerInterval) {
      // 1-second authoritative game countdown clock
      this.timerInterval = setInterval(() => {
        this.tickRoomTimers();
      }, 1000);
    }
  }

  public dispose(): void {
    if (this.broadcastInterval) {
      clearInterval(this.broadcastInterval);
      this.broadcastInterval = null;
    }
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    for (const room of this.rooms.values()) {
      this.clearBotTimers(room);
    }
  }

  public createRoom(roomName = 'Game Arena Live', preferredPin?: string): RoomPublicSnapshot {
    const existing = new Set(this.rooms.keys());
    const roomId = preferredPin && !existing.has(preferredPin)
      ? preferredPin
      : generateRoomPin(existing);

    const room: ActiveRoom = {
      roomId,
      roomName: roomName.trim() || 'Game Arena Live',
      createdAt: Date.now(),
      phase: 'LOBBY',
      subState: 'INTRO',
      questionIndex: 0,
      timerRemainingSec: 0,
      timerTotalSec: 0,
      questionStartedAt: 0,
      isPaused: false,
      isFrozen: false,
      isSuddenDeath: false,
      questions: createDefaultQuestionBank(),
      players: new Map(),
      tokenToPlayerId: new Map(),
      roundAnswers: new Map(),
      lastRoundResults: new Map(),
      teamShields: { red: false, cyan: false, amber: false, emerald: false, violet: false },
      teamBonusScore: { red: 0, cyan: 0, amber: 0, emerald: 0, violet: 0 },
      recentPowerUps: [],
      soloMode: true,
      stageCutoff: 'ALL',
      stageContenderIds: [],
      savedByAudienceIds: new Set(),
      championBonusAwarded: false,
      poseExecutiveOptionId: null,
      poseAwardedPlayerIds: new Set(),
      championDrawWinnerId: null,
      playerShields: new Set(),
      playerBackedId: new Map(),
      playerSupporterScore: new Map(),
      playerCheersSent: new Map(),
      playerLastCheerAt: new Map(),
      playerVotes: new Map(),
      contenderCheerCounts: new Map(),
      audienceCheers: [],
      audienceVote: null,
      playerGiftScoreSent: new Map(),
      playerGiftScoreReceived: new Map(),
      playerLastGiftTargetName: new Map(),
      recentGifts: [],
      sockets: new Set(),
      dirty: true,
      dirtyPlayers: new Set(),
      botTimers: [],
      lastTickMs: 1,
    };

    this.rooms.set(roomId, room);
    return this.buildPublicSnapshot(room);
  }

  public listRooms(): Array<{
    roomId: string;
    roomName: string;
    phase: ArenaPhase;
    playerCount: number;
    createdAt: number;
  }> {
    return Array.from(this.rooms.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((r) => ({
        roomId: r.roomId,
        roomName: r.roomName,
        phase: r.phase,
        playerCount: r.players.size,
        createdAt: r.createdAt,
      }));
  }

  public getRoom(roomId: string): ActiveRoom | undefined {
    return this.rooms.get(roomId);
  }

  public getRoomSnapshot(roomId: string): RoomPublicSnapshot | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    return this.buildPublicSnapshot(room);
  }

  public getRoomQuestions(roomId: string): ArenaQuestion[] | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    return room.questions;
  }

  public updateRoomQuestions(roomId: string, questions: ArenaQuestion[]): ArenaQuestion[] | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    room.questions = questions;
    const phaseQs = this.getPhaseQuestions(room, room.phase);
    if (room.questionIndex >= phaseQs.length) {
      room.questionIndex = Math.max(0, phaseQs.length - 1);
    }
    room.dirty = true;
    this.flushDirtyRooms();
    return room.questions;
  }

  public resetRoomQuestions(roomId: string): ArenaQuestion[] | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    room.questions = createDefaultQuestionBank();
    room.questionIndex = 0;
    room.dirty = true;
    this.flushDirtyRooms();
    return room.questions;
  }

  public resetRoomPlayers(roomId: string): RoomPublicSnapshot | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    this.clearBotTimers(room);
    room.players.clear();
    room.tokenToPlayerId.clear();
    room.roundAnswers.clear();
    room.lastRoundResults.clear();
    room.dirtyPlayers.clear();
    room.recentPowerUps = [];
    room.teamBonusScore = { red: 0, cyan: 0, amber: 0, emerald: 0, violet: 0 };
    room.teamShields = { red: false, cyan: false, amber: false, emerald: false, violet: false };
    room.stageCutoff = 'ALL';
    room.stageContenderIds = [];
    room.savedByAudienceIds.clear();
    room.championBonusAwarded = false;
    room.poseExecutiveOptionId = null;
    room.poseAwardedPlayerIds.clear();
    room.championDrawWinnerId = null;
    room.playerShields.clear();
    room.playerBackedId.clear();
    room.playerSupporterScore.clear();
    room.playerCheersSent.clear();
    room.playerLastCheerAt.clear();
    room.playerVotes.clear();
    room.contenderCheerCounts.clear();
    room.audienceCheers = [];
    room.audienceVote = null;
    room.playerGiftScoreSent.clear();
    room.playerGiftScoreReceived.clear();
    room.playerLastGiftTargetName.clear();
    room.recentGifts = [];
    room.phase = 'LOBBY';
    room.subState = 'INTRO';
    room.questionIndex = 0;
    room.timerRemainingSec = 0;
    room.timerTotalSec = 0;
    room.isPaused = false;
    room.isFrozen = false;
    room.isSuddenDeath = false;
    room.dirty = true;

    const snapshot = this.buildPublicSnapshot(room);
    this.flushDirtyRooms();
    return snapshot;
  }

  public getPlayerByToken(roomId: string, token: string): PlayerRecord | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const pid = room.tokenToPlayerId.get(token);
    if (!pid) return null;
    return room.players.get(pid) ?? null;
  }

  public getHrDiscReport(roomId: string): HrDiscPlayerReport[] | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    this.recalculateRanks(room);
    const allPlayers = Array.from(room.players.values());
    const humanPlayers = allPlayers.filter((p) => !p.isBot);
    const targetPlayers = (humanPlayers.length > 0 ? humanPlayers : allPlayers).sort(
      (a, b) => a.rank - b.rank
    );

    return targetPlayers.map((p) => {
      const fullName = p.fullName ?? '';
      return {
        id: p.id,
        rank: p.rank,
        nickname: p.nickname,
        fullName,
        employeeId: p.employeeId,
        displayName: fullName ? `${fullName} (${p.nickname})` : p.nickname,
        score: p.score,
        primaryStyle: p.profile.primaryStyle,
        secondaryStyle: p.profile.secondaryStyle,
        animalThai: p.profile.animalThai,
        focusAxis: p.profile.focusAxis,
        archetypeTitle: p.profile.archetypeThai || p.profile.discThaiTitle,
        discPercent: { ...p.profile.radar },
        avgReactionMs: p.telemetry.avgReactionMs,
        fastDecisions: p.telemetry.fastDecisions,
        carefulDecisions: p.telemetry.carefulDecisions,
        answerSwitches: p.telemetry.answerSwitches,
        riskAppetite: p.telemetry.riskAppetite,
        accuracyPct: Math.round((p.telemetry.accuracyRate ?? 0) * 100),
        superpower: p.profile.strengths[0] || p.profile.tagline,
        growthTip: p.profile.growthTip || p.profile.teamTip,
        giftScoreSent: room.playerGiftScoreSent.get(p.id) ?? 0,
        giftScoreReceived: room.playerGiftScoreReceived.get(p.id) ?? 0,
        limitations: p.profile.blindSpot || p.profile.limitations[0] || '',
        hrDevelopmentPlan: p.profile.growthTip || p.profile.teamTip,
      };
    });
  }

  public attachSocket(
    ws: SocketLike,
    payload: {
      roomId: string;
      role: 'player' | 'stage' | 'host';
      playerToken?: string;
      nickname?: string;
      fullName?: string;
      employeeId?: string;
      teamId?: TeamId;
      avatar?: string;
    }
  ): void {
    const room = this.rooms.get(payload.roomId);
    if (!room) {
      this.safeSend(ws, { t: 'ERR', m: 'ไม่พบห้องที่ระบุ กรุณาตรวจสอบ Room PIN 6 หลัก' });
      return;
    }

    // Remove previous socket binding if re-joining
    this.detachSocket(ws);

    const meta: ClientSocketMeta = {
      ws,
      role: payload.role,
      roomId: room.roomId,
    };

    if (payload.role === 'player') {
      let player: PlayerRecord | undefined;

      if (payload.playerToken) {
        const existingId = room.tokenToPlayerId.get(payload.playerToken);
        if (existingId) {
          player = room.players.get(existingId);
        }
      }

      if (!player) {
        const nickname = (payload.nickname ?? '').trim().slice(0, 22);
        if (!nickname) {
          this.safeSend(ws, { t: 'ERR', m: 'กรุณากรอกชื่อเล่นก่อนเข้าสู่ Game Arena' });
          return;
        }
        const fullName = (payload.fullName ?? '').trim().slice(0, 60) || undefined;
        const employeeId = (payload.employeeId ?? '').trim().slice(0, 20) || undefined;
        const teamId: TeamId =
          payload.teamId && TEAM_IDS.includes(payload.teamId)
            ? payload.teamId
            : room.soloMode
              ? 'cyan'
              : this.pickBalancedTeam(room);
        const avatar =
          payload.avatar && AVATAR_OPTIONS.includes(payload.avatar)
            ? payload.avatar
            : AVATAR_OPTIONS[room.players.size % AVATAR_OPTIONS.length];

        player = this.createPlayerRecord(nickname, teamId, avatar, false, fullName, employeeId);
        room.players.set(player.id, player);
        room.tokenToPlayerId.set(player.token, player.id);
        this.recalculateRanks(room);
      } else {
        player.connected = true;
        if (payload.nickname && payload.nickname.trim()) {
          player.nickname = payload.nickname.trim().slice(0, 22);
        }
        if (payload.fullName && payload.fullName.trim()) {
          player.fullName = payload.fullName.trim().slice(0, 60);
        }
        if (payload.employeeId && payload.employeeId.trim()) {
          player.employeeId = payload.employeeId.trim().slice(0, 20);
        }
        if (payload.teamId && TEAM_IDS.includes(payload.teamId) && room.phase === 'LOBBY') {
          player.teamId = payload.teamId;
        }
      }

      player.connected = true;
      meta.playerId = player.id;
    }

    room.sockets.add(meta);
    this.socketIndex.set(ws, meta);
    room.dirty = true;

    // Immediate initial sync on connect
    this.safeSend(ws, { t: 'S', d: this.buildPublicSnapshot(room) });
    if (meta.playerId) {
      const player = room.players.get(meta.playerId);
      if (player) {
        this.safeSend(ws, { t: 'P', d: this.buildPlayerPrivateState(room, player) });
        if (room.phase === 'DISC_TEST') {
          this.safeSend(ws, { t: 'DQ', d: this.getPhaseQuestions(room, 'DISC_TEST') });
        }
      }
    }
  }

  public detachSocket(ws: SocketLike): void {
    const meta = this.socketIndex.get(ws);
    if (!meta) return;
    this.socketIndex.delete(ws);

    const room = this.rooms.get(meta.roomId);
    if (!room) return;
    room.sockets.delete(meta);

    if (meta.playerId) {
      const stillConnected = Array.from(room.sockets).some(
        (s) => s.playerId === meta.playerId
      );
      const player = room.players.get(meta.playerId);
      if (player && !stillConnected) {
        player.connected = false;
        room.dirty = true;
      }
    }
  }

  public handleSocketMessage(ws: SocketLike, raw: string): void {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    const type = String(msg.t ?? '');

    if (type === 'PING') {
      this.safeSend(ws, { t: 'PONG', ts: Date.now() });
      return;
    }

    if (type === 'JOIN') {
      this.attachSocket(ws, {
        roomId: String(msg.r ?? ''),
        role: (msg.role as 'player' | 'stage' | 'host') || 'player',
        playerToken: typeof msg.tk === 'string' ? msg.tk : undefined,
        nickname: typeof msg.n === 'string' ? msg.n : undefined,
        fullName:
          typeof msg.fn === 'string'
            ? msg.fn
            : typeof msg.fullName === 'string'
              ? msg.fullName
              : undefined,
        employeeId:
          typeof msg.eid === 'string'
            ? msg.eid
            : typeof msg.employeeId === 'string'
              ? msg.employeeId
              : undefined,
        teamId: typeof msg.tm === 'string' ? (msg.tm as TeamId) : undefined,
        avatar: typeof msg.av === 'string' ? msg.av : undefined,
      });
      return;
    }

    const meta = this.socketIndex.get(ws);
    if (!meta) return;
    const room = this.rooms.get(meta.roomId);
    if (!room) return;

    // Player answer submission (compact JSON keys: q=questionId, v=optionId, ms=reactionMs, pu=powerUp, sw=answerSwitches, text=freeText)
    if (type === 'A' && meta.role === 'player' && meta.playerId) {
      const switches =
        typeof msg.sw === 'number' && Number.isFinite(msg.sw)
          ? Math.max(0, Math.min(10, Math.floor(msg.sw)))
          : 0;
      const text =
        typeof msg.text === 'string' ? msg.text.trim().slice(0, 120) : undefined;
      this.handlePlayerAnswer(
        room,
        meta.playerId,
        String(msg.q ?? ''),
        String(msg.v ?? ''),
        Number(msg.ms ?? 3000),
        typeof msg.pu === 'string' ? (msg.pu as PowerUpType) : null,
        switches,
        text
      );
      return;
    }

    // Live answer-switch / hesitation telemetry signal before lock-in
    if (type === 'SW' && meta.role === 'player' && meta.playerId) {
      if (room.subState === 'ACTIVE' && !room.isPaused && !room.roundAnswers.has(meta.playerId)) {
        const player = room.players.get(meta.playerId);
        if (player) {
          player.telemetry.answerSwitches += 1;
          player.telemetry.telemetryDisc = computeTelemetryDisc(player.telemetry).normalized;
          player.profile = computeHybridProfile(player.discTestScores, player.telemetry);
          room.dirtyPlayers.add(player.id);
          room.dirty = true;
        }
      }
      return;
    }

    // Self-paced DISC Fun Test answer submission
    if (type === 'DA' && meta.role === 'player' && meta.playerId) {
      this.handleDiscAnswer(
        room,
        meta.playerId,
        String(msg.q ?? ''),
        String(msg.v ?? '')
      );
      return;
    }

    // Audience 3-in-1 Engagement (available to all players, including eliminated audience)
    if (type === 'audience_back_player' && meta.role === 'player' && meta.playerId) {
      this.audienceBackPlayer(room.roomId, meta.playerId, String(msg.targetPlayerId ?? ''));
      return;
    }

    if (type === 'audience_cheer' && meta.role === 'player' && meta.playerId) {
      const targetPlayerId =
        typeof msg.targetPlayerId === 'string' && msg.targetPlayerId.trim()
          ? msg.targetPlayerId.trim()
          : undefined;
      const emoji = typeof msg.emoji === 'string' && msg.emoji.trim() ? msg.emoji.trim().slice(0, 8) : '🔥';
      this.audienceCheer(room.roomId, meta.playerId, targetPlayerId, emoji);
      return;
    }

    if (type === 'audience_vote' && meta.role === 'player' && meta.playerId) {
      this.castAudienceVote(
        room.roomId,
        meta.playerId,
        String(msg.pollId ?? ''),
        String(msg.optionId ?? '')
      );
      return;
    }

    if (type === 'audience_send_gift' && meta.role === 'player' && meta.playerId) {
      this.sendGift(
        room.roomId,
        meta.playerId,
        String(msg.targetPlayerId ?? ''),
        msg.giftType as GiftType
      );
      return;
    }

    // Direct host stage/audience commands
    if (
      (type === 'host_set_stage_cutoff' ||
        type === 'host_start_audience_vote' ||
        type === 'host_close_audience_vote' ||
        type === 'host_reset_players' ||
        type === 'host_adjust_score' ||
        type === 'host_set_pose_answer' ||
        type === 'host_award_pose_correct' ||
        type === 'host_trigger_champion_draw') &&
      meta.role === 'host'
    ) {
      this.handleHostCommand(room, type, msg);
      return;
    }

    // Host commands
    if (type === 'H' && meta.role === 'host') {
      this.handleHostCommand(room, String(msg.cmd ?? ''), msg);
    }
  }

  public spawnBots(roomId: string, count: number): RoomPublicSnapshot | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    const clamped = Math.max(0, Math.min(500, Math.floor(count)));
    if (clamped === 0) {
      this.clearBotTimers(room);
      for (const [id, player] of room.players.entries()) {
        if (player.isBot) {
          room.players.delete(id);
          room.tokenToPlayerId.delete(player.token);
          room.roundAnswers.delete(id);
        }
      }
      this.recalculateRanks(room);
      room.dirty = true;
      return this.buildPublicSnapshot(room);
    }

    // Add up to clamped total bots
    const currentBots = Array.from(room.players.values()).filter((p) => p.isBot).length;
    const toAdd = Math.max(0, Math.min(500 - currentBots, clamped));

    for (let i = 0; i < toAdd; i++) {
      const idx = currentBots + i;
      const baseName = BOT_FIRST_NAMES[idx % BOT_FIRST_NAMES.length];
      const suffix = idx >= BOT_FIRST_NAMES.length ? `${Math.floor(idx / BOT_FIRST_NAMES.length) + 1}` : '';
      const nickname = `${baseName}${suffix}`;
      const teamId = TEAM_IDS[idx % TEAM_IDS.length];
      const avatar = AVATAR_OPTIONS[idx % AVATAR_OPTIONS.length];
      const bot = this.createPlayerRecord(nickname, teamId, avatar, true);

      // Give each bot a realistic dominant DISC tendency
      const favored = DISC_KEYS[idx % 4];
      bot.discTestScores[favored] = 5;
      bot.discTestScores[DISC_KEYS[(idx + 1) % 4]] = 3;
      bot.discTestScores[DISC_KEYS[(idx + 2) % 4]] = 1;
      bot.discTestScores[DISC_KEYS[(idx + 3) % 4]] = 1;
      bot.profile = computeHybridProfile(bot.discTestScores, bot.telemetry);

      room.players.set(bot.id, bot);
      room.tokenToPlayerId.set(bot.token, bot.id);
    }

    this.recalculateRanks(room);

    // If room is currently active in a question or DISC test, trigger bots immediately
    if (room.phase === 'DISC_TEST' && room.subState === 'ACTIVE') {
      this.scheduleBotDiscCompletions(room);
    } else if (room.subState === 'ACTIVE') {
      this.scheduleBotRoundAnswers(room);
    }

    room.dirty = true;
    return this.buildPublicSnapshot(room);
  }

  private createPlayerRecord(
    nickname: string,
    teamId: TeamId,
    avatar: string,
    isBot: boolean,
    fullName?: string,
    employeeId?: string
  ): PlayerRecord {
    const telemetry = createInitialTelemetry();
    const discTestScores = { D: 0, I: 0, S: 0, C: 0 };
    return {
      id: randomId(isBot ? 'bot' : 'plr'),
      token: randomId('tk'),
      nickname,
      fullName: fullName?.trim().slice(0, 60) || undefined,
      employeeId: employeeId?.trim().slice(0, 20) || undefined,
      teamId,
      avatar,
      isBot,
      connected: true,
      score: 0,
      prevRank: 1,
      rank: 1,
      rankGain: 0,
      streak: 0,
      maxStreak: 0,
      correctCount: 0,
      answeredCount: 0,
      fastestCorrectMs: null,
      totalReactionMs: 0,
      luckyPoints: 0,
      powerUps: { double: true, steal: true, shield: true, risk: true },
      discTestScores,
      discAnsweredIds: [],
      telemetry,
      profile: computeHybridProfile(discTestScores, telemetry),
    };
  }

  private pickBalancedTeam(room: ActiveRoom): TeamId {
    const counts: Record<TeamId, number> = {
      red: 0,
      cyan: 0,
      amber: 0,
      emerald: 0,
      violet: 0,
    };
    for (const p of room.players.values()) {
      counts[p.teamId] += 1;
    }
    return TEAM_IDS.reduce((best, id) => (counts[id] < counts[best] ? id : best), 'red');
  }

  private getPhaseQuestions(room: ActiveRoom, phase: ArenaPhase): ArenaQuestion[] {
    if (phase === 'LOBBY' || phase === 'CHAMPION_DRAW' || phase === 'CELEBRATE_REVEAL') return [];
    return room.questions.filter((q) => q.phase === phase);
  }

  private getCurrentQuestion(room: ActiveRoom): ArenaQuestion | null {
    const list = this.getPhaseQuestions(room, room.phase);
    if (list.length === 0) return null;
    return list[Math.min(room.questionIndex, list.length - 1)] ?? null;
  }

  private handleHostCommand(
    room: ActiveRoom,
    cmd: string,
    payload: Record<string, unknown>
  ): void {
    switch (cmd) {
      case 'SET_PHASE': {
        const nextPhase = payload.phase as ArenaPhase;
        if (!nextPhase) return;
        this.transitionPhase(room, nextPhase);
        break;
      }
      case 'START_QUESTION': {
        if (room.phase === 'LOBBY') {
          this.transitionPhase(room, 'WARMUP');
        } else if (room.phase === 'CHAMPION_DRAW') {
          this.triggerChampionDraw(room, 'START');
        } else {
          this.startCurrentQuestion(room);
        }
        break;
      }
      case 'LOCK_AND_REVEAL': {
        if (room.phase === 'CHAMPION_DRAW') {
          this.triggerChampionDraw(room, 'REVEAL');
        } else {
          this.resolveAndRevealCurrentQuestion(room);
        }
        break;
      }
      case 'SHOW_LEADERBOARD': {
        this.clearBotTimers(room);
        room.subState = 'LEADERBOARD';
        room.timerRemainingSec = 0;
        room.dirty = true;
        break;
      }
      case 'NEXT_STEP':
      case 'NEXT_QUESTION': {
        if (room.phase === 'CHAMPION_DRAW') {
          if (room.subState === 'INTRO') {
            this.triggerChampionDraw(room, 'START');
          } else if (room.subState === 'ACTIVE') {
            this.triggerChampionDraw(room, 'REVEAL');
          } else {
            this.advanceToNextPhase(room);
          }
          break;
        }
        if (room.subState === 'ACTIVE' && room.phase !== 'DISC_TEST') {
          this.resolveAndRevealCurrentQuestion(room);
        }
        const list = this.getPhaseQuestions(room, room.phase);
        if (room.questionIndex + 1 < list.length) {
          room.questionIndex += 1;
          this.startCurrentQuestion(room);
        } else {
          this.advanceToNextPhase(room);
        }
        break;
      }
      case 'TOGGLE_PAUSE': {
        room.isPaused = !room.isPaused;
        room.dirty = true;
        break;
      }
      case 'TOGGLE_FREEZE': {
        room.isFrozen = !room.isFrozen;
        room.dirty = true;
        break;
      }
      case 'TOGGLE_SUDDEN_DEATH': {
        room.isSuddenDeath = !room.isSuddenDeath;
        room.dirty = true;
        break;
      }
      case 'RESET_SCORES': {
        this.clearBotTimers(room);
        room.phase = 'LOBBY';
        room.subState = 'INTRO';
        room.questionIndex = 0;
        room.isFrozen = false;
        room.isPaused = false;
        room.isSuddenDeath = false;
        room.roundAnswers.clear();
        room.lastRoundResults.clear();
        room.recentPowerUps = [];
        room.teamBonusScore = { red: 0, cyan: 0, amber: 0, emerald: 0, violet: 0 };
        room.teamShields = { red: false, cyan: false, amber: false, emerald: false, violet: false };
        room.stageCutoff = 'ALL';
        room.stageContenderIds = [];
        room.savedByAudienceIds.clear();
        room.championBonusAwarded = false;
        room.poseExecutiveOptionId = null;
        room.poseAwardedPlayerIds.clear();
        room.championDrawWinnerId = null;
        room.playerShields.clear();
        room.playerBackedId.clear();
        room.playerSupporterScore.clear();
        room.playerCheersSent.clear();
        room.playerLastCheerAt.clear();
        room.playerVotes.clear();
        room.contenderCheerCounts.clear();
        room.audienceCheers = [];
        room.audienceVote = null;
        room.playerGiftScoreSent.clear();
        room.playerGiftScoreReceived.clear();
        room.playerLastGiftTargetName.clear();
        room.recentGifts = [];
        for (const p of room.players.values()) {
          p.score = 0;
          p.prevRank = 1;
          p.rank = 1;
          p.rankGain = 0;
          p.streak = 0;
          p.maxStreak = 0;
          p.correctCount = 0;
          p.answeredCount = 0;
          p.fastestCorrectMs = null;
          p.totalReactionMs = 0;
          p.luckyPoints = 0;
          p.powerUps = { double: true, steal: true, shield: true, risk: true };
          p.discTestScores = { D: 0, I: 0, S: 0, C: 0 };
          p.discAnsweredIds = [];
          p.telemetry = createInitialTelemetry();
          p.profile = computeHybridProfile(p.discTestScores, p.telemetry);
          room.dirtyPlayers.add(p.id);
        }
        room.dirty = true;
        break;
      }
      case 'host_set_stage_cutoff':
      case 'SET_STAGE_CUTOFF': {
        const cutoff = payload.cutoff as StageCutoff;
        if (cutoff === 'ALL' || cutoff === 'TOP_10' || cutoff === 'TOP_5' || cutoff === 'TOP_3') {
          this.setStageCutoff(room.roomId, cutoff);
        }
        break;
      }
      case 'host_adjust_score':
      case 'ADJUST_SCORE': {
        const playerId = String(payload.playerId ?? '');
        const delta = Number(payload.delta ?? 0);
        const reason = typeof payload.reason === 'string' ? payload.reason : undefined;
        if (playerId && Number.isFinite(delta) && delta !== 0) {
          this.adjustPlayerScore(room.roomId, playerId, delta, reason);
        }
        break;
      }
      case 'host_start_audience_vote':
      case 'START_AUDIENCE_VOTE': {
        const kind = payload.kind as 'SAVE_WILDCARD' | 'CHALLENGE_SABOTAGE';
        if (kind === 'SAVE_WILDCARD' || kind === 'CHALLENGE_SABOTAGE') {
          const title = typeof payload.title === 'string' ? payload.title : undefined;
          this.startAudienceVote(room.roomId, kind, title);
        }
        break;
      }
      case 'host_close_audience_vote':
      case 'CLOSE_AUDIENCE_VOTE': {
        this.closeAudienceVote(room.roomId);
        break;
      }
      case 'host_reset_players':
      case 'RESET_PLAYERS': {
        this.resetRoomPlayers(room.roomId);
        break;
      }
      case 'host_set_pose_answer':
      case 'SET_POSE_ANSWER': {
        const optionId = String(payload.optionId ?? '').trim();
        if (optionId) {
          this.setPoseExecutiveAnswer(room.roomId, optionId);
        }
        break;
      }
      case 'host_award_pose_correct':
      case 'AWARD_POSE_CORRECT': {
        const playerId = String(payload.playerId ?? '').trim();
        const points =
          typeof payload.points === 'number' && Number.isFinite(payload.points)
            ? payload.points
            : undefined;
        if (playerId) {
          this.awardPoseCorrect(room.roomId, playerId, points);
        }
        break;
      }
      case 'host_trigger_champion_draw':
      case 'TRIGGER_CHAMPION_DRAW': {
        const action =
          payload.action === 'START' || payload.action === 'REVEAL'
            ? payload.action
            : undefined;
        this.triggerChampionDraw(room, action);
        break;
      }
      default:
        break;
    }
  }

  private advanceToNextPhase(room: ActiveRoom): void {
    const idx = PHASE_ORDER.indexOf(room.phase);
    if (idx === -1) {
      this.transitionPhase(room, 'CELEBRATE_REVEAL');
      return;
    }
    const next = PHASE_ORDER[Math.min(PHASE_ORDER.length - 1, idx + 1)];
    this.transitionPhase(room, next);
  }

  private transitionPhase(room: ActiveRoom, nextPhase: ArenaPhase): void {
    this.clearBotTimers(room);
    room.phase = nextPhase;
    room.questionIndex = 0;
    room.isPaused = false;
    room.roundAnswers.clear();
    room.lastRoundResults.clear();
    room.teamShields = { red: false, cyan: false, amber: false, emerald: false, violet: false };

    const PRE_FINALS_PHASES: ReadonlySet<ArenaPhase> = new Set([
      'LOBBY',
      'WARMUP',
      'DISC_TEST',
      'SPEED_BATTLE',
      'CRAZY_CHOICE',
      'CHALLENGE_MODE',
    ]);

    if (PRE_FINALS_PHASES.has(nextPhase)) {
      if (room.stageCutoff !== 'ALL' || room.stageContenderIds.length > 0) {
        room.stageCutoff = 'ALL';
        room.stageContenderIds = [];
        room.savedByAudienceIds.clear();
      }
      room.championBonusAwarded = false;
      room.championDrawWinnerId = null;
      room.poseExecutiveOptionId = null;
      room.poseAwardedPlayerIds.clear();
    } else if (nextPhase === 'LUCKY_DRAW') {
      room.championBonusAwarded = false;
      room.championDrawWinnerId = null;
      room.poseExecutiveOptionId = null;
      room.poseAwardedPlayerIds.clear();
      this.applyStageCutoff(room, 'TOP_10');
    } else if (nextPhase === 'POSE_GAME') {
      room.championBonusAwarded = false;
      room.championDrawWinnerId = null;
      room.poseAwardedPlayerIds.clear();
      const poseQ = this.getCurrentQuestion(room);
      room.poseExecutiveOptionId = poseQ?.correctOptionId ?? null;
      if (room.stageCutoff !== 'TOP_5' || room.stageContenderIds.length === 0) {
        this.applyStageCutoff(room, 'TOP_5');
      }
    } else if (nextPhase === 'CHAMPION_DRAW') {
      room.championDrawWinnerId = null;
      if (room.stageCutoff === 'ALL' || room.stageContenderIds.length === 0) {
        this.applyStageCutoff(room, 'TOP_5');
      }
    } else if (nextPhase === 'FINAL_BATTLE') {
      room.championBonusAwarded = false;
      room.championDrawWinnerId = null;
      if (room.stageCutoff !== 'TOP_3' || room.stageContenderIds.length === 0) {
        this.applyStageCutoff(room, 'TOP_3');
      }
    }

    if (nextPhase === 'LOBBY') {
      room.subState = 'INTRO';
      room.timerRemainingSec = 0;
      room.timerTotalSec = 0;
      room.isFrozen = false;
    } else if (nextPhase === 'DISC_TEST') {
      room.subState = 'ACTIVE';
      room.timerTotalSec = 180;
      room.timerRemainingSec = 180;
      room.questionStartedAt = Date.now();
      // Push all DISC questions to connected players immediately
      const discQuestions = this.getPhaseQuestions(room, 'DISC_TEST');
      for (const sock of room.sockets) {
        if (sock.role === 'player') {
          this.safeSend(sock.ws, { t: 'DQ', d: discQuestions });
        }
      }
      this.scheduleBotDiscCompletions(room);
    } else if (nextPhase === 'CHAMPION_DRAW') {
      room.subState = 'INTRO';
      room.timerRemainingSec = 0;
      room.timerTotalSec = 0;
      room.championDrawWinnerId = null;
      this.recalculateRanks(room);
    } else if (nextPhase === 'CELEBRATE_REVEAL') {
      room.isFrozen = false;
      room.subState = 'REVEAL';
      room.timerRemainingSec = 0;
      room.timerTotalSec = 0;
      this.recalculateRanks(room);

      const champion = this.getChampionPlayer(room);
      room.championDrawWinnerId = champion?.id ?? null;

      if (!room.championBonusAwarded && champion) {
        const stageSet = new Set(room.stageContenderIds);
        this.awardAudienceBackerBonuses(
          room,
          new Set([champion.id]),
          stageSet,
          500,
          `🏆 ทายแชมป์ ${champion.nickname} ถูกต้อง! รับโบนัสสะสม +500 คะแนนทายแชมป์!`
        );
        room.championBonusAwarded = true;
      }

      for (const p of room.players.values()) {
        p.profile = computeHybridProfile(p.discTestScores, p.telemetry);
        room.dirtyPlayers.add(p.id);
      }
    } else {
      room.subState = 'INTRO';
      room.timerRemainingSec = 0;
      room.timerTotalSec = 0;
    }

    for (const p of room.players.values()) {
      room.dirtyPlayers.add(p.id);
    }
    room.dirty = true;
  }

  private startCurrentQuestion(room: ActiveRoom): void {
    this.clearBotTimers(room);

    if (room.phase === 'CHAMPION_DRAW') {
      this.triggerChampionDraw(room, 'START');
      return;
    }

    if (room.phase === 'DISC_TEST') {
      room.subState = 'ACTIVE';
      room.timerTotalSec = 180;
      room.timerRemainingSec = 180;
      room.dirty = true;
      this.scheduleBotDiscCompletions(room);
      return;
    }

    const q = this.getCurrentQuestion(room);
    if (!q) return;

    if (room.phase === 'LUCKY_DRAW' && q.correctOptionId !== 'a' && q.correctOptionId !== 'b') {
      q.correctOptionId = Math.random() < 0.5 ? 'a' : 'b';
    }

    if (room.phase === 'POSE_GAME') {
      room.poseAwardedPlayerIds.clear();
      room.poseExecutiveOptionId = q.correctOptionId ?? room.poseExecutiveOptionId ?? null;
    }

    room.roundAnswers.clear();
    room.lastRoundResults.clear();
    room.teamShields = { red: false, cyan: false, amber: false, emerald: false, violet: false };
    room.isPaused = false;

    for (const p of room.players.values()) {
      room.dirtyPlayers.add(p.id);
    }

    // Memory Challenge starts with a 6-second visual memorization window before unlocking answers
    if (q.challengeKind === 'memory') {
      room.subState = 'MEMORY_PREVIEW';
      room.timerTotalSec = 6;
      room.timerRemainingSec = 6;
      room.questionStartedAt = Date.now();
      room.dirty = true;
      return;
    }

    room.subState = 'ACTIVE';
    const baseLimit =
      room.phase === 'CHALLENGE_MODE' ? Math.max(30, q.timeLimitSec || 30) : q.timeLimitSec;
    const limit = MANUAL_PACED_PHASES.has(room.phase)
      ? 0
      : room.isSuddenDeath
        ? Math.max(8, Math.floor(baseLimit * 0.65))
        : baseLimit;
    room.timerTotalSec = limit;
    room.timerRemainingSec = limit;
    room.questionStartedAt = Date.now();
    room.dirty = true;
    this.scheduleBotRoundAnswers(room);
  }

  private handleDiscAnswer(
    room: ActiveRoom,
    playerId: string,
    questionId: string,
    optionId: string
  ): void {
    if (room.phase !== 'DISC_TEST') return;
    const player = room.players.get(playerId);
    if (!player) return;
    if (room.stageCutoff !== 'ALL' && !this.isPlayerOnStage(room, playerId)) {
      return;
    }
    if (player.discAnsweredIds.includes(questionId)) return;

    const q = room.questions.find((item) => item.id === questionId && item.phase === 'DISC_TEST');
    if (!q) return;
    const opt = q.options.find((o) => o.id === optionId);
    if (!opt || !opt.discWeight) return;

    player.discAnsweredIds.push(questionId);
    player.discTestScores[opt.discWeight] += 1;
    player.score += 50; // Small engagement reward per DISC card
    player.profile = computeHybridProfile(player.discTestScores, player.telemetry);

    this.recalculateRanks(room);
    room.dirtyPlayers.add(player.id);
    room.dirty = true;
  }

  private handlePlayerAnswer(
    room: ActiveRoom,
    playerId: string,
    questionId: string,
    optionId: string,
    clientReactionMs: number,
    powerUp: PowerUpType | null,
    answerSwitches = 0,
    textAnswer?: string
  ): void {
    if (room.subState !== 'ACTIVE' || room.isPaused) return;
    const q = this.getCurrentQuestion(room);
    if (!q || q.id !== questionId) return;
    if (room.roundAnswers.has(playerId)) return; // Idempotent guard

    const player = room.players.get(playerId);
    if (!player) return;
    if (room.stageCutoff !== 'ALL' && !this.isPlayerOnStage(room, playerId)) {
      return;
    }

    const isTextMode = q.inputMode === 'word_cloud' || q.inputMode === 'text';
    const cleanText = (textAnswer ?? optionId).trim().slice(0, 120);
    if (isTextMode) {
      if (!cleanText) return;
    } else if (!q.options.some((o) => o.id === optionId)) {
      return;
    }

    const serverElapsed = Math.max(250, Date.now() - room.questionStartedAt);
    const reactionMs = Math.min(
      q.timeLimitSec * 1000,
      Math.max(250, Math.min(clientReactionMs || serverElapsed, serverElapsed + 400))
    );

    let appliedPowerUp: PowerUpType | null = null;
    if (room.phase === 'FINAL_BATTLE' && powerUp && player.powerUps[powerUp]) {
      appliedPowerUp = powerUp;
      player.powerUps[powerUp] = false;

      if (powerUp === 'shield') {
        if (room.soloMode) {
          room.playerShields.add(player.id);
        }
        room.teamShields[player.teamId] = true;
        player.telemetry.collaborativePowerUps += 1;
        player.telemetry.shieldCount += 1;
      } else if (powerUp === 'double') {
        player.telemetry.collaborativePowerUps += 1;
        player.telemetry.doubleCount += 1;
      } else if (powerUp === 'steal') {
        player.telemetry.competitivePowerUps += 1;
        player.telemetry.stealCount += 1;
      } else if (powerUp === 'risk') {
        player.telemetry.competitivePowerUps += 1;
        player.telemetry.riskCount += 1;
      }

      const totalPu =
        player.telemetry.riskCount +
        player.telemetry.stealCount +
        player.telemetry.shieldCount +
        player.telemetry.doubleCount;
      player.telemetry.riskAppetite =
        totalPu > 0
          ? Number(
              (
                (player.telemetry.riskCount * 1.0 + player.telemetry.stealCount * 0.8) /
                totalPu
              ).toFixed(2)
            )
          : 0;

      const meta = POWER_UP_META[powerUp];
      const evt: LivePowerUpEvent = {
        id: randomId('pu'),
        playerName: player.nickname,
        teamId: player.teamId,
        powerUp,
        message: `${player.nickname} เปิดการ์ด ${meta.name}!`,
        timestamp: Date.now(),
      };
      room.recentPowerUps = [evt, ...room.recentPowerUps].slice(0, 6);
    }

    // Update reaction speed & hesitation telemetry immediately
    player.answeredCount += 1;
    player.totalReactionMs += reactionMs;
    player.telemetry.totalAnswers = player.answeredCount;
    player.telemetry.avgReactionMs = Math.round(player.totalReactionMs / player.answeredCount);
    player.telemetry.minReactionMs =
      player.telemetry.minReactionMs === null
        ? reactionMs
        : Math.min(player.telemetry.minReactionMs, reactionMs);
    player.telemetry.maxReactionMs =
      player.telemetry.maxReactionMs === null
        ? reactionMs
        : Math.max(player.telemetry.maxReactionMs, reactionMs);
    player.telemetry.reactionTimeHistory.push(reactionMs);

    if (reactionMs < 3800) {
      player.telemetry.fastDecisions += 1;
    } else if (reactionMs > 6500) {
      player.telemetry.carefulDecisions += 1;
    }

    if (answerSwitches > 0) {
      player.telemetry.answerSwitches += answerSwitches;
    }

    // Option discWeight subtly enriches in-game behavioral DISC telemetry (and warm-up self-test)
    const pickedOption = q.options.find((o) => o.id === optionId);
    if (pickedOption?.discWeight) {
      player.telemetry.telemetryDiscRaw[pickedOption.discWeight] += 1;
      if (room.phase === 'WARMUP') {
        player.discTestScores[pickedOption.discWeight] += 0.5;
      }
    }

    player.telemetry.telemetryDisc = computeTelemetryDisc(player.telemetry).normalized;

    room.roundAnswers.set(playerId, {
      optionId: isTextMode ? optionId || 'text' : optionId,
      text: isTextMode ? cleanText : undefined,
      reactionMs,
      powerUp: appliedPowerUp,
    });

    player.profile = computeHybridProfile(player.discTestScores, player.telemetry);
    room.dirtyPlayers.add(player.id);
    room.dirty = true;
  }

  private resolveAndRevealCurrentQuestion(room: ActiveRoom): void {
    this.clearBotTimers(room);

    if (room.phase === 'CHAMPION_DRAW') {
      this.triggerChampionDraw(room, 'REVEAL');
      return;
    }

    if (room.phase === 'DISC_TEST') {
      room.subState = 'REVEAL';
      room.timerRemainingSec = 0;
      room.dirty = true;
      return;
    }

    const q = this.getCurrentQuestion(room);
    if (!q || room.subState === 'REVEAL') return;

    // Save previous ranks before updating scores for "Biggest Climber" moment
    for (const p of room.players.values()) {
      p.prevRank = p.rank;
    }

    if (room.phase === 'LUCKY_DRAW') {
      if (q.correctOptionId !== 'a' && q.correctOptionId !== 'b') {
        q.correctOptionId = Math.random() < 0.5 ? 'a' : 'b';
      }
      const redCardId = q.correctOptionId;

      const contenders =
        room.stageCutoff !== 'ALL' && room.stageContenderIds.length > 0
          ? room.stageContenderIds
              .map((id) => room.players.get(id))
              .filter((p): p is PlayerRecord => Boolean(p))
          : Array.from(room.players.values())
              .sort((a, b) => a.rank - b.rank)
              .slice(0, 10);

      const contenderIdSet = new Set(contenders.map((p) => p.id));
      const redWinners: PlayerRecord[] = [];
      const redWinnerSet = new Set<string>();

      for (const p of contenders) {
        const ans = room.roundAnswers.get(p.id);
        const pickedRed = Boolean(ans && ans.optionId === redCardId);
        if (pickedRed) {
          const bonus = Math.max(1000, Math.round(p.score * 1.5));
          p.score = Math.max(0, p.score + bonus);
          p.correctCount += 1;
          p.streak += 1;
          p.maxStreak = Math.max(p.maxStreak, p.streak);
          redWinners.push(p);
          redWinnerSet.add(p.id);
          room.lastRoundResults.set(p.id, {
            delta: bonus,
            correct: true,
            note: '🔴 จับได้ใบแดง! รับโบนัส x2.5 ผ่านเข้ารอบ!',
          });
        } else {
          p.streak = 0;
          room.lastRoundResults.set(p.id, {
            delta: 0,
            correct: false,
            note: '⚫ จับได้ใบดำ! ตกรอบบนเวที',
          });
        }
        room.dirtyPlayers.add(p.id);
      }

      // Accurate audience backers earn cumulative supporterScore bonus (without inflating main score)
      this.awardAudienceBackerBonuses(
        room,
        redWinnerSet,
        contenderIdSet,
        200,
        '🎯 ทายใบแดงแม่นยำ! รับโบนัสสะสม +200 คะแนนทายแชมป์!'
      );

      this.recalculateRanks(room);

      // Cut from Top 10 -> Top 5 (prioritizing Red Card winners, then highest-ranked contenders)
      this.applyStageCutoff(room, 'TOP_5', redWinnerSet);

      // Update elimination notes for anyone who picked Red Card but missed Top 5 cutoff, or survived by rank
      const top5Set = new Set(room.stageContenderIds);
      for (const p of contenders) {
        if (top5Set.has(p.id) && !redWinnerSet.has(p.id)) {
          room.lastRoundResults.set(p.id, {
            delta: 0,
            correct: false,
            note: '⚫ จับได้ใบดำ แต่คะแนนรวมติด Top 5 เข้ารอบต่อไป!',
          });
          room.dirtyPlayers.add(p.id);
        } else if (!top5Set.has(p.id) && redWinnerSet.has(p.id)) {
          const prevRes = room.lastRoundResults.get(p.id);
          room.lastRoundResults.set(p.id, {
            delta: prevRes?.delta ?? 0,
            correct: true,
            note: '🔴 จับได้ใบแดงรับโบนัส! แต่คะแนนรวมไม่ติด Top 5',
          });
          room.dirtyPlayers.add(p.id);
        }
      }

      room.subState = 'REVEAL';
      room.timerRemainingSec = 0;
      room.dirty = true;
      return;
    }

    // Tally option counts for Crazy Choice & stats
    const optionCounts: Record<string, number> = {};
    for (const opt of q.options) optionCounts[opt.id] = 0;
    for (const ans of room.roundAnswers.values()) {
      optionCounts[ans.optionId] = (optionCounts[ans.optionId] ?? 0) + 1;
    }

    let majorityOptionId: string | null = null;
    let majorityCount = -1;
    let minorityOptionId: string | null = null;
    let minorityCount = Infinity;

    for (const [optId, cnt] of Object.entries(optionCounts)) {
      if (cnt > majorityCount) {
        majorityCount = cnt;
        majorityOptionId = optId;
      }
      if (cnt > 0 && cnt < minorityCount) {
        minorityCount = cnt;
        minorityOptionId = optId;
      }
    }
    if (minorityOptionId === majorityOptionId) {
      minorityOptionId = null;
    }

    const basePoints = q.pointsBase ?? 600;
    const suddenMultiplier = room.isSuddenDeath ? 1.5 : 1;

    // Score every answering player
    for (const [playerId, ans] of room.roundAnswers.entries()) {
      const player = room.players.get(playerId);
      if (!player) continue;

      let delta = 0;
      let isCorrect = false;
      let note = '';

      if (room.phase === 'WARMUP') {
        isCorrect = true;
        const speedBonus = Math.round(
          Math.max(0, 1 - ans.reactionMs / (q.timeLimitSec * 1000)) * 150
        );
        delta = basePoints + speedBonus;
        note = 'อุ่นเครื่องสำเร็จ! รับคะแนนแรกเริ่ม';
      } else if (room.phase === 'CRAZY_CHOICE') {
        if (ans.optionId === majorityOptionId) {
          isCorrect = true;
          player.telemetry.majorityMatches += 1;
          player.streak += 1;
          player.maxStreak = Math.max(player.maxStreak, player.streak);
          player.correctCount += 1;
          delta = Math.round((basePoints + Math.min(player.streak * 60, 300)) * suddenMultiplier);
          note = 'ใจตรงกับคนส่วนใหญ่ในห้อง!';
        } else if (q.minorityBonus && ans.optionId === minorityOptionId) {
          isCorrect = true;
          player.telemetry.independentChoices += 1;
          player.luckyPoints += 500;
          delta = Math.round(500 * suddenMultiplier);
          note = 'Lucky Minority Bonus! คิดต่างแต่ได้แต้ม!';
        } else {
          player.telemetry.independentChoices += 1;
          player.streak = 0;
          delta = 0;
          note = 'สไตล์คิดต่าง ไม่ซ้ำเสียงส่วนใหญ่';
        }
      } else if (room.phase === 'POSE_GAME') {
        if (room.poseAwardedPlayerIds.has(player.id)) {
          // Already scored by Game Master via host_award_pose_correct; avoid double-scoring
          continue;
        }
        const executiveOptionId = (
          q.correctOptionId ??
          room.poseExecutiveOptionId ??
          ''
        )
          .trim()
          .toLowerCase();
        isCorrect =
          executiveOptionId.length > 0 &&
          ans.optionId.trim().toLowerCase() === executiveOptionId;
        if (isCorrect) {
          player.correctCount += 1;
          player.streak += 1;
          player.maxStreak = Math.max(player.maxStreak, player.streak);
          delta = Math.max(100, Math.round(q.pointsBase ?? 1000));
          note = `🦸 ท่าเป๊ะเหมือนผู้บริหาร! รับ +${delta.toLocaleString()} แต้มตัดสินแชมป์!`;
        } else {
          player.streak = 0;
          delta = 0;
          note = 'เกือบเป๊ะ! ลุ้นผลผู้ชนะเลิศในช่วงถัดไป';
        }
      } else {
        // SPEED_BATTLE, CHALLENGE_MODE, FINAL_BATTLE
        const expectedOptionId = (q.correctOptionId ?? (q.id === 'ch-4' ? 'b' : ''))
          .trim()
          .toLowerCase();
        isCorrect =
          expectedOptionId.length > 0 &&
          ans.optionId.trim().toLowerCase() === expectedOptionId;
        if (isCorrect) {
          player.correctCount += 1;
          player.streak += 1;
          player.maxStreak = Math.max(player.maxStreak, player.streak);
          if (player.fastestCorrectMs === null || ans.reactionMs < player.fastestCorrectMs) {
            player.fastestCorrectMs = ans.reactionMs;
          }
          const safeLimitMs = Math.max(1, q.timeLimitSec || 30) * 1000;
          const speedRatio = Math.max(0, 1 - ans.reactionMs / safeLimitMs);
          const speedBonus = Math.round(speedRatio * 400);
          const streakBonus = Math.min((player.streak - 1) * 100, 400);
          delta = Math.round((basePoints + speedBonus + streakBonus) * suddenMultiplier);
          note = player.streak >= 3 ? `Combo x${player.streak}! ตอบถูกและไวมาก` : 'ตอบถูกต้อง!';
        } else {
          player.streak = 0;
          delta = 0;
          note = 'เกือบแล้ว! ลุยต่อข้อถัดไป';
        }

        // Resolve Final Battle Power-Up cards
        if (room.phase === 'FINAL_BATTLE' && ans.powerUp) {
          if (ans.powerUp === 'double' && isCorrect) {
            delta *= 2;
            note = '2X Point สำเร็จ! คะแนนพุ่งคูณสอง';
          } else if (ans.powerUp === 'risk') {
            if (isCorrect) {
              delta = Math.round(delta * 2.5);
              player.luckyPoints += 800;
              note = 'Risk It แตก! รับคะแนน 2.5 เท่า!';
            } else {
              delta = -400;
              note = 'Risk It พลาดเป้า โดนหัก 400 แต้ม';
            }
          } else if (ans.powerUp === 'shield') {
            delta += 150;
            note = isCorrect ? 'ตอบถูก + กางโล่พิทักษ์ทีม (+150)' : 'กางโล่พิทักษ์ทีม (+150)';
          } else if (ans.powerUp === 'steal') {
            if (room.soloMode) {
              const candidatesAbove = Array.from(room.players.values())
                .filter(
                  (p) =>
                    p.id !== player.id &&
                    this.isPlayerOnStage(room, p.id) &&
                    p.rank < player.rank &&
                    p.score > 0
                )
                .sort((a, b) => a.rank - b.rank);
              const unshieldedTarget = candidatesAbove.find((p) => !room.playerShields.has(p.id));
              if (unshieldedTarget) {
                const stolen = Math.min(350, unshieldedTarget.score);
                unshieldedTarget.score = Math.max(0, unshieldedTarget.score - stolen);
                delta += stolen;
                room.dirtyPlayers.add(unshieldedTarget.id);
                note = `ขโมย +${stolen} แต้มจาก ${unshieldedTarget.nickname} สำเร็จ!`;
              } else if (candidatesAbove.length > 0) {
                note = 'ผู้เล่นอันดับบนกาง Shield กันไว้ได้!';
              } else {
                note = 'คุณอยู่อันดับสูงสุดแล้ว ไม่มีเป้าหมายให้ขโมย';
              }
            } else {
              const target = this.findRivalTeamToSteal(room, player.teamId);
              if (target && !room.teamShields[target]) {
                room.teamBonusScore[target] -= 350;
                delta += 350;
                note = `ขโมย +350 แต้มจากทีมคู่แข่งสำเร็จ!`;
              } else if (target && room.teamShields[target]) {
                note = `ทีมคู่แข่งกาง Shield กันไว้ได้!`;
              }
            }
          }
        }
      }

      player.score = Math.max(0, player.score + delta);
      player.telemetry.accuracyRate =
        player.answeredCount > 0 ? player.correctCount / player.answeredCount : 0;
      player.telemetry.streakResilience = Math.max(
        player.telemetry.streakResilience,
        player.maxStreak + (room.isSuddenDeath && isCorrect ? 1 : 0)
      );
      player.telemetry.telemetryDisc = computeTelemetryDisc(player.telemetry).normalized;
      player.profile = computeHybridProfile(player.discTestScores, player.telemetry);

      room.lastRoundResults.set(player.id, { delta, correct: isCorrect, note });
      room.dirtyPlayers.add(player.id);
    }

    // Mark non-answering stage players' round result (preserve GM-awarded POSE_GAME results)
    for (const p of room.players.values()) {
      if (!room.roundAnswers.has(p.id) && this.isPlayerOnStage(room, p.id)) {
        if (room.phase === 'POSE_GAME' && room.poseAwardedPlayerIds.has(p.id)) {
          continue;
        }
        p.streak = 0;
        room.lastRoundResults.set(p.id, {
          delta: 0,
          correct: false,
          note: 'หมดเวลาก่อนส่งคำตอบ',
        });
        room.dirtyPlayers.add(p.id);
      }
    }

    this.recalculateRanks(room);
    if (room.phase === 'POSE_GAME') {
      const currentContenderSet = new Set(room.stageContenderIds);
      const executiveOptionId = (
        q.correctOptionId ??
        room.poseExecutiveOptionId ??
        ''
      )
        .trim()
        .toLowerCase();
      const newlyCorrectContenders = new Set<string>();
      if (executiveOptionId.length > 0) {
        for (const [pid, ans] of room.roundAnswers.entries()) {
          if (
            !room.poseAwardedPlayerIds.has(pid) &&
            ans.optionId.trim().toLowerCase() === executiveOptionId
          ) {
            newlyCorrectContenders.add(pid);
            room.poseAwardedPlayerIds.add(pid);
          }
        }
      }
      if (newlyCorrectContenders.size > 0) {
        this.awardAudienceBackerBonuses(
          room,
          newlyCorrectContenders,
          currentContenderSet,
          250,
          '🎯 ผู้เข้าชิงที่คุณเชียร์ทำท่าตรงผู้บริหาร! รับโบนัสสะสม +250 คะแนนทายแชมป์!'
        );
      }
      // Keep Top 5 contenders alive into CHAMPION_DRAW for maximum suspense
    } else if (room.phase === 'FINAL_BATTLE') {
      const currentContenderSet = new Set(room.stageContenderIds);
      const expectedOptionId = (q.correctOptionId ?? '').trim().toLowerCase();
      const correctContenders = new Set<string>();
      for (const [pid, ans] of room.roundAnswers.entries()) {
        if (
          expectedOptionId.length > 0 &&
          ans.optionId.trim().toLowerCase() === expectedOptionId
        ) {
          correctContenders.add(pid);
        }
      }
      this.awardAudienceBackerBonuses(
        room,
        correctContenders,
        currentContenderSet,
        300,
        '🎯 ผู้เล่นที่คุณเชียร์ตอบถูกในรอบชิง! รับโบนัสสะสม +300 คะแนนทายแชมป์!'
      );
    }
    room.subState = 'REVEAL';
    room.timerRemainingSec = 0;
    room.dirty = true;
  }

  private awardAudienceBackerBonuses(
    room: ActiveRoom,
    winningContenderIds: ReadonlySet<string>,
    activeContenderIds: ReadonlySet<string>,
    bonusPoints: number,
    note: string
  ): void {
    if (winningContenderIds.size === 0 || bonusPoints <= 0) return;

    for (const [backerId, targetId] of room.playerBackedId.entries()) {
      if (!winningContenderIds.has(targetId)) continue;
      // Only non-finalist audience members earn audience prediction bonuses
      if (room.stageCutoff !== 'ALL' && activeContenderIds.has(backerId)) continue;
      if (backerId === targetId) continue;

      const backer = room.players.get(backerId);
      if (!backer) continue;

      const prevSupporter = room.playerSupporterScore.get(backerId) ?? 0;
      room.playerSupporterScore.set(backerId, prevSupporter + bonusPoints);
      room.lastRoundResults.set(backerId, {
        delta: bonusPoints,
        correct: true,
        note,
      });
      room.dirtyPlayers.add(backerId);
    }
  }

  private getChampionPlayer(room: ActiveRoom): PlayerRecord | null {
    if (room.stageContenderIds.length > 0) {
      const finalists = room.stageContenderIds
        .map((id) => room.players.get(id))
        .filter((p): p is PlayerRecord => Boolean(p))
        .sort((a, b) => a.rank - b.rank);
      if (finalists.length > 0) return finalists[0];
    }
    const all = Array.from(room.players.values()).sort((a, b) => a.rank - b.rank);
    return all[0] ?? null;
  }

  private isPlayerOnStage(room: ActiveRoom, playerId: string): boolean {
    if (room.stageCutoff === 'ALL') return true;
    return room.stageContenderIds.includes(playerId);
  }

  private applyStageCutoff(
    room: ActiveRoom,
    cutoff: StageCutoff,
    prioritizedIds?: ReadonlySet<string>
  ): void {
    this.recalculateRanks(room);
    const prevCutoff = room.stageCutoff;
    const prevContenders = room.stageContenderIds
      .map((id) => room.players.get(id))
      .filter((p): p is PlayerRecord => Boolean(p));

    room.stageCutoff = cutoff;

    if (cutoff === 'ALL') {
      room.stageContenderIds = [];
      room.savedByAudienceIds.clear();
    } else {
      const limit = cutoff === 'TOP_10' ? 10 : cutoff === 'TOP_5' ? 5 : 3;
      const shouldNarrowExisting =
        prevCutoff !== 'ALL' && prevContenders.length >= limit;
      const pool = shouldNarrowExisting
        ? prevContenders
        : Array.from(room.players.values());

      const top = [...pool]
        .sort((a, b) => {
          if (prioritizedIds && prioritizedIds.size > 0) {
            const aPri = prioritizedIds.has(a.id) ? 1 : 0;
            const bPri = prioritizedIds.has(b.id) ? 1 : 0;
            if (bPri !== aPri) return bPri - aPri;
          }
          return a.rank - b.rank;
        })
        .slice(0, limit);

      room.stageContenderIds = top.map((p) => p.id);
      room.savedByAudienceIds.clear();

      // Award +100 supporterScore to non-finalist audience members whose backed player made the cut
      const contenderSet = new Set(room.stageContenderIds);
      for (const [supporterId, backedId] of room.playerBackedId.entries()) {
        if (contenderSet.has(backedId) && !contenderSet.has(supporterId)) {
          const prev = room.playerSupporterScore.get(supporterId) ?? 0;
          room.playerSupporterScore.set(supporterId, prev + 100);
        }
      }
    }

    for (const p of room.players.values()) {
      room.dirtyPlayers.add(p.id);
    }
    room.dirty = true;
  }

  public setStageCutoff(roomId: string, cutoff: StageCutoff): RoomPublicSnapshot | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    this.applyStageCutoff(room, cutoff);
    return this.buildPublicSnapshot(room);
  }

  public audienceBackPlayer(roomId: string, playerId: string, targetPlayerId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;
    if (!targetPlayerId || playerId === targetPlayerId) return false;
    if (!room.players.has(playerId) || !room.players.has(targetPlayerId)) return false;
    // During finals cutoffs, audience must pick one of the active finalists
    if (
      room.stageCutoff !== 'ALL' &&
      room.stageContenderIds.length > 0 &&
      !this.isPlayerOnStage(room, targetPlayerId)
    ) {
      return false;
    }
    room.playerBackedId.set(playerId, targetPlayerId);
    room.dirtyPlayers.add(playerId);
    room.dirty = true;
    return true;
  }

  public audienceCheer(
    roomId: string,
    playerId: string,
    targetPlayerId: string | undefined,
    emoji: string
  ): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;
    const sender = room.players.get(playerId);
    if (!sender) return false;

    const now = Date.now();
    const lastAt = room.playerLastCheerAt.get(playerId) ?? 0;
    if (now - lastAt < 400) return false;
    room.playerLastCheerAt.set(playerId, now);

    const sent = (room.playerCheersSent.get(playerId) ?? 0) + 1;
    room.playerCheersSent.set(playerId, sent);
    if (sent <= 20) {
      room.playerSupporterScore.set(
        playerId,
        (room.playerSupporterScore.get(playerId) ?? 0) + 5
      );
    }

    let targetPlayerName: string | undefined;
    if (targetPlayerId && room.players.has(targetPlayerId)) {
      targetPlayerName = room.players.get(targetPlayerId)?.nickname;
      room.contenderCheerCounts.set(
        targetPlayerId,
        (room.contenderCheerCounts.get(targetPlayerId) ?? 0) + 1
      );
    }

    const evt: AudienceCheerEvent = {
      id: randomId('chr'),
      senderName: sender.nickname,
      targetPlayerId,
      targetPlayerName,
      emoji: emoji || '🔥',
      timestamp: now,
    };
    room.audienceCheers = [evt, ...room.audienceCheers].slice(0, 20);
    room.dirtyPlayers.add(playerId);
    room.dirty = true;
    return true;
  }

  public startAudienceVote(
    roomId: string,
    kind: 'SAVE_WILDCARD' | 'CHALLENGE_SABOTAGE',
    title?: string
  ): AudienceVotePoll | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    this.recalculateRanks(room);
    room.playerVotes.clear();

    let options: AudienceVotePoll['options'] = [];
    let defaultTitle = '';

    if (kind === 'SAVE_WILDCARD') {
      defaultTitle = 'โหวตช่วยเพื่อนกลับเข้าเวที (Wildcard Save!)';
      const eliminated = Array.from(room.players.values())
        .filter((p) => !this.isPlayerOnStage(room, p.id))
        .sort((a, b) => a.rank - b.rank)
        .slice(0, 4);
      options = eliminated.map((p) => ({
        id: p.id,
        label: p.nickname,
        subLabel: `${p.avatar} อันดับ #${p.rank} · ${p.score.toLocaleString()} คะแนน`,
        count: 0,
      }));
    } else {
      defaultTitle = 'ผู้ชมเลือกกติกาป่วนเวที (Stage Twist!)';
      options = [
        {
          id: 'twist_double_next',
          label: '⚡ X2 คูณสองข้อถัดไป',
          subLabel: 'เพิ่มความเดือดให้ผู้เข้าแข่งขันบนเวที',
          count: 0,
        },
        {
          id: 'twist_speed_blitz',
          label: '⏱️ Speed Blitz ลดเวลา 5 วิ',
          subLabel: 'เร่งจังหวะวัดกึ๋นความไว',
          count: 0,
        },
        {
          id: 'twist_shield_reset',
          label: '🛡️ แจกโล่ Shield ทุกคน',
          subLabel: 'รีเซ็ตโล่ป้องกันให้ผู้เข้าแข่งขันบนเวที',
          count: 0,
        },
      ];
    }

    room.audienceVote = {
      id: randomId('poll'),
      kind,
      title: title?.trim() || defaultTitle,
      options,
      active: true,
    };

    for (const p of room.players.values()) {
      room.dirtyPlayers.add(p.id);
    }
    room.dirty = true;
    return room.audienceVote;
  }

  public castAudienceVote(
    roomId: string,
    playerId: string,
    pollId: string,
    optionId: string
  ): boolean {
    const room = this.rooms.get(roomId);
    if (!room || !room.audienceVote || !room.audienceVote.active) return false;
    if (room.audienceVote.id !== pollId) return false;
    if (!room.players.has(playerId)) return false;

    const existing = room.playerVotes.get(playerId);
    if (existing && existing.pollId === pollId) return false;

    const option = room.audienceVote.options.find((o) => o.id === optionId);
    if (!option) return false;

    option.count += 1;
    room.playerVotes.set(playerId, { pollId, optionId });
    room.playerSupporterScore.set(
      playerId,
      (room.playerSupporterScore.get(playerId) ?? 0) + 20
    );
    room.dirtyPlayers.add(playerId);
    room.dirty = true;
    return true;
  }

  public closeAudienceVote(roomId: string): AudienceVotePoll | null {
    const room = this.rooms.get(roomId);
    if (!room || !room.audienceVote) return null;
    if (!room.audienceVote.active) return room.audienceVote;

    room.audienceVote.active = false;
    room.audienceVote.closedAt = Date.now();

    const sortedOptions = [...room.audienceVote.options].sort((a, b) => b.count - a.count);
    const winner = sortedOptions[0];
    if (winner) {
      room.audienceVote.winnerOptionId = winner.id;
    }

    if (room.audienceVote.kind === 'SAVE_WILDCARD' && winner?.id && room.players.has(winner.id)) {
      if (!room.stageContenderIds.includes(winner.id)) {
        room.stageContenderIds.push(winner.id);
      }
      room.savedByAudienceIds.add(winner.id);

      const pollId = room.audienceVote.id;
      for (const [voterId, vote] of room.playerVotes.entries()) {
        if (vote.pollId === pollId && vote.optionId === winner.id) {
          room.playerSupporterScore.set(
            voterId,
            (room.playerSupporterScore.get(voterId) ?? 0) + 100
          );
        }
      }
      for (const p of room.players.values()) {
        room.dirtyPlayers.add(p.id);
      }
    }

    room.dirty = true;
    return room.audienceVote;
  }

  public setPoseExecutiveAnswer(
    roomId: string,
    optionId: string
  ): RoomPublicSnapshot | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const cleanOptionId = optionId.trim();
    if (!cleanOptionId) return null;

    const poseQuestion =
      room.phase === 'POSE_GAME'
        ? this.getCurrentQuestion(room)
        : this.getPhaseQuestions(room, 'POSE_GAME')[0] ?? null;
    if (!poseQuestion) return null;

    const validOpt = poseQuestion.options.find((o) => o.id === cleanOptionId);
    if (!validOpt) return null;

    poseQuestion.correctOptionId = validOpt.id;
    room.poseExecutiveOptionId = validOpt.id;
    room.dirty = true;
    const snapshot = this.buildPublicSnapshot(room);
    this.flushDirtyRooms();
    return snapshot;
  }

  public awardPoseCorrect(
    roomId: string,
    playerId: string,
    points = 1000
  ): RoomPublicSnapshot | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;

    // Idempotent guard per POSE_GAME round to prevent accidental double-scoring
    if (room.poseAwardedPlayerIds.has(playerId)) {
      return this.buildPublicSnapshot(room);
    }

    for (const p of room.players.values()) {
      p.prevRank = p.rank;
    }

    const pts = Math.max(0, Math.round(Number.isFinite(points) ? points : 1000));
    player.score = Math.max(0, player.score + pts);
    player.correctCount += 1;
    player.streak += 1;
    player.maxStreak = Math.max(player.maxStreak, player.streak);
    room.poseAwardedPlayerIds.add(playerId);

    room.lastRoundResults.set(player.id, {
      delta: pts,
      correct: true,
      note: `🦸 ทำท่าเหมือนผู้บริหาร! รับ +${pts.toLocaleString()} แต้มตัดสินแชมป์!`,
    });

    this.recalculateRanks(room);

    // Award +250 supporterScore to audience backers who backed this finalist
    const activeContenderSet = new Set(room.stageContenderIds);
    this.awardAudienceBackerBonuses(
      room,
      new Set([playerId]),
      activeContenderSet,
      250,
      `🎯 ${player.nickname} ทำท่าตรงผู้บริหาร! รับโบนัสสะสม +250 คะแนนทายแชมป์!`
    );

    room.dirtyPlayers.add(player.id);
    room.dirty = true;
    const snapshot = this.buildPublicSnapshot(room);
    this.flushDirtyRooms();
    return snapshot;
  }

  private triggerChampionDraw(room: ActiveRoom, action?: 'START' | 'REVEAL'): void {
    this.clearBotTimers(room);
    if (room.phase !== 'CHAMPION_DRAW') {
      this.transitionPhase(room, 'CHAMPION_DRAW');
    }

    const effectiveAction: 'START' | 'REVEAL' =
      action ?? (room.subState === 'ACTIVE' ? 'REVEAL' : 'START');

    if (effectiveAction === 'START') {
      room.subState = 'ACTIVE';
      room.timerRemainingSec = 0;
      room.timerTotalSec = 0;
      room.championDrawWinnerId = null;
      room.dirty = true;
      this.flushDirtyRooms();
      return;
    }

    // REVEAL #1 Champion & award idempotent +500 supporterScore champion backer bonus
    this.recalculateRanks(room);
    const champion = this.getChampionPlayer(room);
    room.championDrawWinnerId = champion?.id ?? null;
    room.subState = 'REVEAL';
    room.isFrozen = false;
    room.timerRemainingSec = 0;
    room.timerTotalSec = 0;

    if (!room.championBonusAwarded && champion) {
      const stageSet = new Set(room.stageContenderIds);
      this.awardAudienceBackerBonuses(
        room,
        new Set([champion.id]),
        stageSet,
        500,
        `🏆 ทายแชมป์ ${champion.nickname} ถูกต้อง! รับโบนัสสะสม +500 คะแนนทายแชมป์!`
      );
      room.championBonusAwarded = true;
    }

    for (const p of room.players.values()) {
      room.dirtyPlayers.add(p.id);
    }
    room.dirty = true;
    this.flushDirtyRooms();
  }

  public triggerChampionDrawById(
    roomId: string,
    action?: 'START' | 'REVEAL'
  ): RoomPublicSnapshot | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    this.triggerChampionDraw(room, action);
    return this.buildPublicSnapshot(room);
  }

  public adjustPlayerScore(
    roomId: string,
    playerId: string,
    delta: number,
    reason?: string
  ): RoomPublicSnapshot | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player || !Number.isFinite(delta)) return null;

    for (const p of room.players.values()) {
      p.prevRank = p.rank;
    }

    const roundedDelta = Math.round(delta);
    player.score = Math.max(0, player.score + roundedDelta);
    this.recalculateRanks(room);

    const note =
      reason?.trim() ||
      (roundedDelta >= 0
        ? `Game Master +${roundedDelta} แต้ม`
        : `Game Master ${roundedDelta} แต้ม`);
    room.lastRoundResults.set(player.id, {
      delta: roundedDelta,
      correct: roundedDelta >= 0,
      note,
    });
    room.dirtyPlayers.add(player.id);
    room.dirty = true;
    const snapshot = this.buildPublicSnapshot(room);
    this.flushDirtyRooms();
    return snapshot;
  }

  public sendGift(
    roomId: string,
    senderId: string,
    targetPlayerId: string,
    giftType: GiftType
  ): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;
    const sender = room.players.get(senderId);
    const target = room.players.get(targetPlayerId);
    const meta = GIFT_META[giftType];
    if (!sender || !target || !meta || senderId === targetPlayerId) return false;

    room.playerGiftScoreSent.set(
      senderId,
      (room.playerGiftScoreSent.get(senderId) ?? 0) + meta.points
    );
    room.playerGiftScoreReceived.set(
      targetPlayerId,
      (room.playerGiftScoreReceived.get(targetPlayerId) ?? 0) + meta.points
    );
    room.playerLastGiftTargetName.set(senderId, target.nickname);

    const evt: LiveGiftEvent = {
      id: randomId('gft'),
      senderId: sender.id,
      senderName: sender.nickname,
      senderEmployeeId: sender.employeeId,
      targetPlayerId: target.id,
      targetPlayerName: target.nickname,
      giftType,
      points: meta.points,
      timestamp: Date.now(),
    };
    room.recentGifts = [evt, ...room.recentGifts].slice(0, 30);
    room.dirtyPlayers.add(senderId);
    room.dirtyPlayers.add(targetPlayerId);
    room.dirty = true;
    return true;
  }

  private findRivalTeamToSteal(room: ActiveRoom, myTeam: TeamId): TeamId | null {
    const standings = this.computeTeamStandings(room);
    const rival = standings.find((t) => t.teamId !== myTeam && t.score > 0);
    return rival ? rival.teamId : null;
  }

  private recalculateRanks(room: ActiveRoom): void {
    const sorted = Array.from(room.players.values()).sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      const fastA = a.fastestCorrectMs ?? Number.MAX_SAFE_INTEGER;
      const fastB = b.fastestCorrectMs ?? Number.MAX_SAFE_INTEGER;
      if (fastA !== fastB) return fastA - fastB;
      if (b.maxStreak !== a.maxStreak) return b.maxStreak - a.maxStreak;
      return a.id.localeCompare(b.id);
    });
    sorted.forEach((p, idx) => {
      const nextRank = idx + 1;
      const gain = p.prevRank > 0 ? p.prevRank - nextRank : 0;
      p.rank = nextRank;
      p.rankGain = gain;
    });
  }

  private computeTeamStandings(room: ActiveRoom): TeamStanding[] {
    const buckets: Record<
      TeamId,
      { total: number; count: number; combos: number }
    > = {
      red: { total: 0, count: 0, combos: 0 },
      cyan: { total: 0, count: 0, combos: 0 },
      amber: { total: 0, count: 0, combos: 0 },
      emerald: { total: 0, count: 0, combos: 0 },
      violet: { total: 0, count: 0, combos: 0 },
    };

    for (const p of room.players.values()) {
      const b = buckets[p.teamId];
      b.total += p.score;
      b.count += 1;
      if (p.streak >= 2) b.combos += 1;
    }

    return TEAMS.map((team) => {
      const b = buckets[team.id];
      const totalWithBonus = Math.max(0, b.total + room.teamBonusScore[team.id]);
      const avgScore = b.count > 0 ? Math.round(totalWithBonus / b.count) : 0;
      return {
        teamId: team.id,
        score: totalWithBonus,
        avgScore,
        memberCount: b.count,
        comboCount: b.combos,
        shieldActive: room.teamShields[team.id],
      };
    }).sort((a, b) => b.score - a.score);
  }

  private computeMoments(room: ActiveRoom): LeaderboardMoments {
    const players = Array.from(room.players.values());
    if (players.length === 0) {
      return {
        fastestPlayer: null,
        biggestClimber: null,
        mostAccurate: null,
        luckyPlayer: null,
      };
    }

    const fastest = players
      .filter((p) => p.fastestCorrectMs !== null)
      .sort((a, b) => (a.fastestCorrectMs ?? 99999) - (b.fastestCorrectMs ?? 99999))[0];

    const climber = players
      .filter((p) => p.rankGain > 0)
      .sort((a, b) => b.rankGain - a.rankGain)[0];

    const accurate = players
      .filter((p) => p.answeredCount >= 2 && p.correctCount > 0)
      .sort((a, b) => {
        const diff = b.telemetry.accuracyRate - a.telemetry.accuracyRate;
        if (Math.abs(diff) > 0.001) return diff;
        return b.correctCount - a.correctCount;
      })[0];

    const lucky = players
      .filter((p) => p.luckyPoints > 0)
      .sort((a, b) => b.luckyPoints - a.luckyPoints)[0];

    return {
      fastestPlayer: fastest
        ? {
            nickname: fastest.nickname,
            teamId: fastest.teamId,
            value: `${((fastest.fastestCorrectMs ?? 1000) / 1000).toFixed(2)}s`,
          }
        : null,
      biggestClimber: climber
        ? {
            nickname: climber.nickname,
            teamId: climber.teamId,
            value: `+${climber.rankGain} อันดับ`,
          }
        : null,
      mostAccurate: accurate
        ? {
            nickname: accurate.nickname,
            teamId: accurate.teamId,
            value: `${Math.round(accurate.telemetry.accuracyRate * 100)}%`,
          }
        : null,
      luckyPlayer: lucky
        ? {
            nickname: lucky.nickname,
            teamId: lucky.teamId,
            value: `+${lucky.luckyPoints.toLocaleString()} แต้ม`,
          }
        : null,
    };
  }

  private buildPublicSnapshot(room: ActiveRoom): RoomPublicSnapshot {
    const t0 = Date.now();
    const players = Array.from(room.players.values());
    const humanPlayers = players.filter((p) => !p.isBot);
    const botCount = players.length - humanPlayers.length;
    const connectedCount = players.filter((p) => p.isBot || p.connected).length;

    const currentQuestion = this.getCurrentQuestion(room);
    const optionCounts: Record<string, number> = {};
    if (currentQuestion) {
      for (const o of currentQuestion.options) optionCounts[o.id] = 0;
    }

    let totalReaction = 0;
    let totalResponses = room.roundAnswers.size;

    if (room.phase === 'DISC_TEST') {
      const discTotal = Math.max(1, this.getPhaseQuestions(room, 'DISC_TEST').length);
      totalResponses = players.filter((p) => p.discAnsweredIds.length >= discTotal).length;
    } else {
      for (const ans of room.roundAnswers.values()) {
        optionCounts[ans.optionId] = (optionCounts[ans.optionId] ?? 0) + 1;
        totalReaction += ans.reactionMs;
      }
    }

    let majorityOptionId: string | null = null;
    let majorityCount = -1;
    let minorityOptionId: string | null = null;
    let minorityCount = Infinity;
    for (const [k, v] of Object.entries(optionCounts)) {
      if (v > majorityCount) {
        majorityCount = v;
        majorityOptionId = k;
      }
      if (v > 0 && v < minorityCount) {
        minorityCount = v;
        minorityOptionId = k;
      }
    }
    if (minorityOptionId === majorityOptionId) minorityOptionId = null;

    const discDistribution: Record<DiscDimension, number> = { D: 0, I: 0, S: 0, C: 0 };
    for (const p of players) {
      discDistribution[p.profile.primaryStyle] += 1;
    }
    const discPulse = computeRoomDiscPulse(players);

    const topPlayers = [...players]
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 10)
      .map((p) => ({
        id: p.id,
        nickname: p.nickname,
        fullName: p.fullName,
        employeeId: p.employeeId,
        teamId: p.teamId,
        avatar: p.avatar,
        score: p.score,
        rank: p.rank,
        rankGain: p.rankGain,
        streak: p.streak,
        primaryStyle: p.profile.primaryStyle,
        animalTotem: p.profile.animalTotem,
        animalThai: p.profile.animalThai,
        focusAxis: p.profile.focusAxis,
      }));

    const activePoolCount =
      room.stageCutoff !== 'ALL' && room.stageContenderIds.length > 0
        ? room.stageContenderIds.length
        : players.length;
    const responseRatio = activePoolCount > 0 ? Math.min(1, totalResponses / activePoolCount) : 0;
    const avgStreak =
      players.length > 0
        ? players.reduce((acc, p) => acc + Math.min(p.streak, 4), 0) / players.length
        : 0;
    const roomEnergy = Math.min(
      100,
      Math.round(
        (players.length > 0 ? 35 : 0) +
          responseRatio * 45 +
          Math.min(20, avgStreak * 10)
      )
    );

    const phaseCounts: Record<Exclude<ArenaPhase, 'LOBBY' | 'CELEBRATE_REVEAL'>, number> = {
      WARMUP: this.getPhaseQuestions(room, 'WARMUP').length,
      DISC_TEST: this.getPhaseQuestions(room, 'DISC_TEST').length,
      SPEED_BATTLE: this.getPhaseQuestions(room, 'SPEED_BATTLE').length,
      CRAZY_CHOICE: this.getPhaseQuestions(room, 'CRAZY_CHOICE').length,
      CHALLENGE_MODE: this.getPhaseQuestions(room, 'CHALLENGE_MODE').length,
      LUCKY_DRAW: this.getPhaseQuestions(room, 'LUCKY_DRAW').length,
      POSE_GAME: this.getPhaseQuestions(room, 'POSE_GAME').length,
      CHAMPION_DRAW: 0,
      FINAL_BATTLE: this.getPhaseQuestions(room, 'FINAL_BATTLE').length,
    };

    const maskedQuestion =
      currentQuestion && room.subState !== 'REVEAL'
        ? { ...currentQuestion, correctOptionId: undefined }
        : currentQuestion;

    const wordCloudEntries: Array<{ text: string; nickname: string; teamId: TeamId }> = [];
    if (
      currentQuestion &&
      (currentQuestion.inputMode === 'word_cloud' || currentQuestion.inputMode === 'text')
    ) {
      for (const [pid, ans] of room.roundAnswers.entries()) {
        if (!ans.text) continue;
        const p = room.players.get(pid);
        if (!p) continue;
        wordCloudEntries.push({
          text: ans.text,
          nickname: p.nickname,
          teamId: p.teamId,
        });
      }
    }

    room.lastTickMs = Math.max(1, Date.now() - t0);

    const supporterCountsByTarget = new Map<string, number>();
    for (const targetId of room.playerBackedId.values()) {
      supporterCountsByTarget.set(targetId, (supporterCountsByTarget.get(targetId) ?? 0) + 1);
    }

    const stageContenderList =
      room.stageCutoff === 'ALL'
        ? [...players].sort((a, b) => a.rank - b.rank).slice(0, 10)
        : room.stageContenderIds
            .map((id) => room.players.get(id))
            .filter((p): p is PlayerRecord => Boolean(p))
            .sort((a, b) => a.rank - b.rank);

    const stageContenders: StageContenderSummary[] = stageContenderList.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      fullName: p.fullName,
      employeeId: p.employeeId,
      avatar: p.avatar,
      score: p.score,
      rank: p.rank,
      cheerCount: room.contenderCheerCounts.get(p.id) ?? 0,
      supporterCount: supporterCountsByTarget.get(p.id) ?? 0,
      giftScore: room.playerGiftScoreReceived.get(p.id) ?? 0,
      shieldActive: room.playerShields.has(p.id),
      savedByAudience: room.savedByAudienceIds.has(p.id) || undefined,
    }));

    const topSupporters: SupporterSummary[] = Array.from(room.playerSupporterScore.entries())
      .filter(([, score]) => score > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([pid, supporterScore]) => {
        const p = room.players.get(pid);
        const backedId = room.playerBackedId.get(pid);
        const backedPlayer = backedId ? room.players.get(backedId) : undefined;
        return {
          id: pid,
          nickname: p?.nickname ?? 'ผู้ชม',
          fullName: p?.fullName,
          employeeId: p?.employeeId,
          avatar: p?.avatar ?? '🌟',
          backedPlayerName: backedPlayer?.nickname ?? '-',
          supporterScore,
        };
      });

    const topGifters: GifterSummary[] = Array.from(room.playerGiftScoreSent.entries())
      .filter(([, sent]) => sent > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([pid, giftScoreSent]) => {
        const p = room.players.get(pid);
        return {
          id: pid,
          nickname: p?.nickname ?? 'ผู้ชม',
          fullName: p?.fullName,
          employeeId: p?.employeeId,
          avatar: p?.avatar ?? '🎁',
          giftScoreSent,
          lastTargetName: room.playerLastGiftTargetName.get(pid),
        };
      });

    const top10Winners: WinnerAwardSummary[] = [...players]
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 10)
      .map((p) => ({
        rank: p.rank,
        id: p.id,
        nickname: p.nickname,
        fullName: p.fullName,
        employeeId: p.employeeId,
        avatar: p.avatar,
        score: p.score,
        primaryStyle: p.profile.primaryStyle,
      }));

    const championPlayer = this.getChampionPlayer(room);
    const rank1Id = championPlayer?.id ?? top10Winners[0]?.id;
    let bestPredictorWinner: SupporterSummary | null = null;
    if (rank1Id) {
      const rank1Backers = Array.from(room.playerBackedId.entries())
        .filter(([pid, targetId]) => targetId === rank1Id && pid !== rank1Id)
        .map(([pid]) => ({
          pid,
          supporterScore: room.playerSupporterScore.get(pid) ?? 0,
        }))
        .sort((a, b) => b.supporterScore - a.supporterScore);

      if (rank1Backers.length > 0) {
        const best = rank1Backers[0];
        const p = room.players.get(best.pid);
        const target = room.players.get(rank1Id);
        bestPredictorWinner = {
          id: best.pid,
          nickname: p?.nickname ?? 'ผู้ชม',
          fullName: p?.fullName,
          employeeId: p?.employeeId,
          avatar: p?.avatar ?? '🌟',
          backedPlayerName: target?.nickname ?? '-',
          supporterScore: best.supporterScore,
        };
      }
    }
    if (!bestPredictorWinner && topSupporters.length > 0) {
      bestPredictorWinner = topSupporters[0];
    }

    const mvpGifterWinner: GifterSummary | null = topGifters[0] ?? null;

    let fanFavoriteWinner: FanFavoriteSummary | null = null;
    for (const w of top10Winners) {
      const cheerCount = room.contenderCheerCounts.get(w.id) ?? 0;
      const giftScore = room.playerGiftScoreReceived.get(w.id) ?? 0;
      const totalLove = cheerCount + giftScore;
      if (totalLove > 0 && (!fanFavoriteWinner || totalLove > fanFavoriteWinner.totalLove)) {
        fanFavoriteWinner = {
          id: w.id,
          nickname: w.nickname,
          fullName: w.fullName,
          employeeId: w.employeeId,
          avatar: w.avatar,
          cheerCount,
          giftScore,
          totalLove,
          score: w.score,
        };
      }
    }

    return {
      roomId: room.roomId,
      roomName: room.roomName,
      phase: room.phase,
      subState: room.subState,
      questionIndex: room.questionIndex,
      totalPhaseQuestions: this.getPhaseQuestions(room, room.phase).length,
      currentQuestion: maskedQuestion,
      timerRemainingSec: room.timerRemainingSec,
      timerTotalSec: room.timerTotalSec,
      isPaused: room.isPaused,
      isFrozen: room.isFrozen,
      isSuddenDeath: room.isSuddenDeath,
      playerCount: players.length,
      humanCount: humanPlayers.length,
      botCount,
      connectedCount,
      roomEnergy,
      questionStats: {
        totalResponses,
        optionCounts,
        majorityOptionId,
        minorityOptionId,
        avgReactionMs:
          room.roundAnswers.size > 0
            ? Math.round(totalReaction / room.roundAnswers.size)
            : 0,
      },
      teamStandings: this.computeTeamStandings(room),
      topPlayers,
      discDistribution,
      discPulse,
      recentPowerUps: room.recentPowerUps,
      moments: this.computeMoments(room),
      phaseCounts,
      tickMs: room.lastTickMs,
      wordCloudEntries: wordCloudEntries.slice(-500),
      soloMode: room.soloMode,
      stageCutoff: room.stageCutoff,
      stageContenderIds: [...room.stageContenderIds],
      stageContenders,
      audienceCheers: room.audienceCheers,
      audienceVote: room.audienceVote,
      topSupporters,
      recentGifts: room.recentGifts,
      topGifters,
      top10Winners,
      bestPredictorWinner,
      mvpGifterWinner,
      fanFavoriteWinner,
      poseExecutiveOptionId: room.poseExecutiveOptionId,
      poseAwardedPlayerIds: Array.from(room.poseAwardedPlayerIds),
      championDrawWinnerId: room.championDrawWinnerId,
    };
  }

  private buildPlayerPrivateState(
    room: ActiveRoom,
    player: PlayerRecord
  ): PlayerPrivateState {
    const ans = room.roundAnswers.get(player.id);
    const lastRes = room.lastRoundResults.get(player.id);
    const vote = room.playerVotes.get(player.id);
    const activePollId = room.audienceVote?.id ?? null;
    return {
      id: player.id,
      token: player.token,
      nickname: player.nickname,
      fullName: player.fullName,
      employeeId: player.employeeId,
      teamId: player.teamId,
      avatar: player.avatar,
      score: player.score,
      rank: player.rank,
      rankGain: player.rankGain,
      streak: player.streak,
      powerUps: { ...player.powerUps },
      hasAnsweredCurrent: Boolean(ans),
      currentAnswerOptionId: ans?.optionId ?? null,
      currentPowerUp: ans?.powerUp ?? null,
      lastRoundDelta: lastRes?.delta ?? null,
      lastRoundCorrect: lastRes?.correct ?? null,
      lastRoundNote: lastRes?.note ?? null,
      discAnsweredCount: player.discAnsweredIds.length,
      discTotalQuestions: this.getPhaseQuestions(room, 'DISC_TEST').length,
      profile: player.profile,
      telemetry: player.telemetry,
      isOnStage: this.isPlayerOnStage(room, player.id),
      backedPlayerId: room.playerBackedId.get(player.id) ?? null,
      supporterScore: room.playerSupporterScore.get(player.id) ?? 0,
      cheersSent: room.playerCheersSent.get(player.id) ?? 0,
      votedPollId: vote && vote.pollId === activePollId ? vote.pollId : null,
      votedOptionId: vote && vote.pollId === activePollId ? vote.optionId : null,
      giftScoreSent: room.playerGiftScoreSent.get(player.id) ?? 0,
      giftScoreReceived: room.playerGiftScoreReceived.get(player.id) ?? 0,
    };
  }

  private tickRoomTimers(): void {
    for (const room of this.rooms.values()) {
      if (room.isPaused) continue;
      if (room.subState !== 'ACTIVE' && room.subState !== 'MEMORY_PREVIEW') continue;
      if (room.subState === 'ACTIVE' && MANUAL_PACED_PHASES.has(room.phase)) continue;

      if (room.timerRemainingSec > 0) {
        room.timerRemainingSec -= 1;
        room.dirty = true;
      }

      if (room.timerRemainingSec <= 0) {
        if (room.subState === 'MEMORY_PREVIEW') {
          const q = this.getCurrentQuestion(room);
          if (q) {
            room.subState = 'ACTIVE';
            const baseLimit =
              room.phase === 'CHALLENGE_MODE' ? Math.max(30, q.timeLimitSec || 30) : q.timeLimitSec;
            const limit = MANUAL_PACED_PHASES.has(room.phase)
              ? 0
              : room.isSuddenDeath
                ? Math.max(8, Math.floor(baseLimit * 0.65))
                : baseLimit;
            room.timerTotalSec = limit;
            room.timerRemainingSec = limit;
            room.questionStartedAt = Date.now();
            room.dirty = true;
            this.scheduleBotRoundAnswers(room);
          }
        } else if (room.subState === 'ACTIVE') {
          this.resolveAndRevealCurrentQuestion(room);
        }
      }
    }
  }

  private flushDirtyRooms(): void {
    const flushedRoomIds: string[] = [];
    for (const room of this.rooms.values()) {
      if (!room.dirty && room.dirtyPlayers.size === 0) continue;
      flushedRoomIds.push(room.roomId);

      const snapshotStr = room.dirty
        ? JSON.stringify({ t: 'S', d: this.buildPublicSnapshot(room) })
        : null;

      const deadSockets: SocketLike[] = [];

      for (const sock of room.sockets) {
        if (sock.ws.readyState !== WS_READY_STATE_OPEN) {
          deadSockets.push(sock.ws);
          continue;
        }

        if (snapshotStr) {
          try {
            sock.ws.send(snapshotStr);
          } catch {
            deadSockets.push(sock.ws);
            continue;
          }
        }

        if (sock.playerId && room.dirtyPlayers.has(sock.playerId)) {
          const player = room.players.get(sock.playerId);
          if (player) {
            this.safeSend(sock.ws, {
              t: 'P',
              d: this.buildPlayerPrivateState(room, player),
            });
          }
        }
      }

      for (const deadWs of deadSockets) {
        this.detachSocket(deadWs);
      }

      room.dirty = false;
      room.dirtyPlayers.clear();
    }

    if (flushedRoomIds.length > 0 && this.onRoomsDirtyFlushed) {
      this.onRoomsDirtyFlushed(flushedRoomIds);
    }
  }

  private clearBotTimers(room: ActiveRoom): void {
    for (const t of room.botTimers) clearTimeout(t);
    room.botTimers = [];
  }

  private scheduleBotDiscCompletions(room: ActiveRoom): void {
    const discQs = this.getPhaseQuestions(room, 'DISC_TEST');
    if (discQs.length === 0) return;

    const bots = Array.from(room.players.values()).filter(
      (p) => p.isBot && p.discAnsweredIds.length < discQs.length
    );
    if (bots.length === 0) return;

    // Complete bots in 10 smooth waves across 5 seconds so Stage DISC bar animates smoothly
    const waves = 10;
    const chunkSize = Math.ceil(bots.length / waves);

    for (let w = 0; w < waves; w++) {
      const slice = bots.slice(w * chunkSize, (w + 1) * chunkSize);
      const timer = setTimeout(() => {
        if (room.phase !== 'DISC_TEST') return;
        for (const bot of slice) {
          const favored = bot.profile.primaryStyle;
          for (const q of discQs) {
            if (bot.discAnsweredIds.includes(q.id)) continue;
            const matchOpt =
              Math.random() < 0.68
                ? q.options.find((o) => o.discWeight === favored) ?? q.options[0]
                : q.options[Math.floor(Math.random() * q.options.length)];
            bot.discAnsweredIds.push(q.id);
            if (matchOpt?.discWeight) {
              bot.discTestScores[matchOpt.discWeight] += 1;
            }
          }
          bot.score += 500;
          bot.profile = computeHybridProfile(bot.discTestScores, bot.telemetry);
        }
        this.recalculateRanks(room);
        room.dirty = true;
      }, 450 + w * 480);
      room.botTimers.push(timer);
    }
  }

  private scheduleBotRoundAnswers(room: ActiveRoom): void {
    const q = this.getCurrentQuestion(room);
    if (!q) return;

    if (room.phase === 'LUCKY_DRAW' && q.correctOptionId !== 'a' && q.correctOptionId !== 'b') {
      q.correctOptionId = Math.random() < 0.5 ? 'a' : 'b';
    }

    const bots = Array.from(room.players.values()).filter(
      (p) => p.isBot && !room.roundAnswers.has(p.id) && this.isPlayerOnStage(room, p.id)
    );
    if (bots.length === 0) return;

    // Wave-based execution supports 500 bots with minimal timers and smooth real-time progress bar
    const waves = 12;
    const chunkSize = Math.ceil(bots.length / waves);
    const maxDelayMs = Math.max(2500, (room.timerTotalSec - 2) * 1000);

    for (let w = 0; w < waves; w++) {
      const slice = bots.slice(w * chunkSize, (w + 1) * chunkSize);
      const delayMs = Math.round(700 + (w / waves) * maxDelayMs);

      const timer = setTimeout(() => {
        if (room.subState !== 'ACTIVE' || room.isPaused) return;
        const curr = this.getCurrentQuestion(room);
        if (!curr || curr.id !== q.id) return;

        for (const bot of slice) {
          if (room.roundAnswers.has(bot.id)) continue;

          if (q.inputMode === 'word_cloud' || q.inputMode === 'text' || q.options.length === 0) {
            const emojis = ['🔥', '🚀', '⚡', '😎', '🎯', '💡', '🦁', '🦅', '🐻', '🐭', '🎉', '💪'];
            const superpowers = [
              'วาร์ปได้',
              'อ่านใจคน',
              'หยุดเวลา',
              'บินได้',
              'ล่องหน',
              'เสกเงิน',
              'ย้อนเวลา',
              'ไม่เหนื่อย',
            ];
            const phrases = [
              'ทีมเวิร์กสุดยอด!',
              'บรรยากาศสนุกและเป็นกันเอง',
              'กล้าคิดกล้าทำ',
              'เป้าหมายชัดเจน',
              'เติบโตไปด้วยกัน',
            ];
            let botText: string;
            if (q.inputMode === 'word_cloud') {
              const pool = q.prompt.includes('อิโมจิ') ? emojis : superpowers;
              // Natural clustering so frequent words stand out in Slido-style word cloud
              const weightedIdx = Math.min(
                pool.length - 1,
                Math.floor(Math.pow(Math.random(), 1.6) * pool.length)
              );
              botText = pool[weightedIdx];
            } else {
              botText = phrases[Math.floor(Math.random() * phrases.length)];
            }
            const jitter = Math.round(Math.random() * 650);
            this.handlePlayerAnswer(room, bot.id, q.id, 'text', delayMs + jitter, null, 0, botText);
            continue;
          }

          let pickedId = q.options[Math.floor(Math.random() * q.options.length)].id;

          if (q.correctOptionId) {
            // C & D bots have slightly higher accuracy, D & I answer faster
            const acc = bot.profile.primaryStyle === 'C' ? 0.78 : bot.profile.primaryStyle === 'D' ? 0.72 : 0.64;
            if (Math.random() < acc) {
              pickedId = q.correctOptionId;
            }
          } else if (room.phase === 'CRAZY_CHOICE') {
            // Realistic social clustering so one choice becomes a clear majority
            const r = Math.random();
            if (r < 0.48) pickedId = q.options[1]?.id ?? q.options[0].id;
            else if (r < 0.76) pickedId = q.options[0].id;
            else if (r < 0.92) pickedId = q.options[2]?.id ?? q.options[0].id;
            else pickedId = q.options[3]?.id ?? q.options[0].id;
          }

          let powerUp: PowerUpType | null = null;
          if (room.phase === 'FINAL_BATTLE' && Math.random() < 0.35) {
            const avail = (Object.keys(bot.powerUps) as PowerUpType[]).filter(
              (k) => bot.powerUps[k]
            );
            if (avail.length > 0) {
              powerUp = avail[Math.floor(Math.random() * avail.length)];
            }
          }

          const jitter = Math.round(Math.random() * 650);
          const botSwitches =
            (bot.profile.primaryStyle === 'C' || bot.profile.primaryStyle === 'S') &&
            Math.random() < 0.25
              ? 1
              : 0;
          this.handlePlayerAnswer(room, bot.id, q.id, pickedId, delayMs + jitter, powerUp, botSwitches);
        }
      }, delayMs);

      room.botTimers.push(timer);
    }
  }

  public exportPersistedRoomState(roomId: string): PersistedRoomState | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    return {
      version: 1,
      roomId: room.roomId,
      roomName: room.roomName,
      createdAt: room.createdAt,
      phase: room.phase,
      subState: room.subState,
      questionIndex: room.questionIndex,
      soloMode: room.soloMode,
      stageCutoff: room.stageCutoff,
      stageContenderIds: [...room.stageContenderIds],
      championBonusAwarded: room.championBonusAwarded,
      poseExecutiveOptionId: room.poseExecutiveOptionId,
      championDrawWinnerId: room.championDrawWinnerId,
      poseAwardedPlayerIds: Array.from(room.poseAwardedPlayerIds),
      savedByAudienceIds: Array.from(room.savedByAudienceIds),
      playerShields: Array.from(room.playerShields),
      teamShields: { ...room.teamShields },
      teamBonusScore: { ...room.teamBonusScore },
      playerBackedId: Array.from(room.playerBackedId.entries()),
      playerSupporterScore: Array.from(room.playerSupporterScore.entries()),
      playerCheersSent: Array.from(room.playerCheersSent.entries()),
      playerGiftScoreSent: Array.from(room.playerGiftScoreSent.entries()),
      playerGiftScoreReceived: Array.from(room.playerGiftScoreReceived.entries()),
      playerLastGiftTargetName: Array.from(room.playerLastGiftTargetName.entries()),
      contenderCheerCounts: Array.from(room.contenderCheerCounts.entries()),
      tokenToPlayerId: Array.from(room.tokenToPlayerId.entries()),
      players: Array.from(room.players.values()),
    };
  }

  public importPersistedRoomState(data: PersistedRoomState): void {
    if (!data || data.version !== 1 || !data.roomId) return;
    if (!this.rooms.has(data.roomId)) {
      this.createRoom(data.roomName || 'Electric Arena Workshop', data.roomId);
    }
    const room = this.rooms.get(data.roomId);
    if (!room) return;
    room.roomName = data.roomName || room.roomName;
    room.createdAt = typeof data.createdAt === 'number' ? data.createdAt : room.createdAt;
    room.phase = data.phase ?? room.phase;
    room.subState = data.subState ?? room.subState;
    room.questionIndex = typeof data.questionIndex === 'number' ? data.questionIndex : 0;
    room.soloMode = typeof data.soloMode === 'boolean' ? data.soloMode : true;
    room.stageCutoff = data.stageCutoff ?? 'ALL';
    room.stageContenderIds = Array.isArray(data.stageContenderIds) ? [...data.stageContenderIds] : [];
    room.championBonusAwarded = Boolean(data.championBonusAwarded);
    room.poseExecutiveOptionId = data.poseExecutiveOptionId ?? null;
    room.championDrawWinnerId = data.championDrawWinnerId ?? null;
    room.poseAwardedPlayerIds = new Set(data.poseAwardedPlayerIds ?? []);
    room.savedByAudienceIds = new Set(data.savedByAudienceIds ?? []);
    room.playerShields = new Set(data.playerShields ?? []);
    if (data.teamShields) room.teamShields = { ...data.teamShields };
    if (data.teamBonusScore) room.teamBonusScore = { ...data.teamBonusScore };
    room.playerBackedId = new Map(data.playerBackedId ?? []);
    room.playerSupporterScore = new Map(data.playerSupporterScore ?? []);
    room.playerCheersSent = new Map(data.playerCheersSent ?? []);
    room.playerGiftScoreSent = new Map(data.playerGiftScoreSent ?? []);
    room.playerGiftScoreReceived = new Map(data.playerGiftScoreReceived ?? []);
    room.playerLastGiftTargetName = new Map(data.playerLastGiftTargetName ?? []);
    room.contenderCheerCounts = new Map(data.contenderCheerCounts ?? []);
    room.tokenToPlayerId = new Map(data.tokenToPlayerId ?? []);
    room.players = new Map(
      (data.players ?? []).map((p) => [
        p.id,
        {
          ...p,
          connected: false,
        },
      ])
    );
    this.recalculateRanks(room);
    room.dirty = true;
  }

  private safeSend(ws: SocketLike, obj: unknown): void {
    if (ws.readyState === WS_READY_STATE_OPEN) {
      try {
        ws.send(JSON.stringify(obj));
      } catch {
        this.detachSocket(ws);
      }
    }
  }
}
