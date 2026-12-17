import React, { useState } from 'react';
import { ArrowRight, BadgeCheck, CheckCircle2, Hash, ShieldCheck, User } from 'lucide-react';
import { getSavedPlayerToken } from '../../hooks/useArenaSocket';
import { AVATAR_OPTIONS, type TeamId } from '../../shared/types';
import { GeniLogo, HeroBannerCard } from '../shared/GeniBrand';
import { PWAInstallButton } from '../shared/PWAControls';

interface ArenaEntryPortalProps {
  initialRoomPin?: string;
  onJoinAsPlayer: (args: {
    roomId: string;
    nickname: string;
    fullName?: string;
    employeeId?: string;
    teamId: TeamId;
    avatar: string;
    playerToken?: string;
  }) => void;
  onOpenHostLogin: () => void;
}

export const ArenaEntryPortal: React.FC<ArenaEntryPortalProps> = ({
  initialRoomPin,
  onJoinAsPlayer,
  onOpenHostLogin,
}) => {
  const [roomPin, setRoomPin] = useState(initialRoomPin || '888888');
  const [nickname, setNickname] = useState('');
  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(AVATAR_OPTIONS[0]);
  const [joinError, setJoinError] = useState<string | null>(null);

  const existingToken = roomPin.length === 6 ? getSavedPlayerToken(roomPin) : null;

  const handlePlayerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPin = roomPin.replace(/\D/g, '').slice(0, 6);
    const cleanedEmployeeId = employeeId.replace(/\D/g, '').slice(0, 7);
    if (cleanedPin.length !== 6) {
      setJoinError('กรุณากรอก Room PIN 6 หลัก');
      return;
    }
    if (!existingToken && !/^\d{7}$/.test(cleanedEmployeeId)) {
      setJoinError('กรุณากรอกรหัสพนักงาน 7 หลัก (ตัวเลข 0–9)');
      return;
    }
    if (cleanedEmployeeId && !/^\d{7}$/.test(cleanedEmployeeId)) {
      setJoinError('รหัสพนักงานต้องเป็นตัวเลข 7 หลัก');
      return;
    }
    if (!nickname.trim() && !existingToken) {
      setJoinError('กรุณากรอกชื่อเล่นของคุณก่อนเริ่มเข้าสู่เกมส์');
      return;
    }
    setJoinError(null);
    onJoinAsPlayer({
      roomId: cleanedPin,
      nickname: nickname.trim() || 'Player',
      fullName: fullName.trim() || undefined,
      employeeId: cleanedEmployeeId || undefined,
      teamId: 'cyan',
      avatar: selectedAvatar,
      playerToken: existingToken ?? undefined,
    });
  };

  return (
    <div className="min-h-dvh bg-[#110711] text-[#f8eff6] flex justify-center">
      {/* Centered Mobile App Shell (Plum Luxury Theme) */}
      <div className="w-full max-w-md min-h-dvh flex flex-col bg-[#110711] sm:border-x sm:border-[rgba(244,208,164,0.14)] shadow-2xl">
        {/* Mobile App Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[rgba(244,208,164,0.14)] bg-[#110711]/95 backdrop-blur-md px-5 py-3.5">
          <GeniLogo size="md" />

          <span className="inline-flex items-center rounded-full border border-[#f4d0a4]/25 bg-[#5c244c]/60 px-3 py-1 text-[11px] font-semibold text-[#f4d0a4] shrink-0">
            พร้อมลงสนาม
          </span>
        </header>

        {/* Main Mobile Content */}
        <main className="flex-1 flex flex-col px-4 pt-5 pb-6 gap-4">
          {/* Hero Intro Card */}
          <HeroBannerCard
            badge="เข้าเล่นทันที"
            title="เริ่มเข้าสู่เกมส์"
            subtitle="แข่งเดี่ยว Solo Mode · กรอกรหัสห้อง 6 หลัก ชื่อเล่น ชื่อจริง รหัสพนักงาน 7 หลัก และอวาตาร์"
          >
            {/* Always-Visible Install App CTA */}
            <div className="pt-3.5 border-t border-[rgba(244,208,164,0.14)] flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#f8eff6]/70">
                เล่นสะดวกแบบแอปเต็มจอ
              </span>
              <PWAInstallButton
                label="ติดตั้งแอปไว้หน้าจอมือถือ"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#f4d0a4]/30 bg-[#5c244c]/70 px-3.5 py-2 text-xs font-bold text-[#f4d0a4] hover:bg-[#5c244c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              />
            </div>
          </HeroBannerCard>

          {/* Player Join Form */}
          <form onSubmit={handlePlayerSubmit} className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              {/* Room PIN & Nickname Card */}
              <div className="rounded-[1.75rem] bg-[#1d101d] border border-[rgba(244,208,164,0.14)] p-5 space-y-4 shadow-sm">
                <div>
                  <label
                    htmlFor="room-pin-input"
                    className="flex items-center gap-1.5 text-sm font-bold text-[#f4d0a4] mb-2"
                  >
                    <Hash className="h-4 w-4 text-[#d49b6a]" />
                    รหัสห้อง (Room PIN 6 หลัก)
                  </label>
                  <input
                    id="room-pin-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={roomPin}
                    onChange={(e) => setRoomPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="888888"
                    className="w-full min-h-[52px] rounded-[1rem] border border-[rgba(244,208,164,0.14)] bg-[#110711] px-4 text-center font-mono-num text-2xl font-extrabold tracking-[0.28em] text-[#f8eff6] focus:border-[#f4d0a4] focus:bg-[#281628] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="nickname-input"
                      className="flex items-center gap-1.5 text-sm font-bold text-[#f4d0a4] mb-2"
                    >
                      <User className="h-4 w-4 text-[#d49b6a]" />
                      ชื่อเล่น
                    </label>
                    <input
                      id="nickname-input"
                      type="text"
                      maxLength={22}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="เช่น เด่น, นนท์, เพลง"
                      className="w-full min-h-[48px] rounded-[1rem] border border-[rgba(244,208,164,0.14)] bg-[#110711] px-4 text-base text-[#f8eff6] placeholder:text-[#f8eff6]/40 focus:border-[#f4d0a4] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fullname-input"
                      className="flex items-center gap-1.5 text-sm font-bold text-[#f4d0a4] mb-2"
                    >
                      <User className="h-4 w-4 text-[#d49b6a]" />
                      ชื่อจริง
                    </label>
                    <input
                      id="fullname-input"
                      type="text"
                      maxLength={48}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="เช่น อนุสรณ์ หรือ เพลง รัตนาภรณ์"
                      className="w-full min-h-[48px] rounded-[1rem] border border-[rgba(244,208,164,0.14)] bg-[#110711] px-4 text-base text-[#f8eff6] placeholder:text-[#f8eff6]/40 focus:border-[#f4d0a4] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="employee-id-input"
                    className="flex items-center justify-between gap-2 text-sm font-bold text-[#f4d0a4] mb-2"
                  >
                    <span className="flex items-center gap-1.5">
                      <BadgeCheck className="h-4 w-4 text-[#d49b6a]" />
                      รหัสพนักงาน (7 หลัก)
                    </span>
                    <span className="text-[11px] font-mono-num font-semibold text-[#f4d0a4]/70">
                      {employeeId.length}/7
                    </span>
                  </label>
                  <input
                    id="employee-id-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={7}
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value.replace(/\D/g, '').slice(0, 7))}
                    placeholder="เช่น 1234567"
                    className="w-full min-h-[48px] rounded-[1rem] border border-[rgba(244,208,164,0.14)] bg-[#110711] px-4 font-mono-num text-lg font-bold tracking-[0.2em] text-[#f8eff6] placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-[#f8eff6]/40 focus:border-[#f4d0a4] focus:outline-none"
                  />
                </div>
              </div>

              {/* Avatar Picker Card */}
              <div className="rounded-[1.75rem] bg-[#1d101d] border border-[rgba(244,208,164,0.14)] p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#f4d0a4]">เลือกไอคอนประจำตัว</span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#f4d0a4]/25 bg-[#5c244c]/60 text-lg">
                    {selectedAvatar}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {AVATAR_OPTIONS.map((av) => {
                    const isSelected = selectedAvatar === av;
                    return (
                      <button
                        key={av}
                        type="button"
                        onClick={() => setSelectedAvatar(av)}
                        aria-label={`เลือกอวาตาร์ ${av}`}
                        className={`h-11 rounded-[1rem] border text-xl flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                          isSelected
                            ? 'border-[#f4d0a4] bg-[#5c244c] scale-105 shadow-sm'
                            : 'border-[rgba(244,208,164,0.14)] bg-[#110711] hover:bg-[#281628]'
                        }`}
                      >
                        {av}
                      </button>
                    );
                  })}
                </div>
              </div>

              {joinError && (
                <div className="rounded-[1rem] border border-[#ff7597]/40 bg-[#5c244c]/50 px-4 py-3 text-xs font-bold text-[#ff7597]">
                  {joinError}
                </div>
              )}
            </div>

            {/* Primary CTA & Game Master Link */}
            <div className="pt-1 space-y-3">
              <button
                type="submit"
                className="min-h-[56px] w-full rounded-full bar-gold-gradient px-6 py-3.5 text-lg font-extrabold text-[#250f22] flex items-center justify-center gap-2 shadow-lg hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
              >
                <span>เริ่มเข้าสู่เกมส์</span>
                <ArrowRight className="h-5 w-5" />
              </button>

              {existingToken && (
                <div className="flex items-center justify-center gap-1.5 rounded-full border border-[#f4d0a4]/25 bg-[#5c244c]/50 px-3.5 py-2 text-center text-xs font-semibold text-[#f4d0a4]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>พบเซสชันเดิมในห้อง {roomPin} — กดเริ่มเข้าสู่เกมส์เพื่อต่อคะแนนเดิมได้ทันที</span>
                </div>
              )}

              {/* Accessible Game Master Entry */}
              <div className="pt-2 border-t border-[rgba(244,208,164,0.14)]">
                <button
                  type="button"
                  onClick={onOpenHostLogin}
                  className="min-h-[44px] w-full rounded-full border border-[rgba(244,208,164,0.14)] bg-[#1d101d] px-4 py-2.5 text-xs font-bold text-[#f8eff6] flex items-center justify-center gap-2 hover:bg-[#281628] transition-colors cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4 text-[#f4d0a4] shrink-0" />
                  <span>Game Master · ควบคุมเกม (Host Console)</span>
                </button>
              </div>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
};
