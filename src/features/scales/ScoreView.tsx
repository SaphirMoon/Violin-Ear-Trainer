import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { describeSignature, type Fifths } from '../../theory/keySignature'
import {
  HEAD_RX,
  SP,
  layoutEvents,
  stepY,
  type AccidentalMark,
  type NoteGlyph,
  type RestGlyph,
  type ScoreEvent,
  type ScoreLine,
} from '../../theory/notation'
import type { Meter } from '../../theory/scales'
import { NOTE_STATE_COLORS, type NoteState } from './noteStates'

/**
 * Treble clef, hand-drawn for this app as one stroked centre line and a ball (not taken from a
 * music font). Units are staff spaces; y = 0 is the top staff line, y = 3 the G line.
 */
const CLEF_PATH =
  'M1.62 3.15C1.66 2.72 1.3 2.45 0.98 2.55C0.45 2.72 0.3 3.45 0.7 3.95C1.1 4.45 2.1 4.4 2.38 3.7' +
  'C2.66 3 2.3 2.2 1.8 1.65C1.22 1 0.76 0.6 0.76 -0.3C0.76 -1.2 1.24 -1.9 1.6 -2.45' +
  'C1.82 -2 1.86 -1.2 1.55 -0.7C1.36 -0.3 1.3 0.2 1.33 0.6L1.6 5.4C1.65 6 1.2 6.25 0.85 6'

function Accidental({
  mark,
  x,
  y,
}: {
  mark: AccidentalMark | 'sharp' | 'flat'
  x: number
  y: number
}) {
  const t = `translate(${x} ${y}) scale(1.45)`
  switch (mark) {
    case 'sharp':
      return (
        <g transform={t} stroke="currentColor" fill="none" strokeLinecap="butt">
          <path d="M-1.6 -6.5V7.5M1.8 -7.5V6.5" strokeWidth={0.8} />
          <path d="M-3.8 -1.4L3.8 -3.4M-3.8 3.4L3.8 1.4" strokeWidth={1.6} />
        </g>
      )
    case 'flat':
      return (
        <g transform={t} stroke="currentColor" fill="none">
          <path d="M-2 -10V4" strokeWidth={0.8} />
          <path
            d="M-2 4C2.5 1.2 3.6 -2.2 1.2 -2.6C-0.2 -2.8 -1.4 -1.6 -2 -0.6"
            strokeWidth={1.25}
          />
        </g>
      )
    case 'natural':
      return (
        <g transform={t} stroke="currentColor" fill="none">
          <path d="M-1.8 -7.5V3.2M1.8 -3.2V7.5" strokeWidth={0.8} />
          <path d="M-1.8 -1.2L1.8 -2.6M-1.8 2.6L1.8 1.2" strokeWidth={1.6} />
        </g>
      )
    case 'doubleSharp':
      return (
        <path
          transform={t}
          d="M-3 -3L3 3M-3 3L3 -3"
          stroke="currentColor"
          strokeWidth={1.3}
          strokeLinecap="round"
        />
      )
    case 'doubleFlat':
      return (
        <g>
          <Accidental mark="flat" x={x - 4} y={y} />
          <Accidental mark="flat" x={x + 3} y={y} />
        </g>
      )
  }
}

