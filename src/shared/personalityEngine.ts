import type {
  AnimalThai,
  AnimalTotem,
  ArchetypeProfile,
  BehavioralTelemetry,
  DiscDimension,
  DiscScores,
  FocusAxis,
  LiveRoomDiscPulse,
  PlayerRecord,
} from './types';

export interface DiscStyleMeta {
  title: string;
  thaiTitle: string;
  animalTotem: AnimalTotem;
  animalThai: AnimalThai;
  animalEmoji: string;
  focusAxis: FocusAxis;
  keywords: string;
  color: string;
  baseStrengths: string[];
  limitations: string[];
  communicationGuide: string[];
  baseTeamTip: string;
  coreValue: string;
}

export const DISC_STYLE_INFO: Record<DiscDimension, DiscStyleMeta> = {
  D: {
    title: 'D — THE BOSS : กระทิง Dominance',
    thaiTitle: 'นักบุกเบิก · บ้าพลัง ดุดัน',
    animalTotem: 'bull',
    animalThai: 'นักบุกเบิก',
    animalEmoji: '🐂',
    focusAxis: 'D-What',
    keywords: 'เด็ดขาด · แข่งขันสูง · มุ่งเน้นการลงมือทำ',
    color: '#FF4D6D',
    baseStrengths: [
      'มุ่งมั่น เป้าหมายชัดเจน',
      'กระชับ ตรงประเด็น',
      'จริงจัง ตรงไปตรงมา',
      'ลุยแก้ไขปัญหาเก่ง ไม่ยอมแพ้',
      'มองภาพรวมได้ดี ตัดสินใจเร็ว',
    ],
    limitations: [
      'ก้าวร้าว ตรงๆ ทื่อๆ หรือเก็บอารมณ์ไม่อยู่',
      'ไม่ละเอียด สังเกตข้อผิดพลาดเล็กๆ',
      'บางครั้งไม่เข้าใจเป้าหมายหรือใช้วิธีตัวเอง',
    ],
    communicationGuide: [
      'พูดให้สั้น กระชับ ตรงประเด็น',
      'รู้เป้าหมายชัดเจน',
      'เตรียมข้อมูลให้พร้อม',
      'กำหนดตัวเลือกแล้วให้ตัดสินใจ',
    ],
    baseTeamTip: 'พูดให้สั้น กระชับ ตรงประเด็น รู้เป้าหมายชัดเจน เตรียมข้อมูลให้พร้อม และกำหนดตัวเลือกแล้วให้ตัดสินใจ',
    coreValue: 'ความสำเร็จตามเป้าหมาย',
  },
  I: {
    title: 'I — THE SOCIAL STAR : อินทรีย์ Influence',
    thaiTitle: 'นักสร้างแรงบันดาลใจ · ความสนุก อิสระ',
    animalTotem: 'eagle',
    animalThai: 'นักสร้างแรงบันดาลใจ',
    animalEmoji: '🦅',
    focusAxis: 'I-Who',
    keywords: 'กระฉับกระเฉง · เข้าสังคมเก่ง · ช่างแสดงออก',
    color: '#FFB703',
    baseStrengths: [
      'โดดเด่น กล้าแสดงออก',
      'ความคิดสร้างสรรค์ นอกกรอบ',
      'รอบรู้ ชอบข่าวสารใหม่ๆ',
      'มองการณ์ไกล อิสระ',
      'มนุษย์สัมพันธ์ดีเลิศ คุยสนุก',
    ],
    limitations: [
      'ไม่ชอบทำตามระบบ กฎเกณฑ์',
      'ขี้เบื่อ เปลี่ยนบ่อย หรือไม่ลงมือทำ',
      'พูดเก่งกว่าฟัง และไม่ถนัดรายละเอียดเชิงลึก',
    ],
    communicationGuide: [
      'เข้าหาด้วยความสนุก ร่าเริง',
      'ชื่นชมให้เกียรติ',
      'พูดคุยด้วยอารมณ์/จินตนาการ/แรงบันดาลใจ',
    ],
    baseTeamTip: 'เข้าหาด้วยความสนุก ร่าเริง ชื่นชมให้เกียรติ พูดคุยด้วยอารมณ์ จินตนาการ และแรงบันดาลใจ',
    coreValue: 'คำชื่นชม ความอิสระ ความแปลกใหม่ ความสนุก',
  },
  S: {
    title: 'S — THE TEAM PLAYER : หนู Steadiness',
    thaiTitle: 'นักประสานงาน · น่ารัก ใจดี อ่อนโยน',
    animalTotem: 'mouse',
    animalThai: 'นักประสานงาน',
    animalEmoji: '🐭',
    focusAxis: 'S-How',
    keywords: 'สนับสนุน · อดทน · ทำงานร่วมกับผู้อื่น',
    color: '#06D6A0',
    baseStrengths: [
      'รักสงบ สุภาพ อ่อนโยน',
      'ขี้เกรงใจ แคร์ความรู้สึก',
      'ชอบช่วยเหลือ',
      'เป็นผู้รับฟังที่ดี',
      'อดทน เก็บอารมณ์เก่ง',
    ],
    limitations: [
      'ไม่ชอบการเปลี่ยนแปลง',
      'ไม่กล้าแสดงออก ไม่กล้าปฏิเสธ',
      'สื่อสารไม่ชัดเจน ชอบคิดแทนคนอื่น',
    ],
    communicationGuide: [
      'ถามไถ่แสดงความห่วงใย',
      'เป็นมิตรอ่อนโยน',
      'ห้ามสั่ง/เร่งรัด/กดดัน',
      'ค่อยๆ เปิดโอกาสให้แสดงความรู้สึก',
    ],
    baseTeamTip: 'ถามไถ่แสดงความห่วงใย เป็นมิตรอ่อนโยน ห้ามสั่ง เร่งรัด หรือกดดัน และค่อยๆ เปิดโอกาสให้แสดงความรู้สึก',
    coreValue: 'ความสัมพันธ์ที่ดีและความร่วมมือ',
  },
  C: {
    title: 'C — THE MASTER MIND : หมี Conscientiousness',
    thaiTitle: 'นักวิเคราะห์ · นักวางแผน',
    animalTotem: 'bear',
    animalThai: 'นักวิเคราะห์',
    animalEmoji: '🐻',
    focusAxis: 'C-Why',
    keywords: 'วิเคราะห์เก่ง · แม่นยำ · ใส่ใจรายละเอียด',
    color: '#38BDF8',
    baseStrengths: [
      'นิ่ง เงียบ สงบ รอบคอบ',
      'อนุรักษ์นิยม ปกป้องมาตรฐาน',
      'ความสมบูรณ์แบบ ละเอียด',
      'วิเคราะห์ข้อมูล หลักฐาน แม่นยำ',
      'เตรียมงานล่วงหน้า ช้าแต่ชัวร์',
    ],
    limitations: [
      'เข้มงวด กฎกติกาเยอะ ไม่ยืดหยุ่น',
      'ไม่ชอบการตัดสินใจเร่งด่วน ไม่ชอบเสี่ยง',
      'ช้าเพราะเก็บรายละเอียด หรือจุกจิกเกินจำเป็น',
    ],
    communicationGuide: [
      'เตรียมตัวล่วงหน้า',
      'มีข้อมูลครบถ้วนเหตุผลเปรียบเทียบข้อดี-ข้อเสีย',
      'ให้เวลาคิดวิเคราะห์',
      'ทำตามกำหนดข้อตกลง',
    ],
    baseTeamTip: 'เตรียมตัวล่วงหน้า มีข้อมูลครบถ้วนเหตุผลเปรียบเทียบข้อดี-ข้อเสีย ให้เวลาคิดวิเคราะห์ และทำตามกำหนดข้อตกลง',
    coreValue: 'ความปลอดภัย ข้อมูล วางแผนล่วงหน้า ช้าแต่ชัวร์',
  },
};

