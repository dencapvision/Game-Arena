import { ArenaRoomManager, type PersistedRoomState } from '../server/roomEngine.ts';
import {
  DEFAULT_VOTE_TITLE,
  INITIAL_CONTESTANTS,
  type Contestant,
  type VoteState,
} from '../src/data/mockContestants.ts';
import { createDefaultQuestionBank } from '../src/shared/defaultContent.ts';
import type {
  ArenaQuestion,
  PlayerAIInsight,
  PlayerRecord,
  RoomPublicSnapshot,
  TeamDynamicsReport,
} from '../src/shared/types.ts';
import {
  createStaff,
  deleteStaff,
  listStaff,
  login,
  updateStaff,
  verifyToken,
  type ControllerUser,
  type StaffCreateInput,
  type StaffStorageAdapter,
  type StaffUpdateInput,
} from './auth.ts';
import type { DurableObjectState, WorkerEnv, WorkerWebSocket } from './types.ts';

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

interface DOStorageAdapter extends StaffStorageAdapter {
  delete(key: string): Promise<boolean | void>;
}

const CUSTOM_QUESTIONS_KEY = 'custom_questions';
const VOTE_STATE_KEY = 'vote_state';
const ROOM_META_KEY = 'persisted_room_meta_v1';
const ROOM_PLAYERS_PREFIX = 'persisted_room_players_v1_';
const PLAYERS_PER_CHUNK = 80;
const DISC_SURVEY_META_KEY = 'disc_survey_meta_v1';
const DISC_SURVEY_CHUNK_PREFIX = 'disc_survey_chunk_v1_';
const DISC_SURVEY_CHUNK_SIZE = 80;

interface DiscSurveyRecord {
  id: string;
  fullName: string;
  employeeId: string;
  department: string;
  primaryStyle: 'D' | 'I' | 'S' | 'C';
  secondaryStyle: 'D' | 'I' | 'S' | 'C';
  discCounts: { D: number; I: number; S: number; C: number };
  discPercent: { D: number; I: number; S: number; C: number };
  answers: Record<string, string>;
  submittedAt: string;
}

interface DiscSurveyMeta {
  count: number;
  chunkCount: number;
  updatedAt: string;
}

interface PersistedRoomMeta extends Omit<PersistedRoomState, 'players'> {
  playerChunkCount: number;
}

export class GameRoomDO {
  private readonly roomManager: ArenaRoomManager;
  private readonly state: DurableObjectState;
  private readonly env: WorkerEnv;
  private timersStarted = false;
  private customQuestionsLoaded = false;
  private roomStateLoaded = false;
  private cachedCustomQuestions: ArenaQuestion[] | null = null;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingPersistRoomIds = new Set<string>();
  private persistInFlight = false;

  constructor(state: DurableObjectState, env: WorkerEnv) {
    this.state = state;
    this.env = env;
    this.roomManager = new ArenaRoomManager({
      autoStartTimers: false,
      defaultRoomPin: null,
      onRoomsDirtyFlushed: (roomIds) => {
        for (const id of roomIds) {
          this.schedulePersistRoomState(id);
        }
      },
    });
  }

  private normalizeCustomQuestions(saved: ArenaQuestion[]): ArenaQuestion[] {
    const defaults = createDefaultQuestionBank();
    const defaultById = new Map(defaults.map((dq) => [dq.id, dq]));
    const fbToChallengeId: Record<string, string> = {
      'fb-1': 'ch-6',
      'fb-2': 'ch-7',
      'fb-3': 'ch-8',
    };

    const seenIds = new Set<string>();
    const normalized: ArenaQuestion[] = [];

    for (const q of saved) {
      let next = q;

      // Migrate legacy FINAL_BATTLE questions into CHALLENGE_MODE (ch-6..ch-8)
      if (next.phase === 'FINAL_BATTLE' || next.id in fbToChallengeId) {
        const mappedId = fbToChallengeId[next.id];
        if (mappedId) {
          if (seenIds.has(mappedId)) continue;
          const replacement = defaultById.get(mappedId);
          if (replacement) {
            normalized.push(replacement);
            seenIds.add(mappedId);
            continue;
          }
        }
        // Drop orphaned legacy FINAL_BATTLE questions
        continue;
      }

      if (seenIds.has(next.id)) continue;

      if (next.phase === 'CHALLENGE_MODE' && (typeof next.timeLimitSec !== 'number' || next.timeLimitSec < 30)) {
        next = { ...next, timeLimitSec: 30 };
      }
      if (next.id === 'ch-4' && !next.correctOptionId) {
        next = { ...next, correctOptionId: 'b' };
      }
      if (next.phase === 'CHALLENGE_MODE' && typeof next.category === 'string' && next.category.includes('/5')) {
        next = { ...next, category: next.category.replace('/5', '/8') };
      }
      if (next.id === 'pg-1' || next.id === 'pg-2') {
        const defaultPose = defaultById.get(next.id);
        if (defaultPose && next.revealImageUrl !== defaultPose.revealImageUrl) {
          next = defaultPose;
        }
      }

      normalized.push(next);
      seenIds.add(next.id);
    }

    // Ensure moved Challenge questions (ch-6..ch-8), LUCKY_DRAW, and both POSE_GAME questions (pg-1, pg-2) exist
    const hasLuckyDraw = normalized.some((q) => q.phase === 'LUCKY_DRAW');
    for (const dq of defaults) {
      if (seenIds.has(dq.id)) continue;
      if (
        dq.id === 'ch-6' ||
        dq.id === 'ch-7' ||
        dq.id === 'ch-8' ||
        (!hasLuckyDraw && dq.phase === 'LUCKY_DRAW') ||
        dq.phase === 'POSE_GAME'
      ) {
        normalized.push(dq);
        seenIds.add(dq.id);
      }
    }

    return normalized;
  }

