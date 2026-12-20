export type TeamId = 'red' | 'cyan' | 'amber' | 'emerald' | 'violet';

export interface TeamConfig {
  id: TeamId;
  name: string;
  thaiName: string;
  color: string;
  bgTint: string;
  tagline: string;
}

export const TEAMS: TeamConfig[] = [
  {
    id: 'red',
    name: 'Coral Blazers',
    thaiName: 'ทีมเพลิงแดง',
    color: '#FF4D6D',
    bgTint: 'rgba(255, 77, 109, 0.15)',
    tagline: 'กล้าลุย ตัดสินใจไว',
  },
  {
    id: 'cyan',
    name: 'Electric Pulse',
    thaiName: 'ทีมสายฟ้าไซแอน',
    color: '#00E5FF',
    bgTint: 'rgba(0, 229, 255, 0.15)',
    tagline: 'เฉียบคม คิดเร็วทำเร็ว',
  },
  {
    id: 'amber',
    name: 'Solar Sparks',
    thaiName: 'ทีมสุริยะทอง',
    color: '#FFB703',
    bgTint: 'rgba(255, 183, 3, 0.15)',
    tagline: 'พลังบวก สร้างสีสัน',
  },
  {
    id: 'emerald',
    name: 'Neon Titans',
    thaiName: 'ทีมมรกตพลังทีม',
    color: '#06D6A0',
    bgTint: 'rgba(6, 214, 160, 0.15)',
    tagline: 'ประสานใจ แข็งแกร่ง',
  },
  {
    id: 'violet',
    name: 'Plasma Minds',
    thaiName: 'ทีมพลาสมาไวโอเล็ต',
    color: '#9B5DE5',
    bgTint: 'rgba(155, 93, 229, 0.15)',
    tagline: 'กลยุทธ์ลึก แม่นยำ',
  },
];

export type ArenaPhase =
  | 'LOBBY'
  | 'WARMUP'
  | 'DISC_TEST'
  | 'SPEED_BATTLE'
  | 'CRAZY_CHOICE'
  | 'CHALLENGE_MODE'
  | 'LUCKY_DRAW'
  | 'POSE_GAME'
  | 'CHAMPION_DRAW'
  | 'FINAL_BATTLE'
  | 'CELEBRATE_REVEAL';

export const PHASE_ORDER: ArenaPhase[] = [
  'LOBBY',
  'WARMUP',
  'DISC_TEST',
  'SPEED_BATTLE',
  'CRAZY_CHOICE',
  'CHALLENGE_MODE',
  'LUCKY_DRAW',
  'POSE_GAME',
  'CHAMPION_DRAW',
  'CELEBRATE_REVEAL',
];

export interface HostSetPoseAnswerPayload {
  optionId: string;
}

export interface HostAwardPoseCorrectPayload {
  playerId: string;
  points?: number;
}

export interface HostTriggerChampionDrawPayload {
  action?: 'START' | 'REVEAL';
}

export type QuestionSubState =
  | 'INTRO'
  | 'COUNTDOWN'
  | 'MEMORY_PREVIEW'
  | 'ACTIVE'
  | 'LOCKED'
  | 'REVEAL'
  | 'LEADERBOARD';

export type DiscDimension = 'D' | 'I' | 'S' | 'C';

export type AnimalTotem = 'bull' | 'eagle' | 'mouse' | 'bear';
export type AnimalThai =
  | 'นักบุกเบิก'
  | 'นักสร้างแรงบันดาลใจ'
  | 'นักประสานงาน'
  | 'นักวิเคราะห์'
  | 'Dominance'
  | 'Influence'
  | 'Steadiness'
  | 'Conscientiousness'
  | 'D · Dominance'
  | 'I · Influence'
  | 'S · Steadiness'
  | 'C · Conscientiousness'
  | 'กระทิง'
  | 'อินทรี'
  | 'หนู'
  | 'หมี';
export type FocusAxis = 'D-What' | 'I-Who' | 'S-How' | 'C-Why';

export type PowerUpType = 'double' | 'steal' | 'shield' | 'risk';

export type StageCutoff = 'ALL' | 'TOP_10' | 'TOP_5' | 'TOP_3';

