import React from 'react';
import type { DiscScores } from '../../shared/types';

interface DiscRadarChartProps {
  scores: DiscScores;
  accentColor?: string;
  size?: number;
  lightSurface?: boolean;
}

export const DiscRadarChart: React.FC<DiscRadarChartProps> = ({
  scores,
  accentColor = '#00E5FF',
  size = 240,
  lightSurface = false,
}) => {
  const cx = 130;
  const cy = 125;
  const r = 74;

  const axes = [
    { key: 'D' as const, label: 'D · Boss', angle: -Math.PI / 2, color: '#FF4D6D', dx: 0, dy: -16 },
    { key: 'I' as const, label: 'I · Star', angle: 0, color: '#FFB703', dx: 24, dy: 4 },
    { key: 'S' as const, label: 'S · Team', angle: Math.PI / 2, color: '#06D6A0', dx: 0, dy: 20 },
    { key: 'C' as const, label: 'C · Mind', angle: Math.PI, color: '#38BDF8', dx: -24, dy: 4 },
  ];

  const ringPolygons = [0.33, 0.66, 1].map((ratio) =>
    axes
      .map((a) => `${cx + Math.cos(a.angle) * r * ratio},${cy + Math.sin(a.angle) * r * ratio}`)
      .join(' ')
  );

  const dataPoints = axes.map((a) => {
    const ratio = Math.max(0.15, Math.min(1, (scores[a.key] || 25) / 100));
    return {
      x: cx + Math.cos(a.angle) * r * ratio,
      y: cy + Math.sin(a.angle) * r * ratio,
      color: a.color,
    };
  });

  const dataPolygon = dataPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const gridStroke = lightSurface ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 260 250"
      className="mx-auto select-none"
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

      <polygon
        points={dataPolygon}
        fill={accentColor}
        fillOpacity={0.26}
        stroke={accentColor}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {dataPoints.map((p, idx) => (
        <circle key={idx} cx={p.x} cy={p.y} r="4.5" fill={p.color} stroke="#090D16" strokeWidth="1.5" />
      ))}

      {axes.map((a) => {
        const lx = cx + Math.cos(a.angle) * (r + 14) + a.dx;
        const ly = cy + Math.sin(a.angle) * (r + 14) + a.dy;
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
              {scores[a.key]}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