  private schedulePersistRoomState(roomId: string): void {
    this.pendingPersistRoomIds.add(roomId);
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      const promise = this.flushPendingPersists();
      if (typeof this.state.waitUntil === 'function') {
        this.state.waitUntil(promise);
      }
    }, 1200);
  }

  private async flushPendingPersists(): Promise<void> {
    if (this.persistInFlight || this.pendingPersistRoomIds.size === 0) return;
    this.persistInFlight = true;
    try {
      while (this.pendingPersistRoomIds.size > 0) {
        const ids = Array.from(this.pendingPersistRoomIds);
        this.pendingPersistRoomIds.clear();
        for (const roomId of ids) {
          await this.persistRoomState(roomId);
        }
      }
    } finally {
      this.persistInFlight = false;
    }
  }

  private async persistRoomState(roomId: string): Promise<void> {
    const storage = this.getDOStorage();
    if (!storage || typeof storage.put !== 'function') return;
    const exported = this.roomManager.exportPersistedRoomState(roomId);
    if (!exported) return;

    const { players, ...rest } = exported;
    const prevMeta =
      typeof storage.get === 'function'
        ? await storage.get<PersistedRoomMeta>(ROOM_META_KEY).catch(() => null)
        : null;
    const prevChunkCount = prevMeta?.playerChunkCount ?? 0;

    const chunkCount = Math.ceil(players.length / PLAYERS_PER_CHUNK);
    for (let i = 0; i < chunkCount; i++) {
      const slice = players.slice(i * PLAYERS_PER_CHUNK, (i + 1) * PLAYERS_PER_CHUNK);
      await storage.put(`${ROOM_PLAYERS_PREFIX}${i}`, slice);
    }

    if (typeof storage.delete === 'function' && prevChunkCount > chunkCount) {
      for (let i = chunkCount; i < prevChunkCount; i++) {
        await storage.delete(`${ROOM_PLAYERS_PREFIX}${i}`);
      }
    }

    const meta: PersistedRoomMeta = {
      ...rest,
      playerChunkCount: chunkCount,
    };
    await storage.put(ROOM_META_KEY, meta);
  }

  private async ensureRoomStateLoaded(): Promise<void> {
    if (this.roomStateLoaded) return;
    this.roomStateLoaded = true;
    const storage = this.getDOStorage();
    if (!storage || typeof storage.get !== 'function') return;

    const meta = await storage.get<PersistedRoomMeta>(ROOM_META_KEY);
    if (!meta || meta.version !== 1 || !meta.roomId) return;

    const players: PlayerRecord[] = [];
    const chunkCount = Math.max(0, Number(meta.playerChunkCount ?? 0));
    for (let i = 0; i < chunkCount; i++) {
      const chunk = await storage.get<PlayerRecord[]>(`${ROOM_PLAYERS_PREFIX}${i}`);
      if (Array.isArray(chunk)) {
        players.push(...chunk);
      }
    }

    const fullState: PersistedRoomState = {
      ...meta,
      players,
    };
    this.roomManager.importPersistedRoomState(fullState);
    if (this.cachedCustomQuestions && this.cachedCustomQuestions.length > 0) {
      this.roomManager.updateRoomQuestions(meta.roomId, this.cachedCustomQuestions);
    }
  }

  private async ensureCustomQuestionsLoaded(): Promise<void> {
    if (this.customQuestionsLoaded) return;
    this.customQuestionsLoaded = true;
    const storage = this.getDOStorage();
    if (storage && typeof storage.get === 'function') {
      const saved = await storage.get<ArenaQuestion[]>(CUSTOM_QUESTIONS_KEY);
      if (Array.isArray(saved) && saved.length > 0) {
        const normalized = this.normalizeCustomQuestions(saved);
        this.cachedCustomQuestions = normalized;
        if (
          typeof storage.put === 'function' &&
          JSON.stringify(normalized) !== JSON.stringify(saved)
        ) {
          await storage.put(CUSTOM_QUESTIONS_KEY, normalized);
        }
      }
    }
  }

  private getDOStorage(): DOStorageAdapter {
    return (this.state as unknown as { storage: DOStorageAdapter }).storage;
  }

  private getAuthStorage(): StaffStorageAdapter {
    return this.getDOStorage();
  }

  private getAuthSecret(): string | undefined {
    return (this.env as unknown as { AUTH_SECRET?: string }).AUTH_SECRET;
  }

  private extractBearerToken(request: Request): string | null {
    const authHeader = request.headers.get('Authorization');
    if (typeof authHeader !== 'string') return null;
    if (authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    return null;
  }

  private async requireGameMaster(request: Request): Promise<ControllerUser | Response> {
    const token = this.extractBearerToken(request);
    if (!token) {
      return jsonResponse({ error: 'ไม่พบโทเค็นยืนยันตัวตน' }, 401);
    }
    const user = await verifyToken(this.getAuthStorage(), token, this.getAuthSecret());
    if (!user) {
      return jsonResponse(
        { error: 'เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่' },
        401
      );
    }
    if (user.role !== 'GAME_MASTER') {
      return jsonResponse(
        { error: 'เฉพาะ Game Master เท่านั้นที่สามารถจัดการทีมงานได้' },
        403
      );
    }
    return user;
  }

  private async handleAuthRequest(request: Request, pathname: string): Promise<Response> {
    const storage = this.getAuthStorage();
    const secret = this.getAuthSecret();

    if (pathname === '/internal/auth/login' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const email = typeof body.email === 'string' ? body.email : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const result = await login(storage, email, password, secret);
      if (!result) {
        return jsonResponse(
          { error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกระงับการใช้งาน' },
          401
        );
      }
      return jsonResponse(result);
    }

    if (pathname === '/internal/auth/me' && request.method === 'GET') {
      const token = this.extractBearerToken(request);
      if (!token) {
        return jsonResponse({ error: 'ไม่พบโทเค็นยืนยันตัวตน' }, 401);
      }
      const user = await verifyToken(storage, token, secret);
      if (!user) {
        return jsonResponse({ error: 'เซสชันหมดอายุหรือไม่ถูกต้อง' }, 401);
      }
      return jsonResponse({ user });
    }

    if (pathname === '/internal/auth/logout' && request.method === 'POST') {
      return jsonResponse({ ok: true });
    }

    if (pathname === '/internal/auth/staff' && request.method === 'GET') {
      const auth = await this.requireGameMaster(request);
      if (auth instanceof Response) return auth;
      const staff = await listStaff(storage);
      return jsonResponse({ staff });
    }

    if (pathname === '/internal/auth/staff' && request.method === 'POST') {
      const auth = await this.requireGameMaster(request);
      if (auth instanceof Response) return auth;
      try {
        const body = (await request.json().catch(() => ({}))) as StaffCreateInput;
        const user = await createStaff(storage, {
          email: body?.email,
          name: body?.name,
          password: body?.password,
          role: body?.role,
          permissions: body?.permissions,
          active: body?.active,
        });
        return jsonResponse({ user }, 201);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'ไม่สามารถสร้างบัญชีทีมงานได้';
        return jsonResponse({ error: message }, 400);
      }
    }

    const staffMatch = pathname.match(/^\/internal\/auth\/staff\/([^/]+)$/);
    if (staffMatch) {
      const staffId = decodeURIComponent(staffMatch[1]);
      const auth = await this.requireGameMaster(request);
      if (auth instanceof Response) return auth;

      if (request.method === 'PATCH') {
        try {
          const body = (await request.json().catch(() => ({}))) as StaffUpdateInput;
          const updated = await updateStaff(storage, staffId, {
            name: body?.name,
            email: body?.email,
            password: body?.password,
            role: body?.role,
            permissions: body?.permissions,
            active: body?.active,
          });
          if (!updated) {
            return jsonResponse({ error: 'ไม่พบบัญชีทีมงานที่ระบุ' }, 404);
          }
          return jsonResponse({ user: updated });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'ไม่สามารถแก้ไขบัญชีทีมงานได้';
          return jsonResponse({ error: message }, 400);
        }
      }

      if (request.method === 'DELETE') {
        try {
          const deleted = await deleteStaff(storage, staffId);
          if (!deleted) {
            return jsonResponse({ error: 'ไม่พบบัญชีทีมงานที่ระบุ' }, 404);
          }
          return jsonResponse({ ok: true });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'ไม่สามารถลบบัญชีทีมงานได้';
          return jsonResponse({ error: message }, 400);
        }
      }
    }

    return jsonResponse({ error: 'Not found' }, 404);
  }

  private ensureTimers(): void {
    if (!this.timersStarted) {
      this.timersStarted = true;
      this.roomManager.startTimers();
    }
  }

  private ensureRoomExists(roomId: string, roomName?: string): void {
    if (!this.roomManager.getRoom(roomId)) {
      const name =
        roomName ||
        (roomId === '888888' ? 'Electric Arena Workshop' : `Game Arena ${roomId}`);
      this.roomManager.createRoom(name, roomId);
      if (this.cachedCustomQuestions && this.cachedCustomQuestions.length > 0) {
        this.roomManager.updateRoomQuestions(roomId, this.cachedCustomQuestions);
      }
    }
  }

  private normalizeIncomingSocketMessage(raw: string, fallbackPin: string): string {
    try {
      const msg = JSON.parse(raw) as Record<string, unknown>;
      const t = String(msg.t ?? '');

      if (t === 'HOST_ATTACH') {
        return JSON.stringify({
          ...msg,
          t: 'JOIN',
          r: String(msg.r ?? msg.roomId ?? msg.pin ?? fallbackPin),
          role: 'host',
        });
      }
      if (t === 'STAGE_ATTACH') {
        return JSON.stringify({
          ...msg,
          t: 'JOIN',
          r: String(msg.r ?? msg.roomId ?? msg.pin ?? fallbackPin),
          role: 'stage',
        });
      }
      if (t === 'HOST_CMD') {
        return JSON.stringify({
          ...msg,
          t: 'H',
          cmd: msg.cmd ?? msg.command,
        });
      }
      if (t === 'JOIN') {
        const targetRoom = String(msg.r ?? msg.roomId ?? msg.pin ?? fallbackPin);
        this.ensureRoomExists(targetRoom);
        if (!msg.r) {
          return JSON.stringify({ ...msg, r: targetRoom });
        }
      }
      return raw;
    } catch {
      return raw;
    }
  }

  public async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname.startsWith('/internal/auth/')) {
      return this.handleAuthRequest(request, pathname);
    }

    if (pathname === '/internal/vote' || pathname.startsWith('/internal/vote/')) {
      return this.handleVoteRequest(request, pathname);
    }

    if (pathname === '/internal/disc-survey' || pathname.startsWith('/internal/disc-survey/')) {
      return this.handleDiscSurveyRequest(request, pathname);
    }

    await this.ensureCustomQuestionsLoaded();
    await this.ensureRoomStateLoaded();
    this.ensureTimers();

    // WebSocket upgrade
    if (pathname === '/ws' || request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pin =
        url.searchParams.get('pin') ||
        url.searchParams.get('roomPin') ||
        url.searchParams.get('roomId') ||
        url.searchParams.get('room') ||
        '888888';

      this.ensureRoomExists(pin);

      const pair = new WebSocketPair();
      const client = pair[0];
      const server: WorkerWebSocket = pair[1];
      server.accept();

      server.addEventListener('message', (event: MessageEvent) => {
        try {
          const raw = typeof event.data === 'string' ? event.data : String(event.data ?? '');
          const normalized = this.normalizeIncomingSocketMessage(raw, pin);
          this.roomManager.handleSocketMessage(server, normalized);
        } catch {
          // Guard DO WebSocket message handler against malformed frames or unexpected runtime errors
        }
      });

      server.addEventListener('close', () => {
        this.roomManager.detachSocket(server);
      });

      server.addEventListener('error', () => {
        this.roomManager.detachSocket(server);
      });

      return new Response(null, {
        status: 101,
        webSocket: client,
      } as ResponseInit & { webSocket: WebSocket });
    }

    // POST /api/rooms -> initialize room inside this DO
    if (pathname === '/api/rooms' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const roomName =
        typeof body.roomName === 'string' ? body.roomName : 'Game Arena Live';
      const preferredPin =
        typeof body.pin === 'string' && /^\d{6}$/.test(body.pin) ? body.pin : undefined;

      const existing = preferredPin ? this.roomManager.getRoomSnapshot(preferredPin) : null;
      let snapshot = existing;
      if (!snapshot) {
        snapshot = this.roomManager.createRoom(roomName, preferredPin);
        if (this.cachedCustomQuestions && this.cachedCustomQuestions.length > 0) {
          this.roomManager.updateRoomQuestions(snapshot.roomId, this.cachedCustomQuestions);
        }
      }
      return jsonResponse({ snapshot, roomPin: snapshot.roomId }, 201);
    }

    // GET /api/rooms -> list rooms held in this DO (e.g. default 888888)
    if (pathname === '/api/rooms' && request.method === 'GET') {
      this.ensureRoomExists('888888', 'Electric Arena Workshop');
      return jsonResponse({ rooms: this.roomManager.listRooms() });
    }

    // /api/rooms/:roomId/...
    const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)(\/.*)?$/);
    if (roomMatch) {
      const roomId = decodeURIComponent(roomMatch[1]);
      const subPath = roomMatch[2] || '';

      if (roomId === '888888') {
        this.ensureRoomExists('888888', 'Electric Arena Workshop');
      }

      if (subPath === '' && request.method === 'GET') {
        const snapshot = this.roomManager.getRoomSnapshot(roomId);
        if (!snapshot) {
          return jsonResponse({ error: 'ไม่พบห้องที่ระบุ' }, 404);
        }
        const questions = this.roomManager.getRoomQuestions(roomId);
        return jsonResponse({ snapshot, questions, roomPin: snapshot.roomId });
      }

      if (subPath === '/questions' && request.method === 'PUT') {
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const questions = body.questions as ArenaQuestion[] | undefined;
        if (!Array.isArray(questions)) {
          return jsonResponse({ error: 'ข้อมูลชุดคำถามไม่ถูกต้อง' }, 400);
        }
        const normalizedQuestions = this.normalizeCustomQuestions(questions);
        const updated = this.roomManager.updateRoomQuestions(roomId, normalizedQuestions);
        if (!updated) {
          return jsonResponse({ error: 'ไม่พบห้องที่ระบุ' }, 404);
        }
        this.cachedCustomQuestions = updated;
        await this.getDOStorage().put(CUSTOM_QUESTIONS_KEY, updated);
        return jsonResponse({ questions: updated });
      }

      if (subPath === '/questions/reset' && request.method === 'POST') {
        const updated = this.roomManager.resetRoomQuestions(roomId);
        if (!updated) {
          return jsonResponse({ error: 'ไม่พบห้องที่ระบุ' }, 404);
        }
        this.cachedCustomQuestions = null;
        await this.getDOStorage().delete(CUSTOM_QUESTIONS_KEY);
        return jsonResponse({ questions: updated });
      }

      if (subPath === '/bots' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const count = Number(body.count ?? 0);
        if (!Number.isFinite(count) || count < 0 || count > 500) {
          return jsonResponse({ error: 'จำนวนบอทต้องอยู่ระหว่าง 0 ถึง 500' }, 400);
        }
        const snapshot = this.roomManager.spawnBots(roomId, count);
        if (!snapshot) {
          return jsonResponse({ error: 'ไม่พบห้องที่ระบุ' }, 404);
        }
        return jsonResponse({ snapshot });
      }

      if (subPath === '/hr-disc' && request.method === 'GET') {
        const snapshot = this.roomManager.getRoomSnapshot(roomId);
        const players = this.roomManager.getHrDiscReport(roomId);
        if (!snapshot || !players) {
          return jsonResponse({ error: 'ไม่พบห้องที่ระบุ' }, 404);
        }
        return jsonResponse({
          roomId: snapshot.roomId,
          roomName: snapshot.roomName,
          generatedAt: new Date().toISOString(),
          players,
        });
      }

      if (subPath === '/players/reset' && request.method === 'POST') {
        const snapshot = this.roomManager.resetRoomPlayers(roomId);
        if (!snapshot) {
          return jsonResponse({ error: 'ไม่พบห้องที่ระบุ' }, 404);
        }
        return jsonResponse({ snapshot });
      }

      const scoreMatch = subPath.match(/^\/players\/([^/]+)\/score$/);
      if (scoreMatch && request.method === 'POST') {
        const playerId = decodeURIComponent(scoreMatch[1]);
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const delta = Number(body.delta);
        const reason = typeof body.reason === 'string' ? body.reason : undefined;
        if (!Number.isFinite(delta)) {
          return jsonResponse({ error: 'ค่าคะแนน delta ไม่ถูกต้อง' }, 400);
        }
        const snapshot = this.roomManager.adjustPlayerScore(roomId, playerId, delta, reason);
        if (!snapshot) {
          return jsonResponse({ error: 'ไม่พบห้องหรือผู้เล่นที่ระบุ' }, 404);
        }
        return jsonResponse({ snapshot });
      }

      if (subPath === '/ai-report' && request.method === 'POST') {
        return this.handleTeamAiReport(roomId);
      }

      const playerInsightMatch = subPath.match(/^\/players\/([^/]+)\/ai-insight$/);
      if (playerInsightMatch && request.method === 'POST') {
        const playerId = decodeURIComponent(playerInsightMatch[1]);
        return this.handlePlayerAiInsight(roomId, playerId, false);
      }
    }

    if (pathname === '/api/ai/team-report' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const roomId = typeof body.roomId === 'string' && body.roomId.trim() ? body.roomId.trim() : '888888';
      return this.handleTeamAiReport(roomId);
    }

    if (pathname === '/api/ai/player-insight' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const roomId = typeof body.roomId === 'string' && body.roomId.trim() ? body.roomId.trim() : '888888';
      const playerToken = typeof body.playerToken === 'string' ? body.playerToken : '';
      return this.handlePlayerAiInsight(roomId, playerToken, true);
    }

    if (pathname.startsWith('/api/ai/')) {
      return jsonResponse({ error: 'ไม่พบเส้นทาง AI ที่ระบุ' }, 404);
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  }

  private async callDeepSeekJson<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const apiKey = this.env.DEEPSEEK_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('MISSING_DEEPSEEK_KEY');
    }

    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.7,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`DeepSeek API error (${res.status}): ${errText || res.statusText}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error('AI ไม่สามารถสร้างรายงานได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
    }
    return JSON.parse(content) as T;
  }

  private async handleTeamAiReport(roomId: string): Promise<Response> {
    if (!this.env.DEEPSEEK_API_KEY?.trim()) {
      return jsonResponse({ error: 'ยังไม่ได้ตั้งค่า DEEPSEEK_API_KEY บน Worker Secret' }, 503);
    }

    const snapshot: RoomPublicSnapshot | null = this.roomManager.getRoomSnapshot(roomId);
    if (!snapshot) {
      return jsonResponse({ error: 'ไม่พบห้องกิจกรรม' }, 404);
    }

    const topPerformers = (snapshot.top10Winners?.length ? snapshot.top10Winners : snapshot.topPlayers)
      .slice(0, 10)
      .map(
        (p, idx) =>
          `- #${p.rank ?? idx + 1} ${p.nickname}${p.fullName ? ` (${p.fullName})` : ''}: ${p.score} แต้ม${
            'primaryStyle' in p && p.primaryStyle ? ` · DISC ${p.primaryStyle}` : ''
          }`
      )
      .join('\n');

    const prompt = `คุณคือ "ครูเด่น มาสเตอร์ฟา" วิทยากรอาวุโสด้าน Game-Based Learning และ Organizational DISC Dynamics
