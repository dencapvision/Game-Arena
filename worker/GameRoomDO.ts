import { ArenaRoomManager } from '../server/roomEngine.ts';
import type { ArenaQuestion } from '../src/shared/types.ts';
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

export class GameRoomDO {
  private readonly roomManager: ArenaRoomManager;
  private timersStarted = false;

  constructor(_state: DurableObjectState, _env: WorkerEnv) {
    this.roomManager = new ArenaRoomManager({
      autoStartTimers: false,
      defaultRoomPin: null,
    });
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
    this.ensureTimers();
    const url = new URL(request.url);
    const pathname = url.pathname;

    // WebSocket upgrade
    if (pathname === '/ws' || request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const pin =
        url.searchParams.get('pin') ||
        url.searchParams.get('roomPin') ||
        url.searchParams.get('roomId') ||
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
      const snapshot = existing ?? this.roomManager.createRoom(roomName, preferredPin);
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
        return jsonResponse({ questions: updated });
      }

      if (subPath === '/questions/reset' && request.method === 'POST') {
        const updated = this.roomManager.resetRoomQuestions(roomId);
        if (!updated) {
          return jsonResponse({ error: 'ไม่พบห้องที่ระบุ' }, 404);
        }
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
