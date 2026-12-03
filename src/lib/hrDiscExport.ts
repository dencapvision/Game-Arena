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

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadHrDiscCsv(
  roomId: string,
  roomName: string,
  players: HrDiscPlayerReport[]
): void {
  const headers = [
    'อันดับ',
    'รหัสพนักงาน 7 หลัก',
    'ชื่อเล่น',
    'ชื่อจริง',
    'คะแนนรวม',
    'สไตล์หลัก',
    'สไตล์รอง',
    'D%',
    'I%',
    'S%',
    'C%',
    'คะแนนสายเปย์',
    'ได้รับของขวัญ',
    'ความแม่นยำ%',
    'เวลาตอบเฉลี่ยms',
    'จุดเด่น',
    'ข้อจำกัด',
    'แนวทางการพัฒนาสำหรับ HR',
  ];

  const rows = players.map((p) =>
    [
      p.rank,
      p.employeeId || '',
      p.nickname,
      p.fullName || '',
      p.score,
      DISC_STANDARD_LABELS[p.primaryStyle] ?? p.primaryStyle,
      DISC_STANDARD_LABELS[p.secondaryStyle] ?? p.secondaryStyle,
      p.discPercent.D,
      p.discPercent.I,
      p.discPercent.S,
      p.discPercent.C,
      p.giftScoreSent ?? 0,
      p.giftScoreReceived ?? 0,
      p.accuracyPct,
      p.avgReactionMs,
      p.superpower,
      p.limitations || p.growthTip,
      p.hrDevelopmentPlan || p.growthTip,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const metaLine = `# Game Arena HR Individual DISC Report,${escapeCsvCell(roomName)},PIN ${escapeCsvCell(roomId)}`;
  const csvContent = `\uFEFF${metaLine}\r\n${headers.map(escapeCsvCell).join(',')}\r\n${rows.join('\r\n')}\r\n`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `hr-disc-report-${roomId}.csv`);
}

export function downloadHrDiscExcel(
  roomId: string,
  roomName: string,
  players: HrDiscPlayerReport[]
): void {
  const rowsHtml = players
    .map((p) => {
      const primaryLabel = DISC_STANDARD_LABELS[p.primaryStyle] ?? p.primaryStyle;
      const secondaryLabel = DISC_STANDARD_LABELS[p.secondaryStyle] ?? p.secondaryStyle;
      return `<tr>
        <td>${p.rank}</td>
        <td style="mso-number-format:'\\@'">${escapeHtml(p.employeeId || '-')}</td>
        <td>${escapeHtml(p.nickname)}</td>
        <td>${escapeHtml(p.fullName || '')}</td>
        <td>${p.score}</td>
        <td>${escapeHtml(primaryLabel)} / ${escapeHtml(secondaryLabel)}</td>
        <td>${p.discPercent.D}% / ${p.discPercent.I}% / ${p.discPercent.S}% / ${p.discPercent.C}%</td>
        <td>${p.giftScoreSent ?? 0}</td>
        <td>${escapeHtml(p.superpower)}</td>
        <td>${escapeHtml(p.limitations || '')}</td>
        <td>${escapeHtml(p.hrDevelopmentPlan || p.growthTip)}</td>
      </tr>`;
    })
    .join('');

  const xlsHtml = `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head>
  <meta charset="utf-8" />
  <style>
    table { border-collapse: collapse; font-family: 'Noto Sans Thai', Tahoma, sans-serif; font-size: 11pt; }
    th { background: #0f172a; color: #ffffff; font-weight: bold; padding: 8px 10px; border: 1px solid #cbd5e1; }
    td { padding: 7px 10px; border: 1px solid #cbd5e1; vertical-align: top; }
  </style>
</head>
<body>
  <table>
    <thead>
      <tr>
        <th colspan="11" style="background:#00E5FF;color:#090D16;font-size:13pt;">
          รายงานวิเคราะห์พฤติกรรม DISC รายบุคคล (HR Export) · ${escapeHtml(roomName)} (PIN ${escapeHtml(roomId)})
        </th>
      </tr>
      <tr>
        <th>อันดับ</th>
        <th>รหัสพนักงาน 7 หลัก</th>
        <th>ชื่อเล่น</th>
        <th>ชื่อจริง</th>
        <th>คะแนนรวม</th>
        <th>สไตล์ DISC หลัก / รอง</th>
        <th>D / I / S / C %</th>
        <th>คะแนนสายเปย์</th>
        <th>จุดเด่น</th>
        <th>ข้อจำกัด</th>
        <th>แนวทางการพัฒนาสำหรับ HR</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
</body>
</html>`;

  const blob = new Blob([`\uFEFF${xlsHtml}`], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  triggerBlobDownload(blob, `hr-disc-report-${roomId}.xls`);
}

const STYLE_COLORS: Record<string, string> = {
  D: '#e11d48',
  I: '#d97706',
  S: '#059669',
  C: '#0284c7',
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
            const empBadge = p.employeeId
              ? `<span style="margin-left:8px;font-size:12px;color:#475569;font-weight:600;">รหัสพนักงาน: ${escapeHtml(p.employeeId)}</span>`
              : '';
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
                    <h2>${fullDisplay}${empBadge}</h2>
                    <div class="meta">
                      คะแนนรวม ${p.score.toLocaleString()} · คะแนนสายเปย์ ${(p.giftScoreSent ?? 0).toLocaleString()} · แม่นยำ ${p.accuracyPct}% · ตอบเฉลี่ย ${p.avgReactionMs} ms
                    </div>
                  </div>
                </div>
                <div class="disc-bars">
                  <div class="bar-item"><span>D ${p.discPercent.D}%</span><div class="track"><div class="fill" style="width:${p.discPercent.D}%;background:#e11d48"></div></div></div>
                  <div class="bar-item"><span>I ${p.discPercent.I}%</span><div class="track"><div class="fill" style="width:${p.discPercent.I}%;background:#d97706"></div></div></div>
                  <div class="bar-item"><span>S ${p.discPercent.S}%</span><div class="track"><div class="fill" style="width:${p.discPercent.S}%;background:#059669"></div></div></div>
                  <div class="bar-item"><span>C ${p.discPercent.C}%</span><div class="track"><div class="fill" style="width:${p.discPercent.C}%;background:#0284c7"></div></div></div>
                </div>
                <div class="insights">
                  <div><strong>จุดเด่น:</strong> ${escapeHtml(p.superpower)}</div>
                  ${p.limitations ? `<div><strong>ข้อจำกัด / จุดควรระวัง:</strong> ${escapeHtml(p.limitations)}</div>` : ''}
                  <div><strong>แนวทางการพัฒนาสำหรับ HR:</strong> ${escapeHtml(p.hrDevelopmentPlan || p.growthTip)}</div>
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
