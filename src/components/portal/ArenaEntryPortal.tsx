import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Hash, ShieldCheck, Sparkles, User } from 'lucide-react';
import { getSavedPlayerToken } from '../../hooks/useArenaSocket';
import { AVATAR_OPTIONS, TEAMS, type TeamId } from '../../shared/types';
import { PWAInstallButton } from '../shared/PWAControls';

interface ArenaEntryPortalProps {
  initialRoomPin?: string;
  onJoinAsPlayer: (args: {
    roomId: string;
    nickname: string;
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
  const [selectedTeam, setSelectedTeam] = useState<TeamId>('cyan');
  const [selectedAvatar, setSelectedAvatar] = useState(AVATAR_OPTIONS[0]);
  const [joinError, setJoinError] = useState<string | null>(null);

  const existingToken = roomPin.length === 6 ? getSavedPlayerToken(roomPin) : null;

  const handlePlayerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPin = roomPin.replace(/\D/g, '').slice(0, 6);
    if (cleanedPin.length !== 6) {
      setJoinError('กรุณากรอก Room PIN 6 หลัก');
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
      teamId: selectedTeam,
      avatar: selectedAvatar,
      playerToken: existingToken ?? undefined,
    });
  };

  return (
    <div
      className="min-h-dvh bg-[#eae6df] text-[#252622] flex justify-center"
      style={{ fontFamily: "'Noto Sans Thai', 'Leelawadee UI', Tahoma, system-ui, sans-serif" }}
    >
      {/* Centered Mobile App Shell (Soft Focus Light Theme) */}
      <div className="w-full max-w-md min-h-dvh flex flex-col bg-[#f3f0eb] sm:border-x sm:border-[#d6d3cc] shadow-xl">
        {/* Mobile App Header */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#d6d3cc] bg-[#f3f0eb]/95 backdrop-blur-md px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#ffd05a] text-[#30280e] shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-base font-extrabold tracking-tight text-[#252622] leading-tight truncate">
                Game Arena
              </div>
              <div className="text-[11px] font-medium text-[#62635d] leading-tight">
                ห้องเล่นเกมบนมือถือ
              </div>
            </div>
          </div>

          <span className="inline-flex items-center rounded-full bg-[#deebda] px-3 py-1 text-[11px] font-semibold text-[#28633c] shrink-0">
            พร้อมลงสนาม
          </span>
        </header>

        {/* Main Mobile Content */}
        <main className="flex-1 flex flex-col px-4 pt-5 pb-6 gap-4">
          {/* Hero Intro Card */}
          <div className="rounded-[1.75rem] bg-[#ffffff] border border-[#d6d3cc]/70 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center rounded-full bg-[#e5dcf5] px-2.5 py-0.5 text-[11px] font-semibold text-[#252622]">
                  เข้าเล่นทันที
                </span>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#252622]">
                  เริ่มเข้าสู่เกมส์
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-[#62635d]">
                  กรอกรหัสห้อง 6 หลัก ตั้งชื่อเล่น เลือกอวาตาร์และทีมของคุณ
                </p>
              </div>
            </div>

            {/* Always-Visible Install App CTA */}
            <div className="mt-4 pt-3.5 border-t border-[#eae6df] flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#62635d]">
                เล่นสะดวกแบบแอปเต็มจอ
              </span>
              <PWAInstallButton
                label="ติดตั้งแอปไว้หน้าจอมือถือ"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#d6d3cc] bg-[#dcecf2] px-3.5 py-2 text-xs font-bold text-[#252622] hover:bg-[#cfe5ee] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              />
            </div>
          </div>

          {/* Player Join Form */}
          <form onSubmit={handlePlayerSubmit} className="flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              {/* Room PIN & Nickname Card */}
              <div className="rounded-[1.75rem] bg-[#ffffff] border border-[#d6d3cc]/70 p-5 space-y-4 shadow-sm">
                <div>
                  <label
                    htmlFor="room-pin-input"
                    className="flex items-center gap-1.5 text-sm font-bold text-[#252622] mb-2"
                  >
                    <Hash className="h-4 w-4 text-[#62635d]" />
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
                    className="w-full min-h-[52px] rounded-[1rem] border border-[#d6d3cc] bg-[#f3f0eb] px-4 text-center font-mono-num text-2xl font-extrabold tracking-[0.28em] text-[#252622] focus:border-[#285542] focus:bg-[#ffffff] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="nickname-input"
                    className="flex items-center gap-1.5 text-sm font-bold text-[#252622] mb-2"
                  >
                    <User className="h-4 w-4 text-[#62635d]" />
                    ชื่อเล่นของคุณ
                  </label>
                  <input
                    id="nickname-input"
                    type="text"
                    maxLength={22}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="เช่น นนท์, แพรว, ต้น"
                    className="w-full min-h-[48px] rounded-[1rem] border border-[#d6d3cc] bg-[#ffffff] px-4 text-base text-[#252622] placeholder:text-[#62635d]/60 focus:border-[#285542] focus:outline-none"
                  />
                </div>
              </div>

              {/* Avatar Picker Card */}
              <div className="rounded-[1.75rem] bg-[#ffffff] border border-[#d6d3cc]/70 p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#252622]">เลือกไอคอนประจำตัว</span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#eae6df] text-lg">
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
                            ? 'border-[#30280e] bg-[#ffd05a] scale-105 shadow-sm'
                            : 'border-[#d6d3cc] bg-[#f3f0eb] hover:bg-[#eae6df]'
                        }`}
                      >
                        {av}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Team Selector Card */}
              <div className="rounded-[1.75rem] bg-[#ffffff] border border-[#d6d3cc]/70 p-5 space-y-3 shadow-sm">
                <div className="text-sm font-bold text-[#252622]">เลือกทีมของคุณ</div>
                <div className="grid grid-cols-1 gap-2">
                  {TEAMS.map((team) => {
                    const active = selectedTeam === team.id;
                    return (
                      <button
                        key={team.id}
                        type="button"
                        onClick={() => setSelectedTeam(team.id)}
                        className={`min-h-[48px] rounded-[1rem] border px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-all active:scale-[0.99] cursor-pointer ${
                          active
                            ? 'bg-[#ffffff] border-[#252622] shadow-sm'
                            : 'border-[#d6d3cc] bg-[#f3f0eb]/70 hover:bg-[#eae6df]'
                        }`}
                        style={
                          active
                            ? { boxShadow: `0 0 0 2px ${team.color}` }
                            : undefined
                        }
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-3.5 w-3.5 rounded-full shrink-0 border border-black/10"
                            style={{ backgroundColor: team.color }}
                          />
                          <span className="text-sm font-bold text-[#252622] truncate">
                            {team.thaiName}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-[#62635d] shrink-0">
                          {team.tagline}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {joinError && (
                <div className="rounded-[1rem] border border-[#a63030]/30 bg-[#f4dfdc] px-4 py-3 text-xs font-bold text-[#a63030]">
                  {joinError}
                </div>
              )}
            </div>

            {/* Primary CTA & Game Master Link */}
            <div className="pt-1 space-y-3">
              <button
                type="submit"
                className="min-h-[56px] w-full rounded-full bg-[#ffd05a] px-6 py-3.5 text-lg font-extrabold text-[#30280e] flex items-center justify-center gap-2 shadow-md hover:shadow-[inset_0_0_0_2px_#30280e] active:scale-[0.98] transition-all cursor-pointer"
              >
                <span>เริ่มเข้าสู่เกมส์</span>
                <ArrowRight className="h-5 w-5" />
              </button>

              {existingToken && (
                <div className="flex items-center justify-center gap-1.5 rounded-full bg-[#deebda] px-3.5 py-2 text-center text-xs font-semibold text-[#28633c]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>พบเซสชันเดิมในห้อง {roomPin} — กดเริ่มเข้าสู่เกมส์เพื่อต่อคะแนนเดิมได้ทันที</span>
                </div>
              )}

              {/* Accessible Game Master Entry */}
              <div className="pt-2 border-t border-[#d6d3cc]">
                <button
                  type="button"
                  onClick={onOpenHostLogin}
                  className="min-h-[44px] w-full rounded-full border border-[#d6d3cc] bg-[#ffffff] px-4 py-2.5 text-xs font-bold text-[#252622] flex items-center justify-center gap-2 hover:bg-[#eae6df] transition-colors cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4 text-[#285542] shrink-0" />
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
