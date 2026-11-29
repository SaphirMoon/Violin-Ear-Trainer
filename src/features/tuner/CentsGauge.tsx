import { TUNER_ZONE_COLORS, tunerZone } from '../../training/judgement'

const W = 360
const H = 180
const CX = W / 2
const CY = 160
const R = 130

function point(cents: number, radius: number) {
  // −50 cents at the far left, +50 at the far right of a 160° arc.
  const angle = ((Math.max(-50, Math.min(50, cents)) / 50) * 80 * Math.PI) / 180
  return { x: CX + radius * Math.sin(angle), y: CY - radius * Math.cos(angle) }
}

function arc(from: number, to: number, radius: number) {
  const a = point(from, radius)
  const b = point(to, radius)
  return `M ${a.x} ${a.y} A ${radius} ${radius} 0 0 1 ${b.x} ${b.y}`
}

/** Needle meter from −50 to +50 cents with green / yellow / red bands (FR-PL-04). */
export function CentsGauge({ cents }: { cents: number | null }) {
  const tip = cents === null ? null : point(cents, R - 14)
  const color = cents === null ? 'rgb(245 237 225 / 0.3)' : TUNER_ZONE_COLORS[tunerZone(cents)]
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="mx-auto h-auto w-full max-w-[380px]"
      aria-hidden="true"
    >
      <path
        d={arc(-50, 50, R)}
        stroke="rgb(245 237 225 / 0.1)"
        strokeWidth="14"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d={arc(-15, 15, R)}
        stroke={TUNER_ZONE_COLORS.close}
        strokeOpacity="0.35"
        strokeWidth="14"
        fill="none"
      />
      <path
        d={arc(-5, 5, R)}
        stroke={TUNER_ZONE_COLORS.good}
        strokeOpacity="0.8"
        strokeWidth="14"
        fill="none"
      />
      {[-50, -25, 0, 25, 50].map((c) => {
        const a = point(c, R + 14)
        const b = point(c, R + 22)
        return (
          <line
            key={c}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="rgb(245 237 225 / 0.45)"
            strokeWidth="2"
          />
        )
      })}
      <text
        x={point(-50, R + 34).x}
        y={CY + 6}
        fontSize="12"
        fill="rgb(245 237 225 / 0.55)"
        textAnchor="middle"
      >
        −50
      </text>
      <text
        x={point(50, R + 34).x}
        y={CY + 6}
        fontSize="12"
        fill="rgb(245 237 225 / 0.55)"
        textAnchor="middle"
      >
        +50
      </text>
      {tip && (
        <line
          x1={CX}
          y1={CY}
          x2={tip.x}
          y2={tip.y}
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          style={{ transition: 'all 90ms linear' }}
        />
      )}
      <circle cx={CX} cy={CY} r="8" fill={color} />
    </svg>
  )
}
