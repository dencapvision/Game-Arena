import React from 'react';
import { Volume2 } from 'lucide-react';
import { playMelodyNotes } from '../../lib/soundFx';
import type { ArenaQuestion, QuestionSubState } from '../../shared/types';

interface ChallengeVisualProps {
  question: ArenaQuestion;
  subState: QuestionSubState;
  compact?: boolean;
}

export const ChallengeVisuals: React.FC<ChallengeVisualProps> = ({
  question,
  subState,
  compact = false,
}) => {
  // Memory Challenge: show image/grid ONLY during MEMORY_PREVIEW or REVEAL; hide during ACTIVE!
  if (question.challengeKind === 'memory') {
    const showItems = subState === 'MEMORY_PREVIEW' || subState === 'REVEAL';
    if (question.imageUrl) {
      return (
        <div className="mx-auto w-full max-w-[460px]">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>{showItems ? 'จำภาพนี้ให้แม่น!' : 'ภาพถูกซ่อนแล้ว — ตอบจากความจำ!'}</span>
            <span className="font-mono-num">{showItems ? 'MEMORIZE' : 'HIDDEN'}</span>
          </div>
          {showItems ? (
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#121A2B] p-2.5 text-center">
              <img
                src={question.imageUrl}
                alt={question.prompt}
                className={`mx-auto w-full rounded-xl object-contain ${
                  compact ? 'max-h-[190px]' : 'max-h-[300px]'
                }`}
              />
            </div>
          ) : (
            <div
              className={`flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#0F172A] text-center ${
                compact ? 'py-6' : 'py-12'
              }`}
            >
              <span className="font-display text-3xl font-extrabold text-slate-500">?</span>
              <span className="mt-1 text-xs text-slate-400">ภาพถูกซ่อนแล้ว เลือกคำตอบด้านล่าง</span>
            </div>
          )}
        </div>
      );
    }

    if (question.memoryGrid) {
      const isTwelve = question.memoryGrid.length > 9;
      return (
        <div className="w-full">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>{showItems ? 'จำภาพในตารางให้แม่น!' : 'ภาพถูกซ่อนแล้ว — ตอบจากความจำ!'}</span>
            <span className="font-mono-num">{showItems ? 'MEMORIZE' : 'HIDDEN'}</span>
          </div>
          <div
            className={`grid gap-2 mx-auto ${
              isTwelve
                ? compact
                  ? 'grid-cols-4 max-w-[280px]'
                  : 'grid-cols-4 max-w-[460px]'
                : compact
                ? 'grid-cols-3 max-w-[240px]'
                : 'grid-cols-3 max-w-[380px]'
            }`}
          >
            {question.memoryGrid.map((cell, idx) => (
              <div
                key={idx}
                className={`aspect-square rounded-2xl border flex flex-col items-center justify-center p-1 transition-all duration-300 ${
                  showItems
                    ? 'bg-[#121A2B] border-white/15'
                    : 'bg-[#0F172A] border-white/10'
                }`}
                style={
                  showItems
                    ? { boxShadow: `inset 0 0 24px ${cell.color}22`, borderColor: `${cell.color}55` }
                    : undefined
                }
              >
                {showItems ? (
                  <>
                    <span className={compact ? (isTwelve ? 'text-xl' : 'text-2xl') : isTwelve ? 'text-3xl' : 'text-4xl'}>
                      {cell.symbol}
                    </span>
                    {!compact && (
                      <span className="mt-1 text-[10px] font-medium text-slate-300 truncate max-w-full">
                        {cell.label}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="font-display text-xl font-bold text-slate-600">?</span>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }
  }

  // Video Challenge (e.g. Guess the Song ch-4)
  if (question.videoUrl) {
    return (
      <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3 text-center">
        <video
          src={question.videoUrl}
          controls
          playsInline
          autoPlay
          className={`mx-auto w-full rounded-xl bg-black object-contain ${
            compact ? 'max-h-[180px]' : 'max-h-[280px]'
          }`}
        />
      </div>
    );
  }

  // Reveal image shown when the host reveals the answer (e.g. full motorcycle or mascot)
  if (subState === 'REVEAL' && question.revealImageUrl) {
    return (
      <div className="mx-auto w-full max-w-[540px] overflow-hidden rounded-2xl border border-[#06D6A0]/40 bg-[#121A2B] p-3 text-center shadow-lg">
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#06D6A0]/15 px-3 py-0.5 text-xs font-bold text-[#06D6A0]">
          ภาพเฉลยคำตอบ
        </div>
        <img
          src={question.revealImageUrl}
          alt={`${question.prompt} - เฉลย`}
          className={`mx-auto w-full rounded-xl object-contain ${
            compact ? 'max-h-[190px]' : 'max-h-[320px]'
          }`}
        />
      </div>
    );
  }

  // Custom uploaded/bundled image for non-memory questions
  if (question.imageUrl) {
    return (
      <div className="mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3 text-center">
        <img
          src={question.imageUrl}
          alt={question.prompt}
          className={`mx-auto w-full rounded-xl object-contain ${
            compact ? 'max-h-[170px]' : 'max-h-[280px]'
          }`}
        />
      </div>
    );
  }

  // Skip generic placeholder SVG when options themselves carry real images (e.g. cc-10 logos)
  if (question.options?.some((o) => Boolean(o.imageUrl))) {
    return null;
  }

  if (question.challengeKind === 'audio' && question.audioNotes) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#121A2B] p-5 text-center">
        <div className="mb-3 flex items-end gap-1.5 h-10">
          {[35, 65, 95, 55, 85, 100, 60, 80, 45].map((h, i) => (
            <div
              key={i}
              className="w-2 rounded-full bg-[#00E5FF]"
              style={{ height: `${h}%`, opacity: 0.4 + (i % 3) * 0.2 }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => playMelodyNotes(question.audioNotes!)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#00E5FF] px-5 py-2.5 text-sm font-bold text-[#090D16] transition-transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Volume2 className="h-4 w-4" />
          เล่นทำนองเพลงอีกครั้ง
        </button>
      </div>
    );
  }

  if (question.visualSceneId === 'company_logo') {
    return (
      <div className="mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3">
        <svg viewBox="0 0 440 200" className="w-full h-auto" role="img" aria-label="โลโก้องค์กร">
          <rect width="440" height="200" rx="12" fill="#0F172A" />
          <circle cx="220" cy="86" r="54" fill="#00E5FF" fillOpacity="0.12" stroke="#00E5FF" strokeWidth="2.5" />
          <polygon points="220,42 260,65 260,107 220,130 180,107 180,65" fill="#1E293B" stroke="#FFB703" strokeWidth="3" />
          <path d="M202 88 L216 102 L242 72" fill="none" stroke="#06D6A0" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <text x="220" y="166" textAnchor="middle" fill="#F8FAFC" fontSize="16" fontWeight="800" letterSpacing="2">
            COMPANY LOGO
          </text>
          <text x="220" y="185" textAnchor="middle" fill="#94A3B8" fontSize="11">
            (โฮสต์สามารถใส่ URL โลโก้จริงได้ใน Question Bank)
          </text>
        </svg>
      </div>
    );
  }

  if (question.visualSceneId === 'fruit_pineapple') {
    return (
      <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3">
        <svg viewBox="0 0 360 220" className="w-full h-auto" role="img" aria-label="ภาพผลไม้ปริศนา">
          <rect width="360" height="220" rx="12" fill="#0F172A" />
          {/* Crown leaves */}
          <path d="M180 26 L166 76 L194 76 Z" fill="#06D6A0" />
          <path d="M150 38 L168 78 L184 72 Z" fill="#10B981" />
          <path d="M210 38 L192 78 L176 72 Z" fill="#10B981" />
          <path d="M134 58 L162 82 L174 74 Z" fill="#059669" />
          <path d="M226 58 L198 82 L186 74 Z" fill="#059669" />
          {/* Pineapple body */}
          <ellipse cx="180" cy="136" rx="48" ry="62" fill="#FFB703" stroke="#D97706" strokeWidth="3" />
          {/* Crosshatch */}
          <g stroke="#B45309" strokeWidth="2" opacity="0.65">
            <line x1="145" y1="98" x2="215" y2="168" />
            <line x1="136" y1="122" x2="198" y2="184" />
            <line x1="162" y1="82" x2="224" y2="144" />
            <line x1="215" y1="98" x2="145" y2="168" />
            <line x1="224" y1="122" x2="162" y2="184" />
            <line x1="198" y1="82" x2="136" y2="144" />
          </g>
        </svg>
      </div>
    );
  }

  if (question.visualSceneId === 'wrench_tool') {
    return (
      <div className="mx-auto w-full max-w-[440px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3">
        <svg viewBox="0 0 400 180" className="w-full h-auto" role="img" aria-label="ภาพอุปกรณ์ช่าง">
          <rect width="400" height="180" rx="12" fill="#0F172A" />
          {/* Open-end wrench */}
          <g transform="translate(200, 90) rotate(-18)">
            <rect x="-105" y="-12" width="210" height="24" rx="8" fill="#94A3B8" stroke="#E2E8F0" strokeWidth="2" />
            <rect x="-70" y="-4" width="140" height="8" rx="4" fill="#64748B" />
            {/* Left open jaw */}
            <path d="M-95 -28 A30 30 0 1 0 -95 28 L-105 12 L-130 12 L-130 -12 L-105 -12 Z" fill="#CBD5E1" stroke="#F8FAFC" strokeWidth="2" />
            {/* Right open jaw */}
            <path d="M95 -26 A28 28 0 1 1 95 26 L105 11 L128 11 L128 -11 L105 -11 Z" fill="#CBD5E1" stroke="#F8FAFC" strokeWidth="2" />
          </g>
        </svg>
      </div>
    );
  }

  if (question.visualSceneId === 'motorcycles_5') {
    const positions = [
      { x: 58, y: 74, c: '#FF4D6D' },
      { x: 168, y: 74, c: '#00E5FF' },
      { x: 278, y: 74, c: '#FFB703' },
      { x: 112, y: 152, c: '#06D6A0' },
      { x: 230, y: 152, c: '#9B5DE5' },
    ];
    return (
      <div className="mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3">
        <svg viewBox="0 0 400 205" className="w-full h-auto" role="img" aria-label="รถจักรยานยนต์ 5 คัน">
          <rect width="400" height="205" rx="12" fill="#0F172A" />
          {positions.map((m, idx) => (
            <g key={idx} transform={`translate(${m.x}, ${m.y})`}>
              {/* 2 Wheels */}
              <circle cx="0" cy="18" r="13" fill="#1E293B" stroke="#E2E8F0" strokeWidth="3.5" />
              <circle cx="0" cy="18" r="4" fill="#94A3B8" />
              <circle cx="52" cy="18" r="13" fill="#1E293B" stroke="#E2E8F0" strokeWidth="3.5" />
              <circle cx="52" cy="18" r="4" fill="#94A3B8" />
              {/* Frame & Tank */}
              <path d="M4 16 L22 -4 L42 -4 L52 16" fill="none" stroke={m.c} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="16" y="-8" width="20" height="9" rx="4" fill={m.c} />
              {/* Handlebar */}
              <line x1="40" y1="-6" x2="46" y2="-16" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
              <circle cx="48" cy="-16" r="3" fill="#FFB703" />
            </g>
          ))}
        </svg>
      </div>
    );
  }

  if (question.visualSceneId === 'nokia_snake') {
    return (
      <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3">
        <svg viewBox="0 0 280 220" className="w-full h-auto" role="img" aria-label="เกมงูบนมือถือยุค 2000">
          <rect width="280" height="220" rx="12" fill="#0F172A" />
          {/* Classic phone body */}
          <rect x="74" y="14" width="132" height="192" rx="22" fill="#334155" stroke="#64748B" strokeWidth="3" />
          {/* Earpiece */}
          <rect x="122" y="24" width="36" height="4" rx="2" fill="#0F172A" />
          {/* Monochrome green LCD */}
          <rect x="90" y="38" width="100" height="72" rx="6" fill="#9BBC0F" stroke="#0F380F" strokeWidth="2.5" />
          {/* Pixelated Snake */}
          <rect x="104" y="76" width="8" height="8" fill="#0F380F" />
          <rect x="112" y="76" width="8" height="8" fill="#0F380F" />
          <rect x="120" y="76" width="8" height="8" fill="#0F380F" />
          <rect x="128" y="76" width="8" height="8" fill="#0F380F" />
          <rect x="128" y="68" width="8" height="8" fill="#0F380F" />
          <rect x="128" y="60" width="8" height="8" fill="#0F380F" />
          <rect x="136" y="60" width="8" height="8" fill="#0F380F" />
          <rect x="144" y="60" width="8" height="8" fill="#0F380F" />
          {/* Food dot */}
          <rect x="168" y="60" width="7" height="7" rx="2" fill="#0F380F" />
          {/* Keypad */}
          <rect x="116" y="122" width="48" height="16" rx="6" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={94 + c * 32}
                y={146 + r * 17}
                width="26"
                height="12"
                rx="4"
                fill="#1E293B"
              />
            ))
          )}
        </svg>
      </div>
    );
  }

  if (question.visualSceneId === 'hi5_profile') {
    return (
      <div className="mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3">
        <svg viewBox="0 0 420 205" className="w-full h-auto" role="img" aria-label="หน้าโปรไฟล์โซเชียลยุคตกแต่งเพลง">
          <rect width="420" height="205" rx="12" fill="#0F172A" />
          {/* Browser bar */}
          <rect x="18" y="14" width="384" height="28" rx="6" fill="#1E293B" />
          <circle cx="34" cy="28" r="5" fill="#FF4D6D" />
          <circle cx="50" cy="28" r="5" fill="#FFB703" />
          <circle cx="66" cy="28" r="5" fill="#06D6A0" />
          <text x="210" y="32" textAnchor="middle" fill="#94A3B8" fontSize="11" fontWeight="700">
            My Cool Retro Profile ★~*
          </text>
          {/* Profile Avatar & Sparkles */}
          <rect x="24" y="54" width="110" height="130" rx="10" fill="#1E293B" stroke="#FFB703" strokeWidth="2" />
          <circle cx="79" cy="96" r="24" fill="#9B5DE5" />
          <text x="79" y="104" textAnchor="middle" fill="#FFF" fontSize="22">😎</text>
          <text x="79" y="142" textAnchor="middle" fill="#FFB703" fontSize="12" fontWeight="700">
            *~Hi Friends~*
          </text>
          <text x="79" y="162" textAnchor="middle" fill="#38BDF8" fontSize="10">
            Online Now!
          </text>
          {/* Music Player Bar */}
          <rect x="148" y="54" width="248" height="48" rx="10" fill="#162238" stroke="#00E5FF" strokeWidth="1.5" />
          <text x="164" y="76" fill="#00E5FF" fontSize="12" fontWeight="700">
            ♫ Auto-Play Profile Song.mp3
          </text>
          <rect x="164" y="84" width="190" height="6" rx="3" fill="#334155" />
          <rect x="164" y="84" width="115" height="6" rx="3" fill="#FF4D6D" />
          {/* Comments Box */}
          <rect x="148" y="112" width="248" height="72" rx="10" fill="#1E293B" />
          <text x="164" y="134" fill="#E2E8F0" fontSize="11" fontWeight="700">
            💬 Friends Comments (99+)
          </text>
          <text x="164" y="154" fill="#94A3B8" fontSize="11">
            • แวะมาทักทายนะ เม้นกลับด้วย! ^^
          </text>
          <text x="164" y="172" fill="#94A3B8" fontSize="11">
            • เพลงหน้าโปรไฟล์เพราะมากกก 555
          </text>
        </svg>
      </div>
    );
  }

  if (question.visualSceneId === 'whats_wrong_2') {
    return (
      <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3">
        <svg viewBox="0 0 460 200" className="w-full h-auto" role="img" aria-label="เปรียบเทียบภาพซ้ายและขวา">
          <rect width="460" height="200" rx="12" fill="#0F172A" />
          {/* Divider */}
          <line x1="230" y1="14" x2="230" y2="186" stroke="#334155" strokeWidth="2" strokeDasharray="5 4" />
          <text x="115" y="26" textAnchor="middle" fill="#00E5FF" fontSize="12" fontWeight="800">ภาพต้นฉบับ</text>
          <text x="345" y="26" textAnchor="middle" fill="#FFB703" fontSize="12" fontWeight="800">ภาพเทียบ (มีของหายไป!)</text>

          {/* Left Scene (Full) */}
          <g transform="translate(15, 36)">
            <rect x="0" y="116" width="200" height="12" rx="4" fill="#475569" />
            {/* Laptop */}
            <rect x="65" y="72" width="70" height="44" rx="4" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
            {/* Lamp */}
            <line x1="30" y1="116" x2="30" y2="66" stroke="#94A3B8" strokeWidth="4" />
            <polygon points="16,66 44,66 36,48 24,48" fill="#FFB703" />
            {/* Missing Item 1: Coffee Mug */}
            <rect x="150" y="96" width="18" height="20" rx="3" fill="#FF4D6D" />
            <path d="M168 100 C174 100, 174 112, 168 112" fill="none" stroke="#FF4D6D" strokeWidth="2.5" />
            {/* Missing Item 2: Wall Clock */}
            <circle cx="155" cy="36" r="20" fill="#F8FAFC" stroke="#64748B" strokeWidth="3" />
            <line x1="155" y1="36" x2="155" y2="24" stroke="#0F172A" strokeWidth="2.5" />
            <line x1="155" y1="36" x2="164" y2="36" stroke="#FF4D6D" strokeWidth="2" />
            {/* Plant */}
            <rect x="88" y="34" width="22" height="16" rx="3" fill="#06D6A0" />
          </g>

          {/* Right Scene (2 items missing: Mug & Clock) */}
          <g transform="translate(245, 36)">
            <rect x="0" y="116" width="200" height="12" rx="4" fill="#475569" />
            {/* Laptop */}
            <rect x="65" y="72" width="70" height="44" rx="4" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
            {/* Lamp */}
            <line x1="30" y1="116" x2="30" y2="66" stroke="#94A3B8" strokeWidth="4" />
            <polygon points="16,66 44,66 36,48 24,48" fill="#FFB703" />
            {/* Plant */}
            <rect x="88" y="34" width="22" height="16" rx="3" fill="#06D6A0" />
          </g>
        </svg>
      </div>
    );
  }

  if (question.visualSceneId === 'wooden_shelf_jars') {
    const jars = [
      { x: 64, y: 42, fill: '#FFB703' },
      { x: 144, y: 42, fill: '#FF4D6D' },
      { x: 94, y: 118, fill: '#06D6A0' },
      { x: 244, y: 118, fill: '#9B5DE5' },
    ];
    return (
      <div className="mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3">
        <svg viewBox="0 0 400 205" className="w-full h-auto" role="img" aria-label="ชั้นไม้และโหลแก้วบรรจุวัตถุดิบ">
          <rect width="400" height="205" rx="12" fill="#0F172A" />
          {/* Two wooden shelves */}
          <rect x="34" y="96" width="332" height="12" rx="4" fill="#92400E" />
          <rect x="34" y="172" width="332" height="12" rx="4" fill="#92400E" />
          {/* Non-jar items (folded cloth & small bowl) */}
          <rect x="236" y="74" width="46" height="22" rx="4" fill="#38BDF8" opacity="0.8" />
          <rect x="296" y="78" width="42" height="18" rx="4" fill="#64748B" />
          <path d="M168 156 Q190 176 212 156 Z" fill="#CBD5E1" />
          {/* 4 Glass Jars */}
          {jars.map((j, idx) => (
            <g key={idx} transform={`translate(${j.x}, ${j.y})`}>
              {/* Lid */}
              <rect x="6" y="0" width="32" height="8" rx="3" fill="#CBD5E1" />
              {/* Glass Body */}
              <rect x="2" y="8" width="40" height="46" rx="8" fill="#1E293B" fillOpacity="0.6" stroke="#E2E8F0" strokeWidth="2.5" />
              {/* Ingredient inside */}
              <rect x="6" y="24" width="32" height="26" rx="5" fill={j.fill} opacity="0.85" />
            </g>
          ))}
        </svg>
      </div>
    );
  }

  if (question.visualSceneId === 'office_anomaly') {
    return (
      <div className="mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-white/10 bg-[#121A2B] p-3">
        <svg viewBox="0 0 440 210" className="w-full h-auto" role="img" aria-label="ห้องประชุมปริศนา">
          <rect x="0" y="0" width="440" height="210" rx="12" fill="#0F172A" />
          {/* Wall & Floor */}
          <rect x="0" y="150" width="440" height="60" fill="#1E293B" />
          {/* Projector Screen */}
          <rect x="34" y="24" width="210" height="96" rx="8" fill="#162238" stroke="#334155" strokeWidth="2" />
          <text x="139" y="64" textAnchor="middle" fill="#00E5FF" fontSize="16" fontWeight="700">
            GAME ARENA
          </text>
          <rect x="64" y="80" width="54" height="22" rx="4" fill="#FF4D6D" />
          <rect x="128" y="72" width="38" height="30" rx="4" fill="#FFB703" />
          <rect x="176" y="86" width="38" height="16" rx="4" fill="#06D6A0" />

          {/* Wall Clock with subtle anomaly: 13 at top instead of 12! */}
          <circle cx="348" cy="68" r="40" fill="#F8FAFC" stroke="#475569" strokeWidth="4" />
          <text x="348" y="46" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="800">
            13
          </text>
          <text x="376" y="73" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">
            3
          </text>
          <text x="348" y="99" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">
            6
          </text>
          <text x="320" y="73" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="700">
            9
          </text>
          <line x1="348" y1="68" x2="348" y2="50" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          <line x1="348" y1="68" x2="365" y2="68" stroke="#FF4D6D" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="348" cy="68" r="3" fill="#0F172A" />

          {/* Conference Table with 4 normal legs */}
          <rect x="90" y="138" width="260" height="14" rx="5" fill="#475569" />
          <rect x="108" y="152" width="10" height="40" fill="#334155" />
          <rect x="150" y="152" width="8" height="34" fill="#334155" />
          <rect x="282" y="152" width="8" height="34" fill="#334155" />
          <rect x="322" y="152" width="10" height="40" fill="#334155" />

          {/* Coffee mug normally on table */}
          <rect x="202" y="122" width="18" height="16" rx="3" fill="#FFB703" />
          <path d="M220 125 C226 125, 226 135, 220 135" fill="none" stroke="#FFB703" strokeWidth="2.5" />
        </svg>
      </div>
    );
  }

  if (question.visualSceneId === 'rocket_sequence') {
    const nodes = ['2', '4', '8', '16', '?'];
    return (
      <div className="mx-auto w-full max-w-[460px] rounded-2xl border border-white/10 bg-[#121A2B] p-5">
        <div className="flex items-center justify-between gap-2">
          {nodes.map((val, idx) => (
            <React.Fragment key={idx}>
              <div
                className={`flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border font-display text-2xl font-extrabold tabular-nums ${
                  val === '?'
                    ? 'border-[#FFB703] bg-[#FFB703]/15 text-[#FFB703]'
                    : 'border-[#00E5FF]/40 bg-[#00E5FF]/10 text-white'
                }`}
              >
                {val}
              </div>
              {idx < nodes.length - 1 && (
                <span className="text-slate-500 font-bold">→</span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  }

  return null;
};
