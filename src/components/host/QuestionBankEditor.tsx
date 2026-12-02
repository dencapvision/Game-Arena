import React, { useRef, useState } from 'react';
import { Download, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import type { ArenaPhase, ArenaQuestion, DiscDimension } from '../../shared/types';

type EditablePhase = Exclude<ArenaPhase, 'LOBBY' | 'CELEBRATE_REVEAL'>;

const PHASE_TABS: Array<{ id: EditablePhase; label: string }> = [
  { id: 'WARMUP', label: 'Warm-up' },
  { id: 'DISC_TEST', label: 'DISC Test' },
  { id: 'SPEED_BATTLE', label: 'Speed Battle' },
  { id: 'CRAZY_CHOICE', label: 'Crazy Choice' },
  { id: 'CHALLENGE_MODE', label: 'Challenge' },
  { id: 'FINAL_BATTLE', label: 'Final Battle' },
];

interface QuestionBankEditorProps {
  roomId: string;
  questions: ArenaQuestion[];
  onQuestionsUpdated: (next: ArenaQuestion[]) => void;
}

export const QuestionBankEditor: React.FC<QuestionBankEditorProps> = ({
  roomId,
  questions,
  onQuestionsUpdated,
}) => {
  const [activePhase, setActivePhase] = useState<EditablePhase>('SPEED_BATTLE');
  const [draft, setDraft] = useState<ArenaQuestion[]>(questions);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const phaseQuestions = draft.filter((q) => q.phase === activePhase);

  const updateQuestion = (id: string, patch: Partial<ArenaQuestion>) => {
    setDraft((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
    setStatusMsg(null);
  };

  const updateOption = (
    qId: string,
    optId: string,
    patch: { label?: string; emoji?: string; discWeight?: DiscDimension }
  ) => {
    setDraft((prev) =>
      prev.map((q) =>
        q.id === qId
          ? {
              ...q,
              options: q.options.map((o) => (o.id === optId ? { ...o, ...patch } : o)),
            }
          : q
      )
    );
    setStatusMsg(null);
  };

  const handleAddQuestion = () => {
    const newQ: ArenaQuestion = {
      id: `custom_${Date.now().toString(36)}`,
      phase: activePhase,
      category:
        activePhase === 'DISC_TEST'
          ? 'DISC Fun Test'
          : activePhase === 'CRAZY_CHOICE'
          ? 'Crazy Choice'
          : activePhase === 'FINAL_BATTLE'
          ? 'Final Battle'
          : 'Custom Question',
      prompt: 'พิมพ์คำถามใหม่ที่นี่...',
      subtitle: '',
      timeLimitSec: 15,
      pointsBase: activePhase === 'FINAL_BATTLE' ? 1200 : 600,
      correctOptionId:
        activePhase === 'SPEED_BATTLE' ||
        activePhase === 'CHALLENGE_MODE' ||
        activePhase === 'FINAL_BATTLE'
          ? 'a'
          : undefined,
      minorityBonus: activePhase === 'CRAZY_CHOICE' ? false : undefined,
      options: [
        { id: 'a', label: 'ตัวเลือก A', discWeight: activePhase === 'DISC_TEST' ? 'D' : undefined },
        { id: 'b', label: 'ตัวเลือก B', discWeight: activePhase === 'DISC_TEST' ? 'I' : undefined },
        { id: 'c', label: 'ตัวเลือก C', discWeight: activePhase === 'DISC_TEST' ? 'S' : undefined },
        { id: 'd', label: 'ตัวเลือก D', discWeight: activePhase === 'DISC_TEST' ? 'C' : undefined },
      ],
    };
    setDraft((prev) => [...prev, newQ]);
    setStatusMsg('เพิ่มคำถามใหม่แล้ว — กดปุ่ม "บันทึกชุดคำถาม" เพื่ออัปเดตห้องสด');
  };

  const handleDeleteQuestion = (id: string) => {
    setDraft((prev) => prev.filter((q) => q.id !== id));
    setStatusMsg('ลบคำถามแล้ว — กดปุ่ม "บันทึกชุดคำถาม" เพื่อยืนยัน');
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/questions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questions: draft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ');
      onQuestionsUpdated(data.questions as ArenaQuestion[]);
      setStatusMsg('บันทึกชุดคำถามเรียบร้อยแล้ว! มีผลกับห้องสดทันที');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`/api/rooms/${roomId}/questions/reset`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'รีเซ็ตไม่สำเร็จ');
      setDraft(data.questions as ArenaQuestion[]);
      onQuestionsUpdated(data.questions as ArenaQuestion[]);
      setStatusMsg('คืนค่าโจทย์มาตรฐาน 90 นาทีเรียบร้อยแล้ว');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `game-arena-questions-${roomId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error('รูปแบบไฟล์ไม่ถูกต้อง');
        setDraft(parsed as ArenaQuestion[]);
        setStatusMsg('นำเข้าไฟล์คำถามแล้ว — กด "บันทึกชุดคำถาม" เพื่ออัปเดตห้องสด');
      } catch {
        setStatusMsg('ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบรูปแบบ');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Phase filter bar + actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#090D16] p-1 border border-white/10">
          {PHASE_TABS.map((tab) => {
            const count = draft.filter((q) => q.phase === tab.id).length;
            const active = activePhase === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActivePhase(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#00E5FF] text-[#090D16]'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddQuestion}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            เพิ่มข้อใหม่
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            disabled={saving}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            คืนค่าเริ่มต้น
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#06D6A0] px-4 py-2 text-xs font-bold text-[#090D16] hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'กำลังบันทึก...' : 'บันทึกชุดคำถาม'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-4 py-2.5 text-xs font-semibold text-[#00E5FF]">
          {statusMsg}
        </div>
      )}

      {/* Question Cards List */}
      <div className="space-y-4">
        {phaseQuestions.map((q, qIdx) => (
          <div
            key={q.id}
            className="rounded-2xl border border-white/10 bg-[#121A2B] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="font-mono-num text-sm font-bold text-[#00E5FF]">
                  #{qIdx + 1}
                </span>
                <input
                  type="text"
                  value={q.category}
                  onChange={(e) => updateQuestion(q.id, { category: e.target.value })}
                  className="rounded-lg border border-white/10 bg-[#090D16] px-3 py-1 text-xs text-slate-200 focus:border-[#00E5FF] focus:outline-none"
                  placeholder="หมวดหมู่"
                />
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs text-slate-400">
                  เวลา(วิ)
                  <input
                    type="number"
                    min={5}
                    max={90}
                    value={q.timeLimitSec}
                    onChange={(e) =>
                      updateQuestion(q.id, { timeLimitSec: Math.max(5, Number(e.target.value)) })
                    }
                    className="w-16 rounded-lg border border-white/10 bg-[#090D16] px-2 py-1 text-xs font-mono-num text-white"
                  />
                </label>

                {activePhase === 'CRAZY_CHOICE' && (
                  <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(q.minorityBonus)}
                      onChange={(e) =>
                        updateQuestion(q.id, { minorityBonus: e.target.checked })
                      }
                    />
                    โบนัสเสียงส่วนน้อย
                  </label>
                )}

                <button
                  type="button"
                  onClick={() => handleDeleteQuestion(q.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-[#FF4D6D]/15 hover:text-[#FF4D6D] cursor-pointer"
                  aria-label="ลบคำถาม"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">คำถามหลัก</label>
                <input
                  type="text"
                  value={q.prompt}
                  onChange={(e) => updateQuestion(q.id, { prompt: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3.5 py-2 text-sm text-white focus:border-[#00E5FF] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">คำอธิบายเสริม / คำใบ้</label>
                <input
                  type="text"
                  value={q.subtitle ?? ''}
                  onChange={(e) => updateQuestion(q.id, { subtitle: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3.5 py-2 text-sm text-slate-300 focus:border-[#00E5FF] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {q.options.map((opt) => {
                const isCorrect = q.correctOptionId === opt.id;
                return (
                  <div
                    key={opt.id}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                      isCorrect
                        ? 'border-[#06D6A0]/60 bg-[#06D6A0]/10'
                        : 'border-white/10 bg-[#090D16]'
                    }`}
                  >
                    {(activePhase === 'SPEED_BATTLE' ||
                      activePhase === 'CHALLENGE_MODE' ||
                      activePhase === 'FINAL_BATTLE') && (
                      <input
                        type="radio"
                        name={`correct-${q.id}`}
                        checked={isCorrect}
                        onChange={() => updateQuestion(q.id, { correctOptionId: opt.id })}
                        title="ตั้งเป็นคำตอบที่ถูกต้อง"
                      />
                    )}
                    <input
                      type="text"
                      value={opt.label}
                      onChange={(e) => updateOption(q.id, opt.id, { label: e.target.value })}
                      className="flex-1 bg-transparent text-sm text-white focus:outline-none"
                    />
                    {activePhase === 'DISC_TEST' && (
                      <select
                        value={opt.discWeight ?? 'D'}
                        onChange={(e) =>
                          updateOption(q.id, opt.id, {
                            discWeight: e.target.value as DiscDimension,
                          })
                        }
                        className="rounded-md border border-white/15 bg-[#121A2B] px-2 py-1 text-xs font-bold text-[#00E5FF]"
                      >
                        <option value="D">D</option>
                        <option value="I">I</option>
                        <option value="S">S</option>
                        <option value="C">C</option>
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
