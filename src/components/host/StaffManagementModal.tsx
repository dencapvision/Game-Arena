import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import {
  ROLE_META,
  createStaff,
  deleteStaff,
  listStaff,
  updateStaff,
  type ControllerRole,
  type ControllerUser,
} from '../../services/authService';

interface StaffManagementModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: ControllerUser;
  theme?: 'dark' | 'soft-focus';
}

const ASSIGNABLE_ROLES: Array<Exclude<ControllerRole, 'GAME_MASTER'>> = [
  'CO_HOST',
  'MODERATOR',
  'STAGE_CONTROL',
];

function generateStaffPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export const StaffManagementModal: React.FC<StaffManagementModalProps> = ({
  open,
  onClose,
  currentUser,
  theme = 'dark',
}) => {
  const isSoft = theme === 'soft-focus';
  const [staff, setStaff] = useState<ControllerUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add staff form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<Exclude<ControllerRole, 'GAME_MASTER'>>('CO_HOST');
  const [submitting, setSubmitting] = useState(false);

  // Row actions
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Newly created credentials banner
  const [lastCreated, setLastCreated] = useState<{
    name: string;
    email: string;
    password: string;
    role: ControllerRole;
  } | null>(null);

  const loginUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?host=login` : '/?host=login';

  const loadStaff = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listStaff();
      setStaff(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อทีมงานได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    loadStaff();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password.trim()) {
      setError('กรุณากรอกชื่อ อีเมล และรหัสผ่านให้ครบถ้วน');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await createStaff({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        permissions: ROLE_META[role].defaultPermissions,
      });
      setStaff((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      setLastCreated({
        name: created.name,
        email: created.email,
        password,
        role: created.role,
      });
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเพิ่มทีมงานได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (member: ControllerUser) => {
    setBusyId(member.id);
    setError(null);
    try {
      const updated = await updateStaff(member.id, { active: !member.active });
      setStaff((prev) => prev.map((item) => (item.id === member.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะทีมงานได้');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await deleteStaff(id);
      setStaff((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถลบทีมงานได้');
    } finally {
      setBusyId(null);
    }
  };

  const nonMasterStaff = staff.filter((m) => m.id !== currentUser.id);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center backdrop-blur-md p-4 ${
        isSoft ? 'bg-[#252622]/45' : 'bg-black/75'
      }`}
      style={
        isSoft
          ? { fontFamily: "'Noto Sans Thai', 'IBM Plex Sans Thai', system-ui, sans-serif" }
          : undefined
      }
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col ${
          isSoft
            ? 'rounded-[1.75rem] border border-[#d6d3cc] bg-[#f3f0eb] text-[#252622]'
            : 'rounded-3xl border border-white/15 bg-[#0D1424]/95 text-slate-50'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between gap-4 border-b px-6 py-4 ${
            isSoft
              ? 'border-[#d6d3cc] bg-[#ffffff]'
              : 'border-white/10 bg-white/[0.02]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-2xl shrink-0 ${
                isSoft
                  ? 'bg-[#ffd05a] text-[#30280e]'
                  : 'bg-[#FFB703]/15 border border-[#FFB703]/30 text-[#FFB703]'
              }`}
            >
              <Shield className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                className={`font-display text-lg font-extrabold truncate ${
                  isSoft ? 'text-[#252622]' : 'text-white'
                }`}
              >
                จัดการทีมงานควบคุมเกม (Staff Management)
              </h2>
              <p className={`text-xs truncate ${isSoft ? 'text-[#62635d]' : 'text-slate-400'}`}>
                สิทธิ์เฉพาะ Game Master · {currentUser.name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => copyText(loginUrl, 'login-link')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                isSoft
                  ? 'border-[#d6d3cc] bg-[#eae6df] text-[#252622] hover:bg-[#dcecf2]'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              {copiedKey === 'login-link' ? (
                <Check className={`h-3.5 w-3.5 ${isSoft ? 'text-[#28633c]' : 'text-[#06D6A0]'}`} />
              ) : (
                <Link2 className={`h-3.5 w-3.5 ${isSoft ? 'text-[#285542]' : 'text-[#00E5FF]'}`} />
              )}
              {copiedKey === 'login-link' ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์เข้าสู่ระบบ'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`flex h-9 w-9 items-center justify-center rounded-full border cursor-pointer ${
                isSoft
                  ? 'border-[#d6d3cc] bg-[#ffffff] text-[#62635d] hover:bg-[#eae6df] hover:text-[#252622]'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
              aria-label="ปิดหน้าต่าง"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs font-medium ${
                isSoft
                  ? 'border-[#a63030]/30 bg-[#f4dfdc] text-[#a63030]'
                  : 'border-[#FF4D6D]/30 bg-[#FF4D6D]/10 text-[#FF8FA3]'
              }`}
            >
              {error}
            </div>
          )}

          {lastCreated && (
            <div
              className={`rounded-2xl border p-4 space-y-2.5 ${
                isSoft
                  ? 'border-[#28633c]/25 bg-[#deebda]'
                  : 'border-[#06D6A0]/35 bg-[#06D6A0]/10'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className={`text-xs font-bold ${isSoft ? 'text-[#28633c]' : 'text-[#06D6A0]'}`}>
                  สร้างบัญชีทีมงานสำเร็จ: {lastCreated.name} ({ROLE_META[lastCreated.role].shortLabel})
                </div>
                <button
                  type="button"
                  onClick={() => setLastCreated(null)}
                  className={`text-xs cursor-pointer ${
                    isSoft ? 'text-[#62635d] hover:text-[#252622]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  ซ่อน
                </button>
              </div>
              <div
                className={`rounded-xl border p-3 text-xs font-mono-num space-y-1 ${
                  isSoft
                    ? 'bg-[#ffffff] border-[#d6d3cc] text-[#252622]'
                    : 'bg-[#090D16]/70 border-white/10 text-slate-200'
                }`}
              >
                <div>ลิงก์: {loginUrl}</div>
                <div>อีเมล: {lastCreated.email}</div>
                <div>รหัสผ่าน: {lastCreated.password}</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    `Game Arena Host Login\nลิงก์: ${loginUrl}\nบทบาท: ${ROLE_META[lastCreated.role].shortLabel}\nอีเมล: ${lastCreated.email}\nรหัสผ่าน: ${lastCreated.password}`,
                    'new-creds'
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold hover:opacity-90 cursor-pointer ${
                  isSoft ? 'bg-[#ffd05a] text-[#30280e]' : 'bg-[#06D6A0] text-[#090D16]'
                }`}
              >
                {copiedKey === 'new-creds' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedKey === 'new-creds'
                  ? 'คัดลอกข้อมูลส่งให้ทีมงานแล้ว!'
                  : 'คัดลอกข้อมูลเข้าสู่ระบบ + ลิงก์'}
              </button>
            </div>
          )}

          {/* Add Staff Form */}
          <form
            onSubmit={handleCreateStaff}
            className={`border p-5 space-y-4 ${
              isSoft
                ? 'rounded-[1.5rem] border-[#d6d3cc] bg-[#ffffff]'
                : 'rounded-2xl border-white/10 bg-[#121A2B]/80'
            }`}
          >
            <div className={`flex items-center gap-2 text-sm font-bold ${isSoft ? 'text-[#252622]' : 'text-white'}`}>
              <UserPlus className={`h-4 w-4 ${isSoft ? 'text-[#285542]' : 'text-[#00E5FF]'}`} />
              เพิ่มทีมงานควบคุมเกมใหม่
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={`block text-[11px] font-semibold mb-1.5 ${isSoft ? 'text-[#252622]' : 'text-slate-300'}`}>
                  ชื่อ-นามสกุล / ชื่อเล่น
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="เช่น โค้ชมินท์ (Co-Host)"
                  className={`w-full rounded-[1rem] border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isSoft
                      ? 'border-[#d6d3cc] bg-[#ffffff] text-[#252622] placeholder:text-[#62635d]/60 focus:border-[#285542]'
                      : 'border-white/10 bg-[#090D16] text-white placeholder:text-slate-500 focus:border-[#00E5FF]'
                  }`}
                  required
                />
              </div>

              <div>
                <label className={`block text-[11px] font-semibold mb-1.5 ${isSoft ? 'text-[#252622]' : 'text-slate-300'}`}>
                  อีเมลสำหรับเข้าสู่ระบบ
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@capvision.co.th"
                  className={`w-full rounded-[1rem] border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isSoft
                      ? 'border-[#d6d3cc] bg-[#ffffff] text-[#252622] placeholder:text-[#62635d]/60 focus:border-[#285542]'
                      : 'border-white/10 bg-[#090D16] text-white placeholder:text-slate-500 focus:border-[#00E5FF]'
                  }`}
                  required
                />
              </div>

              <div>
                <label className={`block text-[11px] font-semibold mb-1.5 ${isSoft ? 'text-[#252622]' : 'text-slate-300'}`}>
                  รหัสผ่าน
                </label>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="อย่างน้อย 6 ตัวอักษร"
                      className={`w-full rounded-[1rem] border pl-3.5 pr-9 py-2.5 text-sm focus:outline-none ${
                        isSoft
                          ? 'border-[#d6d3cc] bg-[#ffffff] text-[#252622] placeholder:text-[#62635d]/60 focus:border-[#285542]'
                          : 'border-white/10 bg-[#090D16] text-white placeholder:text-slate-500 focus:border-[#00E5FF]'
                      }`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer ${
                        isSoft ? 'text-[#62635d] hover:text-[#252622]' : 'text-slate-400 hover:text-white'
                      }`}
                      aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPassword(generateStaffPassword());
                      setShowPassword(true);
                    }}
                    title="สุ่มรหัสผ่าน"
                    className={`flex h-10 w-10 items-center justify-center rounded-[1rem] border cursor-pointer shrink-0 ${
                      isSoft
                        ? 'border-[#d6d3cc] bg-[#eae6df] text-[#252622] hover:bg-[#ffd05a]'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-[#00E5FF]'
                    }`}
                  >
                    <KeyRound className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className={`block text-[11px] font-semibold mb-1.5 ${isSoft ? 'text-[#252622]' : 'text-slate-300'}`}>
                  บทบาท (Role)
                </label>
                <select
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value as Exclude<ControllerRole, 'GAME_MASTER'>)
                  }
                  className={`w-full rounded-[1rem] border px-3.5 py-2.5 text-sm focus:outline-none ${
                    isSoft
                      ? 'border-[#d6d3cc] bg-[#ffffff] text-[#252622] focus:border-[#285542]'
                      : 'border-white/10 bg-[#090D16] text-white focus:border-[#00E5FF]'
                  }`}
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_META[r].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className={`text-[11px] ${isSoft ? 'text-[#62635d]' : 'text-slate-400'}`}>
                {ROLE_META[role].description}
              </span>
              <button
                type="submit"
                disabled={submitting}
                className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold disabled:opacity-50 cursor-pointer ${
                  isSoft
                    ? 'bg-[#ffd05a] text-[#30280e] hover:brightness-95'
                    : 'bg-[#00E5FF] text-[#090D16] hover:opacity-90'
                }`}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                เพิ่มทีมงาน
              </button>
            </div>
          </form>

          {/* Staff List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className={`text-sm font-bold ${isSoft ? 'text-[#252622]' : 'text-white'}`}>
                รายชื่อทีมงานทั้งหมด ({nonMasterStaff.length})
              </div>
              <button
                type="button"
                onClick={loadStaff}
                disabled={loading}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                  isSoft
                    ? 'border-[#d6d3cc] bg-[#ffffff] text-[#252622] hover:bg-[#eae6df]'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                รีเฟรช
              </button>
            </div>

            {loading && nonMasterStaff.length === 0 ? (
              <div
                className={`rounded-2xl border py-10 text-center text-xs ${
                  isSoft
                    ? 'border-[#d6d3cc] bg-[#ffffff] text-[#62635d]'
                    : 'border-white/10 bg-[#121A2B]/50 text-slate-400'
                }`}
              >
                กำลังโหลดรายชื่อทีมงาน...
              </div>
            ) : nonMasterStaff.length === 0 ? (
              <div
                className={`rounded-2xl border border-dashed py-10 text-center text-xs ${
                  isSoft
                    ? 'border-[#d6d3cc] bg-[#eae6df]/60 text-[#62635d]'
                    : 'border-white/15 bg-[#121A2B]/40 text-slate-400'
                }`}
              >
                ยังไม่มีทีมงานเพิ่มเติม — กรอกฟอร์มด้านบนเพื่อเพิ่ม Co-Host, Moderator หรือ Stage Control
              </div>
            ) : (
              <div className="space-y-2.5">
                {nonMasterStaff.map((member) => {
                  const meta = ROLE_META[member.role] ?? ROLE_META.CO_HOST;
                  const isBusy = busyId === member.id;
                  const isConfirmDelete = confirmDeleteId === member.id;

                  return (
                    <div
                      key={member.id}
                      className={`rounded-2xl border p-4 transition-colors flex flex-wrap items-center justify-between gap-3 ${
                        isSoft
                          ? member.active
                            ? 'border-[#d6d3cc] bg-[#ffffff]'
                            : 'border-[#d6d3cc]/60 bg-[#eae6df]/60 opacity-75'
                          : member.active
                          ? 'border-white/10 bg-[#121A2B]/70'
                          : 'border-white/5 bg-white/[0.02] opacity-70'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-semibold text-sm truncate ${
                              isSoft ? 'text-[#252622]' : 'text-white'
                            }`}
                          >
                            {member.name}
                          </span>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                            style={
                              isSoft
                                ? {
                                    backgroundColor: '#e5dcf5',
                                    color: '#3e2d5c',
                                  }
                                : {
                                    backgroundColor: `${meta.accent}20`,
                                    color: meta.accent,
                                    border: `1px solid ${meta.accent}40`,
                                  }
                            }
                          >
                            {meta.shortLabel}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isSoft
                                ? member.active
                                  ? 'bg-[#deebda] text-[#28633c]'
                                  : 'bg-[#eae6df] text-[#62635d]'
                                : member.active
                                ? 'bg-[#06D6A0]/15 text-[#06D6A0]'
                                : 'bg-slate-700/60 text-slate-400'
                            }`}
                          >
                            {member.active ? 'เปิดใช้งาน' : 'ปิดชั่วคราว'}
                          </span>
                        </div>
                        <div
                          className={`text-xs font-mono-num truncate ${
                            isSoft ? 'text-[#62635d]' : 'text-slate-400'
                          }`}
                        >
                          {member.email}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            copyText(
                              `ลิงก์เข้า Host Console: ${loginUrl}\nอีเมล: ${member.email}\nบทบาท: ${meta.shortLabel}`,
                              `copy-${member.id}`
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                            isSoft
                              ? 'border-[#d6d3cc] bg-[#eae6df] text-[#252622] hover:bg-[#dcecf2]'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                          title="คัดลอกอีเมลและลิงก์เข้าสู่ระบบ"
                        >
                          {copiedKey === `copy-${member.id}` ? (
                            <Check className={`h-3.5 w-3.5 ${isSoft ? 'text-[#28633c]' : 'text-[#06D6A0]'}`} />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {copiedKey === `copy-${member.id}` ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleActive(member)}
                          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${
                            isSoft
                              ? member.active
                                ? 'border-[#d6d3cc] bg-[#ffd05a]/40 text-[#30280e] hover:bg-[#ffd05a]'
                                : 'border-[#28633c]/30 bg-[#deebda] text-[#28633c]'
                              : member.active
                              ? 'border-[#FFB703]/30 bg-[#FFB703]/10 text-[#FFB703] hover:bg-[#FFB703]/20'
                              : 'border-[#06D6A0]/30 bg-[#06D6A0]/10 text-[#06D6A0] hover:bg-[#06D6A0]/20'
                          }`}
                        >
                          {member.active ? (
                            <>
                              <UserX className="h-3.5 w-3.5" />
                              ระงับสิทธิ์
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              เปิดใช้งาน
                            </>
                          )}
                        </button>

                        {isConfirmDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(member.id)}
                              className={`rounded-full px-3 py-1.5 text-[11px] font-bold text-white hover:opacity-90 cursor-pointer disabled:opacity-50 ${
                                isSoft ? 'bg-[#a63030]' : 'bg-[#FF4D6D]'
                              }`}
                            >
                              ยืนยันลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className={`rounded-full border px-2.5 py-1.5 text-[11px] cursor-pointer ${
                                isSoft
                                  ? 'border-[#d6d3cc] bg-[#ffffff] text-[#62635d]'
                                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                              }`}
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(member.id)}
                            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${
                              isSoft
                                ? 'border-[#a63030]/25 bg-[#f4dfdc] text-[#a63030] hover:opacity-85'
                                : 'border-[#FF4D6D]/25 bg-[#FF4D6D]/10 text-[#FF8FA3] hover:bg-[#FF4D6D]/20'
                            }`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            ลบ
                          </button>
                        )}
                      </div>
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