กรุณาวิเคราะห์ข้อมูลจริงจากกิจกรรมเวิร์คช็อป Game Arena (Solo Mode: แข่งขันเดี่ยว + คัดตัวขึ้นเวที Top 10 -> Top 5 -> Top 3 + กองเชียร์ Live Engagement) แล้วสรุปรายงานองค์กรเป็นภาษาไทยที่กระชับ ทรงพลัง สร้างแรงบันดาลใจ และนำไปใช้ต่อได้จริงในที่ทำงาน

ข้อมูลห้องกิจกรรม:
- ชื่อห้อง: ${snapshot.roomName}
- จำนวนผู้เข้าร่วมทั้งหมด: ${snapshot.playerCount} คน (ผู้เล่นจริง ${snapshot.humanCount} คน, บอทจำลอง ${snapshot.botCount} คน)
- รอบเวทีปัจจุบัน: ${snapshot.stageCutoff} (ผู้เข้าชิงบนเวที ${snapshot.stageContenders.length} คน)
- พลังงานห้อง (Room Energy): ${snapshot.roomEnergy}%
- สัดส่วน DISC 4 สไตล์การเล่นของทั้งห้อง:
  * D (THE BOSS / นักบุกเบิกตัดสินใจไว): ${snapshot.discDistribution.D} คน
  * I (THE SOCIAL STAR / นักสร้างพลังและสีสัน): ${snapshot.discDistribution.I} คน
  * S (THE TEAM PLAYER / นักประสานงานใจเย็น): ${snapshot.discDistribution.S} คน
  * C (THE MASTER MIND / นักวิเคราะห์แม่นยำ): ${snapshot.discDistribution.C} คน
