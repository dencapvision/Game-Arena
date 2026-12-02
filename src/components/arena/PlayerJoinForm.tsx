import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogOut,
  Sparkles,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  GameRoom,
  JoinRoomInput,
  RoomPlayer,
  RoomStatus,
} from '../../types/gameArena';

export interface PlayerJoinFormProps {
  initialPin?: string;
  room?: GameRoom | null;
  currentPlayer?: RoomPlayer | null;
  isConnected?: boolean;
  isLoading?: boolean;
  error?: string | null;
  onJoinRoom: (input: JoinRoomInput) => Promise<{ room: GameRoom; player: RoomPlayer }>;
  onLeaveRoom?: () => Promise<void>;
  onClearError?: () => void;
}

interface TeamOption {
  id: string;
  label: string;
  swatch: string;
  ring: string;
  badge: string;
}

const TEAM_OPTIONS: TeamOption[] = [
  {
    id: 'red',
    label: 'Red',
    swatch: 'bg-rose-500',
    ring: 'ring-rose-400 border-rose-400 bg-rose-500/20 text-rose-100',
    badge: 'bg-rose-500/20 border-rose-500/40 text-rose-200',
  },
  {
    id: 'blue',
    label: 'Blue',
    swatch: 'bg-sky-500',
    ring: 'ring-sky-400 border-sky-400 bg-sky-500/20 text-sky-100',
    badge: 'bg-sky-500/20 border-sky-500/40 text-sky-200',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    swatch: 'bg-emerald-500',
    ring: 'ring-emerald-400 border-emerald-400 bg-emerald-500/20 text-emerald-100',
    badge: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200',
  },
  {
    id: 'amber',
    label: 'Amber',
    swatch: 'bg-amber-500',
    ring: 'ring-amber-400 border-amber-400 bg-amber-500/20 text-amber-100',
    badge: 'bg-amber-500/20 border-amber-500/40 text-amber-200',
  },
  {
    id: 'violet',
    label: 'Violet',
    swatch: 'bg-violet-500',
    ring: 'ring-violet-400 border-violet-400 bg-violet-500/20 text-violet-100',
    badge: 'bg-violet-500/20 border-violet-500/40 text-violet-200',
  },
  {
    id: 'cyan',
    label: 'Cyan',
    swatch: 'bg-cyan-400',
    ring: 'ring-cyan-400 border-cyan-400 bg-cyan-500/20 text-cyan-100',
    badge: 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200',
  },
];

const AVATAR_OPTIONS = [
  '🚀',
  '🦊',
  '⚡',
  '🐉',
  '🦁',
  '🎯',
  '🔥',
  '💎',
  '👾',
  '🦅',
  '🌟',
  '🏆',
];

const STATUS_MESSAGES: Record<RoomStatus, { title: string; subtitle: string; tone: string }> = {
  waiting: {
    title: "You're in the Lobby!",
    subtitle: 'Hang tight — the host will start the game shortly.',
    tone: 'text-amber-300',
  },
  active: {
    title: 'Game is Live!',
    subtitle: 'Watch the stage or leaderboard for live updates.',
    tone: 'text-emerald-300',
  },
  paused: {
    title: 'Game Paused',
    subtitle: 'The host has paused the session. Stand by.',
    tone: 'text-sky-300',
  },
  finished: {
    title: 'Session Finished',
    subtitle: 'Thanks for playing! Check the final leaderboard.',
    tone: 'text-slate-300',
  },
};

