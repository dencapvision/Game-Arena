import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createRoom as createRoomService,
  fetchRoomPlayers,
  getRoomById,
  getRoomByPin,
  joinRoom as joinRoomService,
  leaveRoom as leaveRoomService,
  subscribeToRoom,
  updatePlayerScore,
  updateRoomStatus,
} from '../services/roomService';
import type {
  CreateRoomInput,
  GameEventPayload,
  GameRoom,
  JoinRoomInput,
  LeaderboardEntry,
  RoomPlayer,
  RoomStatus,
} from '../types/gameArena';

export interface UseGameRoomOptions {
  roomId?: string;
  roomPin?: string;
}

export interface AwardPointsExtra {
  question_index?: number;
  answer_payload?: Record<string, unknown>;
  response_time_ms?: number | null;
}

export interface UseGameRoomReturn {
  room: GameRoom | null;
  players: RoomPlayer[];
  leaderboard: LeaderboardEntry[];
  currentPlayer: RoomPlayer | null;
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
  createRoom: (input: CreateRoomInput) => Promise<GameRoom>;
  joinRoom: (input: JoinRoomInput) => Promise<{ room: GameRoom; player: RoomPlayer }>;
  updateStatus: (status: RoomStatus) => Promise<GameRoom>;
  awardPoints: (
    playerId: string,
    pointsDelta: number,
    extra?: AwardPointsExtra
  ) => Promise<RoomPlayer>;
  leaveRoom: () => Promise<void>;
  refreshPlayers: () => Promise<RoomPlayer[]>;
  clearError: () => void;
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/**
 * React hook for managing a 500-player Game Arena room, live player roster,
 * and client-side sorted leaderboard with batched O(1) Map updates.
 */
export function useGameRoom(options?: UseGameRoomOptions): UseGameRoomReturn {
  const optionRoomId = options?.roomId;
  const optionRoomPin = options?.roomPin;

  const [room, setRoom] = useState<GameRoom | null>(null);
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [currentPlayerId, setCurrentPlayerId] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // O(1) lookup map for up to 500 players + rAF batching to avoid render storms
  const playersMapRef = useRef<Map<string, RoomPlayer>>(new Map());
  const flushHandleRef = useRef<number | null>(null);
  const previousRanksRef = useRef<Map<string, number>>(new Map());

  const cancelScheduledFlush = useCallback(() => {
    if (flushHandleRef.current !== null) {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(flushHandleRef.current);
      } else {
        clearTimeout(flushHandleRef.current);
      }
      flushHandleRef.current = null;
    }
  }, []);

  const flushPlayersNow = useCallback(() => {
    cancelScheduledFlush();
    setPlayers(Array.from(playersMapRef.current.values()));
  }, [cancelScheduledFlush]);

  const schedulePlayersFlush = useCallback(() => {
    if (flushHandleRef.current !== null) return;
    const commit = () => {
      flushHandleRef.current = null;
      setPlayers(Array.from(playersMapRef.current.values()));
    };
    if (typeof requestAnimationFrame === 'function') {
      flushHandleRef.current = requestAnimationFrame(commit);
    } else {
      flushHandleRef.current = setTimeout(commit, 16) as unknown as number;
    }
  }, []);

  const replacePlayersMap = useCallback(
    (nextPlayers: RoomPlayer[]) => {
      const nextMap = new Map<string, RoomPlayer>();
      for (const player of nextPlayers) {
        nextMap.set(player.id, player);
      }
      playersMapRef.current = nextMap;
      flushPlayersNow();
    },
    [flushPlayersNow]
  );

  // Clean up any pending animation frame on unmount
  useEffect(() => {
    return () => {
      cancelScheduledFlush();
    };
  }, [cancelScheduledFlush]);

