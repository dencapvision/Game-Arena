import type {
  ArchetypeProfile,
  BehavioralTelemetry,
  DiscDimension,
  DiscScores,
} from './types';

export const DISC_STYLE_INFO: Record<
  DiscDimension,
  {
    title: string;
    thaiTitle: string;
    keywords: string;
    color: string;
    baseStrengths: string[];
    baseTeamTip: string;
  }
> = {
  D: {
    title: 'D — THE BOSS',
    thaiTitle: 'นักบุกเบิก',
    keywords: 'Decisive · Competitive · Action-Oriented',
    color: '#FF4D6D',
    baseStrengths: [
      'กล้าตัดสินใจรวดเร็วภายใต้ความกดดัน',
      'มุ่งเน้นผลลัพธ์และพาทีมฝ่าจุดตันได้ไว',
      'ชอบความท้าทายและการแข่งขันที่ชัดเจน',
    ],
    baseTeamTip: 'เปิดพื้นที่รับฟังมุมมองละเอียดจากสาย C และจังหวะจากสาย S ก่อนเร่งสปีดเต็มกำลัง',
  },
  I: {
    title: 'I — THE SOCIAL STAR',
    thaiTitle: 'นักสร้างแรงบันดาลใจ',
    keywords: 'Energetic · Social · Expressive',
    color: '#FFB703',
    baseStrengths: [
      'สร้างพลังบวกและบรรยากาศสนุกให้ทีมตื่นตัว',
      'เชื่อมโยงคนเก่ง สื่อสารโน้มน้าวได้เป็นธรรมชาติ',
      'กล้าคิดนอกกรอบและเปิดรับไอเดียใหม่ๆ',
    ],
    baseTeamTip: 'จับคู่กับสาย C หรือ D เพื่อช่วยล็อกกรอบเวลาและเปลี่ยนไอเดียสุดล้ำให้จบงานได้เป๊ะ',
  },
  S: {
    title: 'S — THE TEAM PLAYER',
    thaiTitle: 'นักประสานงาน',
    keywords: 'Supportive · Patient · Collaborative',
    color: '#06D6A0',
    baseStrengths: [
      'รักษาสมดุลและความปลอดภัยทางใจในทีมได้ดีเยี่ยม',
      'รับฟังลึกซึ้ง เป็นเสาหลักที่ทุกคนไว้วางใจได้',
      'มองเห็นความต้องการของคนส่วนใหญ่และช่วยประสานรอยร้าว',
    ],
    baseTeamTip: 'กล้าส่งเสียงเสนอความคิดเห็นของตัวเองเร็วขึ้นในจังหวะเร่งด่วน ทีมต้องการมุมมองที่รอบด้านของคุณ',
  },
  C: {
    title: 'C — THE MASTER MIND',
    thaiTitle: 'นักวิเคราะห์',
    keywords: 'Analytical · Accurate · Detail-Oriented',
    color: '#38BDF8',
    baseStrengths: [
      'วิเคราะห์ข้อมูลแม่นยำ รอบคอบ และจับจุดผิดพลาดได้ไว',
      'วางแผนเป็นระบบ ลดความเสี่ยงก่อนลงมือจริง',
      'ตัดสินใจด้วยเหตุผลมากกว่ากระแสหรืออารมณ์',
    ],
    baseTeamTip: 'แชร์เหตุผลสั้นๆ กระชับก่อนลงรายละเอียดลึก เพื่อให้สาย D และ I ตามเกมทันและตัดสินใจร่วมกันได้ไวขึ้น',
  },
};

interface ArchetypeDef {
  name: string;
  thai: string;
  tagline: string;
}

