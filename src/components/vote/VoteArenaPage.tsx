import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  DEFAULT_VOTE_TITLE,
  INITIAL_CONTESTANTS,
  type VoteState,
} from '../../data/mockContestants';
import { GeniHeader, type VoteModeTab } from './GeniHeader';
import { VoteTab } from './VoteTab';
import { LiveResultsTab } from './LiveResultsTab';
import { ProjectorStage } from './ProjectorStage';
import { HostControlTab } from './HostControlTab';
import { GeniMascot } from '../shared/GeniBrand';

const VOTED_STORAGE_KEY = 'gi_vote_cast_id';

interface VoteArenaPageProps {
  onBackToArena: () => void;
}

function readStoredVotedId(): number | null {
  try {
    const raw = localStorage.getItem(VOTED_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredVotedId(id: number | null) {
  try {
    if (id === null) {
      localStorage.removeItem(VOTED_STORAGE_KEY);
    } else {
      localStorage.setItem(VOTED_STORAGE_KEY, String(id));
    }
  } catch {
    // Ignore storage errors
  }
}

function getInitialTab(): VoteModeTab {
  if (typeof window === 'undefined') return 'vote';
  const tab = new URLSearchParams(window.location.search).get('tab');
  if (tab === 'results' || tab === 'projector' || tab === 'host') return tab;
  return 'vote';
}

export const VoteArenaPage: React.FC<VoteArenaPageProps> = ({ onBackToArena }) => {
  const [activeTab, setActiveTab] = useState<VoteModeTab>(() => getInitialTab());
  const [state, setState] = useState<VoteState>({
    title: DEFAULT_VOTE_TITLE,
    votingOpen: true,
    contestants: INITIAL_CONTESTANTS,
    totalVotes: 0,
    updatedAt: Date.now(),
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [votedId, setVotedId] = useState<number | null>(() => readStoredVotedId());
  const [submitting, setSubmitting] = useState(false);
  const [hostBusy, setHostBusy] = useState(false);

  const fetchVoteState = useCallback(async (isInitial = false) => {
    try {
      const res = await fetch('/api/vote');
      if (!res.ok) throw new Error('ไม่สามารถโหลดข้อมูลการโหวตได้');
      const data = (await res.json()) as { state?: VoteState };
      if (data.state) {
        setState(data.state);
        if (data.state.totalVotes === 0) {
          setVotedId((prev) => {
            if (prev !== null) saveStoredVotedId(null);
            return null;
          });
        }
      }
      setError(null);
    } catch (err) {
      if (isInitial) {
        setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ');
      }
    } finally {
      if (isInitial) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchVoteState(true);
    const timer = window.setInterval(() => {
      void fetchVoteState(false);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [fetchVoteState]);

  const handleCastVote = async (contestantId: number) => {
    if (votedId !== null || submitting || !state.votingOpen) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/vote/cast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contestantId }),
      });
      const data = (await res.json()) as { state?: VoteState; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถส่งคะแนนโหวตได้');
      }
      if (data.state) {
        setState(data.state);
      }
      setVotedId(contestantId);
      saveStoredVotedId(contestantId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ส่งคะแนนโหวตไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleHostAction = async (
    action: string,
    payload?: Record<string, unknown>
  ) => {
    setHostBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/vote/host', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...(payload ?? {}) }),
      });
      const data = (await res.json()) as { state?: VoteState; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถบันทึกคำสั่ง Host ได้');
      }
      if (data.state) {
        setState(data.state);
        if (action === 'reset_votes' || data.state.totalVotes === 0) {
          setVotedId(null);
          saveStoredVotedId(null);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการควบคุมโหวต');
    } finally {
      setHostBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#110711] text-[#f8eff6] flex flex-col">
      <GeniHeader
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        totalVotes={state.totalVotes}
        votingOpen={state.votingOpen}
        onBackToArena={onBackToArena}
      />

      <main
        className={`flex-1 mx-auto w-full px-4 py-6 ${
          activeTab === 'projector' ? 'max-w-[1400px]' : 'max-w-5xl'
        }`}
      >
        {error && (
          <div className="mb-4 rounded-2xl border border-[#ff7597]/40 bg-[#ff7597]/15 px-4 py-3 text-sm font-medium text-[#ff7597]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <GeniMascot size={56} />
            <div className="flex items-center gap-2 text-sm font-semibold text-[#f4d0a4]">
              <Loader2 className="h-4 w-4 animate-spin" />
              กำลังโหลดระบบโหวตสด...
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'vote' && (
              <VoteTab
                state={state}
                votedId={votedId}
                onCastVote={handleCastVote}
                submitting={submitting}
              />
            )}
            {activeTab === 'results' && <LiveResultsTab state={state} />}
            {activeTab === 'projector' && <ProjectorStage state={state} />}
            {activeTab === 'host' && (
              <HostControlTab
                state={state}
                onHostAction={handleHostAction}
                busy={hostBusy}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default VoteArenaPage;
