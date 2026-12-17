import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { GeniMascot } from '../shared/GeniBrand';

interface HeroBannerCardProps {
  title: string;
  isOpen: boolean;
  contestantCount: number;
  totalVotes: number;
  showQr?: boolean;
  qrUrl?: string;
  mascotUrl?: string;
}

export const HeroBannerCard: React.FC<HeroBannerCardProps> = ({
  title,
  isOpen,
  contestantCount,
  totalVotes,
  showQr = false,
  qrUrl,
  mascotUrl = '/assets/geni-mascot.png',
}) => {
  const [mascotFailed, setMascotFailed] = useState(false);
  const [generatedQr, setGeneratedQr] = useState<string>(qrUrl ?? '');

  useEffect(() => {
    if (!showQr || qrUrl) {
      if (qrUrl) setGeneratedQr(qrUrl);
      return;
    }

    let cancelled = false;
    const targetUrl =
      typeof window !== 'undefined' ? `${window.location.origin}/vote` : 'https://game-arena-gen-i.denmasterfa.com/vote';

    QRCode.toDataURL(targetUrl, {
      width: 220,
      margin: 1,
      color: {
        dark: '#250f22',
        light: '#ffffff',
      },
    })
      .then((dataUrl) => {
        if (!cancelled) setGeneratedQr(dataUrl);
      })
      .catch(() => {
        // Ignore QR generation error
      });

    return () => {
      cancelled = true;
    };
  }, [showQr, qrUrl]);

  const renderMascot = (size: number, className: string) =>
    !mascotFailed ? (
      <img
        src={mascotUrl}
        alt="Geni Mascot"
        className={className}
        onError={() => setMascotFailed(true)}
      />
    ) : (
      <GeniMascot size={size} className={className} />
    );

  return (
    <section className="hero-prism-bg relative overflow-hidden rounded-3xl p-5 border border-[rgba(244,208,164,0.18)] shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
      <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className={showQr ? 'min-w-0 flex-1' : 'min-w-0 pr-20 sm:pr-24'}>
          <div className="inline-flex items-center gap-2 rounded-full border border-[rgba(244,208,164,0.22)] bg-[#110711]/70 px-3 py-1 text-[11px] font-bold">
            <span
              className={`h-2 w-2 rounded-full ${
                isOpen ? 'bg-[#06D6A0] animate-pulse' : 'bg-[#ff7597]'
              }`}
            />
            <span className={isOpen ? 'text-[#06D6A0]' : 'text-[#ff7597]'}>
              {isOpen ? 'กำลังเปิดรับโหวต' : 'ปิดรับโหวตแล้ว'}
            </span>
          </div>

          <h1 className="mt-3 font-heading text-xl sm:text-2xl font-extrabold leading-snug text-rose-gold">
            {title}
          </h1>

          <p className="mt-1.5 text-xs sm:text-sm font-medium text-[#f8eff6]/80">
            ผู้เข้าประกวด {contestantCount} คน • {totalVotes.toLocaleString()} คะแนนเสียง
          </p>
        </div>

        {showQr && (
          <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
            <div className="rounded-2xl border border-[rgba(244,208,164,0.18)] bg-[#110711]/60 p-1.5">
              {renderMascot(64, 'h-16 w-16 object-contain')}
            </div>

            {generatedQr && (
              <div className="rounded-2xl border border-[#f4d0a4]/35 bg-white p-2 text-center shadow-md">
                <img
                  src={generatedQr}
                  alt="QR Code สแกนเพื่อโหวต"
                  className="h-20 w-20 object-contain"
                />
                <div className="mt-1 text-[10px] font-extrabold text-[#250f22]">
                  สแกนเพื่อโหวต
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {!showQr && (
        <div className="pointer-events-none absolute right-3 bottom-3 opacity-95">
          {renderMascot(72, 'h-[72px] w-[72px] object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]')}
        </div>
      )}
    </section>
  );
};