interface ArchetypeDef {
  name: string;
  thai: string;
  tagline: string;
}

const ARCHETYPE_MATRIX: Record<string, ArchetypeDef> = {
  'D-I': {
    name: 'D/I · Driving Influencer',
    thai: 'D/I · ผู้นำขับเคลื่อนและสร้างแรงบันดาลใจ',
    tagline: 'กล้านำ กล้าปลุกพลัง เปลี่ยนวิกฤตเป็นโอกาสในเสี้ยววินาที',
  },
  'D-C': {
    name: 'D/C · Strategic Executor',
    thai: 'D/C · ผู้นำเชิงกลยุทธ์และผลลัพธ์',
    tagline: 'ตัดสินใจเฉียบขาดบนฐานข้อมูล ชนะด้วยความเร็วที่คำนวณมาแล้ว',
  },
  'D-S': {
    name: 'D/S · Decisive Supporter',
    thai: 'D/S · ผู้นำเด็ดเดี่ยวและดูแลทีม',
    tagline: 'มุ่งชัยชนะแต่ไม่เคยทิ้งใครไว้ข้างหลัง พร้อมสนับสนุนเพื่อนร่วมทีม',
  },
  'I-D': {
    name: 'I/D · Energetic Catalyst',
    thai: 'I/D · นักสร้างพลังและเร่งเป้าหมาย',
    tagline: 'เร่งอุณหภูมิห้องให้เดือดด้วยพลังบวกและแอ็กชันที่ทุกคนอยากตาม',
  },
  'I-S': {
    name: 'I/S · Warm Connector',
    thai: 'I/S · นักเชื่อมใจและสร้างบรรยากาศ',
    tagline: 'อ่านอารมณ์คนเก่ง สร้างเสียงหัวเราะและความร่วมมือได้ทุกวงสนทนา',
  },
  'I-C': {
    name: 'I/C · Creative Thinker',
    thai: 'I/C · นักคิดนอกกรอบมีตรรกะ',
    tagline: 'ผสมผสานไอเดียสุดจี๊ดเข้ากับตรรกะที่คาดไม่ถึง',
  },
  'S-I': {
    name: 'S/I · Team Harmonizer',
    thai: 'S/I · ผู้ประสานใจและสร้างความร่วมมือ',
    tagline: 'จับจังหวะคนส่วนใหญ่แม่นยำและทำให้ทุกคนรู้สึกเป็นส่วนหนึ่งของทีม',
  },
  'S-C': {
    name: 'S/C · Reliable Specialist',
    thai: 'S/C · ผู้พิทักษ์คุณภาพและความสม่ำเสมอ',
    tagline: 'นิ่ง สุขุม แม่นยำ และเป็นกำลังสนับสนุนที่ไว้ใจได้ในทุกรอบชี้ชะตา',
  },
  'S-D': {
    name: 'S/D · Steady Achiever',
    thai: 'S/D · ผู้ใจเย็นแต่มุ่งมั่นสู่เป้าหมาย',
    tagline: 'ใจเย็นแต่เด็ดเดี่ยว ยืนหยัดพาทีมข้ามจังหวะกดดันได้อย่างมั่นคง',
  },
  'C-D': {
    name: 'C/D · Analytical Strategist',
    thai: 'C/D · นักวิเคราะห์และวางแผนเฉียบขาด',
    tagline: 'อ่านเกมขาด วิเคราะห์ไว และลงมือในจังหวะที่คุ้มค่าที่สุด',
  },
  'C-S': {
    name: 'C/S · Precision Architect',
    thai: 'C/S · นักออกแบบระบบและรายละเอียด',
    tagline: 'เก็บทุกรายละเอียด วางโครงสร้างเป๊ะ ช่วยทีมลดความผิดพลาดเป็นศูนย์',
  },
  'C-I': {
    name: 'C/I · Insightful Innovator',
    thai: 'C/I · นักคิดวิเคราะห์เชิงสร้างสรรค์',
    tagline: 'เห็นรูปแบบที่คนอื่นมองข้ามและถ่ายทอดเรื่องซับซ้อนให้สนุกเข้าใจง่าย',
  },
};

