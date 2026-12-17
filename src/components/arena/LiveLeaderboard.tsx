import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crown,
  Medal,
  Minus,
  Plus,
  Search,
  Trophy,
} from 'lucide-react';
import type {
  LeaderboardEntry,
  RoomPlayer,
  RoomStatus,
} from '../../types/gameArena';
import type { StageCutoff } from '../../shared/types';

export interface LiveLeaderboardProps {
  leaderboard: LeaderboardEntry[];
  currentPlayer?: RoomPlayer | null;
  roomStatus?: RoomStatus;
  isHost?: boolean;
  onAwardPoints?: (playerId: string, pointsDelta: number) => Promise<RoomPlayer> | void;
  defaultLimit?: 10 | 25 | 50;
  title?: string;
  stageCutoff?: StageCutoff;
  stageContenderIds?: string[];
  savedByAudiencePlayerIds?: string[];
}

const TEAM_BADGE_MAP: Record<string, { bg: string; dot: string }> = {
  red: { bg: 'bg-rose-500/15 text-rose-200 border-rose-500/35', dot: 'bg-rose-500' },
  blue: { bg: 'bg-sky-500/15 text-sky-200 border-sky-500/35', dot: 'bg-sky-500' },
  emerald: {
    bg: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/35',
    dot: 'bg-emerald-500',
  },
  amber: { bg: 'bg-amber-500/15 text-amber-200 border-amber-500/35', dot: 'bg-amber-500' },
  violet: {
    bg: 'bg-violet-500/15 text-violet-200 border-violet-500/35',
    dot: 'bg-violet-500',
  },
  cyan: { bg: 'bg-cyan-500/15 text-cyan-200 border-cyan-500/35', dot: 'bg-cyan-400' },
};

function getTeamBadge(teamColor: string) {
  return (
    TEAM_BADGE_MAP[teamColor.toLowerCase()] ?? {
      bg: 'bg-slate-700/40 text-slate-200 border-slate-600/50',
      dot: 'bg-slate-400',
    }
  );
}

const PODIUM_STYLES: Record<
  number,
  { border: string; glow: string; badge: string; label: string; heightClass: string }
> = {
  1: {
    border: 'border-[#f4d0a4]/60 bg-gradient-to-b from-[#5c244c]/50 to-[#110711]',
    glow: 'shadow-lg shadow-[#f4d0a4]/15',
    badge: 'bar-gold-gradient text-[#110711]',
    label: '1st',
    heightClass: 'sm:order-2 sm:-translate-y-2',
  },
  2: {
    border: 'border-[rgba(244,208,164,0.3)] bg-gradient-to-b from-[#5c244c]/30 to-[#110711]',
    glow: 'shadow-md shadow-[#5c244c]/20',
    badge: 'bar-gold-gradient text-[#110711]',
    label: '2nd',
    heightClass: 'sm:order-1',
  },
  3: {
    border: 'border-[rgba(244,208,164,0.22)] bg-gradient-to-b from-[#250f22] to-[#110711]',
    glow: 'shadow-md shadow-[#5c244c]/15',
    badge: 'bar-gold-gradient text-[#110711]',
    label: '3rd',
    heightClass: 'sm:order-3',
  },
};