- อันดับผู้เล่นโดดเด่น (Top Performers):
${topPerformers || '- ยังไม่มีข้อมูลผู้เล่น'}
- รางวัลกองเชียร์ (Audience Engagement):
  * รางวัลทายแชมป์แม่นยำ (Best Predictor): ${
    snapshot.bestPredictorWinner
      ? `${snapshot.bestPredictorWinner.nickname} (ทาย ${snapshot.bestPredictorWinner.backedPlayerName}, ${snapshot.bestPredictorWinner.supporterScore} แต้มเชียร์)`
      : 'ยังไม่มี'
  }
  * รางวัลสายเปย์ยอดเยี่ยม (MVP Gifter): ${
    snapshot.mvpGifterWinner
      ? `${snapshot.mvpGifterWinner.nickname} (ส่งของขวัญรวม ${snapshot.mvpGifterWinner.giftScoreSent} แต้ม)`
      : 'ยังไม่มี'
  }
- ไฮไลต์พิเศษ:
  * Fastest Player: ${snapshot.moments.fastestPlayer?.nickname ?? 'ยังไม่มี'} (${snapshot.moments.fastestPlayer?.value ?? '-'})
  * Most Accurate: ${snapshot.moments.mostAccurate?.nickname ?? 'ยังไม่มี'} (${snapshot.moments.mostAccurate?.value ?? '-'})
  * Biggest Climber: ${snapshot.moments.biggestClimber?.nickname ?? 'ยังไม่มี'} (${snapshot.moments.biggestClimber?.value ?? '-'})

