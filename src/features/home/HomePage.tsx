import { useLiveQuery } from 'dexie-react-hooks'
import { Minus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useSettings } from '../../app/settingsStore'
import { routeForTier, useSession } from '../../app/sessionStore'
import { hrefFor, navLabel, routeInfo, TIER_ROUTES } from '../../app/routes'
import { TIMBRE_LABELS } from '../../audio/timbres'
import { needsBackupReminder } from '../../db/backup'
import { getDatabase } from '../../db/db'
import { loadTierEvidence, loadWeeklyTrends, previousAssessment } from '../../db/insights'
import { oldestPracticeAt } from '../../db/repo'
import { REGISTERS } from '../../theory/ranges'
import { todayPlan, type TierEvidence, type TodayPlan } from '../../training/adaptive'
import { reassessment } from '../../training/milestones'
import { practiceDays, recentDays } from '../../training/progress'
import { totalMinutes, type SessionBlock, type Tier } from '../../training/sessionPlan'
import {
  MIN_TREND_SAMPLES,
  thresholdChange,
  type TierTrend,
  type TrendDirection,
} from '../../training/trend'
import { formatCents, formatShortDate } from '../../ui/format'

const DAY_MS = 86_400_000

function tierRoute(tier: Tier) {
  return TIER_ROUTES.find((r) => r.tier === tier)!
}

/** Why today's plan leans the way it does (FR-SE-01 P1), in plain words. */
function focusReason(plan: TodayPlan, e: TierEvidence): string {
  const pct = (x: number) => `${Math.round(x * 100)}%`
  switch (plan.focus) {
    case null:
      return 'Chia thời gian theo mặc định. Khi có thêm kết quả, app sẽ dành nhiều phút hơn cho tầng bạn yếu nhất.'
    case 1:
      return e.tier1LevelCents === undefined
        ? 'Thêm thời gian cho Phân biệt vì bạn chưa tập tầng này.'
        : `Thêm thời gian cho Phân biệt: mức hiện tại ${Math.round(e.tier1LevelCents)} cent, mục tiêu dưới 15 cent.`
    case 2:
      return e.tier2LevelCents === undefined
        ? 'Thêm thời gian cho Nghe phô vì bạn chưa tập tầng này.'
        : `Thêm thời gian cho Nghe phô: mức hiện tại khoảng ${Math.round(e.tier2LevelCents)} cent, mục tiêu 15 cent.`
    case 3:
      return e.tier3Accuracy === undefined
        ? 'Thêm thời gian cho Nhận diện vì bạn chưa tập tầng này.'
        : `Thêm thời gian cho Nhận diện: gần đây bạn đúng ${pct(e.tier3Accuracy)} số lượt.`
    case 4:
      return e.tier4Calibration === undefined
        ? 'Thêm thời gian cho Tự nghe vì bạn chưa tập tầng này.'
        : `Thêm thời gian cho Tự nghe: tự đánh giá khớp với máy ${pct(e.tier4Calibration)} số lần, mục tiêu 70%.`
  }
}

/**
 * Today's plan as four strings: each tier is a line whose lit part is as long as its minutes.
 * The tier the plan leans towards is highlighted. Each row opens that tier.
 */
function SessionStrings({
  blocks,
  focus,
  current,
}: {
  blocks: readonly SessionBlock[]
  focus: Tier | null
  current: Tier | null
}) {
  const total = totalMinutes(blocks)
  return (
    <ol className="mt-10 grid gap-1" aria-label="Các phần của buổi tập">
      {blocks.map((block, i) => {
        const route = tierRoute(block.tier)
        const lit = block.tier === (current ?? focus)
        return (
          <li key={block.tier}>
            <a
              href={hrefFor(routeForTier(block.tier))}
              aria-label={navLabel(route)}
              className="group grid min-h-11 grid-cols-[1.25rem_6.5rem_1fr_auto] items-center gap-3 rounded-[8px] sm:grid-cols-[1.5rem_8rem_1fr_auto]"
            >
              <span aria-hidden="true" className="display-number text-sm text-fg-faint">
                {i + 1}
              </span>
              <span
                aria-hidden="true"
                className={lit ? 'text-brand-text' : 'text-fg group-hover:text-brand-text'}
              >
                {route.title}
              </span>
              <span aria-hidden="true" className="relative h-px bg-line">
                <span
                  className={
                    'absolute top-[-1.5px] left-0 h-1 rounded-full ' +
                    (lit ? 'bg-brand' : 'bg-fg-faint')
                  }
                  style={{ width: `${Math.min(100, (block.minutes / total) * 200)}%` }}
                />
              </span>
              <span aria-hidden="true" className="text-sm whitespace-nowrap text-fg-dim">
                {block.minutes} phút
              </span>
            </a>
          </li>
        )
      })}
    </ol>
  )
}

