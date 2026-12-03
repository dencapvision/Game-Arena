import React from 'react';
import type { DiscScores } from '../../shared/types';

interface DiscRadarChartProps {
  scores: DiscScores;
  comparisonScores?: DiscScores;
  primaryLabel?: string;
  comparisonLabel?: string;
  accentColor?: string;
  comparisonColor?: string;
  size?: number;
  lightSurface?: boolean;
}

export const DiscRadarChart: React.FC<DiscRadarChartProps> = ({
  scores,
  comparisonScores,
  primaryLabel = 'ตัวตนที่รู้จัก (Self)',
  comparisonLabel = 'สัญชาตญาณในเกม (Instinct)',
  accentColor = '#00E5FF',
  comparisonColor = '#38BDF8',
  size = 240,
  lightSurface = false,
}) => {
  const cx = 150;
  const cy = 128;
  const r = 68;

  // DISC Playing Style Axes & Colors
  const axes = [
    { key: 'D' as const, label: '🐂 D — THE BOSS : กระทิง', angle: -Math.PI / 2, color: '#FF4D6D', dx: 0, dy: -16 },
    { key: 'I' as const, label: '🦅 I — THE SOCIAL STAR : อินทรีย์', angle: 0, color: '#FFB703', dx: 34, dy: 4 },
    { key: 'S' as const, label: '🐭 S — THE TEAM PLAYER : หนู', angle: Math.PI / 2, color: '#06D6A0', dx: 0, dy: 20 },
    { key: 'C' as const, label: '🐻 C — THE MASTER MIND : หมี', angle: Math.PI, color: '#38BDF8', dx: -34, dy: 4 },
  ];

  const ringPolygons = [0.33, 0.66, 1].map((ratio) =>
    axes
      .map((a) => `${cx + Math.cos(a.angle) * r * ratio},${cy + Math.sin(a.angle) * r * ratio}`)
      .join(' ')
  );

  const toPoints = (source: DiscScores) =>
    axes.map((a) => {
      const ratio = Math.max(0.15, Math.min(1, (source[a.key] || 25) / 100));
      return {
        x: cx + Math.cos(a.angle) * r * ratio,
        y: cy + Math.sin(a.angle) * r * ratio,
        color: a.color,
      };
    });

  const dataPoints = toPoints(scores);
  const dataPolygon = dataPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const compPoints = comparisonScores ? toPoints(comparisonScores) : null;
  const compPolygon = compPoints ? compPoints.map((p) => `${p.x},${p.y}`).join(' ') : null;
  const gridStroke = lightSurface ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)';

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={size}
        viewBox="0 0 300 256"
        className="mx-auto select-none overflow-visible"
        role="img"
        aria-label={`DISC Radar D ${scores.D}, I ${scores.I}, S ${scores.S}, C ${scores.C}`}
      >
        {ringPolygons.map((pts, idx) => (
          <polygon
            key={idx}
            points={pts}
            fill="none"
            stroke={gridStroke}
            strokeWidth={idx === 2 ? 1.5 : 1}
          />
        ))}

        {axes.map((a) => (
          <line
            key={a.key}
            x1={cx}
            y1={cy}
            x2={cx + Math.cos(a.angle) * r}
            y2={cy + Math.sin(a.angle) * r}
            stroke={gridStroke}
            strokeWidth="1"
          />
        ))}

        {/* Primary layer (e.g. Self-Test or Hybrid) */}
        <polygon
          points={dataPolygon}
          fill={accentColor}
          fillOpacity={comparisonScores ? 0.2 : 0.28}
          stroke={accentColor}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Comparative layer (e.g. In-Game Instinct / Telemetry) */}
        {compPolygon && compPoints && (
          <>
            <polygon
              points={compPolygon}
              fill={comparisonColor}
              fillOpacity={0.14}
              stroke={comparisonColor}
              strokeWidth="2.2"
              strokeDasharray="5 3"
              strokeLinejoin="round"
            />
            {compPoints.map((p, idx) => (
              <circle
                key={`comp-${idx}`}
                cx={p.x}
                cy={p.y}
                r="3.2"
                fill={comparisonColor}
                stroke={lightSurface ? '#FFFFFF' : '#090D16'}
                strokeWidth="1.2"
              />
            ))}
          </>
        )}

        {dataPoints.map((p, idx) => (
          <circle
            key={idx}
            cx={p.x}
            cy={p.y}
            r="4.5"
            fill={p.color}
            stroke={lightSurface ? '#FFFFFF' : '#090D16'}
            strokeWidth="1.5"
          />
        ))}

        {axes.map((a) => {
          const lx = cx + Math.cos(a.angle) * (r + 14) + a.dx;
          const ly = cy + Math.sin(a.angle) * (r + 14) + a.dy;
          const compVal = comparisonScores ? comparisonScores[a.key] : null;
          return (
            <g key={a.key}>
              <text
                x={lx}
                y={ly - 4}
                textAnchor="middle"
                fill={a.color}
                className="text-[11px] font-bold"
                style={{ fontFamily: 'Kanit, sans-serif' }}
              >
                {a.label}
              </text>
              <text
                x={lx}
                y={ly + 11}
                textAnchor="middle"
                fill={lightSurface ? '#334155' : '#CBD5E1'}
                className="text-[11px] font-semibold tabular-nums"
                style={{ fontFamily: 'JetBrains Mono, monospace' }}
              >
                {compVal !== null ? `${scores[a.key]} / ${compVal}` : scores[a.key]}
              </text>
            </g>
          );
        })}
      </svg>

      {comparisonScores && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span>{primaryLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full border-2 border-dashed"
              style={{ borderColor: comparisonColor }}
            />
            <span>{comparisonLabel}</span>
          </span>
        </div>
      )}
    </div>
  );
};