const ARCHETYPE_MATRIX: Record<string, ArchetypeDef> = {
  'D-I': {
    name: 'The Pioneer',
    thai: 'ผู้บุกเบิกสายลุย',
    tagline: 'กล้านำ กล้าปลุกพลัง เปลี่ยนวิกฤตเป็นโอกาสในเสี้ยววินาที',
  },
  'D-C': {
    name: 'The Trailblazer',
    thai: 'แม่ทัพวางหมาก',
    tagline: 'ตัดสินใจเฉียบขาดบนฐานข้อมูล ชนะด้วยความเร็วที่คำนวณมาแล้ว',
  },
  'D-S': {
    name: 'The Commander',
    thai: 'กัปตันพิทักษ์ทีม',
    tagline: 'มุ่งชัยชนะแต่ไม่เคยทิ้งใครไว้ข้างหลัง พร้อมกางโล่ให้เพื่อนร่วมทีม',
  },
  'I-D': {
    name: 'The Catalyst',
    thai: 'ตัวจุดประกายพลัง',
    tagline: 'เร่งอุณหภูมิห้องให้เดือดด้วยพลังบวกและแอ็กชันที่ทุกคนอยากตาม',
  },
  'I-S': {
    name: 'The Spark',
    thai: 'ผู้เชื่อมใจทั้งห้อง',
    tagline: 'อ่านอารมณ์คนเก่ง สร้างเสียงหัวเราะและความร่วมมือได้ทุกวงสนทนา',
  },
  'I-C': {
    name: 'The Maverick',
    thai: 'นักสร้างสรรค์นอกกรอบ',
    tagline: 'ผสมผสานไอเดียสุดจี๊ดเข้ากับตรรกะที่คาดไม่ถึง',
  },
  'S-I': {
    name: 'The Harmonizer',
    thai: 'นักประสานใจมือทอง',
    tagline: 'จับจังหวะคนส่วนใหญ่แม่นยำและทำให้ทุกคนรู้สึกเป็นส่วนหนึ่งของทีม',
  },
  'S-C': {
    name: 'The Guardian',
    thai: 'ผู้พิทักษ์มาตรฐานทีม',
    tagline: 'นิ่ง สุขุม แม่นยำ และเป็นกำลังสนับสนุนที่ไว้ใจได้ในทุกรอบชี้ชะตา',
  },
  'S-D': {
    name: 'The Anchor',
    thai: 'หลักชัยสายลุยเงียบ',
    tagline: 'ใจเย็นแต่เด็ดเดี่ยว ยืนหยัดพาทีมข้ามจังหวะกดดันได้อย่างมั่นคง',
  },
  'C-D': {
    name: 'The Strategist',
    thai: 'นักกลยุทธ์ไร้พ่าย',
    tagline: 'อ่านเกมขาด วิเคราะห์ไว และลงมือในจังหวะที่คุ้มค่าที่สุด',
  },
  'C-S': {
    name: 'The Architect',
    thai: 'สถาปนิกความแม่นยำ',
    tagline: 'เก็บทุกรายละเอียด วางโครงสร้างเป๊ะ ช่วยทีมลดความผิดพลาดเป็นศูนย์',
  },
  'C-I': {
    name: 'The Visionary',
    thai: 'นักคิดอนาคต',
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
  };
}

export function computeHybridProfile(
  discTestScores: DiscScores,
  telemetry: BehavioralTelemetry
): ArchetypeProfile {
  // Base score starts from explicit DISC Fun Test (each pick adds 10 pts)
  let rawD = 20 + discTestScores.D * 10;
  let rawI = 20 + discTestScores.I * 10;
  let rawS = 20 + discTestScores.S * 10;
  let rawC = 20 + discTestScores.C * 10;

  // Hybrid behavioral telemetry overlay (real in-game decisions!)
  if (telemetry.totalAnswers > 0) {
    // Reaction speed: fast (<3.8s) boosts D & I; deliberate (>6.5s) boosts C & S
    rawD += telemetry.fastDecisions * 3.5;
    rawI += telemetry.fastDecisions * 2.0;
    rawC += telemetry.carefulDecisions * 3.5;
    rawS += telemetry.carefulDecisions * 2.0;

    // Power-up choices: Steal/Risk boosts D/I; Shield/2X boosts S/C
    rawD += telemetry.competitivePowerUps * 8;
    rawI += telemetry.competitivePowerUps * 4;
    rawS += telemetry.collaborativePowerUps * 8;
    rawC += telemetry.collaborativePowerUps * 4;

    // Crazy Choice conformity vs independence
    rawS += telemetry.majorityMatches * 5;
    rawI += telemetry.majorityMatches * 4;
    rawC += telemetry.independentChoices * 5;
    rawD += telemetry.independentChoices * 4;

    // High accuracy reinforces C
    if (telemetry.accuracyRate >= 0.7) {
      rawC += 8;
    }
  }

  // Normalize to 25..100 scale for Radar Chart clarity
  const maxVal = Math.max(rawD, rawI, rawS, rawC, 40);
  const normalize = (v: number) => Math.max(28, Math.min(100, Math.round((v / maxVal) * 96)));

  const radar: DiscScores = {
    D: normalize(rawD),
    I: normalize(rawI),
    S: normalize(rawS),
    C: normalize(rawC),
  };

  const ranked = (
    [
      ['D', rawD],
      ['I', rawI],
      ['S', rawS],
      ['C', rawC],
    ] as Array<[DiscDimension, number]>
  ).sort((a, b) => b[1] - a[1]);

  const primaryStyle = ranked[0][0];
  const secondaryStyle = ranked[1][0];
  const baseInfo = DISC_STYLE_INFO[primaryStyle];
  const archetype = ARCHETYPE_MATRIX[`${primaryStyle}-${secondaryStyle}`] ?? {
    name: 'The Pioneer',
    thai: 'ผู้บุกเบิกสายลุย',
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
  };
}
