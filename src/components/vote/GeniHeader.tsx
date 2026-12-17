import React, { useState } from 'react';
import { ArrowLeft, BarChart3, Monitor, Settings2, Vote } from 'lucide-react';
import { GeniLogo } from '../shared/GeniBrand';

export type VoteModeTab = 'vote' | 'results' | 'projector' | 'host';
export type ArenaTab = VoteModeTab;

interface GeniHeaderProps {
  activeTab: VoteModeTab;
  onChangeTab: (tab: VoteModeTab) => void;
  totalVotes: number;
  votingOpen: boolean;
  onBackToArena?: () => void;
  logoUrl?: string;
}

const TABS: Array<{
  id: VoteModeTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'vote', label: 'ลงคะแนน', icon: Vote },
  { id: 'results', label: 'ผลโหวตสด', icon: BarChart3 },
  { id: 'projector', label: 'ฉายโปรเจคเตอร์', icon: Monitor },
  { id: 'host', label: 'ผู้จัดงาน', icon: Settings2 },
];

export const GeniHeader: React.FC<GeniHeaderProps> = ({
  activeTab,
  onChangeTab,
  totalVotes,
  votingOpen,
  onBackToArena,
  logoUrl = '/assets/gi-intention-logo.png',
}) => {
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-[#110711]/95 backdrop-blur-md border-b border-[var(--border-subtle)] pt-3">
      <div className="mx-auto max-w-5xl px-4">
        {/* Top Row: Discreet Back Link (left), Centered Logo, Discreet Status Pill (right) */}
        <div className="relative flex items-center justify-between min-h-[48px] pb-2">
          <div className="z-10 flex items-center">
            {onBackToArena && (
              <button
                type="button"
                onClick={onBackToArena}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[#1d101d]/80 px-2.5 py-1 text-[11px] font-semibold text-[#f8eff6]/70 hover:bg-[#281628] hover:text-[#f4d0a4] transition-colors cursor-pointer"
                aria-label="กลับ Game Arena"
              >
                <ArrowLeft className="h-3 w-3" />
                <span className="hidden sm:inline">Game Arena</span>
              </button>
            )}
          </div>

          <div className="absolute inset-x-0 flex justify-center pointer-events-none">
            <div className="pointer-events-auto flex items-center justify-center">
              {!logoFailed ? (
                <img
                  src={logoUrl}
                  alt="Gen-i Intention"
                  className="h-12 object-contain drop-shadow-[0_0_12px_rgba(244,208,164,0.25)]"
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                <GeniLogo size="md" />
              )}
            </div>
          </div>

          <div className="z-10 flex items-center">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                votingOpen
                  ? 'border-[#06D6A0]/35 bg-[#06D6A0]/15 text-[#06D6A0]'
                  : 'border-[#ff7597]/35 bg-[#ff7597]/15 text-[#ff7597]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  votingOpen ? 'bg-[#06D6A0] animate-pulse' : 'bg-[#ff7597]'
                }`}
              />
              <span>{votingOpen ? 'เปิดโหวต' : 'ปิดโหวต'}</span>
              <span className="text-[#f8eff6]/40 hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-num text-[#f4d0a4] hidden sm:inline">
                {totalVotes.toLocaleString()}
              </span>
            </span>
          </div>
        </div>

        {/* Sleek Centered Navigation Tabs with Rose-Gold Underline */}
        <nav
          aria-label="Vote Modes"
          className="max-w-md mx-auto flex items-center justify-around px-2"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`relative flex flex-col items-center gap-1 px-2 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'text-[#f4d0a4]'
                    : 'text-[#f8eff6]/60 hover:text-[#f8eff6]/90'
                }`}
              >
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </div>
                <span
                  className={`w-full h-[2.5px] rounded-full transition-opacity ${
                    active
                      ? 'bg-gradient-to-r from-[#f4d0a4] to-[#d49b6a] opacity-100'
                      : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