export function createInitialTelemetry(): BehavioralTelemetry {
  return {
    totalAnswers: 0,
    avgReactionMs: 0,
    fastDecisions: 0,
    carefulDecisions: 0,
    majorityMatches: 0,
    independentChoices: 0,
    competitivePowerUps: 0,
    collaborativePowerUps: 0,
    accuracyRate: 0,
    answerSwitches: 0,
    riskCount: 0,
    shieldCount: 0,
    stealCount: 0,
    doubleCount: 0,
    riskAppetite: 0,
    streakResilience: 0,
    minReactionMs: null,
    maxReactionMs: null,
    reactionTimeHistory: [],
    telemetryDisc: { D: 25, I: 25, S: 25, C: 25 },
    telemetryDiscRaw: { D: 0, I: 0, S: 0, C: 0 },
  };
}

function normalizeDiscScores(raw: DiscScores, minFloor = 28): DiscScores {
  const maxVal = Math.max(raw.D, raw.I, raw.S, raw.C, 40);
  const norm = (v: number) => Math.max(minFloor, Math.min(100, Math.round((v / maxVal) * 96)));
  return {
    D: norm(raw.D),
    I: norm(raw.I),
    S: norm(raw.S),
    C: norm(raw.C),
  };
}

function rankDimensions(scores: DiscScores): Array<[DiscDimension, number]> {
  return (
    [
      ['D', scores.D],
      ['I', scores.I],
      ['S', scores.S],
      ['C', scores.C],
    ] as Array<[DiscDimension, number]>
  ).sort((a, b) => b[1] - a[1]);
}

