import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { hrefFor } from '../../app/routes'
import { getDatabase } from '../../db/db'
import { loadBiasFindings } from '../../db/insights'
import { MIN_ANSWERS } from '../../training/bias'
import { DRONE_INTERVALS, DRONE_INTERVALS_MVP, INTERVALS } from '../../theory/intervals'
import { REGISTERS, REGISTER_ORDER, type RegisterId } from '../../theory/ranges'
import { calibration } from '../../training/playJudge'
import {
  accuracyByInterval,
  calibrationByWeek,
  currentStreak,
  daysThisWeek,
  practiceDays,
  rate,
  recentDays,
  thresholdSeries,
} from '../../training/progress'
import { formatCents, formatPercent, formatShortDate } from '../../ui/format'
import { Glass } from '../../ui/Glass'
import { PageHeader } from '../../ui/PageHeader'
import { Segmented } from '../../ui/Segmented'
import { FingerHeatmap } from '../play/FingerHeatmap'
import { fingerHeatmap } from '../../training/scale'

/** Series colours, validated for the dark surface (dataviz validate_palette: all checks pass). */
const SERIES = { sine: '#2a9d8f', violin: '#cf7f24' } as const
const AXIS = { fill: 'rgb(245 237 225 / 0.6)', fontSize: 12 }
const GRID = 'rgb(245 237 225 / 0.08)'
const DAY_MS = 86_400_000

const tooltipStyle = {
  contentStyle: {
    background: 'rgb(28 20 17 / 0.92)',
    border: '1px solid rgb(255 245 230 / 0.16)',
    borderRadius: 12,
    color: 'var(--color-ivory)',
  },
  labelStyle: { color: 'var(--color-ivory)' },
  itemStyle: { color: 'var(--color-ivory)' },
}

function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Glass variant="card" className="p-4">
      <p className="text-sm text-ivory-dim">{label}</p>
      <p className="display-number mt-1 text-3xl font-semibold">{value}</p>
      {note && <p className="mt-1 text-xs text-ivory-faint">{note}</p>}
    </Glass>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Glass className="p-5 sm:p-6">
      <h2 className="mb-4 font-display text-xl font-semibold tracking-tight">{title}</h2>
      {children}
    </Glass>
  )
}

function Empty({ text, href, action }: { text: string; href: string; action: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[16px] border border-dashed border-white/15 p-4">
      <p className="flex-1 text-sm text-ivory-dim">{text}</p>
      <a href={href} className="btn btn--glass min-h-10 text-sm">
        {action}
      </a>
    </div>
  )
}

