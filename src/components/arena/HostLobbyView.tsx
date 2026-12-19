import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Pause,
  Play,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Square,
  Users,
  Wifi,
  WifiOff,
  Sparkles,
} from 'lucide-react';
import type {
  CreateRoomInput,
  GameRoom,
  RoomPlayer,
  RoomStatus,
} from '../../types/gameArena';

export interface HostLobbyViewProps {
  room: GameRoom | null;
  players: RoomPlayer[];
  isConnected: boolean;
  isLoading?: boolean;
  error?: string | null;
  onCreateRoom?: (input: CreateRoomInput) => Promise<GameRoom>;
  onUpdateStatus: (status: RoomStatus) => Promise<GameRoom>;
  onRefreshPlayers?: () => Promise<RoomPlayer[]>;
  onClearError?: () => void;
  joinBaseUrl?: string;
  maxPlayers?: number;
}

const TEAM_STYLE_MAP: Record<string, { bg: string; border: string; text: string; dot: string }> = {
  red: {
    bg: 'bg-[#2b1019]',
    border: 'border-rose-400',
    text: 'text-rose-100',
    dot: 'bg-rose-400',
  },
  blue: {
    bg: 'bg-[#0c2233]',
    border: 'border-sky-400',
    text: 'text-sky-100',
    dot: 'bg-sky-400',
  },
  emerald: {
    bg: 'bg-[#0a261d]',
    border: 'border-emerald-400',
    text: 'text-emerald-100',
    dot: 'bg-emerald-400',
  },
  amber: {
    bg: 'bg-[#2b1d07]',
    border: 'border-amber-400',
    text: 'text-amber-100',
    dot: 'bg-amber-400',
  },
  violet: {
    bg: 'bg-[#1f1233]',
    border: 'border-violet-400',
    text: 'text-violet-100',
    dot: 'bg-violet-400',
  },
  cyan: {
    bg: 'bg-[#08262e]',
    border: 'border-cyan-400',
    text: 'text-cyan-100',
    dot: 'bg-cyan-400',
  },
};

function getTeamStyle(teamColor: string) {
  return (
    TEAM_STYLE_MAP[teamColor.toLowerCase()] ?? {
      bg: 'bg-slate-800',
      border: 'border-slate-400',
      text: 'text-white',
      dot: 'bg-slate-300',
    }
  );
}

const STATUS_BADGE: Record<RoomStatus, { label: string; classes: string }> = {
  waiting: {
    label: 'Waiting Lobby',
    classes: 'bg-amber-950 text-amber-200 border-amber-400',
  },
  active: {
    label: 'Game Live',
    classes: 'bg-emerald-950 text-emerald-200 border-emerald-400',
  },
  paused: {
    label: 'Paused',
    classes: 'bg-sky-950 text-sky-200 border-sky-400',
  },
  finished: {
    label: 'Finished',
    classes: 'bg-slate-800 text-slate-100 border-slate-400',
  },
};

const INITIAL_RENDER_LIMIT = 120;

