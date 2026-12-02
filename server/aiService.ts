import { GoogleGenAI, Type } from '@google/genai';
import {
  TEAMS,
  type PlayerAIInsight,
  type PlayerRecord,
  type RoomPublicSnapshot,
  type TeamDynamicsReport,
} from '../src/shared/types.ts';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Settings > Secrets กรุณาตรวจสอบก่อนสร้างรายงาน AI'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateTeamDynamicsReport(
  snapshot: RoomPublicSnapshot
): Promise<TeamDynamicsReport> {
  const ai = createGeminiClient();

  const teamSummary = snapshot.teamStandings
    .map((t) => {
      const cfg = TEAMS.find((c) => c.id === t.teamId);
      return `- ${cfg?.thaiName ?? t.teamId} (${cfg?.name ?? ''}): คะแนนรวม ${t.score}, เฉลี่ย ${t.avgScore}/คน, สมาชิก ${t.memberCount} คน, Combo ${t.comboCount}`;
    })
    .join('\n');

  const prompt = `คุณคือ "ครูเด่น มาสเตอร์ฟา" วิทยากรอาวุโสด้าน Game-Based Learning และ Team Dynamics
กรุณาวิเคราะห์ข้อมูลจริงจากกิจกรรมเวิร์คช็อป Game Arena แล้วสรุปรายงานองค์กรเป็นภาษาไทยที่กระชับ ทรงพลัง สร้างแรงบันดาลใจ และนำไปใช้ต่อได้จริงในที่ทำงาน

ข้อมูลห้องกิจกรรม:
- ชื่อห้อง: ${snapshot.roomName}
- จำนวนผู้เข้าร่วมทั้งหมด: ${snapshot.playerCount} คน (ผู้เล่นจริง ${snapshot.humanCount} คน, บอทจำลอง ${snapshot.botCount} คน)
- พลังงานห้อง (Room Energy): ${snapshot.roomEnergy}%
- สัดส่วน DISC ทั้งห้อง:
  * D (The Boss / นักบุกเบิก): ${snapshot.discDistribution.D} คน
  * I (The Social Star / นักสร้างแรงบันดาลใจ): ${snapshot.discDistribution.I} คน
  * S (The Team Player / นักประสานงาน): ${snapshot.discDistribution.S} คน
  * C (The Master Mind / นักวิเคราะห์): ${snapshot.discDistribution.C} คน
- ผลคะแนน 5 ทีม:
${teamSummary}
- ไฮไลต์พิเศษ:
  * Fastest Player: ${snapshot.moments.fastestPlayer?.nickname ?? 'ยังไม่มี'} (${snapshot.moments.fastestPlayer?.value ?? '-'})
  * Most Accurate: ${snapshot.moments.mostAccurate?.nickname ?? 'ยังไม่มี'} (${snapshot.moments.mostAccurate?.value ?? '-'})
  * Biggest Climber: ${snapshot.moments.biggestClimber?.nickname ?? 'ยังไม่มี'} (${snapshot.moments.biggestClimber?.value ?? '-'})`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: {
            type: Type.STRING,
            description: 'พาดหัวรายงานสั้นๆ กระแทกใจ 1 บรรทัด',
          },
          executiveSummary: {
            type: Type.STRING,
            description: 'บทสรุปภาพรวมวัฒนธรรมทีมและจุดแข็งของทั้งองค์กร 3-4 ประโยค',
          },
          dominantCulture: {
            type: Type.STRING,
            description: 'ชื่อวัฒนธรรมหลักที่สะท้อนจากสัดส่วน DISC ของห้องนี้',
          },
          teamHighlights: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                teamName: { type: Type.STRING },
                strength: { type: Type.STRING },
                coachingTip: { type: Type.STRING },
              },
              required: ['teamName', 'strength', 'coachingTip'],
            },
            description: 'สรุปจุดแข็งและคำแนะนำสั้นๆ สำหรับ 3 ทีมเด่น',
          },
          facilitatorActions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 แนวทางที่วิทยากรหรือหัวหน้าทีมควรนำไป Debrief หลังจบเกม',
          },
          closingQuote: {
            type: Type.STRING,
            description: 'ประโยคปิดท้ายสร้างพลังใจสไตล์ CAP (Confident, Action, Proactive)',
          },
        },
        required: [
          'headline',
          'executiveSummary',
          'dominantCulture',
          'teamHighlights',
          'facilitatorActions',
          'closingQuote',
        ],
      },
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('AI ไม่สามารถสร้างรายงานได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
  }
  return JSON.parse(text) as TeamDynamicsReport;
}

