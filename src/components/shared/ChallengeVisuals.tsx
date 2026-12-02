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
  if (question.challengeKind === 'memory' && question.memoryGrid) {
    const showItems = subState === 'MEMORY_PREVIEW' || subState === 'REVEAL';
    return (
      <div className="w-full">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
          <span>{showItems ? 'จำภาพในตารางให้แม่น!' : 'ภาพถูกซ่อนแล้ว — ตอบจากความจำ!'}</span>
          <span className="font-mono-num">{showItems ? 'MEMORIZE' : 'HIDDEN'}</span>
        </div>
        <div
          className={`grid grid-cols-3 gap-2.5 mx-auto ${
            compact ? 'max-w-[240px]' : 'max-w-[380px]'
          }`}
        >
          {question.memoryGrid.map((cell, idx) => (
            <div
              key={idx}
              className={`aspect-square rounded-2xl border flex flex-col items-center justify-center transition-all duration-300 ${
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
                <span className={compact ? 'text-2xl' : 'text-4xl'}>{cell.symbol}</span>
              ) : (
                <span className="font-display text-xl font-bold text-slate-600">?</span>
              )}
            </div>
          ))}
        </div>
      </div>
    );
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