กรุณาตอบเป็น JSON เท่านั้น โดยมี key ดังนี้:
{
  "headline": "พาดหัวรายงานสั้นๆ กระแทกใจ 1 บรรทัด",
  "executiveSummary": "บทสรุปภาพรวมวัฒนธรรมองค์กร จุดแข็งจากสัดส่วน DISC และบรรยากาศการมีส่วนร่วม 3-4 ประโยค",
  "dominantCulture": "ชื่อวัฒนธรรมหลักที่สะท้อนจากสัดส่วน DISC ของห้องนี้",
  "teamHighlights": [
    { "teamName": "ชื่อกลุ่ม/สไตล์เด่น หรือ กลุ่ม Top Performers / Audience", "strength": "จุดแข็งที่พบ", "coachingTip": "คำแนะนำการโค้ชต่อยอด" }
  ],
  "facilitatorActions": ["แนวทางที่ 1", "แนวทางที่ 2", "แนวทางที่ 3"],
  "closingQuote": "ประโยคปิดท้ายสร้างพลังใจสไตล์ CAP (Confident, Action, Proactive)"
}`;

    try {
      const report = await this.callDeepSeekJson<TeamDynamicsReport>(
        'You are a Thai organizational DISC & gamification facilitator. Return valid JSON matching the requested schema only.',
        prompt
      );
      return jsonResponse({ report });
    } catch (error) {
      if (error instanceof Error && error.message === 'MISSING_DEEPSEEK_KEY') {
        return jsonResponse({ error: 'ยังไม่ได้ตั้งค่า DEEPSEEK_API_KEY บน Worker Secret' }, 503);
      }
      const message =
        error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการสร้างรายงาน AI';
      return jsonResponse({ error: message }, 500);
    }
  }

  private async handlePlayerAiInsight(
    roomId: string,
    idOrToken: string,
    byToken: boolean
  ): Promise<Response> {
    if (!this.env.DEEPSEEK_API_KEY?.trim()) {
      return jsonResponse({ error: 'ยังไม่ได้ตั้งค่า DEEPSEEK_API_KEY บน Worker Secret' }, 503);
    }

    let player: PlayerRecord | null = null;
    if (byToken) {
      player = this.roomManager.getPlayerByToken(roomId, idOrToken);
    } else {
      const room = this.roomManager.getRoom(roomId);
      player = room?.players.get(idOrToken) ?? null;
    }

    if (!player) {
      return jsonResponse({ error: 'ไม่พบข้อมูลผู้เล่นในห้องนี้' }, 404);
    }

    const prompt = `คุณคือ "ครูเด่น มาสเตอร์ฟา" โค้ชด้านจุดแข็งและ DISC ประจำกิจกรรม Game Arena
