import { useEffect, useMemo, useState } from 'react';
import { Monitor, Trophy, Users, Wifi, WifiOff } from 'lucide-react';
import { HostLobbyView } from '../components/arena/HostLobbyView';
import { LiveLeaderboard } from '../components/arena/LiveLeaderboard';
import { PlayerJoinForm } from '../components/arena/PlayerJoinForm';
import { useGameRoom } from '../hooks/useGameRoom';

export type ArenaViewMode = 'host' | 'player' | 'leaderboard';

interface InitialUrlParams {
  pin: string;
  mode: ArenaViewMode;
}

function getInitialUrlParams(): InitialUrlParams {
  if (typeof window === 'undefined') {
    return { pin: '', mode: 'host' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawPin = params.get('pin') ?? '';
  const sanitizedPin = rawPin.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  const rawMode = params.get('mode');

  if (rawMode === 'host' || rawMode === 'player' || rawMode === 'leaderboard') {
    return { pin: sanitizedPin, mode: rawMode };
  }

  return {
    pin: sanitizedPin,
    mode: sanitizedPin.length === 6 ? 'player' : 'host',
  };
}

/**
 * Standalone Arena Session Page integrating Host Lobby, Player Join,
 * and Live Leaderboard views with the 500-player `useGameRoom` hook.
 */
export function ArenaSessionPage() {
  const initial = useMemo(() => getInitialUrlParams(), []);
  const [activeMode, setActiveMode] = useState<ArenaViewMode>(initial.mode);
  const [initialPin] = useState<string>(initial.pin);

  const {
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
  } = useGameRoom({
    roomPin: initialPin.length === 6 ? initialPin : undefined,
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !room?.room_pin) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('pin') !== room.room_pin) {
      url.searchParams.set('pin', room.room_pin);
      window.history.replaceState({}, '', url.toString());
    }
  }, [room?.room_pin]);

  const joinBaseUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}`;
  }, []);

  const handleModeChange = (mode: ArenaViewMode) => {
    clearError();
    setActiveMode(mode);
  };

  const handleAwardPoints = (playerId: string, pointsDelta: number) => {
    return awardPoints(playerId, pointsDelta);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white font-bold shadow-lg shadow-indigo-500/20">
              GA
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white leading-tight">
                Game Arena Session
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                {room ? (
                  <span>
                    PIN <span className="font-mono font-semibold text-cyan-400">{room.room_pin}</span>
                    {' · '}
                    <span className="capitalize">{room.status}</span>
                  </span>
                ) : (
                  <span>No active room</span>
                )}
                <span className="inline-flex items-center gap-1">
                  {isConnected ? (
                    <>
                      <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Live</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3.5 w-3.5 text-slate-500" />
                      <span>Offline</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          <nav
            aria-label="Arena view mode"
            className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1"
          >
            <button
              type="button"
              onClick={() => handleModeChange('host')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeMode === 'host'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Host
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('player')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeMode === 'player'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Player Join
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('leaderboard')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeMode === 'leaderboard'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              Leaderboard
              {players.length > 0 && (
                <span className="ml-0.5 rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200">
                  {players.length}
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {activeMode === 'host' && (
          <HostLobbyView
            room={room}
            players={players}
            isConnected={isConnected}
            isLoading={isLoading}
            error={error}
            onCreateRoom={createRoom}
            onUpdateStatus={updateStatus}
            onRefreshPlayers={refreshPlayers}
            onClearError={clearError}
            joinBaseUrl={joinBaseUrl}
          />
        )}

        {activeMode === 'player' && (
          <div className="mx-auto max-w-lg">
            <PlayerJoinForm
              initialPin={initialPin || room?.room_pin || ''}
              room={room}
              currentPlayer={currentPlayer}
              isConnected={isConnected}
              isLoading={isLoading}
              error={error}
              onJoinRoom={joinRoom}
              onLeaveRoom={leaveRoom}
              onClearError={clearError}
            />
          </div>
        )}

        {activeMode === 'leaderboard' && (
          <LiveLeaderboard
            leaderboard={leaderboard}
            currentPlayer={currentPlayer}
            roomStatus={room?.status}
            isHost={!currentPlayer}
            onAwardPoints={room ? handleAwardPoints : undefined}
            title={room?.settings?.title || 'Live Arena Leaderboard'}
          />
        )}
      </main>
    </div>
  );
}

export default ArenaSessionPage;
