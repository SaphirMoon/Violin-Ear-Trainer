import type { LucideIcon } from 'lucide-react'
import { ChartLine, Crosshair, House, Music, Settings } from 'lucide-react'
import { hrefFor, navLabel, routeInfo, routesInGroup, type RouteId, type RouteInfo } from './routes'

function NavItem({ route, current }: { route: RouteInfo; current: RouteId }) {
  const active = route.id === current
  return (
    <li>
      <a
        href={hrefFor(route.id as RouteId)}
        aria-current={active ? 'page' : undefined}
        aria-label={navLabel(route)}
        className={
          'flex h-9 items-center rounded-md px-2.5 text-sm transition-colors ' +
          (active
            ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
            : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground')
        }
      >
        <span aria-hidden="true">{route.title}</span>
      </a>
    </li>
  )
}

export function Brand() {
  return (
    <a
      href={hrefFor('home')}
      className="flex items-center gap-2.5 rounded-md px-2.5 py-1 text-base font-semibold whitespace-nowrap"
    >
      Violin Ear Trainer
    </a>
  )
}

function Group({
  group,
  current,
}: {
  group: Parameters<typeof routesInGroup>[0]
  current: RouteId
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {routesInGroup(group).map((r) => (
        <NavItem key={r.id} route={r} current={current} />
      ))}
    </ul>
  )
}

/** Desktop: a quiet sidebar with every destination; groups are separated by space only. */
export function NavRail({ current }: { current: RouteId }) {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-[232px] flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar px-3 py-6 text-sidebar-foreground scroll-quiet lg:flex">
      <Brand />
      <nav aria-label="Điều hướng chính" className="mt-7 flex flex-1 flex-col gap-5">
        <Group group="today" current={current} />
        <Group group="practice" current={current} />
        <Group group="tools" current={current} />
        <div className="mt-auto">
          <Group group="you" current={current} />
        </div>
      </nav>
    </aside>
  )
}

const DOCK: readonly { id: RouteId; icon: LucideIcon }[] = [
  { id: 'home', icon: House },
  { id: 'scales', icon: Music },
  { id: 'tuner', icon: Crosshair },
  { id: 'progress', icon: ChartLine },
  { id: 'settings', icon: Settings },
]

/** Phone and narrow windows: a bottom bar; the four tiers are reached from "Hôm nay". */
export function NavDock({ current }: { current: RouteId }) {
  return (
    <nav
      aria-label="Điều hướng nhanh"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {DOCK.map(({ id, icon: Icon }) => {
          const route = routeInfo(id)
          const active = id === current
          return (
            <li key={id}>
              <a
                href={hrefFor(id)}
                aria-current={active ? 'page' : undefined}
                aria-label={navLabel(route)}
                className={
                  'relative flex min-h-14 flex-col items-center justify-center gap-1 text-[0.72rem] ' +
                  (active ? 'font-medium text-foreground' : 'text-muted-foreground')
                }
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-primary"
                  />
                )}
                <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
                <span aria-hidden="true">{route.title}</span>
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