function RankDeltaBadge({ delta, previousRank }: { delta: number; previousRank: number | null }) {
  if (previousRank === null || delta === 0) {
    return (
      <span className="inline-flex items-center text-xs text-slate-500" title="No rank change">
        <Minus className="h-3 w-3" />
      </span>
    );
  }
  if (delta > 0) {
    return (
      <span
        className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-emerald-300"
        title={`Up ${delta}`}
      >
        <ArrowUp className="h-3 w-3" />
        {delta}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded-full bg-rose-500/15 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-rose-300"
      title={`Down ${Math.abs(delta)}`}
    >
      <ArrowDown className="h-3 w-3" />
      {Math.abs(delta)}
    </span>
  );
}

export const LiveLeaderboard: React.FC<LiveLeaderboardProps> = ({
  leaderboard,
  currentPlayer = null,
  roomStatus,
  isHost = false,
  onAwardPoints,
  defaultLimit = 10,
  title = 'Solo Live Leaderboard',
  stageCutoff = 'ALL',
  stageContenderIds,
  savedByAudiencePlayerIds,
}) => {
  const [limit, setLimit] = useState<10 | 25 | 50>(defaultLimit);
  const [searchQuery, setSearchQuery] = useState('');

  const stageLabel =
    stageCutoff === 'TOP_10'
      ? 'Top 10'
      : stageCutoff === 'TOP_5'
      ? 'Top 5'
      : stageCutoff === 'TOP_3'
      ? 'Top 3'
      : null;

  const topThree = useMemo(() => leaderboard.slice(0, 3), [leaderboard]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return leaderboard.slice(0, limit);
    }
    return leaderboard
      .filter((entry) => entry.nickname.toLowerCase().includes(q))
      .slice(0, limit);
  }, [leaderboard, limit, searchQuery]);

  const currentPlayerEntry = useMemo(() => {
    if (!currentPlayer) return null;
    return leaderboard.find((entry) => entry.playerId === currentPlayer.id) ?? null;
  }, [leaderboard, currentPlayer]);

  const isCurrentPlayerVisible = useMemo(() => {
    if (!currentPlayerEntry) return false;
    return filteredEntries.some((e) => e.playerId === currentPlayerEntry.playerId);
  }, [filteredEntries, currentPlayerEntry]);

  const topScore = useMemo(
    () => Math.max(100, ...leaderboard.map((e) => e.score)),
    [leaderboard]
  );

  return (
    <section className="space-y-5 text-[#f8eff6]">
      {/* Header + Controls */}
      <div className="rounded-3xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5c244c]/60 border border-[#f4d0a4]/30 text-[#f4d0a4]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-rose-gold">
                {title}
              </h2>
              <p className="text-xs text-[#f8eff6]/65">
                {leaderboard.length} ranked {leaderboard.length === 1 ? 'player' : 'players'}
                {roomStatus ? ` · ${roomStatus.toUpperCase()}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Top N Toggle */}
            <div className="inline-flex rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#110711] p-1">
              {([10, 25, 50] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setLimit(n)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    limit === n
                      ? 'bar-gold-gradient text-[#110711] font-extrabold'
                      : 'text-[#f8eff6]/65 hover:text-white'
                  }`}
                >
                  Top {n}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative flex-1 sm:w-52">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#f4d0a4]/65" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find player..."
                className="w-full min-h-9 rounded-xl border border-[rgba(244,208,164,0.14)] bg-[#110711] pl-9 pr-3 text-sm text-[#f8eff6] placeholder:text-[#f8eff6]/40 focus:border-[#f4d0a4] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Top 3 Podium */}
        {topThree.length > 0 && !searchQuery.trim() && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
            {topThree.map((entry, idx) => {
              const place = idx + 1;
              const podium = PODIUM_STYLES[place] ?? PODIUM_STYLES[3];
              const isMe = currentPlayer?.id === entry.playerId;
              const isSaved = savedByAudiencePlayerIds?.includes(entry.playerId);
              const isOnStage =
                stageLabel && stageContenderIds?.includes(entry.playerId);

              return (
                <div
                  key={entry.playerId}
                  className={`relative rounded-2xl border p-4 text-center transition-all duration-300 ${podium.border} ${podium.glow} ${podium.heightClass} ${
                    isMe ? 'ring-2 ring-cyan-400' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-num text-xs font-extrabold ${podium.badge}`}
                    >
                      {place === 1 ? (
                        <Crown className="h-3.5 w-3.5" />
                      ) : (
                        <Medal className="h-3.5 w-3.5" />
                      )}
                      {podium.label}
                    </span>
                    <RankDeltaBadge delta={entry.delta} previousRank={entry.previousRank} />
                  </div>

                  <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#110711] text-3xl border border-[rgba(244,208,164,0.18)]">
                    {entry.avatar}
                  </div>

                  <p className="font-display text-base font-bold text-white truncate">
                    {entry.nickname}
                  </p>

                  {(isOnStage || isSaved) && (
                    <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                      {isOnStage && (
                        <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                          {stageLabel}
                        </span>
                      )}
                      {isSaved && (
                        <span className="rounded-full border border-amber-400/50 bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          Golden Save
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-2.5 font-mono-num text-2xl font-extrabold text-white">
                    {entry.score.toLocaleString()}
                    <span className="ml-1 text-xs font-normal text-slate-400">pts</span>
                  </div>

                  {isHost && onAwardPoints && (
                    <div className="mt-3 flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void onAwardPoints(entry.playerId, 100)}
                        className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono-num text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                      >
                        +100
                      </button>
                      <button
                        type="button"
                        onClick={() => void onAwardPoints(entry.playerId, -50)}
                        className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 font-mono-num text-xs font-bold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                      >
                        -50
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Ranked Rows */}
        <div className="mt-6 space-y-2">
          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[rgba(244,208,164,0.2)] bg-[#110711]/40 py-10 text-center text-sm text-[#f8eff6]/60">
              {leaderboard.length === 0
                ? 'No players on the leaderboard yet.'
                : 'No players match your search.'}
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const isMe = currentPlayer?.id === entry.playerId;
              const isSaved = savedByAudiencePlayerIds?.includes(entry.playerId);
              const isOnStage =
                stageLabel && stageContenderIds?.includes(entry.playerId);
              const isTop3 = entry.rank <= 3;
              const barPct = Math.max(6, Math.round((entry.score / topScore) * 100));

              return (
                <div
                  key={entry.playerId}
                  className={`rounded-2xl border px-3.5 py-2.5 transition-all duration-200 space-y-2 ${
                    isMe
                      ? 'border-[#f4d0a4]/70 bg-[#5c244c]/35'
                      : 'border-[rgba(244,208,164,0.14)] bg-[#110711]/80 hover:border-[#f4d0a4]/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`flex w-10 shrink-0 items-center justify-center font-mono-num text-sm font-bold ${isTop3 ? 'text-[#f4d0a4]' : 'text-[#f8eff6]/70'}`}>
                      #{entry.rank}
                    </div>

                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1d101d] border border-[rgba(244,208,164,0.14)] text-xl">
                      {entry.avatar}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold text-white">
                          {entry.nickname}
                        </span>
                        {isMe && (
                          <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                            You
                          </span>
                        )}
                        {isSaved && (
                          <span className="rounded-full bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            Golden Save
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        {isOnStage && (
                          <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                            {stageLabel}
                          </span>
                        )}
                        <RankDeltaBadge
                          delta={entry.delta}
                          previousRank={entry.previousRank}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {isHost && onAwardPoints && (
                      <div className="hidden sm:flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void onAwardPoints(entry.playerId, 100)}
                          title="Award +100 points"
                          className="inline-flex h-8 items-center gap-0.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 font-mono-num text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          100
                        </button>
                        <button
                          type="button"
                          onClick={() => void onAwardPoints(entry.playerId, 50)}
                          title="Award +50 points"
                          className="inline-flex h-8 items-center rounded-lg border border-slate-700 bg-slate-800 px-2 font-mono-num text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                        >
                          +50
                        </button>
                      </div>
                    )}

                    <div className="text-right font-mono-num text-lg font-extrabold text-white min-w-[64px]">
                      {entry.score.toLocaleString()}
                    </div>
                  </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isTop3 ? 'bar-gold-gradient' : 'bar-pink-gradient'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pinned Current Player Card when outside Top N / filtered list */}
        {currentPlayerEntry && !isCurrentPlayerVisible && (
          <div className="mt-4 sticky bottom-3 rounded-2xl border border-[#f4d0a4]/60 bg-[#1d101d]/95 p-3.5 shadow-xl backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="rounded-xl bar-gold-gradient px-2.5 py-1 font-mono-num text-sm font-extrabold text-[#110711]">
                  #{currentPlayerEntry.rank}
                </span>
                <span className="text-2xl">{currentPlayerEntry.avatar}</span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">
                    {currentPlayerEntry.nickname}{' '}
                    <span className="text-xs font-normal text-[#f4d0a4]">(Your Rank)</span>
                  </p>
                  <RankDeltaBadge
                    delta={currentPlayerEntry.delta}
                    previousRank={currentPlayerEntry.previousRank}
                  />
                </div>
              </div>
              <div className="font-mono-num text-xl font-extrabold text-[#f4d0a4]">
                {currentPlayerEntry.score.toLocaleString()} pts
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default LiveLeaderboard;
