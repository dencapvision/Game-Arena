import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Loader2,
  Lock,
  Plus,
  Power,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
} from 'lucide-react';
import type { VoteState } from '../../data/mockContestants';
import {
  getStoredAuthToken,
  getStoredUser,
  loginController,
  type ControllerUser,
} from '../../services/authService';

interface HostControlTabProps {
  state: VoteState;
  onHostAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
  busy: boolean;
}

export const HostControlTab: React.FC<HostControlTabProps> = ({
  state,
  onHostAction,
  busy,
}) => {
  const [user, setUser] = useState<ControllerUser | null>(() =>
    getStoredAuthToken() ? getStoredUser() : null
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [titleDraft, setTitleDraft] = useState(state.title);
  const [nameDrafts, setNameDrafts] = useState<Record<number, string>>({});
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setTitleDraft(state.title);
  }, [state.title]);

  useEffect(() => {
    setNameDrafts((prev) => {
      const next = { ...prev };
      for (const c of state.contestants) {
        if (next[c.id] === undefined) {
          next[c.id] = c.name;
        }
      }
      return next;
    });
  }, [state.contestants]);

  const handleInlineLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const { user: loggedIn } = await loginController(email, password);
      setUser(loggedIn);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCopyVoteUrl = () => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/vote`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleSaveTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = titleDraft.trim();
    if (!clean) return;
    await onHostAction('set_title', { title: clean });
  };

  const handleSaveContestant = async (id: number) => {
    const clean = (nameDrafts[id] ?? '').trim();
    if (!clean) return;
    await onHostAction('update_contestant', { id, name: clean });
  };

  const handleAddContestant = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    await onHostAction('add_contestant', {
      name: clean,
      ...(newCode.trim() ? { code: newCode.trim() } : {}),
    });
    setNewName('');
    setNewCode('');
  };

  const handleResetVotes = async () => {
    const ok = window.confirm('ต้องการล้างคะแนนโหวตทั้งหมดให้เป็น 0 ใช่หรือไม่?');
    if (!ok) return;
    await onHostAction('reset_votes');
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-md hero-prism-bg rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#f4d0a4]/30 bg-[#5c244c]/70 px-3 py-1 text-xs font-bold text-[#f4d0a4]">
            <Lock className="h-3.5 w-3.5" />
            HOST / GM AUTHENTICATION
          </div>
          <h2 className="font-heading text-xl font-extrabold text-rose-gold">
            เข้าสู่ระบบเพื่อควบคุมการโหวต
          </h2>
          <p className="text-xs text-[#f8eff6]/70">
            ใช้บัญชี Game Master หรือทีมงานควบคุมเกมเพื่อเปิด-ปิดโหวต แก้ไขรายชื่อ และรีเซ็ตคะแนน
          </p>
        </div>

        <form onSubmit={handleInlineLogin} className="space-y-4">
          {authError && (
            <div className="rounded-xl border border-[#ff7597]/40 bg-[#ff7597]/15 px-3.5 py-2.5 text-xs font-medium text-[#ff7597]">
              {authError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#f4d0a4]">อีเมลผู้ควบคุม</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
              className="w-full min-h-[44px] rounded-xl border border-[rgba(244,208,164,0.18)] bg-[#110711] px-3.5 py-2 text-sm text-[#f8eff6] placeholder:text-[#f8eff6]/40 focus:border-[#f4d0a4] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#f4d0a4]">รหัสผ่าน</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="กรอกรหัสผ่าน"
              required
              className="w-full min-h-[44px] rounded-xl border border-[rgba(244,208,164,0.18)] bg-[#110711] px-3.5 py-2 text-sm text-[#f8eff6] placeholder:text-[#f8eff6]/40 focus:border-[#f4d0a4] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={authBusy}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full bar-gold-gradient px-5 py-2.5 text-sm font-extrabold text-[#110711] hover:brightness-105 disabled:opacity-50 cursor-pointer"
          >
            {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
            เข้าสู่ระบบ Host Control
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Sleek Plum Luxury Status & Voting Control Card */}
      <div className="hero-prism-bg rounded-3xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#f4d0a4]">
              <Shield className="h-3.5 w-3.5" />
              ควบคุมโดย: {user.name}
            </div>
            <h2 className="font-heading text-lg sm:text-xl font-extrabold text-rose-gold">
              Host Control Panel
            </h2>
            <p className="text-xs text-[#f8eff6]/70">
              คะแนนรวม {state.totalVotes.toLocaleString()} โหวต
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopyVoteUrl}
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(244,208,164,0.22)] bg-[#110711]/80 px-3 py-1.5 text-[11px] font-semibold text-[#f4d0a4] hover:bg-[#281628] cursor-pointer shrink-0"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedLink ? 'คัดลอกแล้ว' : 'ลิงก์ /vote'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busy || state.votingOpen}
            onClick={() => void onHostAction('toggle_open')}
            className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs sm:text-sm font-extrabold transition-all cursor-pointer disabled:opacity-50 ${
              state.votingOpen
                ? 'bar-gold-gradient text-[#110711] ring-2 ring-[#f4d0a4]/60'
                : 'border border-[rgba(244,208,164,0.2)] bg-[#110711]/70 text-[#f4d0a4] hover:bg-[#281628]'
            }`}
          >
            <Power className="h-4 w-4" />
            เปิดรับโหวตสด
          </button>

          <button
            type="button"
            disabled={busy || !state.votingOpen}
            onClick={() => void onHostAction('toggle_open')}
            className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2.5 text-xs sm:text-sm font-extrabold transition-all cursor-pointer disabled:opacity-50 ${
              !state.votingOpen
                ? 'bar-pink-gradient text-white ring-2 ring-[#ff7597]/60'
                : 'border border-[#ff7597]/35 bg-[#110711]/70 text-[#ff7597] hover:bg-[#ff7597]/15'
            }`}
          >
            <Power className="h-4 w-4" />
            ปิดรับโหวต
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleResetVotes()}
          className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#ff7597]/35 bg-[#110711]/75 px-4 py-2 text-xs sm:text-sm font-bold text-[#ff7597] hover:bg-[#ff7597]/15 cursor-pointer disabled:opacity-50"
        >
          <RotateCcw className="h-4 w-4" />
          รีเซ็ตคะแนนเสียงทั้งหมดเป็น 0
        </button>
      </div>

      {/* Edit Event Title */}
      <form
        onSubmit={handleSaveTitle}
        className="rounded-3xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-5 sm:p-6 space-y-3"
      >
        <label className="flex items-center gap-2 text-sm font-bold text-[#f4d0a4]">
          <Sparkles className="h-4 w-4" />
          หัวข้องานโหวต (Event Title)
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            placeholder="ชื่อกิจกรรมโหวต..."
            className="flex-1 min-h-[44px] rounded-xl border border-[rgba(244,208,164,0.18)] bg-[#110711] px-4 py-2 text-sm text-[#f8eff6] focus:border-[#f4d0a4] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !titleDraft.trim()}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bar-gold-gradient px-5 py-2 text-sm font-extrabold text-[#110711] hover:brightness-105 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Save className="h-4 w-4" />
            บันทึกหัวข้อ
          </button>
        </div>
      </form>

      {/* Edit Contestants & Add New */}
      <div className="rounded-3xl border border-[rgba(244,208,164,0.14)] bg-[#1d101d] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-lg font-extrabold flex items-center gap-2 text-[#f4d0a4]">
            <Edit3 className="h-4 w-4" />
            จัดการรายชื่อผู้เข้าประกวด ({state.contestants.length})
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {state.contestants.map((c) => {
            const draft = nameDrafts[c.id] ?? c.name;
            const changed = draft.trim() !== c.name;
            return (
              <div
                key={c.id}
                className="flex items-center gap-2 rounded-2xl border border-[rgba(244,208,164,0.14)] bg-[#110711] p-2.5"
              >
                <span className="rounded-lg bg-[#5c244c]/70 px-2.5 py-1.5 font-mono-num text-xs font-extrabold text-[#f4d0a4] shrink-0">
                  {c.code}
                </span>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) =>
                    setNameDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                  }
                  className="min-w-0 flex-1 rounded-lg border border-transparent bg-[#1d101d] px-3 py-1.5 text-sm text-[#f8eff6] focus:border-[#f4d0a4]/50 focus:outline-none"
                />
                <span className="font-mono-num text-xs text-[#f8eff6]/60 shrink-0 px-1">
                  {c.votes}
                </span>
                <button
                  type="button"
                  disabled={busy || !changed || !draft.trim()}
                  onClick={() => void handleSaveContestant(c.id)}
                  className="rounded-xl bar-gold-gradient px-3 py-1.5 text-xs font-extrabold text-[#110711] disabled:opacity-30 cursor-pointer shrink-0"
                >
                  บันทึก
                </button>
              </div>
            );
          })}
        </div>

        {/* Add Contestant */}
        <form
          onSubmit={handleAddContestant}
          className="pt-3 border-t border-[rgba(244,208,164,0.14)] flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="รหัส (เช่น 13)"
            maxLength={6}
            className="sm:w-28 min-h-[42px] rounded-xl border border-[rgba(244,208,164,0.18)] bg-[#110711] px-3 py-2 font-mono-num text-sm text-[#f8eff6] placeholder:text-[#f8eff6]/40 focus:border-[#f4d0a4] focus:outline-none"
          />
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="เพิ่มชื่อผู้เข้าประกวดใหม่..."
            className="flex-1 min-h-[42px] rounded-xl border border-[rgba(244,208,164,0.18)] bg-[#110711] px-3.5 py-2 text-sm text-[#f8eff6] placeholder:text-[#f8eff6]/40 focus:border-[#f4d0a4] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !newName.trim()}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-full bar-gold-gradient px-5 py-2 text-sm font-extrabold text-[#110711] hover:brightness-105 disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            เพิ่มผู้เข้าประกวด
          </button>
        </form>
      </div>
    </div>
  );
};

export default HostControlTab;