export function computeTelemetryDisc(telemetry: BehavioralTelemetry): {
  raw: DiscScores;
  normalized: DiscScores;
  dominant: DiscDimension;
} {
  const base = telemetry.telemetryDiscRaw ?? { D: 0, I: 0, S: 0, C: 0 };
  let rawD = base.D;
  let rawI = base.I;
  let rawS = base.S;
  let rawC = base.C;

  if (telemetry.totalAnswers > 0) {
    // Reaction speed: fast (<3.8s) boosts D & I; deliberate (>6.5s) boosts C & S
    rawD += telemetry.fastDecisions * 3.5;
    rawI += telemetry.fastDecisions * 2.0;
    rawC += telemetry.carefulDecisions * 3.5;
    rawS += telemetry.carefulDecisions * 2.0;

    // Granular power-up signals (fallback to competitive/collaborative if counts are 0)
    const hasGranularPowerUps =
      (telemetry.riskCount ?? 0) +
        (telemetry.stealCount ?? 0) +
        (telemetry.shieldCount ?? 0) +
        (telemetry.doubleCount ?? 0) >
      0;

    if (hasGranularPowerUps) {
      rawD += (telemetry.riskCount ?? 0) * 8 + (telemetry.stealCount ?? 0) * 7;
      rawI += (telemetry.riskCount ?? 0) * 4 + (telemetry.stealCount ?? 0) * 4;
      rawS += (telemetry.shieldCount ?? 0) * 8 + (telemetry.doubleCount ?? 0) * 4;
      rawC += (telemetry.doubleCount ?? 0) * 6 + (telemetry.shieldCount ?? 0) * 4;
    } else {
      rawD += telemetry.competitivePowerUps * 8;
      rawI += telemetry.competitivePowerUps * 4;
      rawS += telemetry.collaborativePowerUps * 8;
      rawC += telemetry.collaborativePowerUps * 4;
    }

    // Crazy Choice conformity vs independence
    rawS += telemetry.majorityMatches * 5;
    rawI += telemetry.majorityMatches * 4;
    rawC += telemetry.independentChoices * 5;
    rawD += telemetry.independentChoices * 4;

    // Hesitation / answer switching signals careful rethinking (C/S) vs decisive lock-in (D)
    const switches = telemetry.answerSwitches ?? 0;
    if (switches > 0) {
      rawC += Math.min(18, switches * 2.5);
      rawS += Math.min(12, switches * 1.5);
    } else if (telemetry.fastDecisions >= 2) {
      rawD += 4;
    }

    // High accuracy reinforces C
    if (telemetry.accuracyRate >= 0.7 && telemetry.totalAnswers >= 3) {
      rawC += 8;
    }

    // Streak resilience reinforces D & C
    if ((telemetry.streakResilience ?? 0) >= 3) {
      rawD += 4;
      rawC += 3;
    }
  }

  const raw: DiscScores = { D: rawD, I: rawI, S: rawS, C: rawC };
  const shiftedForNorm: DiscScores = {
    D: 20 + rawD,
    I: 20 + rawI,
    S: 20 + rawS,
    C: 20 + rawC,
  };
  const normalized = normalizeDiscScores(shiftedForNorm);
  const dominant = rankDimensions(raw)[0][0];

  return { raw, normalized, dominant };
}

