import type {
  CreateRoomInput,
  GameEventPayload,
  GameEventType,
  GameResponse,
  GameRoom,
  GameRoomSettings,
  JoinRoomInput,
  RoomPlayer,
  RoomStatus,
  UpdateScoreInput,
} from '../types/gameArena';

const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/+$/, '') || '';
const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

const DEFAULT_MAX_PLAYERS = 500;
const LOCAL_ROOMS_KEY = 'game_arena_rooms_v1';
const LOCAL_PLAYERS_KEY = 'game_arena_players_v1';
const LOCAL_RESPONSES_KEY = 'game_arena_responses_v1';
const BROADCAST_CHANNEL_NAME = 'game_arena_realtime_v1';

export function isSupabaseEnabled(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

// ---------------------------------------------------------------------------
// In-memory + localStorage + BroadcastChannel fallback store
// ---------------------------------------------------------------------------

const memoryStore = new Map<string, string>();
const localSubscribers = new Map<string, Set<(payload: GameEventPayload) => void>>();
let sharedBroadcastChannel: BroadcastChannel | null = null;

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!sharedBroadcastChannel) {
    sharedBroadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    sharedBroadcastChannel.onmessage = (event: MessageEvent<GameEventPayload>) => {
      const payload = event.data;
      if (payload && payload.roomId) {
        dispatchLocalEvent(payload, false);
      }
    };
  }
  return sharedBroadcastChannel;
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw =
      typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem(key)
        : memoryStore.get(key) ?? null;
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  const serialized = JSON.stringify(value);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, serialized);
    } else {
      memoryStore.set(key, serialized);
    }
  } catch {
    memoryStore.set(key, serialized);
  }
}

function dispatchLocalEvent(payload: GameEventPayload, broadcast = true): void {
  const listeners = localSubscribers.get(payload.roomId);
  if (listeners) {
    for (const listener of listeners) {
      try {
        listener(payload);
      } catch {
        // Ignore subscriber callback errors so other listeners still receive updates.
      }
    }
  }

  if (broadcast) {
    try {
      getBroadcastChannel()?.postMessage(payload);
    } catch {
      // Ignore BroadcastChannel postMessage failures in restricted contexts.
    }
  }
}

function emitLocalEvent<T>(type: GameEventType, roomId: string, data: T): void {
  dispatchLocalEvent({
    type,
    roomId,
    timestamp: new Date().toISOString(),
    data: data as Record<string, unknown>,
  });
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function createRandomSixDigitPin(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return String(buf[0] % 1_000_000).padStart(6, '0');
  }
  return String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
}

// ---------------------------------------------------------------------------
// Native Supabase PostgREST helper
// ---------------------------------------------------------------------------

interface PostgrestErrorBody {
  message?: string;
  details?: string;
  hint?: string;
  code?: string;
}

class PostgrestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'PostgrestError';
    this.status = status;
    this.code = code;
  }
}

async function restFetch<T>(
  path: string,
  init: RequestInit & { prefer?: string } = {}
): Promise<T> {
  const { prefer, headers: extraHeaders, ...fetchInit } = init;
  const headers: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
    ...(prefer ? { Prefer: prefer } : {}),
    ...(extraHeaders as Record<string, string> | undefined),
  };

  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...fetchInit,
    headers,
  });

  if (!response.ok) {
    let errorBody: PostgrestErrorBody = {};
    try {
      errorBody = (await response.json()) as PostgrestErrorBody;
    } catch {
      // Non-JSON error response
    }
    const msg =
      errorBody.message ||
      errorBody.details ||
      `Supabase request failed with status ${response.status}`;
    throw new PostgrestError(msg, response.status, errorBody.code);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

// ---------------------------------------------------------------------------
// Public Service API
// ---------------------------------------------------------------------------

/**
 * Generates a unique 6-digit numeric string PIN (e.g. '482910'),
 * checking for collisions against existing rooms.
 */
export async function generateRoomPin(maxAttempts = 8): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const pin = createRandomSixDigitPin();
    const existing = await getRoomByPin(pin);
    if (!existing) {
      return pin;
    }
  }
  throw new Error('Unable to generate a unique 6-digit room PIN. Please try again.');
}

/**
 * Creates a new game room in Supabase (or local fallback).
 */