export type GiftType = 'rose' | 'coffee' | 'diamond' | 'crown';

export const GIFT_META: Record<
  GiftType,
  { name: string; emoji: string; points: number; color: string }
> = {
  rose: { name: 'Rose', emoji: '🌹', points: 10, color: '#FF4D6D' },
  coffee: { name: 'Coffee', emoji: '☕', points: 30, color: '#FFB703' },
  diamond: { name: 'Diamond', emoji: '💎', points: 100, color: '#00E5FF' },
  crown: { name: 'Crown', emoji: '👑', points: 300, color: '#9B5DE5' },
};

export interface LiveGiftEvent {
  id: string;
  senderId: string;
  senderName: string;
  senderEmployeeId?: string;
  targetPlayerId: string;
  targetPlayerName: string;
  giftType: GiftType;
  points: number;
  timestamp: number;
}

export interface GifterSummary {
  id: string;
  nickname: string;
  fullName?: string;
  employeeId?: string;
  avatar: string;
  giftScoreSent: number;
  lastTargetName?: string;
}

export interface WinnerAwardSummary {
  rank: number;
  id: string;
  nickname: string;
  fullName?: string;
  employeeId?: string;
  avatar: string;
  score: number;
  primaryStyle: DiscDimension;
}

export interface FanFavoriteSummary {
  id: string;
  nickname: string;
  fullName?: string;
  employeeId?: string;
  avatar: string;
  cheerCount: number;
  giftScore: number;
  totalLove: number;
  score: number;
}

export interface AudienceCheerEvent {
  id: string;
  senderName: string;
  targetPlayerId?: string;
  targetPlayerName?: string;
  emoji: string;
  timestamp: number;
}

export interface AudienceVotePoll {
  id: string;
  kind: 'SAVE_WILDCARD' | 'CHALLENGE_SABOTAGE';
  title: string;
  options: Array<{ id: string; label: string; subLabel?: string; count: number }>;
  active: boolean;
  closedAt?: number;
  winnerOptionId?: string;
}

export interface StageContenderSummary {
  id: string;
  nickname: string;
  fullName?: string;
  employeeId?: string;
  avatar: string;
  score: number;
  rank: number;
  cheerCount: number;
  supporterCount: number;
  giftScore: number;
  shieldActive: boolean;
  savedByAudience?: boolean;
}

export interface SupporterSummary {
  id: string;
  nickname: string;
  fullName?: string;
  employeeId?: string;
  avatar: string;
  backedPlayerName: string;
  supporterScore: number;
}

export interface HrDiscPlayerReport {
  id: string;
  rank: number;
  nickname: string;
  fullName: string;
  employeeId?: string;
  displayName: string;
  score: number;
  primaryStyle: DiscDimension;
  secondaryStyle: DiscDimension;
  animalThai?: string;
  focusAxis?: string;
  archetypeTitle: string;
  discPercent: DiscScores;
  avgReactionMs: number;
  fastDecisions: number;
  carefulDecisions: number;
  answerSwitches: number;
  riskAppetite: number;
  accuracyPct: number;
  superpower: string;
  growthTip: string;
  giftScoreSent: number;
  giftScoreReceived: number;
  limitations: string;
  hrDevelopmentPlan: string;
}

export type ChallengeKind = 'memory' | 'audio' | 'whats_wrong' | 'visual_logic';

export interface QuestionOption {
  id: string;
  label: string;
  emoji?: string;
  imageUrl?: string;
  discWeight?: DiscDimension;
}

export interface MemoryItem {
  symbol: string;
  color: string;
  label: string;
  count?: number;
}

export type VisualSceneId =
  | 'office_anomaly'
  | 'meeting_puzzle'
  | 'rocket_sequence'
  | 'company_logo'
  | 'fruit_pineapple'
  | 'wrench_tool'
  | 'motorcycles_5'
  | 'nokia_snake'
  | 'hi5_profile'
  | 'memory_retro_6'
  | 'memory_items_12'
  | 'whats_wrong_2'
  | 'wooden_shelf_jars';