export async function generatePlayerAIInsight(
  player: PlayerRecord
): Promise<PlayerAIInsight> {
  const ai = createGeminiClient();
  const teamCfg = TEAMS.find((t) => t.id === player.teamId);

  const prompt = `คุณคือ "ครูเด่น มาสเตอร์ฟา" โค้ชด้านจุดแข็งและ DISC ประจำกิจกรรม Game Arena
ช่วยวิเคราะห์โปรไฟล์รายบุคคลจากทั้งแบบทดสอบ DISC Fun Test และพฤติกรรมการเล่นจริงในเกม ให้กำลังใจ ชัดเจน อ่านสนุกใน 30 วินาที เป็นภาษาไทย

ข้อมูลผู้เล่น:
- ชื่อเล่น: ${player.nickname}
- ทีม: ${teamCfg?.thaiName ?? player.teamId}
- อันดับ: #${player.rank} (คะแนนรวม ${player.score.toLocaleString()} แต้ม)
- ผล DISC หลัก: ${player.profile.discTitle} (${player.profile.discThaiTitle})
- ฉายา Archetype: ${player.profile.archetypeName} (${player.profile.archetypeThai})
- คะแนน Radar DISC: D=${player.profile.radar.D}, I=${player.profile.radar.I}, S=${player.profile.radar.S}, C=${player.profile.radar.C}
- พฤติกรรมจริงในเกม:
  * ความเร็วเฉลี่ยในการตัดสินใจ: ${(player.telemetry.avgReactionMs / 1000).toFixed(2)} วินาที
  * อัตราความแม่นยำ: ${Math.round(player.telemetry.accuracyRate * 100)}%
  * การ์ดสายลุย (Steal/Risk): ${player.telemetry.competitivePowerUps} ครั้ง · การ์ดสายทีม (Shield/2X): ${player.telemetry.collaborativePowerUps} ครั้ง
  * เลือกตรงเสียงส่วนใหญ่: ${player.telemetry.majorityMatches} ครั้ง · เลือกคิดต่าง: ${player.telemetry.independentChoices} ครั้ง`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING, description: 'พาดหัวสะท้อนตัวตนสั้นๆ 1 บรรทัด' },
          behavioralObservation: {
            type: Type.STRING,
            description: 'สิ่งที่พฤติกรรมจริงในเกมฟ้องเกี่ยวกับสไตล์การตัดสินใจของคุณ 2 ประโยค',
          },
          superpower: {
            type: Type.STRING,
            description: 'พลังพิเศษที่คุณนำมาให้ทีมได้ทันที',
          },
          blindSpot: {
            type: Type.STRING,
            description: 'จุดที่ควรระวังเบาๆ อย่างสร้างสรรค์ (Psychological Safety)',
          },
          actionTomorrow: {
            type: Type.STRING,
            description: '1 สิ่งเล็กๆ ที่ลองนำไปใช้ในที่ทำงานพรุ่งนี้ได้เลย',
          },
        },
        required: [
          'headline',
          'behavioralObservation',
          'superpower',
          'blindSpot',
          'actionTomorrow',
        ],
      },
    },
  });

  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error('ไม่สามารถสร้างบทวิเคราะห์รายบุคคลได้ในขณะนี้');
  }
  return JSON.parse(text) as PlayerAIInsight;
}
