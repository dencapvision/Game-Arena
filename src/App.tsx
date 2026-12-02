/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { HostConsoleView } from './components/host/HostConsoleView';
import { PlayerArenaView } from './components/player/PlayerArenaView';
import { ArenaEntryPortal } from './components/portal/ArenaEntryPortal';
import { OfflineIndicator } from './components/shared/PWAControls';
import { StageArenaView } from './components/stage/StageArenaView';
import { getSavedPlayerToken } from './hooks/useArenaSocket';
import type { TeamId } from './shared/types';

type ActiveRoute =
  | { view: 'portal'; initialPin?: string }
  | {
      view: 'player';
      roomId: string;
      nickname?: string;
      teamId?: TeamId;
      avatar?: string;
      playerToken?: string;
    }
  | { view: 'stage'; roomId: string }
  | { view: 'host'; roomId: string };

function getInitialRouteFromUrl(): ActiveRoute {
  if (typeof window === 'undefined') return { view: 'portal' };
  const params = new URLSearchParams(window.location.search);
  const stagePin = params.get('stage');
  if (stagePin && /^\d{6}$/.test(stagePin)) {
    return { view: 'stage', roomId: stagePin };
  }
  const hostPin = params.get('host');
  if (hostPin && /^\d{6}$/.test(hostPin)) {
    return { view: 'host', roomId: hostPin };
  }
  const joinPin = params.get('join');
  if (joinPin && /^\d{6}$/.test(joinPin)) {
    const saved = getSavedPlayerToken(joinPin);
    if (saved) {
      return { view: 'player', roomId: joinPin, playerToken: saved };
    }
    return { view: 'portal', initialPin: joinPin };
  }
  return { view: 'portal' };
}

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>(() => getInitialRouteFromUrl());
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ga_theme');
      if (saved === 'light') return false;
    } catch {
      // default dark
    }
    return true;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('ga_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  const updateUrlQuery = (query: string) => {
    if (typeof window === 'undefined') return;
    const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    window.history.replaceState({}, '', nextUrl);
  };

  const goPortal = () => {
    updateUrlQuery('');
    setRoute({ view: 'portal' });
  };

  const goStage = (roomId: string) => {
    updateUrlQuery(`stage=${roomId}`);
    setRoute({ view: 'stage', roomId });
  };

  const goHost = (roomId: string) => {
    updateUrlQuery(`host=${roomId}`);
    setRoute({ view: 'host', roomId });
  };

  const goPlayer = (args: {
    roomId: string;
    nickname?: string;
    teamId?: TeamId;
    avatar?: string;
    playerToken?: string;
  }) => {
    updateUrlQuery(`join=${args.roomId}`);
    setRoute({ view: 'player', ...args });
  };

  return (
    <>
      {route.view === 'portal' && (
        <ArenaEntryPortal
          initialRoomPin={route.initialPin}
          onJoinAsPlayer={goPlayer}
          onOpenStage={goStage}
          onOpenHost={goHost}
        />
      )}

      {route.view === 'player' && (
        <PlayerArenaView
          roomId={route.roomId}
          nickname={route.nickname}
          teamId={route.teamId}
          avatar={route.avatar}
          playerToken={route.playerToken}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          onExit={goPortal}
        />
      )}

      {route.view === 'stage' && (
        <StageArenaView
          roomId={route.roomId}
          onExit={goPortal}
          onSwitchToHost={() => goHost(route.roomId)}
        />
      )}

      {route.view === 'host' && (
        <HostConsoleView
          roomId={route.roomId}
          onExit={goPortal}
          onSwitchToStage={() => goStage(route.roomId)}
          onSwitchToPlayer={() =>
            goPlayer({
              roomId: route.roomId,
              nickname: 'Host Preview',
              teamId: 'cyan',
              avatar: '⚡',
              playerToken: getSavedPlayerToken(route.roomId) ?? undefined,
            })
          }
        />
      )}

      <OfflineIndicator />
    </>
  );
}
