import type { LucideIcon } from 'lucide-react'
import { ChartLine, Crosshair, Gauge, Headphones, House, Settings } from 'lucide-react'
import { Glass } from '../ui/Glass'
import { TierBadge } from '../ui/TierBadge'
import { hrefFor, navLabel, routeInfo, routesInGroup, type RouteId, type RouteInfo } from './routes'

const ICONS: Partial<Record<RouteId, LucideIcon>> = {
  home: House,
  assess: Gauge,
  tuner: Crosshair,
  progress: ChartLine,
  settings: Settings,
  dev: Headphones,
}

function NavItem({ route, current }: { route: RouteInfo; current: RouteId }) {
  const active = route.id === current
  const Icon = ICONS[route.id as RouteId]
  return (
    <li>
      <a
        href={hrefFor(route.id as RouteId)}
        aria-current={active ? 'page' : undefined}
        className={
          'group flex min-h-12 items-center gap-3 rounded-[16px] px-3 text-[0.95rem] transition-colors ' +
          (active
            ? 'bg-white/14 font-semibold text-ivory shadow-[inset_0_1px_0_rgb(255_250_240/0.22)]'
            : 'text-ivory-dim hover:bg-white/7 hover:text-ivory')
        }
      >
        {route.tier ? (
          <>
            <TierBadge tier={route.tier} />
            <span className="sr-only">Tầng {route.tier}: </span>
          </>
        ) : Icon ? (
          <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
        ) : null}
        <span>{route.title}</span>
      </a>
    </li>
  )
}

function GroupLabel({ children }: { children: string }) {
  return <p className="mt-5 mb-1.5 px-3 text-xs font-medium text-ivory-faint">{children}</p>
}

export function Brand() {
  return (
    <a href={hrefFor('home')} className="flex items-center gap-2.5 rounded-xl px-2 py-1">
      <img src="/favicon.svg" alt="" className="size-8 rounded-[9px]" />
      <span className="font-display text-[1.05rem] font-semibold tracking-tight whitespace-nowrap">
        Violin Ear Trainer
      </span>
    </a>
  )
}

/** Desktop: floating liquid-glass rail with every destination, grouped by purpose. */
export function NavRail({ current }: { current: RouteId }) {
  return (
    <Glass
      as="aside"
      variant="chrome"
      liquid
      className="fixed top-4 bottom-4 left-4 hidden w-[256px] flex-col overflow-x-hidden overflow-y-auto p-4 scroll-quiet lg:flex"
    >
      <Brand />
      <nav aria-label="Điều hướng chính" className="mt-6 flex flex-1 flex-col">
        <ul className="flex flex-col gap-0.5">
          {routesInGroup('today').map((r) => (
            <NavItem key={r.id} route={r} current={current} />
          ))}
        </ul>
        <GroupLabel>Luyện tập</GroupLabel>
        <ul className="flex flex-col gap-0.5">
          {routesInGroup('practice').map((r) => (
            <NavItem key={r.id} route={r} current={current} />
          ))}
        </ul>
        <GroupLabel>Công cụ</GroupLabel>
        <ul className="flex flex-col gap-0.5">
          {routesInGroup('tools').map((r) => (
            <NavItem key={r.id} route={r} current={current} />
          ))}
        </ul>
        <ul className="mt-auto flex flex-col gap-0.5 pt-6">
          {routesInGroup('you').map((r) => (
            <NavItem key={r.id} route={r} current={current} />
          ))}
        </ul>
      </nav>
    </Glass>
  )
}

const DOCK_ROUTES: readonly RouteId[] = ['home', 'tuner', 'progress', 'settings']

/** Phone and narrow windows: a floating dock; the four tiers are reached from "Hôm nay". */
export function NavDock({ current }: { current: RouteId }) {
  return (
    <Glass
      as="nav"
      variant="chrome"
      liquid
      aria-label="Điều hướng nhanh"
      className="fixed inset-x-3 bottom-3 z-20 lg:hidden"
    >
      <ul className="grid grid-cols-4 p-1.5">
        {DOCK_ROUTES.map((id) => {
          const route = routeInfo(id)
          const Icon = ICONS[id]!
          const active = id === current
          return (
            <li key={id}>
              <a
                href={hrefFor(id)}
                aria-current={active ? 'page' : undefined}
                aria-label={navLabel(route)}
                className={
                  'flex min-h-14 flex-col items-center justify-center gap-1 rounded-[22px] text-[0.72rem] transition-colors ' +
                  (active ? 'bg-white/14 font-semibold text-ivory' : 'text-ivory-dim')
                }
              >
                <Icon aria-hidden="true" className="size-5" strokeWidth={1.75} />
                <span aria-hidden="true">{route.title}</span>
              </a>
            </li>
          )
        })}
      </ul>
    </Glass>
  )
}
