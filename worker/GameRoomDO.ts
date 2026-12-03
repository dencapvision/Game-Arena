import { ArenaRoomManager } from '../server/roomEngine.ts';
import type { ArenaQuestion } from '../src/shared/types.ts';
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

export class GameRoomDO {
  private readonly roomManager: ArenaRoomManager;
  private readonly state: DurableObjectState;
  private readonly env: WorkerEnv;
  private timersStarted = false;
  private customQuestionsLoaded = false;
  private cachedCustomQuestions: ArenaQuestion[] | null = null;

  constructor(state: DurableObjectState, env: WorkerEnv) {
    this.state = state;
    this.env = env;
    this.roomManager = new ArenaRoomManager({
      autoStartTimers: false,
      defaultRoomPin: null,
    });
  }

  private async ensureCustomQuestionsLoaded(): Promise<void> {
    if (this.customQuestionsLoaded) return;
    this.customQuestionsLoaded = true;
    const storage = this.getDOStorage();
    if (storage && typeof storage.get === 'function') {
      const saved = await storage.get<ArenaQuestion[]>(CUSTOM_QUESTIONS_KEY);
      if (Array.isArray(saved) && saved.length > 0) {
        this.cachedCustomQuestions = saved;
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

    await this.ensureCustomQuestionsLoaded();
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
        const raw = typeof event.data === 'string' ? event.data : String(event.data ?? '');
        const normalized = this.normalizeIncomingSocketMessage(raw, pin);
        this.roomManager.handleSocketMessage(server, normalized);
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
        const updated = this.roomManager.updateRoomQuestions(roomId, questions);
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
    }

    if (pathname.startsWith('/api/ai/')) {
      return jsonResponse(
        { error: 'ฟีเจอร์รายงาน AI ต้องตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์ Node หรือ Worker Secret' },
        503
      );
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  }
}