function sanitizePin(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export const PlayerJoinForm: React.FC<PlayerJoinFormProps> = ({
  initialPin = '',
  room = null,
  currentPlayer = null,
  isConnected = false,
  isLoading = false,
  error = null,
  onJoinRoom,
  onLeaveRoom,
  onClearError,
}) => {
  const [roomPin, setRoomPin] = useState(() => sanitizePin(initialPin));
  const [nickname, setNickname] = useState('');
  const [teamColor, setTeamColor] = useState<string>('cyan');
  const [avatar, setAvatar] = useState<string>(AVATAR_OPTIONS[0]);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (initialPin) {
      setRoomPin(sanitizePin(initialPin));
    }
  }, [initialPin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const cleanPin = sanitizePin(roomPin);
    const cleanNickname = nickname.trim();

    if (cleanPin.length !== 6) {
      setValidationError('Please enter a valid 6-digit Room PIN.');
      return;
    }
    if (cleanNickname.length < 2) {
      setValidationError('Nickname must be at least 2 characters.');
      return;
    }

    setValidationError(null);
    if (onClearError) onClearError();

    await onJoinRoom({
      room_pin: cleanPin,
      nickname: cleanNickname,
      team_color: teamColor,
      avatar,
    });
  };

  if (currentPlayer && room) {
    const teamMeta =
      TEAM_OPTIONS.find((t) => t.id === currentPlayer.team_color.toLowerCase()) ??
      TEAM_OPTIONS[5];
    const statusInfo = STATUS_MESSAGES[room.status];

    return (
      <section className="mx-auto w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/95 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between gap-2 mb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1 font-mono-num text-xs font-semibold text-slate-200">
            PIN: {room.room_pin}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              isConnected
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            {isConnected ? (
              <>
                <Wifi className="h-3.5 w-3.5" />
                <span>Connected</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                <span>Syncing...</span>
              </>
            )}
          </span>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-6 text-center">
          <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-3xl border border-slate-700 bg-slate-900 text-5xl shadow-inner">
            {currentPlayer.avatar}
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            {currentPlayer.nickname}
          </h2>
          <div className="mt-2 flex items-center justify-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold capitalize ${teamMeta.badge}`}
            >
              <span className={`h-2 w-2 rounded-full ${teamMeta.swatch}`} />
              <span>Team {teamMeta.label}</span>
            </span>
            <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800 px-3 py-1 font-mono-num text-xs font-bold text-white">
              {currentPlayer.score} pts
            </span>
          </div>

          <div className="mt-6 border-t border-slate-800 pt-5">
            <div className={`flex items-center justify-center gap-2 font-display text-lg font-semibold ${statusInfo.tone}`}>
              <CheckCircle2 className="h-5 w-5" />
              <span>{statusInfo.title}</span>
            </div>
            <p className="mt-1 text-sm text-slate-400">{statusInfo.subtitle}</p>
          </div>
        </div>

        {onLeaveRoom && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void onLeaveRoom()}
            className="mt-5 flex w-full min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Leave Room</span>
          </button>
        )}
      </section>
    );
  }

  const displayError = validationError || error;

  return (
    <section className="mx-auto w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/95 p-5 sm:p-7 text-slate-100 shadow-2xl">
      <div className="mb-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
          <Sparkles className="h-6 w-6" />
        </div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-white">
          Join Game Arena
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Enter the 6-digit PIN from the host screen
        </p>
      </div>

      {displayError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
          <span className="flex-1">{displayError}</span>
          {onClearError && error && (
            <button
              type="button"
              onClick={() => {
                setValidationError(null);
                onClearError();
              }}
              className="text-xs font-semibold underline hover:text-white cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Room PIN */}
        <div>
          <label
            htmlFor="player-room-pin"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
          >
            6-Digit Room PIN
          </label>
          <input
            id="player-room-pin"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={roomPin}
            onChange={(e) => {
              setRoomPin(sanitizePin(e.target.value));
              if (validationError) setValidationError(null);
            }}
            placeholder="000000"
            maxLength={6}
            className="w-full min-h-14 rounded-2xl border border-slate-700 bg-slate-950/90 px-4 text-center font-mono-num text-3xl font-extrabold tracking-[0.28em] text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        {/* Nickname */}
        <div>
          <label
            htmlFor="player-nickname"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
          >
            Your Nickname
          </label>
          <input
            id="player-nickname"
            type="text"
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder="e.g. CaptainNova"
            maxLength={24}
            className="w-full min-h-12 rounded-xl border border-slate-700 bg-slate-950/90 px-4 text-base text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        {/* Team Color Picker */}
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Pick Your Team
          </span>
          <div className="grid grid-cols-3 gap-2.5">
            {TEAM_OPTIONS.map((team) => {
              const selected = teamColor === team.id;
              return (
                <button
                  key={team.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setTeamColor(team.id)}
                  className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition cursor-pointer ${
                    selected
                      ? `${team.ring} ring-2`
                      : 'border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className={`h-3 w-3 rounded-full ${team.swatch}`} />
                  <span>{team.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Avatar Picker */}
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Choose Avatar
          </span>
          <div className="grid grid-cols-6 gap-2">
            {AVATAR_OPTIONS.map((emoji) => {
              const selected = avatar === emoji;
              return (
                <button
                  key={emoji}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`Avatar ${emoji}`}
                  onClick={() => setAvatar(emoji)}
                  className={`flex min-h-12 items-center justify-center rounded-xl border text-2xl transition cursor-pointer ${
                    selected
                      ? 'border-cyan-400 bg-cyan-500/20 ring-2 ring-cyan-400/70 scale-105'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                  }`}
                >
                  {emoji}
                </button>
              );
            })}
          </div>
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={isLoading}
          className="flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3.5 font-display text-lg font-bold text-white shadow-lg shadow-cyan-500/25 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Joining Arena...</span>
            </>
          ) : (
            <>
              <span>Enter Arena</span>
              <ArrowRight className="h-5 w-5" />
            </>
          )}
        </button>
      </form>
    </section>
  );
};

export default PlayerJoinForm;
