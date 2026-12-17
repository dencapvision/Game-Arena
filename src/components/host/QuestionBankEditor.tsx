import React, { useEffect, useRef, useState } from 'react';
import { Check, Download, ImagePlus, Plus, RotateCcw, Save, Trash2, Upload, X } from 'lucide-react';
import {
  PHASE_META,
  type ArenaPhase,
  type ArenaQuestion,
  type DiscDimension,
  type VisualSceneId,
} from '../../shared/types';

type EditablePhase = Exclude<ArenaPhase, 'LOBBY' | 'CELEBRATE_REVEAL'>;

const VISUAL_SCENE_OPTIONS: Array<{ value: VisualSceneId; label: string }> = [
  { value: 'company_logo', label: 'โลโก้บริษัท (company_logo)' },
  { value: 'fruit_pineapple', label: 'ผลไม้/สับปะรด (fruit_pineapple)' },
  { value: 'wrench_tool', label: 'อุปกรณ์/ประแจ (wrench_tool)' },
  { value: 'motorcycles_5', label: 'มอเตอร์ไซค์ 5 คัน (motorcycles_5)' },
  { value: 'nokia_snake', label: 'เกมงู Nokia (nokia_snake)' },
  { value: 'hi5_profile', label: 'โปรไฟล์ Hi5 (hi5_profile)' },
  { value: 'memory_retro_6', label: 'ความจำของยุคเก่า 6 ชิ้น (memory_retro_6)' },
  { value: 'memory_items_12', label: 'ความจำสิ่งของ 12 ชิ้น (memory_items_12)' },
  { value: 'whats_wrong_2', label: 'จับผิดภาพหาย 2 อย่าง (whats_wrong_2)' },
  { value: 'wooden_shelf_jars', label: 'ชั้นไม้โหลแก้ว (wooden_shelf_jars)' },
  { value: 'office_anomaly', label: 'จับผิดออฟฟิศ (office_anomaly)' },
  { value: 'meeting_puzzle', label: 'ห้องประชุม (meeting_puzzle)' },
  { value: 'rocket_sequence', label: 'ลำดับจรวด (rocket_sequence)' },
];

const DISC_WEIGHT_META: Record<
  DiscDimension,
  { label: string; color: string }
> = {
  D: { label: '🐂 D — THE BOSS : กระทิง Dominance', color: '#FF4D6D' },
  I: { label: '🦅 I — THE SOCIAL STAR : อินทรีย์ Influence', color: '#FFB703' },
  S: { label: '🐭 S — THE TEAM PLAYER : หนู Steadiness', color: '#06D6A0' },
  C: { label: '🐻 C — THE MASTER MIND : หมี Conscientiousness', color: '#38BDF8' },
};

