/**
 * Shared TypeScript types for the Game Arena (500-player lobby & live leaderboard).
 * Aligned 1-to-1 with `supabase/migrations/20261203000000_game_arena_schema.sql`.
 */

/** Lifecycle state of a game room (`game_rooms.status`). */
export type RoomStatus = 'waiting' | 'active' | 'paused' | 'finished';

/** Configurable room settings stored in `game_rooms.settings` (jsonb). */
export interface GameRoomSettings {
  maxPlayers?: number;
  title?: string;
  gameMode?: string;
  allowLateJoin?: boolean;
  showLeaderboardDuringGame?: boolean;
  questionTimeLimitSec?: number;
  [key: string]: unknown;
}

/** Row representation of `public.game_rooms`. */
export interface GameRoom {
  id: string;
  room_pin: string;
  status: RoomStatus;
  host_id: string;
  settings: GameRoomSettings;
  created_at: string;
  updated_at: string;
}

/** Row representation of `public.room_players`. */
export interface RoomPlayer {
  id: string;
  room_id: string;
  nickname: string;
  team_color: string;
  avatar: string;
  score: number;
  joined_at: string;
  last_seen_at: string;
}

/** Computed client-side leaderboard entry supporting 500-player live ranking. */
export interface LeaderboardEntry {
  rank: number;
  previousRank: number | null;
  delta: number;
  playerId: string;
  nickname: string;
  teamColor: string;
  avatar: string;
  score: number;
}

/** Row representation of `public.game_responses`. */
export interface GameResponse {
  id: string;
  room_id: string;
  player_id: string;
  question_index: number;
  answer_payload: Record<string, unknown>;
  points_awarded: number;
  response_time_ms: number | null;
  created_at: string;
}

/** Realtime broadcast / domain event types for a game room. */
export type GameEventType =
  | 'room_created'
  | 'room_status_changed'
  | 'player_joined'
  | 'player_left'
  | 'score_updated'
  | 'response_submitted'
  | 'leaderboard_sync';

/** Envelope for realtime room events. */
export interface GameEventPayload<T = Record<string, unknown>> {
  type: GameEventType;
  roomId: string;
  timestamp: string;
  data: T;
}

/** Payload for creating a new game room. */
export interface CreateRoomInput {
  host_id: string;
  settings?: GameRoomSettings;
  room_pin?: string;
}

/** Payload for a guest/player joining a room by 6-digit PIN. */
export interface JoinRoomInput {
  room_pin: string;
  nickname: string;
  team_color: string;
  avatar: string;
}

/** Payload for awarding points / updating a player's score. */
export interface UpdateScoreInput {
  room_id: string;
  player_id: string;
  points_delta: number;
  question_index?: number;
  answer_payload?: Record<string, unknown>;
  response_time_ms?: number | null;
}
