import { useLiveQuery } from 'dexie-react-hooks'
import { Gauge } from 'lucide-react'
import { TIMBRE_LABELS } from '../../audio/timbres'
import { getDatabase } from '../../db/db'
import { needsBackupReminder } from '../../db/backup'
import { oldestPracticeAt } from '../../db/repo'
import { useSettings } from '../../app/settingsStore'
import { reassessment } from '../../training/milestones'
import { routeForTier, useSession } from '../../app/sessionStore'
import { REGISTERS } from '../../theory/ranges'
import { hrefFor, routeInfo, TIER_ROUTES, type RouteId } from '../../app/routes'
import { loadTierEvidence } from '../../db/insights'
import { todayPlan, type TierEvidence, type TodayPlan } from '../../training/adaptive'
import { totalMinutes, type SessionBlock, type Tier } from '../../training/sessionPlan'
import { Glass } from '../../ui/Glass'
import { PageHeader } from '../../ui/PageHeader'
import { TierBadge } from '../../ui/TierBadge'

const TIER_FILL: Record<Tier, string> = {
  1: 'bg-tier-1',
  2: 'bg-tier-2',
  3: 'bg-tier-3',
  4: 'bg-tier-4',
}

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

/** Today's plan drawn as one strip, each tier as wide as its minutes. */
function SessionStrip({ blocks }: { blocks: readonly SessionBlock[] }) {
  return (
    <div>
      <div className="flex gap-1.5" aria-hidden="true">
        {blocks.map((block) => (
          <div
            key={block.tier}
            style={{ flexGrow: block.minutes, flexBasis: 0 }}
            className={`${TIER_FILL[block.tier]} h-3 rounded-full shadow-[inset_0_1px_0_rgb(255_255_255/0.45)]`}
          />
        ))}
      </div>
      <ol
        className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4"
        aria-label="Thứ tự các phần trong buổi tập"
      >
        {blocks.map((block) => (
          <li key={block.tier} className="flex items-start gap-2.5">
            <TierBadge tier={block.tier} />
            <span className="text-sm leading-tight">
              <span className="block font-medium">{tierRoute(block.tier).title}</span>
              <span className="text-ivory-dim">{block.minutes} phút</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function HomePage() {
  const info = routeInfo('home')
  const evidence = useLiveQuery(() => loadTierEvidence(getDatabase()), []) ?? {}
  const plan = todayPlan(evidence)
  const total = totalMinutes(plan.blocks)
  const latest = useLiveQuery(() => getDatabase().assessments.orderBy('createdAt').last(), [])
  const reassess = reassessment(latest ? [latest] : [])
  const oldest = useLiveQuery(() => oldestPracticeAt(getDatabase()), [])
  const lastBackupAt = useSettings((s) => s.settings.lastBackupAt)
  const remindBackup = needsBackupReminder(lastBackupAt, oldest)
  const active = useSession((s) => s.active)
  const finished = useSession((s) => s.lastFinished)
  const startSession = useSession((s) => s.start)
  const clearFinished = useSession((s) => s.clearFinished)
  return (
    <section aria-labelledby="page-title">
      <PageHeader heading={info.heading} summary={info.summary} />
      {finished && (
        <Glass variant="card" className="mb-4 flex flex-wrap items-center gap-3 p-4" role="status">
          <p className="flex-1 text-sm text-ivory-dim">
            <span className="font-semibold text-ivory">Xong buổi tập.</span> {finished.minutes}{' '}
            phút, {finished.trials} lượt trả lời. Xem tiến bộ của bạn trong trang Tiến bộ.
          </p>
          <a
            href={hrefFor('progress')}
            className="btn btn--glass min-h-10 text-sm"
            onClick={clearFinished}
          >
            Xem tiến bộ
          </a>
        </Glass>
      )}
      {remindBackup && (
        <Glass variant="card" className="mb-4 flex flex-wrap items-center gap-3 p-4" role="status">
          <p className="flex-1 text-sm text-ivory-dim">
            <span className="font-semibold text-ivory">Đã hơn 7 ngày chưa sao lưu.</span> Dữ liệu
            chỉ nằm trong trình duyệt này; xuất ra file để không mất tiến độ.
          </p>
          <a href={hrefFor('settings')} className="btn btn--glass min-h-10 text-sm">
            Sao lưu ngay
          </a>
        </Glass>
      )}

      <Glass className="p-6 sm:p-8">
        <div className="flex items-baseline gap-2">
          <span className="display-number text-[3.5rem] leading-none font-semibold">{total}</span>
          <span className="text-lg text-ivory-dim">phút hôm nay</span>
        </div>
        <div className="mt-6">
          <SessionStrip blocks={active ? active.blocks : plan.blocks} />
        </div>
        {!active && (
          <p className="mt-4 text-sm text-ivory-dim" data-testid="plan-reason">
            {focusReason(plan, evidence)}
          </p>
        )}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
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
          <p className="text-sm text-ivory-dim">
            App dẫn bạn qua từng tầng và đếm giờ. Hết giờ một phần thì bấm sang phần tiếp.
          </p>
        </div>
      </Glass>

      <h2 className="mt-12 mb-4 font-display text-2xl font-semibold tracking-tight">
        Bốn tầng luyện
      </h2>
      <ol className="grid gap-3 sm:grid-cols-2">
        {TIER_ROUTES.map((route) => (
          <li key={route.id}>
            <Glass
              as="a"
              variant="card"
              href={hrefFor(route.id as RouteId)}
              className="flex h-full gap-4 p-5 transition-transform duration-200 hover:-translate-y-0.5"
            >
              <TierBadge tier={route.tier!} size="lg" />
              <span>
                <span className="block font-semibold">
                  <span className="sr-only">Tầng {route.tier}: </span>
                  {route.title}
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-ivory-dim">
                  {route.summary}
                </span>
              </span>
            </Glass>
          </li>
        ))}
      </ol>

      <Glass
        variant="card"
        className={`mt-3 flex flex-col gap-4 p-5 sm:flex-row sm:items-center ${reassess.due ? 'ring-2 ring-amber' : ''}`}
      >
        <Gauge aria-hidden="true" className="size-6 shrink-0 text-amber" strokeWidth={1.75} />
        <p className="flex-1 text-sm leading-relaxed text-ivory-dim">
          {latest ? (
            <>
              <span className="block font-semibold text-ivory">
                Ngưỡng gần nhất:{' '}
                {latest.thresholdCents < 10
                  ? latest.thresholdCents.toFixed(1)
                  : Math.round(latest.thresholdCents)}{' '}
                cent
              </span>
              {TIMBRE_LABELS[latest.timbre]}, vùng {REGISTERS[latest.register].label}.{' '}
              {reassess.due
                ? `Đã ${reassess.daysSince} ngày từ lần đo gần nhất: đến lúc đo lại để xem tiến bộ.`
                : 'Đo lại sau mỗi tuần để thấy tiến bộ.'}
            </>
          ) : (
            <>
              <span className="block font-semibold text-ivory">Chưa có số đo nào</span>
              Làm bài đo đầu vào để biết ngưỡng hiện tại, rồi đo lại sau mỗi tuần.
            </>
          )}
        </p>
        <a
          href={hrefFor('assess')}
          className={`btn ${reassess.due ? 'btn--primary' : 'btn--glass'}`}
        >
          {reassess.due ? 'Đo lại' : 'Đo ngưỡng'}
        </a>
      </Glass>
    </section>
  )
}