export async function createRoom(input: CreateRoomInput): Promise<GameRoom> {
  const settings: GameRoomSettings = {
    maxPlayers: DEFAULT_MAX_PLAYERS,
    allowLateJoin: true,
    showLeaderboardDuringGame: true,
    ...input.settings,
  };

  const explicitPin = input.room_pin?.trim();

  if (!isSupabaseEnabled()) {
    const pin = explicitPin || (await generateRoomPin());
    const rooms = readStorage<Record<string, GameRoom>>(LOCAL_ROOMS_KEY, {});
    const collision = Object.values(rooms).some((r) => r.room_pin === pin);
    if (collision) {
      throw new Error(`Room PIN ${pin} is already in use.`);
    }

    const now = new Date().toISOString();
    const room: GameRoom = {
      id: generateUuid(),
      room_pin: pin,
      status: 'waiting',
      host_id: input.host_id,
      settings,
      created_at: now,
      updated_at: now,
    };

    rooms[room.id] = room;
    writeStorage(LOCAL_ROOMS_KEY, rooms);
    emitLocalEvent('room_created', room.id, room);
    return room;
  }

  const maxAttempts = explicitPin ? 1 : 5;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const pin = explicitPin || (await generateRoomPin());
    try {
      const rows = await restFetch<GameRoom[]>('game_rooms', {
        method: 'POST',
        prefer: 'return=representation',
        body: JSON.stringify({
          room_pin: pin,
          status: 'waiting',
          host_id: input.host_id,
          settings,
        }),
      });
      if (!rows || rows.length === 0) {
        throw new Error('Failed to create game room.');
      }
      return rows[0];
    } catch (err) {
      const isUniqueViolation =
        err instanceof PostgrestError && (err.status === 409 || err.code === '23505');
      if (isUniqueViolation && !explicitPin && attempt < maxAttempts - 1) {
        continue;
      }
      throw err;
    }
  }

  throw new Error('Failed to create game room due to PIN collision.');
}

/**
 * Fetches a game room by its 6-digit PIN, or returns null if not found.
 */
export async function getRoomByPin(roomPin: string): Promise<GameRoom | null> {
  const normalizedPin = roomPin.trim();
  if (!normalizedPin) return null;

  if (!isSupabaseEnabled()) {
    const rooms = readStorage<Record<string, GameRoom>>(LOCAL_ROOMS_KEY, {});
    return Object.values(rooms).find((r) => r.room_pin === normalizedPin) ?? null;
  }

  const rows = await restFetch<GameRoom[]>(
    `game_rooms?room_pin=eq.${encodeURIComponent(normalizedPin)}&select=*&limit=1`,
    { method: 'GET' }
  );
  return rows[0] ?? null;
}

/**
 * Fetches a game room by its UUID, or returns null if not found.
 */
export async function getRoomById(roomId: string): Promise<GameRoom | null> {
  if (!roomId) return null;

  if (!isSupabaseEnabled()) {
    const rooms = readStorage<Record<string, GameRoom>>(LOCAL_ROOMS_KEY, {});
    return rooms[roomId] ?? null;
  }

  const rows = await restFetch<GameRoom[]>(
    `game_rooms?id=eq.${encodeURIComponent(roomId)}&select=*&limit=1`,
    { method: 'GET' }
  );
  return rows[0] ?? null;
}

/**
 * Updates the lifecycle status of a game room.
 */
export async function updateRoomStatus(roomId: string, status: RoomStatus): Promise<GameRoom> {
  if (!isSupabaseEnabled()) {
    const rooms = readStorage<Record<string, GameRoom>>(LOCAL_ROOMS_KEY, {});
    const existing = rooms[roomId];
    if (!existing) {
      throw new Error('Game room not found.');
    }
    const updated: GameRoom = {
      ...existing,
      status,
      updated_at: new Date().toISOString(),
    };
    rooms[roomId] = updated;
    writeStorage(LOCAL_ROOMS_KEY, rooms);
    emitLocalEvent('room_status_changed', roomId, updated);
    return updated;
  }

  const rows = await restFetch<GameRoom[]>(
    `game_rooms?id=eq.${encodeURIComponent(roomId)}`,
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: JSON.stringify({ status }),
    }
  );
  if (!rows || rows.length === 0) {
    throw new Error('Game room not found.');
  }
  return rows[0];
}