function NoteMark({
  note,
  color,
  current,
  selected,
  title,
  state,
  staffTop,
  onClick,
}: {
  note: NoteGlyph
  color: string
  current: boolean
  selected: boolean
  title?: string
  state: NoteState
  staffTop: number
  onClick?: (index: number) => void
}) {
  const hollow = note.value === 'half' || note.value === 'dottedHalf' || note.value === 'whole'
  const dotted = note.value === 'dottedHalf' || note.value === 'dottedQuarter'
  const rx = note.value === 'whole' ? HEAD_RX * 1.2 : HEAD_RX
  const fill = current ? 'var(--c-brand)' : color
  return (
    <g
      data-index={note.index}
      data-state={state}
      data-current={current ? 'true' : 'false'}
      data-selected={selected ? 'true' : undefined}
      style={{ color: fill, cursor: onClick ? 'pointer' : undefined }}
      opacity={state === 'missed' ? 0.55 : 1}
      onClick={onClick ? () => onClick(note.index) : undefined}
    >
      {title && <title>{title}</title>}
      {onClick && (
        <rect
          x={note.x - 1.25 * SP}
          y={staffTop - 2.8 * SP}
          width={2.5 * SP}
          height={9.8 * SP}
          fill="transparent"
        />
      )}
      {selected && !current && (
        <rect
          x={note.x - 1.25 * SP}
          y={staffTop - 2.8 * SP}
          width={2.5 * SP}
          height={9.8 * SP}
          rx={SP * 0.6}
          fill="none"
          stroke="var(--c-brand)"
          strokeWidth={1.5}
        />
      )}
      {current && (
        <rect
          x={note.x - 1.25 * SP}
          y={staffTop - 2.8 * SP}
          width={2.5 * SP}
          height={9.8 * SP}
          rx={SP * 0.6}
          fill="var(--c-brand)"
          opacity={0.14}
        />
      )}
      {note.ledgers.map((y) => (
        <line
          key={y}
          x1={note.x - rx - 3.4}
          x2={note.x + rx + 3.4}
          y1={y}
          y2={y}
          stroke="var(--score-ink)"
          strokeWidth={1.1}
        />
      ))}
      {note.accidental && <Accidental mark={note.accidental} x={note.x - rx - 7} y={note.y} />}
      <ellipse
        cx={note.x}
        cy={note.y}
        rx={hollow ? rx - 0.6 : rx}
        ry={hollow ? SP * 0.4 : SP * 0.44}
        transform={note.value === 'whole' ? undefined : `rotate(-20 ${note.x} ${note.y})`}
        fill={hollow ? 'none' : 'currentColor'}
        stroke={hollow ? 'currentColor' : 'none'}
        strokeWidth={hollow ? (note.value === 'whole' ? 2.4 : 1.8) : 0}
      />
      {dotted && (
        <circle
          cx={note.x + rx + 4}
          cy={note.step % 2 === 0 ? note.y - SP / 2 : note.y}
          r={1.5}
          fill="currentColor"
        />
      )}
      {note.stem && (
        <line
          x1={note.stem.x}
          x2={note.stem.x}
          y1={note.stem.y1}
          y2={note.stem.y2}
          stroke="currentColor"
          strokeWidth={1.2}
        />
      )}
      {note.flag && note.stem && (
        <path
          d={
            note.stemUp
              ? `M${note.stem.x} ${note.stem.y2}c0.5 5 7 7 6 15c-0.5-5-3-8-6-9z`
              : `M${note.stem.x} ${note.stem.y2}c0.5-5 7-7 6-15c-0.5 5-3 8-6 9z`
          }
          fill="currentColor"
        />
      )}
    </g>
  )
}

/** A rest, drawn around the middle line in staff spaces. */
function Rest({ rest }: { rest: RestGlyph }) {
  const middle = stepY(4)
  const dotted = rest.value === 'dottedHalf' || rest.value === 'dottedQuarter'
  const t = `translate(${rest.x} ${middle}) scale(${SP})`
  return (
    <g data-rest={rest.value} fill="currentColor" stroke="none">
      {rest.value === 'whole' && (
        <rect x={rest.x - 0.6 * SP} y={stepY(6)} width={1.2 * SP} height={0.5 * SP} />
      )}
      {(rest.value === 'half' || rest.value === 'dottedHalf') && (
        <rect x={rest.x - 0.6 * SP} y={middle - 0.5 * SP} width={1.2 * SP} height={0.5 * SP} />
      )}
      {(rest.value === 'quarter' || rest.value === 'dottedQuarter') && (
        <path
          transform={t}
          d="M-0.3 -1.45L0.35 -0.65L-0.25 0.1L0.35 0.85C-0.15 0.6 -0.45 1 0.05 1.45"
          fill="none"
          stroke="currentColor"
          strokeWidth={0.24}
          strokeLinejoin="bevel"
        />
      )}
      {rest.value === 'eighth' && (
        <g transform={t}>
          <circle cx={-0.3} cy={-0.55} r={0.22} />
          <path
            d="M-0.3 -0.55Q0.05 -0.3 0.4 -0.8L-0.05 1"
            fill="none"
            stroke="currentColor"
            strokeWidth={0.14}
          />
        </g>
      )}
      {dotted && <circle cx={rest.x + 0.95 * SP} cy={stepY(5)} r={1.5} />}
    </g>
  )
}

