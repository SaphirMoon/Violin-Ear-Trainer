import type { StaircaseTrial } from '../training/staircase'

const W = 640
const H = 180
const PAD = { left: 40, right: 12, top: 12, bottom: 22 }

/** Level per trial on a log scale, with reversals ringed and the threshold dashed. */
export function StaircaseChart({
  trials,
  thresholdCents,
}: {
  trials: readonly StaircaseTrial[]
  thresholdCents?: number
}) {
  if (trials.length === 0) return null
  const levels = trials.map((t) => t.level)
  const lo = Math.min(...levels, thresholdCents ?? Infinity) / 1.25
  const hi = Math.max(...levels) * 1.25
  const x = (i: number) =>
    PAD.left + (trials.length === 1 ? 0 : (i / (trials.length - 1)) * (W - PAD.left - PAD.right))
  const y = (v: number) =>
    PAD.top +
    ((Math.log(hi) - Math.log(v)) / (Math.log(hi) - Math.log(lo))) * (H - PAD.top - PAD.bottom)
  const ticks = [1, 2, 5, 10, 20, 50, 100].filter((t) => t >= lo && t <= hi)

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Độ lệch qua ${trials.length} lượt${thresholdCents ? `, ngưỡng ${thresholdCents.toFixed(1)} cent` : ''}`}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(t)}
            y2={y(t)}
            stroke="rgb(245 237 225 / 0.1)"
          />
          <text
            x={PAD.left - 8}
            y={y(t) + 4}
            textAnchor="end"
            fontSize="11"
            fill="rgb(245 237 225 / 0.55)"
          >
            {t}
          </text>
        </g>
      ))}
      {thresholdCents && (
        <line
          x1={PAD.left}
          x2={W - PAD.right}
          y1={y(thresholdCents)}
          y2={y(thresholdCents)}
          stroke="var(--color-amber)"
          strokeDasharray="5 5"
          strokeWidth="1.5"
        />
      )}
      <polyline
        points={levels.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
        fill="none"
        stroke="rgb(245 237 225 / 0.75)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {trials.map((t, i) => (
        <circle
          key={i}
          cx={x(i)}
          cy={y(t.level)}
          r={t.reversal ? 4.5 : 2.5}
          fill={t.correct ? 'var(--color-in-tune)' : 'var(--color-sharp)'}
          stroke={t.reversal ? 'var(--color-ivory)' : 'none'}
          strokeWidth="1.5"
        />
      ))}
      <text x={PAD.left} y={H - 4} fontSize="11" fill="rgb(245 237 225 / 0.55)">
        cent, theo từng lượt
      </text>
    </svg>
  )
}