/**
 * Joins a room by 6-digit PIN, validating room availability and maxPlayers capacity.
 */
export async function joinRoom(
  input: JoinRoomInput
): Promise<{ room: GameRoom; player: RoomPlayer }> {
  const pin = input.room_pin.trim();
  const nickname = input.nickname.trim();

  if (!/^\d{6}$/.test(pin)) {
    throw new Error('Please enter a valid 6-digit room PIN.');
  }
  if (!nickname) {
    throw new Error('Please enter a nickname.');
  }

  const room = await getRoomByPin(pin);
  if (!room) {
    throw new Error('Room not found. Please check the 6-digit PIN.');
  }

  if (room.status === 'finished') {
    throw new Error('This game room has already finished.');
  }
  if (room.status !== 'waiting' && room.settings?.allowLateJoin === false) {
    throw new Error('This game has already started and late join is disabled.');
  }

  const maxPlayers =
    typeof room.settings?.maxPlayers === 'number' && room.settings.maxPlayers > 0
      ? room.settings.maxPlayers
      : DEFAULT_MAX_PLAYERS;

  const existingPlayers = await fetchRoomPlayers(room.id);
  if (existingPlayers.length >= maxPlayers) {
    throw new Error(`Room is full (maximum ${maxPlayers} players).`);
  }

  const duplicateNickname = existingPlayers.some(
    (p) => p.nickname.toLowerCase() === nickname.toLowerCase()
  );
  if (duplicateNickname) {
    throw new Error('That nickname is already taken in this room.');
  }

  if (!isSupabaseEnabled()) {
    const now = new Date().toISOString();
    const player: RoomPlayer = {
      id: generateUuid(),
      room_id: room.id,
      nickname,
      team_color: input.team_color,
      avatar: input.avatar,
      score: 0,
      joined_at: now,
      last_seen_at: now,
    };

    const allPlayers = readStorage<Record<string, RoomPlayer[]>>(LOCAL_PLAYERS_KEY, {});
    const roomPlayers = allPlayers[room.id] ?? [];
    allPlayers[room.id] = [...roomPlayers, player];
    writeStorage(LOCAL_PLAYERS_KEY, allPlayers);
    emitLocalEvent('player_joined', room.id, player);
    return { room, player };
  }

  try {
    const rows = await restFetch<RoomPlayer[]>('room_players', {
      method: 'POST',
      prefer: 'return=representation',
      body: JSON.stringify({
        room_id: room.id,
        nickname,
        team_color: input.team_color,
        avatar: input.avatar,
        score: 0,
      }),
    });
    if (!rows || rows.length === 0) {
      throw new Error('Failed to join room.');
    }
    return { room, player: rows[0] };
  } catch (err) {
    if (err instanceof PostgrestError && (err.status === 409 || err.code === '23505')) {
      throw new Error('That nickname is already taken in this room.');
    }
    throw err;
  }
}

/**
 * Fetches all players in a room, ordered by score descending then join time ascending.
 */
export async function fetchRoomPlayers(roomId: string): Promise<RoomPlayer[]> {
  if (!roomId) return [];

  if (!isSupabaseEnabled()) {
    const allPlayers = readStorage<Record<string, RoomPlayer[]>>(LOCAL_PLAYERS_KEY, {});
    const players = allPlayers[roomId] ?? [];
    return [...players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.joined_at.localeCompare(b.joined_at);
    });
  }

  return restFetch<RoomPlayer[]>(
    `room_players?room_id=eq.${encodeURIComponent(roomId)}&select=*&order=score.desc,joined_at.asc&limit=1000`,
    { method: 'GET' }
  );
}

/**
 * Updates a player's score by points_delta and optionally records a game_responses row.
 */