export const HostLobbyView: React.FC<HostLobbyViewProps> = ({
  room,
  players,
  isConnected,
  isLoading = false,
  error = null,
  onCreateRoom,
  onUpdateStatus,
  onRefreshPlayers,
  onClearError,
  joinBaseUrl,
  maxPlayers = 500,
}) => {
  const [roomTitle, setRoomTitle] = useState('Game Arena Live');
  const [copiedField, setCopiedField] = useState<'pin' | 'url' | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [showQr, setShowQr] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [renderLimit, setRenderLimit] = useState(INITIAL_RENDER_LIMIT);

  const effectiveMaxPlayers =
    typeof room?.settings?.maxPlayers === 'number' && room.settings.maxPlayers > 0
      ? room.settings.maxPlayers
      : maxPlayers;

  const joinUrl = useMemo(() => {
    if (!room) return '';
    const base =
      joinBaseUrl ||
      (typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : '');
    if (!base) return `?pin=${room.room_pin}`;
    const separator = base.includes('?') ? '&' : '?';
    return `${base}${separator}pin=${room.room_pin}`;
  }, [room, joinBaseUrl]);

  useEffect(() => {
    let active = true;
    if (!joinUrl || !showQr) {
      return;
    }
    QRCode.toDataURL(joinUrl, {
      width: 220,
      margin: 1,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [joinUrl, showQr]);

  const handleCopy = async (value: string, field: 'pin' | 'url') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateRoom || isLoading) return;
    const hostId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `host-${crypto.randomUUID().slice(0, 8)}`
        : `host-${Date.now().toString(36)}`;
    await onCreateRoom({
      host_id: hostId,
      settings: {
        title: roomTitle.trim() || 'Game Arena Live',
        maxPlayers: effectiveMaxPlayers,
        allowLateJoin: true,
        showLeaderboardDuringGame: true,
      },
    });
  };

  const teamCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of players) {
      const key = p.team_color.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [players]);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.nickname.toLowerCase().includes(q) ||
        p.team_color.toLowerCase().includes(q)
    );
  }, [players, searchQuery]);

  const visiblePlayers = useMemo(
    () => filteredPlayers.slice(0, renderLimit),
    [filteredPlayers, renderLimit]
  );

  const capacityPercent = Math.min(
    100,
    Math.round((players.length / Math.max(1, effectiveMaxPlayers)) * 100)
  );

  if (!room) {
    return (
      <section className="rounded-3xl border-2 border-slate-600 bg-slate-900 p-8 sm:p-12 text-white shadow-2xl">
        <div className="mx-auto max-w-xl text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-950 text-cyan-300 border-2 border-cyan-400">
            <Sparkles className="h-8 w-8" />
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            Host a 500-Player Game Arena
          </h2>
          <p className="mt-3 text-base sm:text-lg font-medium text-slate-200 leading-relaxed">
            Generate a 6-digit Room PIN and QR code so players can join from any mobile device in seconds.
          </p>

          {error && (
            <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border-2 border-rose-400 bg-rose-950 px-4 py-3 text-base font-medium text-rose-100">
              <span>{error}</span>
              {onClearError && (
                <button
                  type="button"
                  onClick={onClearError}
                  className="text-sm font-bold underline hover:text-white"
                >
                  Dismiss
                </button>
              )}
            </div>
          )}

          {onCreateRoom ? (
            <form onSubmit={handleCreate} className="mt-6 space-y-4 text-left">
              <div>
                <label
                  htmlFor="arena-room-title"
                  className="block text-sm font-bold uppercase tracking-wider text-slate-200 mb-2"
                >
                  Session Title
                </label>
                <input
                  id="arena-room-title"
                  type="text"
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  maxLength={60}
                  placeholder="e.g. All-Hands Trivia Arena"
                  className="w-full min-h-12 rounded-xl border-2 border-slate-500 bg-slate-950 px-4 text-lg font-medium text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-14 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3.5 font-display text-xl font-bold text-white shadow-lg shadow-cyan-500/25 transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? 'Creating Room...' : 'Create Room & Generate PIN'}
              </button>
            </form>
          ) : (
            <p className="mt-6 text-base font-medium text-slate-200">
              Waiting for a room session to be initialized...
            </p>
          )}
        </div>
      </section>
    );
  }

  const statusMeta = STATUS_BADGE[room.status];

  return (
    <section className="space-y-6 text-white">
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-rose-400 bg-rose-950 px-4 py-3 text-base font-medium text-rose-100">
          <span>{error}</span>
          {onClearError && (
            <button
              type="button"
              onClick={onClearError}
              className="text-sm font-bold underline hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Top Facilitator Hero: PIN + QR + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 rounded-3xl border-2 border-slate-600 bg-slate-900 p-6 sm:p-8 shadow-2xl">
        {/* Left: PIN & Status */}
        <div className="lg:col-span-8 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm sm:text-base font-extrabold uppercase tracking-widest text-cyan-300">
                {String(room.settings?.title || 'Game Arena Lobby')}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1 text-sm font-bold ${statusMeta.classes}`}
                >
                  {statusMeta.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1 text-sm font-bold ${
                    isConnected
                      ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                      : 'border-amber-400 bg-amber-950 text-amber-200'
                  }`}
                >
                  {isConnected ? (
                    <>
                      <Wifi className="h-4 w-4" />
                      <span>Realtime Connected</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-4 w-4" />
                      <span>Reconnecting...</span>
                    </>
                  )}
                </span>
              </div>
            </div>

            {onRefreshPlayers && (
              <button
                type="button"
                onClick={() => void onRefreshPlayers()}
                disabled={isLoading}
                title="Refresh player roster"
                className="inline-flex items-center gap-2 rounded-xl border-2 border-slate-500 bg-slate-800 px-3.5 py-2 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            )}
          </div>

          {/* Big 6-Digit Room PIN */}
          <div className="rounded-2xl border-2 border-cyan-400/60 bg-slate-950 p-6 sm:p-7 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <span className="text-sm sm:text-base font-bold uppercase tracking-widest text-cyan-300">
                  Join with Room PIN
                </span>
                <div className="mt-1.5 font-mono-num tabular-nums text-6xl sm:text-7xl font-extrabold tracking-[0.22em] text-white select-all leading-none">
                  {room.room_pin}
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleCopy(room.room_pin, 'pin')}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-slate-500 bg-slate-800 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-700 cursor-pointer"
                >
                  {copiedField === 'pin' ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-300" />
                      <span>PIN Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-cyan-300" />
                      <span>Copy PIN</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopy(joinUrl, 'url')}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-slate-500 bg-slate-800 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-700 cursor-pointer"
                >
                  {copiedField === 'url' ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-300" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-slate-200" />
                      <span>Copy Join URL</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowQr((prev) => !prev)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-slate-500 bg-slate-800 px-4 py-2 text-sm font-bold text-white transition hover:bg-slate-700 cursor-pointer"
                >
                  <QrCode className="h-4 w-4" />
                  <span>{showQr ? 'Hide QR' : 'Show QR'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Player Counter + Room Status Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center justify-between text-base mb-2">
                <span className="inline-flex items-center gap-2 font-bold text-white">
                  <Users className="h-5 w-5 text-cyan-300" />
                  <span>Players Joined</span>
                </span>
                <span className="font-mono-num tabular-nums text-xl sm:text-2xl font-extrabold text-white">
                  {players.length} <span className="text-slate-200 font-semibold">/ {effectiveMaxPlayers}</span>
                </span>
              </div>
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-800 border border-slate-600">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${capacityPercent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {(room.status === 'waiting' || room.status === 'paused') && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void onUpdateStatus('active')}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-400 px-6 py-3 font-display text-lg font-extrabold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-300 disabled:opacity-50 cursor-pointer"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>{room.status === 'paused' ? 'Resume Game' : 'Start Game'}</span>
                </button>
              )}

              {room.status === 'active' && (
                <>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void onUpdateStatus('paused')}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-amber-400 bg-amber-950 px-5 py-2.5 font-display text-base font-bold text-amber-100 transition hover:bg-amber-900 disabled:opacity-50 cursor-pointer"
                  >
                    <Pause className="h-4 w-4" />
                    <span>Pause</span>
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void onUpdateStatus('finished')}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-rose-400 bg-rose-950 px-5 py-2.5 font-display text-base font-bold text-rose-100 transition hover:bg-rose-900 disabled:opacity-50 cursor-pointer"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    <span>End Game</span>
                  </button>
                </>
              )}

              {room.status === 'finished' && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void onUpdateStatus('waiting')}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-cyan-400 bg-cyan-950 px-5 py-2.5 font-display text-base font-bold text-cyan-100 transition hover:bg-cyan-900 disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Reopen Lobby</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: QR Code Panel */}
        {showQr && (
          <div className="lg:col-span-4 flex flex-col items-center justify-center rounded-2xl border-2 border-slate-600 bg-slate-950 p-6 text-center shadow-xl">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code to join room ${room.room_pin}`}
                className="h-52 w-52 rounded-2xl bg-white p-3 shadow-xl ring-2 ring-cyan-400/50"
              />
            ) : (
              <div className="flex h-52 w-52 items-center justify-center rounded-2xl border-2 border-dashed border-slate-600 text-sm font-semibold text-slate-200">
                Generating QR...
              </div>
            )}
            <p className="mt-4 text-base font-bold text-white">
              Scan to join on mobile
            </p>
            <p className="mt-1 max-w-full truncate text-xs sm:text-sm font-medium text-slate-200">
              {joinUrl}
            </p>
          </div>
        )}
      </div>

      {/* Player Roster (100-500 player friendly compact pill grid) */}
      <div className="rounded-3xl border-2 border-slate-600 bg-slate-900 p-6 sm:p-7 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white mr-2">
              Player Roster
            </h3>
            {teamCounts.map(([team, count]) => {
              const style = getTeamStyle(team);
              return (
                <span
                  key={team}
                  className={`inline-flex items-center gap-2 rounded-full border-2 px-3 py-1 text-sm font-bold capitalize ${style.bg} ${style.border} ${style.text}`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                  <span>{team}</span>
                  <span className="font-mono-num tabular-nums font-extrabold">{count}</span>
                </span>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-200" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setRenderLimit(INITIAL_RENDER_LIMIT);
              }}
              placeholder="Filter player or team..."
              className="w-full min-h-11 rounded-xl border-2 border-slate-500 bg-slate-950 pl-10 pr-3 text-base font-medium text-white placeholder:text-slate-300 focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        {filteredPlayers.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-600 bg-slate-950 py-12 text-center">
            <p className="text-base sm:text-lg font-semibold text-slate-200">
              {players.length === 0
                ? 'Waiting for players to join using the Room PIN or QR code...'
                : 'No players match your filter.'}
            </p>
          </div>
        ) : (
          <>
            <div className="max-h-[420px] overflow-y-auto pr-1">
              <div className="flex flex-wrap gap-2.5">
                {visiblePlayers.map((player) => {
                  const style = getTeamStyle(player.team_color);
                  return (
                    <div
                      key={player.id}
                      className={`inline-flex items-center gap-2 rounded-full border-2 px-3.5 py-2 text-base font-bold transition-transform hover:scale-[1.02] ${style.bg} ${style.border} ${style.text}`}
                    >
                      <span className="text-lg leading-none" aria-hidden="true">
                        {player.avatar}
                      </span>
                      <span className="max-w-[160px] truncate">
                        {player.nickname}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {filteredPlayers.length > renderLimit && (
              <div className="mt-4 flex items-center justify-between border-t-2 border-slate-700 pt-3.5 text-sm font-medium text-slate-200">
                <span className="tabular-nums">
                  Showing {visiblePlayers.length} of {filteredPlayers.length} players
                </span>
                <button
                  type="button"
                  onClick={() => setRenderLimit((prev) => prev + 150)}
                  className="rounded-lg border-2 border-slate-500 bg-slate-800 px-4 py-2 font-bold text-cyan-300 hover:bg-slate-700 cursor-pointer"
                >
                  Show more (+150)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default HostLobbyView;