function Line({
  line,
  width,
  staffTop,
  meter,
  states,
  current,
  selected,
  titles,
  onNoteClick,
}: {
  line: ScoreLine
  width: number
  staffTop: number
  meter: Meter
  states?: readonly NoteState[]
  current: number | null
  selected: number | null
  titles?: readonly string[]
  onNoteClick?: (index: number) => void
}) {
  return (
    <>
      <g stroke="var(--score-ink)" strokeWidth={1}>
        {[0, 2, 4, 6, 8].map((s) => (
          <line key={s} x1={0} x2={width} y1={stepY(s)} y2={stepY(s)} />
        ))}
      </g>
      <g transform={`translate(${0.4 * SP} ${staffTop}) scale(${SP})`}>
        <path
          d={CLEF_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth={0.17}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={0.95} cy={5.68} r={0.4} fill="currentColor" />
      </g>
      {line.keySignature.map((k, i) => (
        <g key={i} data-keysig={k.mark}>
          <Accidental mark={k.mark} x={k.x} y={k.y} />
        </g>
      ))}
      {line.timeX !== null && (
        <g
          fill="currentColor"
          fontFamily="Georgia, 'Times New Roman', serif"
          fontWeight={700}
          fontSize={2.3 * SP}
          textAnchor="middle"
          dominantBaseline="central"
        >
          <text x={line.timeX + SP} y={staffTop + SP}>
            {meter.beats}
          </text>
          <text x={line.timeX + SP} y={staffTop + 3 * SP}>
            4
          </text>
        </g>
      )}
      {line.barlines.map((b, i) =>
        b.final ? (
          <g key={i} fill="currentColor">
            <rect x={b.x - 5.6} y={staffTop} width={1} height={4 * SP} />
            <rect x={b.x - 3} y={staffTop} width={3} height={4 * SP} />
          </g>
        ) : (
          <rect
            key={i}
            x={b.x - 0.5}
            y={staffTop}
            width={1}
            height={4 * SP}
            fill="var(--score-ink)"
          />
        ),
      )}
      {line.beams.map((b, i) => {
        const d = b.up ? 5 : -5
        return (
          <polygon
            key={i}
            points={`${b.x1 - 0.6},${b.y1} ${b.x2 + 0.6},${b.y2} ${b.x2 + 0.6},${b.y2 + d} ${b.x1 - 0.6},${b.y1 + d}`}
            fill="currentColor"
          />
        )
      })}
      {line.rests.map((r, i) => (
        <Rest key={i} rest={r} />
      ))}
      {line.ties.map((t, i) => {
        // A thin crescent: two curves, thicker in the middle.
        const bow = (t.above ? -1 : 1) * Math.min(0.9 * SP, 0.25 * (t.x2 - t.x1))
        const mid = (t.x1 + t.x2) / 2
        return (
          <path
            key={i}
            data-tie
            d={`M${t.x1} ${t.y}Q${mid} ${t.y + bow} ${t.x2} ${t.y}Q${mid} ${t.y + bow * 0.75} ${t.x1} ${t.y}Z`}
            fill="currentColor"
            stroke="currentColor"
            strokeWidth={0.4}
          />
        )
      })}
      {line.notes.map((n, i) => {
        const state = states?.[n.index] ?? 'idle'
        return (
          <NoteMark
            key={i}
            note={n}
            state={state}
            color={NOTE_STATE_COLORS[state]}
            current={current === n.index}
            selected={selected === n.index}
            title={titles?.[n.index]}
            staffTop={staffTop}
            onClick={onNoteClick}
          />
        )
      })}
    </>
  )
}

/**
 * The run as sheet music in hand-written SVG (FR-SC-03): treble clef, key signature, time
 * signature, notes with ledger lines and barlines. Two lines on a phone (up / down).
 */
export function ScoreView({
  events,
  meter,
  keySignature,
  title,
  current = null,
  states,
  titles,
  selected = null,
  onNoteClick,
}: {
  /** Notes and rests with their lengths (see evenEvents for a run on the even grid). */
  events: readonly ScoreEvent[]
  meter: Meter
  keySignature: Fifths
  /** Name of the run, read out with the key signature. */
  title: string
  current?: number | null
  states?: readonly NoteState[]
  /** Tooltip per note (name and result). */
  titles?: readonly string[]
  /** Note picked for listening back (outlined). */
  selected?: number | null
  /** Makes the notes clickable (listening back, FR-SC-11). */
  onNoteClick?: (index: number) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const [widthPx, setWidthPx] = useState(720)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setWidthPx(Math.max(240, el.clientWidth))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const layout = useMemo(
    () => layoutEvents(events, { meter, keySignature, widthPx }),
    [events, meter, keySignature, widthPx],
  )
  const height = layout.lineHeight * layout.lines.length
  const label = `Bản nhạc ${title}. Hoá biểu: ${describeSignature(keySignature)}. Nhịp ${meter.beats}/4.`

  return (
    <div
      ref={box}
      className="w-full text-foreground [--score-ink:color-mix(in_oklch,currentColor_55%,transparent)]"
    >
      <svg
        role="img"
        aria-label={label}
        data-testid="score"
        viewBox={`0 0 ${layout.width} ${height}`}
        width="100%"
        className="block h-auto overflow-visible"
      >
        {layout.lines.map((line, l) => (
          <g key={l} data-line={l} transform={`translate(0 ${l * layout.lineHeight})`}>
            <Line
              line={line}
              width={layout.width}
              staffTop={layout.staffTop}
              meter={meter}
              states={states}
              current={current}
              selected={selected}
              titles={titles}
              onNoteClick={onNoteClick}
            />
          </g>
        ))}
      </svg>
    </div>
  )
}
