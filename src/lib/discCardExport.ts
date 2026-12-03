import { TEAMS, type PlayerPrivateState } from '../shared/types';

export function exportDiscCardDataUrl(
  player: PlayerPrivateState,
  roomName = 'Game Arena'
): string | null {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const team = TEAMS.find((t) => t.id === player.teamId) ?? TEAMS[0];
  const accent = player.profile.color;
  const selfScores = player.profile.selfTestRadar ?? player.profile.radar;
  const instinctScores = player.profile.telemetryRadar ?? player.telemetry.telemetryDisc;

  // Deep Midnight Navy backdrop
  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric arena grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += 90) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Soft radial spotlight behind radar
  const radGrad = ctx.createRadialGradient(540, 620, 40, 540, 620, 460);
  radGrad.addColorStop(0, `${accent}33`);
  radGrad.addColorStop(1, 'rgba(9, 13, 22, 0)');
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, width, height);

  // Outer card frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 3;
  roundRect(ctx, 48, 48, width - 96, height - 96, 36);
  ctx.stroke();

  // Top team color accent strip
  ctx.fillStyle = team.color;
  roundRect(ctx, 88, 84, 180, 10, 5);
  ctx.fill();

  // Brand header
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 24px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('GAME ARENA · CAP VISION 4-DIRECTION DISC', 88, 138);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 24px "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(roomName, width - 88, 138);
  ctx.textAlign = 'left';

  // Player identity
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 60px "Kanit", sans-serif';
  ctx.fillText(`${player.avatar} ${player.nickname}`, 88, 224);

  ctx.fillStyle = team.color;
  ctx.font = '600 28px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `Solo Rank #${player.rank} · ${player.score.toLocaleString()} คะแนน`,
    88,
    272
  );

  const DISC_STANDARD_LABEL: Record<'D' | 'I' | 'S' | 'C', string> = {
    D: '🐂 D — THE BOSS · นักบุกเบิก',
    I: '🦅 I — THE SOCIAL STAR · นักสร้างแรงบันดาลใจ',
    S: '🐭 S — THE TEAM PLAYER · นักประสานงาน',
    C: '🐻 C — THE MASTER MIND · นักวิเคราะห์',
  };

  // Playing Style Pill
  const discPillLabel = `${DISC_STANDARD_LABEL[player.profile.primaryStyle]} · รอง ${player.profile.secondaryStyle}`;
  ctx.fillStyle = `${accent}24`;
  roundRect(ctx, 88, 302, 640, 50, 25);
  ctx.fill();
  ctx.strokeStyle = `${accent}88`;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = '700 26px "Kanit", sans-serif';
  ctx.fillText(discPillLabel, 114, 336);

  // Playing Style headline
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 46px "Kanit", sans-serif';
  ctx.fillText(player.profile.discTitle, 88, 404);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 30px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `${player.profile.archetypeName} (${player.profile.archetypeThai}) · รอง: ${player.profile.secondaryStyle}`,
    88,
    448
  );

  // Draw Dual-Layer DISC Radar Chart centered at (540, 650)
  const cx = 540;
  const cy = 650;
  const radius = 148;
  const axes: Array<{ key: 'D' | 'I' | 'S' | 'C'; angle: number; label: string; color: string }> = [
    { key: 'D', angle: -Math.PI / 2, label: '🐂 D — THE BOSS', color: '#FF4D6D' },
    { key: 'I', angle: 0, label: '🦅 I — THE SOCIAL STAR', color: '#FFB703' },
    { key: 'S', angle: Math.PI / 2, label: '🐭 S — THE TEAM PLAYER', color: '#06D6A0' },
    { key: 'C', angle: Math.PI, label: '🐻 C — THE MASTER MIND', color: '#38BDF8' },
  ];

  // Radar rings
  [0.33, 0.66, 1].forEach((ratio) => {
    ctx.beginPath();
    axes.forEach((a, idx) => {
      const px = cx + Math.cos(a.angle) * radius * ratio;
      const py = cy + Math.sin(a.angle) * radius * ratio;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Self-Test / Primary polygon
  ctx.beginPath();
  axes.forEach((a, idx) => {
    const val = Math.max(0.15, (selfScores[a.key] || 25) / 100);
    const px = cx + Math.cos(a.angle) * radius * val;
    const py = cy + Math.sin(a.angle) * radius * val;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = `${accent}38`;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // In-Game Instinct (Telemetry) dashed overlay
  if (instinctScores) {
    ctx.save();
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    axes.forEach((a, idx) => {
      const val = Math.max(0.15, (instinctScores[a.key] || 25) / 100);
      const px = cx + Math.cos(a.angle) * radius * val;
      const py = cy + Math.sin(a.angle) * radius * val;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 229, 255, 0.12)';
    ctx.fill();
    ctx.strokeStyle = '#00E5FF';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
  }

  // Axis labels + numeric values
  ctx.textAlign = 'center';
  axes.forEach((a) => {
    const lx = cx + Math.cos(a.angle) * (radius + 68);
    const ly = cy + Math.sin(a.angle) * (radius + 42);
    ctx.fillStyle = a.color;
    ctx.font = '700 25px "Kanit", sans-serif';
    ctx.fillText(a.label, lx, ly);
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(
      `${selfScores[a.key]} / ${instinctScores ? instinctScores[a.key] : selfScores[a.key]}`,
      lx,
      ly + 28
    );
  });
  ctx.textAlign = 'left';

  // Radar legend
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 21px "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('● เส้นทึบ: ตัวตนที่รู้จัก (Self-Test)   --- เส้นประฟ้า: สัญชาตญาณในเกม (Instinct)', cx, 868);
  ctx.textAlign = 'left';

  // Hybrid Delta Insight box
  ctx.fillStyle = '#121A2B';
  roundRect(ctx, 88, 895, width - 176, 138, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#00E5FF';
  ctx.font = '700 21px "Kanit", sans-serif';
  ctx.fillText('SELF-TEST VS IN-GAME INSTINCT', 118, 932);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '500 25px "IBM Plex Sans Thai", sans-serif';
  wrapText(
    ctx,
    player.profile.hybridDeltaSummary || `"${player.profile.tagline}"`,
    118,
    972,
    width - 236,
    34
  );

  // Behavioral Telemetry 4-stat cards
  const speedSec =
    player.telemetry.avgReactionMs > 0
      ? `${(player.telemetry.avgReactionMs / 1000).toFixed(2)}s`
      : '—';
  const accPct = `${Math.round(player.telemetry.accuracyRate * 100)}%`;
  const riskPct = `${Math.round(player.telemetry.riskAppetite ?? 0)}%`;
  const styleChoices = `${player.telemetry.independentChoices} อิสระ / ${player.telemetry.majorityMatches} ตามทีม`;

  const stats = [
    { label: 'ความเร็วเฉลี่ย', value: speedSec, color: '#00E5FF' },
    { label: 'ความแม่นยำ', value: accPct, color: '#06D6A0' },
    { label: 'ความกล้าเสี่ยง', value: riskPct, color: '#FF4D6D' },
    { label: 'การตัดสินใจ', value: styleChoices, color: '#FFB703' },
  ];

  const cardW = (width - 176 - 48) / 4;
  stats.forEach((st, i) => {
    const bx = 88 + i * (cardW + 16);
    const by = 1054;
    ctx.fillStyle = '#121A2B';
    roundRect(ctx, bx, by, cardW, 108, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 20px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(st.label, bx + 18, by + 38);

    ctx.fillStyle = st.color;
    ctx.font = i === 3 ? '700 20px "Kanit", sans-serif' : '800 32px "Kanit", sans-serif';
    ctx.fillText(st.value, bx + 18, by + 82);
  });

  // Communication Guide footer
  const guideText =
    player.profile.communicationGuide?.[0] ?? player.profile.teamTip;
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 22px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('วิธีสื่อสารกับฉัน:', 88, 1212);
  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 23px "IBM Plex Sans Thai", sans-serif';
  wrapText(ctx, guideText, 272, 1212, width - 360, 32);

  return canvas.toDataURL('image/png');
}

export function downloadShareableDiscCard(
  player: PlayerPrivateState,
  roomName: string
): void {
  const url = exportDiscCardDataUrl(player, roomName);
  if (!url) return;
  const link = document.createElement('a');
  link.download = `game-arena-disc-${player.nickname.replace(/\s+/g, '-')}.png`;
  link.href = url;
  link.click();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const chars = Array.from(text);
  let line = '';
  let currY = y;
  for (let i = 0; i < chars.length; i++) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      ctx.fillText(line, x, currY);
      line = chars[i];
      currY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, currY);
}