ช่วยวิเคราะห์โปรไฟล์รายบุคคลจากทั้งแบบทดสอบ DISC Fun Test และพฤติกรรมการเล่นจริงในเกม ให้กำลังใจ ชัดเจน อ่านสนุกใน 30 วินาที เป็นภาษาไทย

ข้อมูลผู้เล่น:
- ชื่อเล่น: ${player.nickname}${player.fullName ? ` (${player.fullName})` : ''}${player.employeeId ? ` · รหัส ${player.employeeId}` : ''}
- อันดับ: #${player.rank} (คะแนนรวม ${player.score.toLocaleString()} แต้ม)
- ผล DISC หลัก: ${player.profile.discTitle} (${player.profile.discThaiTitle})
- ฉายา Archetype: ${player.profile.archetypeName} (${player.profile.archetypeThai})
- คะแนน Radar DISC: D=${player.profile.radar.D}, I=${player.profile.radar.I}, S=${player.profile.radar.S}, C=${player.profile.radar.C}
- พฤติกรรมจริงในเกม:
  * ความเร็วเฉลี่ยในการตัดสินใจ: ${(player.telemetry.avgReactionMs / 1000).toFixed(2)} วินาที
  * อัตราความแม่นยำ: ${Math.round(player.telemetry.accuracyRate * 100)}%
  * การ์ดพลัง (Steal/Risk): ${player.telemetry.competitivePowerUps} ครั้ง · (Shield/2X): ${player.telemetry.collaborativePowerUps} ครั้ง
  * เลือกตรงเสียงส่วนใหญ่: ${player.telemetry.majorityMatches} ครั้ง · เลือกคิดต่าง: ${player.telemetry.independentChoices} ครั้ง