export function ProgressPage() {
  const db = getDatabase()
  const [register, setRegister] = useState<'all' | RegisterId>('all')
  const assessments = useLiveQuery(() => db.assessments.orderBy('createdAt').toArray(), [])
  const intonTrials = useLiveQuery(
    () =>
      db.trials
        .where('[module+createdAt]')
        .between(['inton', Date.now() - 30 * DAY_MS], ['inton', Infinity])
        .toArray(),
    [],
  )
  const takes = useLiveQuery(() => db.playTakes.orderBy('createdAt').toArray(), [])
  const scaleTakes = useLiveQuery(() => db.scaleTakes.toArray(), [])
  const biases = useLiveQuery(() => loadBiasFindings(db), [])
  const activity = useLiveQuery(async () => {
    const [t, p] = await Promise.all([
      db.trials.orderBy('createdAt').keys(),
      db.playTakes.orderBy('createdAt').keys(),
    ])
    return [...t, ...p] as number[]
  }, [])

  if (!assessments || !intonTrials || !takes || !activity) return null

  const days = practiceDays(activity)
  const streak = currentStreak(days)
  const week = daysThisWeek(days)
  const filtered =
    register === 'all' ? assessments : assessments.filter((a) => a.register === register)
  // Missing values must be null (not undefined) for Recharts to bridge them with connectNulls.
  const series = thresholdSeries(filtered).map((p) => ({
    date: p.date,
    sine: p.sine ?? null,
    violin: p.violin ?? null,
  }))
  const latest = (timbre: 'sine' | 'violin') =>
    assessments.filter((a) => a.timbre === timbre).at(-1)
  const recentTakes = takes.slice(-50)
  const calib = calibration(recentTakes)
  const intervalAcc = accuracyByInterval(intonTrials, DRONE_INTERVALS)
  const shownIntervals = DRONE_INTERVALS.filter(
    (i) => (DRONE_INTERVALS_MVP as readonly string[]).includes(i) || intervalAcc[i]!.total > 0,
  )
  const intervalData = shownIntervals.map((i) => ({
    name: INTERVALS[i].label,
    value: rate(intervalAcc[i]!) === null ? null : Math.round(rate(intervalAcc[i]!)! * 100),
    total: intervalAcc[i]!.total,
  }))
  const weeks = calibrationByWeek(takes).map((w) => ({ ...w, pct: Math.round(w.rate * 100) }))
  const calendar = recentDays(days, 28)

  return (
    <section aria-labelledby="page-title">
      <PageHeader
        heading="Tiến bộ"
        summary="Mục tiêu 12 tuần: ngưỡng dưới 15 cent, nghe đúng non/già ≥ 80% ở 15 cent, tự chấm khớp micro ≥ 70%, tập ≥ 5 ngày mỗi tuần."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Chuỗi ngày tập" value={`${streak} ngày`} />
        <StatTile label="Ngày tập tuần này" value={`${week}/7`} note="Mục tiêu ≥ 5" />
        <StatTile
          label="Ngưỡng gần nhất"
          value={
            latest('violin')
              ? `${formatCents(latest('violin')!.thresholdCents)} cent`
              : latest('sine')
                ? `${formatCents(latest('sine')!.thresholdCents)} cent`
                : '–'
          }
          note={latest('violin') ? 'Âm violin' : latest('sine') ? 'Sóng sine' : 'Chưa đo'}
        />
        <StatTile
          label="Tự chấm khớp micro"
          value={calib === null ? '–' : formatPercent(calib)}
          note={
            calib === null ? 'Chưa có lượt' : `${recentTakes.length} lượt gần nhất, mục tiêu ≥ 70%`
          }
        />
      </div>

      <div className="grid gap-4">
        <Section title="Ngưỡng phân biệt theo thời gian">
          <div className="mb-4">
            <Segmented<'all' | RegisterId>
              label="Vùng âm"
              options={[
                { value: 'all', label: 'Tất cả' },
                ...REGISTER_ORDER.map((id) => ({
                  value: id,
                  label: REGISTERS[id].label.split(' ')[0]!,
                })),
              ]}
              value={register}
              onChange={setRegister}
            />
          </div>
          {series.length === 0 ? (
            <Empty
              text="Chưa có bài đo nào ở vùng này."
              href={hrefFor('assess')}
              action="Đo ngưỡng"
            />
          ) : (
            <>
              <div
                className="h-64"
                role="img"
                aria-label="Biểu đồ ngưỡng phân biệt theo ngày, sine và violin"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
                    <CartesianGrid stroke={GRID} vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatShortDate}
                      tick={AXIS}
                      stroke={GRID}
                    />
                    <YAxis tick={AXIS} stroke={GRID} unit="" width={40} domain={[0, 'auto']} />
                    <ReferenceLine
                      y={15}
                      stroke="rgb(245 237 225 / 0.35)"
                      strokeDasharray="4 4"
                      label={{
                        value: 'Mục tiêu 15',
                        fill: AXIS.fill,
                        fontSize: 11,
                        position: 'insideTopRight',
                      }}
                    />
                    <Tooltip
                      {...tooltipStyle}
                      labelFormatter={(v) => formatShortDate(Number(v))}
                      formatter={(v, name) => [
                        `${formatCents(Number(v))} cent`,
                        name === 'sine' ? 'Sóng sine' : 'Violin',
                      ]}
                    />
                    <Legend
                      formatter={(v) => (v === 'sine' ? 'Sóng sine' : 'Violin')}
                      wrapperStyle={{ color: AXIS.fill, fontSize: 13 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="sine"
                      stroke={SERIES.sine}
                      strokeWidth={2}
                      dot={{ r: 4, strokeWidth: 2, stroke: 'rgb(28 20 17)', fill: SERIES.sine }}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="violin"
                      stroke={SERIES.violin}
                      strokeWidth={2}
                      dot={{ r: 4, strokeWidth: 2, stroke: 'rgb(28 20 17)', fill: SERIES.violin }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <details className="mt-3 text-sm text-ivory-dim">
                <summary className="cursor-pointer">Xem dạng bảng</summary>
                <table className="mt-2 w-full">
                  <thead>
                    <tr className="text-left text-ivory-faint">
                      <th className="py-1 font-medium">Ngày</th>
                      <th className="py-1 text-right font-medium">Sóng sine</th>
                      <th className="py-1 text-right font-medium">Violin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {series.map((p) => (
                      <tr key={p.date} className="border-t border-white/8">
                        <td className="py-1">{formatShortDate(p.date)}</td>
                        <td className="py-1 text-right tabular-nums">
                          {p.sine ? `${formatCents(p.sine)} cent` : '–'}
                        </td>
                        <td className="py-1 text-right tabular-nums">
                          {p.violin ? `${formatCents(p.violin)} cent` : '–'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </Section>

        <Section title="Nghe phô: tỉ lệ đúng theo quãng, 30 ngày">
          {intonTrials.length === 0 ? (
            <Empty
              text="Chưa có lượt Nghe phô nào trong 30 ngày qua."
              href={hrefFor('inton')}
              action="Tập Nghe phô"
            />
          ) : (
            <div className="h-56" role="img" aria-label="Biểu đồ tỉ lệ đúng theo quãng">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={intervalData} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="name" tick={AXIS} stroke={GRID} />
                  <YAxis tick={AXIS} stroke={GRID} domain={[0, 100]} unit="%" width={52} />
                  <ReferenceLine
                    y={80}
                    stroke="rgb(245 237 225 / 0.35)"
                    strokeDasharray="4 4"
                    label={{
                      value: 'Mục tiêu 80%',
                      fill: AXIS.fill,
                      fontSize: 11,
                      position: 'insideTopRight',
                    }}
                  />
                  <Tooltip
                    {...tooltipStyle}
                    cursor={{ fill: 'rgb(255 255 255 / 0.05)' }}
                    formatter={(v, _n, item) => [
                      v === null
                        ? 'Chưa có lượt'
                        : `${v}% (${(item.payload as { total: number }).total} lượt)`,
                      'Đúng',
                    ]}
                  />
                  <Bar dataKey="value" fill={SERIES.sine} radius={[4, 4, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>

        <Section title="Tự chấm khớp micro theo tuần">
          {weeks.length === 0 ? (
            <Empty text="Chưa có lượt Tự nghe nào." href={hrefFor('play')} action="Tập Tự nghe" />
          ) : (
            <div
              className="h-56"
              role="img"
              aria-label="Biểu đồ tỉ lệ tự chấm khớp micro theo tuần"
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weeks} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis
                    dataKey="weekStart"
                    tickFormatter={formatShortDate}
                    tick={AXIS}
                    stroke={GRID}
                  />
                  <YAxis tick={AXIS} stroke={GRID} domain={[0, 100]} unit="%" width={52} />
                  <ReferenceLine
                    y={70}
                    stroke="rgb(245 237 225 / 0.35)"
                    strokeDasharray="4 4"
                    label={{
                      value: 'Mục tiêu 70%',
                      fill: AXIS.fill,
                      fontSize: 11,
                      position: 'insideTopRight',
                    }}
                  />
                  <Tooltip
                    {...tooltipStyle}
                    labelFormatter={(v) => `Tuần từ ${formatShortDate(Number(v))}`}
                    formatter={(v, _n, item) => [
                      `${v}% (${(item.payload as { total: number }).total} lượt)`,
                      'Khớp',
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="pct"
                    stroke={SERIES.violin}
                    strokeWidth={2}
                    dot={{ r: 4, strokeWidth: 2, stroke: 'rgb(28 20 17)', fill: SERIES.violin }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>

        <Section title="Bài gam: nốt hay phô theo dây và ngón">
          {(scaleTakes ?? []).length === 0 ? (
            <Empty text="Chưa có lượt gam nào." href={hrefFor('play')} action="Tập gam" />
          ) : (
            <FingerHeatmap cells={fingerHeatmap((scaleTakes ?? []).flatMap((t) => t.notes))} />
          )}
        </Section>

        <Section title="Thiên lệch khi trả lời">
          <p className="mb-4 text-sm text-ivory-dim">
            Thiên lệch là thói quen nghiêng về một đáp án khi chưa chắc, ví dụ hay chọn "Già" dù nốt
            đúng. Biết mình nghiêng về phía nào giúp bạn nghe kỹ hơn trước khi chọn.
          </p>
          {(biases ?? []).length === 0 ? (
            <p
              className="rounded-[16px] border border-dashed border-white/15 p-4 text-sm text-ivory-dim"
              data-testid="bias-empty"
            >
              Chưa thấy thiên lệch rõ. App cần khoảng {MIN_ANSWERS} câu trả lời cho mỗi loại bài mới
              đánh giá được.
            </p>
          ) : (
            <ul className="grid gap-2" data-testid="bias-list">
              {(biases ?? []).map((b) => (
                <li key={b.id} className="rounded-[16px] bg-white/6 p-4 text-sm">
                  <span className="block">{b.message}</span>
                  <span className="mt-1 block text-xs text-ivory-faint">
                    Dựa trên {b.n} câu trả lời gần đây.
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="28 ngày gần nhất">
          <ol
            className="grid max-w-[420px] grid-cols-7 gap-1.5"
            aria-label="Các ngày có tập trong 28 ngày gần nhất"
          >
            {calendar.map((d) => (
              <li
                key={d.key}
                title={`${formatShortDate(d.date)}: ${d.practiced ? 'có tập' : 'không tập'}`}
                className={`aspect-square rounded-[6px] ${d.practiced ? '' : 'bg-white/8'}`}
                style={d.practiced ? { background: SERIES.sine } : undefined}
              >
                <span className="sr-only">
                  {formatShortDate(d.date)}: {d.practiced ? 'có tập' : 'không tập'}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-ivory-faint">Mỗi ô là một ngày, ô màu là ngày có tập.</p>
        </Section>
      </div>
    </section>
  )
}
