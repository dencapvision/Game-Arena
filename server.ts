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
import { ArenaRoomManager } from './server/roomEngine.ts';
import type { ArenaQuestion } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const roomManager = new ArenaRoomManager();

  // ==================== REST API ROUTES ====================
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: roomManager.listRooms().length });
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