export interface ArenaQuestion {
  id: string;
  phase: Exclude<ArenaPhase, 'LOBBY' | 'CELEBRATE_REVEAL'>;
  category: string;
  prompt: string;
  subtitle?: string;
  timeLimitSec: number;
  inputMode?: 'choice' | 'word_cloud' | 'text';
  imageUrl?: string;
  revealImageUrl?: string;
  videoUrl?: string;
  options: QuestionOption[];
  correctOptionId?: string;
  minorityBonus?: boolean;
  challengeKind?: ChallengeKind;
  memoryGrid?: MemoryItem[];
  audioNotes?: number[];
  visualSceneId?: VisualSceneId;
  pointsBase?: number;
  discContext?: string;
}

export interface DiscScores {
  D: number;
  I: number;
  S: number;
  C: number;
}

export interface BehavioralTelemetry {
  totalAnswers: number;
  avgReactionMs: number;
  fastDecisions: number;
  carefulDecisions: number;
  majorityMatches: number;
  independentChoices: number;
  competitivePowerUps: number;
  collaborativePowerUps: number;
  accuracyRate: number;
  // Extended in-game behavioral telemetry
  answerSwitches: number;
  riskCount: number;
  shieldCount: number;
  stealCount: number;
  doubleCount: number;
  riskAppetite: number;
  streakResilience: number;
  minReactionMs: number | null;
  maxReactionMs: number | null;
  reactionTimeHistory: number[];
  telemetryDisc: DiscScores;
  telemetryDiscRaw: DiscScores;
}

export interface ArchetypeProfile {
  primaryStyle: DiscDimension;
  secondaryStyle: DiscDimension;
  discTitle: string;
  discThaiTitle: string;
  archetypeName: string;
  archetypeThai: string;
  tagline: string;
  strengths: string[];
  teamTip: string;
  color: string;
  radar: DiscScores;
  // CAP Vision 4-Direction Animal Leadership & Hybrid Delta
  animalTotem: AnimalTotem;
  animalThai: AnimalThai;
  animalEmoji: string;
  focusAxis: FocusAxis;
  limitations: string[];
  communicationGuide: string[];
  coreValue?: string;
  blindSpot?: string;
  growthTip?: string;
  selfTestRadar: DiscScores;
  telemetryRadar: DiscScores;
  hybridDeltaSummary: string;
  instinctAnimalTotem: AnimalTotem;
  instinctAnimalThai: AnimalThai;
  instinctPulseText: string;
}

export interface LiveRoomDiscPulse {
  animalCounts: Record<DiscDimension, number>;
  telemetryAnimalCounts: Record<DiscDimension, number>;
  dominantStyle: DiscDimension;
  dominantAnimalThai: AnimalThai;
  avgReactionMs: number;
  fastDecisionRatio: number;
  riskPowerUpCount: number;
  shieldPowerUpCount: number;
  stealPowerUpCount: number;
  doublePowerUpCount: number;
  totalAnswerSwitches: number;
  facilitatorCue: string;
  roomInstinctHeadline: string;
}

export interface PlayerRecord {
  id: string;
  token: string;
  nickname: string;
  fullName?: string;
  employeeId?: string;
  teamId: TeamId;
  avatar: string;
  isBot: boolean;
  connected: boolean;
  score: number;
  prevRank: number;
  rank: number;
  rankGain: number;
  streak: number;
  maxStreak: number;
  correctCount: number;
  answeredCount: number;
  fastestCorrectMs: number | null;
  totalReactionMs: number;
  luckyPoints: number;
  powerUps: Record<PowerUpType, boolean>;
  discTestScores: DiscScores;
  discAnsweredIds: string[];
  telemetry: BehavioralTelemetry;
  profile: ArchetypeProfile;
}

export interface TeamStanding {
  teamId: TeamId;
  score: number;
  avgScore: number;
  memberCount: number;
  comboCount: number;
  shieldActive: boolean;
}

export interface LivePowerUpEvent {
  id: string;
  playerName: string;
  teamId: TeamId;
  powerUp: PowerUpType;
  targetTeamId?: TeamId;
  message: string;
  timestamp: number;
}