function buildHybridDeltaSummary(
  selfStyle: DiscDimension,
  instinctStyle: DiscDimension,
  telemetry: BehavioralTelemetry
): string {
  const selfMeta = DISC_STYLE_INFO[selfStyle];
  const instinctMeta = DISC_STYLE_INFO[instinctStyle];

  if (telemetry.totalAnswers < 2) {
    return `กำลังเก็บสัญชาตญาณในสนามจริง — ลุยต่ออีกนิดเพื่อเทียบตัวตน "${selfMeta.animalThai}" ในแบบทดสอบกับเกมจริง!`;
  }

  if (selfStyle === instinctStyle) {
    return `ตัวตนในแบบทดสอบและสัญชาตญาณในสนามจริงตรงกันเป๊ะ! คุณคือสาย${instinctMeta.animalThai} (${instinctMeta.focusAxis}) ตัวจริงเสียงจริง`;
  }

  const avgSec = telemetry.avgReactionMs > 0 ? (telemetry.avgReactionMs / 1000).toFixed(1) : null;
  let reason = '';
  if (instinctStyle === 'D' && telemetry.fastDecisions >= 2) {
    reason = avgSec ? ` เพราะในสนามจริงคุณตัดสินใจไวเฉลี่ย ${avgSec}s และกล้าลุย!` : ' เพราะในสนามจริงคุณตัดสินใจไวและกล้าลุย!';
  } else if (instinctStyle === 'C' && (telemetry.carefulDecisions >= 2 || telemetry.accuracyRate >= 0.7)) {
    reason = ' เพราะคุณชั่งน้ำหนักข้อมูลแม่นยำและรอบคอบกว่าที่คิด!';
  } else if (instinctStyle === 'S' && telemetry.majorityMatches >= 1) {
    reason = ' เพราะคุณอ่านจังหวะเพื่อนร่วมห้องและซัพพอร์ตทีมเก่งมาก!';
  } else if (instinctStyle === 'I') {
    reason = ' เพราะคุณเล่นด้วยพลังบวกและความกล้าแสดงออกในจังหวะสำคัญ!';
  }

  return `ในแบบทดสอบคุณดูเหมือน${selfMeta.animalThai} (${selfMeta.focusAxis}) แต่ในสนามจริงสัญชาตญาณคุณพุ่งแบบ${instinctMeta.animalThai} (${instinctMeta.focusAxis})!${reason}`;
}

function buildInstinctPulseText(
  instinctStyle: DiscDimension,
  telemetry: BehavioralTelemetry
): string {
  const meta = DISC_STYLE_INFO[instinctStyle];
  if (telemetry.totalAnswers === 0) {
    return `${meta.animalEmoji} รอเก็บสัญญาณจากสนามจริง`;
  }
  const avgSec = (telemetry.avgReactionMs / 1000).toFixed(1);
  return `${meta.animalEmoji} สัญชาตญาณ${meta.animalThai}กำลังมา · ${avgSec}s avg`;
}

export function computeHybridProfile(
  discTestScores: DiscScores,
  telemetry: BehavioralTelemetry
): ArchetypeProfile {
  const selfRaw: DiscScores = {
    D: 20 + discTestScores.D * 10,
    I: 20 + discTestScores.I * 10,
    S: 20 + discTestScores.S * 10,
    C: 20 + discTestScores.C * 10,
  };
  const selfTestRadar = normalizeDiscScores(selfRaw);
  const selfStyle = rankDimensions(selfRaw)[0][0];

  const telemetryResult = computeTelemetryDisc(telemetry);
  const telemetryRadar = telemetryResult.normalized;
  const instinctStyle = telemetryResult.dominant;
  const instinctMeta = DISC_STYLE_INFO[instinctStyle];

  const combinedRaw: DiscScores = {
    D: selfRaw.D + telemetryResult.raw.D,
    I: selfRaw.I + telemetryResult.raw.I,
    S: selfRaw.S + telemetryResult.raw.S,
    C: selfRaw.C + telemetryResult.raw.C,
  };
  const radar = normalizeDiscScores(combinedRaw);
  const ranked = rankDimensions(combinedRaw);

  const primaryStyle = ranked[0][0];
  const secondaryStyle = ranked[1][0];
  const baseInfo = DISC_STYLE_INFO[primaryStyle];
  const archetype = ARCHETYPE_MATRIX[`${primaryStyle}-${secondaryStyle}`] ?? {
    name: `The Pioneer ${baseInfo.animalThai}`,
    thai: `${baseInfo.animalThai}สายลุย`,
    tagline: 'พร้อมลงมือและเรียนรู้ไปกับทีมในทุกสถานการณ์',
  };

  return {
    primaryStyle,
    secondaryStyle,
    discTitle: baseInfo.title,
    discThaiTitle: baseInfo.thaiTitle,
    archetypeName: archetype.name,
    archetypeThai: archetype.thai,
    tagline: archetype.tagline,
    strengths: baseInfo.baseStrengths,
    teamTip: baseInfo.baseTeamTip,
    color: baseInfo.color,
    radar,
    animalTotem: baseInfo.animalTotem,
    animalThai: baseInfo.animalThai,
    animalEmoji: baseInfo.animalEmoji,
    focusAxis: baseInfo.focusAxis,
    limitations: baseInfo.limitations,
    communicationGuide: baseInfo.communicationGuide,
    coreValue: baseInfo.coreValue,
    blindSpot: baseInfo.limitations[0],
    growthTip: baseInfo.baseTeamTip,
    selfTestRadar,
    telemetryRadar,
    hybridDeltaSummary: buildHybridDeltaSummary(selfStyle, instinctStyle, telemetry),
    instinctAnimalTotem: instinctMeta.animalTotem,
    instinctAnimalThai: instinctMeta.animalThai,
    instinctPulseText: buildInstinctPulseText(instinctStyle, telemetry),
  };
}