const TREND_MEASURES: Record<Tier, { label: string; kind: 'cents' | 'rate' }> = {
  1: { label: 'Độ lệch nhỏ nhất bạn nghe ra', kind: 'cents' },
  2: { label: 'Độ phô nhỏ nhất bạn nghe ra trên âm nền', kind: 'cents' },
  3: { label: 'Tỉ lệ đoán đúng bậc', kind: 'rate' },
  4: { label: 'Tự đánh giá khớp với máy đo', kind: 'rate' },
}

const DIRECTION_TEXT: Record<
  TrendDirection,
  { text: string; className: string; Icon: LucideIcon }
> = {
  better: { text: 'Tiến bộ', className: 'text-in-tune', Icon: TrendingUp },
  worse: { text: 'Lùi lại', className: 'text-sharp', Icon: TrendingDown },
  same: { text: 'Giữ nguyên', className: 'text-fg-dim', Icon: Minus },
}

function formatMeasure(value: number, kind: 'cents' | 'rate') {
  return kind === 'cents' ? `${formatCents(value)} cent` : `${Math.round(value * 100)}%`
}

/** One tier's week-over-week change: this week's value, last week's, and which way it went. */
function TrendRow({ tier, trend }: { tier: Tier; trend: TierTrend | undefined }) {
  const { label, kind } = TREND_MEASURES[tier]
  const dir = trend?.direction ? DIRECTION_TEXT[trend.direction] : undefined
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-3">
      <p className="min-w-[12rem] flex-1">
        {tierRoute(tier).title}
        <span className="block text-sm text-fg-dim">{label}</span>
      </p>
      {trend ? (
        <>
          <span className="text-right">
            <span className="display-number text-lg font-semibold">
              {formatMeasure(trend.now, kind)}
            </span>
            <span className="block text-xs text-fg-dim">
              {trend.before === undefined
                ? 'tuần trước chưa đủ lượt'
                : `tuần trước ${formatMeasure(trend.before, kind)}`}
            </span>
          </span>
          <span
            className={`flex w-28 items-center justify-end gap-1.5 text-sm font-medium ${dir?.className ?? 'text-fg-faint'}`}
          >
            {dir ? (
              <>
                <dir.Icon aria-hidden="true" className="size-4" />
                {dir.text}
              </>
            ) : (
              'Chưa so được'
            )}
          </span>
        </>
      ) : (
        <span className="text-sm text-fg-faint">Tuần này chưa đủ {MIN_TREND_SAMPLES} lượt</span>
      )}
    </li>
  )
}

/** A notice above the plan (shadcn Alert) with one action. */
function Notice({ children, action }: { children: React.ReactNode; action: React.ReactNode }) {
  return (
    <Alert role="status" className="mb-8 flex flex-wrap items-center gap-3 px-4 py-3">
      <AlertDescription className="flex-1">{children}</AlertDescription>
      {action}
    </Alert>
  )
}