export async function updatePlayerScore(input: UpdateScoreInput): Promise<RoomPlayer> {
  const now = new Date().toISOString();
  const shouldLogResponse =
    input.question_index !== undefined || input.answer_payload !== undefined;

  if (!isSupabaseEnabled()) {
    const allPlayers = readStorage<Record<string, RoomPlayer[]>>(LOCAL_PLAYERS_KEY, {});
    const roomPlayers = allPlayers[input.room_id] ?? [];
    const idx = roomPlayers.findIndex((p) => p.id === input.player_id);
    if (idx === -1) {
      throw new Error('Player not found in room.');
    }

    const updatedPlayer: RoomPlayer = {
      ...roomPlayers[idx],
      score: roomPlayers[idx].score + input.points_delta,
      last_seen_at: now,
    };
    const nextPlayers = [...roomPlayers];
    nextPlayers[idx] = updatedPlayer;
    allPlayers[input.room_id] = nextPlayers;
    writeStorage(LOCAL_PLAYERS_KEY, allPlayers);
    emitLocalEvent('score_updated', input.room_id, updatedPlayer);

    if (shouldLogResponse) {
      const allResponses = readStorage<Record<string, GameResponse[]>>(LOCAL_RESPONSES_KEY, {});
      const responseRow: GameResponse = {
        id: generateUuid(),
        room_id: input.room_id,
        player_id: input.player_id,
        question_index: input.question_index ?? 0,
        answer_payload: input.answer_payload ?? {},
        points_awarded: input.points_delta,
        response_time_ms: input.response_time_ms ?? null,
        created_at: now,
      };
      allResponses[input.room_id] = [...(allResponses[input.room_id] ?? []), responseRow];
      writeStorage(LOCAL_RESPONSES_KEY, allResponses);
      emitLocalEvent('response_submitted', input.room_id, responseRow);
    }

    return updatedPlayer;
  }

  const currentRows = await restFetch<RoomPlayer[]>(
    `room_players?id=eq.${encodeURIComponent(input.player_id)}&room_id=eq.${encodeURIComponent(input.room_id)}&select=*&limit=1`,
    { method: 'GET' }
  );
  const currentPlayer = currentRows[0];
  if (!currentPlayer) {
    throw new Error('Player not found in room.');
  }

  const nextScore = currentPlayer.score + input.points_delta;
  const updatedRows = await restFetch<RoomPlayer[]>(
    `room_players?id=eq.${encodeURIComponent(input.player_id)}&room_id=eq.${encodeURIComponent(input.room_id)}`,
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: JSON.stringify({
        score: nextScore,
        last_seen_at: now,
      }),
    }
  );
  if (!updatedRows || updatedRows.length === 0) {
    throw new Error('Failed to update player score.');
  }

  if (shouldLogResponse) {
    const telemetrySnapshot =
      (input.answer_payload?.telemetry_snapshot as Record<string, unknown> | undefined) ?? {};
    await restFetch<GameResponse[]>('game_responses', {
      method: 'POST',
      prefer: 'return=minimal',
      body: JSON.stringify({
        room_id: input.room_id,
        player_id: input.player_id,
        question_index: input.question_index ?? 0,
        answer_payload: input.answer_payload ?? {},
        points_awarded: input.points_delta,
        response_time_ms: input.response_time_ms ?? null,
        telemetry_snapshot: telemetrySnapshot,
      }),
    });
  }

  return updatedRows[0];
}

/**
 * Persists live Hybrid DISC & behavioral telemetry snapshots for a player in `room_players`.
 */
export async function syncPlayerTelemetrySnapshot(
  roomId: string,
  playerId: string,
  snapshot: {
    telemetry?: Record<string, unknown>;
    hybrid_profile?: Record<string, unknown>;
    disc_test_scores?: Record<string, number>;
  }
): Promise<void> {
  const now = new Date().toISOString();

  if (!isSupabaseEnabled()) {
    const allPlayers = readStorage<Record<string, RoomPlayer[]>>(LOCAL_PLAYERS_KEY, {});
    const roomPlayers = allPlayers[roomId] ?? [];
    const idx = roomPlayers.findIndex((p) => p.id === playerId);
    if (idx === -1) return;

    const updatedPlayer = {
      ...roomPlayers[idx],
      last_seen_at: now,
      ...(snapshot.telemetry ? { telemetry: snapshot.telemetry } : {}),
      ...(snapshot.hybrid_profile ? { hybrid_profile: snapshot.hybrid_profile } : {}),
      ...(snapshot.disc_test_scores ? { disc_test_scores: snapshot.disc_test_scores } : {}),
    } as RoomPlayer;

    const nextPlayers = [...roomPlayers];
    nextPlayers[idx] = updatedPlayer;
    allPlayers[roomId] = nextPlayers;
    writeStorage(LOCAL_PLAYERS_KEY, allPlayers);
    return;
  }

  await restFetch<RoomPlayer[]>(
    `room_players?id=eq.${encodeURIComponent(playerId)}&room_id=eq.${encodeURIComponent(roomId)}`,
    {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: JSON.stringify({
        last_seen_at: now,
        ...(snapshot.telemetry ? { telemetry: snapshot.telemetry } : {}),
        ...(snapshot.hybrid_profile ? { hybrid_profile: snapshot.hybrid_profile } : {}),
        ...(snapshot.disc_test_scores ? { disc_test_scores: snapshot.disc_test_scores } : {}),
      }),
    }
  );
}