export function computeRoomDiscPulse(
  players: Array<Pick<PlayerRecord, 'profile' | 'telemetry'>>
): LiveRoomDiscPulse {
  const animalCounts: Record<DiscDimension, number> = { D: 0, I: 0, S: 0, C: 0 };
  const telemetryAnimalCounts: Record<DiscDimension, number> = { D: 0, I: 0, S: 0, C: 0 };

  let totalReactionSum = 0;
  let reactionPlayers = 0;
  let fastSum = 0;
  let totalAnswersSum = 0;
  let riskPowerUpCount = 0;
  let shieldPowerUpCount = 0;
  let stealPowerUpCount = 0;
  let doublePowerUpCount = 0;
  let totalAnswerSwitches = 0;

  for (const p of players) {
    animalCounts[p.profile.primaryStyle] += 1;
    const tDom = computeTelemetryDisc(p.telemetry).dominant;
    telemetryAnimalCounts[tDom] += 1;

    if (p.telemetry.totalAnswers > 0) {
      totalReactionSum += p.telemetry.avgReactionMs;
      reactionPlayers += 1;
      fastSum += p.telemetry.fastDecisions;
      totalAnswersSum += p.telemetry.totalAnswers;
    }

    riskPowerUpCount += p.telemetry.riskCount ?? 0;
    shieldPowerUpCount += p.telemetry.shieldCount ?? 0;
    stealPowerUpCount += p.telemetry.stealCount ?? 0;
    doublePowerUpCount += p.telemetry.doubleCount ?? 0;
    totalAnswerSwitches += p.telemetry.answerSwitches ?? 0;
  }

  const dominantStyle = rankDimensions(animalCounts)[0][0];
  const dominantMeta = DISC_STYLE_INFO[dominantStyle];
  const avgReactionMs = reactionPlayers > 0 ? Math.round(totalReactionSum / reactionPlayers) : 0;
  const fastDecisionRatio = totalAnswersSum > 0 ? Number((fastSum / totalAnswersSum).toFixed(2)) : 0;

  const cueByStyle: Record<DiscDimension, string> = {
    D: 'ห้องนี้ D — THE BOSS (นักบุกเบิก) เยอะ! ลองใช้โจทย์ชวนคิดรอบคอบในรอบ Challenge เพื่อดึงพลัง C — THE MASTER MIND ออกมา',
    I: 'ห้องนี้ I — THE SOCIAL STAR (นักสร้างแรงบันดาลใจ) คึกคัก! พลังบวกสูงมาก ชวนล็อกเป้าหมายให้ชัดก่อนเข้า Final Battle',
    S: 'ห้องนี้ S — THE TEAM PLAYER (นักประสานงาน) อบอุ่น! บรรยากาศร่วมมือดีเยี่ยม ลองกระตุ้นให้กล้าตัดสินใจไวขึ้นในรอบถัดไป',
    C: 'ห้องนี้ C — THE MASTER MIND (นักวิเคราะห์) แม่นยำ! วิเคราะห์เป๊ะมาก ลองเร่งจังหวะด้วย Speed Battle เพื่อปลุกพลัง D — THE BOSS',
  };

  const roomInstinctHeadline =
    players.length === 0
      ? 'รอผู้เล่นเข้าสู่สมรภูมิเพื่อจับชีพจร DISC ทั้งห้อง'
      : `พลังห้องนำโดย ${dominantMeta.animalEmoji} ${dominantMeta.title} (${dominantMeta.thaiTitle}) · เฉลี่ย ${
          avgReactionMs > 0 ? `${(avgReactionMs / 1000).toFixed(1)}s` : '—'
        }`;

  return {
    animalCounts,
    telemetryAnimalCounts,
    dominantStyle,
    dominantAnimalThai: dominantMeta.animalThai,
    avgReactionMs,
    fastDecisionRatio,
    riskPowerUpCount,
    shieldPowerUpCount,
    stealPowerUpCount,
    doublePowerUpCount,
    totalAnswerSwitches,
    facilitatorCue: cueByStyle[dominantStyle],
    roomInstinctHeadline,
  };
}
