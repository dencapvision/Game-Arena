import React, { useState } from 'react';

export function GeniMascot({
  size = 56,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src="/assets/geni-mascot.png"
        alt="Geni Mascot"
        width={size}
        height={size}
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className={`object-contain rounded-2xl ${className}`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="geniGlow" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#f4d0a4" stopOpacity="0.45" />
          <stop offset="65%" stopColor="#5c244c" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#110711" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="geniBody" x1="12" y1="10" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5c244c" />
          <stop offset="55%" stopColor="#250f22" />
          <stop offset="100%" stopColor="#1d101d" />
        </linearGradient>
        <linearGradient id="geniGold" x1="16" y1="8" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff1dc" />
          <stop offset="50%" stopColor="#f4d0a4" />
          <stop offset="100%" stopColor="#d49b6a" />
        </linearGradient>
      </defs>

      <circle cx="32" cy="32" r="30" fill="url(#geniGlow)" />
      {/* Sparkle crown */}
      <path
        d="M32 7L34.2 12.2L39.5 14.2L34.2 16.2L32 21.4L29.8 16.2L24.5 14.2L29.8 12.2L32 7Z"
        fill="url(#geniGold)"
      />
      {/* Head / Body */}
      <rect
        x="15"
        y="20"
        width="34"
        height="30"
        rx="14"
        fill="url(#geniBody)"
        stroke="url(#geniGold)"
        strokeWidth="2"
      />
      {/* Side ear gems */}
      <circle cx="13" cy="34" r="3.2" fill="#ff7597" stroke="#f4d0a4" strokeWidth="1.2" />
      <circle cx="51" cy="34" r="3.2" fill="#ff7597" stroke="#f4d0a4" strokeWidth="1.2" />
      {/* Visor */}
      <rect x="20" y="27" width="24" height="12" rx="6" fill="#110711" stroke="rgba(244,208,164,0.35)" />
      {/* Eyes */}
      <circle cx="27" cy="33" r="2.3" fill="#f4d0a4" />
      <circle cx="37" cy="33" r="2.3" fill="#f4d0a4" />
      {/* Smile */}
      <path
        d="M28 43C29.5 44.8 34.5 44.8 36 43"
        stroke="#ff7597"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Small floating sparkle */}
      <circle cx="49" cy="18" r="1.8" fill="#f4d0a4" />
      <circle cx="16" cy="19" r="1.4" fill="#ff7597" />
    </svg>
  );
}

export function GeniLogo({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md';
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const isSm = size === 'sm';

  if (!imgFailed) {
    return (
      <div className={`inline-flex items-center gap-2 ${className}`}>
        <img
          src="/assets/gi-intention-logo.png"
          alt="Gen-i Intention"
          onError={() => setImgFailed(true)}
          className={`w-auto object-contain drop-shadow-[0_0_12px_rgba(244,208,164,0.28)] ${
            isSm ? 'h-8' : 'h-10'
          }`}
        />
        <span className="rounded-full border border-[#f4d0a4]/25 bg-[#5c244c]/60 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#f4d0a4]">
          GAME ARENA
        </span>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <div
        className={`flex items-center justify-center rounded-xl border border-[#f4d0a4]/30 bg-gradient-to-br from-[#5c244c] to-[#250f22] shadow-sm ${
          isSm ? 'h-8 w-8' : 'h-10 w-10'
        }`}
      >
        <GeniMascot size={isSm ? 24 : 30} />
      </div>
      <div className="leading-tight">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-heading font-extrabold tracking-tight text-rose-gold ${
              isSm ? 'text-sm' : 'text-base'
            }`}
          >
            Gen-i Intention
          </span>
          <span className="rounded-full border border-[#f4d0a4]/25 bg-[#5c244c]/60 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#f4d0a4]">
            GAME ARENA
          </span>
        </div>
      </div>
    </div>
  );
}

export interface HeroBannerCardProps {
  badge?: string;
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

export function HeroBannerCard({
  badge,
  title,
  subtitle,
  rightSlot,
  children,
  className = '',
}: HeroBannerCardProps) {
  return (
    <section className={`hero-prism-bg relative overflow-hidden rounded-3xl p-5 sm:p-6 ${className}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="shrink-0 rounded-2xl border border-[#f4d0a4]/20 bg-[#110711]/55 p-1.5">
            <GeniMascot size={52} />
          </div>
          <div className="min-w-0">
            {badge && (
              <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#f4d0a4]/30 bg-[#5c244c]/70 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#f4d0a4]">
                {badge}
              </span>
            )}
            <h1 className="font-heading text-xl font-extrabold leading-snug text-rose-gold sm:text-2xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-xs leading-relaxed text-[#f8eff6]/80 sm:text-sm">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
