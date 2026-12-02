import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Monitor,
  Plus,
  Radio,
  Sliders,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { getSavedPlayerToken } from '../../hooks/useArenaSocket';
import { AVATAR_OPTIONS, TEAMS, type ArenaPhase, type TeamId } from '../../shared/types';
import { PWAInstallButton } from '../shared/PWAControls';

interface ActiveRoomSummary {
  roomId: string;
  roomName: string;
  phase: ArenaPhase;
  playerCount: number;
  createdAt: number;
}

interface ArenaEntryPortalProps {
  initialRoomPin?: string;
  onJoinAsPlayer: (args: {
    roomId: string;
    nickname: string;
    teamId: TeamId;
    avatar: string;
    playerToken?: string;
  }) => void;
  onOpenStage: (roomId: string) => void;
  onOpenHost: (roomId: string) => void;
}

const JOURNEY_STEPS = [
  { num: '01', title: 'Join & Warm-up', desc: 'สแกน QR Code หรือกรอก Room PIN 6 หลัก เลือกทีมและอุ่นเครื่องปลุกพลังทั้งห้อง' },
  { num: '02', title: 'DISC Fun Test', desc: 'ตอบ 10 สถานการณ์สนุกบนมือถือ ค้นพบ Playing Style ทันทีแบบไม่ต้องกรอกเอกสาร' },
  { num: '03', title: 'Speed Battle', desc: 'ตอบคำถามเร็วและแม่นยำ เก็บโบนัสความเร็วและ Combo ไต่อันดับ Top 10' },
  { num: '04', title: 'Crazy Choice', desc: 'ทายใจคนส่วนใหญ่ในห้อง ลุ้นทั้งคะแนนเสียงข้างมากและโบนัสเสียงส่วนน้อย' },
  { num: '05', title: 'Challenge Mode', desc: 'ภารกิจความจำ ทายทำนองเสียง จับผิดภาพห้องประชุม และปริศนาตรรกะ' },
  { num: '06', title: 'Final Battle', desc: 'รอบชิงสุดเดือดพร้อมการ์ด 2X · Steal · Shield · Risk It และ Score Freeze' },
  { num: '07', title: 'Celebrate & Reveal', desc: 'ฉลองแชมป์บนจอใหญ่ ดาวน์โหลดการ์ดตัวตน DISC และสรุปรายงานทีมด้วย AI' },
];