export interface LeaderboardMoments {
  fastestPlayer: { nickname: string; teamId: TeamId; value: string } | null;
  biggestClimber: { nickname: string; teamId: TeamId; value: string } | null;
  mostAccurate: { nickname: string; teamId: TeamId; value: string } | null;
  luckyPlayer: { nickname: string; teamId: TeamId; value: string } | null;
}

export interface QuestionStats {
  totalResponses: number;
  optionCounts: Record<string, number>;
  majorityOptionId: string | null;
  minorityOptionId: string | null;
  avgReactionMs: number;
}

export interface RoomPublicSnapshot {
  roomId: string;
  roomName: string;
  phase: ArenaPhase;
  subState: QuestionSubState;
  questionIndex: number;
  totalPhaseQuestions: number;
  currentQuestion: ArenaQuestion | null;
  timerRemainingSec: number;
  timerTotalSec: number;
  isPaused: boolean;
  isFrozen: boolean;
  isSuddenDeath: boolean;
  playerCount: number;
  humanCount: number;
  botCount: number;
  connectedCount: number;
  roomEnergy: number;
  questionStats: QuestionStats;
  teamStandings: TeamStanding[];
  topPlayers: Array<{
    id: string;
    nickname: string;
    fullName?: string;
    employeeId?: string;
    teamId: TeamId;
    avatar: string;
    score: number;
    rank: number;
    rankGain: number;
    streak: number;
    primaryStyle: DiscDimension;
    animalTotem?: AnimalTotem;
    animalThai?: AnimalThai;
    focusAxis?: FocusAxis;
  }>;
  discDistribution: Record<DiscDimension, number>;
  discPulse?: LiveRoomDiscPulse;
  wordCloudEntries?: Array<{ text: string; nickname: string; teamId: TeamId }>;
  recentPowerUps: LivePowerUpEvent[];
  moments: LeaderboardMoments;
  phaseCounts: Record<Exclude<ArenaPhase, 'LOBBY' | 'CELEBRATE_REVEAL'>, number>;
  tickMs: number;
  soloMode: boolean;
  stageCutoff: StageCutoff;
  stageContenderIds: string[];
  stageContenders: StageContenderSummary[];
  audienceCheers: AudienceCheerEvent[];
  audienceVote: AudienceVotePoll | null;
  topSupporters: SupporterSummary[];
  recentGifts: LiveGiftEvent[];
  topGifters: GifterSummary[];
  top10Winners: WinnerAwardSummary[];
  bestPredictorWinner: SupporterSummary | null;
  mvpGifterWinner: GifterSummary | null;
  fanFavoriteWinner: FanFavoriteSummary | null;
  poseExecutiveOptionId: string | null;
  poseAwardedPlayerIds: string[];
  championDrawWinnerId: string | null;
}

export interface PlayerPrivateState {
  id: string;
  token: string;
  nickname: string;
  fullName?: string;
  employeeId?: string;
  teamId: TeamId;
  avatar: string;
  score: number;
  rank: number;
  rankGain: number;
  streak: number;
  powerUps: Record<PowerUpType, boolean>;
  hasAnsweredCurrent: boolean;
  currentAnswerOptionId: string | null;
  currentPowerUp: PowerUpType | null;
  lastRoundDelta: number | null;
  lastRoundCorrect: boolean | null;
  lastRoundNote: string | null;
  discAnsweredCount: number;
  discTotalQuestions: number;
  profile: ArchetypeProfile;
  telemetry: BehavioralTelemetry;
  isOnStage: boolean;
  backedPlayerId: string | null;
  supporterScore: number;
  cheersSent: number;
  votedPollId: string | null;
  votedOptionId: string | null;
  giftScoreSent: number;
  giftScoreReceived: number;
}

export interface TeamDynamicsReport {
  headline: string;
  executiveSummary: string;
  dominantCulture: string;
  teamHighlights: Array<{
    teamName: string;
    strength: string;
    coachingTip: string;
  }>;
  facilitatorActions: string[];
  closingQuote: string;
}

export interface PlayerAIInsight {
  headline: string;
  behavioralObservation: string;
  superpower: string;
  blindSpot: string;
  actionTomorrow: string;
}

export const PHASE_META: Record<
  ArenaPhase,
  { step: string; label: string; thaiLabel: string; duration: string; accent: string }