const PHASE_TABS: Array<{ id: EditablePhase; label: string }> = [
  { id: 'WARMUP', label: 'Warm-up' },
  { id: 'DISC_TEST', label: 'DISC Test' },
  { id: 'SPEED_BATTLE', label: 'Speed Battle' },
  { id: 'CRAZY_CHOICE', label: 'Crazy Choice' },
  { id: 'CHALLENGE_MODE', label: 'Challenge' },
  { id: 'LUCKY_DRAW', label: '05A · เกมส์วัดดวง ใบแดง/ดำ' },
  { id: 'POSE_GAME', label: '05B · ท่าไหนใช่เลย!' },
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

  useEffect(() => {
    setDraft(questions);
  }, [questions]);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'info' | 'success' | 'error' } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const phaseQuestions = draft.filter((q) => q.phase === activePhase);

  const updateQuestion = (id: string, patch: Partial<ArenaQuestion>) => {
    setDraft((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
    setStatusMsg(null);
  };

  const uploadImageFile = (
    key: string,
    file: File,
    onSuccess: (url: string) => void
  ) => {
    if (!file.type.startsWith('image/')) {
      setStatusMsg({
        text: 'กรุณาเลือกไฟล์รูปภาพเท่านั้น (PNG, JPG, WebP, SVG)',
        tone: 'error',
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatusMsg({ text: 'ไฟล์รูปภาพต้องมีขนาดไม่เกิน 5MB', tone: 'error' });
      return;
    }
    setUploadingKey(key);
    setStatusMsg(null);
    const reader = new FileReader();
    reader.onerror = () => {
      setUploadingKey(null);
      setStatusMsg({ text: 'ไม่สามารถอ่านไฟล์รูปภาพได้', tone: 'error' });
    };
    reader.onload = async () => {
      try {
        const res = await fetch('/api/media/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dataUrl: String(reader.result),
            filename: file.name,
            folder: 'media',
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.url) {
          throw new Error(data.error || 'อัปโหลดรูปภาพไม่สำเร็จ');
        }
        onSuccess(data.url as string);
        setStatusMsg({
          text: 'อัปโหลดรูปภาพสำเร็จ — กดปุ่ม "บันทึกชุดคำถาม" เพื่ออัปเดตห้องสด',
          tone: 'success',
        });
      } catch (err) {
        setStatusMsg({
          text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ',
          tone: 'error',
        });
      } finally {
        setUploadingKey(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const updateOption = (
    qId: string,
    optId: string,
    patch: { label?: string; emoji?: string; imageUrl?: string; discWeight?: DiscDimension }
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
    setStatusMsg({
      text: 'เพิ่มคำถามใหม่แล้ว — กดปุ่ม "บันทึกชุดคำถาม" เพื่ออัปเดตห้องสด',
      tone: 'info',
    });
  };

  const handleDeleteQuestion = (id: string) => {
    setDraft((prev) => prev.filter((q) => q.id !== id));
    setStatusMsg({
      text: 'ลบคำถามแล้ว — กดปุ่ม "บันทึกชุดคำถาม" เพื่อยืนยัน',
      tone: 'info',
    });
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
      setStatusMsg({
        text: 'บันทึกชุดคำถามเรียบร้อยแล้ว! มีผลกับห้องสดทันที',
        tone: 'success',
      });
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก',
        tone: 'error',
      });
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
      setStatusMsg({
        text: 'คืนค่าโจทย์มาตรฐาน 90 นาทีเรียบร้อยแล้ว',
        tone: 'success',
      });
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'เกิดข้อผิดพลาด',
        tone: 'error',
      });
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
        setStatusMsg({
          text: 'นำเข้าไฟล์คำถามแล้ว — กด "บันทึกชุดคำถาม" เพื่ออัปเดตห้องสด',
          tone: 'info',
        });
      } catch {
        setStatusMsg({
          text: 'ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบรูปแบบ',
          tone: 'error',
        });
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
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            statusMsg.tone === 'success'
              ? 'border-[#06D6A0]/40 bg-[#06D6A0]/15 text-[#06D6A0]'
              : statusMsg.tone === 'error'
              ? 'border-[#FF4D6D]/40 bg-[#FF4D6D]/15 text-[#FF8FA3]'
              : 'border-[#00E5FF]/30 bg-[#00E5FF]/10 text-[#00E5FF]'
          }`}
        >
          {statusMsg.tone === 'success' && <Check className="h-4 w-4 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Question Cards List */}
      <div className="space-y-4">
        {phaseQuestions.map((q, qIdx) => {
          const qPhaseMeta = PHASE_META[q.phase];
          const hasDiscSignal =
            Boolean(q.discContext) || q.options.some((o) => Boolean(o.discWeight));
          return (
          <div
            key={q.id}
            className="rounded-2xl border border-white/10 bg-[#121A2B] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono-num text-sm font-bold text-[#00E5FF]">
                  #{qIdx + 1}
                </span>
                <span
                  className="rounded-md border px-2 py-0.5 text-[10px] font-bold"
                  style={{
                    borderColor: `${qPhaseMeta.accent}55`,
                    backgroundColor: `${qPhaseMeta.accent}1A`,
                    color: qPhaseMeta.accent,
                  }}
                >
                  {qPhaseMeta.step} · {qPhaseMeta.label}
                </span>
                {hasDiscSignal && (
                  <span className="rounded-md border border-[#9B5DE5]/40 bg-[#9B5DE5]/15 px-2 py-0.5 text-[10px] font-bold text-[#D8B4FE]">
                    Hybrid DISC
                  </span>
                )}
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  รูปแบบการตอบ (Input Mode)
                </label>
                <select
                  value={q.inputMode ?? 'choice'}
                  onChange={(e) =>
                    updateQuestion(q.id, {
                      inputMode: e.target.value as 'choice' | 'word_cloud' | 'text',
                    })
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3 py-1.5 text-xs text-slate-200 focus:border-[#00E5FF] focus:outline-none"
                >
                  <option value="choice">ตัวเลือก (Choice)</option>
                  <option value="word_cloud">Word Cloud (พิมพ์คำสั้นขึ้นจอ)</option>
                  <option value="text">ข้อความอิสระ (Free Text)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  ภาพประกอบสำเร็จรูป (Visual Scene)
                </label>
                <select
                  value={q.visualSceneId ?? ''}
                  onChange={(e) =>
                    updateQuestion(q.id, {
                      visualSceneId: (e.target.value || undefined) as VisualSceneId | undefined,
                    })
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3 py-1.5 text-xs text-slate-200 focus:border-[#00E5FF] focus:outline-none"
                >
                  <option value="">— ไม่มีภาพสำเร็จรูป —</option>
                  {VISUAL_SCENE_OPTIONS.map((sc) => (
                    <option key={sc.value} value={sc.value}>
                      {sc.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="block text-[11px] text-slate-400">
                  รูปภาพโจทย์ทายภาพ (Image URL หรืออัพโหลดรูปภาพ)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={q.imageUrl ?? ''}
                    onChange={(e) =>
                      updateQuestion(q.id, { imageUrl: e.target.value.trim() || undefined })
                    }
                    placeholder="https://.../logo.png หรือ /api/media/..."
                    className="flex-1 min-w-0 rounded-xl border border-white/10 bg-[#090D16] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-[#00E5FF] focus:outline-none"
                  />
                  <label
                    className={`inline-flex items-center gap-1.5 rounded-xl bg-[#00E5FF] px-3.5 py-2 text-xs font-extrabold text-[#090D16] hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer ${
                      uploadingKey === `q:${q.id}` ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {uploadingKey === `q:${q.id}` ? 'กำลังอัปโหลด...' : 'อัพโหลดรูปภาพ'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingKey === `q:${q.id}`}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          uploadImageFile(`q:${q.id}`, file, (url) =>
                            updateQuestion(q.id, { imageUrl: url })
                          );
                        }
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                {q.imageUrl && (
                  <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#090D16]/80 p-2.5">
                    <img
                      src={q.imageUrl}
                      alt="ตัวอย่างรูปภาพโจทย์"
                      className="h-16 w-24 rounded-lg object-cover border border-white/10 bg-black/40 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-semibold text-[#06D6A0]">
                        พร้อมแสดงบนจอใหญ่ &amp; มือถือ
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">{q.imageUrl}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateQuestion(q.id, { imageUrl: undefined })}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FF4D6D]/30 bg-[#FF4D6D]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#FF8FA3] hover:bg-[#FF4D6D]/20 cursor-pointer shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                      ลบรูป
                    </button>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  ลิงก์วิดีโอ / เสียง (Video URL — เช่น ทายชื่อเพลง MP4)
                </label>
                <input
                  type="text"
                  value={q.videoUrl ?? ''}
                  onChange={(e) =>
                    updateQuestion(q.id, { videoUrl: e.target.value.trim() || undefined })
                  }
                  placeholder="/game-media/guess-song.mp4 หรือ https://..."
                  className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:border-[#00E5FF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                บริบทสัญญาณ Hybrid DISC (ไม่บังคับ — แสดงให้วิทยากรเห็นว่าข้อนี้วัดพฤติกรรมใด)
              </label>
              <input
                type="text"
                value={q.discContext ?? ''}
                onChange={(e) =>
                  updateQuestion(q.id, { discContext: e.target.value || undefined })
                }
                placeholder="เช่น การตัดสินใจภายใต้แรงกดดัน หรือ กล้าเสี่ยง vs รักษาความมั่นคง"
                className="w-full rounded-xl border border-white/10 bg-[#090D16] px-3.5 py-1.5 text-xs text-slate-300 placeholder:text-slate-600 focus:border-[#9B5DE5] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {q.options.map((opt) => {
                const isCorrect = q.correctOptionId === opt.id;
                const weightMeta = opt.discWeight ? DISC_WEIGHT_META[opt.discWeight] : null;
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
                      className="flex-1 min-w-0 bg-transparent text-sm text-white focus:outline-none"
                    />
                    {opt.imageUrl ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <img
                          src={opt.imageUrl}
                          alt={opt.label}
                          className="h-7 w-7 rounded-md object-cover border border-white/15"
                        />
                        <button
                          type="button"
                          onClick={() => updateOption(q.id, opt.id, { imageUrl: undefined })}
                          className="rounded-md p-1 text-slate-400 hover:bg-[#FF4D6D]/15 hover:text-[#FF8FA3] cursor-pointer"
                          title="ลบรูปตัวเลือก"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <label
                        className={`inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:border-[#00E5FF]/50 hover:text-[#00E5FF] cursor-pointer shrink-0 ${
                          uploadingKey === `opt:${q.id}:${opt.id}`
                            ? 'opacity-50 pointer-events-none'
                            : ''
                        }`}
                        title="อัพโหลดรูปสำหรับตัวเลือกนี้"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingKey === `opt:${q.id}:${opt.id}`}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              uploadImageFile(`opt:${q.id}:${opt.id}`, file, (url) =>
                                updateOption(q.id, opt.id, { imageUrl: url })
                              );
                            }
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                    )}
                    <select
                      value={opt.discWeight ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateOption(q.id, opt.id, {
                          discWeight: val ? (val as DiscDimension) : undefined,
                        });
                      }}
                      aria-label={`น้ำหนัก DISC ของตัวเลือก ${opt.label}`}
                      className="rounded-md border bg-[#121A2B] px-2 py-1 text-[11px] font-bold shrink-0 focus:outline-none"
                      style={{
                        borderColor: weightMeta ? `${weightMeta.color}66` : 'rgba(255,255,255,0.15)',
                        color: weightMeta ? weightMeta.color : '#94a3b8',
                      }}
                    >
                      <option value="">— DISC</option>
                      <option value="D">{DISC_WEIGHT_META.D.label}</option>
                      <option value="I">{DISC_WEIGHT_META.I.label}</option>
                      <option value="S">{DISC_WEIGHT_META.S.label}</option>
                      <option value="C">{DISC_WEIGHT_META.C.label}</option>
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
};
