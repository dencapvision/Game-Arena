import React, { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileSpreadsheet,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { createDefaultQuestionBank } from '../../shared/defaultContent';
import { DISC_STYLE_INFO } from '../../shared/personalityEngine';
import type { DiscDimension } from '../../shared/types';

export interface DiscSurveyRecord {
  id: string;
  fullName: string;
  employeeId: string;
  department: string;
  primaryStyle: DiscDimension;
  secondaryStyle: DiscDimension;
  discCounts: Record<DiscDimension, number>;
  discPercent: Record<DiscDimension, number>;
  answers: Record<string, string>;
  submittedAt: string;
}

interface DiscSurveyResultsResponse {
  ok: boolean;
  totalCount: number;
  updatedAt: string;
  distribution: Record<DiscDimension, number>;
  records: DiscSurveyRecord[];
}

interface StandaloneDiscPageProps {
  mode: 'test' | 'hr';
  brand?: 'default' | 'tjk';
}

const DISC_DIMS: DiscDimension[] = ['D', 'I', 'S', 'C'];

function formatThaiDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(value: string | number): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const StandaloneDiscPage: React.FC<StandaloneDiscPageProps> = ({
  mode,
  brand = 'default',
}) => {
  const [activeMode, setActiveMode] = useState<'test' | 'hr'>(mode);

  useEffect(() => {
    setActiveMode(mode);
  }, [mode]);

  if (activeMode === 'hr') {
    return <HrDiscDashboardView brand={brand} onSwitchToTest={() => setActiveMode('test')} />;
  }
  return <EmployeeDiscTestView brand={brand} />;
};

const EmployeeDiscTestView: React.FC<{ brand: 'default' | 'tjk' }> = ({ brand }) => {
  const isTjk = brand === 'tjk';
  const discQuestions = useMemo(
    () => createDefaultQuestionBank().filter((q) => q.phase === 'DISC_TEST'),
    []
  );

  const [step, setStep] = useState<'register' | 'quiz' | 'result'>('register');
  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [department, setDepartment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { optionId: string; discWeight: DiscDimension }>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedRecord, setSavedRecord] = useState<DiscSurveyRecord | null>(null);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setFormError('กรุณากรอกชื่อ-นามสกุล หรือชื่อเล่นของคุณ');
      return;
    }
    if (!employeeId.trim()) {
      setFormError('กรุณากรอกรหัสพนักงาน (เพื่อให้ฝ่าย HR บันทึกผลได้ตรงบุคคล)');
      return;
    }
    setFormError(null);
    setStep('quiz');
  };

  const submitAllAnswers = async (
    finalAnswers: Record<string, { optionId: string; discWeight: DiscDimension }>
  ) => {
    setSubmitting(true);
    setSubmitError(null);

    const discCounts: Record<DiscDimension, number> = { D: 0, I: 0, S: 0, C: 0 };
    const flatAnswers: Record<string, string> = {};
    for (const [qId, ans] of Object.entries(finalAnswers)) {
      flatAnswers[qId] = ans.optionId;
      if (ans.discWeight in discCounts) {
        discCounts[ans.discWeight] += 1;
      }
    }

    const total = Math.max(1, discCounts.D + discCounts.I + discCounts.S + discCounts.C);
    const ordered = [...DISC_DIMS].sort((a, b) => discCounts[b] - discCounts[a]);
    const primaryStyle = ordered[0];
    const secondaryStyle = ordered[1];

    try {
      const res = await fetch('/api/disc-survey/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          employeeId: employeeId.trim(),
          department: department.trim(),
          primaryStyle,
          secondaryStyle,
          discCounts,
          answers: flatAnswers,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        record?: DiscSurveyRecord;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.record) {
        throw new Error(data?.error || 'ไม่สามารถส่งผลแบบทดสอบได้ กรุณาลองใหม่อีกครั้ง');
      }

      setSavedRecord(data.record);
      setStep('result');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการส่งข้อมูล');
      // Still allow retrying from the last question
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectOption = (optionId: string, discWeight?: DiscDimension) => {
    if (submitting) return;
    const q = discQuestions[currentIndex];
    if (!q) return;
    const weight: DiscDimension = discWeight ?? 'D';
    const nextAnswers = {
      ...answers,
      [q.id]: { optionId, discWeight: weight },
    };
    setAnswers(nextAnswers);

    if (currentIndex + 1 < discQuestions.length) {
      setCurrentIndex(currentIndex + 1);
    } else {
      void submitAllAnswers(nextAnswers);
    }
  };

  const currentQuestion = discQuestions[currentIndex];
  const progressPct = Math.round(((currentIndex + 1) / Math.max(1, discQuestions.length)) * 100);

  return (
    <div className="min-h-screen bg-[#0c050d] text-white flex flex-col">
      <header className="border-b border-[#f4d0a4]/20 bg-[#150816] px-4 py-3">
        <div className="mx-auto max-w-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {isTjk && (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 shadow-md">
                <img
                  src="/assets/tjk-logo.png"
                  alt="ตั้งใจ กลการ"
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <img src="/assets/gi-intention-logo.png" alt="GI Intention" className="h-8 w-auto object-contain" />
            <div className="text-xs font-extrabold text-[#f4d0a4]">
              {isTjk ? 'ตั้งใจ กลการ · DISC Assessment' : 'DISC Assessment · HR Edition'}
            </div>
          </div>
          <span className="rounded-full border border-[#06D6A0]/45 bg-[#0a2920] px-3 py-1 text-xs font-extrabold text-[#06D6A0]">
            {isTjk ? 'TJK · DISC 4 ทิศ' : 'แบบทดสอบ DISC 4 ทิศ'}
          </span>
        </div>
      </header>

      <main className="flex-1 px-4 py-6 sm:py-8">
        <div className="mx-auto max-w-xl">
          {step === 'register' && (
            <form
              onSubmit={handleStart}
              className="rounded-3xl border-2 border-[#f4d0a4]/35 bg-[#190c1a] p-6 sm:p-8 shadow-2xl space-y-5"
            >
              <div className="text-center space-y-2">
                {isTjk && (
                  <div className="mx-auto mb-2 flex h-24 w-24 items-center justify-center rounded-2xl bg-white p-2 shadow-xl border-2 border-[#FFB703]/60">
                    <img
                      src="/assets/tjk-logo.png"
                      alt="ตั้งใจ กลการ"
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
                <div className="inline-flex items-center gap-2 rounded-full border border-[#FFB703]/45 bg-[#2b1f05] px-4 py-1 text-xs font-extrabold text-[#FFB703]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {isTjk ? 'สำหรับพนักงาน ตั้งใจ กลการ · ใช้เวลา 1–2 นาที (9 ข้อ)' : 'ใช้เวลาเพียง 1–2 นาที · 9 คำถาม'}
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  {isTjk ? 'แบบทดสอบ DISC 4 ทิศ · ตั้งใจ กลการ' : 'แบบทดสอบบุคลิกภาพ DISC 4 ทิศ'}
                </h1>
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                  กรอกข้อมูลเบื้องต้นและเลือกคำตอบที่ตรงกับตัวตนของคุณมากที่สุด (ไม่มีถูกหรือผิด)
                  ระบบจะวิเคราะห์สไตล์ DISC และบันทึกส่งให้ฝ่าย HR อัตโนมัติ
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="disc-employee-id"
                    className="block text-sm font-bold text-[#f4d0a4] mb-1.5"
                  >
                    รหัสพนักงาน <span className="text-[#FF4D6D]">*</span>
                  </label>
                  <input
                    id="disc-employee-id"
                    type="text"
                    required
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    placeholder="เช่น 6506019"
                    className="w-full rounded-xl border-2 border-[#f4d0a4]/30 bg-[#110711] px-4 py-3 text-base font-semibold text-white placeholder-slate-400 focus:border-[#06D6A0] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="disc-full-name"
                    className="block text-sm font-bold text-[#f4d0a4] mb-1.5"
                  >
                    ชื่อ-นามสกุล (หรือชื่อเล่น + ชื่อจริง) <span className="text-[#FF4D6D]">*</span>
                  </label>
                  <input
                    id="disc-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="เช่น สมชาย ใจดี"
                    className="w-full rounded-xl border-2 border-[#f4d0a4]/30 bg-[#110711] px-4 py-3 text-base font-semibold text-white placeholder-slate-400 focus:border-[#06D6A0] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="disc-department"
                    className="block text-sm font-bold text-[#f4d0a4] mb-1.5"
                  >
                    แผนก / สาขา (ไม่บังคับ)
                  </label>
                  <input
                    id="disc-department"
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="เช่น ฝ่ายขาย / สาขาสำนักงานใหญ่"
                    className="w-full rounded-xl border-2 border-[#f4d0a4]/30 bg-[#110711] px-4 py-3 text-base font-semibold text-white placeholder-slate-400 focus:border-[#06D6A0] focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <div className="rounded-xl border border-[#FF4D6D]/60 bg-[#3a0d19] px-4 py-2.5 text-sm font-bold text-[#ffb3c1]">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-2xl bg-gradient-to-r from-[#FF4D6D] to-[#FFB703] px-6 py-4 font-display text-lg font-extrabold text-[#090D16] shadow-xl hover:brightness-110 active:scale-[0.99] transition cursor-pointer"
              >
                เริ่มทำแบบทดสอบ DISC (9 ข้อ) →
              </button>
            </form>
          )}

          {step === 'quiz' && currentQuestion && (
            <div className="rounded-3xl border-2 border-[#f4d0a4]/35 bg-[#190c1a] p-5 sm:p-7 shadow-2xl space-y-5">
              {/* Progress */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                  <span className="text-[#f4d0a4]">
                    ข้อที่ {currentIndex + 1} / {discQuestions.length}
                  </span>
                  <span className="text-slate-300 tabular-nums">{progressPct}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#110711] overflow-hidden border border-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#06D6A0] to-[#38BDF8] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Question Prompt */}
              <div className="space-y-1.5">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-snug">
                  {currentQuestion.prompt}
                </h2>
                {currentQuestion.subtitle && (
                  <p className="text-sm text-slate-300">{currentQuestion.subtitle}</p>
                )}
              </div>

              {/* Options */}
              <div className="space-y-3">
                {currentQuestion.options.map((opt, idx) => {
                  const selected = answers[currentQuestion.id]?.optionId === opt.id;
                  const keys = ['A', 'B', 'C', 'D'];
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSelectOption(opt.id, opt.discWeight)}
                      className={`w-full text-left rounded-2xl border-2 p-4 transition-all flex items-start gap-3.5 cursor-pointer ${
                        selected
                          ? 'border-[#06D6A0] bg-[#0a2920] shadow-[0_0_20px_rgba(6,214,160,0.25)]'
                          : 'border-[#f4d0a4]/25 bg-[#110711] hover:border-[#FFB703]/70 hover:bg-[#1e1020]'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-base font-extrabold ${
                          selected
                            ? 'bg-[#06D6A0] text-[#090D16]'
                            : 'bg-[#2b172d] text-[#f4d0a4]'
                        }`}
                      >
                        {keys[idx] ?? idx + 1}
                      </span>
                      <span className="text-base sm:text-lg font-bold text-white leading-snug pt-0.5">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {submitError && (
                <div className="rounded-xl border border-[#FF4D6D]/60 bg-[#3a0d19] px-4 py-3 text-sm font-bold text-[#ffb3c1] flex items-center justify-between gap-3">
                  <span>{submitError}</span>
                  <button
                    type="button"
                    onClick={() => void submitAllAnswers(answers)}
                    className="rounded-lg bg-[#FF4D6D] px-3 py-1.5 text-xs font-extrabold text-white shrink-0 cursor-pointer"
                  >
                    ลองส่งใหม่
                  </button>
                </div>
              )}

              {/* Back / Submitting footer */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
                    else setStep('register');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#110711] px-4 py-2 text-sm font-bold text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  ย้อนกลับ
                </button>
                {submitting && (
                  <span className="text-sm font-bold text-[#06D6A0] animate-pulse">
                    กำลังบันทึกผลส่งให้ฝ่าย HR...
                  </span>
                )}
              </div>
            </div>
          )}

          {step === 'result' && savedRecord && (() => {
            const primaryInfo = DISC_STYLE_INFO[savedRecord.primaryStyle];
            const secondaryInfo = DISC_STYLE_INFO[savedRecord.secondaryStyle];
            return (
              <div className="rounded-3xl border-2 border-[#06D6A0]/60 bg-[#190c1a] p-6 sm:p-8 shadow-2xl space-y-6">
                <div className="rounded-2xl border border-[#06D6A0]/50 bg-[#0a2920] px-4 py-3 flex items-center gap-3">
                  <CheckCircle2 className="h-6 w-6 text-[#06D6A0] shrink-0" />
                  <div className="text-sm sm:text-base font-bold text-[#a7f3d0]">
                    บันทึกผลแบบทดสอบ DISC ของคุณส่งให้ฝ่าย HR เรียบร้อยแล้ว!
                  </div>
                </div>

                <div className="text-center space-y-2">
                  <div className="text-5xl">{primaryInfo.animalEmoji}</div>
                  <div className="text-sm font-bold text-slate-300">
                    {savedRecord.fullName}
                    {savedRecord.employeeId ? ` (${savedRecord.employeeId})` : ''}
                    {savedRecord.department ? ` · ${savedRecord.department}` : ''}
                  </div>
                  <h1
                    className="font-display text-2xl sm:text-3xl font-extrabold"
                    style={{ color: primaryInfo.color }}
                  >
                    {primaryInfo.title}
                  </h1>
                  <p className="text-base font-bold text-white">{primaryInfo.thaiTitle}</p>
                  <p className="text-sm text-slate-300">
                    สไตล์รอง: <span className="font-bold text-[#f4d0a4]">{secondaryInfo.animalEmoji} {secondaryInfo.title}</span>
                  </p>
                </div>

                {/* 4-Direction Bars */}
                <div className="rounded-2xl border border-white/15 bg-[#110711] p-4 space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#f4d0a4]">
                    สัดส่วนพลัง DISC 4 ทิศของคุณ
                  </div>
                  {DISC_DIMS.map((dim) => {
                    const info = DISC_STYLE_INFO[dim];
                    const pct = savedRecord.discPercent[dim] ?? 0;
                    const cnt = savedRecord.discCounts[dim] ?? 0;
                    return (
                      <div key={dim} className="space-y-1">
                        <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                          <span className="text-white">
                            {info.animalEmoji} {dim} — {info.animalThai}
                          </span>
                          <span className="tabular-nums text-slate-200">
                            {pct}% ({cnt} ข้อ)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, backgroundColor: info.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Strengths & Communication */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-white/15 bg-[#110711] p-4 space-y-2">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#06D6A0]">
                      จุดแข็งเด่นของคุณ
                    </div>
                    <ul className="space-y-1.5 text-sm text-slate-100 list-disc pl-4">
                      {primaryInfo.baseStrengths.slice(0, 4).map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl border border-white/15 bg-[#110711] p-4 space-y-2">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#38BDF8]">
                      สไตล์การสื่อสารที่ได้ผล
                    </div>
                    <ul className="space-y-1.5 text-sm text-slate-100 list-disc pl-4">
                      {primaryInfo.communicationGuide.slice(0, 4).map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="text-center text-xs text-slate-400">
                  คุณสามารถแคปหน้าจอนี้เก็บไว้ได้เลย ข้อมูลถูกบันทึกในระบบ HR แล้ว
                </div>
              </div>
            );
          })()}
        </div>
      </main>
    </div>
  );
};

const HrDiscDashboardView: React.FC<{
  brand: 'default' | 'tjk';
  onSwitchToTest: () => void;
}> = ({ brand, onSwitchToTest }) => {
  const isTjk = brand === 'tjk';
  const [data, setData] = useState<DiscSurveyResultsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [styleFilter, setStyleFilter] = useState<'ALL' | DiscDimension>('ALL');
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const testUrl = useMemo(() => {
    const path = isTjk ? '/disc-test_TJK' : '/disc-test';
    if (typeof window === 'undefined') return path;
    return `${window.location.origin}${path}`;
  }, [isTjk]);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/disc-survey/results', { cache: 'no-store' });
      const json = (await res.json().catch(() => null)) as DiscSurveyResultsResponse | null;
      if (!res.ok || !json?.ok) {
        throw new Error('ไม่สามารถโหลดข้อมูลผลแบบทดสอบ DISC ได้');
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchResults();
  }, [fetchResults]);

  useEffect(() => {
    QRCode.toDataURL(testUrl, { width: 260, margin: 2 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(null));
  }, [testUrl]);

  const filteredRecords = useMemo(() => {
    const records = data?.records ?? [];
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (styleFilter !== 'ALL' && r.primaryStyle !== styleFilter) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.employeeId.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q)
      );
    });
  }, [data, search, styleFilter]);

  const handleCopyTestLink = async () => {
    try {
      await navigator.clipboard.writeText(testUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDeleteRecord = async (record: DiscSurveyRecord) => {
    const label = `${record.fullName}${record.employeeId ? ` (${record.employeeId})` : ''}`;
    if (!window.confirm(`ยืนยันลบรายการของ "${label}" ออกจากฐานข้อมูล HR?`)) {
      return;
    }
    setDeletingId(record.id);
    setError(null);
    try {
      const res = await fetch(`/api/disc-survey/results/${encodeURIComponent(record.id)}`, {
        method: 'DELETE',
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'ไม่สามารถลบรายการได้');
      }
      await fetchResults();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการลบรายการ');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCsv = () => {
    const records = data?.records ?? [];
    const headers = [
      'ลำดับ',
      'รหัสพนักงาน',
      'ชื่อ-นามสกุล',
      'แผนก/สาขา',
      'สไตล์หลัก (Primary)',
      'คำอธิบายสไตล์',
      'สไตล์รอง (Secondary)',
      'D (ข้อ)',
      'I (ข้อ)',
      'S (ข้อ)',
      'C (ข้อ)',
      'D (%)',
      'I (%)',
      'S (%)',
      'C (%)',
      'จุดเด่น (Strengths)',
      'จุดพัฒนา (Development Areas)',
      'แนวทางการสื่อสารและโค้ช (HR Guide)',
      'คุณค่าหลัก (Core Value)',
      'เวลาที่ส่ง',
    ];
    const rows = records.map((r, idx) => {
      const pInfo = DISC_STYLE_INFO[r.primaryStyle];
      return [
        idx + 1,
        r.employeeId,
        r.fullName,
        r.department,
        r.primaryStyle,
        pInfo.title,
        r.secondaryStyle,
        r.discCounts.D,
        r.discCounts.I,
        r.discCounts.S,
        r.discCounts.C,
        `${r.discPercent.D}%`,
        `${r.discPercent.I}%`,
        `${r.discPercent.S}%`,
        `${r.discPercent.C}%`,
        pInfo.baseStrengths.map((s) => `• ${s}`).join(' | '),
        pInfo.limitations.map((l) => `• ${l}`).join(' | '),
        pInfo.communicationGuide.map((c) => `• ${c}`).join(' | '),
        pInfo.coreValue,
        formatThaiDateTime(r.submittedAt),
      ];
    });
    const csvContent =
      '\uFEFF' +
      [headers.map(escapeCsvCell).join(','), ...rows.map((row) => row.map(escapeCsvCell).join(','))].join(
        '\r\n'
      );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${isTjk ? 'TJK-HR-DISC-Results' : 'HR-DISC-Results'}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    const records = data?.records ?? [];
    const tableRows = records
      .map((r, idx) => {
        const pInfo = DISC_STYLE_INFO[r.primaryStyle];
        const strengthsHtml = pInfo.baseStrengths
          .map((s) => `• ${escapeHtml(s)}`)
          .join('<br/>');
        const devHtml = pInfo.limitations
          .map((l) => `• ${escapeHtml(l)}`)
          .join('<br/>');
        const guideHtml = pInfo.communicationGuide
          .map((c) => `• ${escapeHtml(c)}`)
          .join('<br/>');
        return `<tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td style="mso-number-format:'\\@';text-align:center;">${escapeHtml(r.employeeId)}</td>
          <td><b>${escapeHtml(r.fullName)}</b></td>
          <td>${escapeHtml(r.department)}</td>
          <td style="text-align:center;font-weight:bold;background:${pInfo.color}22;">${escapeHtml(r.primaryStyle)}</td>
          <td>${escapeHtml(pInfo.title)}</td>
          <td style="text-align:center;">${escapeHtml(r.secondaryStyle)}</td>
          <td style="text-align:center;">${r.discCounts.D}</td>
          <td style="text-align:center;">${r.discCounts.I}</td>
          <td style="text-align:center;">${r.discCounts.S}</td>
          <td style="text-align:center;">${r.discCounts.C}</td>
          <td style="text-align:center;">${r.discPercent.D}%</td>
          <td style="text-align:center;">${r.discPercent.I}%</td>
          <td style="text-align:center;">${r.discPercent.S}%</td>
          <td style="text-align:center;">${r.discPercent.C}%</td>
          <td style="background:#f0fdf4;">${strengthsHtml}</td>
          <td style="background:#fffbeb;">${devHtml}</td>
          <td style="background:#f0f9ff;">${guideHtml}</td>
          <td>${escapeHtml(pInfo.coreValue)}</td>
          <td style="mso-number-format:'\\@';white-space:nowrap;">${escapeHtml(formatThaiDateTime(r.submittedAt))}</td>
        </tr>`;
      })
      .join('');

    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8" />
        <style>
          body { font-family: 'Sarabun', 'Noto Sans Thai', Tahoma, sans-serif; font-size: 11pt; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
          th { background: #190c1a; color: #ffffff; font-weight: bold; text-align: center; white-space: nowrap; }
        </style>
      </head>
      <body>
        <h2 style="margin:0 0 6px 0;">${isTjk ? 'รายงานผลแบบทดสอบบุคลิกภาพ DISC 4 ทิศ — บริษัท ตั้งใจ กลการ (TJK)' : 'รายงานผลแบบทดสอบบุคลิกภาพ DISC 4 ทิศ (HR Analytics)'}</h2>
        <p style="margin:0 0 12px 0;color:#475569;">จำนวนผู้ส่งแบบทดสอบทั้งหมด: ${records.length} คน | ออกรายงานเมื่อ: ${escapeHtml(formatThaiDateTime(new Date().toISOString()))}</p>
        <table>
          <colgroup>
            <col style="width:45px;" /><col style="width:110px;" /><col style="width:180px;" /><col style="width:130px;" />
            <col style="width:70px;" /><col style="width:220px;" /><col style="width:70px;" />
            <col style="width:45px;" /><col style="width:45px;" /><col style="width:45px;" /><col style="width:45px;" />
            <col style="width:55px;" /><col style="width:55px;" /><col style="width:55px;" /><col style="width:55px;" />
            <col style="width:280px;" /><col style="width:280px;" /><col style="width:260px;" /><col style="width:180px;" /><col style="width:150px;" />
          </colgroup>
          <thead>
            <tr>
              <th>ลำดับ</th><th>รหัสพนักงาน</th><th>ชื่อ-นามสกุล</th><th>แผนก/สาขา</th>
              <th>สไตล์หลัก</th><th>คำอธิบายสไตล์</th><th>สไตล์รอง</th>
              <th>D</th><th>I</th><th>S</th><th>C</th>
              <th>D%</th><th>I%</th><th>S%</th><th>C%</th>
              <th>จุดเด่น (Strengths)</th><th>จุดพัฒนา (Development Areas)</th><th>แนวทางการสื่อสาร / โค้ช</th><th>คุณค่าหลัก</th><th>เวลาที่ส่ง</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </body>
    </html>`;

    const blob = new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${isTjk ? 'TJK-HR-DISC-Results' : 'HR-DISC-Results'}-${new Date().toISOString().slice(0, 10)}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    const records = filteredRecords;
    const printWin = window.open('', '_blank', 'width=1200,height=850');
    if (!printWin) {
      window.print();
      return;
    }

    const origin = window.location.origin;
    const summaryCards = DISC_DIMS.map((dim) => {
      const info = DISC_STYLE_INFO[dim];
      const cnt = dist[dim] ?? 0;
      const pct = totalCount > 0 ? Math.round((cnt / totalCount) * 100) : 0;
      return `<div class="kpi" style="border-top:4px solid ${info.color};">
        <div class="kpi-title" style="color:${info.color};">${info.animalEmoji} ${dim} · ${escapeHtml(info.animalThai)}</div>
        <div class="kpi-val">${cnt} <span class="kpi-sub">คน (${pct}%)</span></div>
      </div>`;
    }).join('');

    const rowsHtml = records
      .map((r, idx) => {
        const pInfo = DISC_STYLE_INFO[r.primaryStyle];
        const sInfo = DISC_STYLE_INFO[r.secondaryStyle];
        const strengthsList = pInfo.baseStrengths
          .map((s) => `<li>${escapeHtml(s)}</li>`)
          .join('');
        const devList = pInfo.limitations
          .map((l) => `<li>${escapeHtml(l)}</li>`)
          .join('');
        const guideList = pInfo.communicationGuide
          .slice(0, 3)
          .map((c) => `<li>${escapeHtml(c)}</li>`)
          .join('');
        return `<tr>
          <td class="num">${idx + 1}</td>
          <td class="emp">
            <div class="emp-name">${escapeHtml(r.fullName)}</div>
            <div class="emp-meta">รหัส: ${escapeHtml(r.employeeId || '-')} · ${escapeHtml(r.department || 'ไม่ระบุแผนก')}</div>
            <div class="emp-time">${escapeHtml(formatThaiDateTime(r.submittedAt))}</div>
          </td>
          <td class="style-cell">
            <span class="badge" style="background:${pInfo.color};">${pInfo.animalEmoji} ${r.primaryStyle} · ${escapeHtml(pInfo.animalThai)}</span>
            <div class="sec-style">รอง: ${sInfo.animalEmoji} ${r.secondaryStyle} (${escapeHtml(sInfo.animalThai)})</div>
            <div class="scores">D:${r.discPercent.D}% · I:${r.discPercent.I}% · S:${r.discPercent.S}% · C:${r.discPercent.C}%</div>
          </td>
          <td class="list-cell strengths"><ul>${strengthsList}</ul></td>
          <td class="list-cell dev"><ul>${devList}</ul></td>
          <td class="list-cell guide"><ul>${guideList}</ul></td>
        </tr>`;
      })
      .join('');

    const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>${isTjk ? 'รายงานผล DISC 4 ทิศ — ตั้งใจ กลการ (TJK)' : 'รายงานผล DISC 4 ทิศ (HR Report)'}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Noto Sans Thai', 'Sarabun', sans-serif;
      color: #0f172a;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 3px solid #190c1a;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img.tjk { height: 52px; width: 52px; object-fit: contain; border: 1px solid #e2e8f0; border-radius: 10px; padding: 3px; background: #fff; }
    .brand h1 { margin: 0; font-size: 18px; font-weight: 800; color: #190c1a; }
    .brand p { margin: 2px 0 0; font-size: 12px; color: #475569; }
    .meta { text-align: right; font-size: 11px; color: #475569; }
    .meta strong { color: #0f172a; font-size: 13px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 10px; padding: 8px 10px; background: #f8fafc; }
    .kpi-title { font-size: 11px; font-weight: 800; }
    .kpi-val { font-size: 20px; font-weight: 800; margin-top: 2px; color: #0f172a; }
    .kpi-sub { font-size: 11px; font-weight: 600; color: #475569; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    thead th {
      background: #190c1a;
      color: #ffffff;
      padding: 8px 7px;
      text-align: left;
      font-weight: 700;
      border: 1px solid #190c1a;
    }
    tbody td {
      border: 1px solid #cbd5e1;
      padding: 7px;
      vertical-align: top;
    }
    tbody tr { page-break-inside: avoid; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .num { text-align: center; font-weight: 700; width: 28px; color: #64748b; }
    .emp { width: 16%; }
    .emp-name { font-weight: 800; font-size: 12px; color: #0f172a; }
    .emp-meta { font-size: 10.5px; color: #334155; margin-top: 2px; }
    .emp-time { font-size: 9.5px; color: #64748b; margin-top: 2px; }
    .style-cell { width: 16%; }
    .badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 999px;
      color: #090d16;
      font-weight: 800;
      font-size: 11px;
    }
    .sec-style { font-size: 10.5px; font-weight: 700; color: #334155; margin-top: 4px; }
    .scores { font-size: 10px; color: #475569; margin-top: 3px; font-variant-numeric: tabular-nums; }
    .list-cell ul { margin: 0; padding-left: 15px; line-height: 1.45; }
    .list-cell li { margin-bottom: 2px; }
    .strengths { width: 23%; background: #f0fdf4 !important; }
    .dev { width: 22%; background: #fffbeb !important; }
    .guide { width: 20%; background: #f0f9ff !important; }
    .no-print-bar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 12px;
      padding: 10px 14px;
      background: #190c1a;
      color: #fff;
      border-radius: 10px;
    }
    .no-print-bar button {
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      font-family: inherit;
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
    }
    .btn-print { background: #06D6A0; color: #090D16; }
    .btn-close { background: #334155; color: #fff; }
    @media print { .no-print-bar { display: none; } }
  </style>
</head>
<body>
  <div class="no-print-bar">
    <button class="btn-print" onclick="window.print()">🖨️ พิมพ์ / บันทึกเป็น PDF</button>
    <button class="btn-close" onclick="window.close()">ปิดหน้าต่าง</button>
  </div>
  <div class="header">
    <div class="brand">
      ${isTjk ? `<img class="tjk" src="${origin}/assets/tjk-logo.png" alt="ตั้งใจ กลการ" />` : ''}
      <div>
        <h1>${isTjk ? 'รายงานสรุปผลแบบทดสอบ DISC 4 ทิศ (จุดเด่น & จุดพัฒนา) — บริษัท ตั้งใจ กลการ (TJK)' : 'รายงานสรุปผลแบบทดสอบ DISC 4 ทิศ (จุดเด่น & จุดพัฒนา) — ฝ่าย HR'}</h1>
        <p>ข้อมูลวิเคราะห์รายบุคคลสำหรับการพัฒนาบุคลากรและการสื่อสารในองค์กร · Powered by GI Intention</p>
      </div>
    </div>
    <div class="meta">
      <div><strong>ทั้งหมด ${records.length} คน</strong>${styleFilter !== 'ALL' ? ` (กรองสไตล์ ${styleFilter})` : ''}</div>
      <div>ออกรายงานเมื่อ: ${escapeHtml(formatThaiDateTime(new Date().toISOString()))}</div>
    </div>
  </div>
  <div class="kpi-grid">
    <div class="kpi" style="border-top:4px solid #190c1a;">
      <div class="kpi-title" style="color:#190c1a;">👥 ผู้ทำแบบทดสอบทั้งหมด</div>
      <div class="kpi-val">${totalCount} <span class="kpi-sub">คน</span></div>
    </div>
    ${summaryCards}
  </div>
  <table>
    <thead>
      <tr>
        <th style="text-align:center;">#</th>
        <th>พนักงาน / แผนก</th>
        <th>สไตล์ DISC หลัก &amp; รอง</th>
        <th>จุดเด่น (Strengths)</th>
        <th>จุดพัฒนา (Development Areas)</th>
        <th>แนวทางการสื่อสาร &amp; โค้ช</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="6" style="text-align:center;padding:24px;color:#64748b;">ยังไม่มีข้อมูลผู้ส่งแบบทดสอบ</td></tr>'}
    </tbody>
  </table>
  <script>
    window.addEventListener('load', function() {
      setTimeout(function() { window.print(); }, 400);
    });
  </script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  const totalCount = data?.totalCount ?? 0;
  const dist = data?.distribution ?? { D: 0, I: 0, S: 0, C: 0 };

  return (
    <div className="min-h-screen bg-[#0c050d] text-white">
      <header className="border-b border-[#f4d0a4]/20 bg-[#150816] px-4 py-4">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {isTjk && (
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1 shadow-md">
                <img
                  src="/assets/tjk-logo.png"
                  alt="ตั้งใจ กลการ"
                  className="h-full w-full object-contain"
                />
              </div>
            )}
            <img src="/assets/gi-intention-logo.png" alt="GI Intention" className="h-8 w-auto object-contain" />
            <div className="text-sm font-extrabold text-[#f4d0a4]">
              {isTjk ? 'ตั้งใจ กลการ (TJK) · HR DISC Dashboard & Export' : 'HR DISC Dashboard & Export'}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyTestLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#06D6A0]/50 bg-[#0a2920] px-3.5 py-2 text-xs sm:text-sm font-extrabold text-[#06D6A0] hover:brightness-110 cursor-pointer"
            >
              {copied ? <ClipboardCheck className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'คัดลอกลิงก์แล้ว!' : 'คัดลอกลิงก์แบบทดสอบ'}
            </button>
            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#38BDF8]/50 bg-[#0b2333] px-3.5 py-2 text-xs sm:text-sm font-extrabold text-[#38BDF8] hover:brightness-110 cursor-pointer"
            >
              <QrCode className="h-4 w-4" />
              QR Code
            </button>
            <button
              type="button"
              onClick={onSwitchToTest}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#190c1a] px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              ดูหน้าทำแบบทดสอบ
            </button>
            <button
              type="button"
              onClick={() => void fetchResults()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FFB703]/50 bg-[#2b1f05] px-3.5 py-2 text-xs sm:text-sm font-extrabold text-[#FFB703] hover:brightness-110 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              รีเฟรชสด
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {/* Share Link + QR Banner */}
        <div className="rounded-2xl border-2 border-[#f4d0a4]/30 bg-[#190c1a] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#f4d0a4]">
              ลิงก์ส่งให้พนักงานทำแบบทดสอบ DISC (บันทึกถาวรใน Cloudflare Storage)
            </div>
            <div className="font-mono text-sm sm:text-base font-bold text-[#06D6A0] break-all">
              {testUrl}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={totalCount === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#06D6A0] px-4 py-2.5 text-sm font-extrabold text-[#090D16] hover:brightness-110 disabled:opacity-40 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel (.xls)
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={totalCount === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-sm font-extrabold text-[#090D16] hover:brightness-110 disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              disabled={totalCount === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-[#110711] px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10 disabled:opacity-40 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              รายงาน PDF (จุดเด่น/จุดพัฒนา)
            </button>
          </div>
        </div>

        {showQr && qrDataUrl && (
          <div className="rounded-2xl border-2 border-[#38BDF8]/50 bg-[#190c1a] p-6 flex flex-col sm:flex-row items-center gap-6">
            <img
              src={qrDataUrl}
              alt="QR Code แบบทดสอบ DISC"
              className="h-52 w-52 rounded-2xl bg-white p-2 shadow-xl"
            />
            <div className="space-y-2 text-center sm:text-left">
              <h2 className="font-display text-2xl font-extrabold text-white">
                สแกนเพื่อทำแบบทดสอบ DISC 4 ทิศ
              </h2>
              <p className="text-sm text-slate-200 max-w-md">
                แสดง QR Code นี้บนจอใหญ่ หรือส่งลิงก์ให้พนักงานทำผ่านมือถือได้ทันที ใช้เวลา 1–2 นาที
                ข้อมูลจะบันทึกถาวรและอัปเดตเข้าตาราง HR ด้านล่างแบบเรียลไทม์
              </p>
              <div className="font-mono text-sm font-bold text-[#06D6A0]">{testUrl}</div>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-2xl border-2 border-[#f4d0a4]/35 bg-[#190c1a] p-4">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#f4d0a4]">
              <Users className="h-4 w-4" />
              ผู้ส่งแบบทดสอบทั้งหมด
            </div>
            <div className="mt-2 font-display text-3xl font-extrabold tabular-nums text-white">
              {totalCount} <span className="text-base font-bold text-slate-300">คน</span>
            </div>
          </div>

          {DISC_DIMS.map((dim) => {
            const info = DISC_STYLE_INFO[dim];
            const cnt = dist[dim] ?? 0;
            const pct = totalCount > 0 ? Math.round((cnt / totalCount) * 100) : 0;
            return (
              <div
                key={dim}
                className="rounded-2xl border-2 bg-[#190c1a] p-4"
                style={{ borderColor: `${info.color}66` }}
              >
                <div className="text-xs font-extrabold" style={{ color: info.color }}>
                  {info.animalEmoji} {dim} · {info.animalThai}
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="font-display text-3xl font-extrabold tabular-nums text-white">
                    {cnt}
                  </span>
                  <span className="text-sm font-extrabold tabular-nums text-slate-200">
                    {pct}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Filter & Table */}
        <div className="rounded-2xl border-2 border-[#f4d0a4]/30 bg-[#190c1a] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อ, รหัสพนักงาน, แผนก..."
                className="w-full rounded-xl border border-white/20 bg-[#110711] pl-10 pr-4 py-2.5 text-sm font-medium text-white placeholder-slate-400 focus:border-[#06D6A0] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'D', 'I', 'S', 'C'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStyleFilter(f)}
                  className={`rounded-xl px-3 py-2 text-xs font-extrabold transition cursor-pointer ${
                    styleFilter === f
                      ? 'bg-[#f4d0a4] text-[#090D16]'
                      : 'border border-white/15 bg-[#110711] text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {f === 'ALL' ? `ทั้งหมด (${totalCount})` : `${DISC_STYLE_INFO[f].animalEmoji} ${f} (${dist[f]})`}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[#FF4D6D]/60 bg-[#3a0d19] px-4 py-3 text-sm font-bold text-[#ffb3c1]">
              {error}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/15 text-xs uppercase tracking-wider text-[#f4d0a4]">
                  <th className="py-3 px-2">#</th>
                  <th className="py-3 px-2">รหัสพนักงาน</th>
                  <th className="py-3 px-2">ชื่อ-นามสกุล</th>
                  <th className="py-3 px-2">แผนก/สาขา</th>
                  <th className="py-3 px-2">สไตล์หลัก / รอง</th>
                  <th className="py-3 px-2 text-center">D / I / S / C</th>
                  <th className="py-3 px-2">จุดเด่น (Strengths)</th>
                  <th className="py-3 px-2">จุดพัฒนา (Development)</th>
                  <th className="py-3 px-2">เวลาที่ส่ง</th>
                  <th className="py-3 px-2 text-right print:hidden">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-slate-400">
                      {loading ? 'กำลังโหลดข้อมูล...' : 'ยังไม่มีข้อมูลผู้ส่งแบบทดสอบ'}
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((r, idx) => {
                    const pInfo = DISC_STYLE_INFO[r.primaryStyle];
                    return (
                      <tr key={r.id} className="hover:bg-white/5 align-top">
                        <td className="py-3 px-2 tabular-nums text-slate-400">{idx + 1}</td>
                        <td className="py-3 px-2 font-mono font-bold text-slate-200 whitespace-nowrap">
                          {r.employeeId || '-'}
                        </td>
                        <td className="py-3 px-2 font-bold text-white whitespace-nowrap">{r.fullName}</td>
                        <td className="py-3 px-2 text-slate-300 whitespace-nowrap">{r.department || '-'}</td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold text-[#090D16]"
                            style={{ backgroundColor: pInfo.color }}
                          >
                            {pInfo.animalEmoji} {r.primaryStyle} · {pInfo.animalThai}
                          </span>
                          <div className="mt-1 text-xs font-semibold text-slate-300">
                            รอง: {DISC_STYLE_INFO[r.secondaryStyle].animalEmoji} {r.secondaryStyle}
                          </div>
                        </td>
                        <td className="py-3 px-2 text-center font-mono text-xs tabular-nums text-slate-200 whitespace-nowrap">
                          {r.discCounts.D} / {r.discCounts.I} / {r.discCounts.S} / {r.discCounts.C}
                        </td>
                        <td className="py-3 px-2 min-w-[200px] max-w-[260px]">
                          <ul className="space-y-0.5 text-xs text-[#a7f3d0] list-disc pl-4">
                            {pInfo.baseStrengths.slice(0, 3).map((s) => (
                              <li key={s}>{s}</li>
                            ))}
                          </ul>
                        </td>
                        <td className="py-3 px-2 min-w-[200px] max-w-[260px]">
                          <ul className="space-y-0.5 text-xs text-[#fde68a] list-disc pl-4">
                            {pInfo.limitations.slice(0, 3).map((l) => (
                              <li key={l}>{l}</li>
                            ))}
                          </ul>
                        </td>
                        <td className="py-3 px-2 text-xs text-slate-300 whitespace-nowrap">
                          {formatThaiDateTime(r.submittedAt)}
                        </td>
                        <td className="py-3 px-2 text-right print:hidden">
                          <button
                            type="button"
                            disabled={deletingId === r.id}
                            onClick={() => void handleDeleteRecord(r)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#FF4D6D]/50 bg-[#3a0d19] px-2.5 py-1.5 text-xs font-extrabold text-[#ffb3c1] hover:bg-[#FF4D6D] hover:text-white disabled:opacity-40 transition cursor-pointer"
                            title="ลบรายการนี้"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {deletingId === r.id ? 'กำลังลบ...' : 'ลบ'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
};
