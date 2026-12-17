import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import {
  generatePlayerAIInsight,
  generateTeamDynamicsReport,
} from './server/aiService.ts';
import {
  createStaff,
  deleteStaff,
  listStaff,
  login,
  updateStaff,
  verifyToken,
  type ControllerUser,
} from './server/authService.ts';
import { ArenaRoomManager } from './server/roomEngine.ts';
import { applyHostVoteAction, castVote, getVoteState } from './server/voteService.ts';
import type { ArenaQuestion } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function requireGameMaster(
  req: express.Request,
  res: express.Response
): ControllerUser | null {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
    return null;
  }
  const user = verifyToken(token);
  if (!user) {
    res.status(401).json({ error: 'เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่' });
    return null;
  }
  if (user.role !== 'GAME_MASTER') {
    res.status(403).json({ error: 'เฉพาะ Game Master เท่านั้นที่สามารถจัดการทีมงานได้' });
    return null;
  }
  return user;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  const roomManager = new ArenaRoomManager();

  // ==================== STANDALONE /vote ROUTES ====================
  app.get('/api/vote', (_req, res) => {
    res.json({ state: getVoteState() });
  });

  app.post('/api/vote/cast', (req, res) => {
    try {
      const contestantId = Number(req.body?.contestantId);
      if (!Number.isFinite(contestantId)) {
        res.status(400).json({ error: 'รหัสผู้เข้าประกวดไม่ถูกต้อง' });
        return;
      }
      const state = castVote(contestantId);
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ไม่สามารถบันทึกคะแนนโหวตได้';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/vote/host', (req, res) => {
    try {
      const action = typeof req.body?.action === 'string' ? req.body.action : '';
      const state = applyHostVoteAction(action, req.body ?? {});
      res.json({ state });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ไม่สามารถดำเนินการจัดการโหวตได้';
      res.status(400).json({ error: message });
    }
  });

  // ==================== REST API ROUTES ====================
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: roomManager.listRooms().length });
  });

  // ==================== AUTH & STAFF ROUTES ====================
  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = login(email, password);
    if (!result) {
      res.status(401).json({
        error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกระงับการใช้งาน',
      });
      return;
    }
    res.json(result);
  });

  app.get('/api/auth/me', (req, res) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'ไม่พบโทเค็นยืนยันตัวตน' });
      return;
    }
    const user = verifyToken(token);
    if (!user) {
      res.status(401).json({ error: 'เซสชันหมดอายุหรือไม่ถูกต้อง' });
      return;
    }
    res.json({ user });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/staff', (req, res) => {
    if (!requireGameMaster(req, res)) return;
    res.json({ staff: listStaff() });
  });

  app.post('/api/staff', (req, res) => {
    if (!requireGameMaster(req, res)) return;
    try {
      const user = createStaff({
        email: req.body?.email,
        name: req.body?.name,
        password: req.body?.password,
        role: req.body?.role,
        permissions: req.body?.permissions,
        active: req.body?.active,
      });
      res.status(201).json({ user });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'ไม่สามารถสร้างบัญชีทีมงานได้';
      res.status(400).json({ error: message });
    }
  });

  app.patch('/api/staff/:id', (req, res) => {
    if (!requireGameMaster(req, res)) return;
    try {
      const updated = updateStaff(req.params.id, {
        name: req.body?.name,
        email: req.body?.email,
        password: req.body?.password,
        role: req.body?.role,
        permissions: req.body?.permissions,
        active: req.body?.active,
      });
      if (!updated) {
        res.status(404).json({ error: 'ไม่พบบัญชีทีมงานที่ระบุ' });
        return;
      }
      res.json({ user: updated });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'ไม่สามารถแก้ไขบัญชีทีมงานได้';
      res.status(400).json({ error: message });
    }
  });

  app.delete('/api/staff/:id', (req, res) => {
    if (!requireGameMaster(req, res)) return;
    try {
      const deleted = deleteStaff(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'ไม่พบบัญชีทีมงานที่ระบุ' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'ไม่สามารถลบบัญชีทีมงานได้';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listRooms() });
  });

  app.post('/api/rooms', (req, res) => {
    const roomName = typeof req.body?.roomName === 'string' ? req.body.roomName : 'Game Arena Live';
    const preferredPin = typeof req.body?.pin === 'string' && /^\d{6}$/.test(req.body.pin)
      ? req.body.pin
      : undefined;
    const snapshot = roomManager.createRoom(roomName, preferredPin);
    res.status(201).json({ snapshot });
  });

  app.get('/api/rooms/:roomId', (req, res) => {
    const snapshot = roomManager.getRoomSnapshot(req.params.roomId);
    if (!snapshot) {
      res.status(404).json({ error: 'ไม่พบห้องที่ระบุ' });
      return;
    }
    const questions = roomManager.getRoomQuestions(req.params.roomId);
    res.json({ snapshot, questions });
  });

  app.get('/api/rooms/:roomId/hr-disc', (req, res) => {
    const snapshot = roomManager.getRoomSnapshot(req.params.roomId);
    const players = roomManager.getHrDiscReport(req.params.roomId);
    if (!snapshot || !players) {
      res.status(404).json({ error: 'ไม่พบห้องที่ระบุ' });
      return;
    }
    res.json({
      roomId: snapshot.roomId,
      roomName: snapshot.roomName,
      generatedAt: new Date().toISOString(),
      players,
    });
  });

  app.put('/api/rooms/:roomId/questions', (req, res) => {
    const questions = req.body?.questions as ArenaQuestion[] | undefined;
    if (!Array.isArray(questions)) {
      res.status(400).json({ error: 'ข้อมูลชุดคำถามไม่ถูกต้อง' });
      return;
    }
    const updated = roomManager.updateRoomQuestions(req.params.roomId, questions);
    if (!updated) {
      res.status(404).json({ error: 'ไม่พบห้องที่ระบุ' });
      return;
    }
    res.json({ questions: updated });
  });

  app.post('/api/rooms/:roomId/questions/reset', (req, res) => {
    const updated = roomManager.resetRoomQuestions(req.params.roomId);
    if (!updated) {
      res.status(404).json({ error: 'ไม่พบห้องที่ระบุ' });
      return;
    }
    res.json({ questions: updated });
  });

  app.post('/api/rooms/:roomId/bots', (req, res) => {
    const count = Number(req.body?.count ?? 0);
    if (!Number.isFinite(count) || count < 0 || count > 500) {
      res.status(400).json({ error: 'จำนวนบอทต้องอยู่ระหว่าง 0 ถึง 500' });
      return;
    }
    const snapshot = roomManager.spawnBots(req.params.roomId, count);
    if (!snapshot) {
      res.status(404).json({ error: 'ไม่พบห้องที่ระบุ' });
      return;
    }
    res.json({ snapshot });
  });

  app.post('/api/rooms/:roomId/players/reset', (req, res) => {
    const snapshot = roomManager.resetRoomPlayers(req.params.roomId);
    if (!snapshot) {
      res.status(404).json({ error: 'ไม่พบห้องที่ระบุ' });
      return;
    }
    res.json({ snapshot });
  });

  app.post('/api/rooms/:roomId/players/:playerId/score', (req, res) => {
    const delta = Number(req.body?.delta);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    if (!Number.isFinite(delta)) {
      res.status(400).json({ error: 'ค่าคะแนน delta ไม่ถูกต้อง' });
      return;
    }
    const snapshot = roomManager.adjustPlayerScore(
      req.params.roomId,
      req.params.playerId,
      delta,
      reason
    );
    if (!snapshot) {
      res.status(404).json({ error: 'ไม่พบห้องหรือผู้เล่นที่ระบุ' });
      return;
    }
    res.json({ snapshot });
  });

  const mediaDir = path.join(__dirname, 'server', 'data', 'media');

  app.post('/api/media/upload', (req, res) => {
    try {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      const rawFilename = typeof req.body?.filename === 'string' ? req.body.filename : 'image';
      const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(
        dataUrl.trim()
      );
      if (!match) {
        res.status(400).json({ error: 'รองรับเฉพาะไฟล์รูปภาพ PNG, JPG, WEBP หรือ GIF แบบ Base64' });
        return;
      }

      const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length === 0 || buffer.length > 6 * 1024 * 1024) {
        res.status(400).json({ error: 'ขนาดรูปภาพต้องไม่เกิน 6 MB' });
        return;
      }

      if (!fs.existsSync(mediaDir)) {
        fs.mkdirSync(mediaDir, { recursive: true });
      }

      const safeBase = rawFilename
        .replace(/\.[^.]+$/, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 32) || 'img';
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeBase}.${ext}`;
      fs.writeFileSync(path.join(mediaDir, fileName), buffer);

      res.status(201).json({ url: `/api/media/${fileName}` });
    } catch {
      res.status(500).json({ error: 'ไม่สามารถอัปโหลดรูปภาพได้' });
    }
  });

  app.get('/api/media/:file', (req, res) => {
    const safeFile = path.basename(req.params.file);
    const fullPath = path.join(mediaDir, safeFile);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'ไม่พบไฟล์รูปภาพ' });
      return;
    }
    res.sendFile(fullPath);
  });

  app.post('/api/ai/team-report', async (req, res) => {
    try {
      const roomId = String(req.body?.roomId ?? '');
      const snapshot = roomManager.getRoomSnapshot(roomId);
      if (!snapshot) {
        res.status(404).json({ error: 'ไม่พบห้องกิจกรรม' });
        return;
      }
      const report = await generateTeamDynamicsReport(snapshot);
      res.json({ report });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการสร้างรายงาน AI';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/player-insight', async (req, res) => {
    try {
      const roomId = String(req.body?.roomId ?? '');
      const playerToken = String(req.body?.playerToken ?? '');
      const player = roomManager.getPlayerByToken(roomId, playerToken);
      if (!player) {
        res.status(404).json({ error: 'ไม่พบข้อมูลผู้เล่นในห้องนี้' });
        return;
      }
      const insight = await generatePlayerAIInsight(player);
      res.json({ insight });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการวิเคราะห์ตัวตนด้วย AI';
      res.status(500).json({ error: message });
    }
  });

  // ==================== HTTP + WEBSOCKET SERVER ====================
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  wss.on('connection', (ws) => {
    ws.on('message', (data) => {
      roomManager.handleSocketMessage(ws, data.toString());
    });
    ws.on('close', () => {
      roomManager.detachSocket(ws);
    });
    ws.on('error', () => {
      roomManager.detachSocket(ws);
    });
  });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  // ==================== VITE DEV / PROD STATIC ====================
  if (!isProduction) {
    process.env.DISABLE_HMR = 'true';

    // HMR is disabled in AI Studio; serve a clean no-WebSocket client shim with full style support
    // so /@vite/client never opens a failing HMR WebSocket on port 24678.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript; charset=utf-8').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || !queryToInject) return url;
  return url.includes('?') ? url + '&' + queryToInject : url + '?' + queryToInject;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Game Arena Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Game Arena server:', err);
  process.exit(1);
});
