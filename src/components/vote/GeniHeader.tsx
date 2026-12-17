import React from 'react';
import { ArrowLeft, BarChart3, Monitor, Settings2, Vote } from 'lucide-react';
import { GeniLogo } from '../shared/GeniBrand';

export type VoteModeTab = 'vote' | 'results' | 'projector' | 'host';

interface GeniHeaderProps {
  activeTab: VoteModeTab;
  onChangeTab: (tab: VoteModeTab) => void;
  totalVotes: number;
  votingOpen: boolean;
  onBackToArena?: () => void;
}

const TABS: Array<{ id: VoteModeTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'vote', label: 'ลงคะแนน', icon: Vote },
  { id: 'results', label: 'ผลโหวตสด', icon: BarChart3 },
  { id: 'projector', label: 'จอโปรเจคเตอร์', icon: Monitor },
  { id: 'host', label: 'Host Control', icon: Settings2 },
];

export const GeniHeader: React.FC<GeniHeaderProps> = ({
  activeTab,
  onChangeTab,
  totalVotes,
  votingOpen,
  onBackToArena,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[rgba(244,208,164,0.14)] bg-[#110711]/95 backdrop-blur-md">
      <div className="mx-auto max-w-5xl px-4 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <GeniLogo size="md" />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                votingOpen
                  ? 'border-[#06D6A0]/35 bg-[#06D6A0]/15 text-[#06D6A0]'
                  : 'border-[#ff7597]/35 bg-[#ff7597]/15 text-[#ff7597]'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  votingOpen ? 'bg-[#06D6A0] animate-pulse' : 'bg-[#ff7597]'
                }`}
              />
              <span>{votingOpen ? 'เปิดโหวต' : 'ปิดโหวต'}</span>
              <span className="text-[#f8eff6]/40" aria-hidden="true">·</span>
              <span className="font-mono-num text-[#f4d0a4]">
                {totalVotes.toLocaleString()} คะแนน
              </span>
            </span>

            {onBackToArena && (
              <button
                type="button"
                onClick={onBackToArena}
                className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(244,208,164,0.14)] bg-[#1d101d] px-3 py-1.5 text-xs font-semibold text-[#f8eff6]/75 hover:bg-[#281628] hover:text-[#f4d0a4] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>กลับ Game Arena</span>
              </button>
            )}
          </div>
        </div>

        {/* 4-Mode Tab Bar */}
        <nav aria-label="Vote Modes" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  active
                    ? 'bar-gold-gradient border-transparent text-[#250f22] shadow-md'
                    : 'border-[rgba(244,208,164,0.14)] bg-[#1d101d] text-[#f8eff6]/80 hover:bg-[#281628] hover:text-[#f4d0a4]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