กรุณาตอบเป็น JSON เท่านั้น โดยมี key ดังนี้:
{
  "headline": "พาดหัวสะท้อนตัวตนสั้นๆ 1 บรรทัด",
  "behavioralObservation": "สิ่งที่พฤติกรรมจริงในเกมฟ้องเกี่ยวกับสไตล์การตัดสินใจของคุณ 2 ประโยค",
  "superpower": "พลังพิเศษที่คุณนำมาให้ทีมและองค์กรได้ทันที",
  "blindSpot": "จุดที่ควรระวังเบาๆ อย่างสร้างสรรค์ (Psychological Safety)",
  "actionTomorrow": "1 สิ่งเล็กๆ ที่ลองนำไปใช้ในที่ทำงานพรุ่งนี้ได้เลย"
}`;

    try {
      const insight = await this.callDeepSeekJson<PlayerAIInsight>(
        'You are a Thai DISC executive coach. Return valid JSON matching the requested schema only.',
        prompt
      );
      return jsonResponse({ insight });
    } catch (error) {
      if (error instanceof Error && error.message === 'MISSING_DEEPSEEK_KEY') {
        return jsonResponse({ error: 'ยังไม่ได้ตั้งค่า DEEPSEEK_API_KEY บน Worker Secret' }, 503);
      }
      const message =
        error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการวิเคราะห์ตัวตนด้วย AI';
      return jsonResponse({ error: message }, 500);
    }
  }

  private computeVoteTotal(contestants: Contestant[]): number {
    return contestants.reduce((sum, c) => sum + (Number.isFinite(c.votes) ? c.votes : 0), 0);
  }

  private async loadVoteState(): Promise<VoteState> {
    const storage = this.getDOStorage();
    const saved = await storage.get<Partial<VoteState>>(VOTE_STATE_KEY);
    if (!saved || !Array.isArray(saved.contestants)) {
      const contestants = INITIAL_CONTESTANTS.map((c) => ({ ...c }));
      const initial: VoteState = {
        title: DEFAULT_VOTE_TITLE,
        votingOpen: true,
        contestants,
        totalVotes: this.computeVoteTotal(contestants),
        updatedAt: Date.now(),
      };
      await storage.put(VOTE_STATE_KEY, initial);
      return initial;
    }
    const contestants = saved.contestants.map((c) => ({ ...c }));
    return {
      title: typeof saved.title === 'string' && saved.title.trim() ? saved.title : DEFAULT_VOTE_TITLE,
      votingOpen: typeof saved.votingOpen === 'boolean' ? saved.votingOpen : true,
      contestants,
      totalVotes: this.computeVoteTotal(contestants),
      updatedAt: typeof saved.updatedAt === 'number' ? saved.updatedAt : Date.now(),
    };
  }

  private async saveVoteState(state: VoteState): Promise<VoteState> {
    const normalized: VoteState = {
      ...state,
      totalVotes: this.computeVoteTotal(state.contestants),
      updatedAt: Date.now(),
    };
    await this.getDOStorage().put(VOTE_STATE_KEY, normalized);
    return normalized;
  }

  private async handleVoteRequest(request: Request, pathname: string): Promise<Response> {
    if (pathname === '/internal/vote' && request.method === 'GET') {
      const state = await this.loadVoteState();
      return jsonResponse({ state });
    }

    if (pathname === '/internal/vote/cast' && request.method === 'POST') {
      try {
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const contestantId = Number(body.contestantId);
        if (!Number.isFinite(contestantId)) {
          return jsonResponse({ error: 'รหัสผู้เข้าประกวดไม่ถูกต้อง' }, 400);
        }
        const state = await this.loadVoteState();
        if (!state.votingOpen) {
          return jsonResponse({ error: 'ระบบปิดรับโหวตชั่วคราว' }, 400);
        }
        const target = state.contestants.find((c) => c.id === contestantId);
        if (!target) {
          return jsonResponse({ error: 'ไม่พบหมายเลขผู้เข้าประกวดที่เลือก' }, 400);
        }
        target.votes += 1;
        const saved = await this.saveVoteState(state);
        return jsonResponse({ state: saved });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'ไม่สามารถบันทึกคะแนนโหวตได้';
        return jsonResponse({ error: message }, 400);
      }
    }

    if (pathname === '/internal/vote/host' && request.method === 'POST') {
      try {
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
        const action = typeof body.action === 'string' ? body.action : '';
        const state = await this.loadVoteState();

        switch (action) {
          case 'toggle_open': {
            state.votingOpen =
              typeof body.votingOpen === 'boolean' ? body.votingOpen : !state.votingOpen;
            return jsonResponse({ state: await this.saveVoteState(state) });
          }
          case 'reset_votes': {
            state.contestants = state.contestants.map((c) => ({ ...c, votes: 0 }));
            return jsonResponse({ state: await this.saveVoteState(state) });
          }
          case 'update_contestant': {
            const id = Number(body.id);
            const target = state.contestants.find((c) => c.id === id);
            if (!target) {
              return jsonResponse({ error: 'ไม่พบผู้เข้าประกวดที่ต้องการแก้ไข' }, 400);
            }
            if (typeof body.name === 'string' && body.name.trim()) {
              target.name = body.name.trim().slice(0, 80);
            }
            if (typeof body.code === 'string' && body.code.trim()) {
              target.code = body.code.trim().slice(0, 12);
            }
            return jsonResponse({ state: await this.saveVoteState(state) });
          }
          case 'add_contestant': {
            const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
            if (!name) {
              return jsonResponse({ error: 'กรุณาระบุชื่อผู้เข้าประกวด' }, 400);
            }
            const nextId = state.contestants.reduce((max, c) => Math.max(max, c.id), 0) + 1;
            const code =
              typeof body.code === 'string' && body.code.trim()
                ? body.code.trim().slice(0, 12)
                : String(nextId).padStart(2, '0');
            state.contestants.push({ id: nextId, code, name, votes: 0 });
            return jsonResponse({ state: await this.saveVoteState(state) });
          }
          case 'set_title': {
            const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
            if (!title) {
              return jsonResponse({ error: 'กรุณาระบุหัวข้อการโหวต' }, 400);
            }
            state.title = title;
            return jsonResponse({ state: await this.saveVoteState(state) });
          }
          default:
            return jsonResponse({ error: 'คำสั่งจัดการโหวตไม่ถูกต้อง' }, 400);
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'ไม่สามารถดำเนินการจัดการโหวตได้';
        return jsonResponse({ error: message }, 400);
      }
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  }

  private async loadDiscSurveyRecords(): Promise<{ records: DiscSurveyRecord[]; updatedAt: string }> {
    const storage = this.getDOStorage();
    if (!storage || typeof storage.get !== 'function') {
      return { records: [], updatedAt: new Date().toISOString() };
    }
    const meta = await storage.get<DiscSurveyMeta>(DISC_SURVEY_META_KEY);
    if (!meta || !meta.chunkCount) {
      return { records: [], updatedAt: meta?.updatedAt ?? new Date().toISOString() };
    }
    const records: DiscSurveyRecord[] = [];
    for (let i = 0; i < meta.chunkCount; i++) {
      const chunk = await storage.get<DiscSurveyRecord[]>(`${DISC_SURVEY_CHUNK_PREFIX}${i}`);
      if (Array.isArray(chunk)) {
        records.push(...chunk);
      }
    }
    return { records, updatedAt: meta.updatedAt };
  }

  private async saveDiscSurveyRecords(records: DiscSurveyRecord[]): Promise<DiscSurveyMeta> {
    const storage = this.getDOStorage();
    const prevMeta =
      storage && typeof storage.get === 'function'
        ? await storage.get<DiscSurveyMeta>(DISC_SURVEY_META_KEY).catch(() => null)
        : null;
    const prevChunkCount = prevMeta?.chunkCount ?? 0;
    const chunkCount = Math.ceil(records.length / DISC_SURVEY_CHUNK_SIZE);

    if (storage && typeof storage.put === 'function') {
      for (let i = 0; i < chunkCount; i++) {
        const slice = records.slice(i * DISC_SURVEY_CHUNK_SIZE, (i + 1) * DISC_SURVEY_CHUNK_SIZE);
        await storage.put(`${DISC_SURVEY_CHUNK_PREFIX}${i}`, slice);
      }
      if (typeof storage.delete === 'function' && prevChunkCount > chunkCount) {
        for (let i = chunkCount; i < prevChunkCount; i++) {
          await storage.delete(`${DISC_SURVEY_CHUNK_PREFIX}${i}`);
        }
      }
      const meta: DiscSurveyMeta = {
        count: records.length,
        chunkCount,
        updatedAt: new Date().toISOString(),
      };
      await storage.put(DISC_SURVEY_META_KEY, meta);
      return meta;
    }

    return {
      count: records.length,
      chunkCount,
      updatedAt: new Date().toISOString(),
    };
  }

  private async handleDiscSurveyRequest(request: Request, pathname: string): Promise<Response> {
    if (pathname === '/internal/disc-survey/results' && request.method === 'GET') {
      const { records, updatedAt } = await this.loadDiscSurveyRecords();
      const distribution = { D: 0, I: 0, S: 0, C: 0 };
      for (const r of records) {
        if (r.primaryStyle in distribution) {
          distribution[r.primaryStyle] += 1;
        }
      }
      const sorted = [...records].sort((a, b) =>
        b.submittedAt.localeCompare(a.submittedAt)
      );
      return jsonResponse({
        ok: true,
        totalCount: records.length,
        updatedAt,
        distribution,
        records: sorted,
      });
    }

    const deleteMatch = pathname.match(/^\/internal\/disc-survey\/results\/([^/]+)$/);
    if (deleteMatch && request.method === 'DELETE') {
      const targetId = decodeURIComponent(deleteMatch[1]);
      const { records } = await this.loadDiscSurveyRecords();
      const remaining = records.filter((r) => r.id !== targetId);
      if (remaining.length === records.length) {
        return jsonResponse({ error: 'ไม่พบรายการที่ต้องการลบ' }, 404);
      }
      const meta = await this.saveDiscSurveyRecords(remaining);
      return jsonResponse({
        ok: true,
        deletedId: targetId,
        totalCount: meta.count,
      });
    }

    if (pathname === '/internal/disc-survey/submit' && request.method === 'POST') {
      try {
        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        if (!body) {
          return jsonResponse({ error: 'ข้อมูลไม่ถูกต้อง' }, 400);
        }
        const fullName = typeof body.fullName === 'string' ? body.fullName.trim().slice(0, 100) : '';
        const employeeId =
          typeof body.employeeId === 'string' ? body.employeeId.trim().slice(0, 40) : '';
        const department =
          typeof body.department === 'string' ? body.department.trim().slice(0, 80) : '';
        if (!fullName) {
          return jsonResponse({ error: 'กรุณากรอกชื่อ-นามสกุล' }, 400);
        }

        const rawCounts = (body.discCounts ?? {}) as Record<string, unknown>;
        const discCounts = {
          D: Math.max(0, Number(rawCounts.D ?? 0) || 0),
          I: Math.max(0, Number(rawCounts.I ?? 0) || 0),
          S: Math.max(0, Number(rawCounts.S ?? 0) || 0),
          C: Math.max(0, Number(rawCounts.C ?? 0) || 0),
        };
        const total = Math.max(1, discCounts.D + discCounts.I + discCounts.S + discCounts.C);
        const discPercent = {
          D: Math.round((discCounts.D / total) * 100),
          I: Math.round((discCounts.I / total) * 100),
          S: Math.round((discCounts.S / total) * 100),
          C: Math.round((discCounts.C / total) * 100),
        };

        const ordered = (['D', 'I', 'S', 'C'] as Array<'D' | 'I' | 'S' | 'C'>).sort(
          (a, b) => discCounts[b] - discCounts[a]
        );
        const primaryStyle =
          body.primaryStyle === 'D' ||
          body.primaryStyle === 'I' ||
          body.primaryStyle === 'S' ||
          body.primaryStyle === 'C'
            ? body.primaryStyle
            : ordered[0];
        const secondaryStyle =
          body.secondaryStyle === 'D' ||
          body.secondaryStyle === 'I' ||
          body.secondaryStyle === 'S' ||
          body.secondaryStyle === 'C'
            ? body.secondaryStyle
            : ordered[1];

        const answers: Record<string, string> = {};
        if (body.answers && typeof body.answers === 'object') {
          for (const [k, v] of Object.entries(body.answers as Record<string, unknown>)) {
            if (typeof v === 'string') answers[k.slice(0, 32)] = v.slice(0, 32);
          }
        }

        const { records } = await this.loadDiscSurveyRecords();
        const normalizedEmp = employeeId.toLowerCase();
        const normalizedName = fullName.toLowerCase();
        const existingIdx = records.findIndex((r) =>
          normalizedEmp
            ? r.employeeId.trim().toLowerCase() === normalizedEmp
            : r.fullName.trim().toLowerCase() === normalizedName
        );

        const record: DiscSurveyRecord = {
          id:
            existingIdx >= 0
              ? records[existingIdx].id
              : `disc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          fullName,
          employeeId,
          department,
          primaryStyle,
          secondaryStyle,
          discCounts,
          discPercent,
          answers,
          submittedAt: new Date().toISOString(),
        };

        if (existingIdx >= 0) {
          records[existingIdx] = record;
        } else {
          records.push(record);
        }

        const meta = await this.saveDiscSurveyRecords(records);
        return jsonResponse({
          ok: true,
          record,
          totalCount: meta.count,
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'ไม่สามารถบันทึกผลแบบทดสอบได้';
        return jsonResponse({ error: message }, 500);
      }
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  }
}