  // Initial load when roomId or roomPin is provided via options
  useEffect(() => {
    if (!optionRoomId && !optionRoomPin) return;

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    (async () => {
      try {
        const loadedRoom = optionRoomId
          ? await getRoomById(optionRoomId)
          : await getRoomByPin(optionRoomPin ?? '');

        if (cancelled) return;

        if (!loadedRoom) {
          setRoom(null);
          replacePlayersMap([]);
          setError('Room not found.');
          return;
        }

        setRoom(loadedRoom);
        const loadedPlayers = await fetchRoomPlayers(loadedRoom.id);
        if (cancelled) return;
        replacePlayersMap(loadedPlayers);
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Failed to load game room.'));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [optionRoomId, optionRoomPin, replacePlayersMap]);

  // Realtime event handler
  const handleRealtimeEvent = useCallback(
    (payload: GameEventPayload) => {
      switch (payload.type) {
        case 'room_created':
        case 'room_status_changed': {
          const updatedRoom = payload.data as unknown as GameRoom;
          if (updatedRoom && updatedRoom.id) {
            setRoom(updatedRoom);
          }
          break;
        }
        case 'player_joined':
        case 'score_updated': {
          const player = payload.data as unknown as RoomPlayer;
          if (player && player.id) {
            playersMapRef.current.set(player.id, player);
            schedulePlayersFlush();
          }
          break;
        }
        case 'player_left': {
          const removed = payload.data as unknown as Partial<RoomPlayer>;
          if (removed && removed.id) {
            playersMapRef.current.delete(removed.id);
            schedulePlayersFlush();
            setCurrentPlayerId((prev) => (prev === removed.id ? null : prev));
          }
          break;
        }
        case 'leaderboard_sync': {
          const synced = (payload.data as { players?: RoomPlayer[] }).players;
          if (Array.isArray(synced)) {
            replacePlayersMap(synced);
          }
          break;
        }
        default:
          break;
      }
    },
    [replacePlayersMap, schedulePlayersFlush]
  );

  // Subscribe to active room realtime stream
  useEffect(() => {
    const activeRoomId = room?.id;
    if (!activeRoomId) {
      setIsConnected(false);
      return;
    }

    const unsubscribe = subscribeToRoom(activeRoomId, handleRealtimeEvent, setIsConnected);
    return () => {
      unsubscribe();
    };
  }, [room?.id, handleRealtimeEvent]);

  // Compute sorted leaderboard with tie-handling on the client
  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    if (players.length === 0) return [];

    const sorted = [...players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const joinedDiff = a.joined_at.localeCompare(b.joined_at);
      if (joinedDiff !== 0) return joinedDiff;
      return a.nickname.localeCompare(b.nickname);
    });

    const prevRanks = previousRanksRef.current;
    let currentRank = 1;

    return sorted.map((player, index) => {
      if (index > 0 && player.score < sorted[index - 1].score) {
        currentRank = index + 1;
      }
      const previousRank = prevRanks.get(player.id) ?? null;
      const delta = previousRank !== null ? previousRank - currentRank : 0;

      return {
        rank: currentRank,
        previousRank,
        delta,
        playerId: player.id,
        nickname: player.nickname,
        teamColor: player.team_color,
        avatar: player.avatar,
        score: player.score,
      };
    });
  }, [players]);

  // Persist current ranks after render so next update can compute rank delta
  useEffect(() => {
    const nextRanks = new Map<string, number>();
    for (const entry of leaderboard) {
      nextRanks.set(entry.playerId, entry.rank);
    }
    previousRanksRef.current = nextRanks;
  }, [leaderboard]);

  const currentPlayer = useMemo<RoomPlayer | null>(() => {
    if (!currentPlayerId) return null;
    return players.find((p) => p.id === currentPlayerId) ?? null;
  }, [players, currentPlayerId]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const createRoom = useCallback(
    async (input: CreateRoomInput): Promise<GameRoom> => {
      setIsLoading(true);
      setError(null);
      try {
        const created = await createRoomService(input);
        previousRanksRef.current = new Map();
        setRoom(created);
        setCurrentPlayerId(null);
        replacePlayersMap([]);
        return created;
      } catch (err) {
        const msg = getErrorMessage(err, 'Failed to create room.');
        setError(msg);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [replacePlayersMap]
  );

  const joinRoom = useCallback(
    async (input: JoinRoomInput): Promise<{ room: GameRoom; player: RoomPlayer }> => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await joinRoomService(input);
        setRoom(result.room);
        setCurrentPlayerId(result.player.id);
        const allPlayers = await fetchRoomPlayers(result.room.id);
        if (!allPlayers.some((p) => p.id === result.player.id)) {
          allPlayers.push(result.player);
        }
        replacePlayersMap(allPlayers);
        return result;
      } catch (err) {
        const msg = getErrorMessage(err, 'Failed to join room.');
        setError(msg);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [replacePlayersMap]
  );

  const updateStatus = useCallback(
    async (status: RoomStatus): Promise<GameRoom> => {
      if (!room) {
        const err = new Error('No active room selected.');
        setError(err.message);
        throw err;
      }
      setIsLoading(true);
      setError(null);
      try {
        const updated = await updateRoomStatus(room.id, status);
        setRoom(updated);
        return updated;
      } catch (err) {
        const msg = getErrorMessage(err, 'Failed to update room status.');
        setError(msg);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [room]
  );

  const awardPoints = useCallback(
    async (
      playerId: string,
      pointsDelta: number,
      extra?: AwardPointsExtra
    ): Promise<RoomPlayer> => {
      if (!room) {
        const err = new Error('No active room selected.');
        setError(err.message);
        throw err;
      }
      setError(null);
      try {
        const updatedPlayer = await updatePlayerScore({
          room_id: room.id,
          player_id: playerId,
          points_delta: pointsDelta,
          question_index: extra?.question_index,
          answer_payload: extra?.answer_payload,
          response_time_ms: extra?.response_time_ms,
        });
        playersMapRef.current.set(updatedPlayer.id, updatedPlayer);
        flushPlayersNow();
        return updatedPlayer;
      } catch (err) {
        const msg = getErrorMessage(err, 'Failed to award points.');
        setError(msg);
        throw err;
      }
    },
    [room, flushPlayersNow]
  );

  const leaveRoom = useCallback(async (): Promise<void> => {
    if (!room || !currentPlayerId) return;
    setError(null);
    try {
      await leaveRoomService(room.id, currentPlayerId);
      playersMapRef.current.delete(currentPlayerId);
      flushPlayersNow();
      setCurrentPlayerId(null);
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to leave room.');
      setError(msg);
      throw err;
    }
  }, [room, currentPlayerId, flushPlayersNow]);

  const refreshPlayers = useCallback(async (): Promise<RoomPlayer[]> => {
    if (!room) return [];
    setError(null);
    try {
      const latest = await fetchRoomPlayers(room.id);
      replacePlayersMap(latest);
      return latest;
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to refresh players.');
      setError(msg);
      throw err;
    }
  }, [room, replacePlayersMap]);

  return {
    room,
    players,
    leaderboard,
    currentPlayer,
    isConnected,
    isLoading,
    error,
    createRoom,
    joinRoom,
    updateStatus,
    awardPoints,
    leaveRoom,
    refreshPlayers,
    clearError,
  };
}
