import { useId } from 'react';

interface Point {
  label: string;
  value: number;
}

interface MiniChartProps {
  points: Point[];
  color?: string;
  height?: number;
  showLabels?: boolean;
  unitSuffix?: string;
}

export function MiniChart({
  points,
  color = 'var(--accent-mark)',
  height = 54,
  showLabels = false,
  unitSuffix = '',
}: MiniChartProps) {
  const gradId = useId();
  if (!points || points.length < 2) return null;

  const width = 220;
  const padX = 6;
  const padY = 8;
  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = maxVal - minVal || 1;

  const coords = points.map((p, idx) => {
    const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (p.value - minVal) / span) * (height - padY * 2);
    return { x, y, ...p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;
  const last = coords[coords.length - 1];

  return (
    <div className="mini-chart-wrap" dir="ltr">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mini-chart-svg"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.34" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={last.x} cy={last.y} r="3.4" fill={color} />
      </svg>
      {showLabels && (
        <div className="mini-chart-labels">
          <span>
            {points[0].label} ({points[0].value}
            {unitSuffix})
          </span>
          <span>
            {points[points.length - 1].label} ({points[points.length - 1].value}
            {unitSuffix})
          </span>
        </div>
      )}
    </div>
  );
}
