import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Eye,
  EyeOff,
  Hash,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  ROLE_META,
  fetchCurrentController,
  getStoredAuthToken,
  getStoredUser,
  loginController,
  logoutController,
  type ControllerRole,
  type ControllerUser,
} from '../../services/authService';
import { PHASE_META, type ArenaPhase } from '../../shared/types';
import { StaffManagementModal } from './StaffManagementModal';

interface RoomSummary {
  roomId: string;
  roomName: string;
  phase: ArenaPhase;
  playerCount: number;
  createdAt: number;
}

interface HostLoginViewProps {
  initialRoomId?: string;
  onAuthenticated: (user: ControllerUser, roomId: string) => void;
  onBackToPlayer: () => void;
}

const SOFT_ROLE_BADGE: Record<ControllerRole, { bg: string; text: string }> = {
  GAME_MASTER: { bg: '#ffd05a', text: '#30280e' },
  CO_HOST: { bg: '#dcecf2', text: '#1d4456' },
  MODERATOR: { bg: '#deebda', text: '#28633c' },
  STAGE_CONTROL: { bg: '#e5dcf5', text: '#3e2d5c' },
};

export const HostLoginView: React.FC<HostLoginViewProps> = ({
  initialRoomId,
  onAuthenticated,
  onBackToPlayer,
}) => {
  const validInitialPin =
    initialRoomId && /^\d{6}$/.test(initialRoomId.trim()) ? initialRoomId.trim() : '';

  const [user, setUser] = useState<ControllerUser | null>(() => getStoredUser());
  const [checkingSession, setCheckingSession] = useState<boolean>(() => Boolean(getStoredAuthToken()));

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Room selection / creation state
  const [roomPin, setRoomPin] = useState(validInitialPin);
  const [newRoomName, setNewRoomName] = useState('Game Arena Live');
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);

  // Staff management modal (for GAME_MASTER)
  const [staffModalOpen, setStaffModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const token = getStoredAuthToken();
    if (!token) {
      setCheckingSession(false);
      setUser(null);
      return;
    }

    fetchCurrentController()
      .then((verified) => {
        if (!active) return;
        setUser(verified);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const loadRooms = async () => {
    setRoomsLoading(true);
    setRoomError(null);
    try {
      const res = await fetch('/api/rooms');
      if (!res.ok) throw new Error('ไม่สามารถโหลดรายการห้องได้');
      const data = (await res.json()) as { rooms?: RoomSummary[] };
      setRooms(Array.isArray(data.rooms) ? data.rooms : []);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดห้อง');
    } finally {
      setRoomsLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadRooms();
    }
  }, [user]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const { user: loggedInUser } = await loginController(email, password);
      setUser(loggedInUser);
      setPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutController();
    setUser(null);
    setRooms([]);
  };

  const handleEnterRoomByPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanPin = roomPin.trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      setRoomError('กรุณากรอกรหัสห้อง (Room PIN) 6 หลัก');
      return;
    }

    setRoomBusy(true);
    setRoomError(null);
    try {
      const res = await fetch(`/api/rooms/${cleanPin}`);
      if (res.ok) {
        onAuthenticated(user, cleanPin);
        return;
      }
      if (res.status === 404) {
        setRoomError(`ไม่พบห้อง PIN ${cleanPin} กรุณาตรวจสอบรหัสหรือสร้างห้องใหม่`);
        return;
      }
      setRoomError('ไม่สามารถเชื่อมต่อห้องได้');
    } catch {
      setRoomError('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setRoomBusy(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!user) return;
    setRoomBusy(true);
    setRoomError(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomName: newRoomName.trim() || 'Game Arena Live',
          ...(validInitialPin ? { pin: validInitialPin } : {}),
        }),
      });
      const data = (await res.json()) as { snapshot?: { roomId: string }; error?: string };
      if (!res.ok || !data.snapshot?.roomId) {
        throw new Error(data.error || 'ไม่สามารถสร้างห้องใหม่ได้');
      }
      onAuthenticated(user, data.snapshot.roomId);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'ไม่สามารถสร้างห้องใหม่ได้');
    } finally {
      setRoomBusy(false);
    }
  };

  const roleMeta = user ? ROLE_META[user.role] ?? ROLE_META.CO_HOST : null;
  const softBadge = user ? SOFT_ROLE_BADGE[user.role] ?? SOFT_ROLE_BADGE.CO_HOST : null;

  return (
    <div
      className="min-h-dvh bg-[#f3f0eb] text-[#252622] flex flex-col justify-between"
      style={{ fontFamily: "'Noto Sans Thai', 'IBM Plex Sans Thai', system-ui, sans-serif" }}
    >
      {/* Top Navigation */}
      <header className="mx-auto w-full max-w-3xl px-4 sm:px-6 pt-5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToPlayer}
          className="inline-flex items-center gap-2 min-h-[44px] rounded-full border border-[#d6d3cc] bg-[#ffffff] px-4 py-2 text-sm font-semibold text-[#252622] hover:bg-[#eae6df] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          กลับหน้าผู้เล่น
        </button>

        {user && (
          <div className="flex items-center gap-2">
            {user.role === 'GAME_MASTER' && (
              <button
                type="button"
                onClick={() => setStaffModalOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] rounded-full border border-[#d6d3cc] bg-[#e5dcf5] px-4 py-2 text-xs sm:text-sm font-bold text-[#3e2d5c] hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Users className="h-4 w-4" />
                จัดการทีมงาน
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 min-h-[44px] rounded-full border border-[#d6d3cc] bg-[#ffffff] px-4 py-2 text-xs sm:text-sm font-semibold text-[#a63030] hover:bg-[#f4dfdc] transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              ออกจากระบบ
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-md sm:max-w-lg px-4 sm:px-6 py-8 flex-1 flex flex-col justify-center">
        <div className="text-center mb-6 space-y-2.5">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#e5dcf5] px-4 py-1.5 text-xs font-bold text-[#3e2d5c]">
            <Shield className="h-3.5 w-3.5" />
            GAME ARENA · HOST CONSOLE
          </div>
          <h1 className="text-2xl sm:text-[1.75rem] font-extrabold tracking-tight text-[#252622] leading-snug">
            Host Console — Game Master (ครูเด่น) &amp; ทีมงานควบคุมเกม
          </h1>
          <p className="text-sm text-[#62635d]">
            เข้าสู่ระบบเพื่อเปิดห้องแข่งขัน คุมจังหวะเกม และเปิดหน้าจอ Stage Arena
          </p>
        </div>

        {/* Soft Focus Card */}
        <div className="rounded-[1.75rem] border border-[#d6d3cc] bg-[#ffffff] p-6 sm:p-8 shadow-sm">
          {checkingSession ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#62635d]">
              <Loader2 className="h-7 w-7 animate-spin text-[#285542]" />
              <div className="text-sm font-medium">กำลังตรวจสอบสิทธิ์ผู้ควบคุมเกม...</div>
            </div>
          ) : !user ? (
            /* Step 1: Login Form */
            <form onSubmit={handleLogin} className="space-y-5">
              {loginError && (
                <div className="rounded-[1rem] border border-[#a63030]/30 bg-[#f4dfdc] px-4 py-3 text-sm font-medium text-[#a63030]">
                  {loginError}
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-sm font-bold text-[#252622]">
                  อีเมลผู้ควบคุมเกม
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#62635d]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    autoComplete="email"
                    className="w-full min-h-[46px] rounded-[1rem] border border-[#d6d3cc] bg-[#ffffff] pl-10 pr-4 py-2.5 text-base text-[#252622] placeholder:text-[#62635d]/60 focus:border-[#285542] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-bold text-[#252622]">
                  รหัสผ่าน
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#62635d]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="กรอกรหัสผ่านของคุณ"
                    autoComplete="current-password"
                    className="w-full min-h-[46px] rounded-[1rem] border border-[#d6d3cc] bg-[#ffffff] pl-10 pr-12 py-2.5 text-base text-[#252622] placeholder:text-[#62635d]/60 focus:border-[#285542] focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-[#62635d] hover:text-[#252622] cursor-pointer"
                    aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginBusy}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#ffd05a] px-5 py-3 text-base font-bold text-[#30280e] hover:brightness-95 disabled:opacity-50 transition-all cursor-pointer"
              >
                {loginBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    กำลังเข้าสู่ระบบ...
                  </>
                ) : (
                  <>
                    เข้าสู่ระบบ Host Console
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            /* Step 2: Room Selection / Creation */
            <div className="space-y-6">
              {/* Authenticated Controller Badge */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.25rem] bg-[#eae6df] p-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-full shrink-0"
                    style={{
                      backgroundColor: softBadge?.bg ?? '#ffd05a',
                      color: softBadge?.text ?? '#30280e',
                    }}
                  >
                    {user.role === 'GAME_MASTER' ? (
                      <Crown className="h-5 w-5" />
                    ) : (
                      <Shield className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[#252622] truncate">
                      {user.name}
                    </div>
                    <div className="text-xs text-[#62635d] truncate">{user.email}</div>
                  </div>
                </div>
                {roleMeta && softBadge && (
                  <span
                    className="rounded-full px-3 py-1 text-xs font-bold shrink-0"
                    style={{
                      backgroundColor: softBadge.bg,
                      color: softBadge.text,
                    }}
                  >
                    {roleMeta.shortLabel}
                  </span>
                )}
              </div>

              {roomError && (
                <div className="rounded-[1rem] border border-[#a63030]/30 bg-[#f4dfdc] px-4 py-3 text-sm font-medium text-[#a63030]">
                  {roomError}
                </div>
              )}

              {/* Create New Room */}
              <div className="rounded-[1.25rem] bg-[#deebda] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#28633c]">
                  <Sparkles className="h-4 w-4" />
                  สร้างห้องแข่งขันใหม่
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="ชื่อห้อง เช่น Leadership Arena รุ่น 5"
                    className="flex-1 min-h-[44px] rounded-[1rem] border border-[#d6d3cc] bg-[#ffffff] px-3.5 py-2 text-sm text-[#252622] placeholder:text-[#62635d]/60 focus:border-[#285542] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={roomBusy}
                    onClick={handleCreateRoom}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#ffd05a] px-5 py-2 text-sm font-bold text-[#30280e] hover:brightness-95 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {roomBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    สร้างห้องใหม่
                  </button>
                </div>
              </div>

              {/* Enter 6-digit Room PIN */}
              <form onSubmit={handleEnterRoomByPin} className="space-y-2.5">
                <label className="block text-sm font-bold text-[#252622]">
                  หรือกรอกรหัสห้อง (Room PIN 6 หลัก)
                </label>
                <div className="flex gap-2.5">
                  <div className="relative flex-1">
                    <Hash className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#62635d]" />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={roomPin}
                      onChange={(e) => setRoomPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="เช่น 123456"
                      className="w-full min-h-[46px] rounded-[1rem] border border-[#d6d3cc] bg-[#ffffff] pl-10 pr-4 py-2 font-mono-num text-base tracking-[0.2em] font-bold text-[#252622] placeholder:text-[#62635d]/60 placeholder:tracking-normal placeholder:font-sans placeholder:text-sm focus:border-[#285542] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={roomBusy || roomPin.length !== 6}
                    className="min-h-[46px] inline-flex items-center gap-1.5 rounded-full bg-[#ffd05a] px-5 py-2 text-sm font-bold text-[#30280e] hover:brightness-95 disabled:opacity-45 whitespace-nowrap cursor-pointer"
                  >
                    เข้าห้อง
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>

              {/* Active Rooms List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#252622]">
                    ห้องที่เปิดอยู่ตอนนี้ ({rooms.length})
                  </span>
                  <button
                    type="button"
                    onClick={loadRooms}
                    disabled={roomsLoading}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#62635d] hover:text-[#252622] cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${roomsLoading ? 'animate-spin' : ''}`} />
                    รีเฟรช
                  </button>
                </div>

                {rooms.length === 0 ? (
                  <div className="rounded-[1.25rem] border border-dashed border-[#d6d3cc] bg-[#eae6df]/50 py-6 text-center text-sm text-[#62635d]">
                    ยังไม่มีห้องที่เปิดอยู่ กด &ldquo;สร้างห้องใหม่&rdquo; ด้านบนเพื่อเริ่มต้น
                  </div>
                ) : (
                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                    {rooms.map((room) => {
                      const phaseMeta = PHASE_META[room.phase];
                      return (
                        <button
                          key={room.roomId}
                          type="button"
                          onClick={() => onAuthenticated(user, room.roomId)}
                          className="w-full min-h-[56px] flex items-center justify-between gap-3 rounded-[1.25rem] border border-[#d6d3cc] bg-[#ffffff] px-4 py-3 text-left hover:bg-[#dcecf2]/50 hover:border-[#285542]/40 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-num text-sm font-extrabold text-[#285542] bg-[#deebda] px-2.5 py-0.5 rounded-full">
                                {room.roomId}
                              </span>
                              <span className="text-sm font-bold text-[#252622] truncate">
                                {room.roomName}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-xs text-[#62635d]">
                              <span>{phaseMeta?.label ?? room.phase}</span>
                              <span>·</span>
                              <span>{room.playerCount} ผู้เล่น</span>
                            </div>
                          </div>
                          <ArrowRight className="h-4 w-4 text-[#62635d] shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="py-5 text-center text-xs text-[#62635d]">
        CAP-Vision Game Arena · Host &amp; Staff Control Portal
      </footer>

      {user && user.role === 'GAME_MASTER' && (
        <StaffManagementModal
          open={staffModalOpen}
          onClose={() => setStaffModalOpen(false)}
          currentUser={user}
          theme="soft-focus"
        />
      )}
    </div>
  );
};
