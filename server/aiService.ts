import { GoogleGenAI, Type } from '@google/genai';
import type {
  PlayerAIInsight,
  PlayerRecord,
  RoomPublicSnapshot,
  TeamDynamicsReport,
} from '../src/shared/types.ts';

function getDeepSeekApiKey(): string | null {
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  return key ? key : null;
}

function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

async function callDeepSeekJson<T>(
  systemPrompt: string,
  userPrompt: string
): Promise<T> {
  const apiKey = getDeepSeekApiKey();
  if (!apiKey) {
    throw new Error('ยังไม่ได้ตั้งค่า DEEPSEEK_API_KEY หรือ GEMINI_API_KEY บนเซิร์ฟเวอร์');
  }

  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      response_format: { type: 'json_object' },
      temperature: 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`DeepSeek API error (${res.status}): ${errText || res.statusText}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('DeepSeek AI ไม่สามารถสร้างรายงานได้ในขณะนี้');
  }
  return JSON.parse(content) as T;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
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
  const topWinnersText =
    snapshot.top10Winners.length > 0
      ? snapshot.top10Winners
          .slice(0, 10)
          .map(
            (w) =>
              `- #${w.rank} ${w.fullName ? `${w.fullName} (${w.nickname})` : w.nickname}${
                w.employeeId ? ` [${w.employeeId}]` : ''
              }: ${w.score.toLocaleString()} แต้ม · สไตล์ ${w.primaryStyle}`
          )
          .join('\n')
      : '- ยังไม่มีข้อมูลผู้ชนะ';

  const stageContendersText =
    snapshot.stageContenders.length > 0
      ? snapshot.stageContenders
          .slice(0, 10)
          .map(
            (c) =>
              `- #${c.rank} ${c.nickname}: ${c.score.toLocaleString()} แต้ม (เชียร์ ${c.cheerCount}, ของขวัญ +${c.giftScore})`
          )
          .join('\n')
      : '- ยังไม่มีผู้เข้ารอบบนเวที';

  const prompt = `คุณคือ "ครูเด่น มาสเตอร์ฟา" วิทยากรอาวุโสด้าน Game-Based Learning และ Organizational DISC Dynamics
กรุณาวิเคราะห์ข้อมูลจริงจากกิจกรรมเวิร์คช็อป Game Arena (Solo Mode + Stage Knockout Top 10 -> Top 5 -> Top 3 + Live Audience Engagement) แล้วสรุปรายงานองค์กรเป็นภาษาไทยที่กระชับ ทรงพลัง สร้างแรงบันดาลใจ และนำไปใช้ต่อได้จริงในที่ทำงาน

ข้อมูลห้องกิจกรรม:
- ชื่อห้อง: ${snapshot.roomName}
- จำนวนผู้เข้าร่วมทั้งหมด: ${snapshot.playerCount} คน (ผู้เล่นจริง ${snapshot.humanCount} คน, บอทจำลอง ${snapshot.botCount} คน)
- พลังงานห้อง (Room Energy): ${snapshot.roomEnergy}%
- สัดส่วน DISC Playing Styles ทั้งห้อง:
  * D — THE BOSS (นักบุกเบิก): ${snapshot.discDistribution.D} คน
  * I — THE SOCIAL STAR (นักสร้างแรงบันดาลใจ): ${snapshot.discDistribution.I} คน
  * S — THE TEAM PLAYER (นักประสานงาน): ${snapshot.discDistribution.S} คน
  * C — THE MASTER MIND (นักวิเคราะห์): ${snapshot.discDistribution.C} คน
- อันดับ Top 10 Winners:
${topWinnersText}
- ผู้เข้ารอบบนเวที (Stage Cutoff: ${snapshot.stageCutoff}):
${stageContendersText}
- รางวัลผู้ชม (Supporter Awards):
  * รางวัลทายแชมป์แม่นยำ (Best Predictor): ${
    snapshot.bestPredictorWinner
      ? `${snapshot.bestPredictorWinner.nickname} (ทาย ${snapshot.bestPredictorWinner.backedPlayerName}, ${snapshot.bestPredictorWinner.supporterScore} แต้มเชียร์)`
      : 'ยังไม่มี'
  }
  * รางวัลสายเปย์ยอดเยี่ยม (MVP Gifter): ${
    snapshot.mvpGifterWinner
      ? `${snapshot.mvpGifterWinner.nickname} (ส่งของขวัญรวม ${snapshot.mvpGifterWinner.giftScoreSent} แต้ม)`
      : 'ยังไม่มี'
  }
- ไฮไลต์พิเศษ:
  * Fastest Player: ${snapshot.moments.fastestPlayer?.nickname ?? 'ยังไม่มี'} (${snapshot.moments.fastestPlayer?.value ?? '-'})
  * Most Accurate: ${snapshot.moments.mostAccurate?.nickname ?? 'ยังไม่มี'} (${snapshot.moments.mostAccurate?.value ?? '-'})
  * Biggest Climber: ${snapshot.moments.biggestClimber?.nickname ?? 'ยังไม่มี'} (${snapshot.moments.biggestClimber?.value ?? '-'})

กรุณาตอบเป็น JSON เท่านั้น โดยมี key ดังนี้:
{
  "headline": "พาดหัวรายงานสั้นๆ กระแทกใจ 1 บรรทัด",
  "executiveSummary": "บทสรุปภาพรวมวัฒนธรรมองค์กร จุดแข็งจากสัดส่วน DISC และบรรยากาศการมีส่วนร่วม 3-4 ประโยค",
  "dominantCulture": "ชื่อวัฒนธรรมหลักที่สะท้อนจากสัดส่วน DISC ของห้องนี้",
  "teamHighlights": [
    { "teamName": "ชื่อกลุ่ม/สไตล์เด่น หรือ กลุ่ม Top Performers / Audience", "strength": "จุดแข็งที่พบ", "coachingTip": "คำแนะนำการโค้ชต่อยอด" }
  ],
  "facilitatorActions": ["แนวทางที่ 1", "แนวทางที่ 2", "แนวทางที่ 3"],
  "closingQuote": "ประโยคปิดท้ายสร้างพลังใจสไตล์ CAP (Confident, Action, Proactive)"
}`;

  if (getDeepSeekApiKey()) {
    return callDeepSeekJson<TeamDynamicsReport>(
      'You are a Thai organizational DISC & gamification facilitator. Return valid JSON matching the requested schema only.',
      prompt
    );
  }

  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('ยังไม่ได้ตั้งค่า DEEPSEEK_API_KEY หรือ GEMINI_API_KEY บนเซิร์ฟเวอร์');
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          executiveSummary: { type: Type.STRING },
          dominantCulture: { type: Type.STRING },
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
          },
          facilitatorActions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          closingQuote: { type: Type.STRING },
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
  const prompt = `คุณคือ "ครูเด่น มาสเตอร์ฟา" โค้ชด้านจุดแข็งและ DISC ประจำกิจกรรม Game Arena
ช่วยวิเคราะห์โปรไฟล์รายบุคคลจากทั้งแบบทดสอบ DISC Fun Test และพฤติกรรมการเล่นจริงในเกม ให้กำลังใจ ชัดเจน อ่านสนุกใน 30 วินาที เป็นภาษาไทย

ข้อมูลผู้เล่น:
- ชื่อเล่น: ${player.nickname}${player.fullName ? ` (${player.fullName})` : ''}${player.employeeId ? ` · รหัส ${player.employeeId}` : ''}
- อันดับ: #${player.rank} (คะแนนรวม ${player.score.toLocaleString()} แต้ม)
- ผล DISC หลัก: ${player.profile.discTitle} (${player.profile.discThaiTitle})
- ฉายา Archetype: ${player.profile.archetypeName} (${player.profile.archetypeThai})
- คะแนน Radar DISC: D=${player.profile.radar.D}, I=${player.profile.radar.I}, S=${player.profile.radar.S}, C=${player.profile.radar.C}
- พฤติกรรมจริงในเกม:
  * ความเร็วเฉลี่ยในการตัดสินใจ: ${(player.telemetry.avgReactionMs / 1000).toFixed(2)} วินาที
  * อัตราความแม่นยำ: ${Math.round(player.telemetry.accuracyRate * 100)}%
  * การ์ดพลัง (Steal/Risk): ${player.telemetry.competitivePowerUps} ครั้ง · (Shield/2X): ${player.telemetry.collaborativePowerUps} ครั้ง
  * เลือกตรงเสียงส่วนใหญ่: ${player.telemetry.majorityMatches} ครั้ง · เลือกคิดต่าง: ${player.telemetry.independentChoices} ครั้ง

กรุณาตอบเป็น JSON เท่านั้น โดยมี key ดังนี้:
{
  "headline": "พาดหัวสะท้อนตัวตนสั้นๆ 1 บรรทัด",
  "behavioralObservation": "สิ่งที่พฤติกรรมจริงในเกมฟ้องเกี่ยวกับสไตล์การตัดสินใจของคุณ 2 ประโยค",
  "superpower": "พลังพิเศษที่คุณนำมาให้ทีมและองค์กรได้ทันที",
  "blindSpot": "จุดที่ควรระวังเบาๆ อย่างสร้างสรรค์ (Psychological Safety)",
  "actionTomorrow": "1 สิ่งเล็กๆ ที่ลองนำไปใช้ในที่ทำงานพรุ่งนี้ได้เลย"
}`;

  if (getDeepSeekApiKey()) {
    return callDeepSeekJson<PlayerAIInsight>(
      'You are a Thai DISC executive coach. Return valid JSON matching the requested schema only.',
      prompt
    );
  }

  const ai = createGeminiClient();
  if (!ai) {
    throw new Error('ยังไม่ได้ตั้งค่า DEEPSEEK_API_KEY หรือ GEMINI_API_KEY บนเซิร์ฟเวอร์');
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          behavioralObservation: { type: Type.STRING },
          superpower: { type: Type.STRING },
          blindSpot: { type: Type.STRING },
          actionTomorrow: { type: Type.STRING },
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
