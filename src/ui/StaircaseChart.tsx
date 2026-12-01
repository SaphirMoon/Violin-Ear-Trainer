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
    <figure className="grid gap-3">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Độ lệch qua ${trials.length} lượt${thresholdCents ? `, ngưỡng ${thresholdCents.toFixed(1)} cent` : ''}`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--c-line)" />
            <text
              x={PAD.left - 8}
              y={y(t) + 4}
              textAnchor="end"
              fontSize="11"
              fill="var(--c-fg-dim)"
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
            stroke="var(--c-brand)"
            strokeDasharray="5 5"
            strokeWidth="1.5"
          />
        )}
        <polyline
          points={levels.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
          fill="none"
          stroke="var(--c-fg-dim)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {trials.map((t, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(t.level)}
            r={t.reversal ? 4.5 : 2.5}
            fill={t.correct ? 'var(--c-in-tune)' : 'var(--c-sharp)'}
            stroke={t.reversal ? 'var(--c-fg)' : 'none'}
            strokeWidth="1.5"
          />
        ))}
        <text x={PAD.left} y={H - 4} fontSize="11" fill="var(--c-fg-dim)">
          cent, theo từng lượt
        </text>
      </svg>
      <figcaption>
        <ul
          className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-fg-dim"
          data-testid="chart-legend"
        >
          <li className="flex items-center gap-1.5">
            <Dot fill="var(--c-in-tune)" /> Trả lời đúng
          </li>
          <li className="flex items-center gap-1.5">
            <Dot fill="var(--c-sharp)" /> Trả lời sai
          </li>
          <li className="flex items-center gap-1.5">
            <Dot fill="var(--c-fg-dim)" ring /> Điểm đổi chiều (dùng để tính ngưỡng)
          </li>
          {thresholdCents && (
            <li className="flex items-center gap-1.5">
              <svg width="18" height="10" aria-hidden="true">
                <line
                  x1="0"
                  x2="18"
                  y1="5"
                  y2="5"
                  stroke="var(--c-brand)"
                  strokeDasharray="4 3"
                  strokeWidth="1.5"
                />
              </svg>
              Ngưỡng của bạn
            </li>
          )}
        </ul>
        <p className="mt-1.5 text-xs text-fg-faint">
          Đúng thì lượt sau khó hơn (lệch ít hơn), sai thì dễ hơn. Đường đi xuống là tai bạn đang
          nghe ra những độ lệch nhỏ hơn.
        </p>
      </figcaption>
    </figure>
  )
}

function Dot({ fill, ring = false }: { fill: string; ring?: boolean }) {
  return (
    <svg width="12" height="12" aria-hidden="true">
      <circle
        cx="6"
        cy="6"
        r={ring ? 4.5 : 3}
        fill={fill}
        stroke={ring ? 'var(--c-fg)' : 'none'}
        strokeWidth="1.5"
      />
    </svg>
  )
}