/**
 * Removes a player from a room.
 */
export async function leaveRoom(roomId: string, playerId: string): Promise<void> {
  if (!isSupabaseEnabled()) {
    const allPlayers = readStorage<Record<string, RoomPlayer[]>>(LOCAL_PLAYERS_KEY, {});
    const roomPlayers = allPlayers[roomId] ?? [];
    const target = roomPlayers.find((p) => p.id === playerId);
    allPlayers[roomId] = roomPlayers.filter((p) => p.id !== playerId);
    writeStorage(LOCAL_PLAYERS_KEY, allPlayers);
    if (target) {
      emitLocalEvent('player_left', roomId, target);
    }
    return;
  }

  await restFetch<void>(
    `room_players?id=eq.${encodeURIComponent(playerId)}&room_id=eq.${encodeURIComponent(roomId)}`,
    { method: 'DELETE' }
  );
}

// ---------------------------------------------------------------------------
// Native WebSocket Supabase Realtime + Local Fallback Subscription
// ---------------------------------------------------------------------------

interface PhoenixMessage {
  topic?: string;
  event?: string;
  payload?: Record<string, unknown>;
  ref?: string | null;
}

interface PostgresChangesPayload {
  data?: {
    type?: 'INSERT' | 'UPDATE' | 'DELETE';
    table?: string;
    record?: Record<string, unknown>;
    old_record?: Record<string, unknown>;
  };
}

function buildRealtimeWsUrl(): string {
  const wsBase = SUPABASE_URL.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
  return `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_ANON_KEY)}&vsn=1.0.0`;
}

function mapPostgresChangeToEvent(
  roomId: string,
  msgPayload: PostgresChangesPayload
): GameEventPayload | null {
  const data = msgPayload?.data;
  if (!data || !data.table || !data.type) return null;

  const timestamp = new Date().toISOString();

  if (data.table === 'game_rooms' && data.type === 'UPDATE' && data.record) {
    return {
      type: 'room_status_changed',
      roomId,
      timestamp,
      data: data.record,
    };
  }

  if (data.table === 'room_players') {
    if (data.type === 'INSERT' && data.record) {
      return {
        type: 'player_joined',
        roomId,
        timestamp,
        data: data.record,
      };
    }
    if (data.type === 'UPDATE' && data.record) {
      return {
        type: 'score_updated',
        roomId,
        timestamp,
        data: data.record,
      };
    }
    if (data.type === 'DELETE' && data.old_record) {
      return {
        type: 'player_left',
        roomId,
        timestamp,
        data: data.old_record,
      };
    }
  }

  if (data.table === 'game_responses' && data.type === 'INSERT' && data.record) {
    return {
      type: 'response_submitted',
      roomId,
      timestamp,
      data: data.record,
    };
  }

  return null;
}

/**
 * Subscribes to realtime events for a room via Supabase Realtime WebSocket
 * (Phoenix Channels v1.0.0) or BroadcastChannel/localStorage fallback.
 * Returns an unsubscribe cleanup function.
 */
