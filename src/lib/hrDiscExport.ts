import type { HrDiscPlayerReport } from '../shared/types';

function escapeCsvCell(value: string | number | undefined | null): string {
  const raw = value == null ? '' : String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function escapeHtml(value: string | number | undefined | null): string {
  const raw = value == null ? '' : String(value);
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const DISC_STANDARD_LABELS: Record<string, string> = {
  D: '🐂 D — THE BOSS : กระทิง Dominance',
  I: '🦅 I — THE SOCIAL STAR : อินทรีย์ Influence',
  S: '🐭 S — THE TEAM PLAYER : หนู Steadiness',
  C: '🐻 C — THE MASTER MIND : หมี Conscientiousness',
};

export function downloadHrDiscCsv(
  roomId: string,
  roomName: string,
  players: HrDiscPlayerReport[]
): void {
  const headers = [
    'อันดับ',
    'ชื่อเล่น',
    'ชื่อจริง',
    'คะแนน',
    'สไตล์หลัก',
    'สไตล์รอง',
    'โปรไฟล์ DISC',
    'แกนโฟกัส',
    'D%',
    'I%',
    'S%',
    'C%',
    'ความแม่นยำ%',
    'เวลาตอบเฉลี่ยms',
    'ความกล้าเสี่ยง',
    'จุดแข็ง',
    'แนวทางพัฒนา HR',
  ];

  const rows = players.map((p) =>
    [
      p.rank,
      p.nickname,
      p.fullName || '',
      p.score,
      DISC_STANDARD_LABELS[p.primaryStyle] ?? p.primaryStyle,
      DISC_STANDARD_LABELS[p.secondaryStyle] ?? p.secondaryStyle,
      `${DISC_STANDARD_LABELS[p.primaryStyle] ?? p.primaryStyle} / ${DISC_STANDARD_LABELS[p.secondaryStyle] ?? p.secondaryStyle}`,
      p.focusAxis || '',
      p.discPercent.D,
      p.discPercent.I,
      p.discPercent.S,
      p.discPercent.C,
      p.accuracyPct,
      p.avgReactionMs,
      p.riskAppetite,
      p.superpower,
      p.growthTip,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const metaLine = `# Game Arena HR Individual DISC Report,${escapeCsvCell(roomName)},PIN ${escapeCsvCell(roomId)}`;
  const csvContent = `\uFEFF${metaLine}\r\n${headers.map(escapeCsvCell).join(',')}\r\n${rows.join('\r\n')}\r\n`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hr-disc-report-${roomId}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const STYLE_COLORS: Record<string, string> = {
  D: '#e11d48',
  I: '#d97706',
  S: '#0284c7',
  C: '#7c3aed',
};

export function openHrDiscPrintReport(
  roomId: string,
  roomName: string,
  players: HrDiscPlayerReport[]
): void {
  const win = window.open('', '_blank', 'width=1024,height=780');
  if (!win) {
    window.alert('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาต Pop-up เพื่อพิมพ์รายงาน PDF');
    return;
  }

  const generatedDate = new Date().toLocaleString('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const cardsHtml =
    players.length === 0
      ? '<p style="text-align:center;color:#64748b;padding:40px 0;">ยังไม่มีข้อมูลผู้เล่นในห้องนี้</p>'
      : players
          .map((p) => {
            const fullDisplay = p.fullName
              ? `${escapeHtml(p.nickname)} (${escapeHtml(p.fullName)})`
              : escapeHtml(p.nickname);
            const accent = STYLE_COLORS[p.primaryStyle] ?? '#0284c7';
            const primaryLabel = DISC_STANDARD_LABELS[p.primaryStyle] ?? p.primaryStyle;
            const secondaryLabel = DISC_STANDARD_LABELS[p.secondaryStyle] ?? p.secondaryStyle;
            return `
              <article class="card">
                <div class="card-head">
                  <div>
                    <div class="rank-badge" style="background:${accent}18;color:${accent};border:1px solid ${accent}40">
                      อันดับ #${p.rank} · ${escapeHtml(primaryLabel)} / ${escapeHtml(secondaryLabel)}
                    </div>
                    <h2>${fullDisplay}</h2>
                    <div class="meta">
                      คะแนน ${p.score.toLocaleString()} · แม่นยำ ${p.accuracyPct}% · ตอบเฉลี่ย ${p.avgReactionMs} ms · กล้าเสี่ยง ${p.riskAppetite} · ${escapeHtml(p.focusAxis || '')}
                    </div>
                  </div>
                </div>
                <div class="disc-bars">
                  <div class="bar-item"><span>D ${p.discPercent.D}%</span><div class="track"><div class="fill" style="width:${p.discPercent.D}%;background:#e11d48"></div></div></div>
                  <div class="bar-item"><span>I ${p.discPercent.I}%</span><div class="track"><div class="fill" style="width:${p.discPercent.I}%;background:#d97706"></div></div></div>
                  <div class="bar-item"><span>S ${p.discPercent.S}%</span><div class="track"><div class="fill" style="width:${p.discPercent.S}%;background:#0284c7"></div></div></div>
                  <div class="bar-item"><span>C ${p.discPercent.C}%</span><div class="track"><div class="fill" style="width:${p.discPercent.C}%;background:#7c3aed"></div></div></div>
                </div>
                <div class="insights">
                  <div><strong>จุดแข็งเด่น (Superpower):</strong> ${escapeHtml(p.superpower)}</div>
                  <div><strong>แนวทางพัฒนาสำหรับ HR / หัวหน้าทีม:</strong> ${escapeHtml(p.growthTip)}</div>
                </div>
              </article>
            `;
          })
          .join('');

  const html = `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>HR Individual DISC Report - ${escapeHtml(roomName)} (${escapeHtml(roomId)})</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700;800&display=swap');
    body { font-family: 'Noto Sans Thai', system-ui, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 24px; }
    .container { max-width: 960px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px; }
    .header h1 { margin: 0 0 4px; font-size: 22px; font-weight: 800; }
    .header p { margin: 0; font-size: 13px; color: #475569; }
    .print-btn { background: #0f172a; color: #fff; border: 0; border-radius: 10px; padding: 10px 16px; font-size: 13px; font-weight: 700; cursor: pointer; }
    .grid { display: grid; grid-template-columns: 1fr; gap: 14px; }
    .card { background: #fff; border: 1px solid #cbd5e1; border-radius: 14px; padding: 16px; page-break-inside: avoid; }
    .card h2 { margin: 6px 0 4px; font-size: 17px; font-weight: 800; }
    .rank-badge { display: inline-block; font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 999px; }
    .meta { font-size: 12px; color: #475569; }
    .disc-bars { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 12px 0; }
    .bar-item span { display: block; font-size: 11px; font-weight: 700; margin-bottom: 4px; color: #334155; }
    .track { height: 7px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
    .fill { height: 100%; border-radius: 999px; }
    .insights { font-size: 12.5px; line-height: 1.55; color: #1e293b; background: #f8fafc; border-radius: 10px; padding: 10px 12px; display: grid; gap: 4px; }
    @media print {
      body { background: #fff; padding: 0; }
      .no-print { display: none; }
      .card { border-color: #94a3b8; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <h1>รายงานวิเคราะห์พฤติกรรม DISC รายบุคคล (สำหรับ HR)</h1>
        <p>ห้อง: ${escapeHtml(roomName)} · PIN ${escapeHtml(roomId)} · จำนวน ${players.length} คน · สร้างเมื่อ ${escapeHtml(generatedDate)}</p>
      </div>
      <button class="print-btn no-print" onclick="window.print()">พิมพ์ / บันทึก PDF</button>
    </div>
    <div class="grid">
      ${cardsHtml}
    </div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
