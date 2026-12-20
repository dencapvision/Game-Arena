import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ArenaQuestion,
  GiftType,
  PlayerPrivateState,
  PowerUpType,
  RoomPublicSnapshot,
  TeamId,
} from '../shared/types';

export type SocketRole = 'player' | 'stage' | 'host';

export interface JoinParams {
  roomId: string;
  role: SocketRole;
  playerToken?: string;
  nickname?: string;
  fullName?: string;
  employeeId?: string;
  teamId?: TeamId;
  avatar?: string;
}

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

const TOKEN_STORAGE_PREFIX = 'ga_token_';

export function getSavedPlayerToken(roomId: string): string | null {
  try {
    return localStorage.getItem(`${TOKEN_STORAGE_PREFIX}${roomId}`);
  } catch {
    return null;
  }
}

export function savePlayerToken(roomId: string, token: string): void {
  try {
    localStorage.setItem(`${TOKEN_STORAGE_PREFIX}${roomId}`, token);
  } catch {
    // Ignore storage quota issues
  }
}

export function clearPlayerToken(roomId: string): void {
  try {
    localStorage.removeItem(`${TOKEN_STORAGE_PREFIX}${roomId}`);
  } catch {
    // Ignore
  }
}

export function useArenaSocket(params: JoinParams | null) {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [snapshot, setSnapshot] = useState<RoomPublicSnapshot | null>(null);
  const [playerState, setPlayerState] = useState<PlayerPrivateState | null>(null);
  const [discQuestions, setDiscQuestions] = useState<ArenaQuestion[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);
  const attemptsRef = useRef(0);
  const paramsRef = useRef<JoinParams | null>(params);
  paramsRef.current = params;

  const sendRaw = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(payload));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }, []);

  useEffect(() => {
    if (!params) {
      setStatus('disconnected');
      return;
    }

    let disposed = false;

    const connect = () => {
      if (disposed || !paramsRef.current) return;
      const current = paramsRef.current;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const pinQuery = current.roomId ? `?pin=${encodeURIComponent(current.roomId)}` : '';
      const wsUrl = `${protocol}//${window.location.host}/ws${pinQuery}`;

      setStatus(attemptsRef.current === 0 ? 'connecting' : 'reconnecting');

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        attemptsRef.current = 0;
        setStatus('connected');
        setErrorMessage(null);

        const storedToken =
          current.role === 'player'
            ? current.playerToken ?? getSavedPlayerToken(current.roomId) ?? undefined
            : undefined;

        try {
          ws.send(
            JSON.stringify({
              t: 'JOIN',
              r: current.roomId,
              role: current.role,
              tk: storedToken,
              n: current.nickname,
              fn: current.fullName,
              fullName: current.fullName,
              eid: current.employeeId,
              employeeId: current.employeeId,
              tm: current.teamId ?? 'cyan',
              av: current.avatar,
            })
          );
        } catch {
          // Socket closed before JOIN could flush; onclose will trigger reconnect
        }

        if (heartbeatTimerRef.current) window.clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ t: 'PING' }));
            } catch {
              // Ignore dead-socket heartbeat error; onclose will reconnect
            }
          }
        }, 15000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.t === 'S') {
            setSnapshot(msg.d as RoomPublicSnapshot);
          } else if (msg.t === 'P') {
            const p = msg.d as PlayerPrivateState;
            setPlayerState(p);
            if (paramsRef.current?.roomId && p.token) {
              savePlayerToken(paramsRef.current.roomId, p.token);
            }
          } else if (msg.t === 'DQ') {
            setDiscQuestions(msg.d as ArenaQuestion[]);
          } else if (msg.t === 'ERR') {
            setErrorMessage(String(msg.m || 'เกิดข้อผิดพลาดในการเชื่อมต่อ'));
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (heartbeatTimerRef.current) {
          window.clearInterval(heartbeatTimerRef.current);
          heartbeatTimerRef.current = null;
        }
        if (disposed) return;
        attemptsRef.current += 1;
        setStatus('reconnecting');
        const delay = Math.min(4000, 450 * Math.pow(1.5, Math.min(attemptsRef.current, 6)));
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        // Error triggers onclose which handles auto-reconnect
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (heartbeatTimerRef.current) window.clearInterval(heartbeatTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [
    params?.roomId,
    params?.role,
    params?.playerToken,
    params?.nickname,
    params?.fullName,
    params?.employeeId,
    params?.teamId,
    params?.avatar,
  ]);

  const sendAnswer = useCallback(
    (questionId: string, optionId: string, reactionMs: number, powerUp: PowerUpType | null) => {
      return sendRaw({
        t: 'A',
        q: questionId,
        v: optionId,
        ms: Math.round(reactionMs),
        pu: powerUp,
      });
    },
    [sendRaw]
  );

  const sendDiscAnswer = useCallback(
    (questionId: string, optionId: string) => {
      return sendRaw({
        t: 'DA',
        q: questionId,
        v: optionId,
      });
    },
    [sendRaw]
  );

  const sendHostCommand = useCallback(
    (cmd: string, extra?: Record<string, unknown>) => {
      return sendRaw({
        t: 'H',
        cmd,
        ...(extra ?? {}),
      });
    },
    [sendRaw]
  );

  const setPoseAnswer = useCallback(
    (optionId: string) => {
      return sendHostCommand('host_set_pose_answer', { optionId });
    },
    [sendHostCommand]
  );

  const awardPoseCorrect = useCallback(
    (playerId: string, points?: number) => {
      return sendHostCommand(
        'host_award_pose_correct',
        points !== undefined ? { playerId, points } : { playerId }
      );
    },
    [sendHostCommand]
  );

  const triggerChampionDraw = useCallback(
    (action?: 'START' | 'REVEAL') => {
      return sendHostCommand(
        'host_trigger_champion_draw',
        action ? { action } : undefined
      );
    },
    [sendHostCommand]
  );

  const sendAudienceAction = useCallback(
    (
      type: 'audience_back_player' | 'audience_cheer' | 'audience_vote' | 'audience_send_gift',
      payload: Record<string, unknown>
    ) => {
      return sendRaw({
        t: type,
        ...payload,
      });
    },
    [sendRaw]
  );

  const backPlayer = useCallback(
    (targetPlayerId: string) => {
      return sendRaw({
        t: 'audience_back_player',
        targetPlayerId,
      });
    },
    [sendRaw]
  );

  const sendCheer = useCallback(
    (emoji: string, targetPlayerId?: string) => {
      return sendRaw({
        t: 'audience_cheer',
        emoji,
        ...(targetPlayerId ? { targetPlayerId } : {}),
      });
    },
    [sendRaw]
  );

  const castAudienceVote = useCallback(
    (pollId: string, optionId: string) => {
      return sendRaw({
        t: 'audience_vote',
        pollId,
        optionId,
      });
    },
    [sendRaw]
  );

  const sendGift = useCallback(
    (targetPlayerId: string, giftType: GiftType) => {
      return sendRaw({
        t: 'audience_send_gift',
        targetPlayerId,
        giftType,
      });
    },
    [sendRaw]
  );

  return {
    status,
    snapshot,
    playerState,
    discQuestions,
    errorMessage,
    sendAnswer,
    sendDiscAnswer,
    sendHostCommand,
    setPoseAnswer,
    awardPoseCorrect,
    triggerChampionDraw,
    sendAudienceAction,
    backPlayer,
    sendCheer,
    castAudienceVote,
    sendGift,
  };
}