export const ArenaEntryPortal: React.FC<ArenaEntryPortalProps> = ({
  initialRoomPin,
  onJoinAsPlayer,
  onOpenStage,
  onOpenHost,
}) => {
  const [roomPin, setRoomPin] = useState(initialRoomPin || '888888');
  const [nickname, setNickname] = useState('');
  const [selectedTeam, setSelectedTeam] = useState<TeamId>('cyan');
  const [selectedAvatar, setSelectedAvatar] = useState(AVATAR_OPTIONS[0]);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [newRoomName, setNewRoomName] = useState('Team Building 90 นาที');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [activeRooms, setActiveRooms] = useState<ActiveRoomSummary[]>([]);

  const existingToken = roomPin.length === 6 ? getSavedPlayerToken(roomPin) : null;

  useEffect(() => {
    fetch('/api/rooms')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.rooms)) setActiveRooms(d.rooms as ActiveRoomSummary[]);
      })
      .catch(() => {});
  }, []);

  const handlePlayerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPin = roomPin.replace(/\D/g, '').slice(0, 6);
    if (cleanedPin.length !== 6) {
      setJoinError('กรุณากรอก Room PIN 6 หลัก');
      return;
    }
    if (!nickname.trim() && !existingToken) {
      setJoinError('กรุณากรอกชื่อเล่นของคุณก่อนลงสนาม');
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

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingRoom(true);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomName: newRoomName.trim() || 'Game Arena Live' }),
      });
      const data = await res.json();
      if (res.ok && data.snapshot?.roomId) {
        onOpenHost(data.snapshot.roomId);
      }
    } finally {
      setCreatingRoom(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-50 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-white/10 bg-[#090D16]/95 px-6 lg:px-10 py-4">
        <div className="mx-auto max-w-7xl flex items-center justify-between gap-8">
          <a
            href="/"
            className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Game Arena
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#join" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              เข้าร่วมเล่น
            </a>
            <a href="#launchpad" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Host &amp; Stage
            </a>
            <a href="#journey" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              7 ขั้นตอน
            </a>
            <a href="#disc" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              DISC Styles
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => onOpenHost(activeRooms[0]?.roomId || '888888')}
              className="rounded-xl bg-[#00E5FF] px-4 py-2 text-xs font-bold text-[#090D16] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              เปิด Host Console
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-6 lg:px-10 py-10 space-y-16">
        {/* Hero Headline + 2-Column Balanced Interactive Launchpad */}
        <section id="join" className="space-y-8">
          <div className="max-w-3xl">
            <div className="text-sm font-medium text-[#00E5FF]">
              Play · Compete · Discover · 90-Minute Interactive Workshop Experience
            </div>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight text-balance">
              เปลี่ยนห้องประชุมให้เป็นสมรภูมิการเรียนรู้แบบ Real-time
            </h1>
            <p className="mt-3 text-base text-slate-300 max-w-2xl leading-relaxed">
              เล่นพร้อมกันทุกคนผ่านสมาร์ทโฟน ลุ้นคะแนนและ Live Leaderboard บนจอใหญ่ พร้อมวิเคราะห์ตัวตน DISC จากการตัดสินใจจริงในเกม
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Column: Player Smartphone Entry */}
            <form
              onSubmit={handlePlayerSubmit}
              className="lg:col-span-6 rounded-3xl border border-white/10 bg-[#121A2B] p-6 sm:p-8 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#00E5FF]/15 text-[#00E5FF]">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-bold">เข้าเล่นผ่านสมาร์ทโฟน</h2>
                    <p className="text-xs text-slate-400">
                      กรอก Room PIN 6 หลัก เลือกทีม แล้วลงสนามได้ทันที
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Room PIN (6 หลัก)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={roomPin}
                      onChange={(e) => setRoomPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="888888"
                      className="w-full min-h-[48px] rounded-xl border border-white/15 bg-[#090D16] px-4 font-mono-num text-xl font-bold tracking-[0.2em] text-white focus:border-[#00E5FF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      ชื่อเล่น / Player Name
                    </label>
                    <input
                      type="text"
                      maxLength={22}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="เช่น นนท์, แพรว, ครูเด่น"
                      className="w-full min-h-[48px] rounded-xl border border-white/15 bg-[#090D16] px-4 text-sm text-white focus:border-[#00E5FF] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Avatar Picker */}
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">เลือกไอคอนประจำตัว</div>
                  <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                    {AVATAR_OPTIONS.map((av) => (
                      <button
                        key={av}
                        type="button"
                        onClick={() => setSelectedAvatar(av)}
                        className={`h-10 rounded-xl border text-lg flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                          selectedAvatar === av
                            ? 'border-[#00E5FF] bg-[#00E5FF]/20'
                            : 'border-white/10 bg-[#090D16] hover:border-white/25'
                        }`}
                      >
                        {av}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5 High-Distinction Teams */}
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-2">เลือกทีมของคุณ</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {TEAMS.map((team) => {
                      const active = selectedTeam === team.id;
                      return (
                        <button
                          key={team.id}
                          type="button"
                          onClick={() => setSelectedTeam(team.id)}
                          className={`min-h-[46px] rounded-xl border px-3.5 py-2 text-left flex items-center justify-between transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#090D16] text-white'
                              : 'border-white/10 bg-[#090D16]/60 text-slate-300 hover:border-white/25'
                          }`}
                          style={
                            active
                              ? { borderColor: team.color, boxShadow: `0 0 0 1px ${team.color}` }
                              : undefined
                          }
                        >
                          <span className="font-display text-sm font-bold" style={{ color: team.color }}>
                            {team.thaiName}
                          </span>
                          <span className="text-[11px] text-slate-400">{team.tagline}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {joinError && <p className="text-xs font-semibold text-[#FF4D6D]">{joinError}</p>}
              </div>

              <div className="space-y-2.5">
                <button
                  type="submit"
                  className="min-h-[52px] w-full rounded-xl bg-[#00E5FF] px-5 py-3 font-display text-base font-extrabold text-[#090D16] flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-transform cursor-pointer"
                >
                  {existingToken ? 'กลับเข้าห้องเดิมทันที' : 'เข้าสู่ Game Arena'}
                  <ArrowRight className="h-4 w-4" />
                </button>
                {existingToken && (
                  <p className="text-center text-xs text-[#06D6A0]">
                    พบเซสชันเดิมของคุณในห้อง {roomPin} — กดเข้าต่อทีมและคะแนนเดิมได้เลย
                  </p>
                )}
              </div>
            </form>

            {/* Right Column: Host & Big Screen Launchpad */}
            <div
              id="launchpad"
              className="lg:col-span-6 rounded-3xl border border-white/10 bg-[#121A2B] p-6 sm:p-8 flex flex-col justify-between space-y-6"
            >
              <div className="space-y-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFB703]/15 text-[#FFB703]">
                    <Monitor className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-bold">
                      จอใหญ่ Stage &amp; แผงควบคุม Host
                    </h2>
                    <p className="text-xs text-slate-400">
                      สร้างห้องเวิร์คช็อปใหม่ หรือเปิดจอใหญ่/แผงวิทยากรของห้องที่กำลังออนไลน์
                    </p>
                  </div>
                </div>

                {/* Create New Room Form */}
                <form onSubmit={handleCreateRoom} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="ตั้งชื่อกิจกรรม / บริษัทลูกค้า"
                    className="flex-1 min-h-[46px] rounded-xl border border-white/15 bg-[#090D16] px-4 text-sm text-white focus:border-[#FFB703] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={creatingRoom}
                    className="min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFB703] px-5 text-sm font-bold text-[#090D16] hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    สร้างห้องใหม่
                  </button>
                </form>

                {/* Active Rooms List */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>ห้องที่พร้อมใช้งานตอนนี้</span>
                    <span>เปิด 2 แท็บคู่กันเพื่อทดสอบ Stage + Host + Player ได้ทันที</span>
                  </div>

                  <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                    {activeRooms.map((room) => (
                      <div
                        key={room.roomId}
                        className="rounded-2xl border border-white/10 bg-[#090D16] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-base font-extrabold text-[#00E5FF]">
                              {room.roomId}
                            </span>
                            <span className="font-display text-sm font-bold text-white truncate">
                              {room.roomName}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-400 font-mono-num">
                            {room.playerCount} ผู้เล่น · เฟส {room.phase}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenStage(room.roomId)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
                          >
                            <Monitor className="h-3.5 w-3.5 text-[#FFB703]" />
                            Stage จอใหญ่
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenHost(room.roomId)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-[#00E5FF] hover:bg-white/15 cursor-pointer whitespace-nowrap"
                          >
                            <Sliders className="h-3.5 w-3.5" />
                            Host คุมเกม
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 border-t border-white/10 pt-5 text-center">
                <div>
                  <div className="font-display text-xl font-extrabold text-[#00E5FF] tabular-nums">
                    500+
                  </div>
                  <div className="text-[11px] text-slate-400">รองรับผู้เล่นพร้อมกัน</div>
                </div>
                <div>
                  <div className="font-display text-xl font-extrabold text-[#FFB703] tabular-nums">
                    150ms
                  </div>
                  <div className="text-[11px] text-slate-400">Batch Real-time Sync</div>
                </div>
                <div>
                  <div className="font-display text-xl font-extrabold text-[#06D6A0] tabular-nums">
                    Zero-Install
                  </div>
                  <div className="text-[11px] text-slate-400">สแกน QR เล่นทันที</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7-Step Participant Journey */}
        <section id="journey" className="space-y-6">
          <div>
            <div className="text-xs font-semibold text-[#FFB703]">PARTICIPANT JOURNEY</div>
            <h2 className="mt-1 font-display text-3xl font-extrabold">
              7 ขั้นตอนสู่ Game Arena ตลอด 90 นาที
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {JOURNEY_STEPS.map((st) => (
              <div
                key={st.num}
                className="rounded-2xl border border-white/10 bg-[#121A2B] p-5 space-y-2"
              >
                <div className="font-mono-num text-sm font-bold text-[#00E5FF]">{st.num}</div>
                <h3 className="font-display text-lg font-bold text-white">{st.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{st.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4 DISC Playing Styles Preview */}
        <section id="disc" className="space-y-6 pb-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#9B5DE5]">
                HYBRID DISC + BEHAVIORAL TELEMETRY
              </div>
              <h2 className="mt-1 font-display text-3xl font-extrabold">
                DISC is not a lesson. DISC is part of the game.
              </h2>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-[#00E5FF]" /> วัดความเร็วตัดสินใจ
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-[#06D6A0]" /> วัดสไตล์ช่วยทีม vs ลุยเดี่ยว
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#FFB703]" /> สรุปการ์ดและ AI Report
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { code: 'D', title: 'THE BOSS', thai: 'นักบุกเบิก', color: '#FF4D6D', desc: 'Decisive · Competitive · Action-Oriented' },
              { code: 'I', title: 'THE SOCIAL STAR', thai: 'นักสร้างแรงบันดาลใจ', color: '#FFB703', desc: 'Energetic · Social · Expressive' },
              { code: 'S', title: 'THE TEAM PLAYER', thai: 'นักประสานงาน', color: '#06D6A0', desc: 'Supportive · Patient · Collaborative' },
              { code: 'C', title: 'THE MASTER MIND', thai: 'นักวิเคราะห์', color: '#38BDF8', desc: 'Analytical · Accurate · Detail-Oriented' },
            ].map((item) => (
              <div
                key={item.code}
                className="rounded-2xl border border-white/10 bg-[#121A2B] p-6 space-y-2"
              >
                <div className="font-display text-2xl font-extrabold" style={{ color: item.color }}>
                  {item.code} — {item.title}
                </div>
                <div className="text-sm font-semibold text-white">{item.thai}</div>
                <p className="text-xs text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 px-6 py-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5 text-[#FFB703]" />
            Game Arena · Play · Compete · Discover
          </span>
          <span>ออกแบบสำหรับกิจกรรม Interactive Workshop &amp; Team Building</span>
        </div>
      </footer>
    </div>
  );
};
