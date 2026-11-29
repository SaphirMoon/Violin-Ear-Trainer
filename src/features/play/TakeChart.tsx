const W = 640
const H = 170
const PAD = { left: 40, right: 12, top: 10, bottom: 22 }

/** Pitch of a take over time, against the in-tune band (±tolerance). */
export function TakeChart({
  trace,
  toleranceCents,
  medianCents,
}: {
  trace: readonly [number, number][]
  toleranceCents: number
  medianCents: number
}) {
  if (trace.length < 2) return null
  const range =
    Math.max(30, toleranceCents * 2, ...trace.map(([, c]) => Math.min(100, Math.abs(c)))) * 1.1
  const duration = trace[trace.length - 1]![0] || 1
  const x = (t: number) => PAD.left + (t / duration) * (W - PAD.left - PAD.right)
  const y = (c: number) => {
    const clamped = Math.max(-range, Math.min(range, c))
    return PAD.top + ((range - clamped) / (2 * range)) * (H - PAD.top - PAD.bottom)
  }
  const ticks = [-range, -toleranceCents, 0, toleranceCents, range].map(Math.round)
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Cao độ theo thời gian, trung vị ${Math.round(medianCents)} cent`}
    >
      <rect
        x={PAD.left}
        y={y(toleranceCents)}
        width={W - PAD.left - PAD.right}
        height={y(-toleranceCents) - y(toleranceCents)}
        fill="rgb(139 212 154 / 0.14)"
      />
      {ticks.map((t) => (
        <text
          key={t}
          x={PAD.left - 8}
          y={y(t) + 4}
          textAnchor="end"
          fontSize="11"
          fill="rgb(245 237 225 / 0.55)"
        >
          {t > 0 ? `+${t}` : t}
        </text>
      ))}
      <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} stroke="rgb(245 237 225 / 0.25)" />
      <line
        x1={PAD.left}
        x2={W - PAD.right}
        y1={y(medianCents)}
        y2={y(medianCents)}
        stroke="var(--color-amber)"
        strokeDasharray="5 5"
        strokeWidth="1.5"
      />
      <polyline
        points={trace.map(([t, c]) => `${x(t)},${y(c)}`).join(' ')}
        fill="none"
        stroke="rgb(245 237 225 / 0.85)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <text x={PAD.left} y={H - 4} fontSize="11" fill="rgb(245 237 225 / 0.55)">
        cent so với nốt đúng, đường đứt là trung vị phần giữ ổn định
      </text>
    </svg>
  )
}
