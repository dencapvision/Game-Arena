import { GameRoomDO } from './GameRoomDO.ts';
import type { WorkerEnv } from './types.ts';

export { GameRoomDO };

function generateSixDigitPin(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(100000 + (bytes[0] % 900000));
}

const MAX_MEDIA_BYTES = 5 * 1024 * 1024; // 5MB

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function extFromMime(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  if (lower.includes('svg')) return 'svg';
  return 'bin';
}

function sanitizeBaseName(name: string): string {
  const cleaned = name
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || 'asset';
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // 1. Health Check
    if (pathname === '/api/health' && request.method === 'GET') {
      return new Response(
        JSON.stringify({
          ok: true,
          runtime: 'cloudflare-durable-objects',
          timestamp: new Date().toISOString(),
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    // 1.5. Auth & Staff Management -> route to dedicated __AUTH_STORE__ DO
    if (pathname === '/api/auth/logout' && request.method === 'POST') {
      return jsonResponse({ ok: true });
    }
    if (
      pathname === '/api/auth/login' ||
      pathname === '/api/auth/me' ||
      pathname === '/api/staff' ||
      pathname.startsWith('/api/staff/')
    ) {
      const internalUrl = new URL(request.url);
      internalUrl.pathname = pathname.startsWith('/api/auth/')
        ? pathname.replace(/^\/api\/auth\//, '/internal/auth/')
        : pathname.replace(/^\/api\/staff/, '/internal/auth/staff');
      const authStub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName('__AUTH_STORE__'));
      return authStub.fetch(new Request(internalUrl.toString(), request));
    }

    // 1.6. Standalone /vote -> route to dedicated __VOTE_STORE__ DO
    if (
      pathname === '/api/vote' ||
      pathname === '/api/vote/cast' ||
      pathname === '/api/vote/host'
    ) {
      const internalUrl = new URL(request.url);
      internalUrl.pathname = pathname.replace(/^\/api\/vote/, '/internal/vote');
      const voteStub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName('__VOTE_STORE__'));
      return voteStub.fetch(new Request(internalUrl.toString(), request));
    }

    // 1.7. Standalone HR DISC Survey -> route to dedicated __DISC_SURVEY_STORE__ DO
    if (
      pathname === '/api/disc-survey/submit' ||
      pathname === '/api/disc-survey/results' ||
      pathname.startsWith('/api/disc-survey/results/')
    ) {
      const internalUrl = new URL(request.url);
      internalUrl.pathname = pathname.replace(/^\/api\/disc-survey/, '/internal/disc-survey');
      const surveyStub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName('__DISC_SURVEY_STORE__'));
      return surveyStub.fetch(new Request(internalUrl.toString(), request));
    }

    // 2. R2 Media Upload: POST /api/media/upload
    if (pathname === '/api/media/upload' && request.method === 'POST') {
      if (!env.ARENA_ASSETS) {
        return jsonResponse({ error: 'R2 storage (ARENA_ASSETS) is not configured' }, 503);
      }

      const contentType = request.headers.get('Content-Type') || '';
      let bytes: Uint8Array;
      let mimeType = 'image/png';
      let folder: 'cards' | 'media' = 'media';
      let baseName = 'upload';

      if (contentType.toLowerCase().includes('application/json')) {
        const body = (await request.json().catch(() => null)) as {
          dataUrl?: string;
          filename?: string;
          folder?: string;
        } | null;

        if (!body?.dataUrl || typeof body.dataUrl !== 'string') {
          return jsonResponse({ error: 'Missing dataUrl in JSON payload' }, 400);
        }

        const match = body.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (!match) {
          return jsonResponse({ error: 'Invalid base64 dataUrl format' }, 400);
        }
        mimeType = match[1];
        if (!mimeType.startsWith('image/')) {
          return jsonResponse({ error: 'Only image/* uploads are supported' }, 400);
        }

        // Quick pre-check before decoding
        if (match[2].length * 0.75 > MAX_MEDIA_BYTES + 1024) {
          return jsonResponse({ error: 'File exceeds 5MB limit' }, 413);
        }
        bytes = decodeBase64ToBytes(match[2]);
        folder = body.folder === 'cards' ? 'cards' : 'media';
        baseName = sanitizeBaseName(body.filename || 'card');
      } else if (contentType.toLowerCase().startsWith('image/')) {
        mimeType = contentType.split(';')[0].trim();
        const buf = await request.arrayBuffer();
        bytes = new Uint8Array(buf);
        const qFolder = url.searchParams.get('folder');
        folder = qFolder === 'cards' ? 'cards' : 'media';
        baseName = sanitizeBaseName(url.searchParams.get('filename') || 'image');
      } else {
        return jsonResponse(
          { error: 'Unsupported Content-Type. Use application/json { dataUrl } or image/*' },
          415
        );
      }

      if (bytes.byteLength === 0) {
        return jsonResponse({ error: 'Empty image payload' }, 400);
      }
      if (bytes.byteLength > MAX_MEDIA_BYTES) {
        return jsonResponse({ error: 'File exceeds 5MB limit' }, 413);
      }

      const ext = extFromMime(mimeType);
      const rand = crypto.randomUUID().slice(0, 8);
      const key = `${folder}/${Date.now()}-${rand}-${baseName}.${ext}`;

      await env.ARENA_ASSETS.put(key, bytes, {
        httpMetadata: {
          contentType: mimeType,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      });

      return jsonResponse({ ok: true, key, url: `/api/media/${key}` }, 201);
    }

    // 3. R2 Media Serve: GET /api/media/*
    if (pathname.startsWith('/api/media/') && request.method === 'GET') {
      if (!env.ARENA_ASSETS) {
        return jsonResponse({ error: 'R2 storage (ARENA_ASSETS) is not configured' }, 503);
      }
      const key = decodeURIComponent(pathname.slice('/api/media/'.length));
      if (!key || key.includes('..')) {
        return jsonResponse({ error: 'Invalid media key' }, 400);
      }
      const obj = await env.ARENA_ASSETS.get(key);
      if (!obj) {
        return jsonResponse({ error: 'Media not found' }, 404);
      }
      return new Response(obj.body, {
        status: 200,
        headers: {
          'Content-Type': obj.httpMetadata?.contentType || 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }

    // 4. WebSocket upgrade -> route to GameRoomDO by ?pin= / ?roomPin= / ?roomId= / ?room= (default 888888)
    if (pathname === '/ws') {
      const pin =
        url.searchParams.get('pin') ||
        url.searchParams.get('roomPin') ||
        url.searchParams.get('roomId') ||
        url.searchParams.get('room') ||
        '888888';
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(pin));
      return stub.fetch(request);
    }

    // 3. Create Room -> generate 6-digit PIN if not provided, initialize GameRoomDO
    if (pathname === '/api/rooms' && request.method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const pin =
        typeof body.pin === 'string' && /^\d{6}$/.test(body.pin)
          ? body.pin
          : generateSixDigitPin();
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(pin));
      return stub.fetch(
        new Request(request.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...body, pin }),
        })
      );
    }

    // 4. List Rooms -> query default 888888 DO
    if (pathname === '/api/rooms' && request.method === 'GET') {
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName('888888'));
      return stub.fetch(request);
    }

    // 5. Room-scoped REST routes (/api/rooms/:roomId/...)
    const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)(\/.*)?$/);
    if (roomMatch) {
      const pin = decodeURIComponent(roomMatch[1]);
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(pin));
      return stub.fetch(request);
    }

    // 6. AI routes -> forward to room DO (extract roomId from body if present, default 888888)
    if (pathname.startsWith('/api/ai/')) {
      if (request.method === 'POST') {
        const rawBody = await request.text();
        let pin = '888888';
        try {
          const parsed = JSON.parse(rawBody) as { roomId?: string };
          if (typeof parsed.roomId === 'string' && parsed.roomId.trim()) {
            pin = parsed.roomId.trim();
          }
        } catch {
          // Ignore parse error; DO will handle
        }
        const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(pin));
        return stub.fetch(
          new Request(request.url, {
            method: request.method,
            headers: request.headers,
            body: rawBody,
          })
        );
      }
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName('888888'));
      return stub.fetch(request);
    }

    // 7. Static Assets + SPA Fallback
    return env.ASSETS.fetch(request);
  },
};
