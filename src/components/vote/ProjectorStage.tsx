import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Crown, Maximize2, Minimize2, QrCode, Radio, Trophy, Users } from 'lucide-react';
import type { VoteState } from '../../data/mockContestants';
import { GeniMascot } from '../shared/GeniBrand';

interface ProjectorStageProps {
  state: VoteState;
}

export const ProjectorStage: React.FC<ProjectorStageProps> = ({ state }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const voteUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/vote';
    return `${window.location.origin}/vote`;
  }, []);

  useEffect(() => {
    QRCode.toDataURL(voteUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#110711', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [voteUrl]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        const target = containerRef.current ?? document.documentElement;
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors
    }
  };

  const sorted = useMemo(
    () => [...state.contestants].sort((a, b) => b.votes - a.votes || a.id - b.id),
    [state.contestants]
  );
  const maxVotes = Math.max(1, ...sorted.map((c) => c.votes));
  const totalVotes = Math.max(0, state.totalVotes);
  const leader = sorted[0];

  return (
    <div
      ref={containerRef}
      className={`rounded-3xl bg-[#110711] text-[#f8eff6] border border-[rgba(244,208,164,0.14)] p-5 sm:p-8 space-y-6 ${
        isFullscreen ? 'min-h-screen flex flex-col justify-center rounded-none border-0' : ''
      }`}
    >
      {/* Hero Banner Header */}
      <div className="hero-prism-bg rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="shrink-0 rounded-2xl border border-[#f4d0a4]/25 bg-[#110711]/60 p-1.5">
            <GeniMascot size={56} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f4d0a4]/30 bg-[#5c244c]/70 px-3 py-0.5 text-[11px] font-bold tracking-wider text-[#f4d0a4]">
                <Radio className="h-3 w-3 text-[#ff7597] animate-pulse" />
                PROJECTOR LIVE STAGE · 16:9
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  state.votingOpen
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                    : 'bg-[#ff7597]/20 text-[#ff7597] border border-[#ff7597]/35'
                }`}
              >
                {state.votingOpen ? 'กำลังเปิดโหวต' : 'ปิดรับโหวตแล้ว'}
              </span>
            </div>
            <h1 className="font-heading text-2xl sm:text-4xl font-extrabold text-rose-gold truncate">
              {state.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="rounded-2xl border border-[rgba(244,208,164,0.2)] bg-[#110711]/75 px-4 py-2.5 text-right">
            <div className="flex items-center justify-end gap-1.5 text-[11px] font-semibold text-[#f4d0a4]/75">
              <Users className="h-3.5 w-3.5" />
              ผลโหวตรวม
            </div>
            <div className="font-mono-num text-2xl sm:text-3xl font-extrabold text-[#f4d0a4]">
              {totalVotes.toLocaleString()}
            </div>
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-2 rounded-2xl border border-[rgba(244,208,164,0.25)] bg-[#1d101d] px-4 py-3 text-xs sm:text-sm font-bold text-[#f4d0a4] hover:bg-[#281628] transition-colors cursor-pointer"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-4 w-4" />
                ออกเต็มจอ
              </>
            ) : (
              <>
                <Maximize2 className="h-4 w-4" />
                เต็มจอ 16:9
              </>
            )}
          </button>
        </div>
      </div>

      {/* 16:9 Main Stage Grid: Left QR + Leader Spotlight | Right Live Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 4 cols: QR Scan Card + Leader Spotlight */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          <div className="hero-prism-bg rounded-3xl p-6 flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f4d0a4]/30 bg-[#5c244c]/70 px-3 py-1 text-xs font-bold text-[#f4d0a4]">
              <QrCode className="h-3.5 w-3.5" />
              สแกนเพื่อโหวตสด
            </div>
            {qrDataUrl && (
              <div className="mt-4 rounded-2xl bg-white p-3.5 shadow-xl ring-2 ring-[#f4d0a4]/40">
                <img
                  src={qrDataUrl}
                  alt="QR Code สำหรับเข้าโหวต"
                  className="h-48 w-48 sm:h-52 sm:w-52 object-contain"
                />
              </div>
            )}
            <p className="mt-4 text-xs font-mono-num text-[#f4d0a4]/85 break-all">{voteUrl}</p>
          </div>

          {leader && (
            <div className="rounded-3xl border border-[#f4d0a4]/35 bg-[#1d101d] p-5 flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bar-gold-gradient text-[#110711] shadow-lg">
                <Crown className="h-7 w-7" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#f4d0a4]">
                  อันดับ 1 ล่าสุด
                </div>
                <div className="font-display text-lg font-extrabold text-white truncate">
                  #{leader.code} {leader.name}
                </div>
                <div className="font-mono-num text-sm font-bold text-[#ff7597]">
                  {leader.votes.toLocaleString()} คะแนน
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right 8 cols: Live Animated Ranking Bars */}
        <div className="lg:col-span-8 rounded-3xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-heading text-xl sm:text-2xl font-extrabold flex items-center gap-2 text-rose-gold">
              <Trophy className="h-5 w-5 text-[#f4d0a4]" />
              อันดับคะแนนโหวตสด (Live Ranking)
            </h2>
            <span className="text-xs font-mono-num text-[#f8eff6]/65">
              {sorted.length} ผู้เข้าประกวด
            </span>
          </div>

          <div className="space-y-3">
            {sorted.map((c, idx) => {
              const rank = idx + 1;
              const isTop3 = rank <= 3;
              const widthPct = c.votes > 0 ? Math.max(8, Math.round((c.votes / maxVotes) * 100)) : 4;
              const sharePct =
                totalVotes > 0 ? Math.round((c.votes / totalVotes) * 100) : 0;

              return (
                <div key={c.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono-num text-xs font-extrabold ${
                          isTop3
                            ? 'bar-gold-gradient text-[#110711]'
                            : 'bg-[#110711] text-[#f8eff6]/70 border border-[rgba(244,208,164,0.14)]'
                        }`}
                      >
                        {rank}
                      </span>
                      <span className="rounded-md bg-[#5c244c]/60 px-2 py-0.5 font-mono-num text-xs font-bold text-[#f4d0a4] shrink-0">
                        {c.code}
                      </span>
                      <span className="font-display text-sm sm:text-base font-bold text-[#f8eff6] truncate">
                        {c.name}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2 shrink-0 font-mono-num">
                      <span className="text-xs text-[#f8eff6]/60">{sharePct}%</span>
                      <span className="text-base sm:text-lg font-extrabold text-[#f4d0a4]">
                        {c.votes.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-[#110711]">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        isTop3 ? 'bar-gold-gradient' : 'bar-pink-gradient'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectorStage;
