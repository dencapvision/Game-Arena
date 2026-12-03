import React, { useEffect } from 'react';
import {
  Award,
  BarChart3,
  Crown,
  Gift,
  Printer,
  Sparkles,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { DiscDimension, RoomPublicSnapshot } from '../../shared/types';

interface ExecutiveDashboardModalProps {
  open: boolean;
  onClose: () => void;
  snapshot: RoomPublicSnapshot;
}

const DISC_ORG_META: Record<
  DiscDimension,
  { emoji: string; title: string; role: string; color: string; hrFocus: string }
> = {
  D: {
    emoji: '🐂',
    title: 'D — THE BOSS : กระทิง Dominance',
    role: 'นักบุกเบิก',
    color: '#FF4D6D',
    hrFocus: 'เสริมทักษะการรับฟังเชิงลึกและการสื่อสารแบบเอาใจเขามาใส่ใจเรา ควบคู่กับความเด็ดขาดในการขับเคลื่อนเป้าหมาย',
  },
  I: {
    emoji: '🦅',
    title: 'I — THE SOCIAL STAR : อินทรีย์ Influence',
    role: 'นักสร้างแรงบันดาลใจ',
    color: '#FFB703',
    hrFocus: 'ต่อยอดพลังการสื่อสารและความคิดสร้างสรรค์ ด้วยระบบติดตามงานที่ชัดเจนและการโฟกัสรายละเอียดสำคัญ',
  },
  S: {
    emoji: '🐭',
    title: 'S — THE TEAM PLAYER : หนู Steadiness',
    role: 'นักประสานงาน',
    color: '#06D6A0',
    hrFocus: 'ส่งเสริมความกล้าแสดงออก กล้าเสนอไอเดียใหม่ และรับมือกับการเปลี่ยนแปลงเชิงรุกได้อย่างมั่นใจ',
  },
  C: {
    emoji: '🐻',
    title: 'C — THE MASTER MIND : หมี Conscientiousness',
    role: 'นักวิเคราะห์',
    color: '#38BDF8',
    hrFocus: 'เพิ่มความคล่องตัวในการตัดสินใจภายใต้เวลาจำกัด และเปิดพื้นที่ทดลองทำก่อนสมบูรณ์แบบ 100%',
  },
};

export const ExecutiveDashboardModal: React.FC<ExecutiveDashboardModalProps> = ({
  open,
  onClose,
  snapshot,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const totalDisc =
    snapshot.discDistribution.D +
    snapshot.discDistribution.I +
    snapshot.discDistribution.S +
    snapshot.discDistribution.C;

  const discRows = (['D', 'I', 'S', 'C'] as DiscDimension[])
    .map((dim) => {
      const count = snapshot.discDistribution[dim];
      const pct = totalDisc > 0 ? Math.round((count / totalDisc) * 100) : 0;
      return { dim, count, pct, meta: DISC_ORG_META[dim] };
    })
    .sort((a, b) => b.count - a.count);

  const dominant = discRows[0];
  const secondary = discRows[1];
  const participationPct =
    snapshot.playerCount > 0
      ? Math.min(100, Math.round((Math.max(totalDisc, snapshot.questionStats.totalResponses) / snapshot.playerCount) * 100))
      : 0;
  const avgMs = snapshot.discPulse?.avgReactionMs ?? snapshot.questionStats.avgReactionMs;

  const winners =
    snapshot.top10Winners && snapshot.top10Winners.length > 0
      ? snapshot.top10Winners
      : snapshot.topPlayers.slice(0, 10).map((p) => ({
          rank: p.rank,
          id: p.id,
          nickname: p.nickname,
          fullName: p.fullName,
          employeeId: p.employeeId,
          avatar: p.avatar,
          score: p.score,
          primaryStyle: p.primaryStyle,
        }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 print:static print:bg-white print:p-0"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-3xl border border-white/15 bg-[#0D1424] text-slate-50 shadow-2xl flex flex-col print:max-h-none print:border-0 print:bg-white print:text-slate-900 print:shadow-none">
        {/* Top Action Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4 bg-white/[0.02] print:border-slate-200 print:bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#00E5FF]/15 border border-[#00E5FF]/35 text-[#00E5FF] shrink-0 print:hidden">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-extrabold truncate">
                แดชบอร์ดสรุปผู้บริหาร &amp; HR (Executive 1-Page Summary)
              </h2>
              <p className="text-xs text-slate-400 print:text-slate-600 truncate">
                {snapshot.roomName} · PIN {snapshot.roomId} · สรุปผลครบจบใน 1 หน้า
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFB703] px-4 py-2 text-xs font-extrabold text-[#090D16] hover:opacity-90 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              พิมพ์ / บันทึก PDF 1 หน้า
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="ปิดหน้าต่าง"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable 1-Page Executive Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 print:overflow-visible print:p-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-white/10 bg-[#121A2B] p-4 print:border-slate-200 print:bg-slate-50">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 print:text-slate-600">
                <Users className="h-3.5 w-3.5 text-[#00E5FF]" />
                ผู้เข้าร่วมทั้งหมด
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-white print:text-slate-900">
                {snapshot.playerCount} คน
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#121A2B] p-4 print:border-slate-200 print:bg-slate-50">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 print:text-slate-600">
                <Sparkles className="h-3.5 w-3.5 text-[#06D6A0]" />
                อัตราการมีส่วนร่วม
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-[#06D6A0] print:text-emerald-700">
                {participationPct}%
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#121A2B] p-4 print:border-slate-200 print:bg-slate-50">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 print:text-slate-600">
                <Zap className="h-3.5 w-3.5 text-[#FFB703]" />
                ความเร็วตอบเฉลี่ย
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold text-[#FFB703] print:text-amber-700">
                {avgMs > 0 ? `${(avgMs / 1000).toFixed(2)}s` : '—'}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#121A2B] p-4 print:border-slate-200 print:bg-slate-50">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 print:text-slate-600">
                <Crown className="h-3.5 w-3.5 text-[#FF4D6D]" />
                สไตล์หลักขององค์กร
              </div>
              <div
                className="mt-1 font-display text-sm font-extrabold truncate"
                style={{ color: totalDisc > 0 ? dominant.meta.color : '#94A3B8' }}
              >
                {totalDisc > 0 ? `${dominant.meta.emoji} ${dominant.meta.role} (${dominant.pct}%)` : 'รอข้อมูล'}
              </div>
            </div>
          </div>

          {/* Middle 2-Column: Org DISC Breakdown + 2 Supporter Awards & HR Strategy */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Org DISC 4-Direction Breakdown */}
            <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#121A2B] p-5 space-y-3.5 print:border-slate-200 print:bg-white">
              <h3 className="font-display text-base font-extrabold text-white print:text-slate-900">
                สัดส่วนพฤติกรรม DISC ทั้งองค์กร ({totalDisc} คน)
              </h3>
              <div className="space-y-3">
                {discRows.map((row) => (
                  <div key={row.dim} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold" style={{ color: row.meta.color }}>
                        {row.meta.emoji} {row.meta.title}
                      </span>
                      <span className="font-mono-num font-bold text-white print:text-slate-900">
                        {row.count} คน ({row.pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10 print:bg-slate-200">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${Math.max(row.count > 0 ? 5 : 0, row.pct)}%`, backgroundColor: row.meta.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2 Supporter Awards + HR Strategic Development Summary */}
            <div className="lg:col-span-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#FFB703]/35 bg-[#FFB703]/10 p-4 print:border-amber-300 print:bg-amber-50">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FFB703] print:text-amber-700">
                    <Award className="h-4 w-4" />
                    รางวัลทายแชมป์แม่นยำ
                  </div>
                  {snapshot.bestPredictorWinner ? (
                    <div className="mt-2">
                      <div className="font-display text-base font-extrabold text-white print:text-slate-900 truncate">
                        {snapshot.bestPredictorWinner.avatar} {snapshot.bestPredictorWinner.nickname}{' '}
                        {snapshot.bestPredictorWinner.fullName || ''}
                      </div>
                      <div className="text-[11px] text-slate-300 print:text-slate-600">
                        รหัส {snapshot.bestPredictorWinner.employeeId || '—'} · เชียร์ {snapshot.bestPredictorWinner.backedPlayerName} (+{snapshot.bestPredictorWinner.supporterScore} คะแนน)
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 text-xs text-slate-400">ยังไม่มีผู้ได้รับรางวัล</div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#FF4D6D]/35 bg-[#FF4D6D]/10 p-4 print:border-rose-300 print:bg-rose-50">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FF8FA3] print:text-rose-700">
                    <Gift className="h-4 w-4" />
                    รางวัลสายเปย์ยอดเยี่ยม (MVP)
                  </div>
                  {snapshot.mvpGifterWinner ? (
                    <div className="mt-2">
                      <div className="font-display text-base font-extrabold text-white print:text-slate-900 truncate">
                        {snapshot.mvpGifterWinner.avatar} {snapshot.mvpGifterWinner.nickname}{' '}
                        {snapshot.mvpGifterWinner.fullName || ''}
                      </div>
                      <div className="text-[11px] text-slate-300 print:text-slate-600">
                        รหัส {snapshot.mvpGifterWinner.employeeId || '—'} · พลังเปย์ {snapshot.mvpGifterWinner.giftScoreSent.toLocaleString()} แต้ม
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 text-xs text-slate-400">ยังไม่มีผู้ส่งของขวัญ</div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#121A2B] p-4 space-y-2 print:border-slate-200 print:bg-slate-50">
                <h3 className="font-display text-sm font-extrabold text-[#00E5FF] print:text-sky-800">
                  ข้อเสนอแนะเชิงกลยุทธ์สำหรับผู้บริหาร &amp; HR
                </h3>
                {totalDisc > 0 ? (
                  <ul className="space-y-1.5 text-xs leading-relaxed text-slate-200 print:text-slate-800 list-disc list-inside">
                    <li>
                      <strong>จุดแข็งองค์กร:</strong> นำโดยกลุ่ม {dominant.meta.emoji} {dominant.meta.role} ({dominant.pct}%) และ {secondary.meta.emoji} {secondary.meta.role} ({secondary.pct}%)
                    </li>
                    <li>
                      <strong>แนวทางพัฒนาหลัก:</strong> {dominant.meta.hrFocus}
                    </li>
                    <li>
                      <strong>การจับคู่ทำงาน (Team Synergy):</strong> ส่งเสริมการทำงานข้ามสไตล์ระหว่างกลุ่มมุ่งผลลัพธ์ (D/I) กับกลุ่มสนับสนุนและวิเคราะห์ (S/C)
                    </li>
                  </ul>
                ) : (
                  <p className="text-xs text-slate-400">
                    รอผู้เล่นทำแบบทดสอบ DISC เพื่อสร้างบทวิเคราะห์เชิงกลยุทธ์สำหรับองค์กร
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Top 10 Winners Table */}
          <div className="rounded-2xl border border-white/10 bg-[#121A2B] p-5 print:border-slate-200 print:bg-white">
            <div className="flex items-center gap-2 mb-3">
              <Trophy className="h-4 w-4 text-[#FFB703]" />
              <h3 className="font-display text-base font-extrabold text-white print:text-slate-900">
                ทำเนียบผู้ชนะ Top 10 Winners (อันดับ 1–10)
              </h3>
            </div>
            {winners.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">ยังไม่มีคะแนนผู้เล่น</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {winners.map((w) => {
                  const styleMeta = DISC_ORG_META[w.primaryStyle];
                  return (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#090D16] px-3.5 py-2 text-xs print:border-slate-200 print:bg-slate-50"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono-num font-extrabold text-[#FFB703] w-6 shrink-0">
                          #{w.rank}
                        </span>
                        <span className="text-base shrink-0">{w.avatar}</span>
                        <div className="min-w-0">
                          <div className="font-bold text-white print:text-slate-900 truncate">
                            {w.nickname} {w.fullName || ''}
                          </div>
                          <div className="text-[10px] text-slate-400 print:text-slate-600 truncate">
                            {w.employeeId ? `รหัส ${w.employeeId} · ` : ''}
                            {styleMeta.emoji} {styleMeta.role}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num font-extrabold text-[#00E5FF] print:text-sky-700 shrink-0">
                        {w.score.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
