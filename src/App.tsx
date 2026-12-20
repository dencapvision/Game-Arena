/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { StandaloneDiscPage } from './components/disc/StandaloneDiscPage';
import { HostConsoleView } from './components/host/HostConsoleView';
import { HostLoginView } from './components/host/HostLoginView';
import { PlayerArenaView } from './components/player/PlayerArenaView';
import { ArenaEntryPortal } from './components/portal/ArenaEntryPortal';
import { OfflineIndicator } from './components/shared/PWAControls';
import { StageArenaView } from './components/stage/StageArenaView';
import { VoteArenaPage } from './components/vote/VoteArenaPage';
import { getSavedPlayerToken } from './hooks/useArenaSocket';
import {
  clearAuthSession,
  fetchCurrentController,
  getStoredAuthToken,
  getStoredUser,
  type ControllerUser,
} from './services/authService';
import type { TeamId } from './shared/types';

type ActiveRoute =
  | { view: 'portal'; initialPin?: string }
  | {
      view: 'player';
      roomId: string;
      nickname?: string;
      fullName?: string;
      employeeId?: string;
      teamId?: TeamId;
      avatar?: string;
      playerToken?: string;
    }
  | { view: 'stage'; roomId: string }
  | { view: 'host-login'; initialRoomId?: string }
  | { view: 'host'; roomId: string }
  | { view: 'vote' }
  | { view: 'disc-test'; brand?: 'default' | 'tjk' }
  | { view: 'disc-hr'; brand?: 'default' | 'tjk' };

function isVoteUrl(pathname: string, params: URLSearchParams): boolean {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  return normalizedPath === '/vote' || params.has('vote');
}

function getDiscRouteFromUrl(
  pathname: string,
  params: URLSearchParams
): ActiveRoute | null {
  const normalizedPath = (pathname.replace(/\/+$/, '') || '/').toLowerCase();
  if (normalizedPath === '/disc-test_tjk' || params.has('disc-test_TJK')) {
    return { view: 'disc-test', brand: 'tjk' };
  }
  if (normalizedPath === '/disc-hr_tjk' || params.has('disc-hr_TJK')) {
    return { view: 'disc-hr', brand: 'tjk' };
  }
  if (normalizedPath === '/disc-test' || normalizedPath === '/disc' || params.has('disc-test')) {
    return { view: 'disc-test', brand: 'default' };
  }
  if (normalizedPath === '/disc-hr' || params.has('disc-hr')) {
    return { view: 'disc-hr', brand: 'default' };
  }
  return null;
}

function isHostUrl(pathname: string, params: URLSearchParams): boolean {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  return normalizedPath === '/host' || normalizedPath === '/gm' || params.has('host');
}

function getInitialRouteFromUrl(): ActiveRoute {
  if (typeof window === 'undefined') return { view: 'portal' };
  const params = new URLSearchParams(window.location.search);

  if (isVoteUrl(window.location.pathname, params)) {
    return { view: 'vote' };
  }

  const discRoute = getDiscRouteFromUrl(window.location.pathname, params);
  if (discRoute) {
    return discRoute;
  }

  const stagePin = params.get('stage');
  if (stagePin && /^\d{6}$/.test(stagePin)) {
    return { view: 'stage', roomId: stagePin };
  }

  if (isHostUrl(window.location.pathname, params)) {
    const hostParam = params.get('host');
    const validRoomId = hostParam && /^\d{6}$/.test(hostParam) ? hostParam : undefined;
    const token = getStoredAuthToken();
    if (token && validRoomId) {
      return { view: 'host', roomId: validRoomId };
    }
    return { view: 'host-login', initialRoomId: validRoomId };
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
  const [currentUser, setCurrentUser] = useState<ControllerUser | null>(() => getStoredUser());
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

  // Verify stored controller token on mount when a token is present
  useEffect(() => {
    const token = getStoredAuthToken();
    if (!token) {
      setCurrentUser(null);
      return;
    }
    let cancelled = false;
    fetchCurrentController()
      .then((user) => {
        if (cancelled) return;
        if (user) {
          setCurrentUser(user);
        } else {
          clearAuthSession();
          setCurrentUser(null);
          setRoute((prev) =>
            prev.view === 'host' ? { view: 'host-login', initialRoomId: prev.roomId } : prev,
          );
        }
      })
      .catch(() => {
        if (cancelled) return;
        clearAuthSession();
        setCurrentUser(null);
        setRoute((prev) =>
          prev.view === 'host' ? { view: 'host-login', initialRoomId: prev.roomId } : prev,
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateUrl = (query: string) => {
    if (typeof window === 'undefined') return;
    const nextUrl = query ? `/?${query}` : '/';
    window.history.replaceState({}, '', nextUrl);
  };

  const goPortal = () => {
    updateUrl('');
    setRoute({ view: 'portal' });
  };

  const goStage = (roomId: string) => {
    updateUrl(`stage=${roomId}`);
    setRoute({ view: 'stage', roomId });
  };

  const goHostLogin = (initialRoomId?: string) => {
    updateUrl(initialRoomId ? `host=${initialRoomId}` : 'host=login');
    setRoute({ view: 'host-login', initialRoomId });
  };

  const goHost = (roomId: string) => {
    const token = getStoredAuthToken();
    if (!token || !currentUser) {
      goHostLogin(roomId);
      return;
    }
    updateUrl(`host=${roomId}`);
    setRoute({ view: 'host', roomId });
  };

  const handleHostAuthenticated = (user: ControllerUser, roomId: string) => {
    setCurrentUser(user);
    updateUrl(`host=${roomId}`);
    setRoute({ view: 'host', roomId });
  };

  const handleLogout = () => {
    clearAuthSession();
    setCurrentUser(null);
    goHostLogin();
  };

  const goPlayer = (args: {
    roomId: string;
    nickname?: string;
    fullName?: string;
    employeeId?: string;
    teamId?: TeamId;
    avatar?: string;
    playerToken?: string;
  }) => {
    updateUrl(`join=${args.roomId}`);
    setRoute({ view: 'player', ...args });
  };

  return (
    <>
      {route.view === 'portal' && (
        <ArenaEntryPortal
          initialRoomPin={route.initialPin}
          onJoinAsPlayer={goPlayer}
          onOpenHostLogin={() => goHostLogin()}
        />
      )}

      {route.view === 'player' && (
        <PlayerArenaView
          roomId={route.roomId}
          nickname={route.nickname}
          fullName={route.fullName}
          employeeId={route.employeeId}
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

      {route.view === 'host-login' && (
        <HostLoginView
          initialRoomId={route.initialRoomId}
          onAuthenticated={handleHostAuthenticated}
          onBackToPlayer={goPortal}
        />
      )}

      {route.view === 'host' && (
        <HostConsoleView
          roomId={route.roomId}
          currentUser={currentUser}
          onLogout={handleLogout}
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

      {route.view === 'vote' && <VoteArenaPage onBackToArena={goPortal} />}

      {route.view === 'disc-test' && (
        <StandaloneDiscPage mode="test" brand={route.brand ?? 'default'} />
      )}

      {route.view === 'disc-hr' && (
        <StandaloneDiscPage mode="hr" brand={route.brand ?? 'default'} />
      )}

      <OfflineIndicator />
    </>
  );
}