export function HomePage() {
  const db = getDatabase()
  const latest = useLiveQuery(() => db.assessments.orderBy('createdAt').last(), [])
  const previous = useLiveQuery(
    () => (latest ? previousAssessment(db, latest) : undefined),
    [latest?.id],
  )
  const change = latest ? thresholdChange(latest, previous) : undefined
  const trends = useLiveQuery(() => loadWeeklyTrends(db), [])
  const reassess = reassessment(latest ? [latest] : [])
  const oldest = useLiveQuery(() => oldestPracticeAt(db), [])
  const lastBackupAt = useSettings((s) => s.settings.lastBackupAt)
  const remindBackup = needsBackupReminder(lastBackupAt, oldest)
  const week = useLiveQuery(async () => {
    const since = Date.now() - 7 * DAY_MS
    const [t, p] = await Promise.all([
      db.trials.where('createdAt').above(since).keys(),
      db.playTakes.where('createdAt').above(since).keys(),
    ])
    return recentDays(practiceDays([...t, ...p] as number[]), 7)
  }, [])
  const active = useSession((s) => s.active)
  const finished = useSession((s) => s.lastFinished)
  const startSession = useSession((s) => s.start)
  const clearFinished = useSession((s) => s.clearFinished)
  const evidence = useLiveQuery(() => loadTierEvidence(db), []) ?? {}
  const plan = todayPlan(evidence)
  const blocks = active ? active.blocks : plan.blocks
  const practiced = week?.filter((d) => d.practiced).length ?? 0

  return (
    <section aria-labelledby="page-title">
      {finished && (
        <Notice
          action={
            <a
              href={hrefFor('progress')}
              className="btn btn--quiet min-h-10 text-sm"
              onClick={clearFinished}
            >
              Xem tiến bộ
            </a>
          }
        >
          <span className="font-semibold text-fg">Xong buổi tập.</span> {finished.minutes} phút,{' '}
          {finished.trials} lượt trả lời.
        </Notice>
      )}
      {remindBackup && (
        <Notice
          action={
            <a href={hrefFor('settings')} className="btn btn--quiet min-h-10 text-sm">
              Sao lưu ngay
            </a>
          }
        >
          <span className="font-semibold text-fg">Đã hơn 7 ngày chưa sao lưu.</span> Dữ liệu chỉ nằm
          trong trình duyệt này.
        </Notice>
      )}

      <h1
        id="page-title"
        className="font-display text-[2.25rem] leading-[1.05] font-bold tracking-[-0.02em] sm:text-[2.875rem]"
      >
        {routeInfo('home').heading}
      </h1>

      <div className="mt-7 flex flex-wrap items-end justify-between gap-6">
        <p className="flex items-baseline gap-3">
          <span className="display-number text-[5.5rem] leading-[0.85] font-bold sm:text-[7rem]">
            {totalMinutes(blocks)}
          </span>
          <span className="text-lg text-fg-dim">phút</span>
        </p>
        {active ? (
          <a
            href={hrefFor(routeForTier(active.blocks[active.index]!.tier))}
            className="btn btn--primary"
          >
            Tiếp tục buổi tập
          </a>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void startSession(plan.blocks)}
          >
            Bắt đầu buổi tập
          </button>
        )}
      </div>

      <SessionStrings
        blocks={blocks}
        focus={plan.focus}
        current={active ? active.blocks[active.index]!.tier : null}
      />
      {!active && (
        <p className="mt-6 max-w-[62ch] text-sm text-fg-dim" data-testid="plan-reason">
          {focusReason(plan, evidence)}
        </p>
      )}

      <h2 className="mt-16 mb-3 font-display text-xl font-semibold">Gần đây</h2>
      <div className="border-t border-line">
        <div
          className={`flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line py-4 ${reassess.due ? 'border-l-2 border-l-brand pl-4' : ''}`}
        >
          <p className="min-w-[14rem] flex-1">
            {latest ? (
              <>
                Ngưỡng gần nhất
                <span className="block text-sm text-fg-dim">
                  {TIMBRE_LABELS[latest.timbre]}, vùng {REGISTERS[latest.register].label}
                  {reassess.due
                    ? `. Đã ${reassess.daysSince} ngày từ lần đo gần nhất, đến lúc đo lại.`
                    : `. Đo ngày ${formatShortDate(latest.createdAt)}.`}
                </span>
                {change && previous && (
                  <span
                    className={`block text-sm ${DIRECTION_TEXT[change.direction].className}`}
                    data-testid="threshold-change"
                  >
                    {change.direction === 'same'
                      ? `Gần như lần trước (${formatCents(previous.thresholdCents)} cent).`
                      : `${change.deltaCents < 0 ? 'Giảm' : 'Tăng'} ${formatCents(change.deltaCents)} cent so với lần trước (${formatCents(previous.thresholdCents)} cent)${change.direction === 'better' ? ', tai bạn nhạy hơn.' : '.'}`}
                  </span>
                )}
              </>
            ) : (
              <>
                Chưa có số đo nào
                <span className="block text-sm text-fg-dim">
                  Làm bài đo đầu vào để biết tai bạn đang ở mức nào.
                </span>
              </>
            )}
          </p>
          {latest && (
            <span className="display-number text-[1.75rem] font-semibold">
              {formatCents(latest.thresholdCents)} cent
            </span>
          )}
          <a
            href={hrefFor('assess')}
            className={`btn min-h-10 text-sm ${reassess.due ? 'btn--primary' : 'btn--quiet'}`}
          >
            {latest ? 'Đo lại' : 'Đo ngưỡng'}
          </a>
        </div>
        {week && (
          <div className="flex items-center gap-4 border-b border-line py-4">
            <p className="flex-1">7 ngày qua</p>
            <span className="flex gap-1.5" aria-label={`Có tập ${practiced} trong 7 ngày`}>
              {week.map((d) => (
                <i
                  key={d.key}
                  className={`size-3 rounded-full border-[1.5px] ${d.practiced ? 'border-in-tune bg-in-tune' : 'border-line-strong'}`}
                />
              ))}
            </span>
            <span className="text-sm whitespace-nowrap text-fg-dim">{practiced} ngày</span>
          </div>
        )}
      </div>

      {trends && (
        <>
          <h2 className="mt-12 mb-1 font-display text-xl font-semibold">
            Tuần này so với tuần trước
          </h2>
          <p className="mb-3 max-w-[62ch] text-sm text-fg-dim">
            7 ngày gần nhất so với 7 ngày trước đó. Số cent càng nhỏ càng tốt, phần trăm càng cao
            càng tốt.
          </p>
          <ul className="border-t border-line" data-testid="weekly-trends">
            {([1, 2, 3, 4] as const).map((tier) => (
              <TrendRow key={tier} tier={tier} trend={trends[tier]} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
