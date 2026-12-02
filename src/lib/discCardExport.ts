import { TEAMS, type PlayerPrivateState } from '../shared/types';

export function downloadShareableDiscCard(
  player: PlayerPrivateState,
  roomName: string
): void {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const team = TEAMS.find((t) => t.id === player.teamId) ?? TEAMS[0];
  const accent = player.profile.color;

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
  roundRect(ctx, 88, 88, 180, 10, 5);
  ctx.fill();

  // Brand header
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 26px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('GAME ARENA · PLAY · COMPETE · DISCOVER', 88, 146);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 24px "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(roomName, width - 88, 146);
  ctx.textAlign = 'left';

  // Player identity
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 68px "Kanit", sans-serif';
  ctx.fillText(`${player.avatar} ${player.nickname}`, 88, 245);

  ctx.fillStyle = team.color;
  ctx.font = '600 30px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `${team.thaiName} · อันดับ #${player.rank} · ${player.score.toLocaleString()} คะแนน`,
    88,
    296
  );

  // Playing Style headline
  ctx.fillStyle = accent;
  ctx.font = '800 54px "Kanit", sans-serif';
  ctx.fillText(player.profile.discTitle, 88, 392);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 34px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `${player.profile.archetypeName} (${player.profile.archetypeThai})`,
    88,
    444
  );

  // Draw DISC Radar Chart centered at (540, 690)
  const cx = 540;
  const cy = 695;
  const radius = 175;
  const axes: Array<{ key: 'D' | 'I' | 'S' | 'C'; angle: number; label: string; color: string }> = [
    { key: 'D', angle: -Math.PI / 2, label: 'D · Boss', color: '#FF4D6D' },
    { key: 'I', angle: 0, label: 'I · Star', color: '#FFB703' },
    { key: 'S', angle: Math.PI / 2, label: 'S · Team', color: '#06D6A0' },
    { key: 'C', angle: Math.PI, label: 'C · Mind', color: '#38BDF8' },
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

  // Radar polygon
  ctx.beginPath();
  axes.forEach((a, idx) => {
    const val = player.profile.radar[a.key] / 100;
    const px = cx + Math.cos(a.angle) * radius * val;
    const py = cy + Math.sin(a.angle) * radius * val;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = `${accent}44`;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Axis labels + numeric values
  ctx.textAlign = 'center';
  axes.forEach((a) => {
    const lx = cx + Math.cos(a.angle) * (radius + 54);
    const ly = cy + Math.sin(a.angle) * (radius + 44);
    ctx.fillStyle = a.color;
    ctx.font = '700 28px "Kanit", sans-serif';
    ctx.fillText(`${a.label} ${player.profile.radar[a.key]}`, lx, ly + 8);
  });
  ctx.textAlign = 'left';

  // Tagline box
  ctx.fillStyle = '#121A2B';
  roundRect(ctx, 88, 955, width - 176, 155, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 30px "IBM Plex Sans Thai", sans-serif';
  wrapText(ctx, `"${player.profile.tagline}"`, 122, 1012, width - 244, 42);

  // Telemetry footer strip
  const speedSec =
    player.telemetry.avgReactionMs > 0
      ? `${(player.telemetry.avgReactionMs / 1000).toFixed(2)}s`
      : '—';
  const accPct = `${Math.round(player.telemetry.accuracyRate * 100)}%`;

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 26px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `ความเร็วเฉลี่ย ${speedSec}  ·  ความแม่นยำ ${accPct}  ·  สไตล์รอง: ${player.profile.secondaryStyle}`,
    88,
    1180
  );

  ctx.fillStyle = '#64748B';
  ctx.font = '500 24px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('Team Tip:', 88, 1230);
  ctx.fillStyle = '#CBD5E1';
  wrapText(ctx, player.profile.teamTip, 210, 1230, width - 300, 34);

  // Trigger download
  const url = canvas.toDataURL('image/png');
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