export function subscribeToRoom(
  roomId: string,
  onEvent: (payload: GameEventPayload) => void,
  onConnectionChange?: (connected: boolean) => void
): () => void {
  if (!roomId) {
    return () => {};
  }

  if (!isSupabaseEnabled()) {
    getBroadcastChannel();
    let listeners = localSubscribers.get(roomId);
    if (!listeners) {
      listeners = new Set();
      localSubscribers.set(roomId, listeners);
    }
    listeners.add(onEvent);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === LOCAL_ROOMS_KEY && event.newValue) {
        try {
          const rooms = JSON.parse(event.newValue) as Record<string, GameRoom>;
          const room = rooms[roomId];
          if (room) {
            onEvent({
              type: 'room_status_changed',
              roomId,
              timestamp: new Date().toISOString(),
              data: room as unknown as Record<string, unknown>,
            });
          }
        } catch {
          // Ignore malformed storage payload
        }
      } else if (event.key === LOCAL_PLAYERS_KEY && event.newValue) {
        try {
          const allPlayers = JSON.parse(event.newValue) as Record<string, RoomPlayer[]>;
          const players = allPlayers[roomId] ?? [];
          onEvent({
            type: 'leaderboard_sync',
            roomId,
            timestamp: new Date().toISOString(),
            data: { players },
          });
        } catch {
          // Ignore malformed storage payload
        }
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorage);
    }
    onConnectionChange?.(true);

    return () => {
      const set = localSubscribers.get(roomId);
      if (set) {
        set.delete(onEvent);
        if (set.size === 0) {
          localSubscribers.delete(roomId);
        }
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorage);
      }
      onConnectionChange?.(false);
    };
  }

  let closedByCaller = false;
  let ws: WebSocket | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let reconnectAttempts = 0;
  let refCounter = 0;
  const topic = `realtime:room:${roomId}`;

  const clearTimers = () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const connect = () => {
    if (closedByCaller) return;

    try {
      ws = new WebSocket(buildRealtimeWsUrl());
    } catch {
      onConnectionChange?.(false);
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      reconnectAttempts = 0;
      refCounter += 1;
      ws?.send(
        JSON.stringify({
          topic,
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { self: false },
              presence: { key: '' },
              postgres_changes: [
                {
                  event: 'UPDATE',
                  schema: 'public',
                  table: 'game_rooms',
                  filter: `id=eq.${roomId}`,
                },
                {
                  event: '*',
                  schema: 'public',
                  table: 'room_players',
                  filter: `room_id=eq.${roomId}`,
                },
                {
                  event: 'INSERT',
                  schema: 'public',
                  table: 'game_responses',
                  filter: `room_id=eq.${roomId}`,
                },
              ],
            },
          },
          ref: String(refCounter),
        })
      );

      heartbeatTimer = setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          refCounter += 1;
          ws.send(
            JSON.stringify({
              topic: 'phoenix',
              event: 'heartbeat',
              payload: {},
              ref: String(refCounter),
            })
          );
        }
      }, 25_000);
    };

    ws.onmessage = (event: MessageEvent<string>) => {
      try {
        const msg = JSON.parse(event.data) as PhoenixMessage;
        if (msg.topic === topic && msg.event === 'phx_reply') {
          const status = (msg.payload as { status?: string } | undefined)?.status;
          if (status === 'ok') {
            onConnectionChange?.(true);
          }
          return;
        }

        if (msg.event === 'postgres_changes' && msg.payload) {
          const mapped = mapPostgresChangeToEvent(roomId, msg.payload as PostgresChangesPayload);
          if (mapped) {
            onEvent(mapped);
          }
          return;
        }

        if (msg.event === 'broadcast' && msg.payload) {
          const broadcastPayload = (msg.payload as { payload?: GameEventPayload }).payload;
          if (broadcastPayload && broadcastPayload.type) {
            onEvent(broadcastPayload);
          }
        }
      } catch {
        // Ignore malformed WebSocket frames
      }
    };

    ws.onerror = () => {
      onConnectionChange?.(false);
    };

    ws.onclose = () => {
      clearTimers();
      onConnectionChange?.(false);
      if (!closedByCaller) {
        scheduleReconnect();
      }
    };
  };

  const scheduleReconnect = () => {
    if (closedByCaller) return;
    const delayMs = Math.min(15_000, 1_000 * 2 ** reconnectAttempts);
    reconnectAttempts += 1;
    reconnectTimer = setTimeout(connect, delayMs);
  };

  connect();

  return () => {
    closedByCaller = true;
    clearTimers();
    onConnectionChange?.(false);
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          refCounter += 1;
          ws.send(
            JSON.stringify({
              topic,
              event: 'phx_leave',
              payload: {},
              ref: String(refCounter),
            })
          );
        }
        ws.close();
      } catch {
        // Ignore close errors
      }
      ws = null;
    }
  };
}