> = {
  LOBBY: {
    step: '01',
    label: 'Check-in Lobby',
    thaiLabel: 'ลงทะเบียนเข้าสู่สมรภูมิ',
    duration: '00:00–00:04',
    accent: '#00E5FF',
  },
  WARMUP: {
    step: '01B',
    label: 'Warm-up Pulse',
    thaiLabel: 'อุ่นเครื่องปลุกพลังห้อง',
    duration: '00:04–00:08',
    accent: '#FFB703',
  },
  DISC_TEST: {
    step: '02',
    label: 'DISC Fun Test',
    thaiLabel: 'ค้นพบ Playing Style ของคุณ',
    duration: '00:08–00:20',
    accent: '#9B5DE5',
  },
  SPEED_BATTLE: {
    step: '03',
    label: 'Game 1: Speed Battle',
    thaiLabel: 'เร็วและแม่นยำ ชิงอันดับ Top 10',
    duration: '00:20–00:40',
    accent: '#00E5FF',
  },
  CRAZY_CHOICE: {
    step: '04',
    label: 'Game 2: Crazy Choice',
    thaiLabel: 'ทายใจคนส่วนใหญ่ในห้อง',
    duration: '00:40–01:00',
    accent: '#FFB703',
  },
  CHALLENGE_MODE: {
    step: '05',
    label: 'Game 3: Challenge Mode',
    thaiLabel: 'ภารกิจความจำ เสียง และจับผิดภาพ',
    duration: '01:00–01:18',
    accent: '#06D6A0',
  },
  LUCKY_DRAW: {
    step: '05A',
    label: 'Game 4: Red / Black Card',
    thaiLabel: 'เกมส์วัดดวง ใบแดง/ใบดำ',
    duration: '01:10–01:15',
    accent: '#FF4D6D',
  },
  POSE_GAME: {
    step: '05B',
    label: 'Game 5: Strike a Pose (Deciding Game)',
    thaiLabel: 'เกมตัดสิน! ท่าไหนใช่เลย (ตามผู้บริหาร)',
    duration: '01:15–01:22',
    accent: '#FFB703',
  },
  CHAMPION_DRAW: {
    step: '06',
    label: 'Champion Draw',
    thaiLabel: 'ลุ้นผู้ชนะเลิศ! กดลุ้นแชมป์ตัวจริง',
    duration: '01:22–01:26',
    accent: '#FF4D6D',
  },
  FINAL_BATTLE: {
    step: 'LEGACY',
    label: 'Final Battle (Legacy)',
    thaiLabel: 'รอบชิง (Legacy)',
    duration: '01:18–01:26',
    accent: '#FF4D6D',
  },
  CELEBRATE_REVEAL: {
    step: '07',
    label: 'Celebrate & DISC Reveal',
    thaiLabel: 'ประกาศผู้ชนะและเปิดเผยตัวตนทั้งห้อง',
    duration: '01:26–01:30',
    accent: '#FFB703',
  },
};

export const POWER_UP_META: Record<
  PowerUpType,
  { name: string; thaiDesc: string; color: string; shortTag: string }
> = {
  double: {
    name: '2X Point',
    thaiDesc: 'คะแนนข้อนี้คูณ 2 เมื่อตอบถูก',
    color: '#FFB703',
    shortTag: '2X',
  },
  steal: {
    name: 'Steal',
    thaiDesc: 'ขโมยคะแนน 350 แต้มจากทีมอันดับสูงกว่า',
    color: '#FF4D6D',
    shortTag: 'STEAL',
  },
  shield: {
    name: 'Shield',
    thaiDesc: 'กางโล่ป้องกันทีมจากการถูกขโมยคะแนน',
    color: '#00E5FF',
    shortTag: 'SHIELD',
  },
  risk: {
    name: 'Risk It',
    thaiDesc: 'ตอบถูก +2.5 เท่า · ตอบผิดโดนหัก 400 แต้ม',
    color: '#9B5DE5',
    shortTag: 'RISK',
  },
};

export const AVATAR_OPTIONS = ['⚡', '🔥', '🦊', '🦁', '🐼', '🚀', '🎯', '🌟', '🐉', '🦄', '🦉', '🐯'];
