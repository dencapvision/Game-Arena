import { TEAMS, type DiscDimension, type PlayerPrivateState } from '../shared/types';

const DISC_STANDARD_LABEL: Record<DiscDimension, string> = {
  D: '🐂 D — THE BOSS : กระทิง Dominance',
  I: '🦅 I — THE SOCIAL STAR : อินทรีย์ Influence',
  S: '🐭 S — THE TEAM PLAYER : หนู Steadiness',
  C: '🐻 C — THE MASTER MIND : หมี Conscientiousness',
};

const DISC_COLORS: Record<DiscDimension, string> = {
  D: '#FF4D6D',
  I: '#FFB703',
  S: '#06D6A0',
  C: '#38BDF8',
};

export function exportDiscCardDataUrl(
  player: PlayerPrivateState,
  roomName: string
): string | null {
  const width = 1080;
  const height = 1520;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const team = TEAMS.find((t) => t.id === player.teamId) ?? TEAMS[1];
  const accent = player.profile.color || team.color;

  // Deep Dark Background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#090D16');
  bgGrad.addColorStop(0.55, '#121A2B');
  bgGrad.addColorStop(1, '#090D16');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient glow
  const glow = ctx.createRadialGradient(540, 260, 40, 540, 260, 520);
  glow.addColorStop(0, `${accent}30`);
  glow.addColorStop(1, 'rgba(9, 13, 22, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer 1-Card Frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 3;
  roundRect(ctx, 44, 44, width - 88, height - 88, 36);
  ctx.stroke();

  // Header Brand & Card Title
  ctx.fillStyle = '#00E5FF';
  ctx.font = '700 24px "Kanit", sans-serif';
  ctx.fillText('การ์ดสรุปคุณลักษณะเฉพาะตัว · GAME ARENA', 88, 108);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 22px "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(roomName, width - 88, 108);
  ctx.textAlign = 'left';

  // Player Identity Row: Avatar + Nickname + FullName + Rank & Score
  const displayName = [player.nickname, player.fullName].filter(Boolean).join(' ');
  ctx.font = '72px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
  ctx.fillText(player.avatar, 88, 206);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 48px "Kanit", sans-serif';
  ctx.fillText(displayName, 184, 186);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 26px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `Solo Rank #${player.rank} · ${player.score.toLocaleString()} คะแนน`,
    184,
    228
  );

  // Style Title Pill
  const styleTitle = DISC_STANDARD_LABEL[player.profile.primaryStyle];
  ctx.fillStyle = `${accent}24`;
  roundRect(ctx, 88, 264, width - 176, 62, 20);
  ctx.fill();
  ctx.strokeStyle = `${accent}88`;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = '800 28px "Kanit", sans-serif';
  ctx.fillText(styleTitle, 114, 305);

  // Thai Role & Tagline
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 28px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `${player.profile.discThaiTitle || player.profile.archetypeThai} · รอง ${player.profile.secondaryStyle}`,
    88,
    370
  );
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 23px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(`“${player.profile.tagline}”`, 88, 408);

  // DISC % Breakdown (4 pills)
  const radar = player.profile.selfTestRadar ?? player.profile.radar;
  const dims: DiscDimension[] = ['D', 'I', 'S', 'C'];
  const pillW = (width - 176 - 36) / 4;
  dims.forEach((d, idx) => {
    const px = 88 + idx * (pillW + 12);
    const py = 436;
    ctx.fillStyle = '#121A2B';
    roundRect(ctx, px, py, pillW, 92, 18);
    ctx.fill();
    ctx.strokeStyle = `${DISC_COLORS[d]}66`;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = DISC_COLORS[d];
    ctx.font = '800 22px "Kanit", sans-serif';
    ctx.fillText(`สไตล์ ${d}`, px + 18, py + 34);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 32px "JetBrains Mono", monospace';
    ctx.fillText(`${radar[d] ?? 25}%`, px + 18, py + 74);
  });

  // Section 1: จุดเด่น (Strengths)
  let currY = 564;
  ctx.fillStyle = '#121A2B';
  roundRect(ctx, 88, currY, width - 176, 270, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(6, 214, 160, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#06D6A0';
  ctx.font = '800 26px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('✨ จุดเด่น (Strengths)', 118, currY + 46);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 23px "IBM Plex Sans Thai", sans-serif';
  let lineY = currY + 88;
  player.profile.strengths.slice(0, 4).forEach((s) => {
    lineY = wrapText(ctx, `• ${s}`, 118, lineY, width - 236, 32) + 8;
  });

  // Section 2: ข้อจำกัด / จุดควรระวัง (Limitations)
  currY = 858;
  ctx.fillStyle = '#121A2B';
  roundRect(ctx, 88, currY, width - 176, 240, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 183, 3, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFB703';
  ctx.font = '800 26px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('⚠️ ข้อจำกัด / จุดควรระวัง', 118, currY + 46);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 23px "IBM Plex Sans Thai", sans-serif';
  lineY = currY + 88;
  (player.profile.limitations ?? []).slice(0, 3).forEach((lim) => {
    lineY = wrapText(ctx, `• ${lim}`, 118, lineY, width - 236, 32) + 8;
  });

  // Section 3: สิ่งที่ให้ความสำคัญ & แนวทางพัฒนา
  currY = 1122;
  ctx.fillStyle = '#121A2B';
  roundRect(ctx, 88, currY, width - 176, 300, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#00E5FF';
  ctx.font = '800 26px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('💡 สิ่งที่ให้ความสำคัญ & แนวทางพัฒนา', 118, currY + 46);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '500 23px "IBM Plex Sans Thai", sans-serif';
  lineY = currY + 90;
  const guideItems = [
    ...(player.profile.communicationGuide ?? []).slice(0, 2),
    `การทำงานร่วมกับผู้อื่น: ${player.profile.teamTip}`,
  ];
  guideItems.forEach((tip) => {
    lineY = wrapText(ctx, `• ${tip}`, 118, lineY, width - 236, 32) + 10;
  });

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
): number {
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
  if (line) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}
