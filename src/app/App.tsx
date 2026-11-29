import { lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from 'react'
import { HomePage } from '../features/home/HomePage'
import { useSettings } from './settingsStore'
import { Backdrop } from '../ui/Backdrop'
import { Brand, NavDock, NavRail } from './Nav'
import { BreakReminder, SessionBar } from './SessionBar'
import { routeInfo, type RouteId } from './routes'
import { useHashRoute } from './useHashRoute'

const named = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })))

/** Every page except home is its own chunk; the service worker precaches them all for offline use. */
const PAGES: Record<RouteId, ComponentType | LazyExoticComponent<ComponentType>> = {
  home: HomePage,
  assess: named(() => import('../features/assess/AssessPage'), 'AssessPage'),
  discrim: named(() => import('../features/discrim/DiscrimPage'), 'DiscrimPage'),
  inton: named(() => import('../features/inton/IntonPage'), 'IntonPage'),
  ident: named(() => import('../features/ident/IdentPage'), 'IdentPage'),
  play: named(() => import('../features/play/PlayPage'), 'PlayPage'),
  tuner: named(() => import('../features/tuner/TunerPage'), 'TunerPage'),
  progress: named(() => import('../features/progress/ProgressPage'), 'ProgressPage'),
  settings: named(() => import('../features/settings/SettingsPage'), 'SettingsPage'),
  dev: named(() => import('../features/lab/AudioLabPage'), 'AudioLabPage'),
}

function Page({ route }: { route: RouteId }) {
  const Component = PAGES[route]
  return (
    <Suspense fallback={<p className="text-ivory-dim">Đang mở…</p>}>
      <Component />
    </Suspense>
  )
}

export function App() {
  const route = useHashRoute()
  const info = routeInfo(route)
  const loadSettings = useSettings((s) => s.load)

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  useEffect(() => {
    document.title = route === 'home' ? 'Violin Ear Trainer' : `${info.title} – Violin Ear Trainer`
    window.scrollTo({ top: 0 })
  }, [route, info.title])

  return (
    <>
      <Backdrop />
      <NavRail current={route} />
      <div className="min-h-dvh lg:pl-[288px]">
        <header className="px-4 pt-4 lg:hidden">
          <Brand />
        </header>
        <main className="mx-auto max-w-[880px] px-4 pt-6 pb-32 sm:px-6 lg:px-10 lg:pt-14 lg:pb-16">
          <SessionBar />
          <BreakReminder />
          <Page route={route} />
        </main>
      </div>
      <NavDock current={route} />
    </>
  )
}
